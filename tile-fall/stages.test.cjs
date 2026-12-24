// The computer walks every stage with the buttons a person has.
const test = require('node:test'),
  assert = require('node:assert');
const { maps } = require('./game.js');
const { play } = require('./bot.cjs');

const wins = (i, o, n) => Array.from({ length: n }, (_, s) => play(i, { seed: s + 1, limit: 150, ...o })).filter((g) => g.status === 'clear').length;
maps.stages.forEach((s, i) => {
  if (s.goal.kind === 'boss' || s.goal.kind === 'duel') return;
  test(`${i + 1} ${s.name} can be cleared on every level`, () => {
    assert.ok(wins(i, { level: 'normal' }, 4) >= 2, 'normal');
    assert.ok(wins(i, { level: 'hard' }, 4) >= 1, 'hard');
    if (s.goal.kind !== 'stroke') assert.ok(wins(i, { level: 'easy', skill: 0 }, 4) >= 2, 'easy, with a clumsy player');
  });
});
test('every rainbow shard can be brought home', () => {
  maps.stages.forEach((s, i) => {
    if (!s.floors.flat().join('').includes('R')) return;
    let got = 0;
    for (let seed = 1; seed < 9 && !got; seed++) {
      const g = play(i, { seed, keen: true, limit: 120 });
      got = g.status === 'clear' && g.rainbow;
    }
    assert.ok(got, s.name);
  });
});
