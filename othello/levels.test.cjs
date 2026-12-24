'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { duel } = require('./bot.cjs');
const { levels } = require('./folks.js');

for (let k = 1; k < levels.length; k++)
  test(`${levels[k].name} is stronger than ${levels[k - 1].name}`, () => {
    const top = k === 4;
    const strong = top ? { ...levels[k].how, nodes: 9e4, end: 12 } : levels[k].how, // a smaller ceiling keeps the test quick
      weak = levels[k - 1].how,
      n = top ? 4 : 12;
    let won = 0;
    for (let s = 1; s <= n; s++) {
      const black = s % 2;
      // four free moves first, so that no two games are alike
      const r = duel('eight', black ? strong : weak, black ? weak : strong, s, 4).result();
      won += r.draw ? 0.5 : r.won === !!black ? 1 : 0;
    }
    assert.ok(won >= n * 0.62, `${won} of ${n}`);
  });
