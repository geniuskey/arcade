const test = require('node:test'),
  assert = require('node:assert/strict');
const { campaign, Watch, guard, seeded } = require('./bot.cjs');
const firstFall = (r) => +(r.log.find((l) => l.includes('X')) || '99:').split(':')[0];

test('the endless siege ends, later for better hands', () => {
  const mean = (skill) => [11, 222, 3333].reduce((n, s) => n + Math.min(45, firstFall(campaign('endless', s, skill, 45))), 0) / 3;
  const good = mean({ react: 0.25, blur: 0.06 }), poor = mean({ react: 0.8, blur: 0.4 });
  assert.ok(poor >= 4 && poor < 16, `poor ${poor}`);
  assert.ok(good > poor * 1.5 && good < 45, `good ${good}`);
});
test('somebody who only watches loses the night', () => {
  const g = new Watch('normal', () => {}, seeded(3));
  g.load(3);
  for (let i = 0; i < 60 * 300 && g.status === 'play'; i++) g.update(1 / 60);
  assert.ok(g.status === 'over' || g.living < 3);
});
test('numbers stay numbers on every night', () => {
  for (let n = 0; n < 12; n++) {
    const bad = [];
    const g = new Watch('normal', (e, d) => d && typeof d === 'object' && ['x', 'y', 'vx', 'vy', 'power'].some((k) => k in d && !Number.isFinite(d[k])) && bad.push(e), seeded(n + 5));
    g.load(n);
    guard(g, { react: 0.5, blur: 0.2 }, seeded(n + 1));
    assert.deepEqual(bad, []);
  }
});
