'use strict';
// Every fight must be winnable by an ordinary captain, and lost by one who ignores its trick.
const test = require('node:test');
const assert = require('node:assert/strict');
const { stopAt } = require('./bot.cjs');
const { stops } = require('./game.js');
const count = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)).filter(Boolean).length;

stops.forEach((s, at) => {
  if (!s.foe) return;
  test(`${s.foe[0]} can be beaten in good time, and the boat saved`, () => {
    let boats = 0;
    const wins = count(4, (seed) => {
      const g = stopAt(at, { seed, skill: 'plain' });
      boats += g.boat?.state === 'done';
      return g.status === 'clear' && g.t < 170;
    });
    assert.ok(wins >= 3, `${wins} of 4`);
    if (s.boat) assert.ok(boats >= 2, `${boats} boats`);
  });
});
test('careless captains go down with the ship', () => {
  for (const at of [2, 9]) assert.ok(count(6, (seed) => stopAt(at, { seed, skill: 'clumsy' }).status === 'over') >= 2, `stop ${at}`);
});
test('the easy sea is kinder to them', () => {
  assert.ok(count(5, (seed) => stopAt(2, { seed, skill: 'clumsy', mode: 'easy' }).status === 'clear') >= 3);
});
