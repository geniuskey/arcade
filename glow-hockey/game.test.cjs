'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, mallets, L, W, PUCK, MOUTH, COST } = require('./game.js');
const { tables, rivals } = require('./league.js');
const { seeded } = require('./bot.cjs');

function start(o = {}) {
  const log = [];
  const g = new Match({ sides: [{ mallet: o.mallet || 'blue', shot: o.shot || 'curve' }, { mallet: 'blue', shot: 'heavy' }], table: o.table, phases: o.phases, to: o.to || 7, random: seeded(5), emit: (n, d) => log.push([n, d]) });
  const q = g.pucks[0];
  const put = (p) => Object.assign(q, { wait: 0, held: false, load: null, spin: 0, idle: 0, by: -1, vx: 0, vy: 0, ...p });
  put({ x: 200, y: 20 });
  // hands stay where they are unless told otherwise
  g.sides.forEach((s) => (s.in.aim = { x: s.x, y: s.y }));
  const run = (t) => { for (let k = 0; k < t * 60; k++) (g.stop = 0), g.update(1 / 60); };
  return { g, q, put, run, log, has: (n) => log.some((l) => l[0] === n), me: g.sides[0], foe: g.sides[1] };
}
const away = (s, y = 180) => (Object.assign(s, { y }), (s.in.aim = { x: s.x, y }));

