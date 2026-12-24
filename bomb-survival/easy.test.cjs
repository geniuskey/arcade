const test = require('node:test'),
  assert = require('node:assert');
const B = require('./game.js'),
  bot = require('./bot.cjs');
test('every shift can be passed on easy, most of the time', () => {
  B.shifts.forEach((s, i) => {
    const won = bot.shift('easy', i, 12);
    assert.ok(won >= 6, `${s.name}: ${won} of 12`);
  });
});
