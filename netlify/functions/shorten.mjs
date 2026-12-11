import { json, siteUrl } from '../lib/http.mjs';
import { createShortCode } from '../lib/store.mjs';

export default async (request) => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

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

  try {
    const { code } = await createShortCode(url);
    const host = new URL(request.url).hostname;
    const canonical = host === 'admatic.pro' || host === 'www.admatic.pro'
      ? siteUrl()
      : new URL(request.url).origin;
    return json({ id: code, shortUrl: `${canonical}/${code}` });
  } catch (error) {
    console.error('[shorten]', error);
    return json({ error: 'short_link_failed' }, 500);
  }
};
