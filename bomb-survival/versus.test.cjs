const test = require('node:test'),
  assert = require('node:assert');
const B = require('./game.js'),
  setup = require('./setup.js'),
  bot = require('./bot.cjs');
test('a cleverer mind wins more duels', () => {
  assert.ok(bot.duel(1, 0, 40) > 22);
  assert.ok(bot.duel(2, 1, 40) > 22);
});
test('no corner of an arena decides the round, and rounds end', () => {
  B.arenas.forEach((a, i) => {
    const wins = [0, 0, 0, 0];
    for (let s = 1; s <= 24; s++) {
      const g = bot.run(setup.round(new B.Brawl('normal', () => {}, bot.dice(s * 91)), i, 0, 4), 120);
      assert.equal(g.status === 'play', false, a.name + ' never ended');
      if (g.winner) wins[g.winner.i]++;
    }
    assert.ok(Math.max(...wins) < 15, `${a.name}: ${wins}`);
  });
});
