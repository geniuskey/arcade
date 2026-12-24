'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { campaign } = require('./bot.cjs');

test('a practised player reaches the end with few losses and can spare every home', () => {
  const r = campaign('normal', 1);
  assert.ok(r.won && r.tries <= 6, JSON.stringify(r.log));
  assert.ok(r.g.spared >= 8);
});
