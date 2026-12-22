/*
 * Contact worker for systemfromscratch.com (Cloudflare Workers).
 *
 * Receives the "Request a call" form, rejects bots (honeypot, rate limit, Turnstile)
 * and emails the request through Microsoft Graph. It never returns a calendar link.
 * Setup: contact-worker/README.md
 */

const PRIORITY = new Set(
  ("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " + // EU
    "IS LI NO " + // EEA
    "CH GB").split(" ")
);

const LIMITS = { name: 100, company: 120, email: 200, country: 2, role: 40, work: 40, start: 100, message: 3000 };
const OPTIONAL = new Set(["start"]);
const MAX_BODY = 16 * 1024;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (origin !== env.ALLOWED_ORIGIN) return new Response("Forbidden", { status: 403 });

    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    };
    const reply = (status, error) => Response.json(error ? { error } : { ok: true }, { status, headers: cors });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return reply(405, "method");

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const { success: allowed } = await env.RATE_LIMITER.limit({ key: ip });
    if (!allowed) return reply(429, "rate_limit");

    const raw = await request.text();
    if (raw.length > MAX_BODY) return reply(413, "too_large");
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply(400, "json");
    }
    if (!body || typeof body !== "object") return reply(400, "json");

    // Hidden field: people never see it. Answer "ok" so a bot learns nothing.
    if (body.website) return reply(200);

    const data = parse(body);
    if (!data) return reply(400, "fields");

    try {
      if (!(await isHuman(body.token, ip, env))) return reply(403, "turnstile");
      await sendMail(data, env);
    } catch (err) {
      console.error(err.message);
      return reply(502, "delivery");
    }
    return reply(200);
  },
};

export function parse(body) {
  const data = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = typeof body[key] === "string" ? body[key].trim() : "";
    if ((!value && !OPTIONAL.has(key)) || value.length > max) return null;
    // Only the message may hold line breaks: the rest goes into the subject and one-line fields.
    data[key] = key === "message" ? value : value.replace(/[\u0000-\u001f\u007f]+/g, " ");
  }
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(data.email)) return null;
  if (!/^[A-Z]{2}$/.test(data.country)) return null;
  return data;
}

async function isHuman(token, ip, env) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
  });
  const result = await res.json();
  return result.success === true && result.hostname === new URL(env.ALLOWED_ORIGIN).hostname && result.action === "call-request";
}

async function sendMail(data, env) {
  const auth = await fetch(`https://login.microsoftonline.com/${env.MS_TENANT_ID}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: env.MS_CLIENT_ID,
      client_secret: env.MS_CLIENT_SECRET,
      scope: "https://graph.microsoft.com/.default",
    }),
  });
  if (!auth.ok) throw new Error(`Microsoft sign-in failed: ${auth.status}`);
  const { access_token } = await auth.json();

  const tag = PRIORITY.has(data.country) ? "[Priority]" : "[Review]";
  const text = [
    `Name: ${data.name}`,
    `Company: ${data.company}`,
    `Email: ${data.email}`,
    `Country: ${data.country === "XX" ? "Other" : data.country}`,
    `I am: ${data.role}`,
    `Type of work: ${data.work}`,
    `Planned start: ${data.start || "-"}`,
    "",
    data.message,
  ].join("\n");

  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(env.MAILBOX)}/sendMail`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        subject: `${tag} Call request: ${data.company} (${data.country})`,
        body: { contentType: "Text", content: text },
        toRecipients: [{ emailAddress: { address: env.MAILBOX } }],
        replyTo: [{ emailAddress: { address: data.email, name: data.name } }],
      },
      saveToSentItems: false,
    }),
  });
  if (res.status !== 202) throw new Error(`Microsoft Graph sendMail failed: ${res.status}`);
}
