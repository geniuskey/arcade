const test = require('node:test'),
  assert = require('node:assert');
const { maps } = require('./game.js');
const { round } = require('./bot.cjs');

// Seats change every round, so no corner of the map helps anybody.
function duel(a, b, n) {
  const w = [0, 0];
  maps.arenas.forEach((_, i) => {
    for (let s = 1; s <= n; s++) {
      const swap = s & 1,
        g = round(i, swap ? [b, a] : [a, b], s);
      if (g.winner) w[g.winner.i ^ swap]++;
    }
  });
  return w;
}
for (const [a, b] of [[1, 0], [2, 1], [2, 0]])
  test(`level ${a} beats level ${b}`, () => {
    const [x, y] = duel(a, b, 10);
    assert.ok(x > y * 1.25, `${x} : ${y}`);
  });
test('rounds of four end, are not over at once and nobody is favoured by the seat', () => {
  const seats = [0, 0, 0, 0];
  maps.arenas.forEach((arena, i) => {
    let time = 0;
    for (let s = 1; s <= 10; s++) {
      const g = round(i, [1, 1, 1, 1], s);
      assert.equal(g.status, 'over', arena.name);
      time += g.t / 10;
      if (g.winner) seats[g.winner.i]++;
    }
    assert.ok(time > 8 && time < 60, `${arena.name} ${time.toFixed(0)}s`);
  });
  assert.ok(Math.min(...seats) >= 5, seats.join());
});
