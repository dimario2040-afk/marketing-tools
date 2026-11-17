/**
 * Cloudflare Worker — AdMatic.
 *
 * Serves the prerendered site from `dist/` (binding `ASSETS`) and keeps the
 * three endpoints that need a server:
 *
 *   POST /api/shorten        → create a short link (D1)
 *   GET  /api/links          → last 50 short links (D1)
 *   POST /api/redirect-check → follow a redirect chain
 *   GET  /:code              → 301 to the original URL
 *
 * Everything else falls through to the static assets. Response shapes match
 * the Express implementation, so the frontend needs no changes.
 */

const CODE_RE = /^\/([A-Za-z0-9_-]{7})$/;
const MAX_REDIRECTS = 10;
const LINKS_LIMIT = 50;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

/** POST /api/shorten — body: { url } */
async function createLink(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'url is required' }, 400);
  }

  const url = body && typeof body.url === 'string' ? body.url.trim() : '';
  if (!url) return json({ error: 'url is required' }, 400);
  if (!/^https?:\/\//i.test(url)) {
    return json({ error: 'url must start with http:// or https://' }, 400);
  }

  // Same alphabet and length as the Node version (crypto.randomUUID, 7 chars).
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 7);

  await env.DB
    .prepare('INSERT INTO shortened_links (id, original_url) VALUES (?, ?)')
    .bind(id, url)
    .run();

  return json({ id, shortUrl: new URL('/' + id, request.url).href });
}

/** GET /api/links */
async function listLinks(env) {
  const { results } = await env.DB
    .prepare('SELECT id, original_url, created_at FROM shortened_links ORDER BY created_at DESC LIMIT ?')
    .bind(LINKS_LIMIT)
    .all();

  return json(
    (results || []).map((row) => ({
      id: row.id,
      originalUrl: row.original_url,
      createdAt: row.created_at,
    }))
  );
}

/** POST /api/redirect-check — body: { url } */
async function checkRedirect(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'url is required' }, 400);
  }

  const url = body && typeof body.url === 'string' ? body.url.trim() : '';
  if (!url) return json({ error: 'url is required' }, 400);
  if (!/^https?:\/\//i.test(url)) {
    return json({ error: 'url must start with http:// or https://' }, 400);
  }

  const chain = [];
  let currentUrl = url;
  let finalStatus = 0;

  for (let i = 0; i < MAX_REDIRECTS; i++) {
    let response;
    try {
      response = await fetch(currentUrl, {
        redirect: 'manual',
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; MarketingTools/1.0)' },
        signal: AbortSignal.timeout(10000),
      });
    } catch (err) {
      chain.push({ status: 0, url: currentUrl, error: String(err && err.message ? err.message : err) });
      finalStatus = 0;
      break;
    }

    finalStatus = response.status;
    chain.push({ status: response.status, url: currentUrl });

    const location = response.headers.get('location');
    const isRedirect = response.status >= 301 && response.status <= 308;
    if (!location || !isRedirect) break;

    try {
      currentUrl = new URL(location, currentUrl).href;
    } catch {
      break;
    }
    chain.push({ status: 0, url: currentUrl });
  }

  return json({ chain, finalUrl: currentUrl, finalStatus });
}

/** GET /:code — only 7-character codes are looked up; everything else is a page. */
async function resolveShortCode(code, env) {
  try {
    return await env.DB
      .prepare('SELECT original_url FROM shortened_links WHERE id = ?')
      .bind(code)
      .first();
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/shorten' && request.method === 'POST') {
      return createLink(request, env);
    }
    if (pathname === '/api/links' && request.method === 'GET') {
      return listLinks(env);
    }
    if (pathname === '/api/redirect-check' && request.method === 'POST') {
      return checkRedirect(request);
    }

    const match = CODE_RE.exec(pathname);
    if (match) {
      const row = await resolveShortCode(match[1], env);
      if (row) return Response.redirect(row.original_url, 301);
    }

    return env.ASSETS.fetch(request);
  },
};
