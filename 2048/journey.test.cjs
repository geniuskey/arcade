'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { travel, play } = require('./bot.cjs');
const { Run, relics, bosses } = require('./journey.js');

const many = (n, level, skill) => Array.from({ length: n }, (_, i) => travel(level, (i + 1) * 7717, skill));
const wins = (list) => list.filter((r) => r.won).length;

test('a careful player often wins on normal, a careless one seldom', () => {
  const good = wins(many(16, 'normal')),
    poor = wins(many(16, 'normal', { deep: 0, slip: 0.1 }));
  assert.ok(good >= 5 && good <= 14, `${good} of 16`);
  assert.ok(poor < good, `${poor} against ${good}`);
});
test('a careless player without tools gets through on easy', () => {
  const n = wins(many(20, 'easy', { deep: 0, slip: 0.2, tools: false }));
  assert.ok(n >= 10 && n < 20, `${n} of 20`);
});
test('each memory can be brought back', () => {
  for (const [act, own] of [[0, { first: 1 }], [1, { first: 2, seed: 1 }], [2, { first: 2, seed: 2, chain: 1, breath: 1 }]]) {
    let found = 0;
    for (let s = 1; s <= 8; s++) {
      const run = new Run('normal', 'ice', s * 331);
      run.act = act;
      run.chart();
      run.relics = { ...own };
      run.row = 3;
      const f = play(run.fight(), { want: 'memory' });
      assert.equal(f.foe, bosses[act]);
      found += !!f.memory;
    }
    assert.ok(found >= 2, `${bosses[act].name}: ${found} of 8`);
  }
});
test('no fight goes on for ever', () => {
  for (const r of many(12, 'normal', { deep: 0, slip: 0.3 })) for (const line of r.log) assert.ok(+line.match(/:(\d+)t/)[1] < 500, line);
});
test('a journey can be saved, loaded and begun again from its act', () => {
  const run = new Run('normal', 'sun', 5);
  run.go(0);
  run.take('chain');
  const same = Run.load(JSON.stringify(run));
  assert.equal(JSON.stringify(same), JSON.stringify(run));
  assert.deepEqual(same.offer(3), run.offer(3));
  same.nextAct();
  same.take('low');
  same.hearts = 0;
  same.again();
  assert.deepEqual(same.relics, { chain: 1 });
  assert.ok(same.act === 1 && same.row === -1 && same.hearts >= 2);
});
test('relics are never offered beyond their number', () => {
  const run = new Run('normal', 'sun', 9);
  for (let i = 0; i < 60; i++) {
    const o = run.offer(3);
    if (!o.length) break;
    assert.equal(new Set(o).size, o.length);
    run.take(o[0]);
  }
  for (const id in run.relics) assert.ok(run.relics[id] <= relics[id][1]);
});
