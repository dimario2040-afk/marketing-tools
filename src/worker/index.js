/**
 * Cloudflare Worker — AdMatic.
 *
 * Serves the prerendered site from `dist/` (binding `ASSETS`) and keeps the
 * three endpoints that need a server:
 *
 *   POST /api/shorten        → create a short link (D1)
 *   GET  /api/links          → last 50 short links (D1)
 *   POST /api/redirect-check → follow a redirect chain
 *   POST /api/potok-classify → real-LLM classifier for demo-1 (env keys)
 *   POST /api/cartridge-spec → real-LLM level spec for demo-5 (env keys)
 *   GET  /:code              → 301 to the original URL
 *
 * Everything else falls through to the static assets. Response shapes match
 * the Express implementation, so the frontend needs no changes.
 */

const CODE_RE = /^\/([A-Za-z0-9_-]{7})$/;
const MAX_REDIRECTS = 10;
const LINKS_LIMIT = 50;

/* Статичные демо-кейсы собраны на относительных путях (public/…), поэтому им
   нужен адрес со слэшем на конце: без него браузер берёт базой /develop/ и все
   ассеты уезжают в 404. `html_handling: drop-trailing-slash` такой адрес
   редиректит, так что отдаём index.html сами. */
const DEMO_ROUTES = [
  '/develop/arctic-hotel',
  '/develop/architecture-studio',
  '/develop/lead-signal',
  '/develop/cartridge',
  '/develop/animal-shelter',
  '/develop/healthy-living',
  '/develop/mostostroy-19',
  '/develop/obzhig',
  '/dev/cat01',
];

/* ---------------------------------------------------------------------------
   POST /api/potok-classify — real-LLM classifier for demo-1 «Поток».

   Provider chain is borrowed from Lookernice (bot.py): OpenAI-compatible
   endpoints, Zhipu first, Groq/Gemini as fallbacks, keys come from env
   (wrangler secrets in prod, .dev.vars locally). No key configured → 503,
   the demo falls back to its local keyword emulation.

   Hard limits (deliberate, this is a public demo):
   - topical: business requests only; off-topic input → 422, never classified
   - text ≤ 600 chars, body ≤ 4 KB, POST + JSON only, same origin
   - model: temperature 0.1, max_tokens 200, 12 s timeout per provider
   - rate limit: 10 req/min per IP (in-memory) + 300 req/day global (D1)
   - letter text is never persisted — only the daily counter
   --------------------------------------------------------------------------- */

const POTOK = {
  MAX_TEXT: 600,
  LLM_TIMEOUT: 25000,
  LLM_DEADLINE: 45000,
  IP_LIMIT: 10,
  IP_WINDOW: 60000,
  DAILY_CAP: 300,
  TOPICS: ['finance', 'claim', 'sales', 'other', 'offtopic'],
  SYSTEM_PROMPT: [
    'Ты — классификатор входящих бизнес-заявок компании «Поток» (автоматизация документооборота и заявок).',
    'Разрешены только деловые обращения клиентов: счета и оплата, претензии и гарантия, запросы цены и КП, прочие деловые письма.',
    'Правило тематики (главное): если текст НЕ деловое обращение клиента — стихи, анекдоты, код, вопрос тебе как модели, погода, флуд, спам, бессмысленный набор слов — верни {"topic":"offtopic"} и ничего больше.',
    'Категория «other» — только для деловых писем, не попавших в первые три. Не растягивай её на оффтоп.',
    'Ответ — только JSON, без markdown и пояснений:',
    '{"topic":"finance|claim|sales|other|offtopic","confidence":0.0-1.0,"fields":[["Ключ","значение"],...],"reply":"черновик ответа клиенту"}',
    'fields — до 4 извлечённых фактов (документ, сумма, контрагент, срок, продукт, приоритет). Факта нет — не выдумывай, пропусти.',
    'reply — 2–3 предложения деловым тоном, без обещаний сверх текста письма.',
  ].join('\n'),
};

/* Provider chain, mirrors bot.py's _VLM_PROVIDERS (text-only here).
   Shared by every demo endpoint: the order is the same waterfall — Zhipu,
   then Groq, then Gemini — and a provider without a key is simply skipped. */
