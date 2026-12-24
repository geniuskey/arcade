const { test } = require('node:test');
const assert = require('node:assert/strict');
const { turn } = require('./game.js');
const { voyage, chase } = require('./bot.cjs');

test('the star eater can be beaten with the ordinary buttons', () => {
  const g = chase(voyage(5), 150, (w) => {
    const { p, now, hp } = w.boss,
      h = w.hero;
    const away = h.near === p ? 0 : 2000 + Math.hypot(h.x - p.x, h.y - p.y);
    // stay a hop away from the open eye unless a stomp works out
    return -hp * 1e5 - away - (now ? Math.abs(Math.abs(turn(h.up - now.a)) * p.r - 32) : 0);
  });
  if (process.env.SHOW) console.log('boss', g.t.toFixed(0) + ' s', g.hearts + ' hearts');
  assert.equal(g.status, 'clear', `${g.boss.hp} eyes left, ${g.killer} after ${g.t.toFixed(0)} s`);
});

test('endless can be climbed for a good while', () => {
  const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const heights = [1, 2, 3, 4, 5].map((n) => chase(voyage(0, 'endless', seeded(n * 991)), 240, (w) => -w.hero.y - (w.hero.on ? 0 : 20) + (w.hero.near.seen ? 0 : 30)).height);
  if (process.env.SHOW) console.log('endless', heights.join(' '));
  assert.ok(heights.sort((a, b) => a - b)[2] >= 200, `heights ${heights}`);
});
