// Small rules, one at a time.
const test = require('node:test'),
  assert = require('node:assert');
const { Flight, stages, bosses, rush, parts, SPARK } = require('./game.js');
const { seeded } = require('./bot.cjs');
const make = (index = 0, mode = 'normal', part = 0) => {
  const heard = [];
  const g = new Flight(mode, (n) => heard.push(n), seeded(9));
  g.load(index, part);
  g.queue = [];
  g.safe = 0;
  g.heard = heard;
  return g;
};
const run = (g, s) => {
  for (let i = 0; i < s * 120; i++) g.update(1 / 120);
};

test('a near miss fills the flow once, a hit costs hull', () => {
  const g = make(),
    p = g.ship,
    flow = g.flow;
  g.shot(p.x + 30, p.y - 9, -80, 0);
  run(g, 0.8);
  assert.equal(g.stageGraze, 1);
  assert.ok(g.flow > flow);
  assert.equal(g.hull, 3);
  g.shot(p.x + 30, p.y, -80, 0);
  run(g, 0.8);
  assert.equal(g.hull, 2);
});
test('a full second of mercy follows a hit', () => {
  const g = make();
  g.hurt('shot');
  g.hurt('shot');
  assert.equal(g.hull, 2);
  assert.ok(g.safe > 1);
});
test('the burner needs flow, eats bullets, breaks foes and burns out', () => {
  const g = make();
  g.flow = SPARK - 1;
  assert.equal(g.ignite(), false);
  g.flow = 100;
  g.shot(g.ship.x + 40, g.ship.y, -60, 0);
  g.add('shield', g.ship.x + 40, g.ship.y);
  assert.ok(g.ignite());
  run(g, 0.5);
  assert.equal(g.foes.length, 0);
  assert.equal(g.shots.length, 0);
  assert.equal(g.hull, 3);
  run(g, 4);
  assert.equal(g.burn, 0);
  assert.ok(g.heard.includes('burnt'));
});
test('a shield turns ordinary fire away', () => {
  const g = make();
  const f = g.add('shield', g.ship.x + 130, g.ship.y);
  run(g, 0.6);
  assert.equal(f.hp, 14);
  assert.ok(g.heard.includes('block'));
});
test('rock scrapes and then hurts, and never keeps the ship', () => {
  const g = make();
  g.s = 1000;
  g.input = { x: 0, y: 1, focus: false };
  run(g, 1.5);
  assert.ok(g.hull < 3);
  assert.ok(g.room(g.ship.x, g.ship.y) > 0);
});
test('beams and bolts warn before they strike', () => {
  const g = make();
  g.beam(300, g.ship.y, 6, 0.8, 0.3);
  run(g, 0.7);
  assert.equal(g.hull, 3);
  run(g, 0.3);
  assert.equal(g.hull, 2);
  g.beams = [];
  g.safe = 0;
  g.bolt(g.ship.x);
  run(g, 0.95);
  assert.equal(g.hull, 2);
  run(g, 0.2);
  assert.equal(g.hull, 1);
});
test('armoured parts hold until their guards are gone', () => {
  for (const kind in bosses) {
    const g = make();
    g.meet(kind, false);
    g.boss.t = 2;
    for (const p of g.boss.parts)
      for (const name of p.after) {
        assert.ok(g.boss.parts.some((q) => q.name === name), kind + ' ' + name);
        assert.equal(g.wound(p, 1), false);
      }
    assert.equal(g.boss.parts.filter((p) => p.name === 'core').length, 1, kind);
  }
});
test('every supply offers three different parts and all of them stack', () => {
  const g = make();
  for (let i = 0; i < 21; i++) {
    const list = g.offer();
    assert.equal(new Set(list).size, Math.min(3, Object.keys(parts).filter((k) => g.lv(k) < 3).length));
    g.fit(list[0]);
  }
  assert.deepEqual(g.offer(), []);
  assert.equal(g.hullMax, 6);
  run(g, 3);
});
test('the core of each stage can be reached with a plain burner', () => {
  for (let i = 0; i < 5; i++) {
    const g = make(i);
    g.hurt = () => {};
    g.s = stages[i].core[0] - 420;
    for (let k = 0; k < 900 && !(g.cores >> i); k++) {
      if (g.seal) {
        const x = g.seal.x - g.s;
        g.input = { x: Math.sign(Math.round((x - 30 - g.ship.x) / 4)), y: Math.sign(Math.round((g.seal.y - g.ship.y) / 3)), focus: false };
        g.flow = Math.max(g.flow, g.burn ? 0 : 100);
        if (x - g.ship.x < 60) g.ignite();
      }
      g.update(1 / 60);
    }
    assert.equal(g.cores, 1 << i, stages[i].name);
    g.load(i);
    assert.equal(g.seal, null);
  }
});
test('a drag moves the ship as far as the finger, but not at once', () => {
  const g = make(),
    x = g.ship.x;
  g.drag.x = 50;
  g.update(1 / 120);
  assert.ok(g.ship.x < x + 5);
  run(g, 0.4);
  assert.ok(Math.abs(g.ship.x - x - 50) < 1);
});
test('the boss rush is a list of known bosses', () => {
  assert.equal(rush.length, 11);
  for (const [i, kind] of rush.entries()) assert.equal(make(i, 'rush').boss.kind, kind);
});
