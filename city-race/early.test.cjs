'use strict';
// The bot drives the first half of the story with ordinary inputs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { play, plain } = require('./bot.cjs');
for (const i of [0, 1, 2, 3, 4, 5, 6]) test('job ' + (i + 1), () => {
  const r = play(i, { seed: 1, tries: 5 });
  assert.ok(r.won, r.fails.join());
});
test('a slow and careful driver manages the first jobs on easy', () => {
  for (const i of [0, 1, 3]) assert.ok(play(i, { level: 'easy', skill: plain, tries: 3 }).won, 'job ' + (i + 1));
});
test('a slow driver does not win a race', () => {
  assert.ok(!play(2, { skill: plain, tries: 2 }).won);
});
