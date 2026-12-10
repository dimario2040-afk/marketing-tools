/**
 * Prerender the /develop demos into dist/develop/.
 *
 * Runs after the root prerender (which wipes dist/) — hooked in from
 * scripts/prerender.js so `npm run build` always ships both demos:
 *
 *   dist/develop/potok/                 → demo-1, a Vite build with the deploy base
 *   dist/develop/dental-network/        → demo-6, Express rendered route by route
 *   dist/develop/arctic-hotel/          → demo-2, plain static copy
 *   dist/develop/architecture-studio/   → demo-3, plain static copy
 *   dist/develop/lead-signal/           → demo-4, plain static copy
 *   dist/develop/cartridge/             → demo-5, plain static copy
 *   dist/develop/animal-shelter/        → demo-10, plain static copy
 *   dist/develop/healthy-living/        → demo-7, plain static copy
 *   dist/develop/mostostroy-19/         → demo-8, plain static copy
 *   dist/develop/obzhig/                → demo-9, plain static copy
 *
 * demo-6 keeps its Express server for local development; for the static
 * snapshot its booking forms are flipped from POST to GET (static hosting has
 * nothing to POST to) and public/js/site.js replays the server side in the
 * browser from the query string. The views themselves are path-relative and
 * resolve against <base href>, so the same HTML serves from any depth.
 *
 * Usage: node scripts/prerender-develop.js  (or just `npm run build`)
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const DEMO1_DIR = path.join(ROOT, 'develop', 'ai-automation');
const DEMO1_BASE = '/develop/potok/';

const DENTAL_DIR = path.join(ROOT, 'develop', 'dental-network');
const DENTAL_BASE = '/develop/dental-network/';
const DENTAL_PORT = 4399;
const DENTAL_BASE_URL = 'http://127.0.0.1:' + DENTAL_PORT;

/* demo-2 … demo-4 are zero-dependency one-pagers (HTML/CSS/vanilla JS).
   No build step: a plain directory copy ships them. server.js is the local
   dev server only — static hosting serves index.html directly. */
const STATIC_DEMOS = [
  { dir: path.join(ROOT, 'develop', 'arctic-hotel'), target: path.join(DIST, 'develop', 'arctic-hotel'), label: 'demo-2 «БЕРЕГ»' },
  { dir: path.join(ROOT, 'develop', 'architecture-studio'), target: path.join(DIST, 'develop', 'architecture-studio'), label: 'demo-3 NEON LAB' },
  { dir: path.join(ROOT, 'develop', 'lead-signal'), target: path.join(DIST, 'develop', 'lead-signal'), label: 'demo-4 «СИГНАЛ»' },
  { dir: path.join(ROOT, 'develop', 'cartridge'), target: path.join(DIST, 'develop', 'cartridge'), label: 'demo-5 «КАРТРИДЖ»' },
  { dir: path.join(ROOT, 'develop', 'animal-shelter'), target: path.join(DIST, 'develop', 'animal-shelter'), label: 'demo-10 «ТИХИЙ ДВОР»' },
  { dir: path.join(ROOT, 'develop', 'healthy-living'), target: path.join(DIST, 'develop', 'healthy-living'), label: 'demo-7 «ЗДОРОВО ЖИТЬ»' },
  { dir: path.join(ROOT, 'develop', 'mostostroy-19'), target: path.join(DIST, 'develop', 'mostostroy-19'), label: 'demo-8 «МОСТОСТРОЙ-19»' },
  { dir: path.join(ROOT, 'develop', 'obzhig'), target: path.join(DIST, 'develop', 'obzhig'), label: 'demo-9 «ОБЖИГ»' },
  { dir: path.join(ROOT, 'develop', 'cat01'), target: path.join(DIST, 'dev', 'cat01'), label: 'КотоМатч 4.0' },
];

/* Pages in the static snapshot. booking-ok is POST-only, so it never appears
   here; a missing page falls through to the root 404.html. */
const DENTAL_ROUTES = ['/', '/uslugi', '/ceny', '/vrachi', '/o-klinike', '/kontakty', '/zapis'];

