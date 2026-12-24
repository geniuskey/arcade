'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { levels } = require('./mind.js');
const { duel } = require('./bot.cjs');

test('the levels are ordered in strength', () => {
  for (let i = 0; i + 1 < levels.length; i++) {
    let won = 0;
    for (let k = 1; k <= 10; k++) won += duel({ s: levels[i][1] }, { s: levels[i + 1][1], shot: ['curve', 'heavy', 'split', 'ghost'][k % 4] }, { seed: k }).g.over === 1;
    assert.ok(won >= 7, `${levels[i + 1][0]} won ${won} of 10 against ${levels[i][0]}`);
  }
});
test('neither side of the table is better', () => {
  let left = 0;
  for (let k = 1; k <= 40; k++) left += duel({ s: 0.4 }, { s: 0.4 }, { seed: k, to: 5 }).g.over === 0;
  assert.ok(left >= 10 && left <= 30, `left won ${left} of 40`);
});
