const test = require('node:test'),
  assert = require('node:assert');
const { Fall, maps, H, DX, DY, GONE } = require('./game.js');
const { stroke } = require('./mind.js');
const { seeded, STEP } = require('./bot.cjs');

const wait = { kind: 'time', time: 999 };
// A stage made of rows as in maps.js, with a log of what happened
function make(floors, { goal = wait, ...more } = {}, options = {}) {
  const log = [];
  const g = new Fall({ name: 'test', goal, floors, ...more }, { random: seeded(5), emit: (n, d) => log.push([n, d]), ...options });
  g.log = log;
  g.me = g.runners[0];
  g.go = (time, input = {}) => {
    Object.assign(g.me.in, { x: 0, y: 0, a: false, b: false }, input);
    for (let t = 0; t < time - 1e-9; t += STEP) g.update(STEP);
    return g;
  };
  g.heard = (n) => log.filter((e) => e[0] === n).length;
  return g;
}
const rock = ['r r r r r r r r ', 'r r r r r r r r ', 'r r r@r r r r r ', 'r r r r r r r r ', 'r r r r r r r r '];

test('six neighbours lie one tile away and point back', () => {
  const g = make([rock]);
  for (const c of [2, 3])
    for (let d = 0; d < 6; d++) {
      const t = g.cell(0, c, 2),
        n = g.next(t, d);
      assert.ok(Math.abs(Math.hypot(n.x - t.x, n.y - t.y) - DY) < 1e-9);
      assert.equal(g.next(n, (d + 3) % 6), t);
      assert.equal(g.at(0, t.x + 9, t.y - 7), t);
    }
});

test('a tile gives way a moment after it is stepped on, and the runner lands a storey below', () => {
  const g = make([['p p p ', 'p p@p ', 'p p p '], rock.map((r) => r.replace('@', ' '))]);
  g.go(0.5);
  assert.equal(g.cell(0, 1, 1).state, 0, 'a breath to look around first');
  g.go(0.3);
  assert.equal(g.cell(0, 1, 1).state, 1);
  g.go(2);
  assert.ok(g.heard('drop') >= 1);
  assert.equal(g.me.f, 1);
  assert.equal(g.me.hp, g.me.full);
});

test('a tap hops over one missing tile, a held button over two', () => {
  const leap = (row, hold) => {
    const g = make([['r r r ' + row]].map(() => ['                    ', 'r@r r ' + row, '                    ']));
    const me = g.me;
    // run to the very edge
    while (me.x < 2 * DX + 13) g.go(STEP, { x: 1, y: 0.0 });
    g.go(hold ? 0.4 : STEP * 3, { x: 1, a: true }).go(0.5, { x: 1 });
    return me.ground && me.x > 3.5 * DX && me.z === 0;
  };
  assert.ok(leap('  r r r r ', false));
  assert.ok(leap('    r r r ', true));
  assert.ok(!leap('    r r r ', false));
});

test('a jump still counts just after the edge', () => {
  const g = make([['r@r r           ']]);
  while (g.me.ground) g.go(STEP, { x: 1 });
  g.go(STEP * 3, { x: 1 }).go(0.05, { x: 1, a: true });
  assert.equal(g.heard('jump'), 1);
  assert.ok(g.me.vz > 0);
});

test('a stomp cracks four tiles in the direction faced, seven from the air', () => {
  const row = ['                    ', 'p p p p p p p p p p ', 'p p p p p p p p p p ', 'p p p p p p p p p p ', 'p p p p p p p p p p ', 'p p p p p p p p p p ', 'p p p p p p p p p p ', 'p p p p p p p p p p ', 'p p p p p@p p p p p '];
  const count = (air) => {
    const g = make([row]);
    g.me.face = -Math.PI / 2;
    g.me.safe = 0;
    if (air) g.go(0.1, { a: true });
    g.go(0.05, { b: true }).go(0.75);
    return g.log.filter(([n]) => n === 'wave').length;
  };
  assert.equal(count(false), 4);
  assert.equal(count(true), 7);
});

