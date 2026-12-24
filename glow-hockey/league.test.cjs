'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { rivals } = require('./league.js');
const { mallets, shots } = require('./game.js');
const { duel } = require('./bot.cjs');

const meet = (r, s, seeds) => {
  let won = 0,
    longest = 0;
  for (let k = 1; k <= seeds; k++) {
    const { g } = duel({ s, shot: k % 2 ? 'curve' : 'heavy' }, { s: r.s, style: r.style, shot: r.shot, mallet: r.mallet }, { table: r.table, phases: r.phases, to: r.to, seed: k });
    won += g.over === 0;
    longest = Math.max(longest, g.t);
    assert.notEqual(g.over, null, `${r.name} never ended`);
  }
  return { won, longest };
};
for (const r of rivals)
  test(`${r.name} can be beaten with the first mallet, and not by standing still`, () => {
    const good = meet(r, 0.9, 5);
    assert.ok(good.won >= 2, `a good player won ${good.won} of 5`);
    if (r.s > 0.3) assert.ok(meet(r, 0, 4).won <= 1, 'a clumsy player should lose');
  });
test('the gifts exist and the last rival is the strongest', () => {
  for (const r of rivals) assert.ok(!r.gift || mallets[r.gift.mallet] || shots[r.gift.shot]);
  assert.equal(Math.max(...rivals.map((r) => r.s)), rivals.at(-1).s);
});
