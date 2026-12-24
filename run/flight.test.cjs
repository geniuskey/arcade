// The bot flies whole stages with ordinary steering.
const test = require('node:test'),
  assert = require('node:assert');
const { fly } = require('./bot.cjs');
const kit = [{}, { spread: 1, homing: 1 }, { spread: 1, homing: 1, laser: 1, hull: 1 }, { spread: 2, homing: 1, laser: 1, hull: 1, drone: 1 }, { spread: 2, homing: 2, laser: 1, hull: 1, drone: 1, burner: 1 }, { spread: 2, homing: 2, laser: 2, hull: 1, drone: 1, burner: 2 }];
for (let i = 0; i < 6; i++)
  test(`stage ${i + 1} can be won, on a wide and on a narrow screen`, () => {
    for (const wide of [235, 384, 510]) {
      const g = fly(i, 'normal', { mods: kit[i], wide });
      assert.equal(g.status, 'clear', `${wide}: ${g.killer}`);
      assert.ok(g.lost <= 3, `${wide}: lost ${g.lost}`);
      if (i < 5) assert.ok(g.time > 90 && g.time < 260, `${g.time}`);
    }
  });