test('land cut off from every pillar comes down in one piece', () => {
  const g = make([['A p p p p p ', 'p p p p p p ', 'p p@p p p p ', 'p p p p p p ']]);
  for (let r = 0; r < 4; r++) g.crack(g.cell(0, 3, r), 0.1);
  g.go(0.2);
  assert.equal(g.heard('loose'), 1);
  assert.ok(g.cell(0, 5, 1).loose && !g.cell(0, 0, 1).loose);
  g.go(1);
  assert.equal(g.cell(0, 4, 0).state, GONE);
  assert.notEqual(g.cell(0, 0, 0).state, GONE);
});

test('crystals: springs lift a storey, moss returns, bombs break their neighbours, rocks take two blows', () => {
  let g = make([['r r r ', 'r r r ', 'r r r '], ['r r r ', 'r@s r ', 'r r r ']]);
  assert.equal(g.me.f, 1);
  g.go(0.4, { x: 1 }).go(1);
  assert.equal(g.me.f, 0);
  g = make([['m m@r ']]);
  g.drop(g.cell(0, 0, 0));
  g.go(4);
  assert.equal(g.cell(0, 0, 0).state, 0);
  g = make([['r@p p ', 'r b p ', 'r p p ']]);
  g.crack(g.cell(0, 1, 1), 0.1);
  g.go(0.5);
  assert.equal(g.heard('blast'), 1);
  assert.equal(g.cell(0, 2, 1).state, GONE);
  assert.equal(g.cell(0, 0, 1).wear, 1);
});

test('no resting place: a pillar throws off whoever lingers', () => {
  const g = make([['r A@r ', 'r r r ']]);
  g.go(1.6);
  assert.equal(g.heard('hot'), 0);
  g.go(0.8);
  assert.equal(g.heard('hot'), 1);
});

test('falling into the fire costs a heart and a bubble brings one back to firm ground', () => {
  const g = make([['r r r@', 'r r r ']]);
  g.go(1.2, { x: 1 });
  assert.equal(g.me.hp, g.me.full - 1);
  g.go(2.5);
  assert.ok(g.me.ground && !g.me.out);
  g.me.hp = 1;
  g.go(2, { x: 1 });
  assert.equal(g.status, 'over');
});

test('seeds fall with their tile; a drawing forgives and starts over', () => {
  let g = make([['r@  po'], ['r r r ']], { goal: { kind: 'seeds', need: 1 } });
  g.drop(g.cell(0, 2, 0));
  g.go(1.5);
  assert.equal(g.items[0].z, -H);
  assert.equal(g.status, 'play');
  g = make([['c@c c '], ['c@c c ']], { goal: { kind: 'stroke' } });
  g.go(1, { y: -1 });
  assert.equal(g.heard('again'), 1);
  assert.equal(g.lit, 1);
  assert.equal(g.status, 'play');
});

test('every drawing can be finished in one stroke, bridges and all', () => {
  const list = maps.stages.filter((s) => s.goal.kind === 'stroke');
  assert.equal(list.length, 3);
  for (const s of list) {
    const g = new Fall(s);
    for (g.board = 0; g.board < g.floors.length; g.board++) {
      const all = [...g.floors[g.board].map.values()].filter((t) => 'c='.includes(t.type)).length,
        plan = stroke(g);
      assert.ok(plan, `${s.name} ${g.board + 1}`);
      assert.equal(new Set(plan.map((p) => p.t).filter((t) => 'c='.includes(t.type))).size + 1, all, s.name);
    }
  }
});

test('twenty stages in five lands, one shard in each land, six arenas', () => {
  assert.equal(maps.stages.length, 20);
  assert.equal(maps.arenas.length, 6);
  const lands = maps.stages.filter((s) => s.floors.flat().join('').includes('R')).map((s) => s.world);
  assert.deepEqual(lands, [0, 1, 2, 3, 4]);
  for (const s of [...maps.stages, ...maps.arenas])
    for (const f of s.floors) for (const row of f) assert.equal(row.length, f[0].length, s.name), assert.equal(row.length % 2, 0);
  for (const a of maps.arenas) assert.equal(new Fall(a, { versus: true, humans: 2, bots: 2 }).runners.filter((r) => r.tile).length, 4, a.name);
});
