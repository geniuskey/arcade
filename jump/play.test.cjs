const { test } = require('node:test');
const assert = require('node:assert/strict');
const { play } = require('./bot.cjs');

for (let index = 0; index < 5; index++)
  test(`galaxy ${index + 1} can be finished`, () => {
    const g = play(index, 'normal', 260);
    assert.equal(g.status, 'clear', `${g.stars}/${g.need} stars, ${g.hearts} hearts, ${g.t.toFixed(0)} s, ${g.killer}, on ${g.hero.near.name}`);
    if (process.env.SHOW) console.log(index + 1, g.t.toFixed(0) + ' s', g.hearts + ' hearts');
  });
