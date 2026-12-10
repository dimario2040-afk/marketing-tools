/* ============================================================
   КАРТРИДЖ — движок картриджа (демо-кейс 05)

   Логический экран 256×240 (как NES), всё рисуется в 1x и
   растягивается CSS с image-rendering: pixelated.

   Четыре ядра: platformer, shooter, maze, collect.
   Спека приходит из pipeline.js (локальные правила или LLM),
   здесь она превращается в уровень, спрайты и правила.

   Наружу: CART.Game, CART.createGame, CART.drawLabel, CART.drawCover.
   ============================================================ */

(function (global) {
  'use strict';

  const W = 256;
  const H = 240;
  const STEP = 1000 / 60;

  const inputMap = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    a: ['KeyZ', 'Space', 'KeyX'],
  };

  /* ---------- звук ---------- */

  const Sfx = {
    ctx: null,
    muted: true,
    ensure() {
      if (this.ctx) return this.ctx;
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
      return this.ctx;
    },
    unlock() {
      const ctx = this.ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    tone(freq, dur, type, vol, slideTo) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx || ctx.state !== 'running') return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const now = ctx.currentTime;
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(vol == null ? 0.045 : vol, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch {
        /* звук — украшение, не повод падать */
      }
    },
    play(name) {
      switch (name) {
        case 'jump':
          this.tone(240, 0.09, 'square', 0.04, 440);
          break;
        case 'coin':
          this.tone(880, 0.05, 'square', 0.035);
          setTimeout(() => this.tone(1320, 0.07, 'square', 0.03), 55);
          break;
        case 'shoot':
          this.tone(720, 0.045, 'square', 0.025, 260);
          break;
        case 'hit':
          this.tone(150, 0.18, 'sawtooth', 0.05, 70);
          break;
        case 'start':
          this.tone(523, 0.07, 'square', 0.04);
          setTimeout(() => this.tone(784, 0.1, 'square', 0.04), 80);
          break;
        case 'win':
          [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 'square', 0.04), i * 100));
          break;
        case 'lose':
          [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.05), i * 120));
          break;
        case 'key':
          this.tone(660, 0.06, 'square', 0.04);
          setTimeout(() => this.tone(990, 0.09, 'square', 0.035), 60);
          break;
        default:
          break;
      }
    },
  };

  /* ---------- утилиты ---------- */

  function clamp(n, a, b) {
    return Math.min(b, Math.max(a, n));
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function rand() {
      a += 0x6d2b79f5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function dist2(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  /* ---------- игра ---------- */

  class Game {
    constructor(canvas, spec, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.spec = spec;
      this.pal = global.CART.PALETTES[spec.palette] || global.CART.PALETTES.forest;
      this.opts = opts || {};
      this.input = { left: false, right: false, up: false, down: false, a: false };
      this.state = 'boot';
      this.t = 0;
      this.last = 0;
      this.acc = 0;
      this.lives = 4;
      this.score = 0;
      this.muted = true;
      this.seed = (spec.seed >>> 0) || 1;
      this.rng = mulberry32(this.seed);
      this.flash = 0;
      this.flashText = '';
      this.prevA = false;
      this.mount = this.mount.bind(this);
      this.frame = this.frame.bind(this);
      this.buildLevel();
      this.mount();
    }

    /* --- жизненный цикл --- */

    mount() {
      this.last = 0;
      this.raf = global.requestAnimationFrame(this.frame);
    }

    destroy() {
      if (this.raf) global.cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.state = 'dead';
    }

    start() {
      Sfx.unlock();
      Sfx.play('start');
      this.resetRun();
      this.prevA = this.input.a;
      this.state = 'play';
      this.emit();
    }

    restart() {
      this.resetRun();
      this.state = 'play';
      Sfx.play('start');
      this.emit();
    }

    resetRun() {
      this.score = 0;
      this.lives = 4;
      this.flash = 0;
      this.flashText = '';
      this.prevA = false;
      this.input = { left: false, right: false, up: false, down: false, a: false };
      this.rng = mulberry32(this.seed);
      this.buildLevel();
    }

    setInput(name, pressed) {
      if (!(name in this.input)) return;
      this.input[name] = !!pressed;
    }

    setMuted(muted) {
      this.muted = !!muted;
      Sfx.muted = this.muted;
    }

    togglePause() {
      if (this.state === 'play') {
        this.state = 'pause';
        this.emit();
      } else if (this.state === 'pause') {
        this.state = 'play';
        this.emit();
      }
    }

    emit() {
      if (typeof this.opts.onState === 'function') this.opts.onState(this.state, this);
    }

    /* --- цикл --- */

    frame(ts) {
      if (!this.last) this.last = ts;
      const dt = Math.min(50, ts - this.last);
      this.last = ts;
      this.t += dt;
      this.time = Math.floor(this.t / STEP);

      if (this.state === 'play') {
        this.acc += dt;
        let guard = 0;
        while (this.acc >= STEP && guard < 4) {
          this.update();
          this.acc -= STEP;
          guard += 1;
        }
        if (guard >= 4) this.acc = 0;
      } else {
        this.acc = 0;
      }

      this.render();
      this.raf = global.requestAnimationFrame(this.frame);
    }

    update() {
      if (this.flash > 0) this.flash -= 1;
      if (this.genre === 'platformer') this.updatePlatformer();
      else if (this.genre === 'shooter') this.updateShooter();
      else if (this.genre === 'maze') this.updateMaze();
      else this.updateCollect();

      this.prevA = this.input.a;
    }

    /* --- сборка уровня --- */

    buildLevel() {
      this.genre = this.spec.genre;
      this.time = 0;
      this.flashText = '';
      this.allDone = false;
      if (this.genre === 'platformer') this.buildPlatformer();
      else if (this.genre === 'shooter') this.buildShooter();
      else if (this.genre === 'maze') this.buildMaze();
      else this.buildCollect();
    }

    /* =========================================================
       ПЛАТФОРМЕР
       ========================================================= */

    buildPlatformer() {
      const rnd = this.rng;
      const level = { w: 768, ground: [], plats: [], spikes: [], items: [], enemies: [], door: null };
      let x = 0;
      while (x < level.w) {
        const gap = x > 0 && x < level.w - 130;
        if (gap) x += 18 + Math.floor(rnd() * 10);
        const len = 110 + Math.floor(rnd() * 80);
        const end = Math.min(level.w, x + len);
        level.ground.push({ x, y: 200, w: end - x, h: H - 200 });
        x = end;
      }
      if (!level.ground.length) level.ground.push({ x: 0, y: 200, w: level.w, h: H - 200 });

      const gaps = [];
      for (let i = 1; i < level.ground.length; i++) {
        const prev = level.ground[i - 1];
        gaps.push({ a: prev.x + prev.w, b: level.ground[i].x });
      }

      for (let i = 0; i < 6; i++) {
        const px = 60 + i * 110 + Math.floor(rnd() * 20);
        const pw = 24 + Math.floor(rnd() * 28);
        /* Платформа над ямой — ловушка: прыжок упирается в её днище, и
           игрок падает в ту же яму снова. Держим платформы над твёрдой
           землёй, с запасом 14 px от краёв. */
        if (gaps.some((gap) => px < gap.b + 14 && px + pw > gap.a - 14)) continue;
        /* 140–162: предмет на платформе должен попадать в высоту прыжка
           (подъём ~63 px), иначе уровень становится непроходимым. */
        const py = 140 + Math.floor(rnd() * 22);
        level.plats.push({ x: px, y: py, w: pw, h: 8 });
      }

      /* Шипы — только на дальних пролётах: на стартовом экране игрок
         не успевает их заметить и теряет жизнь сразу после запуска.
         Пролёт с дверью тоже не трогаем. */
      if (this.spec.hazard) {
        const spans = level.ground.filter(
          (g) => g.w > 90 && g.x > 150 && g.x + g.w < level.w - 80,
        );
        for (let attempt = 0; attempt < 4 && spans.length; attempt += 1) {
          const s = spans[Math.floor(rnd() * spans.length)];
          const sw = 16;
          const sx = s.x + 20 + Math.floor((s.w - sw - 40) / 2);
          /* Шипы под низкой платформой — ловушка: прыжок упирается
             в днище, и игрок падает прямо на шипы. Такие пролёты
             пропускаем. */
          const covered = level.plats.some(
            (pl) => sx < pl.x + pl.w + 24 && sx + sw > pl.x - 24,
          );
          if (covered) continue;
          level.spikes.push({ x: sx, y: 196, w: sw, h: 4 });
          break;
        }
      }

      /* Предметы — только на земле. Платформы остаются маршрутом и
         укрытием, но обязательный предмет на них превращал уровень
         в проверку точности прыжка: промах — и уровень непроходим. */
      const itemBases = level.ground.filter((g) => g.w > 40);
      let placed = 0;
      let guard = 0;
      while (placed < 7 && guard < 140) {
        guard += 1;
        const base = itemBases[Math.floor(rnd() * itemBases.length)];
        if (!base) continue;
        const ix = base.x + 8 + Math.floor(rnd() * Math.max(1, base.w - 24));
        const iy = base.y - 10;
        if (ix < 26) continue;
        if (Math.abs(ix - (level.w - 40)) < 26) continue;
        if (level.spikes.some((sp) => ix + 8 > sp.x - 10 && ix < sp.x + sp.w + 10)) continue;
        if (level.items.some((it) => Math.abs(it.x - ix) < 14 && Math.abs(it.y - iy) < 20)) continue;
        if (level.items.some((it) => it.x === ix)) continue;
        level.items.push({ x: ix, y: iy, got: false, phase: Math.floor(rnd() * 120) });
        placed += 1;
      }

      const groundSpans = level.ground.filter((g) => g.w > 60);
      for (let i = 0; i < 2 && groundSpans.length; i++) {
        const span = groundSpans[Math.floor(rnd() * groundSpans.length)];
        const min = span.x + 14;
        const max = span.x + span.w - 26;
        if (max <= min) continue;
        let ex = min + Math.floor(rnd() * (max - min));
        /* Не ставим врага на голову игроку и у самой двери. */
        if (ex < 90 || ex > level.w - 90) continue;
        if (ex < span.x + 14 || ex > span.x + span.w - 26) continue;
        level.enemies.push({
          x: ex, y: 188, w: 10, h: 12, dir: rnd() > 0.5 ? 1 : -1,
          min: Math.max(span.x, ex - 42), max: Math.min(span.x + span.w - 12, ex + 42),
          alive: true, kind: this.spec.enemy.kind,
        });
      }

      level.door = { x: level.w - 40, y: 168, w: 16, h: 32, open: false };
      this.lvl = level;
      this.player = {
        x: 16, y: 160, w: 10, h: 15, vx: 0, vy: 0,
        onGround: false, face: 1, inv: 0, frame: 0, anim: 0,
        safeX: 16, safeY: 160, checkpoint: 16,
      };
      this.camera = 0;
      this.needItems = Math.max(1, level.items.length);
    }

    updatePlatformer() {
      const p = this.player;
      const lvl = this.lvl;
      const speed = 1.55 * this.spec.speed;
      const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      p.vx = dir * speed;
      if (dir) p.face = dir;

      if (this.input.a && !this.prevA && p.onGround) {
        p.vy = -7.3;
        p.onGround = false;
        Sfx.play('jump');
      }

      p.vy = Math.min(7.5, p.vy + 0.42);

      const solids = lvl.ground.concat(lvl.plats);
      p.x += p.vx;
      for (const s of solids) {
        if (overlap(p, s)) {
          if (p.vx > 0) p.x = s.x - p.w;
          else if (p.vx < 0) p.x = s.x + s.w;
          p.vx = 0;
        }
      }
      p.x = clamp(p.x, 0, lvl.w - p.w);

      p.y += p.vy;
      p.onGround = false;
      for (const s of solids) {
        if (overlap(p, s)) {
          if (p.vy > 0) {
            p.y = s.y - p.h;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy < 0) {
            p.y = s.y + (s.h || 0);
            p.vy = 0;
          }
        }
      }

      if (p.onGround) {
        /* Точка возрождения — ровно там, где игрок стоял. Привязка к сетке
           могла поставить его над ямой, точка рядом с врагом или шипами
           превращалась в бесконечную смерть, а точка у самого края —
           в повторное падение. Платформы тоже считаем: край узкой
           платформы — такая же ловушка, как край ямы. */
        const nearFoe = lvl.enemies.some((e) => e.alive && Math.abs(e.x - p.x) < 26);
        const onSpike = lvl.spikes.some((sp) => overlap(p, sp));
        const span =
          lvl.ground.find((s) => p.x + p.w > s.x && p.x < s.x + s.w) ||
          lvl.plats.find((s) => p.x + p.w > s.x && p.x < s.x + s.w);
        const edgeRoom = span ? span.x + span.w - (p.x + p.w) : 0;
        const backRoom = span ? p.x - span.x : 0;
        if (!nearFoe && !onSpike && edgeRoom >= 36 && backRoom >= 4) {
          p.safeX = p.x;
          p.safeY = p.y - 1;
        }
        p.checkpoint = clamp(Math.floor((p.x + 8) / 256) * 256 + 16, 16, lvl.w - 80);
      }
      if (dir) p.anim += 0.16;
      p.frame = Math.floor(p.anim) % 2;
      if (p.inv > 0) p.inv -= 1;

      if (p.y > H + 12) this.hurt('ЯМА');

      for (const sp of lvl.spikes) {
        if (overlap(p, sp) && p.inv <= 0) this.hurt('ШИПЫ');
      }

      for (const it of lvl.items) {
        if (it.got) continue;
        if (overlap(p, { x: it.x, y: it.y, w: 8, h: 8 })) {
          it.got = true;
          this.score += 50;
          Sfx.play('coin');
          if (lvl.items.every((i) => i.got) && !this.allDone) {
            this.allDone = true;
            this.flash = 140;
            this.flashText = 'ВСЁ СОБРАНО — К ВЫХОДУ';
          }
        }
      }

      for (const e of lvl.enemies) {
        if (!e.alive) continue;
        e.x += e.dir * 0.45 * this.spec.speed;
        if (e.x < e.min || e.x > e.max) {
          e.dir *= -1;
          e.x = clamp(e.x, e.min, e.max);
        }
        if (p.inv <= 0 && overlap(p, e)) this.hurt('ВРАГ');
      }

      lvl.door.open = lvl.items.every((i) => i.got);
      if (lvl.door.open && overlap(p, lvl.door)) this.finish();

      this.camera = clamp(p.x - 100, 0, lvl.w - W);
    }

    drawPlatformer() {
      const g = this.ctx;
      const pal = this.pal;
      const cam = this.camera;
      const lvl = this.lvl;

      g.fillStyle = pal.bg;
      g.fillRect(0, 0, W, H);

      for (let i = 0; i < 26; i++) {
        const sx = (i * 97 + (this.seed % 131)) % 820 - cam * 0.25;
        const sy = 24 + ((i * 53) % 120);
        const x = Math.round(sx);
        if (x < -4 || x > W + 4) continue;
        g.fillStyle = i % 3 ? pal.bg2 : pal.hill;
        g.fillRect(x, sy, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }

      for (let i = 0; i < 5; i++) {
        const hx = i * 190 - 40 - cam * 0.45;
        const hw = 150;
        g.fillStyle = i % 2 ? pal.hill : pal.bg2;
        g.fillRect(Math.round(hx), 154, hw, 46);
        g.fillRect(Math.round(hx + 26), 140, hw - 52, 16);
        g.fillRect(Math.round(hx + 58), 128, hw - 116, 14);
      }

      for (const s of lvl.ground) {
        const x = Math.round(s.x - cam);
        if (x > W || x + s.w < 0) continue;
        g.fillStyle = pal.ground2;
        g.fillRect(x, s.y, s.w, H - s.y);
        g.fillStyle = pal.ground;
        g.fillRect(x, s.y, s.w, 5);
        g.fillStyle = pal.hill;
        for (let t = 4; t < s.w; t += 12) g.fillRect(x + t, s.y + 12, 3, 2);
      }

      for (const pl of lvl.plats) {
        const x = Math.round(pl.x - cam);
        if (x > W || x + pl.w < 0) continue;
        g.fillStyle = pal.block2;
        g.fillRect(x, pl.y + 4, pl.w, 4);
        g.fillStyle = pal.block;
        g.fillRect(x, pl.y, pl.w, 4);
        g.fillStyle = pal.ui;
        g.fillRect(x, pl.y, pl.w, 1);
      }

      for (const sp of lvl.spikes) {
        const x = Math.round(sp.x - cam);
        for (let i = 0; i < sp.w; i += 4) {
          g.fillStyle = pal.danger;
          g.fillRect(x + i, sp.y + 1, 3, 1);
          g.fillRect(x + i + 1, sp.y + 2, 1, 1);
        }
      }

      const door = lvl.door;
      const dx = Math.round(door.x - cam);
      g.fillStyle = pal.block2;
      g.fillRect(dx, door.y, door.w, door.h);
      g.fillStyle = door.open ? pal.item[0] : pal.hill;
      g.fillRect(dx + 3, door.y + 3, door.w - 6, door.h - 3);
      g.fillStyle = pal.bg;
      g.fillRect(dx + 6, door.y + 8, 4, 6);
      if (door.open) {
        g.fillStyle = pal.item[0];
        g.fillRect(dx + 2, door.y - 4, 12, 2);
      }

      for (const it of lvl.items) {
        if (it.got) continue;
        const bob = Math.round(Math.sin((this.time + it.phase) / 14) * 2);
        this.item(Math.round(it.x - cam), it.y + bob);
      }

      for (const e of lvl.enemies) {
        if (!e.alive) continue;
        this.enemy(Math.round(e.x - cam), e.y, Math.floor(this.time / 12) % 2, e.dir < 0);
      }

      if (!(this.player.inv > 0 && Math.floor(this.time / 4) % 2)) {
        this.hero(Math.round(this.player.x - cam), this.player.y, this.player.frame, this.player.face < 0);
      }

      this.hud();
      this.goalBar(lvl.items.filter((i) => i.got).length, this.needItems || 1);
      if (this.flash > 0 && this.flashText) this.centerText(this.flashText, 224, pal.item[0], 8);
    }

    /* =========================================================
       ШУТЕР
       ========================================================= */

    buildShooter() {
      this.player = { x: 120, y: 210, w: 12, h: 12, cool: 0, inv: 60 };
      this.bullets = [];
      this.foes = [];
      this.stars = [];
      this.spawn = 40;
      this.kills = 0;
      this.need = 15;
      for (let i = 0; i < 46; i++) {
        this.stars.push({
          x: Math.floor(this.rng() * W),
          y: Math.floor(this.rng() * H),
          v: 0.35 + this.rng() * 1.1,
          c: this.rng() > 0.7 ? 2 : 1,
        });
      }
    }

    updateShooter() {
      const p = this.player;
      const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      p.x = clamp(p.x + dir * 2.1, 4, W - 16);
      if (p.inv > 0) p.inv -= 1;
      if (p.cool > 0) p.cool -= 1;

      if (this.input.a && p.cool <= 0) {
        this.bullets.push({ x: p.x + 5, y: p.y - 4 });
        p.cool = 9;
        Sfx.play('shoot');
      }

      for (const s of this.stars) {
        s.y += s.v;
        if (s.y > H) {
          s.y = -2;
          s.x = Math.floor(this.rng() * W);
        }
      }

      for (const b of this.bullets) b.y -= 4.4;
      this.bullets = this.bullets.filter((b) => b.y > -8);

      this.spawn -= 1;
      if (this.spawn <= 0) {
        const speed = 0.55 + this.rng() * 0.5 + Math.min(0.5, this.kills * 0.03);
        const sx = 14 + this.rng() * (W - 40);
        this.foes.push({
          x: sx,
          y: -14,
          base: sx,
          phase: this.rng() * Math.PI * 2,
          vy: speed,
          kind: this.spec.enemy.kind,
        });
        this.spawn = Math.max(18, 52 - this.kills * 2);
      }

      for (const f of this.foes) {
        f.phase += 0.05;
        f.y += f.vy;
        f.x = f.base + Math.sin(f.phase) * 10;
      }

      for (const b of this.bullets) {
        for (const f of this.foes) {
          if (f.dead) continue;
          if (b.x > f.x + 1 && b.x < f.x + 12 && b.y > f.y + 1 && b.y < f.y + 11) {
            f.dead = true;
            b.y = -99;
            this.kills += 1;
            this.score += 100;
            Sfx.play('hit');
          }
        }
      }

      for (const f of this.foes) {
        if (f.dead || f.y > H) continue;
        if (p.inv <= 0 && f.x + 12 > p.x && f.x < p.x + p.w && f.y + 12 > p.y && f.y < p.y + p.h) {
          f.dead = true;
          this.hurt('ТАРАН');
        }
      }

      this.foes = this.foes.filter((f) => !f.dead && f.y < H + 16);
      if (this.kills >= this.need) this.finish();
    }

    drawShooter() {
      const g = this.ctx;
      const pal = this.pal;
      g.fillStyle = pal.bg;
      g.fillRect(0, 0, W, H);

      for (const s of this.stars) {
        g.fillStyle = s.c === 2 ? pal.hill : pal.bg2;
        g.fillRect(Math.round(s.x), Math.round(s.y), s.c === 2 ? 2 : 1, s.c === 2 ? 2 : 1);
      }

      g.fillStyle = pal.hill;
      g.fillRect(0, 228, W, 2);

      for (const b of this.bullets) {
        g.fillStyle = pal.item[2] || pal.item[0];
        g.fillRect(Math.round(b.x), Math.round(b.y), 2, 5);
        g.fillStyle = pal.item[0];
        g.fillRect(Math.round(b.x), Math.round(b.y + 3), 2, 2);
      }

      for (const f of this.foes) this.enemy(Math.round(f.x), Math.round(f.y), Math.floor(this.time / 8) % 2, false, true);

      const p = this.player;
      if (!(p.inv > 0 && Math.floor(this.time / 4) % 2)) {
        this.ship(p.x, p.y);
      }

      this.hud();
      this.goalBar(this.kills, this.need);
    }

    ship(x, y) {
      const g = this.ctx;
      const c = this.pal.hero;
      g.fillStyle = c[1];
      g.fillRect(x + 1, y + 9, 10, 3);
      g.fillStyle = c[0];
      g.fillRect(x + 3, y + 2, 6, 9);
      g.fillRect(x + 1, y + 7, 10, 3);
      g.fillStyle = c[2];
      g.fillRect(x + 4, y + 3, 4, 2);
      g.fillStyle = this.pal.danger;
      g.fillRect(x + 5, y + 10, 2, 2);
    }

    /* =========================================================
       ЛАБИРИНТ
       ========================================================= */

    buildMaze() {
      const COLS = 15;
      const ROWS = 12;
      const T = 16;
      const grid = [];
      for (let y = 0; y < ROWS; y++) grid.push(new Array(COLS).fill(1));

      const rnd = this.rng;
      const carve = (x, y) => { grid[y][x] = 0; };
      carve(1, 1);
      const stack = [[1, 1]];
      const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];

      while (stack.length) {
        const [x, y] = stack[stack.length - 1];
        const options = [];
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx > 0 && nx < COLS - 1 && ny > 0 && ny < ROWS - 1 && grid[ny][nx] === 1) {
            options.push([nx, ny, dx, dy]);
          }
        }
        if (!options.length) {
          stack.pop();
          continue;
        }
        const pick = options[Math.floor(rnd() * options.length)];
        carve(x + pick[2] / 2, y + pick[3] / 2);
        carve(pick[0], pick[1]);
        stack.push([pick[0], pick[1]]);
      }

      // расстояния от старта
      const dist = grid.map((row) => row.map(() => -1));
      dist[1][1] = 0;
      const queue = [[1, 1]];
      while (queue.length) {
        const [x, y] = queue.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && grid[ny][nx] === 0 && dist[ny][nx] < 0) {
            dist[ny][nx] = dist[y][x] + 1;
            queue.push([nx, ny]);
          }
        }
      }

      const floors = [];
      for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
          if (grid[y][x] === 0) floors.push({ x, y, d: dist[y][x] });
        }
      }
      floors.sort((a, b) => b.d - a.d);

      const exitCell = floors[0];
      const keyCells = [];
      for (const cell of floors) {
        if (cell === exitCell) continue;
        if (keyCells.length >= 3) break;
        if (keyCells.every((k) => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) > 3)) keyCells.push(cell);
      }
      while (keyCells.length < 3 && floors.length > keyCells.length + 1) keyCells.push(floors[keyCells.length + 1]);

      this.maze = {
        cols: COLS, rows: ROWS, tile: T, ox: 8, oy: 36, grid,
        keys: keyCells.map((c) => ({ x: c.x, y: c.y, got: false, phase: keyCells.indexOf(c) * 40 })),
        exit: { x: exitCell.x, y: exitCell.y },
      };

      this.player = { tx: 1, ty: 1, px: 1, py: 1, fromX: 1, fromY: 1, tt: 0, moving: false, face: 1, inv: 0 };
      this.enemies = [];
      const spots = floors.filter((f) => f.d > 4).slice(3, 9);
      for (let i = 0; i < 1 && i < spots.length; i++) {
        const s = spots[i * 2] || spots[i];
        this.enemies.push({ tx: s.x, ty: s.y, px: s.x, py: s.y, fromX: s.x, fromY: s.y, sx: s.x, sy: s.y, tt: 1, cd: 0 });
      }
      this.need = 3;
      this.flashText = '';
    }

    updateMaze() {
      const m = this.maze;
      const p = this.player;
      if (p.inv > 0) p.inv -= 1;

      if (p.moving) {
        p.tt += 0.16;
        if (p.tt >= 1) {
          p.tt = 1;
          p.moving = false;
          p.px = p.tx;
          p.py = p.ty;
          this.onMazeTile();
        }
      } else {
        let dx = 0;
        let dy = 0;
        if (this.input.left) dx = -1;
        else if (this.input.right) dx = 1;
        else if (this.input.up) dy = -1;
        else if (this.input.down) dy = 1;

        if (dx || dy) {
          p.face = dx || p.face;
          const nx = p.tx + dx;
          const ny = p.ty + dy;
          if (m.grid[ny] && m.grid[ny][nx] === 0) {
            p.fromX = p.px;
            p.fromY = p.py;
            p.tx = nx;
            p.ty = ny;
            p.moving = true;
            p.tt = 0;
          }
        }
      }
      p.px = p.fromX + (p.tx - p.fromX) * p.tt;
      p.py = p.fromY + (p.ty - p.fromY) * p.tt;

      for (const e of this.enemies) {
        if (e.tt < 1) {
          /* Призрак медленнее игрока (0.105 против 0.16 клетки за кадр):
             догоняет, но от него всегда можно убежать. */
          e.tt = Math.min(1, e.tt + 0.07);
        } else {
          e.px = e.tx;
          e.py = e.ty;
          e.cd -= 1;
          if (e.cd <= 0) {
            e.cd = 14 + Math.floor(this.rng() * 10);
            const near = Math.abs(e.tx - p.tx) + Math.abs(e.ty - p.ty) < 5;
            const options = [];
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = e.tx + dx;
              const ny = e.ty + dy;
              if (m.grid[ny] && m.grid[ny][nx] === 0) options.push({ nx, ny, score: dx * (p.tx - e.tx) + dy * (p.ty - e.ty) });
            }
            if (options.length) {
              let next;
              if (near && this.rng() > 0.35) {
                next = options.reduce((a, b) => (b.score > a.score ? b : a));
              } else {
                next = options[Math.floor(this.rng() * options.length)];
              }
              e.fromX = e.px;
              e.fromY = e.py;
              e.tx = next.nx;
              e.ty = next.ny;
              e.tt = 0;
            }
          }
        }
        e.px = e.fromX + (e.tx - e.fromX) * e.tt;
        e.py = e.fromY + (e.ty - e.fromY) * e.tt;

        if (p.inv <= 0 && Math.abs(e.px - p.px) < 0.7 && Math.abs(e.py - p.py) < 0.7) {
          /* Удар стоит жизни, но не отбрасывает в начало: ключи остаются,
             призраки уходят на свои клетки, игрок продолжает с этого места. */
          this.hurt('ПРИЗРАК');
        }
      }
    }

    onMazeTile() {
      const p = this.player;
      const m = this.maze;
      for (const k of m.keys) {
        if (!k.got && k.x === p.tx && k.y === p.ty) {
          k.got = true;
          this.score += 100;
          Sfx.play('key');
        }
      }
      const allKeys = m.keys.every((k) => k.got);
      if (m.exit.x === p.tx && m.exit.y === p.ty) {
        if (allKeys) this.finish();
        else {
          this.flash = 70;
          this.flashText = 'НУЖНЫ ВСЕ 3 КЛЮЧА';
        }
      }
    }

    drawMaze() {
      const g = this.ctx;
      const pal = this.pal;
      const m = this.maze;
      g.fillStyle = pal.bg;
      g.fillRect(0, 0, W, H);

      for (let y = 0; y < m.rows; y++) {
        for (let x = 0; x < m.cols; x++) {
          const px = m.ox + x * m.tile;
          const py = m.oy + y * m.tile;
          if (m.grid[y][x] === 1) {
            g.fillStyle = pal.block2;
            g.fillRect(px, py, m.tile, m.tile);
            g.fillStyle = pal.block;
            g.fillRect(px, py, m.tile, 3);
            g.fillStyle = pal.hill;
            g.fillRect(px + 3, py + 7, 2, 2);
            g.fillRect(px + 10, py + 11, 2, 2);
          } else {
            g.fillStyle = pal.bg2;
            g.fillRect(px, py, m.tile, m.tile);
            g.fillStyle = pal.hill;
            g.fillRect(px + 7, py + 7, 2, 2);
          }
        }
      }

      const exit = m.exit;
      const ex = m.ox + exit.x * m.tile;
      const ey = m.oy + exit.y * m.tile;
      const open = m.keys.every((k) => k.got);
      g.fillStyle = open ? pal.item[0] : pal.hill;
      g.fillRect(ex + 2, ey + 2, 12, 12);
      g.fillStyle = pal.bg;
      g.fillRect(ex + 5, ey + 5, 6, 8);

      for (const k of m.keys) {
        if (k.got) continue;
        const kx = m.ox + k.x * m.tile + 4;
        const ky = m.oy + k.y * m.tile + 4 + Math.round(Math.sin((this.time + k.phase) / 12) * 1);
        this.item(kx, ky, 'key');
      }

      for (const e of this.enemies) {
        const x = m.ox + e.px * m.tile + 2;
        const y = m.oy + e.py * m.tile + 2;
        this.enemy(Math.round(x), Math.round(y), Math.floor(this.time / 10) % 2, false);
      }

      const p = this.player;
      if (!(p.inv > 0 && Math.floor(this.time / 4) % 2)) {
        const x = m.ox + p.px * m.tile + 2;
        const y = m.oy + p.py * m.tile + 2;
        this.hero(Math.round(x), Math.round(y), 0, p.face < 0);
      }

      this.hud();
      const got = m.keys.filter((k) => k.got).length;
      this.goalBar(got, 3);
      if (this.flash > 0 && this.flashText) this.centerText(this.flashText, 52, pal.item[0], 8);
    }

    /* =========================================================
       СОБИРАЛКА
       ========================================================= */

    buildCollect() {
      this.player = { x: 120, y: 120, w: 10, h: 14, vx: 0, vy: 0, inv: 60, face: 1, anim: 0, frame: 0 };
      this.items = [];
      this.foes = [];
      this.walls = [
        { x: 0, y: 36, w: W, h: 8 },
        { x: 0, y: H - 8, w: W, h: 8 },
        { x: 0, y: 36, w: 8, h: H - 36 },
        { x: W - 8, y: 36, w: 8, h: H - 36 },
        { x: 52, y: 70, w: 34, h: 10 },
        { x: 170, y: 70, w: 34, h: 10 },
        { x: 100, y: 130, w: 56, h: 10 },
        { x: 34, y: 170, w: 10, h: 34 },
        { x: 212, y: 170, w: 10, h: 34 },
      ];
      this.need = 12;
      this.collected = 0;
      this.spawnTimer = 30;

      for (let i = 0; i < 2; i++) {
        const sx = 50 + i * 120;
        const sy = 60 + (i % 2) * 100;
        this.foes.push({ x: sx, y: sy, sx, sy, vx: 0.4, vy: 0.3, stun: 0 });
      }
      for (let i = 0; i < 4; i++) this.spawnItem();
    }

    freeSpot() {
      for (let tries = 0; tries < 60; tries++) {
        const x = 16 + Math.floor(this.rng() * (W - 40));
        const y = 40 + Math.floor(this.rng() * (H - 64));
        const box = { x: x - 10, y: y - 10, w: 28, h: 28 };
        if (this.walls.some((w) => overlap(box, w))) continue;
        if (dist2(x, y, this.player.x, this.player.y) < 34 * 34) continue;
        if (this.items.some((it) => dist2(x, y, it.x, it.y) < 22 * 22)) continue;
        return { x, y };
      }
      return { x: 40 + this.rng() * 170, y: 50 + this.rng() * 130 };
    }

    spawnItem() {
      const spot = this.freeSpot();
      this.items.push({ x: spot.x, y: spot.y, phase: this.rng() * 100 });
    }

    updateCollect() {
      const p = this.player;
      const speed = 1.5 * this.spec.speed;
      let dx = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      let dy = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
      if (dx && dy) {
        dx *= 0.707;
        dy *= 0.707;
      }
      p.vx = dx * speed;
      p.vy = dy * speed;
      if (dx) p.face = dx;
      if (dx || dy) p.anim += 0.18;
      p.frame = Math.floor(p.anim) % 2;
      if (p.inv > 0) p.inv -= 1;

      p.x += p.vx;
      for (const w of this.walls) {
        if (overlap(p, w)) {
          if (p.vx > 0) p.x = w.x - p.w;
          else if (p.vx < 0) p.x = w.x + w.w;
        }
      }
      p.y += p.vy;
      for (const w of this.walls) {
        if (overlap(p, w)) {
          if (p.vy > 0) p.y = w.y - p.h;
          else if (p.vy < 0) p.y = w.y + w.h;
        }
      }
      p.x = clamp(p.x, 8, W - 8 - p.w);
      p.y = clamp(p.y, 36, H - 8 - p.h);

      this.spawnTimer -= 1;
      if (this.spawnTimer <= 0 && this.items.length < 4) {
        this.spawnItem();
        this.spawnTimer = 80;
      }

      for (const it of this.items) {
        if (it.got) continue;
        if (dist2(p.x + 5, p.y + 7, it.x + 4, it.y + 4) < 12 * 12) {
          it.got = true;
          this.collected += 1;
          this.score += 25;
          Sfx.play('coin');
        }
      }
      this.items = this.items.filter((it) => !it.got);
      if (this.collected >= this.need) {
        this.finish();
        return;
      }

      for (const f of this.foes) {
        if (f.stun > 0) {
          f.stun -= 1;
          continue;
        }
        const ang = Math.atan2(p.y + 7 - (f.y + 6), p.x + 5 - (f.x + 6));
        /* Погоня медленнее игрока (1.5-2.1 px/кадр): враг давит, но не
           догоняет мгновенно. Темп растёт с каждым собранным предметом. */
        const chase = 0.16 + Math.min(0.12, this.collected * 0.01);
        f.vx = Math.cos(ang) * chase;
        f.vy = Math.sin(ang) * chase;

        const box = { x: f.x, y: f.y, w: 11, h: 11 };
        box.x += f.vx;
        for (const w of this.walls) {
          if (overlap(box, w)) f.vx *= -1;
        }
        box.y += f.vy;
        for (const w of this.walls) {
          if (overlap(box, w)) f.vy *= -1;
        }
        f.x = clamp(f.x + f.vx, 8, W - 20);
        f.y = clamp(f.y + f.vy, 36, H - 20);

        if (p.inv <= 0 && overlap(p, { x: f.x, y: f.y, w: 11, h: 11 })) {
          /* hurt() переносит игрока в дальний угол, отводит врагов на их
             стартовые места и даёт паузу — второго удара подряд не будет. */
          this.hurt('ДОГНАЛИ');
        }
      }
    }

    drawCollect() {
      const g = this.ctx;
      const pal = this.pal;
      g.fillStyle = pal.bg;
      g.fillRect(0, 0, W, H);

      for (let y = 36; y < H - 8; y += 16) {
        for (let x = 8; x < W - 8; x += 16) {
          g.fillStyle = pal.hill;
          g.fillRect(x + 7, y + 7, 2, 2);
        }
      }

      for (const w of this.walls) {
        g.fillStyle = pal.block2;
        g.fillRect(w.x, w.y, w.w, w.h);
        g.fillStyle = pal.block;
        g.fillRect(w.x, w.y, w.w, Math.max(3, w.h - 3));
        g.fillStyle = pal.ui;
        g.fillRect(w.x, w.y, w.w, 1);
        g.fillStyle = pal.hill;
        g.fillRect(w.x + 2, w.y + 5, 2, 2);
      }

      for (const it of this.items) {
        const bob = Math.round(Math.sin((this.time + it.phase) / 13) * 2);
        this.item(Math.round(it.x), Math.round(it.y) + bob);
      }

      for (const f of this.foes) {
        this.enemy(Math.round(f.x), Math.round(f.y), Math.floor(this.time / 9) % 2, f.vx < 0);
      }

      const p = this.player;
      if (!(p.inv > 0 && Math.floor(this.time / 4) % 2)) {
        this.hero(Math.round(p.x), Math.round(p.y), p.frame, p.face < 0);
      }

      this.hud();
      this.goalBar(this.collected, this.need);
    }

    /* =========================================================
       ОБЩЕЕ
       ========================================================= */

    hurt(reason) {
      if (this.lives <= 0) return;
      this.lives -= 1;
      Sfx.play('hit');
      this.flash = 50;
      this.flashText = reason || 'УДАР';
      if (this.lives <= 0) {
        this.state = 'over';
        Sfx.play('lose');
        this.emit();
        return;
      }
      if (this.genre === 'platformer') {
        this.player.inv = 110;
        this.player.x = this.player.safeX;
        this.player.y = this.player.safeY;
        this.player.vx = 0;
        this.player.vy = 0;
        /* Если на точке возрождения стоит враг — отводим его в конец
           патруля, иначе после неуязвимости смерть повторится. */
        for (const e of this.lvl.enemies) {
          if (!e.alive) continue;
          if (Math.abs(e.x - this.player.x) < 28 && Math.abs(e.y - this.player.y) < 24) {
            e.x = e.dir > 0 ? e.max : e.min;
            e.dir *= -1;
          }
        }
      } else if (this.genre === 'shooter') {
        this.player.inv = 110;
        this.foes = [];
        this.bullets = [];
      } else if (this.genre === 'maze') {
        this.player.inv = 140;
        /* Призраки возвращаются на стартовые клетки и замирают: иначе
           после возрождения они караулят на том же перекрёстке. */
        for (const e of this.enemies) {
          e.tx = e.px = e.fromX = e.sx;
          e.ty = e.py = e.fromY = e.sy;
          e.tt = 1;
          e.cd = 80;
        }
      } else {
        /* Собиралка: после удара переносим в самый дальний от врагов угол
           и даём передышку — иначе три погони убивают за пару секунд. */
        const p = this.player;
        p.inv = 200;
        const spots = [
          { x: 20, y: 66 },
          { x: 226, y: 66 },
          { x: 20, y: 196 },
          { x: 226, y: 196 },
        ];
        let best = spots[0];
        let bestDist = -1;
        for (const spot of spots) {
          let nearest = Infinity;
          for (const f of this.foes) {
            nearest = Math.min(nearest, dist2(spot.x, spot.y, f.x, f.y));
          }
          if (nearest > bestDist) {
            bestDist = nearest;
            best = spot;
          }
        }
        p.x = best.x;
        p.y = best.y;
        p.vx = 0;
        p.vy = 0;
        for (const f of this.foes) {
          f.x = f.sx;
          f.y = f.sy;
          f.vx = 0;
          f.vy = 0;
          f.stun = 120;
        }
      }
    }

    finish() {
      if (this.state !== 'play') return;
      this.state = 'win';
      Sfx.play('win');
      this.emit();
    }

    setMute(muted) {
      this.setMuted(muted);
    }

    /* --- отрисовка --- */

    render() {
      if (this.genre === 'platformer') this.drawPlatformer();
      else if (this.genre === 'shooter') this.drawShooter();
      else if (this.genre === 'maze') this.drawMaze();
      else this.drawCollect();

      if (this.state === 'boot') this.drawBoot();
      else if (this.state === 'over') this.drawEnd('GAME OVER', 'НАЖМИ Z — ЗАНОВО');
      else if (this.state === 'win') this.drawEnd('STAGE CLEAR', 'SCORE ' + String(this.score).padStart(5, '0') + ' · Z — ЕЩЁ');
      else if (this.state === 'pause') {
        this.ctx.fillStyle = 'rgba(0,0,0,0.66)';
        this.ctx.fillRect(0, 0, W, H);
        this.text('PAUSE', W / 2, 112, this.pal.ui, 16, 'center');
        this.text('P — ПРОДОЛЖИТЬ', W / 2, 140, this.pal.hill, 8, 'center');
      }
    }

    drawBoot() {
      const g = this.ctx;
      const pal = this.pal;
      g.fillStyle = 'rgba(4,5,10,0.78)';
      g.fillRect(0, 0, W, H);

      const lines = wrap(this.spec.title, 13);
      let ty = 44;
      for (const line of lines) {
        this.text(line, W / 2, ty, pal.ui, 16, 'center');
        ty += 20;
      }

      g.fillStyle = pal.danger;
      g.fillRect(W / 2 - 52, ty + 4, 104, 2);
      this.text(global.CART.GENRE_LABEL[this.genre] || '', W / 2, ty + 12, pal.item[0], 8, 'center');

      this.hero(W / 2 - 18, 118, 0, false, 2);
      this.enemy(W / 2 + 8, 126, Math.floor(this.time / 18) % 2, false);

      if (Math.floor(this.t / 450) % 2 === 0) {
        this.text('PRESS START', W / 2, 196, pal.ui, 8, 'center');
      }
      this.text('Z / SPACE', W / 2, 212, pal.hill, 8, 'center');
      this.text('8 BIT · 1 PLAYER', W / 2, 226, pal.hill, 8, 'center');

      // HUD поверх затемнения: иначе счёт и жизни сливаются с фоном
      this.hud();
    }

    drawEnd(title, sub) {
      const g = this.ctx;
      g.fillStyle = 'rgba(4,5,10,0.78)';
      g.fillRect(0, 0, W, H);
      this.text(title, W / 2, 96, this.pal.item[0], 16, 'center');
      this.text(sub, W / 2, 126, this.pal.ui, 8, 'center');
      this.text('SCORE ' + String(this.score).padStart(5, '0'), W / 2, 154, this.pal.hill, 8, 'center');
    }

    hud() {
      const g = this.ctx;
      const pal = this.pal;
      g.fillStyle = pal.bg2;
      g.fillRect(0, 0, W, 18);
      g.fillStyle = pal.hill;
      g.fillRect(0, 18, W, 1);
      this.text('SCORE ' + String(this.score).padStart(6, '0'), 6, 5, pal.ui, 8, 'left');
      this.text('LIVES ' + this.lives, W - 6, 5, this.lives > 1 ? pal.ui : pal.danger, 8, 'right');
    }

    goalBar(got, total) {
      const g = this.ctx;
      const pal = this.pal;
      const x = 6;
      const y = 22;
      const w = W - 12;
      g.fillStyle = pal.hill;
      g.fillRect(x, y, w, 3);
      g.fillStyle = pal.item[0];
      g.fillRect(x, y, Math.round((w * clamp(got, 0, total)) / total), 3);
      if (total <= 16) {
        this.text(String(got) + '/' + String(total), W - 6, y + 6, pal.hill, 8, 'right');
      }
    }

    centerText(text, y, color, size) {
      this.ctx.fillStyle = 'rgba(4,5,10,0.72)';
      this.ctx.fillRect(10, y - size - 4, W - 20, size + 10);
      this.text(text, W / 2, y - size, color, size, 'center');
    }

    text(str, x, y, color, size, align) {
      const g = this.ctx;
      g.font = size + 'px "Press Start 2P", monospace';
      g.textAlign = align || 'left';
      g.textBaseline = 'top';
      g.fillStyle = color;
      g.fillText(str, Math.round(x), Math.round(y));
    }

    /* --- спрайты --- */

    hero(x, y, frame, flip, scale) {
      const g = this.ctx;
      const s = scale || 1;
      const pal = this.pal;
      const c = pal.hero;
      const dark = pal.bg;

      g.save();
      g.translate(Math.round(x), Math.round(y));
      if (scale) {
        g.scale(s, s);
      }
      if (flip) {
        g.translate(12, 0);
        g.scale(-1, 1);
      }

      const r = (dx, dy, w, h, col) => {
        g.fillStyle = col;
        g.fillRect(dx, dy, w, h);
      };

      // тело
      r(3, 8, 6, 5, c[0]);
      r(3, 12, 6, 1, c[1]);
      r(1, 9, 2, 4, c[0]);
      r(9, 9, 2, 4, c[0]);
      // голова
      r(2, 2, 8, 6, c[0]);
      r(2, 7, 8, 1, c[1]);
      r(3, 3, 2, 2, dark);
      r(7, 3, 2, 2, dark);
      r(4, 4, 1, 1, c[2]);
      r(8, 4, 1, 1, c[2]);

      // ноги
      if (frame) {
        r(3, 13, 2, 2, c[1]);
        r(7, 15, 2, 1, c[1]);
      } else {
        r(3, 13, 2, 3, c[1]);
        r(7, 13, 2, 3, c[1]);
      }

      switch (this.spec.hero.kind) {
        case 'cat':
          r(2, 0, 2, 2, c[0]);
          r(8, 0, 2, 2, c[0]);
          r(2, 0, 1, 1, c[1]);
          r(9, 0, 1, 1, c[1]);
          r(10, 10, 1, 4, c[0]);
          r(11, 12, 1, 2, c[1]);
          break;
        case 'robot':
          r(5, 0, 2, 2, c[2]);
          r(5, 3, 6, 2, c[2]);
          r(5, 9, 2, 2, c[2]);
          break;
        case 'bird':
          r(10, 4, 2, 2, pal.item[0]);
          r(0, 9, 2, 3, c[1]);
          r(2, 14, 2, 1, pal.item[0]);
          r(8, 14, 2, 1, pal.item[0]);
          break;
        case 'frog':
          r(3, 0, 2, 2, c[2]);
          r(7, 0, 2, 2, c[2]);
          r(3, 1, 1, 1, dark);
          r(8, 1, 1, 1, dark);
          r(4, 8, 4, 1, c[1]);
          break;
        case 'hedgehog':
          r(1, 4, 1, 2, c[1]);
          r(2, 2, 1, 2, c[1]);
          r(1, 8, 1, 2, c[1]);
          r(10, 4, 1, 2, c[1]);
          r(11, 6, 1, 2, c[1]);
          break;
        default:
          r(2, 1, 8, 1, c[1]);
          r(9, 8, 2, 1, pal.item[0]);
          break;
      }

      g.restore();
    }

    enemy(x, y, frame, flip, flying) {
      const g = this.ctx;
      const pal = this.pal;
      const c = pal.enemy;
      const dark = pal.bg;

      g.save();
      g.translate(Math.round(x), Math.round(y));
      if (flip) {
        g.translate(12, 0);
        g.scale(-1, 1);
      }
      const r = (dx, dy, w, h, col) => {
        g.fillStyle = col;
        g.fillRect(dx, dy, w, h);
      };

      switch (this.spec.enemy.kind) {
        case 'spider':
          r(5, 2, 4, 3, c[0]);
          r(4, 5, 6, 4, c[1]);
          r(4, 3, 1, 1, c[2]);
          r(9, 3, 1, 1, c[2]);
          r(1, 4, 3, 1, c[1]);
          r(8, 4, 3, 1, c[1]);
          r(2, 7, 2, 1, c[1]);
          r(8, 7, 2, 1, c[1]);
          r(2, 10, 2, 1, c[1]);
          r(8, 10, 2, 1, c[1]);
          break;
        case 'bat':
          r(4, 4, 4, 6, c[1]);
          r(3, 2, 2, 2, c[0]);
          r(7, 2, 2, 2, c[0]);
          r(5, 5, 1, 1, c[2]);
          r(7, 5, 1, 1, c[2]);
          if (frame) {
            r(0, 6, 4, 2, c[0]);
            r(8, 6, 4, 2, c[0]);
          } else {
            r(0, 4, 4, 3, c[0]);
            r(8, 4, 4, 3, c[0]);
          }
          break;
        case 'ghost':
          r(3, 2, 6, 7, c[0]);
          r(4, 9, 1, 2, c[0]);
          r(7, 9, 1, 2, c[0]);
          if (frame) r(3, 10, 1, 1, c[0]);
          else r(8, 10, 1, 1, c[0]);
          r(4, 4, 1, 2, dark);
          r(7, 4, 1, 2, dark);
          break;
        case 'drone':
          r(1, 1, 10, 1, c[2]);
          r(3, 3, 6, 5, c[0]);
          r(4, 4, 2, 2, c[2]);
          r(8, 4, 1, 1, c[1]);
          r(2, 8, 2, 2, c[1]);
          r(8, 8, 2, 2, c[1]);
          if (frame) r(1, 0, 2, 1, c[1]);
          else r(9, 0, 2, 1, c[1]);
          break;
        case 'beast':
          /* Лиса/волк: четыре ноги, морда, уши и хвост — силуэт читается
             и в 12×12, и при отражении по горизонтали. */
          r(2, 6, 7, 4, c[1]);
          r(7, 3, 4, 4, c[0]);
          r(7, 2, 1, 2, c[1]);
          r(10, 2, 1, 2, c[1]);
          r(10, 7, 2, 1, c[2]);
          r(9, 4, 1, 1, dark);
          r(0, 4, 3, 2, c[0]);
          r(0, 3, 2, 1, c[2]);
          if (frame) {
            r(3, 10, 2, 1, c[1]);
            r(7, 10, 2, 1, c[1]);
          } else {
            r(2, 10, 2, 1, c[1]);
            r(8, 10, 2, 1, c[1]);
          }
          break;
        case 'bug':
          r(4, 3, 4, 6, c[0]);
          r(3, 1, 1, 2, c[1]);
          r(8, 1, 1, 2, c[1]);
          if (frame) {
            r(1, 3, 3, 2, c[2]);
            r(8, 3, 3, 2, c[2]);
          } else {
            r(1, 5, 3, 2, c[2]);
            r(8, 5, 3, 2, c[2]);
          }
          r(5, 5, 1, 1, dark);
          r(7, 5, 1, 1, dark);
          break;
        default:
          r(2, 4, 8, 5, c[0]);
          r(3, 3, 6, 1, c[1]);
          r(3, 5, 2, 2, dark);
          r(7, 5, 2, 2, dark);
          if (flying) r(1, 10, 10, 1, c[1]);
          break;
      }

      g.restore();
    }

    item(x, y, forced) {
      const g = this.ctx;
      const pal = this.pal;
      const c = pal.item;
      const kind = forced || this.spec.item.kind;
      const r = (dx, dy, w, h, col) => {
        g.fillStyle = col;
        g.fillRect(Math.round(x) + dx, Math.round(y) + dy, w, h);
      };

      switch (kind) {
        case 'key':
          r(2, 0, 4, 1, c[0]);
          r(1, 1, 1, 3, c[0]);
          r(6, 1, 1, 3, c[0]);
          r(2, 4, 4, 1, c[0]);
          r(3, 5, 2, 3, c[0]);
          r(3, 6, 1, 1, c[1]);
          r(5, 7, 2, 1, c[0]);
          break;
        case 'star':
          r(3, 0, 2, 2, c[0]);
          r(2, 2, 4, 1, c[0]);
          r(0, 3, 8, 1, c[0]);
          r(1, 4, 6, 2, c[0]);
          r(2, 6, 2, 1, c[0]);
          r(5, 6, 2, 1, c[0]);
          r(3, 2, 1, 2, c[2]);
          break;
        case 'fish':
          r(1, 3, 5, 3, c[0]);
          r(2, 2, 3, 1, c[0]);
          r(2, 6, 3, 1, c[0]);
          r(6, 2, 2, 5, c[1]);
          r(2, 4, 1, 1, pal.bg);
          break;
        case 'mushroom':
          r(1, 2, 6, 3, c[0]);
          r(2, 1, 4, 1, c[0]);
          r(3, 5, 2, 2, c[2]);
          r(3, 7, 2, 1, c[1]);
          r(2, 3, 1, 1, c[2]);
          r(5, 3, 1, 1, c[2]);
          break;
        case 'gem':
          r(3, 0, 2, 1, c[2]);
          r(2, 1, 4, 1, c[0]);
          r(1, 2, 6, 3, c[0]);
          r(2, 5, 4, 1, c[1]);
          r(3, 6, 2, 1, c[1]);
          r(3, 2, 1, 2, c[2]);
          break;
        case 'heart':
          r(1, 1, 2, 2, c[0]);
          r(5, 1, 2, 2, c[0]);
          r(0, 2, 8, 3, c[0]);
          r(1, 5, 6, 1, c[0]);
          r(2, 6, 4, 1, c[0]);
          r(3, 7, 2, 1, c[0]);
          r(2, 2, 1, 1, c[2]);
          break;
        default:
          r(2, 1, 4, 1, c[0]);
          r(1, 2, 6, 4, c[0]);
          r(2, 6, 4, 1, c[0]);
          r(3, 2, 1, 4, c[2]);
          r(4, 3, 1, 2, c[1]);
          break;
      }
    }
  }

  /* ---------- подписи и обложки (DOM canvas) ---------- */

  function wrap(text, maxChars) {
    const out = [];
    let line = '';
    for (const word of String(text).split(' ')) {
      if (!word) continue;
      if ((line + ' ' + word).trim().length > maxChars && line) {
        out.push(line);
        line = word;
      } else {
        line = (line + ' ' + word).trim();
      }
    }
    if (line) out.push(line);
    return out.slice(0, 3);
  }

  function withFont(cb) {
    if (document.fonts && document.fonts.load) {
      document.fonts.load('8px "Press Start 2P"').then(cb).catch(cb);
      return;
    }
    cb();
  }

  function drawCover(canvas, spec, opts) {
    const o = opts || {};
    const w = canvas.width;
    const h = canvas.height;
    const g = canvas.getContext('2d');
    const pal = global.CART.PALETTES[spec.palette] || global.CART.PALETTES.forest;
    g.imageSmoothingEnabled = false;

    g.fillStyle = pal.bg2;
    g.fillRect(0, 0, w, h);

    g.fillStyle = pal.danger;
    g.fillRect(0, 0, w, 12);
    g.fillStyle = pal.ui;
    g.font = '8px "Press Start 2P", monospace';
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText('8 BIT', 6, 3);

    g.textAlign = 'right';
    g.fillText(String(spec.code || '').slice(4), w - 6, 3);

    g.textAlign = 'left';
    const title = wrap(spec.title, Math.max(8, Math.floor((w - 12) / 8)));
    let ty = 20;
    for (const line of title) {
      g.fillStyle = pal.ui;
      g.font = '8px "Press Start 2P", monospace';
      g.fillText(line, 6, ty);
      ty += 11;
    }

    if (o.art !== false) {
      const groundY = h - 46;
      const groundTop = groundY + 6;
      const sceneTop = Math.max(ty + 6, Math.round(h * 0.32));
      const seed = spec.seed || 1;

      g.fillStyle = pal.bg;
      g.fillRect(0, sceneTop, w, h - 12 - sceneTop);

      // звёзды / крошка дальнего плана
      const starSpan = Math.max(6, groundY - sceneTop - 12);
      for (let i = 0; i < 22; i++) {
        const sx = (i * 73 + seed) % w;
        const sy = sceneTop + 5 + ((i * 37) % starSpan);
        g.fillStyle = i % 3 ? pal.bg2 : pal.hill;
        g.fillRect(sx, sy, i % 5 ? 1 : 2, i % 5 ? 1 : 2);
      }

      // силуэт дальнего плана
      const hillH = Math.max(8, Math.round((groundY - sceneTop) * 0.26));
      g.fillStyle = pal.hill;
      g.fillRect(0, groundY - hillH, w, hillH);

      // земля
      g.fillStyle = pal.ground2;
      g.fillRect(0, groundTop, w, h - 12 - groundTop);
      g.fillStyle = pal.ground;
      g.fillRect(0, groundTop, w, 4);
      g.fillStyle = pal.ui;
      g.fillRect(0, groundTop, w, 1);
      for (let t = 6; t < w - 6; t += 16) {
        g.fillStyle = pal.hill;
        g.fillRect(t, groundTop + 11, 3, 2);
      }

      const scale = h >= 230 ? 3 : 2;
      const game = Object.create(Game.prototype);
      game.spec = spec;
      game.pal = pal;
      game.ctx = g;
      game.time = 0;

      game.hero(Math.round(w * 0.6), groundTop - 16 * scale, 0, false, scale);
      game.enemy(Math.round(w * 0.15), groundTop - 12, 0, false);
      game.item(Math.round(w * 0.4), groundTop - (h >= 230 ? 34 : 26), null);
      game.item(Math.round(w * 0.78), groundTop - (h >= 230 ? 26 : 20), null);
    }

    g.fillStyle = pal.hill;
    g.fillRect(0, h - 13, w, 1);
    g.fillStyle = pal.ui;
    g.font = '8px "Press Start 2P", monospace';
    g.textAlign = 'left';
    g.fillText(o.footer || '1 PLAYER', 6, h - 9);
    g.textAlign = 'right';
    g.fillText(o.right || '', w - 6, h - 9);
  }

  function drawLabel(canvas, spec) {
    drawCover(canvas, spec, { footer: '1 PLAYER · 256×240' });
  }

  global.CART = global.CART || {};
  global.CART.Game = Game;
  global.CART.createGame = function (canvas, spec, opts) {
    return new Game(canvas, spec, opts);
  };
  global.CART.drawCover = function (canvas, spec, opts) {
    withFont(() => drawCover(canvas, spec, opts));
  };
  global.CART.drawLabel = function (canvas, spec) {
    withFont(() => drawLabel(canvas, spec));
  };
  global.CART.inputMap = inputMap;
  global.CART.W = W;
  global.CART.H = H;
})(window);
