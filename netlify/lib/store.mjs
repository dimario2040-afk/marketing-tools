import { getStore } from '@netlify/blobs';

const LINKS_STORE = 'admatic-links';
const BUDGET_STORE = 'admatic-budget';

export const CODE_RE = /^[A-Za-z0-9_-]{7}$/;

export function linksStore() {
  return getStore({ name: LINKS_STORE, consistency: 'strong' });
}

export async function createShortCode(url) {
  const store = linksStore();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = crypto.randomUUID().replace(/-/g, '').slice(0, 7);
    const createdAt = new Date().toISOString();
    const result = await store.setJSON(
      code,
      { url, createdAt },
      { onlyIfNew: true, metadata: { createdAt } },
    );
    if (result.modified) return { code, createdAt };
  }
  throw new Error('short code allocation failed');
}

export async function resolveShortCode(code) {
  if (!CODE_RE.test(code)) return null;
  const store = linksStore();
  const entry = await store.get(code, { type: 'json', consistency: 'strong' });
  if (!entry || typeof entry.url !== 'string') return null;
  return entry;
}

export async function listLinks(limit = 50) {
  const store = linksStore();
  const { blobs } = await store.list();
  const entries = await Promise.all(
    blobs.map(async (blob) => {
      try {
        const entry = await store.getWithMetadata(blob.key, {
          type: 'json',
          consistency: 'strong',
        });
        if (!entry || !entry.data || typeof entry.data.url !== 'string') return null;
        return {
          id: blob.key,
          originalUrl: entry.data.url,
          createdAt: entry.metadata?.createdAt || entry.data.createdAt || '',
        };
      } catch {
        return null;
      }
    }),
  );
  return entries
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, limit);
}

/** Best-effort daily counter in Blobs. A failed store must not take a demo down. */
export async function bumpDailyCounter(kind, cap) {
  try {
    const store = getStore({ name: BUDGET_STORE, consistency: 'strong' });
    const day = new Date().toISOString().slice(0, 10);
    const key = `${kind}:${day}`;
    const current = await store.get(key, { type: 'json', consistency: 'strong' });
    const next = Math.max(0, Number(current?.count) || 0) + 1;
    await store.setJSON(key, { count: next, day }, { metadata: { day } });
    return next;
  } catch {
    return null;
  }
}
