const test = require('node:test');
const assert = require('node:assert');
const { play, tour, story } = require('./bot.cjs');

const duel = (a, b, n = 12) => {
  let won = 0;
  for (let s = 1; s <= n; s++) won += play({ sides: [{ players: [{}, {}], level: a }, { players: [{}, {}], level: b }] }, s).won;
  return won;
};
test('a stronger pair usually wins, step by step', () => {
  const l = story.levels;
  for (let i = 1; i < l.length; i++) assert.ok(duel(l[i], l[i - 1]) >= 7, `level ${i + 1} against ${i}`);
  assert.ok(duel(l[4], l[0]) >= 11);
});
test('equal pairs share the wins', () => {
  const w = duel(0.5, 0.5, 20);
  assert.ok(w >= 4 && w <= 16, `${w} of 20`);
});
test('every ribbon can be earned in a match that is won', () => {
  const styles = { 1: { jumpServe: 1 }, 5: { tip: 1.2 } };
  for (let i = 0; i < 8; i++) {
    let got = false;
    for (let s = 1; s <= 40 && !got; s++) {
      const r = tour(i, 'normal', 0.8, s, styles[i]);
      const [us, them] = r.g.teams;
      got = r.won && !!story.beaches[i].ribbon[1]({ ...us.stats, long: r.longest, margin: us.score - them.score });
    }
    assert.ok(got, story.beaches[i].ribbon[0]);
  }
});
