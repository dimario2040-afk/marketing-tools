/* ============================================================
   Тестовый стенд для «КАРТРИДЖА» (демо-кейс 05)

   Движок и конвейер — браузерные IIFE, которые вешаются на window.
   Здесь мы поднимаем их в Node в изолированном vm-контексте:
   window-заглушка, canvas-заглушка (рисовка в тестах не нужна),
   никаких зависимостей и никакого браузера.

   Наружу: CART, makeGame, bots, runBot, ... — этим пользуются тесты.
   ============================================================ */

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS_DIR = path.join(__dirname, '..', 'public', 'js');
const W = 256;
const H = 240;

function makeContext2D() {
  const gradient = { addColorStop() {} };
  const base = {
    canvas: null,
    imageSmoothingEnabled: false,
    fillStyle: '#000',
    strokeStyle: '#000',
    font: '8px monospace',
    textAlign: 'left',
    textBaseline: 'top',
    globalAlpha: 1,
    lineWidth: 1,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: () => ({ width: 0 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return () => {};
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
}

function makeCanvas() {
  const ctx = makeContext2D();
  return {
    width: W,
    height: H,
    style: {},
    getContext: () => ctx,
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, right: W, bottom: H, width: W, height: H }),
  };
}

function loadCART() {
  const win = {
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    AudioContext: null,
    performance: { now: () => 0 },
  };
  win.window = win;
  const context = vm.createContext(win);

  for (const file of ['pipeline.js', 'engine.js']) {
    const code = fs.readFileSync(path.join(JS_DIR, file), 'utf8');
    vm.runInContext(code, context, { filename: file });
  }
  if (!context.CART || !context.CART.createGame) {
    throw new Error('CART не загрузился: проверьте порядок pipeline.js → engine.js');
  }
  return context.CART;
}

const CART = loadCART();
const canvas = makeCanvas();

function makeGame(spec, opts) {
  const game = CART.createGame(canvas, spec, opts || {});
  game.destroy(); // снимаем requestAnimationFrame-заглушку
  game.setMuted(true);
  game.start();
  return game;
}

/* ------------------------------------------------------------
   Боты: играют так, как играл бы внимательный человек —
   идут к цели, прыгают через ямы, стреляют по ближайшему врагу,
   обходят призрака по лабиринту, уворачиваются от погони.
   ------------------------------------------------------------ */

const KEYS = ['left', 'right', 'up', 'down', 'a'];

function clearInput(game) {
  for (const key of KEYS) game.setInput(key, false);
}

const platformerMemory = new WeakMap();

function pitJumpNeeded(p, lvl, dir) {
  if (!dir) return false;
  const front = p.x + p.w;
  const span = lvl.ground.find((s) => front > s.x + 0.01 && p.x < s.x + s.w);
  if (!span) return false;
  return dir > 0 ? span.x + span.w - front <= 8 : p.x - span.x <= 8;
}

/* Платформер: ближайший предмет, затем дверь. Если предмет лежит
   на платформе, сначала отходим на «разбег», потом прыгаем на неё —
   иначе прыжок упирается в днище или в бок платформы. */
function botPlatformer(game) {
  const p = game.player;
  const lvl = game.lvl;
  clearInput(game);

  let target = null;
  let best = Infinity;
  for (const item of lvl.items) {
    if (item.got) continue;
    const d = (item.x - (p.x + 5)) ** 2 + (item.y - (p.y + 7)) ** 2;
    if (d < best) {
      best = d;
      target = item;
    }
  }
  if (!target) target = lvl.door;

  const plat = lvl.plats.find(
    (pl) => target.x + 4 >= pl.x && target.x + 4 <= pl.x + pl.w && Math.abs(target.y + 10 - pl.y) < 8,
  );
  if (plat && p.y > plat.y) {
    const onLeft = p.x + p.w / 2 < plat.x + plat.w / 2;
    const runway = onLeft ? plat.x - 42 : plat.x + plat.w + 42 - p.w;
    const runwayOk = lvl.ground.some((s) => runway + p.w / 2 > s.x && runway + p.w / 2 < s.x + s.w);
    if (!runwayOk) {
      game.setInput(onLeft ? 'right' : 'left', true);
      if (p.onGround) game.setInput('a', true);
      return;
    }
    if (p.onGround) {
      if (Math.abs(p.x - runway) <= 3) {
        game.setInput('a', true);
        game.setInput(onLeft ? 'right' : 'left', true);
      } else {
        const toward = p.x < runway ? 1 : -1;
        game.setInput(toward > 0 ? 'right' : 'left', true);
        if (pitJumpNeeded(p, lvl, toward)) game.setInput('a', true);
      }
    } else if (onLeft) {
      if (p.x + p.w / 2 < plat.x + 12) game.setInput('right', true);
    } else if (p.x + p.w / 2 > plat.x + plat.w - 12) {
      game.setInput('left', true);
    }
    return;
  }

  const dx = target.x - (p.x + 5);
  const dir = dx > 3 ? 1 : dx < -3 ? -1 : 0;

  /* Стоим на платформе, а цель — внизу: идём к краю и спрыгиваем.
     Направление фиксируем на несколько кадров, иначе на границе
     «предмет почти под ногами» бот дёргается влево-вправо каждый кадр. */
  const standingOn = p.onGround
    ? lvl.plats.find((pl) => Math.abs(p.y + p.h - pl.y) < 2 && p.x + p.w > pl.x && p.x < pl.x + pl.w)
    : null;
  let pm = platformerMemory.get(game);
  if (!pm) {
    pm = { dropDir: 0, dropT: 0 };
    platformerMemory.set(game, pm);
  }
  if (standingOn && !plat) {
    if (pm.dropT <= 0) {
      pm.dropDir = Math.abs(dx) > 6
        ? Math.sign(dx)
        : p.x + p.w / 2 < standingOn.x + standingOn.w / 2 ? -1 : 1;
      pm.dropT = 40;
    }
    pm.dropT -= 1;
    game.setInput(pm.dropDir > 0 ? 'right' : 'left', true);
    return;
  }
  pm.dropT = 0;

  if (dir > 0) game.setInput('right', true);
  if (dir < 0) game.setInput('left', true);

  let jump = false;
  if (p.onGround) {
    const front = p.x + p.w;
    const span = lvl.ground.find((s) => front > s.x && p.x < s.x + s.w);
    const above = lvl.plats.find(
      (pl) => front > pl.x && p.x < pl.x + pl.w && pl.y < p.y && p.y - (pl.y + pl.h) < 52,
    );

    if (above) {
      /* Под платформой идём пешком — прыжок упрётся в днище.
         Прыжки запрещаем, но направление к цели не меняем. */
    } else {
      if (span) {
        const room = span.x + span.w - front;
        if (dir > 0 && room <= 8) jump = true;
        if (dir < 0 && p.x - span.x <= 8) jump = true;
      }
      if (target.y < p.y - 18 && Math.abs(dx) < 58) jump = true;
      for (const sp of lvl.spikes) {
        const ahead = dir > 0 ? sp.x - front : p.x - (sp.x + sp.w);
        if (dir && ahead >= -2 && ahead < 20) jump = true;
      }
      for (const e of lvl.enemies) {
        if (e.alive && dir && Math.sign(e.x - p.x) === dir && Math.abs(e.x - p.x) < 26) jump = true;
      }
    }
  }
  if (jump) game.setInput('a', true);
}

/* Шутер: держимся под ближайшим врагом и стреляем без остановки. */
function botShooter(game) {
  clearInput(game);
  const p = game.player;
  let foe = null;
  let best = Infinity;
  for (const f of game.foes) {
    if (f.dead) continue;
    const d = Math.abs(f.x - p.x) + Math.max(0, f.y - p.y) * 0.2;
    if (d < best) {
      best = d;
      foe = f;
    }
  }
  if (foe) {
    if (foe.x > p.x + 4) game.setInput('right', true);
    else if (foe.x < p.x - 8) game.setInput('left', true);
  }
  game.setInput('a', true);
}

/* Лабиринт: BFS до ближайшего ключа, затем до выхода.
   Клетку с призраком обходим, если есть обход; иначе идём напрямик. */
function mazePath(game, avoidGhosts) {
  const m = game.maze;
  const p = game.player;
  const goals = m.keys.filter((k) => !k.got).map((k) => [k.x, k.y]);
  if (!goals.length) goals.push([m.exit.x, m.exit.y]);

  const start = p.tx + ',' + p.ty;
  const prev = new Map([[start, null]]);
  const queue = [[p.tx, p.ty]];
  const ghosts = avoidGhosts
    ? game.enemies.map((e) => Math.round(e.px) + ',' + Math.round(e.py))
    : [];
  let found = null;

  while (queue.length && !found) {
    const [x, y] = queue.shift();
    if (goals.some(([gx, gy]) => gx === x && gy === y)) {
      found = [x, y];
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!m.grid[ny] || m.grid[ny][nx] !== 0) continue;
      const key = nx + ',' + ny;
      if (prev.has(key)) continue;
      if (ghosts.includes(key)) continue;
      prev.set(key, x + ',' + y);
      queue.push([nx, ny]);
    }
  }
  if (!found) return null;

  let cur = found[0] + ',' + found[1];
  while (prev.get(cur) !== start) {
    const back = prev.get(cur);
    if (!back) return null;
    cur = back;
  }
  const [nx, ny] = cur.split(',').map(Number);
  return [nx - p.tx, ny - p.ty];
}

