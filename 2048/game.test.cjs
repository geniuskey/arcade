'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Board, Classic, Riddle, Fight, solve } = require('./game.js');
const { riddles, daily, today } = require('./riddles.js');

const row = (values, rules, dir = 3) => {
  const b = new Board({ rows: ['.'.repeat(values.length)], rules });
  values.forEach((v, i) => (v === '*' ? b.put(i, 2, { wild: true }) : v && b.put(i, v)));
  const r = b.slide(dir);
  return { out: b.cells.map((t) => t?.v || 0), r, b };
};
test('tiles slide and merge as in the well-known game', () => {
  for (const [a, dir, z] of [
    [[2, 2, 0, 0], 3, [4, 0, 0, 0]],
    [[2, 2, 2, 0], 3, [4, 2, 0, 0]],
    [[2, 2, 2, 0], 1, [0, 0, 2, 4]],
    [[2, 2, 2, 2], 3, [4, 4, 0, 0]],
    [[4, 2, 2, 0], 3, [4, 4, 0, 0]],
    [[2, 0, 0, 2], 1, [0, 0, 0, 4]],
    [[2, 4, 8, 16], 3, [2, 4, 8, 16]],
    [[0, 0, 2, 4], 3, [2, 4, 0, 0]],
  ]) assert.deepEqual(row(a, {}, dir).out, z, a.join());
  assert.equal(row([2, 4, 8, 16]).r.moved, false);
});
test('a long random game agrees with a plain second version of the rules', () => {
  const plain = (cells, dir) => {
    const g = [...cells],
      at = (a, k) => [(3 - k) * 0 + a + k * 4, a * 4 + 3 - k, a + (3 - k) * 4, a * 4 + k][dir];
    for (let a = 0; a < 4; a++) {
      const l = [0, 1, 2, 3].map((k) => g[at(a, k)]).filter(Boolean);
      for (let k = 0; k < l.length - 1; k++) if (l[k] === l[k + 1]) (l[k] *= 2), l.splice(k + 1, 1);
      for (let k = 0; k < 4; k++) g[at(a, k)] = l[k] || 0;
    }
    return g;
  };
  for (let seed = 1; seed < 30; seed++) {
    const g = new Classic(seed);
    assert.equal(g.cells.filter(Boolean).length, 2);
    for (let n = 0; !g.over && n < 3000; n++) {
      const dir = (n * 7 + seed) % 4,
        before = g.save().cells,
        want = plain(before, dir),
        score = g.score,
        r = g.move(dir);
      if (!r) {
        assert.deepEqual(want, before);
        continue;
      }
      const now = g.save().cells;
      assert.ok([2, 4].includes(now[r.spawn.at]) && !want[r.spawn.at]);
      now[r.spawn.at] = 0;
      assert.deepEqual(now, want);
      assert.equal(g.score - score, r.merges.reduce((s, m) => s + m.v, 0));
    }
    assert.ok(g.over);
  }
});
test('one new tile in ten is a 4', () => {
  let four = 0,
    n = 0;
  for (let s = 1; s < 3000; s++) for (const t of new Classic(s * 31).cells) if (t) n++, (four += t.v === 4);
  assert.ok(Math.abs(four / n - 0.1) < 0.015, four / n);
});
test('a classic game survives saving, and one move can be taken back', () => {
  const g = new Classic(9);
  for (let i = 0; i < 40; i++) g.move(i % 4);
  const before = JSON.stringify(g.save());
  assert.equal(JSON.stringify(new Classic(1, JSON.parse(before)).save()), before);
  const d = [0, 1, 2, 3].find((k) => g.can(k));
  g.move(d);
  assert.equal(JSON.stringify(g.undo().save()), before);
});
test('relics change how tiles merge', () => {
  assert.deepEqual(row([2, 2, 4, 8], { chain: 1 }).out, [16, 0, 0, 0]);
  assert.deepEqual(row([8, 4, 2, 2], { chain: 1 }).out, [16, 0, 0, 0]);
  assert.deepEqual(row([2, 2, 2, 0], { triple: 1 }).out, [8, 0, 0, 0]);
  assert.deepEqual(row([2, 2, 2, 2], { triple: 1 }).out, [8, 2, 0, 0]);
  assert.deepEqual(row([2, 4, 0, 0], { low: 1 }).out, [8, 0, 0, 0]);
  assert.deepEqual(row([64, '*', 0, 0]).out, [128, 0, 0, 0]);
  const { r } = row([2, 2, 4, 8], { chain: 1 });
  assert.equal(r.merges.length, 1);
  assert.equal(r.merges[0].n, 4);
  assert.equal(r.steps.length, 3);
});
test('holes, rocks and ice stand in the way', () => {
  const b = new Board({ rows: ['..#..'] });
  b.put(1, 2), b.put(4, 2);
  b.slide(3);
  assert.deepEqual(b.cells.map((t) => t?.v || 0), [2, 0, 0, 2, 0]);
  const c = new Board({ rows: ['....'] });
  c.put(0, 2), c.put(1, 0, { rock: true }), c.put(3, 2);
  assert.ok(!c.slide(3).merges.length);
  const d = new Board({ rows: ['....'] });
  d.put(1, 4, { ice: 5 }), d.put(3, 4);
  const r = d.slide(3);
  assert.deepEqual(d.cells.map((t) => t?.v || 0), [0, 8, 0, 0], 'pushed into the frozen one, which stays');
  assert.ok(r.merges.length === 1 && !d.cells[1].ice);
});

