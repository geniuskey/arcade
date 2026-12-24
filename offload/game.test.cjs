const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Race, Road, road, tracks, newSeason, score, table, buy, SEG } = require('./game.js');

const dt = 1 / 60;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const alone = (list = []) => {
  const r = new Race({ solo: true, random: seeded(3), emit: (n, c) => list.push(n) });
  r.t = -0.001;
  return r;
};
const on = (r, build) => {
  r.road = build(new Road()).go(60).close();
  Object.assign(r.players[0], { s: 0, x: 0, v: 50, y: r.road.at(0).y });
  return r.players[0];
};
const run = (r, t, input = { gas: true }) => {
  for (let i = 0; i < t * 60; i++) r.update(dt, [typeof input === 'function' ? input(r.players[0]) : input]);
};

test('every road closes and has room for its jumps', () => {
  tracks.forEach((t, i) => {
    const r = road(i);
    assert.ok(r.length > 1600 && r.length < 2600, `${t.name} ${r.length}`);
    assert.ok(Math.abs(r.at(r.length - 0.01).y - r.at(0).y) < 0.2);
    for (const k of r.kicks) for (let n = 0; n < 18; n++) assert.ok(Math.abs(r.segs[(k + n) % r.segs.length].curve) < 1 / 60, `${t.name}: bend after a ramp`);
  });
});
test('a fast car flies off a crest, a slow one rolls over it', () => {
  for (const [v, flies] of [[56, true], [22, false]]) {
    const r = alone(),
      c = on(r, (o) => o.go(4).crest(9, 7).go(20));
    let most = 0;
    c.v = v;
    for (let i = 0; i < 60 * 5; i++) {
      c.v = Math.min(c.v, v);
      r.update(dt, [{ gas: true }]);
      if (c.air) most = Math.max(most, c.flown);
    }
    assert.equal(most > 0.4, flies, `v ${v}: ${most}`);
  }
});
test('matching the slope lands perfectly, ignoring it costs speed', () => {
  const go = (input) => {
    const list = [],
      r = alone(list);
    on(r, (o) => o.go(4).kick(4, 0, 9).go(30));
    run(r, 3.2, (c) => (c.air ? input(c, r) : { gas: true }));
    return [list, r.players[0]];
  };
  const [good, a] = go((c, r) => ({ gas: c.pitch > Math.atan(r.touchdown(c).slope) }));
  const [bad, b] = go(() => ({}));
  const [worst, w] = go(() => ({ brake: true }));
  assert.ok(good.includes('perfect'), good.join());
  assert.ok(bad.includes('rough'), bad.join());
  assert.ok(worst.includes('crash'), worst.join());
  assert.ok(a.s > b.s && b.s > w.s);
  assert.ok(a.nitro > b.nitro);
});
test('a slow jump falls into the gap', () => {
  const list = [],
    r = alone(list),
    c = on(r, (o) => o.go(4).kick(3.4, 5, 4));
  c.v = 20;
  run(r, 4, () => ({ gas: c.v < 20 }));
  assert.ok(list.includes('fall'));
  assert.ok(!r.road.seg(c.s).gap);
});
test('drifting holds a bend that throws a steering car out, and fills the nitro', () => {
  const go = (drift) => {
    const r = alone(),
      c = on(r, (o) => o.go(4).go(40, { r: 72 }));
    c.nitro = 0;
    run(r, 3.2, () => (c.s < 30 ? { gas: true } : { gas: true, steer: c.x > 5 ? 0 : 1, brake: drift && !c.drift }));
    return c;
  };
  const slid = go(true),
    plain = go(false);
  assert.ok(Math.abs(slid.x) < 7, 'on the road: ' + slid.x);
  assert.ok(plain.x < -7, 'off the road: ' + plain.x);
  assert.ok(slid.nitro > 0.2 && plain.nitro === 0);
});
test('mud slows, ice does not let the car turn, lava burns', () => {
  const zone = (kind) => {
    const list = [],
      r = alone(list),
      c = on(r, (o) => o.go(2).go(40, { zones: [[kind, -1, 1]] }));
    run(r, 0.5, { gas: true, steer: 1 });
    run(r, 0.4);
    return { c, list };
  };
  const dry = zone('dirt').c;
  assert.ok(zone('mud').c.v < dry.v - 4);
  assert.ok(zone('ice').c.x < dry.x - 0.5);
  assert.ok(zone('lava').list.includes('burn'));
});
test('the rough side of a fork is shorter', () => {
  const go = (x) => {
    const r = alone(),
      c = on(r, (o) => o.fork(40, 1, {}));
    c.x = x;
    run(r, 3);
    return c.s;
  };
  assert.ok(go(4) > go(-4) + 15);
});
test('a push from behind and from the side moves both cars', () => {
  const r = new Race({ random: seeded(5) });
  r.t = 1;
  const [a, b] = r.cars;
  Object.assign(a, { s: 100, x: 0, v: 50, y: 0 });
  Object.assign(b, { s: 102.8, x: 0.3, v: 30, y: 0 });
  r.bump();
  assert.ok(b.v > 30 && a.v < 50);
  Object.assign(a, { s: 100, x: 0, vx: 4 });
  Object.assign(b, { s: 100, x: 1.4, vx: 0 });
  r.bump();
  assert.ok(b.vx > 0 && a.vx < 4);
});
test('the season adds up and the garage takes money', () => {
  const s = newSeason(),
    ids = Object.keys(s.points);
  score(s, ['p1', ...ids.filter((i) => i !== 'p1')].map((id) => ({ id, perfects: 2 })));
  assert.equal(s.points.p1, 10);
  assert.equal(s.money, 730);
  assert.equal(table(s)[0][0], 'p1');
  assert.ok(buy(s, 'engine') && !buy(s, 'engine'));
  assert.equal(s.up.engine, 1);
});
