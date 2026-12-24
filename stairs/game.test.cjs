const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Climb, worlds, GAUGE, LEAD } = require('./game.js');

const dt = 1 / 60;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const climb = (index = 0, level = 'normal', seed = 7, emit = () => {}) => {
  const game = new Climb(level, emit, seeded(seed));
  game.load(index);
  return game;
};
const run = (game, seconds, held) => {
  for (let i = 0; i < seconds * 60; i++) game.update(dt, held);
};
// Replace the stairway above the climber: a list of rows, each a list of stones.
const lay = (game, ...rows) => {
  game.rows.length = 1;
  for (const stones of rows) game.addRow(...stones);
  for (let i = 0; i < 20; i++) game.addRow({ x: i % 2 ? 0 : 1 });
  game.top = game.rows.length - 1;
  game.sprintAt = Infinity;
};
const events = () => {
  const list = [];
  return [list, (name, data) => list.push([name, data])];
};

// ---------- a player who reads the stairs ----------
// Climbs at a steady rate and only uses what the screen shows.
function choose(game, side) {
  const { row, at } = game;
  const next = game.around(row + 1, at, 1);
  const struck = (s) => s && game.bolt?.stone === s && game.bolt.t < 0.35;
  if (!next.length) return struck(game.landing()) ? null : 0;
  const s = next.find((s) => s.x - at === side && s.type !== 'slide') || next[0];
  if (struck(s)) return null;
  if (s.type === 'thorn') {
    const after = game.around(row + 2, game.column(s), 1)[0];
    if (after?.type !== 'thorn') return struck(game.landing()) ? null : 0;
    if (game.thornsIn(s) < 0.55) return null;
  }
  return game.column(s) - at;
}
function play(game, rate, limit = 200) {
  let hand = 0;
  for (let t = 0; t < limit && game.status === 'play'; t += dt) {
    if ((hand -= dt) <= 0) {
      const key = choose(game, game.row % 2 ? 1 : -1);
      if (key !== null) {
        game.act(key);
        hand = 1 / rate;
      }
    }
    game.update(dt);
  }
  return game;
}

test('every world can be climbed without losing a heart', () => {
  for (let index = 0; index < worlds.length; index++)
    for (let seed = 1; seed <= 60; seed++) {
      const hurts = [];
      const game = play(climb(index, 'normal', seed * 97, (n, d) => n === 'hurt' && hurts.push(d)), 5);
      assert.equal(game.status, 'clear', `world ${index} seed ${seed}: ${game.killer} at ${game.row}/${game.top}`);
      assert.deepEqual(hurts, [], `world ${index} seed ${seed}`);
    }
});

test('a slower hand is enough on easy and too slow on normal', () => {
  for (let index = 0; index < worlds.length; index++) {
    let easy = 0,
      normal = 0;
    for (let seed = 1; seed <= 20; seed++) {
      easy += play(climb(index, 'easy', seed * 31), 3.1).status === 'clear';
      normal += play(climb(index, 'normal', seed * 31), 2).status === 'clear';
    }
    assert.ok(easy >= 18, `easy, world ${index}: ${easy}/20`);
    assert.equal(normal, 0, `normal, world ${index}`);
  }
});

test('every row can be reached and each world holds one shard', () => {
  for (let index = 0; index < worlds.length; index++)
    for (let seed = 1; seed <= 40; seed++) {
      const game = climb(index, 'normal', seed * 13);
      const stones = game.rows.flatMap((r) => r.stones);
      assert.equal(stones.filter((s) => s.item === 'shard').length, 1);
      assert.ok(Math.abs(game.top - worlds[index].rows) <= 8);
      game.rows.forEach((r, i) => {
        if (!r.stones.length) assert.ok(game.rows[i + 1].stones.length && game.rows[i - 1].stones.length);
      });
      assert.ok(stones.every((s) => Math.abs(s.x) <= 11));
    }
});

test('the wrong way costs a heart and the combo, not the climb', () => {
  const [list, emit] = events();
  const game = climb(0, 'normal', 7, emit);
  lay(game, [{ x: 1 }], [{ x: 0 }]);
  game.act(1);
  run(game, 0.2);
  assert.equal(game.combo, 1);
  game.act(1);
  assert.deepEqual([game.row, game.hearts, game.combo], [1, 2, 0]);
  game.act(-1);
  assert.equal(game.row, 1, 'no climbing while stumbling');
  run(game, 0.5);
  game.act(1);
  assert.equal(game.hearts, 2, 'a second slip straight away is forgiven');
  run(game, 0.5);
  game.act(-1);
  assert.equal(game.row, 2);
  assert.equal(list.filter(([n]) => n === 'hurt').length, 1);
});