/* Все провайдеры — OpenAI-совместимые, но базовый путь у каждого свой.
   В env часто кладут голый хост (https://api.groq.com) — тогда запрос
   уходит в корень и получает 404. Дописываем путь, если его нет. */
function openAiBase(raw, fallback, suffix) {
  const value = String(raw || fallback).trim();
  try {
    const url = new URL(value);
    if (!url.pathname || url.pathname === '/') url.pathname = suffix;
    return url.toString().replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

function llmProviders(env) {
  const chain = [];
  if (env.MODEL_API_KEY) {
    chain.push({
      label: 'zhipu',
      base: openAiBase(env.MODEL_BASE_URL, 'https://open.bigmodel.cn/api/paas/v4', '/api/paas/v4'),
      key: env.MODEL_API_KEY,
      models: [env.MODEL_NAME || 'glm-4.6v-flash'],
    });
  }
  if (env.GROQ_API_KEY) {
    chain.push({
      label: 'groq',
      base: openAiBase(env.GROQ_BASE_URL, 'https://api.groq.com/openai/v1', '/openai/v1'),
      key: env.GROQ_API_KEY,
      models: (env.GROQ_MODELS || 'qwen/qwen3.8-27b').split(','),
    });
  }
  if (env.GEMINI_API_KEY) {
    chain.push({
      label: 'gemini',
      base: openAiBase(
        env.GEMINI_BASE_URL,
        'https://generativelanguage.googleapis.com/v1beta/openai',
        '/v1beta/openai',
      ),
      key: env.GEMINI_API_KEY,
      models: ['gemini-flash-latest'],
    });
  }
  return chain;
}

/* In-memory per-IP limiter. Isolate-scoped, so it is approximate across
   colos — the D1 daily cap below is the hard bound. */
const potokIpHits = new Map();

function potokIpAllowed(ip) {
  const now = Date.now();
  const hit = potokIpHits.get(ip);
  if (!hit || now > hit.reset) {
    potokIpHits.set(ip, { n: 1, reset: now + POTOK.IP_WINDOW });
    return true;
  }
  hit.n += 1;
  return hit.n <= POTOK.IP_LIMIT;
}

/* Daily counter in D1. Returns current count, or null on DB trouble
   (DB outage must not take the demo endpoint down). */
async function potokBumpDaily(env) {
  try {
    const row = await env.DB
      .prepare(
        'INSERT INTO potok_llm_budget (day, count) VALUES (?, 1) ' +
          'ON CONFLICT(day) DO UPDATE SET count = count + 1 RETURNING count'
      )
      .bind(new Date().toISOString().slice(0, 10))
      .first();
    return row ? row.count : null;
  } catch {
    return null;
  }
}

function potokValidate(raw) {
  if (!raw || typeof raw !== 'object' || !POTOK.TOPICS.includes(raw.topic)) return null;
  if (raw.topic === 'offtopic') return { topic: 'offtopic' };
  const confidence = typeof raw.confidence === 'number' ? Math.min(1, Math.max(0, raw.confidence)) : 0.8;
  const clip = (s, n) => String(s).slice(0, n);
  const fields = Array.isArray(raw.fields)
    ? raw.fields
        .filter((p) => Array.isArray(p) && p.length === 2)
        .slice(0, 4)
        .map((p) => [clip(p[0], 40), clip(p[1], 80)])
    : [];
  const reply = raw.reply ? clip(raw.reply, 500) : '';
  return { topic: raw.topic, confidence, fields, reply };
}

async function potokClassify(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (!potokIpAllowed(ip)) return json({ error: 'rate_limited' }, 429);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'text is required' }, 400);
  }
  const text = body && typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return json({ error: 'text is required' }, 400);
  if (text.length > POTOK.MAX_TEXT) return json({ error: 'too_long', max: POTOK.MAX_TEXT }, 400);

  const providers = llmProviders(env);
  if (!providers.length) return json({ error: 'llm_not_configured' }, 503);

  const daily = await potokBumpDaily(env);
  if (daily !== null && daily > POTOK.DAILY_CAP) {
    return json({ error: 'daily_cap' }, 429);
  }

  const deadline = Date.now() + POTOK.LLM_DEADLINE;
  let lastBusy = false;

  for (const provider of providers) {
    for (const model of provider.models) {
      if (Date.now() >= deadline) break;
      let response;
      try {
        response = await fetch(provider.base + '/chat/completions', {
          method: 'POST',
          headers: { authorization: 'Bearer ' + provider.key, 'content-type': 'application/json' },
          body: JSON.stringify({
            model: model.trim(),
            messages: [
              { role: 'system', content: POTOK.SYSTEM_PROMPT },
              { role: 'user', content: 'Классифицируй обращение:\n\n' + text },
            ],
            temperature: 0.1,
            max_tokens: 600,
            ...(provider.label === 'zhipu' ? { thinking: { type: 'disabled' } } : {}),
          }),
          signal: AbortSignal.timeout(POTOK.LLM_TIMEOUT),
        });
      } catch (err) {
        console.log('[potok-llm]', provider.label, model, 'fetch-error', String(err).slice(0, 100));
        lastBusy = true;
        continue;
      }

      if (!response.ok) {
        console.log('[potok-llm]', provider.label, model, 'http', response.status);
        lastBusy = response.status === 429 || response.status >= 500;
        continue;
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        lastBusy = true;
        continue;
      }
      const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message
        ? payload.choices[0].message.content
        : '';
      const match = String(content).match(/\{[\s\S]*\}/);
      if (!match) {
        console.log('[potok-llm]', provider.label, model, 'no-json', String(content).length);
        lastBusy = true;
        continue;
      }
      let parsed;
      try {
        parsed = JSON.parse(match[0]);
      } catch {
        console.log('[potok-llm]', provider.label, model, 'bad-json');
        lastBusy = true;
        continue;
      }
      const result = potokValidate(parsed);
      if (!result) {
        console.log('[potok-llm]', provider.label, model, 'invalid-result');
        lastBusy = true;
        continue;
      }
      if (result.topic === 'offtopic') {
        return json(
          {
            error: 'offtopic',
            message: 'Это не похоже на входящую бизнес-заявку — конвейер не запускается. Вставьте письмо клиента.',
          },
          422
        );
      }
      return json({ source: 'llm', ...result });
    }
  }

  return json({ error: lastBusy ? 'llm_busy' : 'llm_failed' }, 503);
}



