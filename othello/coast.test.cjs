'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { meet, folks } = require('./bot.cjs');

// A player who only grabs discs, one who thinks two moves ahead, and one who thinks further.
const tally = (id, who, games, soft) => {
  let won = 0,
    wish = 0;
  const f = folks.find((q) => q.id === id);
  for (let s = 1; s <= games; s++) {
    const m = meet(id, who, s, soft);
    if (m.result().won) won++, (wish += f.ok(m));
  }
  return { won, wish };
};
const N = { whale: 3, moon: 6, dawn: 6 };
const half = process.env.HALF;
for (const [i, f] of folks.entries()) {
  if (half && i % 2 !== Number(half)) continue;
  test(`${f.id} can be beaten by thinking, not by grabbing`, () => {
    const n = N[f.id] || 8;
    const good = tally(f.id, f.hidden ? 'strong' : 'good', n);
    assert.ok(good.won >= n * (['moon', 'dawn'].includes(f.id) ? 0.3 : 0.6), `good ${good.won}/${n}`);
    if (i) assert.ok(tally(f.id, 'greedy', n).won <= n * 0.4, 'greed is not enough');
  });
}
test('asking for mercy helps', () => {
  assert.ok(tally('octo', 'casual', 10, true).won > tally('octo', 'greedy', 10).won);
  assert.ok(tally('ghost', 'casual', 8, true).won >= tally('ghost', 'casual', 8).won);
});
