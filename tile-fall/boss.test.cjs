const test = require('node:test'),
  assert = require('node:assert');
const { Fall, maps, H } = require('./game.js');
const { play, seeded, STEP } = require('./bot.cjs');

maps.stages.forEach((s, i) => {
  if (s.goal.kind !== 'boss' && s.goal.kind !== 'duel') return;
  test(`${s.name} can be beaten`, () => {
    const wins = (o, n) => Array.from({ length: n }, (_, k) => play(i, { seed: k + 1, limit: 150, ...o })).filter((g) => g.status === 'clear').length;
    assert.ok(wins({ level: 'normal' }, 5) >= 3, 'normal');
    assert.ok(wins({ level: 'hard' }, 6) >= 1, 'hard');
    assert.ok(wins({ level: 'easy', skill: 0 }, 6) >= 2, 'easy, with a clumsy player');
  });
});
test('a boss falls only when five of the seven tiles below are gone', () => {
  const log = [];
  const g = new Fall(maps.stages[3], { random: seeded(3), emit: (n) => log.push(n) }),
    b = g.boss;
  b.t = 9;
  const t = g.at(0, b.x, b.y),
    under = [t, ...g.ring(t)].filter(Boolean);
  const cut = (n) => under.filter((q) => g.up(q) && q.type !== 'A').slice(0, n).forEach((q) => g.drop(q));
  cut(g.feet(b) - 3);
  g.update(STEP);
  assert.equal(b.state, 'rest');
  cut(1);
  for (let k = 0; k < 240 && b.f === 0; k++) g.update(STEP);
  assert.ok(log.includes('bossfall') && log.includes('bossland'));
  assert.equal(b.f, 1);
  assert.equal(b.z, -H);
});