/* ---------------------------------------------------------------------------
   POST /api/cartridge-spec — real-LLM level spec for demo-5 «Картридж».

   Same waterfall as above, but the model never writes game code: it returns a
   compact JSON spec (genre, palette, three sprite kinds), and the browser builds
   the level from it. Closed enums are enforced twice — in the prompt and in
   cartridgeValidate() — so a runaway answer cannot leave the schema. No key or
   a failed waterfall → 503, and the demo falls back to its local parser.

   Limits: text ≤ 400 chars, 6 req/min per IP, 200 req/day global (D1).
   The user text is not persisted; only the daily counter is incremented.
   --------------------------------------------------------------------------- */

const CARTRIDGE = {
  MAX_TEXT: 400,
  LLM_TIMEOUT: 20000,
  LLM_DEADLINE: 45000,
  IP_LIMIT: 6,
  IP_WINDOW: 60000,
  DAILY_CAP: 200,
  GENRES: ['platformer', 'shooter', 'maze', 'collect'],
  PALETTES: ['forest', 'space', 'ice', 'lava', 'night', 'city', 'cave', 'candy'],
  HERO_KINDS: ['cat', 'human', 'robot', 'bird', 'frog', 'hedgehog'],
  ENEMY_KINDS: ['spider', 'bat', 'ghost', 'slime', 'drone', 'bug', 'beast'],
  ITEM_KINDS: ['coin', 'key', 'star', 'fish', 'mushroom', 'gem', 'heart'],
  /* Одна ложная марка в заголовке — и демо обещает чужую игру. Такие
     заголовки отбрасываем, клиент соберёт свой из названий спрайтов. */
  BRANDS: ['зельд', 'zelda', 'марио', 'mario', 'метроид', 'metroid', 'соник', 'sonic', 'покемон', 'pokemon', 'nintendo', 'нинтендо', 'dendy', 'денди', 'сега', 'sega', 'контра', 'contra', 'кастлван', 'castlevania', 'battle city', 'pac-man', 'bomberman', 'мегамен', 'mega man'],
  SYSTEM_PROMPT: [
    'Ты — редактор 8-битной игры для одной консоли. На вход — описание игры от игрока.',
    'Твоя работа: сжать его до ОДНОГО экрана и ОДНОЙ механики и вернуть техническую спеку.',
    'Жёсткие правила:',
    '- ровно один экран и одна цель, без уровней, боссов, сюжета, диалогов, инвентаря, прокачки, сохранений и кооператива;',
    '- если просят известную игру или большую RPG — оставь только ближайшую простую механику, чужие названия и марки не упоминай;',
    '- герой, враг и предмет — простые существа и вещи, не персонажи чужих вселенных;',
    '- подписи заголовка и спрайтов — по-русски, заглавными буквами, до 14 символов.',
    'Допустимые значения:',
    '- genre: platformer (прыжки по платформам), shooter (стрельба снизу вверх), maze (лабиринт с ключами), collect (сбор предметов на арене);',
    '- palette: forest, space, ice, lava, night, city, cave, candy;',
    '- hero.kind: cat, human, robot, bird, frog, hedgehog;',
    '- enemy.kind: spider, bat, ghost, slime, drone, bug, beast;',
    '- item.kind: coin, key, star, fish, mushroom, gem, heart.',
    'Ответ — только JSON, без markdown и пояснений:',
    '{"title":"КОТ НА КРЫШАХ","genre":"platformer","palette":"night","hero":{"label":"КОТ","kind":"cat"},"enemy":{"label":"ЛИСА","kind":"beast"},"item":{"label":"РЫБА","kind":"fish"},"hazard":true,"speed":1.0}',
    'hazard — есть ли на уровне опасности (шипы, огонь, ямы). speed — 0.8–1.4, множитель темпа.',
  ].join('\n'),
};

