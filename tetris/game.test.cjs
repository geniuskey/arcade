const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Well, Duel, Solo, rivals, COLS, ROWS, FULL, IRON, GARBAGE, TELL } = require('./game.js');

const dt = 1 / 120;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const events = () => {
  const list = [];
  return [list, (name, data, who) => list.push([name, data, who])];
};
// Rows from the floor up; '#' is filled.
const pile = (w, ...rows) => rows.reverse().forEach((r, i) => (w.rows[ROWS - 1 - i] = [...r].map((c) => (c === '#' ? 1 : c === 'i' ? IRON : 0))));
const well = (o = {}) => new Well({ random: seeded(5), ...o });
const give = (w, k) => w.spawn(k);
const run = (g, s) => {
  for (let t = 0; t < s; t += dt) g.update(dt);
};
const duel = (index = 0, o = {}) => new Duel({ index, random: seeded(11), ...o });

test('every seven pieces hold all seven kinds', () => {
  const w = well();
  const seen = [w.cur.k];
  while (seen.length < 70) seen.push(w.next());
  for (let i = 0; i < 70; i += 7) assert.equal(new Set(seen.slice(i, i + 7)).size, 7);
});
test('at least five next pieces are always known', () => {
  const w = well();
  for (let i = 0; i < 30 && w.alive; i++) assert.ok(w.queue.length >= 5), w.next();
});
test('a held direction waits, then runs to the wall', () => {
  const w = well();
  give(w, 2);
  w.steer(-1);
  assert.equal(w.cur.x, 3);
  run(w, 0.1);
  assert.equal(w.cur.x, 3);
  run(w, 0.25);
  assert.equal(w.cur.x, 0);
});
test('turning beside a wall slips the piece away from it', () => {
  const w = well();
  give(w, 1);
  w.turn(1);
  while (w.shift(-1));
  assert.ok(w.turn(1));
  assert.ok(w.cells().every(([x]) => x >= 0));
});
test('a landing can be put off by moving, but not for ever', () => {
  const w = well();
  give(w, 2);
  w.soft = true;
  run(w, 1);
  w.soft = false;
  const n = w.pieces;
  let t = 0;
  for (; w.pieces === n && t < 20; t += 0.3) w.shift(t % 0.6 < 0.3 ? 1 : -1), run(w, 0.3);
  assert.ok(t > 3 && t < 7, `${t}`);
});
test('hold swaps once for each piece', () => {
  const w = well();
  const first = w.cur.k;
  assert.ok(w.keep());
  assert.equal(w.hold, first);
  assert.equal(w.keep(), false);
  w.drop();
  assert.ok(w.keep());
});
test('four lines, then four again, count as back to back', () => {
  const sent = [];
  const w = well({ onAttack: (n) => sent.push(n) });
  for (let i = 0; i < 2; i++) {
    pile(w, '#.........', '#########.', '#########.', '#########.', '#########.');
    give(w, 1);
    w.turn(1);
    while (w.shift(1));
    w.drop();
  }
  assert.deepEqual(sent, [4, 5]);
});
test('a T turned under an overhang is a spin and a plain drop is not', () => {
  const [list, emit] = events();
  const w = well({ emit });
  pile(w, '#...##....', '#...######', '##.#######');
  give(w, 3);
  Object.assign(w.cur, { r: 1, x: 1, y: ROWS - 3 });
  w.rows[ROWS - 3][3] = 1; // the overhang
  assert.ok(w.fits(w.cur));
  w.turn(1);
  assert.equal(w.spin(), 2);
  w.lock();
  const c = list.find(([n]) => n === 'clear')[1];
  assert.equal(c.n, 2);
  assert.equal(c.attack, 4);
});
test('rubble waits, can be cancelled, and rises through one gap', () => {
  const g = duel();
  g.me.pending.push({ n: 3, t: 0 });
  g.hit(g.me, g.foe, 2);
  assert.equal(g.me.threat, 1);
  assert.equal(g.foe.threat, 0);
  g.hit(g.me, g.foe, 4);
  assert.equal(g.foe.threat, 3);
  g.foe.pending[0].t = 0;
  g.foe.rise();
  const low = g.foe.rows.slice(-3);
  assert.ok(low.every((r) => r.filter((c) => c === GARBAGE).length === COLS - 1 && r.indexOf(0) === low[0].indexOf(0)));
});
test('an iron row cracks first and goes the second time', () => {
  const w = well();
  pile(w, 'iiiiiiiii#');
  assert.equal(w.clear(), 1);
  assert.ok(w.rows[ROWS - 1].every(Boolean));
  w.clear();
  assert.ok(!w.rows[ROWS - 1].some(Boolean));
});

