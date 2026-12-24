'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { seeded } = require('./bot.cjs');
const { Game, skies, night, START, MAX, KEEP, BEADS, GAP, TAU, onto, inside, area } = require('./game.js');

// An empty first room without foes or apples, and a log of what happened.
function room({ index = 0, mode = 'normal', kinds } = {}) {
  const log = [];
  const g = new Game(mode, (name, data) => log.push([name, data]), seeded(7));
  if (kinds) g.kinds = kinds;
  g.load(index);
  Object.assign(g, { foes: [], apples: [], beads: [], safe: 0, stock: -1e9, beadIn: -1e9, arrive: -1e9 });
  const run = (s, each) => {
    for (let k = 0; k < s * 120 && g.status === 'play'; k++) each?.(), g.update(1 / 120);
  };
  return { g, log, run, has: (name) => log.some((l) => l[0] === name), last: (name) => log.findLast((l) => l[0] === name)?.[1] };
}
const plain = (n) => Array(n).fill('');
// Goes round a point until the loop closes.
function ring(r, x, y) {
  Object.assign(r.g.head, { x: x + 21, y, a: Math.PI / 2 });
  r.g.trail.points = r.g.trail.points.slice(-1).map((p) => ({ ...p, x: x + 21, y: y - 1 }));
  const n = r.log.filter((l) => l[0] === 'loop').length;
  const looped = () => r.log.filter((l) => l[0] === 'loop').length > n;
  for (let k = 0; k < 700 && !looped(); k++) {
    const h = r.g.head,
      th = Math.atan2(h.y - y, h.x - x),
      d = Math.hypot(h.x - x, h.y - y);
    r.g.input.aim = th + Math.PI / 2 + (d - 21) * 0.06;
    r.g.update(1 / 120);
  }
}

