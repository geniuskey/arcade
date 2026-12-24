// Whole sieges, played by the bot with the same moves a player has.
const test = require('node:test');
const assert = require('node:assert/strict');
const { play } = require('./bot.cjs');
const { islands, works } = require('./game.js');

// What somebody who holds each island and spends the medals would own by then.
const order = ['gun', 'craft', 'chest', 'gun', 'craft', 'sky', 'wall', 'crew', 'gun', 'craft', 'chest', 'wall', 'gun', 'sky', 'crew', 'craft'];
const owned = (i, per = 2) => order.slice(0, Math.floor(i * per)).reduce((p, k) => ((p[k] = (p[k] || 0) + 1), p), {});
const all = Object.fromEntries(Object.entries(works).map(([k, w]) => [k, w.steps]));

test('a good player can hold every island on normal', () => {
  islands.forEach((isle, i) => {
    const runs = [5, 99].map((seed) => play(i, { perks: owned(i), seed }));
    assert.ok(runs.some((g) => g.status === 'clear'), isle.name + ' ' + runs.map((g) => g.wave));
  });
});
test('a slow player can hold every island on easy', () => {
  islands.forEach((isle, i) => assert.equal(play(i, { mode: 'easy', skill: 0.5, perks: owned(i, 1) }).status, 'clear', isle.name));
});
test('no island is held by the castle gun alone, nor by doing nothing', () => {
  islands.forEach((isle, i) => {
    assert.equal(play(i, { build: false, perks: owned(i) }).status, 'over', isle.name);
    assert.equal(play(i, { build: false, gun: false, magic: false }).status, 'over', isle.name);
  });
});
test('a first-time player without any works still learns on the first three', () => {
  for (const i of [0, 1, 2]) assert.equal(play(i, { skill: 0.4, magic: false }).status, 'clear');
  assert.equal(play(7, { skill: 0.4, magic: false }).status, 'over', 'the last one asks for more');
});
test('the finished castle reaches most medals', () => {
  let n = 0;
  islands.forEach((_, i) => {
    const best = [false, false, false];
    for (const seed of [5, 99, 7]) {
      const g = play(i, { perks: all, seed });
      if (g.status === 'clear') g.medals().forEach((m, k) => (best[k] ||= m));
    }
    n += best.filter(Boolean).length;
  });
  assert.ok(n >= 17, 'the bot, which never plays for the dares, gets ' + n);
});
test('the endless siege ends, but not soon', () => {
  const g = play(-1, { perks: all, limit: 3000 });
  assert.ok(g.status === 'over' && g.wave >= 10 && g.wave < 40, 'wave ' + g.wave);
});
