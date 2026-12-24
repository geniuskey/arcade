'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Run, parts, hulls } = require('./run.js');
const { Battle } = require('./game.js');
const { seeded } = require('./bot.cjs');

test('every road leads to the boss, through twelve places', () => {
  for (let k = 0; k < 200; k++) {
    const run = new Run('normal', 'thunder', seeded(k + 1));
    for (let act = 0; act < 3; act++) {
      for (let row = 0; row < 4; row++) {
        const roads = run.ahead;
        assert.ok(roads.length > 0);
        run.go(roads[k % roads.length]);
      }
      assert.equal(run.place, 'boss');
      run.act++;
      run.row = -1;
    }
    for (const act of run.map) for (let j = 1; j < 4; j++) act[j].forEach((_, i) => assert.ok(act[j - 1].some((_, h) => (run.act = run.map.indexOf(act), run.linked(j - 1, h, i))), 'no place without a road to it'));
  }
});
test('parts stack up to their limit and are not offered beyond it', () => {
  const run = new Run('normal', 'thunder', seeded(3));
  for (let k = 0; k < 99; k++) {
    const [id] = run.offer(3);
    if (!id) break;
    run.mount(id);
  }
  for (const id in parts) assert.equal(run.parts[id], parts[id].max);
  assert.deepEqual(run.offer(3), []);
  for (const v of Object.values(run.stats)) assert.ok(Number.isFinite(v));
});
test('every partner named by a part exists, and suits() names only mounted ones', () => {
  for (const id in parts) for (const k of parts[id].with) assert.ok(parts[k], `${id} -> ${k}`);
  const run = new Run('normal');
  assert.deepEqual(run.suits('heat'), []);
  run.mount('bounce');
  assert.deepEqual(run.suits('heat'), ['bounce']);
});
test('front plates raise the limit and the current strength', () => {
  const run = new Run('normal');
  run.hp = 50;
  run.mount('plate');
  assert.equal(run.stats.hp, 120);
  assert.equal(run.hp, 70);
});
test('a saved run goes on where it was', () => {
  const run = new Run('hard', 'rhino', seeded(5));
  run.go(run.ahead[0]);
  run.mount('twin');
  const back = Run.load(JSON.parse(JSON.stringify(run)));
  assert.equal(back.place, run.place);
  assert.deepEqual(back.stats, run.stats);
  assert.deepEqual(back.ahead, run.ahead);
  assert.equal(Run.load({ hull: 'gone' }), null);
});
test('the outcome of a battle is carried over', () => {
  const run = new Run('normal');
  run.row = 2;
  run.go(0);
  const g = new Battle(run.plan());
  g.me.hp = 10;
  g.scrap = 7;
  assert.equal(run.after(g), false);
  assert.equal(run.act, 1);
  assert.equal(run.scrap, 27);
  assert.ok(run.hp > 60);
});
test('every hull can fight', () => {
  for (const id in hulls) {
    const g = new Battle(new Run('easy', id).plan.call(Object.assign(new Run('easy', id), { row: 0 })));
    g.input.fire = true;
    for (let k = 0; k < 120; k++) g.update(1 / 60);
    assert.ok(g.me.hp > 0);
  }
});