test('the body follows the head at even steps', () => {
  const { g, run } = room();
  g.input.turn = 0.3;
  run(2);
  assert.equal(g.body.length, g.len);
  for (let k = 1; k < g.body.length; k++) assert.ok(Math.abs(Math.hypot(g.body[k].x - g.body[k - 1].x, g.body[k].y - g.body[k - 1].y) - GAP) < 1);
});
test('a loop catches the star inside, and only that', () => {
  const r = room({ kinds: plain(24) });
  const s = r.g.stars[1];
  ring(r, s.x, s.y);
  assert.ok(s.lit && r.has('star'));
  assert.equal(r.g.stars.filter((q) => q.lit).length, 1);
});
test('a loop catches foes and sorts their beads by kind', () => {
  const r = room({ kinds: plain(24) });
  for (const [bead, dx] of [['bell', -4], ['spark', 3], ['bell', 5], ['spark', 0], ['spark', -2]]) Object.assign(r.g.foe('spitter', { x: 300 + dx, y: 280 }), { bead, born: 1 });
  ring(r, 300, 280);
  assert.equal(r.last('loop').n >= 0 && r.g.best, 5);
  assert.deepEqual(r.g.kinds.slice(0, 5), ['bell', 'bell', 'spark', 'spark', 'spark']);
  assert.equal(r.g.power.spark, 1);
  assert.ok(r.has('awake'));
});
test('three alike must stand side by side', () => {
  const { g } = room();
  for (const k of ['wing', 'wing', 'bell', 'wing']) g.bead(k);
  assert.equal(g.power.wing, 0);
  g.bead('wing');
  g.bead('wing');
  assert.equal(g.power.wing, 1);
  for (let k = 0; k < 20; k++) g.bead('bell');
  assert.equal(g.kinds.filter(Boolean).length, BEADS);
  assert.equal(g.power.bell, 4);
});
test('a beetle needs a loop for its shell and one for itself', () => {
  const r = room({ kinds: plain(24) });
  const f = Object.assign(r.g.foe('beetle', { x: 300, y: 280 }), { born: 1, daze: 99 });
  ring(r, 300, 280);
  assert.ok(!f.shell && !f.dead);
  f.daze = 99;
  ring(r, 300, 280);
  assert.ok(f.dead);
});
test('a mite clings, and gnaws through in time', () => {
  const r = room({ kinds: plain(30) });
  const b = r.g.body[12];
  Object.assign(r.g.foe('mite', { x: b.x + 6, y: b.y }), { born: 1, bead: '' });
  r.run(0.2);
  assert.ok(r.has('cling') && r.g.len === 30);
  r.run(2.8);
  assert.ok(r.has('cut') && r.g.len < 30);
  assert.ok(r.g.beads.length > 0, 'the lost tail lies on the ground');
});
test('a dash shakes a mite off and burns two parts', () => {
  const r = room({ kinds: plain(30) });
  const b = r.g.body[12];
  Object.assign(r.g.foe('mite', { x: b.x + 6, y: b.y }), { born: 1 });
  r.run(0.2);
  r.g.input.dash = true;
  r.run(0.1);
  assert.ok(r.has('shake') && r.g.foes[0].on === undefined);
  assert.equal(r.g.len, 28);
  r.g.kinds.length = KEEP;
  r.run(0.5);
  r.g.input.dash = true;
  r.run(0.1);
  assert.ok(r.has('dry'));
});
test('thorns answer the first bite, the shield the first blow', () => {
  const r = room({ kinds: ['thorn', 'thorn', 'thorn', 'shield', 'shield', 'shield', ...plain(20)] });
  assert.equal(r.g.cut(10, 'roller'), 'prick');
  assert.equal(r.g.hurt('moth'), false);
  assert.ok(r.has('block') && r.g.len === 26);
  r.g.safe = r.g.whole = 0;
  assert.equal(r.g.hurt('moth'), true);
  assert.equal(r.g.len, 23);
});
test('too short to take a blow means the end', () => {
  const { g, has } = room();
  g.kinds.length = 7;
  g.hurt('moth');
  assert.ok(has('over') && g.status === 'over');
});
test('an adder that runs into the body is stunned; its side hurts the head', () => {
  const r = room({ kinds: plain(30) });
  const b = r.g.body[10];
  const f = Object.assign(r.g.foe('adder', { x: b.x + 4, y: b.y }), { born: 1 });
  r.run(0.05);
  assert.ok(f.daze > 1 && r.has('bonk') && r.g.len === 30);
});
test('the head slides along walls and never leaves the room', () => {
  for (let index = 0; index < skies.length * 3; index++) {
    const { g, run } = room({ index, kinds: plain(40) });
    let aim = 0;
    g.hurt = () => false;
    run(6, () => {
      if (g.random() < 0.02) aim = g.random() * TAU;
      g.input.aim = aim;
      assert.ok(g.clear(g.head.x, g.head.y, 5), `room ${index}`);
    });
  }
});
test('a loop does not reach through a wormhole', () => {
  const r = room({ index: 3, kinds: plain(30) });
  const p = r.g.portals[0];
  Object.assign(r.g.head, { x: p.x - 16, y: p.y, a: 0 });
  r.run(0.3);
  assert.ok(r.has('warp') && r.g.head.x > 340);
  assert.ok(r.g.body.some((b) => b.x < 340) && r.g.meet(60) === -1);
});
test('a black hole pulls, and a loop closes it', () => {
  const r = room({ index: 15, kinds: plain(30) });
  const o = r.g.holes[2];
  r.g.close = Game.prototype.close;
  const poly = [[-30, -30], [30, -30], [30, 30], [-30, 30]].map(([x, y]) => ({ x: o.x + x, y: o.y + y }));
  r.g.ring = () => poly;
  r.g.close(12);
  assert.ok(o.shut && !r.g.holes[0].shut);
});
test('all seals open the gates', () => {
  const r = room({ index: 6, kinds: plain(30) });
  const all = r.g.reach.reduce((a, b) => a + b, 0);
  r.g.ring = () => [[0, 0], [700, 0], [700, 480], [0, 480]].map(([x, y]) => ({ x, y }));
  r.g.close(12);
  assert.ok(r.has('gates') && r.g.gates.length === 0 && r.g.reach.reduce((a, b) => a + b, 0) >= all);
  assert.ok(r.g.exit.open);
});
test('every room is well made', () => {
  for (const [i, sky] of skies.entries())
    for (const [j, m] of sky.rooms.entries()) {
      const { g } = room({ index: i * 3 + j });
      const rock = (x, y, r) => m.walls?.some((w) => ((q) => Math.hypot(q.x - x, q.y - y) < w[4] + r)(onto(w, x, y)));
      const spots = [...(m.stars || []), ...(m.faint || []), ...(m.seals || [])];
      for (const [x, y] of spots) assert.ok(!rock(x, y, 30) && Math.min(x, y, m.size[0] - x, m.size[1] - y) >= 30, `${i}-${j}: room to go round ${x},${y}`);
      for (const [a, b] of m.links || []) assert.ok(m.stars[a] && m.stars[b]);
      // with the gates open everything can be reached
      g.gates = [];
      g.flood();
      for (const [x, y] of [...spots, ...(m.exit ? [m.exit] : [])]) assert.ok(g.reach[g.cell({ x, y })], `${i}-${j}: ${x},${y} out of reach`);
      // and the seals before that
      const shut = room({ index: i * 3 + j }).g;
      for (const s of shut.seals) assert.ok(shut.reach[shut.cell(s)], `${i}-${j}: seal behind its own gate`);
    }
  assert.equal(skies.filter((s) => s.rooms.filter((m) => m.faint?.length === 3).length === 1).length, 6);
});
test('the endless night changes its rules', () => {
  const r = room({ mode: 'endless' });
  r.g.hurt = () => false;
  r.g.t = 40 * 5 + 1;
  r.run(0.1);
  assert.ok(r.g.dark && r.last('turn').name === night.turns[5].name);
});
test('winding and area', () => {
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, y]) => ({ x, y }));
  assert.equal(area(sq), 100);
  assert.ok(inside(sq, { x: 5, y: 5 }) && inside(sq.toReversed(), { x: 5, y: 5 }) && !inside(sq, { x: 15, y: 5 }));
  assert.ok(START < MAX);
});