function botMaze(game) {
  clearInput(game);
  const p = game.player;
  if (p.moving) return;

  // призрака обходим, только если альтернативный путь существует
  const step = mazePath(game, true) || mazePath(game, false);
  if (!step) return;
  if (step[0] === 1) game.setInput('right', true);
  else if (step[0] === -1) game.setInput('left', true);
  else if (step[1] === 1) game.setInput('down', true);
  else if (step[1] === -1) game.setInput('up', true);
}

/* Собиралка: сеточный BFS до ближайшего предмета. Восемь направлений
   «жадно» застревали на тонких стенах и в углах, поэтому здесь
   честный поиск пути по клеткам 8×8 с обходом врагов. */
const botMemory = new WeakMap();
const GRID = 8;
const GRID_X = 8;
const GRID_Y = 36;

function collectWalkable(game, x, y) {
  const box = { x, y, w: game.player.w, h: game.player.h };
  if (x < 8 || x > W - 8 - game.player.w || y < 36 || y > H - 8 - game.player.h) return false;
  return !game.walls.some(
    (w) => box.x < w.x + w.w && box.x + box.w > w.x && box.y < w.y + w.h && box.y + box.h > w.y,
  );
}

function collectPath(game, item, avoidFoes) {
  const p = game.player;
  const cols = Math.floor((W - 16) / GRID);
  const rows = Math.floor((H - 44) / GRID);
  const startX = Math.max(0, Math.min(cols - 1, Math.round((p.x - GRID_X) / GRID)));
  const startY = Math.max(0, Math.min(rows - 1, Math.round((p.y - GRID_Y) / GRID)));

  const foes = avoidFoes
    ? game.foes.map((f) => ({ x: f.x + 5, y: f.y + 6 }))
    : [];
  const danger = (cx, cy) => {
    const x = GRID_X + cx * GRID + 5;
    const y = GRID_Y + cy * GRID + 7;
    return foes.some((f) => Math.hypot(f.x - x, f.y - y) < 13);
  };
  const passable = (cx, cy) => {
    const x = GRID_X + cx * GRID;
    const y = GRID_Y + cy * GRID;
    return collectWalkable(game, x, y) && !danger(cx, cy);
  };
  const goal = (cx, cy) => {
    const x = GRID_X + cx * GRID + 5;
    const y = GRID_Y + cy * GRID + 7;
    return Math.hypot(item.x + 4 - x, item.y + 4 - y) < 11;
  };

  const startKey = startX + ',' + startY;
  const prev = new Map([[startKey, null]]);
  const queue = [[startX, startY]];
  let found = null;

  while (queue.length && !found) {
    const [cx, cy] = queue.shift();
    if (goal(cx, cy)) {
      found = [cx, cy];
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const key = nx + ',' + ny;
      if (prev.has(key)) continue;
      if (!passable(nx, ny)) continue;
      prev.set(key, cx + ',' + cy);
      queue.push([nx, ny]);
    }
  }
  if (!found) return null;

  let cur = found[0] + ',' + found[1];
  while (prev.get(cur) !== null && prev.get(cur) !== startKey) {
    const back = prev.get(cur);
    if (!back) return null;
    cur = back;
  }
  const [nx, ny] = cur.split(',').map(Number);
  return [nx - startX, ny - startY];
}

