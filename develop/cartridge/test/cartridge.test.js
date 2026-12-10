/* ============================================================
   Тесты «КАРТРИДЖА» (демо-кейс 05)

   Главный контракт демо: любая собранная игра проходима.
   Поэтому половина тестов — это реальные прогоны движка:
   боты играют в каждый жанр на десятках сидов и обязаны дойти
   до победы, не сломав игру.

   Запуск:  npm test   (в папке develop/cartridge)
   ============================================================ */

'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');

const { CART, W, H, makeGame, runBot } = require('./harness');

const GENRES = ['platformer', 'shooter', 'maze', 'collect'];
const PRESET_GENRES = ['platformer', 'shooter', 'maze', 'collect', 'maze', 'shooter'];

const TEXT = {
  platformer: CART.PRESETS[0].text,
  shooter: CART.PRESETS[1].text,
  maze: CART.PRESETS[2].text,
  collect: CART.PRESETS[3].text,
};

const LIMIT = {
  platformer: 40000,
  shooter: 8000,
  maze: 12000,
  collect: 9000,
};

function specFor(genre, seed) {
  const base = CART.buildLocal(TEXT[genre]).spec;
  return { ...base, seed };
}

function isFiniteBox(box) {
  return Number.isFinite(box.x) && Number.isFinite(box.y) && Number.isFinite(box.w) && Number.isFinite(box.h);
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/* ------------------------------------------------------------
   Конвейер: текст → спека
   ------------------------------------------------------------ */

describe('pipeline: текст превращается в закрытую спеку', () => {
  test('все шесть пресетов дают ожидаемый жанр', () => {
    CART.PRESETS.forEach((preset, index) => {
      const { spec } = CART.buildLocal(preset.text);
      assert.equal(spec.genre, PRESET_GENRES[index], 'пресет ' + (index + 1) + ': ' + preset.title);
    });
  });

  test('buildLocal детерминирован для одного и того же текста', () => {
    const a = CART.buildLocal(TEXT.platformer).spec;
    const b = CART.buildLocal(TEXT.platformer).spec;
    assert.deepEqual(a, b);
  });

  test('жанр определяется по механике, а не по герою', () => {
    assert.equal(CART.buildLocal('кот прыгает по крышам и собирает рыбу').spec.genre, 'platformer');
    assert.equal(CART.buildLocal('космический шутер: стреляй по дронам').spec.genre, 'shooter');
    assert.equal(CART.buildLocal('лабиринт с тремя ключами и выходом').spec.genre, 'maze');
    assert.equal(CART.buildLocal('ёжик собирает грибы на поляне').spec.genre, 'collect');
  });

  test('normalizeSpec не выпускает за пределы схемы', () => {
    const fallback = CART.buildLocal(TEXT.platformer).spec;
    const spec = CART.normalizeSpec(
      {
        genre: 'rpg',
        palette: 'neon',
        hero: { label: '<b>ГЕРОЙ</b>', kind: 'dragon' },
        enemy: { label: 'x'.repeat(99), kind: 'boss' },
        item: { kind: 'sword' },
        speed: 99,
        seed: -42,
        title: 'ZELDA: LOST WOODS',
      },
      fallback,
    );

    assert.ok(CART.GENRES.includes(spec.genre));
    assert.ok(CART.PALETTE_KEYS.includes(spec.palette));
    assert.ok(CART.HERO_KINDS.includes(spec.hero.kind));
    assert.ok(CART.ENEMY_KINDS.includes(spec.enemy.kind));
    assert.ok(CART.ITEM_KINDS.includes(spec.item.kind));
    assert.ok(spec.speed >= 0.8 && spec.speed <= 1.4);
    assert.ok(spec.seed >= 0);
    assert.equal(spec.v, 1);
    assert.match(spec.code, /^CTR-[0-9A-F]{4}$/);
    assert.ok(spec.hero.label.length <= 18);
    assert.ok(!/ZELDA|ZELDA/i.test(spec.title), 'чужая марка не должна попасть в заголовок');
  });

  test('длинный запрос честно обрезается до одного экрана', () => {
    const zelda = CART.buildLocal('Зельда целиком: восемь подземелий, боссы, инвентарь, сюжет и открытый мир');
    assert.ok(zelda.spec.cut.length > 0);
    assert.ok(zelda.spec.cut.length <= 5);
    assert.ok(zelda.spec.cut.some((line) => /босс|подземел|инвентар|открыт|сюжет/i.test(line)));
  });
});

/* ------------------------------------------------------------
   Уровни: геометрия и правила генерации
   ------------------------------------------------------------ */

describe('уровни: геометрия всегда пригодна для игры', () => {
  for (const genre of GENRES) {
    test(genre + ': 20 сидов без битых координат и запрещённых ловушек', () => {
      for (let seed = 1; seed <= 20; seed += 1) {
        const game = makeGame(specFor(genre, seed));

        if (genre === 'platformer') {
          const lvl = game.lvl;

          assert.ok(lvl.ground.length >= 3, 'seed ' + seed + ': слишком мало земли');
          assert.ok(lvl.items.length >= 5, 'seed ' + seed + ': слишком мало предметов');
          assert.equal(lvl.door.w, 16);
          assert.equal(lvl.door.open, false);

          for (const span of lvl.ground) {
            assert.ok(isFiniteBox(span) && span.w > 0);
            assert.equal(span.h, H - 200, 'земля должна иметь высоту, иначе прыжок сквозь неё');
          }

          /* Промежутки между пролётами должны перепрыгиваться. */
          for (let i = 1; i < lvl.ground.length; i += 1) {
            const prev = lvl.ground[i - 1];
            const gap = lvl.ground[i].x - (prev.x + prev.w);
            assert.ok(gap >= 0 && gap <= 28, 'seed ' + seed + ': яма ' + gap + 'px не перепрыгивается');
          }

          /* Предметы лежат только на земле и не в шипах. */
          for (const item of lvl.items) {
            assert.equal(item.y, 190, 'предмет должен лежать на земле');
            const onGround = lvl.ground.some((s) => item.x >= s.x && item.x + 8 <= s.x + s.w);
            assert.ok(onGround, 'seed ' + seed + ': предмет висит вне земли');
            for (const spike of lvl.spikes) {
              assert.ok(
                !(item.x + 8 > spike.x - 10 && item.x < spike.x + spike.w + 10),
                'seed ' + seed + ': предмет лежит на шипах',
              );
            }
          }

          /* Платформы не висят над ямами. */
          for (const pl of lvl.plats) {
            for (let i = 1; i < lvl.ground.length; i += 1) {
              const gapA = lvl.ground[i - 1].x + lvl.ground[i - 1].w;
              const gapB = lvl.ground[i].x;
              assert.ok(
                pl.x >= gapB + 14 || pl.x + pl.w <= gapA - 14,
                'seed ' + seed + ': платформа над ямой',
              );
            }
          }

          /* Враги не караулят старт и дверь. */
          for (const enemy of lvl.enemies) {
            assert.ok(enemy.x >= 90, 'seed ' + seed + ': враг на старте');
            assert.ok(enemy.x <= lvl.w - 90, 'seed ' + seed + ': враг у двери');
            assert.ok(enemy.alive);
          }

          /* Шипы не на стартовом экране и не под платформой. */
          for (const spike of lvl.spikes) {
            assert.ok(spike.x > 150, 'seed ' + seed + ': шипы на старте');
            for (const pl of lvl.plats) {
              assert.ok(
                spike.x >= pl.x + pl.w + 24 || spike.x + spike.w <= pl.x - 24,
                'seed ' + seed + ': шипы под платформой',
              );
            }
          }
        }

        if (genre === 'maze') {
          const m = game.maze;
          assert.equal(m.keys.length, 3);
          assert.equal(m.exit.x >= 0 && m.exit.x < m.cols, true);
          assert.equal(m.grid[1][1], 0, 'старт должен быть проходим');
          assert.ok(game.enemies.length >= 1);
          assert.ok(
            !(game.enemies[0].tx === 1 && game.enemies[0].ty === 1),
            'призрак не должен стоять на старте',
          );

          /* Все ключи и выход достижимы от старта. */
          const reachable = new Set(['1,1']);
          const queue = [[1, 1]];
          while (queue.length) {
            const [x, y] = queue.shift();
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = x + dx;
              const ny = y + dy;
              if (!m.grid[ny] || m.grid[ny][nx] !== 0) continue;
              const key = nx + ',' + ny;
              if (reachable.has(key)) continue;
              reachable.add(key);
              queue.push([nx, ny]);
            }
          }
          assert.ok(reachable.has(m.exit.x + ',' + m.exit.y), 'выход недостижим');
          for (const key of m.keys) {
            assert.ok(reachable.has(key.x + ',' + key.y), 'ключ недостижим');
          }
        }

        if (genre === 'collect') {
          assert.equal(game.need, 12);
          assert.ok(game.items.length >= 3 && game.items.length <= 4);
          for (const item of game.items) {
            assert.ok(item.x >= 8 && item.x <= W - 12);
            assert.ok(item.y >= 36 && item.y <= H - 16);
            for (const wall of game.walls) {
              assert.ok(
                !overlap({ x: item.x, y: item.y, w: 8, h: 8 }, wall),
                'seed ' + seed + ': предмет внутри стены',
              );
            }
          }
          for (const wall of game.walls) assert.ok(isFiniteBox(wall));
          assert.ok(game.foes.length >= 1 && game.foes.length <= 2);
        }

        if (genre === 'shooter') {
          assert.equal(game.need, 15);
          assert.ok(game.player.x >= 0 && game.player.x <= W);
          assert.ok(game.player.y >= 0 && game.player.y <= H);
        }

        game.destroy();
      }
    });
  }

  test('одинаковый сид даёт одинаковый уровень', () => {
    for (const genre of GENRES) {
      const a = makeGame(specFor(genre, 7));
      const b = makeGame(specFor(genre, 7));

      if (genre === 'platformer') {
        assert.deepEqual(a.lvl.ground, b.lvl.ground);
        assert.deepEqual(a.lvl.plats, b.lvl.plats);
        assert.deepEqual(a.lvl.items.map((i) => [i.x, i.y]), b.lvl.items.map((i) => [i.x, i.y]));
        assert.deepEqual(a.lvl.door, b.lvl.door);
      } else if (genre === 'maze') {
        assert.deepEqual(a.maze.grid, b.maze.grid);
        assert.deepEqual(a.maze.keys, b.maze.keys);
        assert.deepEqual(a.maze.exit, b.maze.exit);
      } else if (genre === 'collect') {
        assert.deepEqual(a.items.map((i) => [i.x, i.y]), b.items.map((i) => [i.x, i.y]));
      } else {
        assert.equal(a.player.x, b.player.x);
        assert.equal(a.player.y, b.player.y);
      }

      a.destroy();
      b.destroy();
    }
  });
});

