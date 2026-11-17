/**
 * Prerender — renders every static route to plain HTML for static hosting.
 *
 * The app stays the single source of truth: we boot Express, walk the known
 * routes for both locales and write the result to `dist/`.
 *
 * Output layout mirrors the future URL structure:
 *   dist/index.html            → /            (ru, default)
 *   dist/utm-builder/index.html→ /utm-builder
 *   dist/en/index.html         → /en/
 *   dist/en/utm-builder/...    → /en/utm-builder
 *
 * Static assets (css, js, fonts) are copied from `src/public` as-is.
 *
 * Usage: node scripts/prerender.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC = path.join(ROOT, 'src', 'public');

const PORT = process.env.PRERENDER_PORT || 3998;
const BASE = 'http://127.0.0.1:' + PORT;

/** Routes that render server-side without touching the database. */
const ROUTES = [
  '/',
  '/about',
  '/privacy',
  '/resize',
  '/video-editor',
  '/dictionary',
  '/utm-builder',
  '/qr-generator',
  '/diff-checker',
  '/encoder-decoder',
  '/character-counter',
  '/cyrillic-detector',
  '/html-editor',
  '/email-validator',
  '/phone-validator',
  '/transposition-tool',
  '/vast-inspector',
  '/url-shortener',
  '/image-resizer',
  '/redirect-checker',
  '/creative-preview',
  '/develop',
];

const LOCALES = ['ru', 'en'];

/** Routes that exist in one locale only (the showcase is RU-only for now). */
const ROUTE_LOCALES = {
  '/develop': ['ru'],
};

function rimraf(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  }
}

/** Maps a route + locale to its output file path. */
function outputFile(route, lang) {
  const slug = route === '/' ? '' : route.replace(/^\//, '');
  const segments = [];
  if (lang === 'en') segments.push('en');
  if (slug) segments.push(slug);
  return path.join(DIST, ...segments, 'index.html');
}

async function main() {
  const app = require(path.join(ROOT, 'src', 'app'));

  const server = await new Promise((resolve) => {
    const s = app.listen(PORT, '127.0.0.1', () => resolve(s));
  });

  rimraf(DIST);
  fs.mkdirSync(DIST, { recursive: true });

  const report = [];

  try {
    for (const route of ROUTES) {
      for (const lang of (ROUTE_LOCALES[route] || LOCALES)) {
        const pathname = lang === 'en' ? '/en' + route : route;
        const res = await fetch(BASE + pathname, {
          headers: { 'accept-language': lang === 'ru' ? 'ru-RU,ru' : 'en-US,en' },
        });
        if (!res.ok) {
          report.push({ lang, route, status: res.status, bytes: 0, error: true });
          continue;
        }
        const html = await res.text();
        const file = outputFile(route, lang);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, html);
        report.push({ lang, route, status: res.status, bytes: Buffer.byteLength(html) });
      }
    }
    // 404 — rendered through Express, so the standalone file carries the real
    // layout (nav, footer, translations) instead of raw EJS tags.
    const notFoundRes = await fetch(BASE + '/404-not-found-check');
    const notFoundHtml = await notFoundRes.text();
    fs.writeFileSync(path.join(DIST, '404.html'), notFoundHtml);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  copyDir(PUBLIC, DIST);

  // Demos under /develop/ build into the same dist — always after the rimraf
  // above and the asset copy, so `npm run build` ships everything in one pass.
  await require('./prerender-develop')();

  const failed = report.filter((r) => r.error);
  const total = report.reduce((sum, r) => sum + r.bytes, 0);

  console.log('Prerendered pages: ' + (report.length - failed.length) + '/' + report.length);
  console.log('Total HTML: ' + (total / 1024).toFixed(1) + ' KB');
  if (failed.length) {
    console.log('Failed:');
    for (const f of failed) console.log('  ' + f.route + ' [' + f.lang + '] → HTTP ' + f.status);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Prerender failed:', err);
  process.exit(1);
});
