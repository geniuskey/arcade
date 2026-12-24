// Whole duels: a steady player with the ordinary moves against every rival.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Duel, Hand, Solo, rivals, FULL } = require('./game.js');

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function fight(index, seed, { pace, slip, greed = 0.2, ease = 0, skill = 'clean' }) {
  const g = new Duel({ index, random: seeded(seed * 7919 + index), skill, ease });
  const hand = new Hand(g.me, { pace, slip, greed, random: seeded(seed * 31 + 5) });
  while (g.status === 'play' && g.t < 600) {
    hand.update(1 / 30);
    if (g.me.charge >= FULL && Math.max(...g.me.heights()) > 8) g.nova();
    g.update(1 / 30);
  }
  return g;
}
const wins = (index, player, n = 10) => {
  let won = 0,
    time = 0;
  for (let s = 1; s <= n; s++) {
    const g = fight(index, s, player);
    won += g.status === 'won';
    time += g.t;
  }
  return [won, Math.round(time / n)];
};
const show = (name, list) => process.env.SHOW && console.log(name, list.map(([w, t]) => `${w}/${t}s`).join(' '));

test('a calm beginner gets past the first rivals but not the last', () => {
  const list = rivals.map((_, i) => wins(i, { pace: 0.5, slip: 0.12, greed: 0 }));
  show('beginner', list);
  assert.ok(list[0][0] >= 8, `first ${list[0]}`);
  assert.ok(list[7][0] <= 3, `last ${list[7]}`);
});
test('with help switched on the beginner can reach further', () => {
  const list = rivals.map((_, i) => wins(i, { pace: 0.6, slip: 0.1, greed: 0, ease: 2 }));
  show('helped', list);
  assert.ok(list.slice(0, 7).every(([w]) => w >= 5), `${list}`);
});
test('a practised player can beat everyone', () => {
  const list = rivals.map((_, i) => wins(i, { pace: 1.25, slip: 0.04, greed: 0.5 }));
  show('practised', list);
  assert.ok(list.every(([w]) => w >= 6), `${list}`);
});
test('the rivals grow stronger along the way', () => {
  const list = rivals.map((_, i) => wins(i, { pace: 0.8, slip: 0.08, greed: 0.3 }));
  show('middling', list);
  const half = (a) => a.reduce((s, [w]) => s + w, 0);
  assert.ok(half(list.slice(0, 4)) > half(list.slice(4)), `${list}`);
});
test('forty lines can be cleared', () => {
  const g = new Solo('sprint', () => {}, seeded(9));
  const hand = new Hand(g.me, { pace: 1.5, slip: 0, random: seeded(1) });
  while (g.status === 'play' && g.t < 200) hand.update(1 / 60), g.update(1 / 60);
  assert.equal(g.status, 'won');
});