// ---------- tricks and what breaks them ----------
test('two lines during the warning stop the trick and stun the rival', () => {
  const [list, emit] = events();
  const g = duel(1, { emit });
  g.clock = 0;
  g.update(dt);
  assert.equal(g.tell.trick, 'fog');
  pile(g.me, '########..', '########..');
  give(g.me, 2);
  while (g.me.shift(1));
  g.me.drop();
  assert.equal(g.tell, null);
  assert.equal(g.broken, 1);
  assert.ok(g.foe.fx.frozen > 0);
  assert.ok(list.some(([n]) => n === 'broken'));
});
test('left alone every trick lands, and each has its answer', () => {
  const line = (w) => {
    pile(w, '########..');
    give(w, 2);
    while (w.shift(1));
    // a mirrored steer does not matter here: shift is direct
    w.drop();
  };
  const cast = (trick) => {
    const g = duel(7);
    g.hand.pace = 0.01;
    g.cast(trick);
    return g;
  };
  let g = cast('fog');
  line(g.me);
  assert.equal(g.me.fx.fog, 0);
  g = cast('mirror');
  g.me.steer(1);
  assert.equal(g.me.dir, -1);
  line(g.me);
  assert.equal(g.me.dir, 1);
  g = cast('steal');
  assert.equal(g.me.keep(), false);
  for (let i = 0; i < 3; i++) line(g.me);
  assert.equal(g.me.fx.stolen, null);
  assert.ok(g.me.hold);
  g = cast('ice');
  g.me.fx.ice.x = 0;
  for (let i = 0; i < 3; i++) {
    give(g.me, 2);
    while (g.me.shift(-1));
    assert.equal(g.me.cells()[0][0], 1);
    g.me.drop();
  }
  assert.equal(g.me.fx.ice, null);
  g = cast('tilt');
  give(g.me, 2);
  const x = g.me.cur.x;
  g.me.fx.tilt.dir = 1;
  run(g.me, 0.7);
  assert.equal(g.me.cur.x, x + 1);
  g = cast('iron');
  assert.equal(g.me.threat, 2);
  g = cast('rain');
  assert.ok(g.me.rows.flat().filter(Boolean).length === 3);
});
test('a warning lasts and then strikes', () => {
  const g = duel(1);
  g.clock = 0;
  run(g, TELL - 0.2);
  assert.ok(g.tell);
  run(g, 0.4);
  assert.ok(g.me.fx.fog > 0);
});

// ---------- novas ----------
test('each nova does its work once the gauge is full', () => {
  const use = (skill, before = () => {}) => {
    const g = duel(0, { skill });
    before(g);
    assert.equal(g.nova(), false);
    g.me.charge = FULL;
    assert.ok(g.nova());
    assert.equal(g.me.charge < FULL, true);
    return g;
  };
  let g = use('clean', (g) => pile(g.me, '##........', '##.#......', '#.########', '#.########'));
  assert.equal(g.me.rows.flat().filter(Boolean).length, 2);
  g = use('fill', (g) => pile(g.me, '#########.', '#########.'));
  assert.ok(g.me.lines >= 2);
  g = use('hammer', (g) => pile(g.me, ...Array(6).fill('####.#####')));
  give(g.me, 1);
  g.me.hammer = true;
  g.me.drop();
  assert.equal(g.me.rows[ROWS - 1][3], 0);
  g = use('freeze');
  assert.ok(g.foe.fx.frozen > 5);
  g = use('return', (g) => g.me.pending.push({ n: 4, t: 1 }));
  assert.equal(g.me.threat, 0);
  assert.equal(g.foe.threat, 7);
  g = use('calm');
  const y = g.me.cur.y;
  run(g.me, 3);
  assert.equal(g.me.cur.y, y);
  g = use('twin');
  assert.ok(g.me.fx.twin > 0);
  g = use('fog');
  assert.ok(g.foe.fx.fog > 0);
});
test('the black star rises a second time, and friends fill the gauge', () => {
  const g = duel(7, { helped: true });
  g.foe.die();
  g.update(dt);
  assert.equal(g.status, 'play');
  assert.equal(g.me.charge, FULL);
  g.foe.die();
  g.update(dt);
  assert.equal(g.status, 'won');
});

// ---------- alone ----------
test('forty lines end the sprint and ten raise the marathon', () => {
  const s = new Solo('sprint', () => {}, seeded(3));
  s.me.lines = 40;
  s.update(dt);
  assert.equal(s.status, 'won');
  const m = new Solo('marathon', () => {}, seeded(3));
  m.me.lines = 9;
  pile(m.me, '########..');
  give(m.me, 2);
  while (m.me.shift(1));
  m.me.drop();
  assert.equal(m.me.level, 2);
});
test('every rival teaches a different nova', () => {
  assert.equal(new Set(rivals.slice(0, 7).map((r) => r.skill)).size, 7);
});
