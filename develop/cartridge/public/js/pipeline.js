/* ============================================================
   КАРТРИДЖ — конвейер запроса (демо-кейс 05)

   Задача: превратить свободный текст в СПЕКУ одного уровня.
   Не в код и не в «игру целиком» — только в компактный JSON,
   по которому движок собирает картридж.

   Два источника спеки:
     1) POST /api/cartridge-spec — LLM с водопадом провайдеров
        (тот же приём, что в Lookernice/bot.py: Zhipu → Groq →
        Gemini, дедлайн, ретраи, жёсткая валидация ответа);
     2) buildLocal() — локальные правила. Работают без сети и
        включаются, когда модель не настроена или ответила мусором.

   Обе ветки проходят через normalizeSpec(): даже ответ модели
   не может вытащить за пределы схемы — жанр, палитра, виды
   спрайтов и длины строк здесь закрытые списки.
   ============================================================ */

(function (global) {
  'use strict';

  const LIMIT = 400;

  const GENRES = ['platformer', 'shooter', 'maze', 'collect'];
  const GENRE_LABEL = {
    platformer: 'ПЛАТФОРМЕР',
    shooter: 'ШУТЕР',
    maze: 'ЛАБИРИНТ',
    collect: 'СОБИРАЛКА',
  };

  /* Палитры — по 5–9 цветов, как в NES: фон, дальний план, земля, блок,
     три роли спрайтов. Никаких градиентов, только плоские цвета. */
  const PALETTES = {
    forest: {
      label: 'ЛЕС',
      bg: '#16241d', bg2: '#1d3226', hill: '#2c4f36', ground: '#4f7c35', ground2: '#2e5123',
      block: '#8a7444', block2: '#5c4c2a',
      hero: ['#f3d8a4', '#c07c40', '#fff2cd'],
      enemy: ['#d2544a', '#7a2c28', '#ff9d88'],
      item: ['#f7cc4a', '#a87c1a', '#fff0a8'],
      ui: '#e9e2cf', danger: '#e04a3f',
    },
    space: {
      label: 'КОСМОС',
      bg: '#0d1026', bg2: '#131a3a', hill: '#1d2a5c', ground: '#3b4a8f', ground2: '#232f63',
      block: '#5b6bb5', block2: '#38427c',
      hero: ['#9fe6d8', '#3f9a92', '#e6fffa'],
      enemy: ['#b07bff', '#5a3a9c', '#e1ccff'],
      item: ['#ffd34a', '#b0791a', '#fff3b8'],
      ui: '#dfe6ff', danger: '#ff6b6b',
    },
    ice: {
      label: 'ЛЁД',
      bg: '#0f1f2c', bg2: '#173449', hill: '#25536e', ground: '#b9e4ef', ground2: '#6f9fb5',
      block: '#8fc7d8', block2: '#4f7f95',
      hero: ['#f6b26b', '#a45e2d', '#ffe0b8'],
      enemy: ['#7f9ec9', '#3e5c86', '#c9ddf7'],
      item: ['#ff8fb1', '#a83f63', '#ffd0de'],
      ui: '#eaf6fb', danger: '#ff6b8a',
    },
    lava: {
      label: 'ЛАВА',
      bg: '#220d0c', bg2: '#331412', hill: '#5a1c15', ground: '#8c3a22', ground2: '#4c1e12',
      block: '#b0603a', block2: '#6d3520',
      hero: ['#ffd9a0', '#b06a2a', '#fff3d6'],
      enemy: ['#ff8b3d', '#8f3a12', '#ffc58a'],
      item: ['#ffe14a', '#a8911a', '#fff6b8'],
      ui: '#ffe9d6', danger: '#ff5a3c',
    },
    night: {
      label: 'НОЧЬ',
      bg: '#0c0d1c', bg2: '#15172c', hill: '#232744', ground: '#3c4266', ground2: '#242946',
      block: '#5a5f8c', block2: '#343858',
      hero: ['#e8e2ff', '#8a7fc0', '#ffffff'],
      enemy: ['#c15bd0', '#6b2c78', '#eaa8f2'],
      item: ['#8ef0a8', '#3c9257', '#d6ffe0'],
      ui: '#e6e4ff', danger: '#ff5f7a',
    },
    city: {
      label: 'ГОРОД',
      bg: '#130f24', bg2: '#1c1636', hill: '#2d2154', ground: '#46406e', ground2: '#2a2448',
      block: '#6b5f9e', block2: '#3f3766',
      hero: ['#7af0ff', '#2c8fa6', '#d8ffff'],
      enemy: ['#ff5fa8', '#9c2c60', '#ffb6d8'],
      item: ['#ffe95f', '#a8951c', '#fffbc0'],
      ui: '#e9e5ff', danger: '#ff5f7a',
    },
    cave: {
      label: 'ПЕЩЕРА',
      bg: '#141010', bg2: '#211819', hill: '#3a2a2a', ground: '#6a4f3c', ground2: '#3f2d22',
      block: '#8d6c4e', block2: '#5a4230',
      hero: ['#ffd7a1', '#b47a3f', '#fff0d2'],
      enemy: ['#8fbf5a', '#4a6b28', '#c9ee94'],
      item: ['#f0c04a', '#98741c', '#ffe9a8'],
      ui: '#f0e5d6', danger: '#e0553f',
    },
    candy: {
      label: 'СЛАДОСТИ',
      bg: '#2a1226', bg2: '#3d1936', hill: '#6b2a5c', ground: '#e08bbf', ground2: '#a45a8c',
      block: '#f2b5d6', block2: '#b7769c',
      hero: ['#fff0b8', '#c9a03c', '#fffbe0'],
      enemy: ['#8ee0ff', '#3c8fa8', '#d6f8ff'],
      item: ['#ff6b8f', '#a82c4c', '#ffc9d6'],
      ui: '#ffeaf6', danger: '#ff4d6d',
    },
  };

  const PALETTE_KEYS = Object.keys(PALETTES);

  const HERO_KINDS = ['cat', 'human', 'robot', 'bird', 'frog', 'hedgehog'];
  const ENEMY_KINDS = ['spider', 'bat', 'ghost', 'slime', 'drone', 'bug', 'beast'];
  const ITEM_KINDS = ['coin', 'key', 'star', 'fish', 'mushroom', 'gem', 'heart'];

  /* ---------- словари ---------- */

  const HEROES = [
    { roots: ['кот', 'кошк', 'котик', 'котен'], kind: 'cat', label: 'КОТ' },
    { roots: ['ежик', 'еж'], kind: 'hedgehog', label: 'ЁЖИК' }, 
    { roots: ['лис'], kind: 'cat', label: 'ЛИСА' },
    { roots: ['робот', 'киборг', 'андроид', 'мех'], kind: 'robot', label: 'РОБОТ' },
    { roots: ['ниндз', 'самура'], kind: 'human', label: 'НИНДЗЯ' },
    { roots: ['рыцар', 'витяз'], kind: 'human', label: 'РЫЦАРЬ' },
    { roots: ['космонавт', 'астронавт', 'пилот'], kind: 'human', label: 'ПИЛОТ' },
    { roots: ['пингвин'], kind: 'bird', label: 'ПИНГВИН' },
    { roots: ['птиц', 'вороб', 'ворон', 'снегир', 'сова'], kind: 'bird', label: 'ПТИЦА' },
    { roots: ['жаб', 'лягуш'], kind: 'frog', label: 'ЖАБА' },
    { roots: ['пчел', 'шмел'], kind: 'bird', label: 'ПЧЕЛА' },
    { roots: ['баба'], kind: 'human', label: 'БАБА-ЯГА' },
    { roots: ['дракон'], kind: 'robot', label: 'ДРАКОН' },
    { roots: ['человек', 'герой', 'бойц', 'солдат'], kind: 'human', label: 'ГЕРОЙ' },
  ];

  const ENEMIES = [
    { roots: ['паук'], kind: 'spider', label: 'ПАУК' },
    { roots: ['летуч', 'мыш'], kind: 'bat', label: 'МЫШЬ' },
    { roots: ['зомби'], kind: 'ghost', label: 'ЗОМБИ' },
    { roots: ['скелет'], kind: 'ghost', label: 'СКЕЛЕТ' },
    { roots: ['призрак', 'привид', 'дух'], kind: 'ghost', label: 'ПРИЗРАК' },
    { roots: ['пришел', 'инопланет', 'чужой'], kind: 'slime', label: 'ПРИШЕЛЕЦ' },
    { roots: ['слиз', 'медуз'], kind: 'slime', label: 'СЛИЗЬ' },
    { roots: ['гриб'], kind: 'slime', label: 'ГРИБ' },
    { roots: ['дрон', 'турель', 'робот'], kind: 'drone', label: 'ДРОН' },
    { roots: ['пчел', 'жук', 'оса'], kind: 'bug', label: 'ПЧЕЛА' },
    { roots: ['дракон'], kind: 'bat', label: 'ДРАКОН' },
    { roots: ['волк'], kind: 'beast', label: 'ВОЛК' },
    { roots: ['акул'], kind: 'slime', label: 'АКУЛА' },
    { roots: ['краб'], kind: 'spider', label: 'КРАБ' },
    { roots: ['охотник'], kind: 'ghost', label: 'ОХОТНИК' },
    { roots: ['лис'], kind: 'beast', label: 'ЛИСА' },
    { roots: ['охранник', 'страж'], kind: 'drone', label: 'СТРАЖ' },
  ];

  const ITEMS = [
    { roots: ['монет', 'золот', 'рубл'], kind: 'coin', label: 'МОНЕТА' },
    { roots: ['ключ'], kind: 'key', label: 'КЛЮЧ' },
    { roots: ['звезд'], kind: 'star', label: 'ЗВЕЗДА' },
    { roots: ['рыб'], kind: 'fish', label: 'РЫБА' },
    { roots: ['гриб'], kind: 'mushroom', label: 'ГРИБ' },
    { roots: ['кристалл', 'алмаз', 'самоцвет', 'изумруд'], kind: 'gem', label: 'КРИСТАЛЛ' },
    { roots: ['сердц', 'жизн'], kind: 'heart', label: 'СЕРДЦЕ' },
    { roots: ['конфет', 'сладк'], kind: 'gem', label: 'КОНФЕТА' },
    { roots: ['сыр'], kind: 'mushroom', label: 'СЫР' },
  ];

  const SETTINGS = [
    { roots: ['космос', 'космич', 'планет', 'галактик', 'орбит', 'астероид', 'луна', 'марс'], palette: 'space', label: 'КОСМОС' },
    { roots: ['лед', 'снег', 'зим', 'холод', 'мороз', 'арктик'], palette: 'ice', label: 'ЛЁД' },
    { roots: ['лава', 'огон', 'вулкан', 'ад', 'пепел', 'жар'], palette: 'lava', label: 'ЛАВА' },
    { roots: ['пещер', 'подземел', 'шахт', 'катакомб', 'рудник', 'данж'], palette: 'cave', label: 'ПЕЩЕРА' },
    { roots: ['ноч', 'тьма', 'темн', 'мрак', 'хэллоуин', 'кладбищ'], palette: 'night', label: 'НОЧЬ' },
    { roots: ['город', 'улиц', 'неон', 'кибер', 'крыш', 'башн', 'метро', 'завод'], palette: 'city', label: 'ГОРОД' },
    { roots: ['конфет', 'сладк', 'пряник', 'мармелад', 'торт'], palette: 'candy', label: 'СЛАДОСТИ' },
    { roots: ['лес', 'дерев', 'трав', 'джунгл', 'полян', 'цвет'], palette: 'forest', label: 'ЛЕС' },
  ];

  const FRANCHISES = [
    { roots: ['зельд', 'zelda'], name: 'The Legend of Zelda', genre: 'maze' },
    { roots: ['марио', 'mario'], name: 'Super Mario', genre: 'platformer' },
    { roots: ['метроид', 'metroid'], name: 'Metroid', genre: 'shooter' },
    { roots: ['соник', 'sonic'], name: 'Sonic the Hedgehog', genre: 'platformer' },
    { roots: ['контр'], name: 'Contra', genre: 'shooter' },
    { roots: ['мегамен', 'mega man', 'megaman'], name: 'Mega Man', genre: 'platformer' },
    { roots: ['кастлван', 'castlevania'], name: 'Castlevania', genre: 'platformer' },
    { roots: ['покемон', 'pokemon'], name: 'Pokémon', genre: 'collect' },
    { roots: ['финал фэнтези', 'final fantasy'], name: 'Final Fantasy', genre: 'maze' },
    { roots: ['танчик', 'battle city'], name: 'Battle City', genre: 'shooter' },
    { roots: ['пакман', 'pac-man', 'pacman'], name: 'Pac-Man', genre: 'maze' },
    { roots: ['бомбермен', 'bomberman'], name: 'Bomberman', genre: 'maze' },
    { roots: ['принц персии', 'prince of persia'], name: 'Prince of Persia', genre: 'platformer' },
    { roots: ['динозавр'], name: 'Dino', genre: 'platformer' },
  ];

  const GENRE_WORDS = {
    platformer: ['прыг', 'прыж', 'платформ', 'марио', 'соник', 'крыш', 'балкон', 'башн', 'побег', 'бег', 'дорож', 'уступ', 'скал'],
    shooter: ['шутер', 'стрел', 'выстрел', 'космос', 'космич', 'корабл', 'ракет', 'астероид', 'дрон', 'инопланет', 'тир', 'рейд', 'метроид', 'контра', 'лазер', 'пушк', 'оружие'],
    maze: ['лабиринт', 'подземел', 'данж', 'ключ', 'двер', 'выход', 'пещер', 'катакомб', 'зельд', 'квест', 'комнат', 'коридор'],
    collect: ['собер', 'собира', 'собрать', 'монет', 'гриб', 'ягод', 'конфет', 'арен', 'прят', 'пакман', 'полян', 'охота'],
  };

  /* Слова, которые задают механику, а не тему. «Прыгает» и «собирает»
     в одном запросе — это платформер: герой и предмет (кот, ёжик, гриб)
     сами по себе жанр не определяют. */
  const STRONG_WORDS = {
    platformer: ['прыг', 'прыж', 'платформ'],
    shooter: ['шутер', 'стрел', 'выстрел', 'тир'],
    maze: ['лабиринт', 'данж', 'катакомб'],
    collect: ['собер', 'собира', 'собрать'],
  };

  const BIG_WORDS = [
    { roots: ['босс'], label: 'боссы' },
    { roots: ['сюжет', 'истори', 'катсцен', 'диалог', 'сцена'], label: 'сюжет и диалоги' },
    { roots: ['инвентар', 'прокачк', 'апгрейд', 'экипиров', 'магазин', 'торговл'], label: 'инвентарь и прокачка' },
    { roots: ['открыт', 'карт мира', 'исследуй', 'огромн'], label: 'открытый мир' },
    { roots: ['мультиплеер', 'кооп', 'сетев', 'вдвоем', 'вместе'], label: 'кооператив' },
    { roots: ['сохранен', 'save'], label: 'сохранения' },
    { roots: ['рпг', 'rpg', 'опыт', 'характеристик'], label: 'RPG-система' },
  ];

  const LEVEL_WORDS = ['уровн', 'подземел', 'мир', 'этаж', 'комнат', 'босс'];

  /* ---------- утилиты ---------- */

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function normalizeText(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^a-zа-я0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function words(text) {
    return normalizeText(text).split(' ').filter(Boolean);
  }

  /* Корень + до 3 букв окончания. Так «кот» ловит «кота», но не «который». */
  function hasRoot(text, root) {
    const re = new RegExp('(^|[^a-zа-я0-9])' + root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[а-я]{0,3}($|[^a-zа-я0-9])');
    return re.test(text);
  }

  function findByRoots(text, dict) {
    for (const entry of dict) {
      for (const root of entry.roots) {
        if (hasRoot(text, root)) return entry;
      }
    }
    return null;
  }

  function pick(list, seed) {
    return list[seed % list.length];
  }

  function clamp(n, a, b) {
    return Math.min(b, Math.max(a, n));
  }

  function countLevels(text) {
    const m = text.match(/(\d+|два|три|четыре|пять|шесть|семь|восемь|девять|десять)\s+(уровн|подземел|мир|этаж|комнат|босс)/);
    if (!m) return 0;
    const map = { два: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10 };
    return map[m[1]] || parseInt(m[1], 10) || 0;
  }

  /* ---------- локальный разбор ---------- */

  function detectGenre(text) {
    const score = { platformer: 0, shooter: 0, maze: 0, collect: 0 };
    for (const genre of GENRES) {
      for (const root of GENRE_WORDS[genre]) {
        if (hasRoot(text, root)) score[genre] += STRONG_WORDS[genre].includes(root) ? 4 : 2;
      }
    }

    let franchise = null;
    for (const f of FRANCHISES) {
      if (f.roots.some((r) => hasRoot(text, r))) {
        franchise = f;
        break;
      }
    }
    if (franchise) score[franchise.genre] += 3;

    const ranked = GENRES.slice().sort((a, b) => score[b] - score[a]);
    const total = GENRES.reduce((sum, g) => sum + score[g], 0);
    const genre = ranked[0];
    const confidence = total ? clamp(score[genre] / total, 0.3, 0.96) : 0.35;

    return {
      genre: score[genre] === 0 ? 'platformer' : genre,
      confidence,
      franchise,
      signals: score,
    };
  }

  function detectScope(text, franchise, levelCount) {
    const trimmed = [];
    const seen = new Set();

    if (franchise) {
      trimmed.push('чужая вселенная: ' + franchise.name);
      seen.add('franchise');
    }

    for (const big of BIG_WORDS) {
      if (big.roots.some((r) => hasRoot(text, r))) {
        trimmed.push(big.label);
        seen.add(big.label);
      }
    }

    if (levelCount > 1) {
      trimmed.push(levelCount + ' уровней');
      seen.add('levels');
    } else if (hasRoot(text, 'уровн') && !trimmed.includes('несколько уровней')) {
      trimmed.push('несколько уровней');
      seen.add('levels');
    }

    const long = text.length > 240;
    if (long) trimmed.push('детали длиной ' + text.length + ' симв.');

    return {
      trimmed,
      capped: trimmed.length > 0,
      note: trimmed.length
        ? 'запрос обрезан до одного экрана и одной механики'
        : 'запрос уже помещается в один экран',
    };
  }

  function traceFor(spec, scope, meta) {
    const m = meta || {};
    const sourceLabel = m.source === 'llm'
      ? 'модель' + (m.provider ? ' · ' + m.provider : '')
      : 'правила';
    const confidence = typeof m.confidence === 'number'
      ? Math.round(m.confidence * 100) + '%'
      : '';

    return [
      {
        id: 'intake',
        name: 'ПРИЁМ',
        detail: (m.raw ? '«' + m.raw.slice(0, 46) + (m.raw.length > 46 ? '…' : '') + '»' : 'пустой запрос')
          + ' · ' + (m.raw ? m.raw.length : 0) + ' симв.',
        status: m.raw ? 'ok' : 'warn',
      },
      {
        id: 'intent',
        name: 'РАЗБОР',
        detail: GENRE_LABEL[spec.genre] + ' · ' + spec.hero.label + ' / ' + spec.enemy.label
          + ' / ' + spec.item.label + ' · ' + sourceLabel + (confidence ? ', ' + confidence : ''),
        status: 'ok',
      },
      {
        id: 'scope',
        name: 'ОТСЕЧЕНИЕ',
        detail: scope && scope.trimmed && scope.trimmed.length
          ? '− ' + scope.trimmed.slice(0, 3).join(', ') + (scope.trimmed.length > 3 ? '…' : '') + ' · 1 экран'
          : 'уже один экран · 1 механика',
        status: scope && scope.trimmed && scope.trimmed.length ? 'warn' : 'ok',
      },
      {
        id: 'contract',
        name: 'КОНТРАКТ',
        detail: 'JSON · 9 полей · схема v1 · жанр закрыт списком',
        status: 'ok',
      },
      {
        id: 'palette',
        name: 'ПАЛИТРА',
        detail: PALETTES[spec.palette].label + ' · 8 цветов · без градиентов',
        status: 'ok',
      },
      {
        id: 'tiles',
        name: 'СПРАЙТЫ',
        detail: 'тайлы 8×8 · герой 12×16 · враг 12×12 · под палитру',
        status: 'ok',
      },
      {
        id: 'layout',
        name: 'УРОВЕНЬ',
        detail: 'сид ' + (spec.seed >>> 0).toString(16) + ' · ' + (spec.genre === 'platformer' ? '3 экрана' : '1 экран'),
        status: 'ok',
      },
      {
        id: 'build',
        name: 'СБОРКА',
        detail: 'картридж ' + spec.code + ' · 256×240 · 60 fps',
        status: 'ok',
      },
    ];
  }

  function buildLocal(rawText) {
    const raw = String(rawText || '').trim().slice(0, LIMIT);
    const text = normalizeText(raw);
    const seed = hash(raw || 'cartridge');

    const genreInfo = detectGenre(text);
    const levelCount = countLevels(text);
    const scope = detectScope(text, genreInfo.franchise, levelCount);

    const heroHit = findByRoots(text, HEROES);
    const enemyHit = findByRoots(text, ENEMIES);
    const itemHit = findByRoots(text, ITEMS);
    const settingHit = findByRoots(text, SETTINGS);

    const defaults = {
      platformer: { hero: 'cat', enemy: 'slime', item: 'fish', palette: 'forest' },
      shooter: { hero: 'robot', enemy: 'drone', item: 'star', palette: 'space' },
      maze: { hero: 'human', enemy: 'ghost', item: 'key', palette: 'cave' },
      collect: { hero: 'cat', enemy: 'bat', item: 'mushroom', palette: 'forest' },
    }[genreInfo.genre];

    const heroLabel = heroHit ? heroHit.label : 'ГЕРОЙ';
    const enemyLabel = enemyHit && (!heroHit || enemyHit.label !== heroHit.label)
      ? enemyHit.label
      : ENEMIES.find((e) => e.kind === defaults.enemy).label;
    const itemLabel = itemHit ? itemHit.label : ITEMS.find((i) => i.kind === defaults.item).label;

    const spec = {
      v: 1,
      seed,
      code: 'CTR-' + seed.toString(16).toUpperCase().padStart(8, '0').slice(0, 4),
      title: '',
      genre: genreInfo.genre,
      hero: { label: heroLabel, kind: heroHit ? heroHit.kind : defaults.hero },
      enemy: {
        label: enemyLabel,
        kind: enemyHit && enemyHit.label !== heroLabel ? enemyHit.kind : defaults.enemy,
      },
      item: { label: itemLabel, kind: itemHit ? itemHit.kind : defaults.item },
      palette: settingHit ? settingHit.palette : defaults.palette,
      hazard: /огон|лав|шип|яма|пропаст|мина|яд/.test(text) || genreInfo.genre !== 'collect',
      speed: clamp(0.9 + (seed % 5) * 0.08, 0.9, 1.3),
      cut: scope.trimmed.slice(0, 5),
      source: 'local',
    };

    spec.title = makeTitle(spec, seed);

    const trace = traceFor(spec, scope, {
      raw,
      confidence: genreInfo.confidence,
      source: 'local',
    });

    return { spec, trace, scope, genreInfo, source: 'local' };
  }

  /* ---------- заголовок ---------- */

  function makeTitle(spec, seed) {
    const hero = String(spec.hero.label || 'ГЕРОЙ').slice(0, 12);
    const enemy = String(spec.enemy.label || 'ВРАГ').slice(0, 12);
    const item = String(spec.item.label || 'ПРЕДМЕТ').slice(0, 12);
    const nouns = {
      platformer: ['ПОБЕГ', 'ПРЫЖОК', 'ДОРОГА'],
      shooter: ['РЕЙД', 'АТАКА', 'ЗАЛП'],
      maze: ['ЛАБИРИНТ', 'ВЫХОД', 'ТАЙНА'],
      collect: ['ОХОТА', 'СБОР', 'ПОГОНЯ'],
    }[spec.genre] || ['ИГРА'];

    const noun = pick(nouns, seed);
    const candidates = [
      hero + ': ' + noun,
      hero + ' VS ' + enemy,
      enemy + ': АТАКА',
      hero + ': ' + pick(nouns, seed >>> 3),
      'АРЕНА: ' + hero,
    ];

    for (const c of candidates) {
      if (c.length <= 24) return c;
    }
    return (hero.slice(0, 10) + ': ' + noun).slice(0, 24);
  }

  /* ---------- нормализация (сюда же приходит ответ модели) ---------- */

  function cleanLabel(raw, fallback) {
    const s = String(raw || '')
      .replace(/[<>{}\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase()
      .slice(0, 18);
    return s || fallback;
  }

  function normalizeSpec(raw, base) {
    const fallback = base || buildLocal('').spec;
    const src = raw && typeof raw === 'object' ? raw : {};

    const genre = GENRES.includes(src.genre) ? src.genre : fallback.genre;
    const palette = PALETTE_KEYS.includes(src.palette) ? src.palette : fallback.palette;

    const heroSrc = src.hero && typeof src.hero === 'object' ? src.hero : {};
    const enemySrc = src.enemy && typeof src.enemy === 'object' ? src.enemy : {};
    const itemSrc = src.item && typeof src.item === 'object' ? src.item : {};

    const heroKind = HERO_KINDS.includes(heroSrc.kind) ? heroSrc.kind : fallback.hero.kind;
    const enemyKind = ENEMY_KINDS.includes(enemySrc.kind) ? enemySrc.kind : fallback.enemy.kind;
    const itemKind = ITEM_KINDS.includes(itemSrc.kind) ? itemSrc.kind : fallback.item.kind;

    const seed = Number.isFinite(src.seed) ? Math.abs(Math.trunc(src.seed)) : fallback.seed;

    const spec = {
      v: 1,
      seed,
      code: 'CTR-' + (seed >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4),
      title: '',
      genre,
      hero: { label: cleanLabel(heroSrc.label, fallback.hero.label), kind: heroKind },
      enemy: { label: cleanLabel(enemySrc.label, fallback.enemy.label), kind: enemyKind },
      item: { label: cleanLabel(itemSrc.label, fallback.item.label), kind: itemKind },
      palette,
      hazard: typeof src.hazard === 'boolean' ? src.hazard : fallback.hazard,
      speed: clamp(Number.isFinite(src.speed) ? src.speed : fallback.speed, 0.8, 1.4),
      cut: Array.isArray(src.cut) ? src.cut.slice(0, 5).map((s) => String(s).slice(0, 40)) : fallback.cut,
      source: src.source === 'llm' ? 'llm' : 'local',
    };

    const title = cleanLabel(src.title, '');
    /* Чужую марку в заголовок не пускаем даже из ответа модели:
       «ZELDA» на обложке — это обещание чужой игры. */
    const brand = title && ['ЗЕЛЬД', 'ZELDA', 'МАРИО', 'MARIO', 'МЕТРОИД', 'METROID', 'СОНИК', 'SONIC', 'ПОКЕМОН', 'POKEMON', 'NINTENDO', 'НИНТЕНДО', 'DENDY', 'ДЕНДИ', 'СЕГА', 'SEGA', 'КОНТРА', 'CONTRA', 'CASTLEVANIA', 'BOMBERMAN', 'PAC-MAN', 'MEGA MAN'].some((word) => title.includes(word));
    spec.title = title && title.length >= 3 && !brand ? title.slice(0, 24) : makeTitle(spec, seed);

    return spec;
  }

  function controlsFor(genre) {
    return {
      platformer: { move: '← →', action: 'Z / ПРОБЕЛ — ПРЫЖОК', goal: 'СОБЕРИ ВСЁ И ДОЙДИ ДО ВЫХОДА' },
      shooter: { move: '← →', action: 'Z / ПРОБЕЛ — ОГОНЬ', goal: 'УНИЧТОЖЬ 15 ЦЕЛЕЙ' },
      maze: { move: 'СТРЕЛКИ', action: 'ТОЛКАТЬ СТЕНЫ НЕЛЬЗЯ', goal: 'НАЙДИ 3 КЛЮЧА И ВЫХОД' },
      collect: { move: 'СТРЕЛКИ / WASD', action: 'УВОРАЧИВАЙСЯ', goal: 'СОБЕРИ 12 ПРЕДМЕТОВ' },
    }[genre];
  }

  const PRESETS = [
    {
      tag: 'ПЛАТФОРМЕР',
      text: 'кот прыгает по крышам ночного города и собирает рыбу, а его догоняют лисы',
      title: 'КОТ НА КРЫШАХ',
    },
    {
      tag: 'ШУТЕР',
      text: 'космический шутер: робот летит через пояс астероидов и стреляет по дронам',
      title: 'ЗВЁЗДНЫЙ РЕЙД',
    },
    {
      tag: 'ЛАБИРИНТ',
      text: 'лабиринт в подземелье: собери три ключа, найди выход, не попадись призраку',
      title: 'ПЕЩЕРА КЛЮЧЕЙ',
    },
    {
      tag: 'СОБИРАЛКА',
      text: 'ёжик собирает грибы на поляне, а лисы и волки его догоняют',
      title: 'ЕЖИК И ГРИБЫ',
    },
    {
      tag: 'ОБРЕЗАНО',
      text: 'Зельда целиком: восемь подземелий, боссы, инвентарь, сюжет и открытый мир',
      title: 'ЗЕЛЬДА',
    },
    {
      tag: 'ОБРЕЗАНО',
      text: 'Метроид: исследуй огромную планету, открой карту, прокачай пушку и победи трёх боссов',
      title: 'МЕТРОИД',
    },
  ];

  function defaultPrompt() {
    return PRESETS[0].text;
  }

  global.CART = {
    LIMIT,
    GENRES,
    GENRE_LABEL,
    PALETTES,
    PALETTE_KEYS,
    HERO_KINDS,
    ENEMY_KINDS,
    ITEM_KINDS,
    PRESETS,
    buildLocal,
    traceFor,
    normalizeSpec,
    makeTitle,
    controlsFor,
    normalizeText,
    defaultPrompt,
    hash,
  };
})(window);
