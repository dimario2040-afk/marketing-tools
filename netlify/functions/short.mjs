import { json } from '../lib/http.mjs';
import { resolveShortCode } from '../lib/store.mjs';

export default async (request) => {
  const url = new URL(request.url);
  const code = url.searchParams.get('code') || url.pathname.split('/').filter(Boolean).pop() || '';

  try {
    const entry = await resolveShortCode(code);
    if (!entry) return json({ error: 'not_found' }, 404);
    return Response.redirect(entry.url, 301);
  } catch (error) {
    console.error('[short]', error);
    return json({ error: 'redirect_unavailable' }, 500);
  }
};

export const config = {
  path: '/:code',
  excludedPath: ['/api/*', '/.netlify/*'],
  preferStatic: true,
};
