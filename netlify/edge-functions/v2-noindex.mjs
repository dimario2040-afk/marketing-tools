const INDEXABLE_HOSTS = new Set(['admatic.pro', 'www.admatic.pro']);

export default async (request, context) => {
  const response = await context.next();
  let host = '';
  try {
    host = new URL(request.url).hostname;
  } catch {
    return response;
  }

  if (INDEXABLE_HOSTS.has(host)) return response;

  const headers = new Headers(response.headers);
  headers.set('x-robots-tag', 'noindex, nofollow');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

export const config = { path: '/*' };
