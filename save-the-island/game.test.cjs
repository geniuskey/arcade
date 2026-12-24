'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { seeded } = require('./bot.cjs');
const { Battle, Voyage, stops, foes, refits, rooms, FLOOR, HELM, ROPE, GUNS, SINK, BOATS, solve, fall } = require('./game.js');

// A calm sea, an enemy that does nothing, and a log of what happened.
function calm(extra = {}) {
  const log = [];
  const g = new Battle({ stop: { foe: ['scout'], wave: 0, wind: 0, ...extra.stop }, mates: [], ...extra, ...(extra.stop ? { stop: { foe: ['scout'], wave: 0, wind: 0, ...extra.stop } } : {}) }, (name, data) => log.push([name, data]), seeded(9));
  for (const f of g.foes) (f.brain = () => {}), (f.quiet = true);
  const run = (s, each) => {
    for (let k = 0; k < s * 60; k++) each?.(), g.update(1 / 60);
  };
  const put = (level, x) => Object.assign(g.me, { level, x, y: FLOOR[level], climb: null });
  return { g, log, run, put, has: (n) => log.some((l) => l[0] === n) };
}

test('water weighs the ship down and leans it towards the wet end', () => {
  const { g, run } = calm();
  run(1);
  const y = g.ship.y;
  g.water[5] = 1;
  run(2);
  assert.ok(g.ship.y > y + 5 && g.ship.a > 0.03);
});
test('a hole under water leaks, one above it does not until the ship sinks lower', () => {
  const { g, run } = calm();
  g.breach(0);
  run(3);
  assert.equal(g.load, 0);
  g.breach(5);
  run(8);
  assert.ok(g.water[5] > 0.3);
  for (const i of [3, 4, 5]) g.water[i] = 1;
  run(4);
  assert.ok(g.holes[0].wet, 'the upper hole went under');
});
test('a full ship sinks', () => {
  const { g, run, has } = calm();
  g.water = [0.7, 0.7, 0.7, 1, 1, 1];
  run(1);
  assert.ok(SINK < 5 && g.status === 'over' && has('over'));
});
test('the captain plugs a hole, pumps and puts out a fire by holding the button', () => {
  const { g, run, put } = calm();
  g.breach(3);
  put(2, g.holes[0].x);
  g.input.act = true;
  run(1.6);
  assert.equal(g.holes.length, 0);
  g.water[4] = 0.6;
  put(2, 0);
  run(2);
  assert.ok(g.load < 0.5);
  g.fire[1] = 0.4;
  put(1, 0);
  run(0.8);
  assert.equal(g.fire[1], 0);
});
test('ladders join the decks, and walking stops at the ends', () => {
  const { g, run, put } = calm();
  put(0, 20);
  g.input.y = 1;
  run(1.2);
  assert.equal(g.me.level, 2, 'holding down goes on to the hold');
  g.input.y = 0;
  g.input.x = 1;
  run(3);
  assert.ok(g.me.x <= 72);
});
test('a gun loads while somebody stands by it, and one press fires one ball', () => {
  const { g, run, put } = calm();
  put(0, GUNS[1].x);
  run(2.7);
  assert.equal(g.guns[1].load, 1);
  g.input.press = true;
  run(0.05);
  assert.equal(g.shots.length, 1);
  assert.equal(g.guns[1].load < 0.1, true);
  g.input.press = true;
  run(0.05);
  assert.equal(g.shots.length, 1);
});
test('the aim passes through the pointer on a level ship, and list spoils it', () => {
  for (const wind of [-10, 0, 10]) {
    const e = solve(200, -5, wind);
    assert.ok(Math.abs(fall(e, 200, wind) + 5) < 1);
  }
  const land = (lean) => {
    const { g, run, put, has } = calm();
    run(6);
    g.foes[0].x = 262;
    put(0, GUNS[1].x);
    g.guns[1].load = 1;
    g.water[5] = lean;
    run(2, () => ((g.input.at = { x: 262, y: -8 }), (g.water[5] = lean)));
    g.input.press = true;
    run(3, () => (g.water[5] = lean));
    return has('hit');
  };
  assert.ok(land(0));
  assert.ok(!land(1));
});
test('chain tears sails, grape sweeps the deck, and a ship without a crew gives up', () => {
  const { g, has } = calm();
  const f = g.foes[0];
  f.x = 262;
  const drop = (kind, x, y) => (g.shots.push({ side: 0, kind, x, y, vx: 0, vy: 60, t: 0, by: 'me', load: { hits: 0 } }), g.fly(1 / 60));
  drop('chain', 262, -70);
  assert.equal(f.sail, foes.scout.sail - 30);
  while (f.crew > 0) drop('grape', 262, -30);
  g.enemies(1 / 60);
  assert.ok(f.taken && has('taken'));
});
test('a sharp turn makes the shots in the air fall short', () => {
  const { g, run, put, has } = calm();
  put(0, HELM.x);
  const shot = { side: 1, kind: 'ball', x: 200, y: -20, vx: -120, vy: -60, t: 0, T: 1.2, zone: 4, tx: 0, still: true };
  g.shots.push(shot);
  g.input.press = true;
  run(2.5);
  assert.ok(has('turn') && has('splash') && !has('struck'));
  g.input.press = true;
  run(0.1);
  assert.ok(g.rest > 0 && has('no'), 'not again so soon');
});
test('burning powder blows up unless somebody deals with it', () => {
  const { g, run, has } = calm();
  g.fire[1] = 0.6;
  run(9);
  assert.ok(has('blast') && g.holes.length >= 2);
});
test('a rammer is stopped by hard hits, by torn sails or by the helm', () => {
  for (const how of ['hurt', 'sail', 'dodge', null]) {
    const log = [];
    const g = new Battle({ stop: { foe: ['ram'], wave: 0, wind: 0 }, mates: [] }, (n) => log.push(n), seeded(3));
    const f = g.foes[0];
    f.quiet = true;
    Object.assign(f, { state: 'charge', t: 0, x: 230 });
    if (how === 'hurt') f.hurt = 30;
    if (how === 'sail') f.sail = 0;
    if (how === 'dodge') g.dodge = 2;
    for (let k = 0; k < 300; k++) g.update(1 / 60);
    assert.equal(log.includes('rammed'), !how, String(how));
    if (!how) assert.ok(g.pirates.length || g.holes.length);
  }
});
test('the flagship turns every ball away except through an open port', () => {
  const g = new Battle({ stop: { foe: ['flag'], wave: 0, wind: 0 }, mates: [] }, () => {}, seeded(3));
  const f = g.foes[0];
  const at = (x) => (g.shots = [{ side: 0, kind: 'ball', x: f.x + x, y: f.y - 14, vx: 0, vy: 1, t: 0, by: 'me', load: { hits: 0 } }]) && g.fly(1 / 600);
  at(-14);
  assert.equal(f.hull, f.max);
  for (const q of f.guns) (q.open = 1), at(q.x);
  assert.ok(f.guns.every((q) => q.gone));
  g.enemies(1 / 60);
  assert.equal(f.plated, false);
});
test('a villagers\' boat has to be pulled in at the bow', () => {
  const { g, run, put } = calm({ stop: { boat: true } });
  run(26);
  assert.equal(g.boat.state, 'near');
  put(0, ROPE.x);
  g.input.act = true;
  run(1.9);
  assert.equal(g.boat.state, 'done');
});
test('the fight waits for a boat that is still on its way', () => {
  const { g, run } = calm({ stop: { boat: true } });
  g.foes[0].hull = 0;
  run(3);
  assert.equal(g.status, 'play');
});
test('the crew work by themselves, and an order changes the job', () => {
  const { g, run } = calm({ mates: [{}, {}] });
  g.breach(4);
  run(9);
  assert.equal(g.holes.length, 0);
  assert.equal(g.mates[1].job, 'fix');
  g.order(1);
  assert.equal(g.mates[1].job, 'gun');
});
test('the voyage: five boats, refits that stack, and a save that comes back whole', () => {
  assert.equal(BOATS, 5);
  const v = new Voyage('normal', seeded(4));
  assert.equal(new Set(v.offer()).size, 3);
  for (let i = 0; i < 40; i++) for (const id of v.offer(1)) v.mount(id);
  for (const id in refits) assert.equal(v.fit[id], refits[id].most);
  assert.deepEqual(v.offer(), []);
  Object.assign(v, { at: 5, boats: 0b110 });
  const w = Voyage.from(JSON.parse(JSON.stringify(v.data)));
  assert.equal(w.saved, 2);
  assert.equal(w.stop, stops[5]);
  assert.equal(w.battle(() => {}).guns.length, 3);
});
test('no hole appears on top of a gun, the pump or a ladder', () => {
  const { g } = calm();
  for (let k = 0; k < 300; k++) {
    g.holes = [];
    const z = k % 6;
    g.breach(z);
    const h = g.holes[0];
    assert.ok(h.x > rooms[z].x0 && h.x < rooms[z].x1 && Math.abs(h.x - 62) + (z === 2 ? 0 : 99) > 10 && Math.abs(Math.abs(h.x) - 33) > 6);
  }
});
