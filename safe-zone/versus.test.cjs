'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { arenas } = require('./game.js');
const { match } = require('./bot.cjs');

// The stronger level wins more often. Seats are swapped every round.
const score = (arena, a, b, n) => {
  let wins = 0;
  for (let s = 1; s <= n; s++) {
    const w = match(arena, s % 2 ? [a, b] : [b, a], s);
    if (w.winner?.ai === b) wins++;
  }
  return wins / n;
};
test('the machine levels are in order', () => {
  let easy = 0,
    hard = 0;
  arenas.forEach((a, i) => {
    const e = score(i, 0, 1, 24),
      h = score(i, 1, 2, 24);
    assert.ok(e > 0.5, `${a.name}: normal beats easy ${e}`);
    easy += e / arenas.length;
    hard += h / arenas.length;
  });
  assert.ok(easy > 0.65, `normal over easy ${easy}`);
  assert.ok(hard > 0.6, `hard over normal ${hard}`);
});
test('rounds of four end with one left, and not too late', () => {
  arenas.forEach((a, i) => {
    let time = 0;
    for (let s = 1; s <= 12; s++) {
      const w = match(i, [1, 1, 1, 1], s);
      assert.equal(w.status, 'over', `${a.name} seed ${s}`);
      assert.ok(w.winner);
      time += w.t / 12;
    }
    assert.ok(time < 75, `${a.name} ${time.toFixed(0)} s`);
  });
});
