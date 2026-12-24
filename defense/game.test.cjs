const test = require('node:test'),
  assert = require('node:assert/strict');
const { Watch, seeded } = require('./bot.cjs');
const { nights, upgrades } = require('./nights.js');
const { ORBIT, PANELS, CITIES, SHIELD, react, reactions } = require('./game.js');

// A quiet sky with nothing on its way
function sky(mode = 'normal', index = 0) {
  const seen = [];
  const g = new Watch(mode, (name, data) => seen.push([name, data]), seeded(7));
  if (index) g.load(index);
  g.wave = 0;
  g.clock = 0;
  g.queue = [{ kind: 'rock1', at: 1e9 }];
  g.moon = null;
  g.gates = [];
  g.pebble = g.cometT = 1e9;
  const run = (s) => { for (let i = 0; i < Math.round(s * 120); i++) g.update(1 / 120); };
  return { g, run, seen, has: (n) => seen.some(([k]) => k === n), data: (n) => seen.find(([k]) => k === n)?.[1] };
}
const still = { pace: 0.001 };

test('the satellite hurries to the side of the pointer', () => {
  const { g, run } = sky();
  g.aimAt(200, 0);
  run(0.6);
  assert.ok(Math.hypot(g.sat.x - ORBIT, g.sat.y) < 4);
});
test('holding catches what is near, letting go throws it at the pointer', () => {
  const { g, run, has } = sky();
  const b = g.rock('rock', 2, 0, -130, 0, 0, still);
  g.aimAt(0, -130);
  g.grab();
  run(0.8);
  assert.ok(b.held && has('grab'));
  g.aimAt(100, -200);
  g.release();
  assert.ok(b.mine && b.vx > 0 && b.vy < 0);
});
test('nothing is caught out of reach', () => {
  const { g, run } = sky();
  g.rock('rock', 1, 0, -220, 0, 0, still);
  g.grab();
  run(0.5);
  assert.equal(g.held.length, 0);
});
test('a longer swing throws harder', () => {
  const speed = (wait) => {
    const { g, run } = sky();
    const b = g.rock('rock', 2, 0, -120, 0, 0, still);
    g.grab();
    run(wait);
    g.release();
    return Math.hypot(b.vx, b.vy);
  };
  assert.ok(speed(1.2) > speed(0.1) * 1.2);
});
test('a throw never goes through the planet', () => {
  const { g } = sky();
  g.aimAt(0, 300);
  assert.ok(Math.abs(g.direction() - g.sat.a) < 1.5);
});
test('a thrown stone wins others over, and the chain pays more and more', () => {
  const { g, run, has } = sky();
  g.rock('rock', 2, 0, -150, 0, -300, { mine: true });
  g.rock('rock', 2, 0, -185, 0, 0, still);
  g.rock('rock', 1, 14, -235, 0, 0, still);
  run(0.6);
  assert.ok(has('knock') && g.bestChain >= 2 && g.score > 20);
});
test('a small stone cannot win over a big one', () => {
  const { g, run } = sky();
  g.rock('rock', 1, 0, -150, 0, -300, { mine: true });
  const big = g.rock('rock', 3, 0, -190, 0, 0, still);
  run(0.3);
  assert.ok(!big.mine && big.hp < 3);
});
test('a throw fades and never hurts home', () => {
  const { g, run, has } = sky();
  g.rock('rock', 1, 0, -100, 0, 60, { mine: true });
  run(3);
  assert.ok(has('fade') && g.panels.every((n) => n === 1));
});
test('every pair of elements has its own reaction', () => {
  assert.equal(Object.keys(reactions).length, 6);
  for (const pair of Object.keys(reactions)) {
    const [a, b] = pair.split(' '),
      { g, run, data } = sky();
    assert.equal(react(a, b), react(b, a));
    g.rock(a, 1, 0, -150, 0, -200, { mine: true });
    g.rock(b, 1, 0, -170, 0, 0, still);
    run(0.2);
    assert.equal(data('reaction')?.kind, reactions[pair]);
    assert.ok(g.seen[reactions[pair]]);
  }
});
test('the shield breaks before a city does', () => {
  const { g, run, has } = sky();
  const a = g.cityAngle(1), fall = () => g.rock('rock', 1, Math.cos(a) * 110, Math.sin(a) * 110, -Math.cos(a) * 80, -Math.sin(a) * 80, { pace: 80 });
  fall();
  run(1);
  assert.ok(has('panel') && !has('city') && g.living === CITIES);
  fall();
  run(1.5);
  assert.ok(has('city') && !g.cities[1] && g.living === CITIES - 1);
});
test('a leech gnaws the panel it sits on until it is knocked off', () => {
  const { g, run, has } = sky();
  const b = g.rock('leech', 1, 0, -(SHIELD + 12), 0, 30, { pace: 30 });
  run(1);
  assert.ok(has('latch') && b.latched !== undefined);
  run(3);
  assert.ok(has('panel'));
});
test('the wave throws back whatever is close, once it is full', () => {
  const { g } = sky();
  const b = g.rock('rock', 1, 0, -120, 0, 40);
  assert.equal(g.pulse(), false);
  g.energy = 100;
  assert.equal(g.pulse(), true);
  assert.ok(b.vy < -60 && g.energy === 0);
});
test('a guard is only hurt where its plate is not', () => {
  for (const [plate, hurt] of [[Math.PI / 2, false], [-Math.PI / 2, true]]) {
    const { g, run, has } = sky();
    const s = g.ship('guard', -Math.PI / 2, { R: 168, plate, cold: 5 });
    (s.x = 0), (s.y = -168);
    g.rock('rock', 1, 0, -130, 0, -250, { mine: true });
    run(0.25);
    assert.equal(has('hit'), hurt);
  }
});
test('fire hurts the ice fort twice as much, ice hardly at all', () => {
  const loss = (el) => {
    const { g, run } = sky();
    const s = g.ship('fort', -Math.PI / 2, { R: 146, want: 146, cold: 9 });
    (s.x = 0), (s.y = -160);
    g.rock(el, 2, 0, -115, 0, -200, { mine: true });
    run(0.2);
    return s.max - s.hp;
  };
  assert.ok(loss('magma') > loss('rock') && loss('ice') === 1);
});
test('what goes in at one gate comes out at the other', () => {
  const { g, run, has } = sky('normal', 6);
  g.gates = [{ a: 0, x: 0, y: 0 }, { a: Math.PI, x: 0, y: 0 }];
  const b = g.rock('metal', 1, 200, 0, -200, 0, { pace: 200 });
  run(0.4);
  assert.ok(has('warp') && b.x < 0 && b.vx > 0);
});
test('raiders are never left without something to throw at them', () => {
  const { g, run } = sky();
  g.queue = [];
  g.ship('scout', 0);
  run(4);
  assert.ok(g.rocks.length > 0);
});
test('ore rebuilds cities and the shield, and buys one more gift at a rising price', () => {
  const { g } = sky();
  g.cities[2] = false;
  g.panels[0] = 0;
  assert.equal(g.rebuild('city'), false);
  g.ore = 500;
  assert.ok(g.rebuild('city') && g.living === CITIES && !g.rebuild('city'));
  assert.ok(g.rebuild('shield') && g.panels.every((n) => n === 1) && !g.rebuild('shield'));
  const price = g.prices.more;
  assert.ok(g.rebuild('more') && g.prices.more > price);
});
test('gifts stop at their limit', () => {
  const { g } = sky();
  for (let i = 0; i < 60; i++) {
    const [id] = g.offer();
    if (!id) break;
    g.take(id);
  }
  assert.equal(g.offer().length, 0);
  for (const id in upgrades) assert.equal(g.up(id), upgrades[id].max);
});
test('a saved night comes back as it was; a lost one with a whole shield and three cities', () => {
  const { g } = sky('normal', 4);
  Object.assign(g, { ore: 33, score: 900, cities: [false, true, false, false, false, false] });
  g.take('panel');
  g.panels[3] = 0;
  const s = JSON.parse(JSON.stringify(g.snapshot())), h = sky().g;
  h.restore(s);
  assert.deepEqual([h.index, h.ore, h.score, h.living, h.panels[3], h.up('panel')], [4, 33, 900, 1, 0, 1]);
  h.again(s);
  assert.ok(h.living === 3 && h.panels.length === PANELS && h.panels.every((n) => n === 2));
});
test('twelve nights, a boss at the end of every chapter', () => {
  assert.equal(nights.length, 12);
  assert.deepEqual(nights.map((n) => !!n.boss), Array.from({ length: 12 }, (_, i) => i % 3 === 2));
});
