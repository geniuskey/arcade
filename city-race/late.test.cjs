'use strict';
// The second half of the story, and deliveries without end
const test = require('node:test');
const assert = require('node:assert/strict');
const { play, endless } = require('./bot.cjs');
for (const i of [7, 8, 9, 10, 11, 12, 13]) test('job ' + (i + 1), () => {
  const r = play(i, { seed: 1, tries: 6 });
  assert.ok(r.won, r.fails.join());
});
test('endless deliveries go on for a while and come to an end', () => {
  const r = endless({ seed: 1 });
  assert.ok(r.count > 5 && r.t > 60 && r.t < 600, JSON.stringify(r));
});