// ---------- fights ----------
const foe = { name: 'x', hp: 1000, plan: [['walk', 9]], side: 0 };
const duel = (own, cells, more = {}) => {
  const f = new Fight({ foe: { ...foe, ...more }, own, seed: 3 });
  f.cells = f.cells.map(() => null);
  for (const [i, v, o] of cells) f.put(i, v, o);
  return f;
};
const hit = (e) => e.find((x) => x.type === 'hit');
test('merging towards the guardian hurts it, any other way gathers light', () => {
  const f = duel({}, [[0, 8], [4, 8]]),
    light = f.light;
  f.move(0);
  assert.equal(f.hp, 984);
  assert.equal(f.light, light);
  const g = duel({}, [[0, 8], [4, 8]]);
  g.move(2);
  assert.equal(g.hp, 1000);
  assert.equal(g.light, light + 1);
});
test('several merges at once and the elements add up', () => {
  assert.equal(hit(duel({}, [[0, 8], [4, 8], [1, 8], [5, 8]]).move(0)).total, 40);
  assert.equal(hit(duel({}, [[0, 8, { el: 'sun' }], [4, 8]]).move(0)).total, 32);
  assert.equal(hit(duel({}, [[0, 8, { el: 'sun' }], [4, 8, { el: 'sun' }]]).move(0)).total, 64);
  const ice = duel({}, [[0, 8, { el: 'ice' }], [4, 8]]),
    n = ice.intent.count;
  ice.move(0);
  assert.equal(ice.intent.count, Math.min(9, n + 1) - 1);
  const v = duel({}, [[0, 8, { el: 'void' }], [4, 8], [7, 2]]);
  assert.equal(hit(v.move(0)).total, 20);
  const s = duel({}, [[0, 8, { el: 'stone' }], [4, 8], [5, 0, { rock: true }]]);
  s.move(0);
  assert.ok(!s.cells.some((t) => t?.rock));
});
test('a merge breaks the rock and the ice right beside it', () => {
  const f = duel({}, [[0, 8], [4, 8], [1, 0, { rock: true }]]);
  assert.equal(hit(f.move(0)).broken.length, 1);
});
test('a shield stops weak merges until a strong one breaks it', () => {
  const f = duel({}, [[0, 4], [4, 4]]);
  f.shield = { need: 32, t: 9 };
  f.move(0);
  assert.equal(f.hp, 1000);
  const g = duel({}, [[0, 16], [4, 16]]);
  g.shield = { need: 32, t: 9 };
  g.move(0);
  assert.ok(g.hp === 968 && !g.shield);
});
test('a roar takes a heart unless enough damage is done in time', () => {
  const f = duel({}, [[0, 2], [15, 4]], { plan: [['roar', 3]] });
  assert.equal(f.intent.need, 60);
  for (let i = 0; i < 3; i++) f.move([1, 3][i % 2]);
  assert.equal(f.hearts, 2);
  const g = duel({}, [[0, 32], [4, 32]], { plan: [['roar', 3], ['walk', 9]] });
  assert.ok(g.move(0).some((e) => e.type === 'hushed'));
  assert.equal(g.hearts, 3);
  assert.equal(g.intent.kind, 'walk');
});
test('deeds strike the cells that were marked, and miss empty ones', () => {
  const f = duel({}, []);
  f.put(0, 8), f.put(5, 16);
  f.intent = { kind: 'freeze', count: 1, cells: [0, 9] };
  assert.deepEqual(f.act().marks, [0]);
  assert.ok(f.cells[0].ice);
  f.intent = { kind: 'pit', count: 1, cells: [5] };
  f.act();
  assert.ok(!f.cells[5] && f.pits[5].kept.v === 16);
  f.put(15, 2); // something that can still move
  for (let i = 0; f.turn < 7 && i < 60; i++) f.move(i % 4);
  assert.ok(!f.pits[5], 'the hole closes');
  assert.ok(f.top >= 16, 'and gives the tile back');
});
test('a full board costs a heart and makes room; the last heart ends it', () => {
  const full = [2, 4, 8, 16, 4, 8, 16, 32, 8, 16, 32, 64, 16, 32, 64, 128].map((v, i) => [i, v]);
  const f = duel({}, full),
    out = [];
  f.rescue(out);
  assert.equal(f.hearts, 2);
  assert.ok(f.free().length >= 9 && f.top === 128);
  const g = duel({}, full);
  g.hearts = 1;
  g.rescue(out);
  assert.equal(g.status, 'lost');
});
test('ice alone never traps the player or takes a heart', () => {
  const f = duel({}, [[1, 8]]);
  f.pick = (l) => l[0];
  f.spawn = () => ({ at: 0 });
  f.intent = { kind: 'freeze', count: 1, cells: [0] };
  assert.ok(f.move(3).some((e) => e.type === 'time' && e.melted[0] === 0));
  assert.ok(f.hearts === 3 && !f.stuck);
});
test('undo brings back everything, the dice too', () => {
  const f = duel({}, [[0, 8], [4, 8], [15, 2]]);
  f.light = 5;
  const look = () => JSON.stringify([f.cells, f.hp, f.intent, f.seed, f.sides, f.turn]),
    before = look();
  f.move(0);
  const after = look();
  assert.ok(f.undo());
  assert.equal(look(), before);
  assert.equal(f.light, 4);
  f.move(0);
  assert.equal(look(), after, 'the same move gives the same tile');
});
test('the tools cost light', () => {
  const f = duel({}, [[0, 2], [15, 64]]);
  f.light = 7;
  f.use('swap', [0, 15]);
  assert.ok(f.cells[0].v === 64 && f.cells[15].v === 2 && f.light === 3);
  f.use('hammer', [15]);
  assert.ok(!f.cells[15] && f.light === 0);
  assert.equal(f.use('hammer', [0]), null);
});
test('making the tile of its memory ends the fight with a boss', () => {
  const f = duel({}, [[0, 64], [4, 64]], { memory: 128, hp: 99999 });
  f.move(2);
  assert.ok(f.status === 'won' && f.memory);
});

// ---------- riddles ----------
test('every riddle can be solved in its number of moves and in no fewer', () => {
  assert.equal(riddles.length, 30);
  for (const r of [...riddles, ...daily]) {
    const s = solve(new Riddle({ rows: r.rows, moves: 10 }), 10);
    assert.equal(s?.moves, r.moves, r.rows.join('/'));
    const g = new Riddle(r);
    for (const d of s.path) g.move(+d);
    assert.ok(g.solved && g.goal === g.top);
    while (g.undo());
    assert.equal(g.key, new Riddle(r).key);
  }
  assert.ok(riddles.every((r, i) => !i || r.moves >= riddles[i - 1].moves - 1), 'they grow longer');
});
test('the riddle of the day changes and stays solvable when turned', () => {
  const seen = new Set();
  for (let d = 0; d < 100; d += 3) {
    const t = today(new Date(2026, 11, 25 + d));
    seen.add(t.rows.join());
    assert.equal(solve(new Riddle({ rows: t.rows, moves: 10 }), 10).moves, t.moves);
  }
  assert.ok(seen.size > 30);
});
