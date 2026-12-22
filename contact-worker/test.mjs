import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import worker from "./src/index.js";

const ORIGIN = "https://systemfromscratch.com";
const good = {
  name: "Eva", company: "Pump GmbH", email: "eva@pump.example", country: "DE", role: "Product company",
  work: "Full-time B2B", start: "", message: "STM32\nbootloader", website: "", token: "t",
};
let calls, human, allowed, mailStatus;
const env = {
  ALLOWED_ORIGIN: ORIGIN, MAILBOX: "contact@systemfromscratch.com", TURNSTILE_SECRET: "s",
  MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "x",
  RATE_LIMITER: { limit: async () => ({ success: allowed }) },
};

beforeEach(() => {
  calls = [];
  human = { success: true, hostname: "systemfromscratch.com", action: "call-request" };
  allowed = true;
  mailStatus = 202;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("siteverify")) return Response.json(human);
    if (String(url).includes("oauth2")) return Response.json({ access_token: "tok" });
    return new Response(null, { status: mailStatus });
  };
});

const send = (body, origin = ORIGIN) =>
  worker.fetch(new Request("https://w.example/", {
    method: "POST", headers: { Origin: origin }, body: typeof body === "string" ? body : JSON.stringify(body),
  }), env);
const mail = () => JSON.parse(calls.find((c) => c.url.includes("sendMail")).init.body).message;

test("sends a valid request, reply goes to the client", async () => {
  assert.equal((await send(good)).status, 200);
  assert.equal(mail().subject, "[Priority] Call request: Pump GmbH (DE)");
  assert.equal(mail().replyTo[0].emailAddress.address, "eva@pump.example");
});
test("other countries are marked for review, not blocked", async () => {
  assert.equal((await send({ ...good, country: "XX" })).status, 200);
  assert.match(mail().subject, /^\[Review\]/);
});
test("honeypot answers ok but sends nothing", async () => {
  assert.equal((await send({ ...good, website: "http://spam" })).status, 200);
  assert.equal(calls.length, 0);
});
test("failed or foreign Turnstile token is rejected", async () => {
  human.success = false;
  assert.equal((await send(good)).status, 403);
  human = { success: true, hostname: "evil.example", action: "call-request" };
  assert.equal((await send(good)).status, 403);
  assert.ok(!calls.some((c) => c.url.includes("sendMail")));
});
test("rate limit, wrong origin, bad input", async () => {
  allowed = false;
  assert.equal((await send(good)).status, 429);
  allowed = true;
  assert.equal((await send(good, "https://evil.example")).status, 403);
  for (const bad of ["{", "null", { ...good, email: "x" }, { ...good, name: "" }, { ...good, message: "a".repeat(3001) }])
    assert.equal((await send(bad)).status, 400);
  assert.equal((await send("x".repeat(20000))).status, 413);
});
test("line breaks cannot enter the subject", async () => {
  await send({ ...good, company: "A\r\nBcc: x@y.z" });
  assert.ok(!/[\r\n]/.test(mail().subject));
});
test("mail failure is reported to the form", async () => {
  mailStatus = 403;
  assert.equal((await send(good)).status, 502);
});