test('a jump crosses a gap, and only a gap', () => {
  const game = climb();
  lay(game, [{ x: 1 }], [], [{ x: 3 }], [{ x: 2 }]);
  game.act(0);
  assert.equal(game.row, 0, 'hops on the spot when there is a stone ahead');
  run(game, 0.3);
  game.act(1);
  run(game, 0.2);
  game.act(0);
  assert.deepEqual([game.row, game.at], [3, 3]);
});

test('thorns hurt when out, let you by when in, and can be jumped', () => {
  const make = (phase) => {
    const game = climb(1);
    lay(game, [{ x: 1, type: 'thorn', phase }], [{ x: 2 }]);
    return game;
  };
  let game = make(0);
  game.act(1);
  assert.equal(game.hearts, 2);
  game = make(1.3);
  game.act(1);
  assert.equal(game.hearts, 3);
  run(game, 1);
  assert.equal(game.hearts, 2, 'they come up under a climber who stays');
  game = make(0);
  game.act(0);
  assert.deepEqual([game.row, game.hearts], [2, 3]);
});

test('a swinging stone holds still once stood on', () => {
  const game = climb(3);
  lay(game, [{ x: 0, base: 0, type: 'slide', phase: 0 }], [{ x: 0 }]);
  assert.equal(game.column(game.rows[1].stones[0]), -1);
  run(game, 1.05);
  assert.equal(game.column(game.rows[1].stones[0]), 1);
  game.act(1);
  assert.equal(game.row, 1);
  run(game, 1);
  assert.equal(game.column(game.stone), 1);
  game.act(-1);
  assert.equal(game.row, 2);
});

test('lightning warns for a second and strikes only its own stone', () => {
  for (const stay of [true, false]) {
    const game = climb(2);
    lay(game, [{ x: 1 }], [{ x: 0 }]);
    game.act(1);
    game.nextBolt = 99;
    game.bolt = { stone: game.stone, t: 1 };
    run(game, 0.9);
    assert.equal(game.hearts, 3);
    if (!stay) game.act(-1);
    run(game, 0.2);
    assert.equal(game.hearts, stay ? 2 : 3);
  }
});

test('faint stones go out just ahead and come back for those who wait', () => {
  const game = climb(4);
  lay(game, [{ x: 1 }], [{ x: 0, type: 'faint' }], [{ x: 1, type: 'faint' }], [{ x: 0, type: 'faint' }]);
  game.act(1);
  assert.deepEqual([2, 3, 4].map((i) => game.lit(game.rows[i].stones[0])), [false, false, true]);
  run(game, 1.1);
  assert.ok(game.lit(game.rows[2].stones[0]));
});

test('stars call a wind on which any key is right', () => {
  const [list, emit] = events();
  const game = climb(0, 'normal', 7, emit);
  lay(game, [{ x: 1, item: 'star' }], [{ x: 0 }], [], [{ x: 2 }], [{ x: 3, type: 'thorn', phase: 0 }], [{ x: 2 }]);
  game.gauge = GAUGE - 1;
  game.act(1);
  assert.ok(game.wind > 0);
  for (let i = 0; i < 4; i++) {
    run(game, 0.25);
    game.act(1);
  }
  assert.ok(game.row >= 5);
  assert.equal(game.hearts, 3);
  run(game, 1, 1);
  assert.ok(game.row > 8, 'a held key keeps climbing');
  run(game, 4);
  assert.ok(list.some(([n]) => n === 'windEnd'));
});

test('the dark waits for the first step, then never lags far behind', () => {
  const game = climb();
  run(game, 5);
  assert.equal(game.status, 'play');
  assert.equal(game.time, 0);
  play(game, 6, 10);
  assert.ok(game.row - game.fall <= LEAD + 1e-9);
  const still = game.row;
  run(game, 14);
  assert.deepEqual([game.status, game.killer, game.row], ['over', 'dark', still]);
});

test('a retry gives the shard of this world back, earlier ones stay', () => {
  const game = climb();
  game.shards = 0b011;
  game.load(1);
  assert.equal(game.shards, 0b001);
});

test('the endless climb goes on, speeds up and forgets old rows', () => {
  const heights = [];
  const game = new Climb('endless', (n, d) => n === 'height' && heights.push(d), seeded(5));
  const slow = game.speed();
  play(game, 7, 150);
  assert.ok(game.row > 350, `${game.row} ${game.killer}`);
  assert.ok(game.speed() > slow + 1.5);
  assert.deepEqual(heights.slice(0, 4), [50, 100, 150, 200]);
  assert.equal(game.rows[10].stones.length, 0);
});
