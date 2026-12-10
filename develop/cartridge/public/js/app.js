/* ============================================================
   КАРТРИДЖ — интерфейс демо-кейса 05.

   Связывает три части:
     pipeline.js — текст → спека (модель или локальные правила);
     engine.js   — спека → играбельный уровень на canvas;
     этот файл   — форма, анимация конвейера, бейдж источника,
                   управление, скачивание лейбла и спеки.

   Модель вызывается только если на сервере есть ключи. Любая
   ошибка сети, таймаут или 503 — тихий откат к правилам с честной
   подписью «ПРАВИЛА · БЕЗ МОДЕЛИ».
   ============================================================ */

(function () {
  'use strict';

  const CART = window.CART;
  if (!CART) return;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const els = {
    prompt: $('#prompt'),
    counter: $('#counter'),
    presets: $('#presets'),
    buildBtn: $('#buildBtn'),
    stages: $('#stages'),
    badge: $('#sourceBadge'),
    hint: $('#genHint'),
    traceTime: $('#traceTime'),
    heroCanvas: $('#heroScreen'),
    play: $('#play'),
    gameTitle: $('#gameTitle'),
    gameMeta: $('#gameMeta'),
    goal: $('#goal'),
    controls: $('#controls'),
    canvas: $('#game'),
    startBtn: $('#startBtn'),
    muteBtn: $('#muteBtn'),
    restartBtn: $('#restartBtn'),
    pad: $('#pad'),
    specJson: $('#specJson'),
    copyBtn: $('#copyBtn'),
    labelBtn: $('#labelBtn'),
    jsonBtn: $('#jsonBtn'),
    cutNote: $('#cutNote'),
    cutTry: $('#cutTry'),
    shelfGrid: $('#shelfGrid'),
    nav: $('#nav'),
    burger: $('#burger'),
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
  const stageDelay = () => (reduced.matches ? 0 : 230);

  const STAGE_NAMES = ['ПРИЁМ', 'РАЗБОР', 'ОТСЕЧЕНИЕ', 'КОНТРАКТ', 'ПАЛИТРА', 'СПРАЙТЫ', 'УРОВЕНЬ', 'СБОРКА'];

  let stageEls = [];
  let game = null;
  let building = false;
  let muted = false;
  let currentSpec = null;
  let activePreset = 0;

  /* ------------------------------------------------------------
     инициализация интерфейса
     ------------------------------------------------------------ */

  function updateCounter() {
    const n = els.prompt.value.length;
    els.counter.textContent = n + ' / ' + CART.LIMIT;
    els.counter.classList.toggle('is-over', n >= CART.LIMIT);
  }

  function renderPresets() {
    const frag = document.createDocumentFragment();
    CART.PRESETS.forEach((preset, index) => {
      const local = CART.buildLocal(preset.text);
      const tag = preset.tag === 'ОБРЕЗАНО' ? 'ОБРЕЗАНО' : CART.GENRE_LABEL[local.spec.genre];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset';
      btn.dataset.index = String(index);
      btn.textContent = tag + ' · ' + preset.title;
      btn.addEventListener('click', () => {
        loadPrompt(index);
        els.prompt.focus({ preventScroll: true });
      });
      frag.appendChild(btn);
    });
    els.presets.appendChild(frag);
  }

  /* Полка нарисована статично, но жанр и палитра на карточке должны
     совпадать с тем, что реально соберётся из этого запроса. */
  function syncShelf() {
    if (!els.shelfGrid) return;
    $$('.cart', els.shelfGrid).forEach((card) => {
      const preset = CART.PRESETS[Number(card.dataset.preset)];
      if (!preset) return;
      const local = CART.buildLocal(preset.text);
      const meta = $('.cart__meta', card);
      const title = $('.cart__title', card);
      if (meta) {
        meta.textContent =
          CART.GENRE_LABEL[local.spec.genre] + ' · ' +
          (CART.PALETTES[local.spec.palette] || CART.PALETTES.forest).label;
      }
      if (title) title.textContent = preset.title;
    });
  }

  function loadPrompt(index) {
    const preset = CART.PRESETS[index];
    if (!preset) return;
    activePreset = index;
    els.prompt.value = preset.text;
    updateCounter();
    $$('.preset', els.presets).forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.index) === index);
    });
  }

  function resetStages() {
    els.stages.textContent = '';
    stageEls = STAGE_NAMES.map((name, index) => {
      const li = document.createElement('li');
      li.className = 'stage';

      const num = document.createElement('span');
      num.className = 'stage__num';
      num.textContent = String(index + 1).padStart(2, '0');

      const title = document.createElement('span');
      title.className = 'stage__name';
      title.textContent = name;

      const dot = document.createElement('span');
      dot.className = 'stage__dot';
      dot.setAttribute('aria-hidden', 'true');

      const detail = document.createElement('span');
      detail.className = 'stage__detail';
      detail.textContent = '—';

      li.append(num, title, dot, detail);
      els.stages.appendChild(li);
      return { li, detail };
    });
  }

  function applyStage(index, item, state) {
    const el = stageEls[index];
    if (!el || !item) return;
    el.li.classList.remove('is-active', 'is-done', 'is-warn');
    if (state === 'active') el.li.classList.add('is-active');
    if (state === 'done') el.li.classList.add('is-done');
    if (state === 'warn') el.li.classList.add('is-warn');
    el.detail.textContent = item.detail || '—';
  }

  function setBadge(kind, text) {
    els.badge.className = 'badge badge--' + kind;
    els.badge.textContent = text;
  }

  function setBusy(busy) {
    building = busy;
    els.buildBtn.disabled = busy;
    els.buildBtn.innerHTML = busy
      ? '<span class="btn__glyph" aria-hidden="true">▮</span> СОБИРАЕМ…'
      : '<span class="btn__glyph" aria-hidden="true">▶</span> СОБРАТЬ КАРТРИДЖ';
    if (busy) setBadge('busy', 'КОНВЕЙЕР');
  }

  /* ------------------------------------------------------------
     запрос к модели
     ------------------------------------------------------------ */

  async function requestSpec(text) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/api/cartridge-spec', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      if (!response.ok) return { error: 'http_' + response.status };
      const data = await response.json();
      if (!data || !data.spec || typeof data.spec !== 'object') return { error: 'bad_payload' };
      return { spec: data.spec, provider: data.provider || 'модель' };
    } catch (error) {
      return { error: error && error.name === 'AbortError' ? 'timeout' : 'network' };
    } finally {
      clearTimeout(timer);
    }
  }

  function fallbackReason(error) {
    switch (error) {
      case 'llm_not_configured':
        return 'Модель на сервере не настроена — спеку собрали локальные правила. Игра от этого не хуже.';
      case 'timeout':
        return 'Модель не успела за 15 секунд — включились локальные правила.';
      case 'rate_limited':
      case 'http_429':
        return 'Лимит запросов на сегодня исчерпан — на этот раз правила.';
      case 'network':
      case 'http_404':
        return 'Сервер модели отсюда недоступен — спеку собрали локальные правила.';
      case 'bad_payload':
        return 'Модель ответила не по схеме — правила собрали уровень сами.';
      default:
        return 'Модель не ответила — спеку собрали локальные правила.';
    }
  }

  /* ------------------------------------------------------------
     сборка картриджа
     ------------------------------------------------------------ */

  async function build(rawInput) {
    if (building) return;

    const raw = (rawInput || '').trim().slice(0, CART.LIMIT) || CART.defaultPrompt();
    els.prompt.value = raw;
    updateCounter();

    setBusy(true);
    resetStages();
    els.traceTime.textContent = '0.0 с';
    els.hint.textContent = 'Отправляем запрос по водопаду и режем лишнее.';

    const started = performance.now();
    const local = CART.buildLocal(raw);
    const request = requestSpec(raw);

    applyStage(0, local.trace[0], 'active');
    await sleep(stageDelay());
    applyStage(0, local.trace[0], local.trace[0].status === 'warn' ? 'warn' : 'done');

    const waiting = { ...local.trace[1], detail: local.trace[1].detail + ' · ждём модель' };
    applyStage(1, waiting, 'active');
    const net = await request;

    let spec;
    let trace;
    if (net && net.spec) {
      spec = CART.normalizeSpec(
        { ...net.spec, seed: local.spec.seed, cut: local.spec.cut, source: 'llm' },
        local.spec
      );
      trace = CART.traceFor(spec, local.scope, { raw, source: 'llm', provider: net.provider });
      setBadge('model', 'МОДЕЛЬ · ' + String(net.provider).toUpperCase());
      els.hint.textContent =
        'Жанр и палитру выбрала модель · ' + net.provider +
        '. Правила проверили ответ по схеме и обрезали лишнее.';
    } else {
      spec = local.spec;
      trace = local.trace;
      setBadge('rules', 'ПРАВИЛА · БЕЗ МОДЕЛИ');
      els.hint.textContent = fallbackReason(net && net.error);
    }

    applyStage(0, trace[0], 'done');
    applyStage(1, trace[1], 'done');

    for (let i = 2; i < trace.length; i++) {
      applyStage(i, trace[i], 'active');
      await sleep(stageDelay());
      applyStage(i, trace[i], trace[i].status === 'warn' ? 'warn' : 'done');
    }

    const seconds = (performance.now() - started) / 1000;
    els.traceTime.textContent = seconds.toFixed(1) + ' с';

    /* Готовый пример должен выглядеть как на полке: если запрос совпал
       с пресетом дословно, берём его название, иначе — своё из спеки. */
    const preset = CART.PRESETS.find((item) => item.text === raw);
    if (preset) spec = { ...spec, title: preset.title };

    setBusy(false);
    showGame(spec);
  }

  /* ------------------------------------------------------------
     показ игры
     ------------------------------------------------------------ */

  function showGame(spec) {
    currentSpec = spec;
    const controls = CART.controlsFor(spec.genre);
    const palette = CART.PALETTES[spec.palette] || CART.PALETTES.forest;

    els.play.hidden = false;
    els.gameTitle.textContent = spec.title;
    els.gameMeta.textContent =
      CART.GENRE_LABEL[spec.genre] + ' · ' + palette.label + ' · КАРТРИДЖ ' + spec.code + ' · 256×240';
    els.goal.textContent = controls.goal;
    els.controls.textContent = controls.move + ' · ' + controls.action;
    els.specJson.textContent = JSON.stringify(spec, null, 2);
    els.cutNote.textContent = spec.cut && spec.cut.length
      ? 'Обрезано: ' + spec.cut.join(', ') + '. Осталось: один экран и одна цель.'
      : 'Запрос уже помещался в один экран — резать не пришлось.';

    if (game) game.destroy();
    game = CART.createGame(els.canvas, spec, {
      onState: (state) => syncButtons(state),
    });
    game.setMuted(muted);
    syncButtons('boot');

    els.play.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
  }

  function syncButtons(state) {
    const labels = {
      boot: 'START',
      play: 'ПАУЗА',
      pause: 'ПРОДОЛЖИТЬ',
      over: 'ЗАНОВО',
      win: 'ЗАНОВО',
    };
    els.startBtn.textContent = labels[state] || 'START';
    els.muteBtn.textContent = muted ? 'ЗВУК ВКЛ' : 'ЗВУК ВЫКЛ';
  }

  function startAction() {
    if (!game) return;
    if (game.state === 'boot') {
      game.start();
    } else if (game.state === 'play' || game.state === 'pause') {
      game.togglePause();
    } else {
      game.restart();
    }
    syncButtons(game.state);
  }

  /* ------------------------------------------------------------
     управление
     ------------------------------------------------------------ */

  const KEYMAP = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
  };

  function typingInField(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  function gameIsVisible() {
    return game && els.play && !els.play.hidden;
  }

  window.addEventListener('keydown', (event) => {
    if (typingInField(event.target) || !gameIsVisible()) return;

    if (KEYMAP[event.code]) {
      game.setInput(KEYMAP[event.code], true);
      event.preventDefault();
      return;
    }

    if (event.code === 'KeyZ' || event.code === 'Space' || event.code === 'KeyX' || event.code === 'Enter') {
      if (game.state === 'boot') game.start();
      else if (game.state === 'over' || game.state === 'win') game.restart();
      else if (game.state === 'pause') game.togglePause();
      else game.setInput('a', true);
      event.preventDefault();
      return;
    }

    if (event.code === 'KeyP' || event.code === 'Escape') {
      game.togglePause();
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (typingInField(event.target)) return;
    if (KEYMAP[event.code] && game) game.setInput(KEYMAP[event.code], false);
    if ((event.code === 'KeyZ' || event.code === 'Space' || event.code === 'KeyX') && game) {
      game.setInput('a', false);
    }
  });

  if (els.pad) {
    const release = (btn) => {
      if (!btn) return;
      const key = btn.dataset.key;
      btn.classList.remove('is-held');
      if (game && key) game.setInput(key, false);
    };

    els.pad.addEventListener('pointerdown', (event) => {
      const btn = event.target.closest('.pad__btn');
      if (!btn || !game) return;
      event.preventDefault();
      const key = btn.dataset.key;
      btn.classList.add('is-held');
      if (key === 'a' && (game.state === 'boot' || game.state === 'over' || game.state === 'win')) {
        if (game.state === 'boot') game.start();
        else game.restart();
        return;
      }
      game.setInput(key, true);
      if (btn.setPointerCapture) {
        try {
          btn.setPointerCapture(event.pointerId);
        } catch {
          /* старые браузеры — не критично */
        }
      }
    });

    els.pad.addEventListener('pointerup', (event) => release(event.target.closest('.pad__btn')));
    els.pad.addEventListener('pointercancel', (event) => release(event.target.closest('.pad__btn')));
    els.pad.addEventListener('lostpointercapture', (event) => release(event.target.closest('.pad__btn')));
  }

  /* ------------------------------------------------------------
     кнопки плеера
     ------------------------------------------------------------ */

  els.startBtn.addEventListener('click', startAction);

  els.restartBtn.addEventListener('click', () => {
    if (!game) return;
    game.restart();
    syncButtons('play');
  });

  els.muteBtn.addEventListener('click', () => {
    muted = !muted;
    if (game) game.setMuted(muted);
    syncButtons(game ? game.state : 'boot');
  });

  /* ------------------------------------------------------------
     скачивание и копирование
     ------------------------------------------------------------ */

  function download(blob, filename) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function makeLabelBlob(spec) {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
        /* шрифт не критичен для лейбла */
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 200;
    CART.drawCover(canvas, spec, { footer: '1 PLAYER · 256×240' });
    await sleep(80);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  els.labelBtn.addEventListener('click', async () => {
    if (!currentSpec) return;
    els.labelBtn.disabled = true;
    const original = els.labelBtn.textContent;
    els.labelBtn.textContent = 'РИСУЕМ…';
    try {
      const blob = await makeLabelBlob(currentSpec);
      download(blob, 'cartridge-' + currentSpec.code + '.png');
      els.labelBtn.textContent = 'ГОТОВО';
    } catch {
      els.labelBtn.textContent = 'ОШИБКА';
    }
    setTimeout(() => {
      els.labelBtn.textContent = original;
      els.labelBtn.disabled = false;
    }, 1400);
  });

  els.jsonBtn.addEventListener('click', () => {
    if (!currentSpec) return;
    const blob = new Blob([JSON.stringify(currentSpec, null, 2)], { type: 'application/json' });
    download(blob, 'cartridge-' + currentSpec.code + '.json');
  });

  els.copyBtn.addEventListener('click', async () => {
    if (!currentSpec) return;
    const text = JSON.stringify(currentSpec, null, 2);
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      area.remove();
    }
    els.copyBtn.textContent = ok ? 'СКОПИРОВАНО' : 'НЕ ВЫШЛО';
    setTimeout(() => {
      els.copyBtn.textContent = 'КОПИРОВАТЬ';
    }, 1400);
  });

  /* ------------------------------------------------------------
     навигация: бургер, полка, пример обрезки
     ------------------------------------------------------------ */

  function closeNav() {
    if (!els.nav || !els.burger) return;
    els.nav.classList.remove('is-open');
    els.burger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('nav-open');
  }

  if (els.burger && els.nav) {
    els.burger.addEventListener('click', () => {
      const open = els.nav.classList.toggle('is-open');
      els.burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('nav-open', open);
    });

    $$('a', els.nav).forEach((link) => link.addEventListener('click', closeNav));

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeNav();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeNav();
    });
  }

  if (els.shelfGrid) {
    els.shelfGrid.addEventListener('click', (event) => {
      const card = event.target.closest('.cart');
      if (!card) return;
      const index = Number(card.dataset.preset);
      loadPrompt(index);
      document.getElementById('generator').scrollIntoView({
        behavior: reduced.matches ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }

  if (els.cutTry) {
    els.cutTry.addEventListener('click', () => {
      loadPrompt(4);
      document.getElementById('generator').scrollIntoView({
        behavior: reduced.matches ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }

  els.prompt.addEventListener('input', updateCounter);

  els.buildBtn.addEventListener('click', () => build(els.prompt.value));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game && game.state === 'play') {
      game.togglePause();
      syncButtons('pause');
    }
  });

  /* ------------------------------------------------------------
     старт страницы
     ------------------------------------------------------------ */

  renderPresets();
  syncShelf();
  resetStages();
  loadPrompt(0);

  const heroLocal = CART.buildLocal(CART.PRESETS[0].text);
  CART.drawCover(
    els.heroCanvas,
    { ...heroLocal.spec, title: CART.PRESETS[0].title },
    { footer: '1 PLAYER · 256×240', right: 'DEMO 05' }
  );
})();