test('the mallet follows the hand closely and stays in its half', () => {
  const { g, me, run } = start();
  me.in.aim = { x: 150, y: 40 };
  run(0.2);
  assert.ok(Math.hypot(me.x - 150, me.y - 40) < 1);
  me.in.aim = { x: 900, y: -50 };
  run(0.3);
  assert.ok(me.x <= L / 2 - me.r + 0.01 && me.y >= me.r - 0.01);
  assert.ok(g.sides[1].x >= L / 2);
});
test('a heavier mallet lags and hits harder', () => {
  // how far it trails a hand that moves steadily
  const lag = (mallet) => {
    const { g, me } = start({ mallet });
    let x = me.x;
    for (let k = 0; k < 14; k++) (me.in.aim = { x: (x += 6), y: 100 }), g.update(1 / 60);
    return x - me.x;
  };
  assert.ok(lag('iron') > lag('blue') * 1.5 && lag('blue') > lag('feather'));
  // the same blow at the same speed
  const blow = (mallet) => {
    const { g, me, q, put } = start({ mallet });
    put({ x: 130, y: 100 });
    Object.assign(me, { x: 100, vx: 400, vy: 0 });
    g.meet(q, me, 100, 100);
    return q.vx;
  };
  assert.ok(blow('iron') > blow('feather') * 1.15);
});
test('nothing passes through a mallet, however fast', () => {
  for (const v of [300, 600, 880])
    for (let k = 0; k < 20; k++) {
      const { me, put, run, q } = start();
      Object.assign(me, { x: 60, y: 100 });
      put({ x: 60 + 40 + k * 1.7, y: 100 + (k % 5) * 3, vx: -v });
      me.in.aim = { x: 60 + k * 3, y: 100 };
      run(0.12);
      assert.ok(q.x > me.x, `speed ${v}, start ${k}`);
    }
});
test('the puck never leaves the table except through a goal', () => {
  const random = seeded(31);
  for (const table of Object.values(tables)) {
    const { g, run } = start({ table });
    for (let k = 0; k < 40; k++) {
      for (const s of g.sides) s.in = { aim: { x: random() * L, y: random() * W }, dir: { x: 0, y: 0 }, act: random() < 0.4 };
      run(0.25);
      for (const p of g.pucks) {
        assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy));
        assert.ok(p.y > PUCK - 6 && p.y < W - PUCK + 6 && p.x > -PUCK * 1.5 && p.x < L + PUCK * 1.5, `${p.x} ${p.y}`);
      }
    }
  }
});
test('a slicing hit spins the puck and the spin bends its way', () => {
  const { g, me, put, run, q } = start();
  Object.assign(me, { x: 60, y: 140 });
  put({ x: 88, y: 100 });
  me.in.aim = { x: 72, y: 40 };
  run(0.12);
  assert.ok(Math.abs(q.spin) > 0.2);
  const bend = (spin) => g.path({ x: 60, y: 100, vx: 400, vy: 0, spin }, 0.5).at(-1).y;
  assert.ok(bend(1) > 115 && bend(-1) < 85 && Math.abs(bend(0) - 100) < 0.01);
});
test('a goal counts, the puck returns on the side that conceded, and the match ends', () => {
  const { g, put, run, me, foe, q, has } = start({ to: 2 });
  away(me);
  away(foe);
  put({ x: 340, y: 100, vx: 400 });
  run(0.3);
  assert.deepEqual(g.score, [1, 0]);
  assert.ok(q.x > L / 2 && q.wait > 0);
  put({ x: 340, y: 100, vx: 400 });
  run(0.3);
  assert.equal(g.over, 0);
  assert.ok(has('over'));
});
test('the rail beside the goal and its posts throw the puck back', () => {
  for (const y of [30, W / 2 - MOUTH / 2 - 6, W / 2 - MOUTH / 2]) {
    const { g, put, run, foe, me } = start();
    away(me);
    away(foe);
    put({ x: 340, y, vx: 400 });
    run(0.14);
    assert.deepEqual(g.score, [0, 0], String(y));
  }
});
function caught(o = {}) {
  const s = start(o);
  s.put({ x: 130, y: 100, vx: -150 });
  s.me.energy = o.energy ?? 80;
  s.run(0.12);
  s.me.in.act = true;
  s.run(0.2);
  return s;
}
test('a held button catches the puck; a beat loads it; letting go shoots', () => {
  const { g, me, q, run, has } = caught();
  assert.equal(me.grip, q);
  run(0.5);
  assert.equal(me.charge, 1);
  const before = me.energy;
  me.in.act = false;
  run(1 / 60);
  assert.ok(has('shoot') && q.load.kind === 'curve' && q.vx > 350);
  assert.ok(Math.abs(before - COST - me.energy) < 2);
  assert.equal(g.loaded[0], 1);
});
test('without energy the catch gives only a plain shot', () => {
  const { me, q, run, has } = caught({ energy: 0 });
  run(0.4);
  me.in.act = false;
  run(1 / 60);
  assert.ok(!has('shoot') && !q.load && q.vx > 150);
});
test('a puck cannot be held for ever', () => {
  const { me, run } = caught();
  run(2);
  assert.equal(me.grip, null);
});
test('the dotted line is the path the puck takes', () => {
  for (const shot of ['curve', 'heavy']) {
    const { g, me, foe, q, run } = caught({ shot });
    away(foe);
    run(0.5);
    const line = g.path(g.plan(me), 0.4);
    assert.ok(line.length > 12);
    me.in.act = false;
    g.update(1 / 240);
    let near = 1e9;
    for (let k = 0; k < 90; k++) (g.stop = 0), g.update(1 / 240), (near = Math.min(near, Math.hypot(q.x - line[12].x, q.y - line[12].y)));
    assert.ok(near < 5, `${shot} ${near}`);
  }
});
const coming = (o = {}) => {
  const s = start();
  s.put({ x: 160, y: 100, vx: -500, by: 1, load: { kind: o.kind || 'heavy', by: 1, t: 0, rails: 0, swaps: o.swaps || 0 } });
  return s;
};
test('a press at the moment of contact steals a loaded shot', () => {
  const { g, me, q, run } = coming();
  run(0.1);
  me.in.act = true;
  run(0.1);
  assert.equal(g.steals[0], 1);
  assert.ok(q.vx > 400 && q.load.by === 0 && q.load.swaps === 1);
});
test('pressed too early it is only blocked, and an iron shot pushes the blocker', () => {
  const { g, me, q, run, has } = coming();
  me.press = g.t - 0.4;
  me.act = me.in.act = true;
  run(0.2);
  assert.ok(has('block') && !g.steals[0] && !q.load);
  assert.ok(me.stun > 0 && me.x < 58);
});
test('each steal in a row leaves less time, but the star mallet has more', () => {
  const s = coming({ swaps: 6 });
  s.run(1 / 60);
  s.me.in.act = true;
  s.run(0.2);
  assert.equal(s.g.steals[0], 0);
  assert.ok(mallets.star.window > 1.5);
});
test('a split shot shows three pucks and only one can score', () => {
  const { g, me, run, foe } = caught({ shot: 'split' });
  away(foe, 20);
  run(0.5);
  me.in.act = false;
  run(1 / 60);
  assert.equal(g.pucks.length, 3);
  assert.equal(g.pucks.filter((q) => q.decoy).length, 2);
  run(3);
  assert.equal(g.pucks.length, 1);
  assert.ok(g.score[0] <= 1);
});
test('bricks break once and come back for the side that conceded', () => {
  const { g, me, foe, put, run, has } = start({ table: tables.snail });
  away(me);
  away(foe);
  put({ x: 300, y: 100, vx: 450 });
  run(0.2);
  assert.ok(has('brick') && g.bricks.some((b) => !b.up));
  put({ x: 372, y: 100, vx: 450 });
  run(0.2);
  assert.ok(g.score[0] === 1 && g.bricks.every((b) => b.up));
});
test('doors carry the puck across', () => {
  const { me, foe, put, run, has, q } = start({ table: tables.door });
  away(me);
  away(foe, 100);
  put({ x: 100, y: 26, vx: 300 });
  run(0.25);
  assert.ok(has('warp') && q.y > 120 && q.x > 230);
});
test('a long rally heats the puck', () => {
  const { g } = start();
  assert.equal(g.heat, 0);
  g.rally = 20;
  assert.equal(g.heat, 1);
});
test('Zero changes the table as it falls behind', () => {
  const zero = rivals.at(-1);
  const { g, put, run, me, foe, has } = start({ phases: zero.phases });
  g.score[0] = 2;
  away(me);
  away(foe);
  put({ x: 360, y: g.mouth(1), vx: 500 });
  run(0.2);
  assert.ok(has('phase') && g.table.dark && g.phase === 1);
  g.score[0] = 4;
  put({ x: 360, y: 100, vx: 500 });
  run(0.2);
  assert.equal(g.pucks.length, 2);
});
test('every table is fair: turned half round it is the same', () => {
  for (const [id, t] of Object.entries(tables)) {
    const same = (list, w = 0) => (list || []).every((o) => list.some((p) => Math.abs(p.x + (p.w || 0) - (L - o.x)) < 0.01 && Math.abs(p.y + (p.h || 0) - (W - o.y)) < 0.01));
    assert.ok(same(t.bumpers) && same(t.zones) && same(t.bricks) && same(t.wells), id);
  }
});
