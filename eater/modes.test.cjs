'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { campaign } = require('./bot.cjs');

test('a clumsy player wins the easy journey', () => {
  const r = campaign('easy', 1, { slip: 3, look: 16 });
  assert.ok(r.won && r.tries <= 4, JSON.stringify(r.log));
});
test('the endless hunger always ends, after more than one scale', () => {
  const r = campaign('endless', 2, { tries: 0 }, 900);
  assert.ok(!r.won && r.g.index >= 1 && r.g.status === 'over', JSON.stringify(r.log));
});
