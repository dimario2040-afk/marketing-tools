# Netlify v2

This branch (`netlify-v2`) is the Russia-accessible deployment of AdMatic. The
apex domain stays on the old Cloudflare Worker until the v2 smoke test passes.

## Site settings

- Build command: `npm run build`
- Publish directory: `dist`
- Functions directory: `netlify/functions`
- Node: 24 (also set in `netlify.toml`)
- Edge functions: `netlify/edge-functions` (non-production hosts are `noindex`)

`netlify.toml` contains the redirects for APIs, short links, demo trailing
slashes and `/catcore/play/`.

## Environment variables

Set these in **Project configuration → Environment variables**:

```text
SITE_URL=https://admatic.pro
MODEL_API_KEY=...
MODEL_BASE_URL=...
MODEL_NAME=glm-4.6v-flash
GROQ_API_KEY=...
GROQ_BASE_URL=...
GROQ_MODELS=...
GEMINI_API_KEY=...
GEMINI_BASE_URL=...
```

`SITE_URL` is the canonical apex URL. On v2 and preview hosts, short
links use that host's own origin so they stay testable; after the apex cutover
they use `SITE_URL`.

## Storage

- `admatic-links` — Netlify Blobs, short links.
- `admatic-budget` — Netlify Blobs, daily LLM counters.

Blobs are provisioned automatically by the Netlify runtime; no token is needed
inside functions. The three existing D1 links (`7b20d71`, `3e2acca`, `f904d50`)
were migrated to `admatic-links` with `netlify blobs:set`; new links are written
by the functions.

## Domains

For the v2 test, add `v2.admatic.pro` in Netlify and create a **DNS-only**
CNAME in Cloudflare (grey cloud). Do not proxy it through Cloudflare, otherwise
Russian ISP throttling applies again.

When the subdomain is added through the API instead of the UI, Netlify also
requires ownership verification: create a TXT record at
`netlify-challenge.admatic.pro` with any value and PATCH the site with the same
`custom_domain` plus `txt_record_value`. Without it the domain serves content
over HTTP but no certificate is issued.

After the smoke test, move `admatic.pro` and `www` to Netlify with the Cloudflare
proxy disabled. Keep the old Worker deployment untouched until the cutover is
confirmed.

### Apex cutover

1. In Netlify, register `admatic.pro` and `www.admatic.pro` for the site while
   keeping `v2.admatic.pro` as a fallback. Reuse the
   `netlify-challenge.admatic.pro` TXT value for API verification.
2. In Cloudflare, switch both records to **DNS only** (grey cloud):
   - `admatic.pro` — A `75.2.60.5` (or a flattened CNAME to
     `apex-loadbalancer.netlify.com`);
   - `www.admatic.pro` — CNAME to `astonishing-torte-ee1f26.netlify.app`.
3. Wait for Netlify to issue the apex/`www` certificate, then make
   `admatic.pro` the primary domain.
4. Run the smoke test from Russia again. The edge function enables indexing only
   for `admatic.pro` and `www.admatic.pro`.

Rollback is DNS-only: restore the apex and `www` A records to `192.0.2.1` with
the Cloudflare proxy on. The Worker routes and D1 database are left untouched.