/* ------------------------------------------------------------
   Проходимость: главный контракт
   ------------------------------------------------------------ */

describe('проходимость: игры действительно заканчиваются победой', () => {
  test('каждый из шести пресетов проходится за 4 жизни', () => {
    CART.PRESETS.forEach((preset, index) => {
      const spec = { ...CART.buildLocal(preset.text).spec, title: preset.title };
      const game = makeGame(spec);
      assert.equal(game.lives, 4, 'на старте должно быть 4 жизни');

      const result = runBot(game, LIMIT[spec.genre]);
      assert.equal(
        result.state,
        'win',
        'пресет «' + preset.title + '» (' + spec.genre + ') не пройден за ' + result.steps + ' шагов',
      );
      assert.ok(game.lives >= 1, 'победа не должна быть ценой последней жизни');

      game.destroy();
    });
  });

  test('по 15 сидов на жанр: 60 из 60 игр проходимы', () => {
    const failed = [];

    for (const genre of GENRES) {
      for (let seed = 1; seed <= 15; seed += 1) {
        const game = makeGame(specFor(genre, seed));
        const result = runBot(game, LIMIT[genre]);
        if (result.state !== 'win') {
          failed.push({
            genre,
            seed,
            state: result.state,
            steps: result.steps,
            lives: game.lives,
            hits: result.hits.length,
          });
        }
        game.destroy();
      }
    }

    assert.deepEqual(failed, [], 'непроходимые игры: ' + JSON.stringify(failed));
  });

  test('игрок не умирает сразу после старта', () => {
    for (const genre of GENRES) {
      for (let seed = 1; seed <= 10; seed += 1) {
        const game = makeGame(specFor(genre, seed));
        for (let step = 0; step < 45; step += 1) {
          game.time = step;
          game.update();
        }
        assert.equal(game.lives, 4, genre + ' seed ' + seed + ': смерть на первых 45 кадрах');
        game.destroy();
      }
    }
  });
});

