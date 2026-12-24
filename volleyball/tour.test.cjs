const test = require('node:test');
const assert = require('node:assert');
const { play, tour, story } = require('./bot.cjs');

const wins = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)).filter((r) => (assert.ok(r.g.winner, 'the match ends'), r.won)).length;

test('every beach can be won by an ordinary player', () => {
  for (let i = 0; i < 9; i++) assert.ok(wins(8, (s) => tour(i, 'normal', 0.55, s)) >= 2, story.beaches[i].name);
});
test('a beginner gets through the first beaches on easy', () => {
  for (let i = 0; i < 4; i++) assert.ok(wins(8, (s) => tour(i, 'easy', 0.05, s)) >= 4, story.beaches[i].name);
});
test('standing still does not win the later beaches', () => {
  let won = 0;
  for (let i = 4; i < 9; i++)
    won += wins(4, (s) => {
      const d = story.pairing(i, { mate: 'bori' });
      const idle = d.sides[0].players[0];
      idle.human = true;
      return play(d, s, 1500, null, (g) => {
        const p = g.players[0];
        p.in.act = g.server === p && !p.in.act; // only serves
      });
    });
  assert.ok(won <= 5, `${won} of 20`);
});
