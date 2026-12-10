import { json } from '../lib/http.mjs';
import { listLinks } from '../lib/store.mjs';

export default async (request) => {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);

  try {
    return json(await listLinks(50));
  } catch (error) {
    console.error('[links]', error);
    return json({ error: 'links_unavailable' }, 500);
  }
};
