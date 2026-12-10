import { bumpDailyCounter } from './store.mjs';
import { clientIp, json } from './http.mjs';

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

function llmProviders(env = process.env) {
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

export async function potokClassify(request) {
  const ip = clientIp(request);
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

  const providers = llmProviders();
  if (!providers.length) return json({ error: 'llm_not_configured' }, 503);

  const daily = await bumpDailyCounter('potok', POTOK.DAILY_CAP);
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
          422,
        );
      }
      return json({ source: 'llm', ...result });
    }
  }

  return json({ error: lastBusy ? 'llm_busy' : 'llm_failed' }, 503);
}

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

export async function cartridgeSpec(request) {
  const ip = clientIp(request);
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

  const providers = llmProviders();
  if (!providers.length) return json({ error: 'llm_not_configured' }, 503);

  const daily = await bumpDailyCounter('cartridge', CARTRIDGE.DAILY_CAP);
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
        lastBusy = true;
        continue;
      }
      return json({ source: 'llm', provider: provider.label, spec });
    }
  }

  return json({ error: lastBusy ? 'llm_busy' : 'llm_failed' }, 503);
}