function copyDir(from, to, skip = []) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    if (skip.includes(src)) continue;
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst, skip);
    else fs.copyFileSync(src, dst);
  }
}

/** Install a demo's dependencies when Netlify checks out a repo without them. */
function ensureDemoDeps(dir, marker) {
  if (fs.existsSync(path.join(dir, 'node_modules', marker))) return;
  console.log('Installing demo dependencies:', path.relative(ROOT, dir));
  execFileSync('npm', ['install', '--include=dev'], { cwd: dir, stdio: 'inherit', shell: true });
}

/** demo-1: a plain Vite build. The base comes from the CLI flag on purpose —
    vite.config.js stays untouched, so the local dev server (plain `vite`)
    keeps serving from the root at :5173. */
function buildPotok() {
  ensureDemoDeps(DEMO1_DIR, 'vite');
  // The root prerender loads the root .env into process.env; a stray
  // NODE_ENV=development would ship React's dev bundle (689 KB instead of
  // 443 KB). Pin the child to production regardless of the parent's env.
  const childEnv = { ...process.env, NODE_ENV: 'production', BABEL_ENV: 'production' };
  execFileSync('npx', ['vite', 'build', '--base=' + DEMO1_BASE], {
    cwd: DEMO1_DIR,
    env: childEnv,
    stdio: 'inherit',
    shell: true,
  });

  const target = path.join(DIST, 'develop', 'potok');
  // The demo's robots.txt addresses its own (sub)domain — meaningless at /develop/.
  copyDir(path.join(DEMO1_DIR, 'dist'), target, [path.join(DEMO1_DIR, 'dist', 'robots.txt')]);
  console.log('demo-1 «Поток» → dist/develop/potok');
}

/** demo-6: boot the Express app on a scratch port and fetch every route. */
async function renderDental() {
  const target = path.join(DIST, 'develop', 'dental-network');
  ensureDemoDeps(DENTAL_DIR, 'compression');
  // Read per-request by the views middleware; must be set before the fetches.
  process.env.BASE_PATH = DENTAL_BASE;

  const app = require(path.join(DENTAL_DIR, 'src', 'server.js'));
  const server = await new Promise((resolve) => {
    const s = app.listen(DENTAL_PORT, '127.0.0.1', () => resolve(s));
  });

  const report = [];

  try {
    for (const route of DENTAL_ROUTES) {
      const res = await fetch(DENTAL_BASE_URL + route);
      if (!res.ok) {
        report.push({ route, status: res.status });
        continue;
      }
      let html = await res.text();
      // The one POST→GET flip: local dev keeps POST, the snapshot cannot.
      html = html.replaceAll('method="post"', 'method="get"');
      const file = path.join(target, route === '/' ? '' : route.slice(1), 'index.html');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, html);
      report.push({ route, bytes: Buffer.byteLength(html) });
    }

    const sitemap = await fetch(DENTAL_BASE_URL + '/sitemap.xml');
    fs.writeFileSync(path.join(target, 'sitemap.xml'), await sitemap.text());
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  copyDir(path.join(DENTAL_DIR, 'public'), target);

  console.log('demo-6 «Белая линия» → dist/develop/dental-network');
  for (const r of report) {
    console.log('  ' + r.route + ' → ' + (r.bytes ? (r.bytes / 1024).toFixed(1) + ' KB' : 'HTTP ' + r.status));
  }
  if (report.some((r) => r.status)) process.exitCode = 1;
}

/** demo-2 / demo-3: plain static copies, no build. */
function copyStaticDemos() {
  for (const demo of STATIC_DEMOS) {
    copyDir(demo.dir, demo.target, [
      path.join(demo.dir, 'node_modules'),
      path.join(demo.dir, 'server.js'),
      path.join(demo.dir, 'test'),
      path.join(demo.dir, 'README.md'),
    ]);
    console.log(demo.label + ' → ' + path.relative(DIST, demo.target));
  }
}

async function main() {
  buildPotok();
  await renderDental();
  copyStaticDemos();
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Develop prerender failed:', err);
    process.exit(1);
  });
}

module.exports = main;
