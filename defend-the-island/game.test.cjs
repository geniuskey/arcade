const test = require('node:test');
const assert = require('node:assert/strict');
const { Siege, islands, storm, towers, ships, works, parse, N } = require('./game.js');
const { seeded } = require('./bot.cjs');

const make = (index = 0, o = {}) => {
  const heard = [];
  const g = new Siege(index, { random: seeded(3), emit: (name, d) => heard.push([name, d]), ...o });
  return { g, heard, has: (n) => heard.some((h) => h[0] === n), run: (s) => { for (let i = 0; i < s * 60; i++) g.update(1 / 60); } };
};
const send = (g, kind, lane = 0) => {
  g.launch({ kind, lane, wave: 0 });
  return g.foes.at(-1);
};
const land = (g) => g.spots.find((s) => !s.sea);

test('every island is whole: a castle, plots, and a way in for every lane at both tides', () => {
  for (const [i, isle] of [...islands, storm].entries()) {
    const { g } = make(i < islands.length ? i : -1);
    assert.equal(g.grid.length, N, isle.name);
    assert.ok(g.grid.every((r) => r.length === N), isle.name);
    assert.equal(g.grid.join('').split('C').length - 1, 9);
    assert.ok(g.spots.length >= 8);
    for (const tide of ['high', 'low']) g.lanes.forEach((l, n) => {
      const r = g.route(n, tide);
      assert.ok(l.sea[tide][l.from[1] * N + l.from[0]] < Infinity && r.sea.every(([x, y]) => g.wet(x, y, tide)), `${isle.name} lane ${n} ${tide} sea`);
      assert.equal(g.at(...r.land.at(-1)), 'C', `${isle.name} lane ${n} ${tide} land`);
      assert.ok(r.land.every(([x, y]) => g.firm(x, y, tide)));
    });
    for (const w of isle.waves) for (const p of parse(w)) assert.ok(ships[p.kind] && p.lane < isle.lanes.length, isle.name + ' ' + w);
  }
});
test('every tower is met on the way, and medals can pay for most of the castle works', () => {
  assert.deepEqual(new Set(islands.flatMap((i) => i.towers)), new Set(Object.keys(towers)));
  const all = Object.values(works).reduce((s, w) => s + w.steps, 0);
  assert.ok(all <= islands.length * 3 && all > islands.length * 2);
});
test('nothing comes until the player calls the first wave', () => {
  const { g, run } = make();
  run(40);
  assert.equal(g.foes.length, 0);
  assert.equal(g.tide, 'high');
  g.call();
  run(5);
  assert.ok(g.foes.length);
});
test('building, two branches, selling', () => {
  const { g } = make();
  const s = land(g);
  g.gold = 60;
  assert.ok(!g.build(s, 'cannon'), 'too dear');
  assert.ok(g.build(s, 'ballista'));
  assert.equal(g.gold, 0);
  assert.ok(!g.build(s, 'ballista'), 'taken');
  g.gold = 1000;
  assert.ok(!g.upgrade(s, 2), 'not before the first step');
  assert.ok(g.upgrade(s, 1) && g.upgrade(s, 3) && !g.upgrade(s, 2));
  assert.equal(g.stats(s.tower).shots, 3);
  const before = g.gold;
  g.sell(s);
  assert.ok(g.gold > before && !s.tower && g.built === 0);
});
test('high ground sees further, and towers of later islands are not for sale yet', () => {
  const { g } = make();
  g.gold = 999;
  const [high, low] = [g.spots.find((s) => s.kind === 'T'), g.spots.find((s) => s.kind === 'o')];
  g.build(high, 'ballista'), g.build(low, 'ballista');
  assert.ok(g.stats(high.tower).range > g.stats(low.tower).range);
  assert.ok(!g.build(g.spots.find((s) => !s.tower && !s.sea), 'bell'));
});
test('ebb: ships on the flats strand, and take more harm', () => {
  const { g, has } = make();
  const f = send(g, 's');
  const flat = [];
  g.grid.forEach((r, y) => [...r].forEach((c, x) => c === ',' && flat.push([x, y])));
  Object.assign(f, { x: flat[0][0], y: flat[0][1], cx: flat[0][0], cy: flat[0][1], goal: null });
  g.ebb();
  assert.ok(f.stuck && has('strand') && g.count.strand === 1);
  const hp = f.hp;
  g.harm(f, 10);
  assert.equal(Math.round(hp - f.hp), 15);
  g.ebb();
  assert.ok(!f.stuck, 'the flood floats it again');
});
test('flood: raiders on the flats are swept away, those on the beach are not', () => {
  const { g } = make();
  g.ebb();
  const ship = send(g, 's');
  const [x, y] = g.lanes[0].shore.low;
  g.ashore('raider', x, y, ship);
  const [a, b] = g.lanes[0].shore.high;
  g.ashore('raider', a, b, ship);
  g.ebb();
  assert.equal(g.count.drown, 1);
  assert.equal(g.foes.filter((f) => !f.ship && f.hp > 0).length, 1);
});
test('fog ships cannot be aimed at without a light, but the hand-aimed gun still hits them', () => {
  const { g, run } = make(2);
  g.gold = 9999;
  for (const s of g.spots) if (!s.sea) g.build(s, 'ballista');
  const f = send(g, 'f');
  Object.assign(f, { x: 5, y: 6, held: 99 });
  run(3);
  assert.equal(f.hp, f.max);
  g.fire(f.x, f.y);
  run(1.2);
  assert.ok(f.hp < f.max && g.visible(f), 'the hit gives it away');
  const h = send(g, 'f'), spot = g.spots.find((s) => !s.sea);
  g.sell(spot), g.build(spot, 'light');
  Object.assign(h, { x: spot.x + 1, y: spot.y, held: 99 });
  run(0.2);
  assert.ok(g.visible(h) && h.slow > 0 && h.mark > 0);
});
test('militia hold the path', () => {
  const { g, run } = make(1);
  g.gold = 999;
  const spot = g.spots.find((s) => !s.sea);
  g.build(spot, 'tavern');
  run(3);
  const { post } = spot.tower;
  g.ashore('raider', post.x, post.y, send(g, 's'));
  const r = g.foes.at(-1);
  Object.assign(r, { x: post.x, y: post.y });
  run(1);
  assert.ok(r.foe || r.hp < r.max);
});
test('whirlpools hold ships, and those on a flat rest at low tide', () => {
  const { g, run } = make(4);
  g.gold = 999;
  const spot = g.spots.find((s) => s.kind === 'w');
  assert.ok(!g.build(spot, 'cannon') && g.build(spot, 'whirl'));
  const f = send(g, 's');
  Object.assign(f, { x: spot.x + 0.5, y: spot.y, cx: spot.x, cy: spot.y, goal: null });
  run(0.5);
  assert.ok(f.slow > 0.3 && f.hp < f.max);
  const flat = g.spots.find((s) => s.kind === 'W');
  if (flat) {
    g.build(flat, 'whirl'), g.ebb(), run(0.1);
    assert.ok(flat.tower.dry);
  }
});
test('fire ships daze towers, and a bell wakes them sooner', () => {
  const daze = (bell) => {
    const { g } = make(5);
    g.gold = 9999;
    const land = g.spots.filter((s) => !s.sea), a = land[0], b = land.slice(1).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
    g.build(a, 'cannon');
    if (bell) g.build(b, 'bell'), g.upgrade(b, 1);
    const f = send(g, 'b');
    Object.assign(f, { x: a.x, y: a.y });
    g.ignite(f);
    return a.tower.stun;
  };
  assert.equal(daze(false), 6);
  assert.ok(daze(true) < 3);
});
test('storm and moon: usable, then they need time', () => {
  const { g } = make(3);
  g.call();
  const f = send(g, 's');
  Object.assign(f, { x: 9, y: 9 });
  assert.ok(g.thunder(9, 9) && f.hp < f.max && !g.thunder(9, 9));
  assert.ok(g.pull() && g.tide === 'low' && !g.pull());
  assert.ok(!make(0).g.thunder(1, 1) && !make(1).g.pull(), 'earned on later islands');
});
test('calling early pays, and every wave brings supplies', () => {
  const { g } = make();
  g.call();
  const gold = g.gold;
  g.rest = 20;
  g.queue = [];
  g.call();
  assert.equal(g.gold - gold, 20 + g.wage() - 6);
  assert.equal(g.count.early, 1);
});
test('the ghost ship changes lanes with the tide', () => {
  const { g, has } = make(7);
  const f = send(g, 'G');
  g.ebb();
  assert.ok(f.lane === 1 && has('haunt') && !g.visible(f));
});
test('castle works count', () => {
  const plain = make().g, better = make(0, { perks: { wall: 3, chest: 4, craft: 4, crew: 3 } }).g;
  assert.ok(better.max > plain.max && better.gold === plain.gold + 100 && better.cost('cannon', 0) < plain.cost('cannon', 0));
  plain.fire(5, 5), better.fire(5, 5);
  assert.ok(better.reload < plain.reload);
  assert.ok(!plain.fire(5, 5), 'the gun must be loaded first');
});
test('the endless siege shows its next wave truly and brings the three flagships', () => {
  const { g } = make(-1);
  assert.deepEqual(g.plan(7), g.plan(7));
  const bosses = new Set();
  for (let w = 0; w < 18; w++) for (const p of g.plan(w)) p.n === 1 && 'IKG'.includes(p.kind) && bosses.add(p.kind), assert.ok(p.lane < 3);
  assert.equal(bosses.size, 3);
  assert.deepEqual(g.medals(), []);
});
