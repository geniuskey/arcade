'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { campaign } = require('./bot.cjs');

test('a clumsy player gets through on normal, but not without losing', () => {
  const r = campaign('normal', 2, { slip: 3, look: 16, tries: 14 });
  assert.ok(r.won && r.tries > 0, JSON.stringify(r.log));
});
