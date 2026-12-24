const test = require('node:test'),
  assert = require('node:assert');
const B = require('./game.js'),
  bot = require('./bot.cjs');
for (const [level, least] of [['normal', 3], ['hard', 1]])
  test(`every shift can be passed on ${level}`, () => {
    B.shifts.forEach((s, i) => {
      const won = bot.shift(level, i, 16);
      assert.ok(won >= least, `${s.name}: ${won} of 16`);
    });
  });
test('the late shifts are no walkover', () => {
  const won = [7, 8, 9, 10].reduce((n, i) => n + bot.shift('hard', i, 10), 0);
  assert.ok(won < 32, `${won} of 40`);
});
