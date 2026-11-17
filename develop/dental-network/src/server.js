const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const compression = require('compression');

const site = require('./data/site');

const app = express();
const PORT = process.env.PORT || 4300;
const ROOT = path.join(__dirname, '..');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', true);

app.use(compression());
app.use(express.urlencoded({ extended: false }));

/* Static assets. In production these would sit behind a CDN with a long TTL,
   so the demo mirrors that: one year for anything with a hash-ish name. */
const isProd = process.env.NODE_ENV === 'production';

app.use(
  express.static(path.join(ROOT, 'public'), {
    maxAge: isProd ? '7d' : 0,
    etag: true,
    setHeaders(res) {
      if (isProd) res.setHeader('cache-control', 'public, max-age=604800');
      else res.setHeader('cache-control', 'no-cache');
    },
  })
);

/** Real weight of the page's own assets — used in the UI instead of a fake metric. */
const cssPath = path.join(ROOT, 'public', 'css', 'main.css');
const cssBytes = fs.statSync(cssPath).size;
const cssVersion = Math.floor(fs.statSync(cssPath).mtimeMs).toString(36);

app.use((req, res, next) => {
  res.locals.clinic = site.clinic;
  res.locals.branches = site.branches;
  res.locals.nav = site.nav;
  res.locals.services = site.services;
  res.locals.slots = site.slots;
  res.locals.ticker = site.ticker;
  res.locals.currentPath = req.path;
  /* Base for every relative URL in the views: '/' locally, '/develop/dental-network/'
     when prerendered for static hosting (scripts/prerender-develop.js). */
  res.locals.baseHref = process.env.BASE_PATH || '/';
  res.locals.cssKb = (cssBytes / 1024).toFixed(1);
  res.locals.assetVersion = cssVersion;
  res.locals.year = new Date().getFullYear();
  next();
});

const page = (title, description) => ({ title, description });

/* Slot date shown on the hero card. Built from arrays instead of Intl so the
   output does not depend on the Node build's ICU data. */
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MONTHS = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

function nextSlotLabel() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Labels for the GET /zapis?estimate=... links built by the price calculator. */
function estimateLabels(value) {
  const raw = Array.isArray(value) ? value : value ? [value] : [];
  return raw
    .slice(0, 8)
    .map((slug) => site.services.find((s) => s.slug === String(slug))?.title || String(slug).slice(0, 60))
    .filter(Boolean);
}

/** Slug → title, handed to the client so the static build can replay the
    estimate→comment mapping in the browser (site.js). */
const estimateTitles = site.services.reduce((map, s) => {
  map[s.slug] = s.title;
  return map;
}, {});

app.get('/', (req, res) => {
  res.render('index', {
    ...page(
      'Сеть стоматологий «Белая линия» — 4 клиники в Москве',
      'Четыре клиники в Москве: диагностика, лечение и имплантация с фиксированной сметой до начала работ. Консультация с планом лечения — 0 ₽.'
    ),
    symptoms: site.symptoms,
    steps: site.steps,
    doctors: site.doctors,
    technology: site.technology,
    assurances: site.assurances,
    cases: site.cases,
    roadmap: site.roadmap,
    reviews: site.reviews,
    faq: site.faq,
    estimateItems: site.services.filter((s) => s.from !== null),
    slotLabel: nextSlotLabel(),
  });
});

app.get('/uslugi', (req, res) => {
  res.render('services', {
    ...page(
      'Услуги и цены — стоматология «Белая линия»',
      'Гигиена, лечение кариеса, имплантация, ортодонтия и протезирование. Прозрачные цены и план лечения до начала работ.'
    ),
  });
});

app.get('/ceny', (req, res) => {
  res.render('prices', {
    ...page(
      'Прайс-лист — стоматология «Белая линия»',
      'Полный прайс-лист клиники: консультация, гигиена, лечение, имплантация, ортодонтия и диагностика.'
    ),
  });
});

app.get('/vrachi', (req, res) => {
  res.render('doctors', {
    ...page(
      'Врачи — стоматология «Белая линия»',
      'Ортопеды, хирурги-имплантологи, терапевты и ортодонты сети «Белая линия»: образование, стаж и специализация.'
    ),
    doctors: site.doctors,
  });
});

app.get('/o-klinike', (req, res) => {
  res.render('about', {
    ...page(
      'О клинике — стоматология «Белая линия»',
      'Цифровая диагностика, своя лаборатория и врачи, которые ведут случай от диагностики до наблюдения.'
    ),
    technology: site.technology,
    steps: site.steps,
    reviews: site.reviews,
  });
});

app.get('/kontakty', (req, res) => {
  res.render('contacts', {
    ...page(
      'Контакты — стоматология «Белая линия»',
      'Адреса четырёх клиник в Москве, часы работы и телефоны. Запись на консультацию — 0 ₽.'
    ),
  });
});

/** Booking form: validates, then renders a confirmation page. No storage in the demo. */
app.post('/zapis', (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').trim();
  const branch = String(req.body.branch || '').trim();
  const time = String(req.body.time || '').trim().slice(0, 40);
  const comment = String(req.body.comment || '').trim().slice(0, 500);

  const digits = phone.replace(/\D/g, '');
  const errors = [];
  if (name.length < 2) errors.push('Укажите имя');
  if (digits.length < 10) errors.push('Укажите телефон');
  if (!branch) errors.push('Выберите клинику');

  if (errors.length) {
    return res.status(422).render('booking', {
      ...page('Запись на консультацию', 'Запись на консультацию в сети «Белая линия».'),
      form: { name, phone, branch, time, comment },
      error: errors.join('. '),
      estimateTitles,
    });
  }

  res.render('booking-ok', {
    ...page('Заявка принята — «Белая линия»', 'Заявка на консультацию принята.'),
    form: { name, phone, branch, time, comment },
  });
});

app.get('/zapis', (req, res) => {
  const branch = String(req.query.branch || '').trim();
  const time = String(req.query.time || '').trim().slice(0, 40);
  const picked = estimateLabels(req.query.estimate);
  const comment = picked.length ? `Интересует: ${picked.join(', ')}.` : '';

  res.render('booking', {
    ...page('Запись на консультацию', 'Запись на консультацию в сети «Белая линия».'),
    form: { name: '', phone: '', branch: branch || '', time, comment },
    error: null,
    estimateTitles,
  });
});

app.get('/sitemap.xml', (req, res) => {
  const base = 'https://white-line.demo';
  const pages = ['/', '/uslugi', '/ceny', '/vrachi', '/o-klinike', '/kontakty'];
  const urls = pages
    .map((p) => `  <url><loc>${base}${p}</loc><changefreq>monthly</changefreq></url>`)
    .join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`);
});

app.use((req, res) => {
  res.status(404).render('404', page('Страница не найдена — «Белая линия»', 'Страница не найдена.'));
});

/* Exported for scripts/prerender-develop.js: it boots the app on a scratch
   port to render the static snapshot. `npm start` runs this file directly. */
module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`dental demo → http://localhost:${PORT}`);
  });
}