function botCollect(game) {
  const p = game.player;
  clearInput(game);
  let mem = botMemory.get(game);
  if (!mem) {
    mem = { lastX: p.x, lastY: p.y, still: 0, dodge: 0, dodgeDir: 1, path: null, tick: 0 };
    botMemory.set(game, mem);
  }

  if (mem.dodge > 0) {
    mem.dodge -= 1;
    if (mem.dodgeDir > 0) game.setInput('right', true);
    else game.setInput('left', true);
    if (p.y > H / 2) game.setInput('up', true);
    else game.setInput('down', true);
    return;
  }

  if (Math.abs(p.x - mem.lastX) < 0.2 && Math.abs(p.y - mem.lastY) < 0.2) mem.still += 1;
  else mem.still = 0;
  mem.lastX = p.x;
  mem.lastY = p.y;

  if (mem.still > 12) {
    mem.still = 0;
    mem.dodge = 10;
    mem.dodgeDir = mem.dodgeDir === 1 ? -1 : 1;
    return;
  }

  let target = null;
  let best = Infinity;
  for (const it of game.items) {
    const d = (it.x - p.x) ** 2 + (it.y - p.y) ** 2;
    if (d < best) {
      best = d;
      target = it;
    }
  }
  if (!target) return;

  // экстренно уходим, если враг почти вплотную
  let foe = null;
  let foeDist = Infinity;
  for (const f of game.foes) {
    const d = Math.hypot(f.x + 5 - (p.x + 5), f.y + 6 - (p.y + 7));
    if (d < foeDist) {
      foeDist = d;
      foe = f;
    }
  }
  if (foe && foeDist < 17) {
    if (foe.x > p.x) game.setInput('left', true);
    else game.setInput('right', true);
    if (foe.y > p.y) game.setInput('up', true);
    else game.setInput('down', true);
    return;
  }

  if (!mem.path || mem.tick <= 0) {
    mem.path = collectPath(game, target, true) || collectPath(game, target, false);
    mem.tick = 4;
  }
  mem.tick -= 1;
  if (!mem.path) return;

  const [dx, dy] = mem.path;
  if (dx > 0) game.setInput('right', true);
  else if (dx < 0) game.setInput('left', true);
  if (dy > 0) game.setInput('down', true);
  else if (dy < 0) game.setInput('up', true);
}

const bots = {
  platformer: botPlatformer,
  shooter: botShooter,
  maze: botMaze,
  collect: botCollect,
};

/* Прогон: шаг = один кадр update(). this.time двигаем сами,
   как это делает requestAnimationFrame в браузере. */
function runBot(game, maxSteps) {
  const bot = bots[game.genre];
  if (!bot) throw new Error('Нет бота для жанра ' + game.genre);

  const hits = [];
  const originalHurt = game.hurt.bind(game);
  game.hurt = function trackedHurt(reason) {
    hits.push({
      step: game.steps,
      reason,
      lives: game.lives,
      x: Math.round(game.player.x ?? game.player.px),
      y: Math.round(game.player.y ?? game.player.py),
    });
    return originalHurt(reason);
  };

  let steps = 0;
  for (; steps < maxSteps && game.state === 'play'; steps += 1) {
    game.steps = steps;
    game.time = steps;
    bot(game);
    game.update();
  }
  return { steps, hits, state: game.state };
}

module.exports = {
  CART,
  W,
  H,
  makeCanvas,
  makeGame,
  bots,
  runBot,
  clearInput,
};
