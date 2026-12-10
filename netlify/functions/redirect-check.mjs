import { json } from '../lib/http.mjs';

const MAX_REDIRECTS = 8;
const HOP_TIMEOUT = 8000;
const USER_AGENT = 'Mozilla/5.0 (compatible; MarketingTools/1.0)';

export default async (request) => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'url is required' }, 400);
  }

  const input = body && typeof body.url === 'string' ? body.url.trim() : '';
  if (!input) return json({ error: 'url is required' }, 400);
  if (!/^https?:\/\//i.test(input)) {
    return json({ error: 'url must start with http:// or https://' }, 400);
  }

  const chain = [];
  let currentUrl = input;
  let finalStatus = 0;
  const deadline = Date.now() + 50000;

  for (let i = 0; i < MAX_REDIRECTS; i += 1) {
    if (Date.now() >= deadline) break;
    let response;
    try {
      response = await fetch(currentUrl, {
        redirect: 'manual',
        headers: { 'user-agent': USER_AGENT },
        signal: AbortSignal.timeout(HOP_TIMEOUT),
      });
    } catch (error) {
      chain.push({ status: 0, url: currentUrl, error: String(error?.message || error) });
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
};
