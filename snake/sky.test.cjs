'use strict';
// A careful player gets through the whole sky, a clumsy one does not get through it unharmed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { journey } = require('./bot.cjs');

for (const [mode, seed] of [['normal', 3], ['easy', 1]])
  test(`the journey can be won: ${mode}`, () => {
    const { won, log, g } = journey(mode, seed, {}, 8);
    assert.ok(won, JSON.stringify(log.at(-1)));
    assert.ok(g.time > 600, 'and it takes a while');
  });
