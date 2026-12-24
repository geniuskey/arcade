'use strict';
// A bot with ordinary inputs and slow reactions plays whole runs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { campaign } = require('./bot.cjs');
const wins = (mode, hull, skill, n = 24) => Array.from({ length: n }, (_, k) => campaign(mode, k + 1, skill, hull)).filter((r) => r.won).length;

test('easy is mostly won, normal can be won, hard is hard', () => {
  const easy = wins('easy'),
    normal = wins('normal'),
    hard = wins('hard');
  assert.ok(easy >= 14, `easy ${easy}`);
  assert.ok(normal >= 5 && normal < easy, `normal ${normal}`);
  assert.ok(hard >= 1 && hard < normal, `hard ${hard}`);
});
test('every hull can finish a run', () => {
  for (const hull of ['lynx', 'rhino', 'mirror']) assert.ok(wins('easy', hull, undefined, 12) >= 3, hull);
});
test('a tank that never raises its shield does worse', () => {
  assert.ok(wins('normal', 'thunder', { care: 0 }) < wins('normal'));
});