/* ------------------------------------------------------------
   Жизненный цикл и устойчивость
   ------------------------------------------------------------ */

describe('жизненный цикл', () => {
  test('пауза останавливает игру, снятие — возвращает', () => {
    for (const genre of GENRES) {
      const game = makeGame(specFor(genre, 3));
      assert.equal(game.state, 'play');
      game.togglePause();
      assert.equal(game.state, 'pause');
      const x = game.player.x;
      game.update();
      assert.equal(game.player.x, x, 'на паузе игрок не двигается');
      game.togglePause();
      assert.equal(game.state, 'play');
      game.destroy();
    }
  });

  test('рестарт возвращает 4 жизни, ноль очков и полный уровень', () => {
    for (const genre of GENRES) {
      const game = makeGame(specFor(genre, 3));
      runBot(game, 300);
      game.score = 999;
      game.lives = 1;
      game.restart();

      assert.equal(game.state, 'play');
      assert.equal(game.lives, 4);
      assert.equal(game.score, 0);

      if (genre === 'platformer') {
        assert.ok(game.lvl.items.every((item) => !item.got));
        assert.equal(game.lvl.door.open, false);
      }
      if (genre === 'maze') {
        assert.ok(game.maze.keys.every((key) => !key.got));
      }
      if (genre === 'collect') {
        assert.equal(game.collected, 0);
      }
      if (genre === 'shooter') {
        assert.equal(game.kills, 0);
      }

      game.destroy();
    }
  });

  test('удар снимает жизнь, даёт неуязвимость и не ломает игру', () => {
    for (const genre of GENRES) {
      const game = makeGame(specFor(genre, 5));
      game.hurt('ТЕСТ');
      assert.equal(game.lives, 3);
      assert.equal(game.state, 'play');
      assert.ok(game.player.inv > 0, genre + ': нет неуязвимости после удара');

      const before = game.lives;
      game.player.inv = 0;
      game.hurt('ТЕСТ');
      assert.equal(game.lives, before - 1, 'второй удар после неуязвимости снимает жизнь');

      for (let i = 0; i < 5; i += 1) {
        game.player.inv = 0;
        game.hurt('ТЕСТ');
      }
      assert.equal(game.state, 'over');
      assert.equal(game.lives, 0);
      game.destroy();
    }
  });

  test('случайные нажатия не роняют движок', () => {
    let state = 123456789;
    const random = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0xffffffff;
    };
    const keys = ['left', 'right', 'up', 'down', 'a'];

    for (const genre of GENRES) {
      for (let seed = 1; seed <= 3; seed += 1) {
        const game = makeGame(specFor(genre, seed));
        for (let step = 0; step < 1500; step += 1) {
          if (step % 3 === 0) {
            for (const key of keys) game.setInput(key, random() < 0.35);
          }
          game.time = step;
          assert.doesNotThrow(() => game.update(), genre + ': падение на шаге ' + step);
          assert.ok(['play', 'over', 'win'].includes(game.state));
          if (game.state !== 'play') {
            game.restart();
          }
        }
        game.destroy();
      }
    }
  });
});
