// The other modes, and what a clumsy pilot gets.
const test = require('node:test'),
  assert = require('node:assert');
const { fly } = require('./bot.cjs');
test('easy is kind to a pilot without any parts', () => {
  for (let i = 0; i < 5; i++) {
    const g = fly(i, 'easy', { react: 14 });
    assert.equal(g.status, 'clear');
    assert.ok(g.lost <= 2, `stage ${i + 1}: lost ${g.lost}`);
  }
});
test('every boss of the rush can be beaten', () => {
  for (let i = 0; i < 11; i++) assert.equal(fly(i, 'rush', { mods: { spread: Math.min(3, i >> 1), homing: Math.min(3, i >> 2) } }).status, 'clear', `boss ${i + 1}`);
});
test('slow hands are hit more often', () => {
  const hits = (react) => [0, 1, 2, 3].reduce((n, i) => {
    const g = fly(i, 'normal', { react, mods: { spread: 1 } });
    return n + g.stageHits + g.lost * 3;
  }, 0);
  assert.ok(hits(24) > hits(4) + 2);
});