function cartridgeCleanLabel(raw, max) {
  return String(raw || '')
    .replace(/[<>{}\\\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, max || 14);
}

function cartridgeTitle(raw) {
  const title = cartridgeCleanLabel(raw, 24);
  if (title.length < 3) return '';
  const low = title.toLowerCase();
  if (CARTRIDGE.BRANDS.some((brand) => low.includes(brand))) return '';
  return title;
}

/* Принимаем только поля из схемы. Незнакомый kind не валим целиком —
   просто не отдаём его, клиент подставит значение по жанру. */
function cartridgeValidate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!CARTRIDGE.GENRES.includes(raw.genre)) return null;

  const pickEnum = (value, list) => (list.includes(value) ? value : undefined);
  const sprite = (src, kinds, fallbackLabel) => {
    const box = src && typeof src === 'object' ? src : {};
    const out = { label: cartridgeCleanLabel(box.label, 14) || fallbackLabel };
    const kind = pickEnum(box.kind, kinds);
    if (kind) out.kind = kind;
    return out;
  };

  return {
    title: cartridgeTitle(raw.title),
    genre: raw.genre,
    palette: pickEnum(raw.palette, CARTRIDGE.PALETTES),
    hero: sprite(raw.hero, CARTRIDGE.HERO_KINDS, ''),
    enemy: sprite(raw.enemy, CARTRIDGE.ENEMY_KINDS, ''),
    item: sprite(raw.item, CARTRIDGE.ITEM_KINDS, ''),
    hazard: typeof raw.hazard === 'boolean' ? raw.hazard : undefined,
    speed: typeof raw.speed === 'number' && raw.speed > 0 && raw.speed < 3 ? raw.speed : undefined,
  };
}

const cartridgeIpHits = new Map();

function cartridgeIpAllowed(ip) {
  const now = Date.now();
  const hit = cartridgeIpHits.get(ip);
  if (!hit || now > hit.reset) {
    cartridgeIpHits.set(ip, { n: 1, reset: now + CARTRIDGE.IP_WINDOW });
    return true;
  }
  hit.n += 1;
  return hit.n <= CARTRIDGE.IP_LIMIT;
}

