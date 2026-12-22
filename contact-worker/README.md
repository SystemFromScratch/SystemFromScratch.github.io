# Contact worker

Handles the "Request a call" form on the home page. The site is static (GitHub Pages), so the
spam check and the email run in this Cloudflare Worker.

Until it is set up, the form opens the visitor's email app with the request filled in.

## Flow

1. The form posts to the worker.
2. The worker checks the hidden field, the rate limit (3 a minute per IP) and Turnstile.
3. The request arrives at `contact@systemfromscratch.com`, marked `[Priority]` (EU, EEA,
   Switzerland, UK) or `[Review]` (other countries). Nothing is blocked by country.
4. You reply by hand with a single-use link to a **private** meeting type in Microsoft Bookings.

## Setup

1. **Turnstile:** in the Cloudflare dashboard create a widget for `systemfromscratch.com`
   (managed mode). Note the site key and the secret key.
2. **Microsoft Entra:** register an app, create a client secret and note the tenant ID and client ID.
   Give the app permission to send mail **only** from `contact@systemfromscratch.com` with
   [RBAC for Applications](https://learn.microsoft.com/graph/auth-limit-mailbox-access)
   (role `Application Mail.Send`). Do not also grant `Mail.Send` in Entra: that would allow
   sending as any mailbox in the company.
   The address must be a real mailbox (user or shared), not an alias.
3. **Secrets and deploy:**

   ```
   cd contact-worker
   npx wrangler secret put TURNSTILE_SECRET
   npx wrangler secret put MS_TENANT_ID
   npx wrangler secret put MS_CLIENT_ID
   npx wrangler secret put MS_CLIENT_SECRET
   npx wrangler deploy
   ```

4. **Connect the form:** in `website/index.html` set `data-endpoint` (worker URL) and
   `data-sitekey` (Turnstile site key) on `<form data-call-form>`.

The client secret expires. Put the date in your calendar, or the form stops sending.

## Tests

```
node --test contact-worker/test.mjs
```
