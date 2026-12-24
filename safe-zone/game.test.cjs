'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { World, missions, arenas, CELLS, T } = require('./game.js');
const { seeded } = require('./bot.cjs');

const DT = 1 / 60;
const flat = (more = {}) => ({ name: '', area: 0, w: 30, h: 12, period: 5, dirs: 'R', rock: [[0, 9, 30, 3]], things: [['@', 3, 9]], ...more });
function world(spec, { people = [{ human: true, team: 0 }], versus = false, level = 'normal' } = {}) {
  const log = [];
  const w = new World(level, (n, d, why) => log.push([n, why]), seeded(7));
  w.load(spec, people, versus);
  w.log = log;
  w.run = (sec, input) => {
    for (let t = 0; t < sec && w.status === 'play'; t += DT) {
      if (input) Object.assign(w.robots[0].in, input);
      w.update(DT);
    }
  };
  w.heard = (n, why) => log.some((e) => e[0] === n && (!why || e[1] === why));
  return w;
}
const idle = { x: 0, y: 0, j: false, a: false, b: false };

test('the pulse hurts whoever is not in a ring and spares whoever is', () => {
  const out = world(flat({ things: [['@', 3, 9], ['O', 15, 9]] }));
  out.run(6);
  assert.equal(out.robots[0].hp, 2);
  assert.ok(out.heard('hurt', 'pulse'));
  const safe = world(flat({ things: [['@', 15, 9], ['O', 15, 9]] }));
  safe.run(6);
  assert.equal(safe.robots[0].hp, 3);
  assert.ok(safe.heard('kept'));
});

test('three, two, one is counted before every pulse', () => {
  const w = world(flat());
  w.run(4.9);
  assert.equal(w.log.filter((e) => e[0] === 'beep').length, 3);
  assert.ok(!w.heard('pulse'));
});

test('the pulse travels, so it arrives later further away', () => {
  const w = world(flat());
  assert.ok(w.eta(400, 100) > w.eta(20, 100) + 0.5);
});

test('a beacon is carried, set down, shelters, wears out and is charged in a big ring', () => {
  const w = world(flat({ things: [['@', 3, 9], ['B', 3, 9]] })),
    r = w.robots[0],
    b = w.beacons[0];
  w.run(0.1);
  w.run(0.1, { ...idle, a: true });
  assert.equal(r.hand, b);
  w.run(0.1, idle);
  w.run(0.05, { ...idle, a: true });
  w.run(0.3, idle);
  assert.equal(b.state, 'set');
  w.run(5.5, idle);
  assert.equal(r.hp, 3, 'sheltered');
  assert.equal(b.cells, CELLS - 1);
  w.run(12, idle);
  assert.equal(b.cells, 0);
  const full = world(flat({ things: [['@', 3, 9], ['B', 5, 9], ['O', 5, 9]] }));
  full.beacons[0].cells = 0;
  full.run(6.5);
  assert.equal(full.beacons[0].cells, CELLS);
});

test('holding the hand button throws further than a tap', () => {
  const far = (hold) => {
    const w = world(flat({ things: [['@', 3, 9], ['B', 3, 9]] }));
    w.run(0.1);
    w.run(0.05, { ...idle, a: true });
    w.run(0.05, idle);
    w.run(hold, { ...idle, a: true });
    w.run(1.4, idle);
    return w.beacons[0].x - w.robots[0].x;
  };
  assert.ok(far(0.05) < 12);
  assert.ok(far(0.6) > 90);
});

test('jets carry a jump higher', () => {
  const top = (hold) => {
    const w = world(flat({ period: 30 }));
    let y = 1e9;
    w.run(0.1);
    for (let t = 0; t < 1.6; t += DT) w.run(DT / 2, { ...idle, j: t < hold }), (y = Math.min(y, w.robots[0].y));
    return 9 * T - y;
  };
  assert.ok(top(0.05) > 25 && top(0.05) < 45);
  assert.ok(top(1) > top(0.05) + 35);
});

test('small robots follow, go dark outside the light, and are woken by it', () => {
  const w = world(flat({ things: [['@', 3, 9], ['k', 3, 9], ['O', 12, 9]] })),
    k = w.kids[0];
  w.run(0.4);
  assert.equal(k.state, 'follow');
  w.robots[0].safe = 9;
  w.run(5);
  assert.equal(k.state, 'off');
  Object.assign(k, { x: 12.5 * T, y: 9 * T - 1 });
  w.run(1.6);
  assert.equal(k.state, 'stay');
});