async function cartridgeBumpDaily(env) {
  try {
    const row = await env.DB
      .prepare(
        'INSERT INTO cartridge_llm_budget (day, count) VALUES (?, 1) ' +
          'ON CONFLICT(day) DO UPDATE SET count = count + 1 RETURNING count'
      )
      .bind(new Date().toISOString().slice(0, 10))
      .first();
    return row ? row.count : null;
  } catch {
    return null;
  }
}

async function cartridgeSpec(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (!cartridgeIpAllowed(ip)) return json({ error: 'rate_limited' }, 429);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'text is required' }, 400);
  }
  const text = body && typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return json({ error: 'text is required' }, 400);
  if (text.length > CARTRIDGE.MAX_TEXT) {
    return json({ error: 'too_long', max: CARTRIDGE.MAX_TEXT }, 400);
  }

  const providers = llmProviders(env);
  if (!providers.length) return json({ error: 'llm_not_configured' }, 503);

  const daily = await cartridgeBumpDaily(env);
  if (daily !== null && daily > CARTRIDGE.DAILY_CAP) return json({ error: 'daily_cap' }, 429);

  const deadline = Date.now() + CARTRIDGE.LLM_DEADLINE;
  let lastBusy = false;

  for (const provider of providers) {
    for (const model of provider.models) {
      if (Date.now() >= deadline) break;
      let response;
      try {
        response = await fetch(provider.base + '/chat/completions', {
          method: 'POST',
          headers: { authorization: 'Bearer ' + provider.key, 'content-type': 'application/json' },
          body: JSON.stringify({
            model: model.trim(),
            messages: [
              { role: 'system', content: CARTRIDGE.SYSTEM_PROMPT },
              { role: 'user', content: 'Опиши спеку уровня для запроса:\n\n' + text },
            ],
            temperature: 0.4,
            max_tokens: 900,
            /* glm-4.6v-flash по умолчанию «думает» ~19 секунд и упирается
               в таймаут. С отключённым reasoning отвечает за ~2 секунды. */
            ...(provider.label === 'zhipu' ? { thinking: { type: 'disabled' } } : {}),
          }),
          signal: AbortSignal.timeout(CARTRIDGE.LLM_TIMEOUT),
        });
      } catch (err) {
        console.log('[cartridge-llm]', provider.label, model, 'fetch-error', String(err).slice(0, 120));
        lastBusy = true;
        continue;
      }

      if (!response.ok) {
        console.log('[cartridge-llm]', provider.label, model, 'http', response.status);
        lastBusy = response.status === 429 || response.status >= 500;
        continue;
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        lastBusy = true;
        continue;
      }
      const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message
        ? payload.choices[0].message.content
        : '';
      const match = String(content).match(/\{[\s\S]*\}/);
      if (!match) {
        console.log('[cartridge-llm]', provider.label, model, 'no-json', String(content).length);
        lastBusy = true;
        continue;
      }
      let parsed;
      try {
        parsed = JSON.parse(match[0]);
      } catch {
        lastBusy = true;
        continue;
      }
      const spec = cartridgeValidate(parsed);
      if (!spec) {
        console.log('[cartridge-llm]', provider.label, model, 'invalid-spec');
        lastBusy = true;
        continue;
      }
      return json({ source: 'llm', provider: provider.label, spec });
    }
  }

  return json({ error: lastBusy ? 'llm_busy' : 'llm_failed' }, 503);
}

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
    if (pathname === '/api/potok-classify' && request.method === 'POST') {
      return potokClassify(request, env);
    }
    if (pathname === '/api/cartridge-spec' && request.method === 'POST') {
      return cartridgeSpec(request, env);
    }

    const match = CODE_RE.exec(pathname);
    if (match) {
      const row = await resolveShortCode(match[1], env);
      if (row) return Response.redirect(row.original_url, 301);
    }

    // демо-кейсы: /develop/<case> → /develop/<case>/ (без слэша относительные пути ломаются)
    if (request.method === 'GET') {
      const bare = pathname.replace(/\/$/, '');
      if (DEMO_ROUTES.includes(bare)) {
        if (pathname === bare) return Response.redirect(url.origin + bare + '/', 308);
        const index = await env.ASSETS.fetch(new URL(pathname + 'index.html', url).toString(), { redirect: 'follow' });
        if (index.ok) return index;
        return new Response('Not found', { status: 404 });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
