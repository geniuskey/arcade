'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Hole, scales, traits, START, FULL, EDGE, weight } = require('./game.js');
const { seeded } = require('./bot.cjs');

// An empty scale and a log of what happened
function space(mode = 'normal', index = 0) {
  const log = [], g = new Hole(mode, (n, d) => log.push([n, d]), seeded(5));
  g.load(index);
  g.things = [];
  g.foes = [];
  g.holes = [];
  g.more = 1e9;
  g.hunt = 1e9;
  g.safe = 0;
  g.lit = 0;
  Object.assign(g.me, { x: 0, y: 0 });
  const run = (s) => { for (let i = 0; i < s * 60; i++) g.update(1 / 60); };
  return { g, log, run, has: (n) => log.some((l) => l[0] === n) };
}

test('small things spiral in and are swallowed; far ones are left alone', () => {
  const { g, run, has } = space();
  const near = g.add('rock', 'ice', 40, 0, 4), far = g.add('rock', 'ice', 300, 0, 4);
  run(0.4);
  assert.ok(near.x < 40 && near.y !== 0, 'it bends to the side');
  run(3);
  assert.ok(near.gone && has('eat') && !far.gone);
  assert.ok(g.me.goal > START && g.diet.ice > 0);
});
test('a bigger rock does not fit, but its pieces do', () => {
  const { g, run, has } = space();
  g.disk = 100;
  const rock = g.add('rock', 'iron', 45, 0, 18);
  run(1);
  assert.ok(!rock.gone);
  Object.assign(g.input, { x: 1, y: 0, jet: true });
  run(1.6);
  assert.ok(rock.gone && has('cut') && g.disk < 100);
  g.input = { x: 0, y: 0, jet: false };
  assert.ok(g.things.every((o) => o.r < g.me.R));
});
test('the jet cuts behind as well, and farther', () => {
  const { g } = space();
  g.aim = 0;
  const at = (x) => g.inBeam({ x, y: 0, r: 1 });
  assert.ok(at(50) && !at(65) && at(-65) && !g.inBeam({ x: 40, y: 20, r: 1 }));
});
test('without a disk the jet burns the hole itself, down to a limit', () => {
  const { g, run } = space();
  g.disk = 0;
  g.me.goal = g.me.R = 20;
  Object.assign(g.input, { x: 1, jet: true });
  run(3);
  assert.ok(g.me.goal < 18);
  run(60);
  assert.ok(g.me.goal >= START * 0.99);
});
test('a hot star hurts until you have outgrown it', () => {
  const small = space();
  small.g.add('star', 'fire', 24, 0, 13);
  small.run(1);
  assert.ok(small.has('hurt'));
  const big = space();
  big.g.me.R = big.g.me.goal = 20;
  big.g.add('star', 'fire', 40, 0, 13);
  big.run(2);
  assert.ok(!big.has('hurt') && big.has('eat'));
});
test('green matter heals', () => {
  const { g, run, has } = space();
  g.hp = 2;
  for (let i = 0; i < 24; i++) g.add('dust', 'light', 25 + i, 0, 3);
  run(4);
  assert.ok(has('mend') && g.hp > 2);
});
test('a hurt costs a step and some mass that can be won back; a lamp takes it instead', () => {
  const { g, has } = space();
  g.me.goal = 20;
  g.hurt('bolt');
  assert.equal(g.hp, g.max - 1);
  assert.ok(g.me.goal < 20 && g.things.length === 6);
  g.hurt('bolt');
  assert.equal(g.hp, g.max - 1, 'safe for a moment');
  (g.safe = 0), (g.lit = 1);
  g.hurt('bolt');
  assert.ok(g.hp === g.max - 1 && has('lamp') && g.lit === 0);
});
test('a home holds its place unless you come too close', () => {
  const { g, run, has } = space();
  g.homes = 1;
  const o = Object.assign(g.add('home', 'light', 60, 0, 9), { home: [60, 0], name: 'x' });
  g.me.R = g.me.goal = 14;
  run(5);
  assert.ok(!o.gone && Math.hypot(o.x - 60, o.y) < 25);
  g.hp = 1;
  g.me.x = 50;
  run(1);
  assert.ok(o.gone && has('silence') && g.eaten === 1 && g.homes === 0 && g.hp === g.max);
});
test('nets slow, the jet burns them off; mines fall towards you', () => {
  const { g, run } = space();
  g.fire('net', 14, 0, Math.PI);
  run(0.2);
  assert.ok(g.netted > 1);
  const was = g.netted;
  g.disk = 100;
  g.input.jet = true;
  run(0.3);
  assert.ok(was - g.netted > 0.7);
  g.input.jet = false;
  const { g: h, run: go, has } = space(), mine = h.fire('mine', 45, 0, 0, 0.001);
  go(0.6);
  assert.ok(mine.x < 45);
  go(6);
  assert.ok(has('hurt'));
});
test('a full circle round another hole takes a layer', () => {
  const { g, has, run } = space('normal', 1);
  g.me.R = g.me.goal = 40;
  const h = g.rival('gulp', 0, 0, 50);
  g.holes = [h];
  g.mind = () => {};
  for (let i = 0; i <= 130; i++) {
    const a = (i / 125) * Math.PI * 2;
    Object.assign(g.me, { x: Math.cos(a) * 160, y: Math.sin(a) * 160, vx: 0, vy: 0 });
    g.safe = 1;
    g.rivals(1 / 60);
  }
  assert.ok(has('lap') && h.laps === 2 && h.R < 50);
  h.laps = 0;
  h.R = 20;
  Object.assign(g.me, { x: 10, y: 0 });
  run(0.1);
  assert.ok(has('merge'));
});
test('the shell of the old star passes over whoever hides or cuts through', () => {
  const wave = (prep) => {
    const { g, run, has } = space('normal', 4);
    g.me.x = 200;
    prep(g);
    g.waves.push({ x: 0, y: 0, r: 60, v: 380 });
    run(1);
    return has('hurt');
  };
  assert.ok(wave(() => {}));
  assert.ok(!wave((g) => g.add('rock', 'iron', 150, 0, 26)));
  assert.ok(!wave((g) => ((g.disk = 100), (g.input = { x: 0.01, y: 0, jet: true }))));
});
test('gifts grow from what was eaten most', () => {
  const { g } = space();
  Object.assign(g.diet, { ice: 50, fire: 40, iron: 3, light: 1 });
  assert.deepEqual(g.offer(), ['ice', 'steam', 'fire']);
  g.take('steam');
  assert.ok(!g.offer().includes('steam'));
  for (const id in traits) while (g.has(id) < traits[id].max) g.take(id);
  assert.deepEqual(g.offer(), []);
});
test('sparing every home of a scale brings a lamp', () => {
  const { g } = space();
  g.homes = 2;
  g.finish();
  assert.ok(g.spared === 2 && g.lamps === 1 && g.status === 'clear');
  g.next();
  assert.ok(g.index === 1 && g.lit === 1 && g.me.R === START);
});
test('a saved scale comes back; one lost to its boss starts at the boss', () => {
  const { g } = space();
  g.take('ice');
  const s = JSON.parse(JSON.stringify({ ...g.snapshot(), index: 2 })), h = new Hole('normal', () => {}, seeded(2));
  h.restore(s);
  assert.ok(h.index === 2 && h.has('ice') === 1 && h.me.R === START && h.homes === 2);
  h.restore(s, { eaten: 1, homes: ['푸른 물방울'] });
  h.update(1 / 60);
  assert.ok(h.boss && h.homes === 1 && h.eaten === 1);
});
test('every scale has enough to eat and room at its start', () => {
  scales.forEach((s, i) => {
    const g = new Hole('normal', () => {}, seeded(i + 3));
    g.load(i);
    assert.ok(g.things.reduce((n, o) => n + (o.kind === 'sun' ? 0 : o.r * o.r * 0.1), 0) > FULL * FULL * 0.9, s.name);
    assert.ok(g.things.every((o) => o.r < START || Math.hypot(o.x - g.me.x, o.y - g.me.y) > o.r + START), s.name);
    assert.ok(g.things.every((o) => Math.hypot(o.x, o.y) < EDGE + 40), s.name);
  });
});
test('weights read well', () => {
  assert.equal(weight(300), '300');
  assert.equal(weight(123456), '12.3만');
  assert.equal(weight(3.2e10), '320억');
});