test('the gate leaves with those who stand in it', () => {
  const w = world(flat({ things: [['@', 10, 9], ['k', 10, 9], ['k', 25, 9], ['E', 10, 9]] }));
  w.run(7);
  assert.equal(w.status, 'clear');
  assert.equal(w.saved, 1);
});

test('the hook pulls a rival out of a ring and makes him drop what he holds', () => {
  const w = world(flat({ things: [['@', 5, 9], ['@', 10, 9]] }), { people: [{ human: true }, { human: true }], versus: true });
  const [a, b] = w.robots;
  a.dir = 1;
  const x = b.x;
  w.take(b, w.beacon(b.x, b.y));
  w.run(0.05, { ...idle, b: true });
  w.run(0.5, idle);
  assert.ok(b.x < x - 20);
  assert.equal(b.hand, null);
});

test('the hook flies to rock', () => {
  const w = world(flat({ rock: [[0, 9, 30, 3], [8, 3, 3, 4]] })),
    r = w.robots[0];
  w.run(0.1);
  w.run(0.05, { ...idle, x: 1, y: -1, b: true });
  w.run(0.5, { ...idle, y: -1 });
  assert.ok(w.heard('zip'));
});

test('a ring with one seat covers only the nearest', () => {
  const w = world(flat({ things: [['@', 5, 9], ['@', 6, 9]] }), { people: [{ human: true }, { human: true }], versus: true });
  w.ring('H', 5.5 * T, 9 * T, 30).cap = 1;
  w.guard();
  assert.deepEqual(w.robots.map((r) => r.kept), [true, false]);
});

test('if one pulse takes everybody they all get up again', () => {
  const w = world(flat({ things: [['@', 5, 9], ['@', 20, 9]], period: 5 }), { people: [{ human: true }, { human: true }], versus: true });
  for (const r of w.robots) r.hp = 1;
  w.run(6.2);
  assert.equal(w.status, 'play');
  assert.ok(w.heard('again'));
  // but not for ever
  for (let n = 0; n < 3; n++) {
    for (const r of w.robots) r.safe = 0;
    w.run(6.2);
  }
  assert.equal(w.status, 'over');
  assert.ok(w.winner);
});

test('sleeping rings wake under foot, shrinking ones shrink, hopping ones hop', () => {
  const w = world(flat({ things: [['@', 5, 9], ['C', 5, 9], ['S', 14, 9]], hop: [[[20, 9], [25, 9]]] }));
  w.run(2);
  assert.ok(w.rings[0].on);
  const { r } = w.rings[1];
  w.run(4.5);
  assert.ok(!w.rings[0].on && w.rings[1].r < r);
  assert.equal(w.rings[2].x, 25.5 * T);
});

test('lava costs a heart and throws the robot back up', () => {
  const w = world(flat({ rock: [[0, 9, 2, 3]], things: [['@', 8, 4]], period: 30 }));
  w.run(2);
  assert.ok(w.heard('hurt', 'lava'));
});

test('no guardian falls while it keeps its light', () => {
  for (const i of [2, 5, 8]) {
    const w = world(missions[i]);
    const full = w.boss.hp;
    for (let t = 0; t < 40; t += DT) {
      for (const r of w.robots) (r.safe = 9), (r.x = 40);
      w.update(DT);
      if (i === 2) w.boss.t = 0; // never gets to charge
    }
    assert.equal(w.boss.hp, full, w.boss.name);
  }
});

test('every place is well formed', () => {
  assert.equal(missions.length, 12);
  assert.equal(missions.reduce((n, m) => n + m.things.filter((t) => t[0] === 'k').length, 0), 27);
  assert.deepEqual([0, 1, 2, 3].map((a) => missions.filter((m) => m.area === a && m.boss).length), [1, 1, 1, 1]);
  for (const s of [...missions, ...arenas]) {
    const w = world(s, { versus: arenas.includes(s), people: arenas.includes(s) ? [{}, {}, {}, {}] : undefined });
    for (const [kind, x, y] of s.things) if (!'tmGv'.includes(kind)) assert.ok(w.at(x, y), `${s.name}: ${kind} at ${x},${y} stands on ground`);
  }
});
