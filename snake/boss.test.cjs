'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { seeded, play } = require('./bot.cjs');
const { Game } = require('./game.js');
const room = (i, seed, skill, secrets = 0, n = 30) => {
  const g = new Game('normal', () => {}, seeded(seed));
  g.kinds = Array(n).fill('');
  g.secrets = secrets;
  g.load(i);
  return play(g, skill);
};
const wins = (i, skill) => [11, 22, 33, 44].filter((s) => room(i, s * 77, skill).status === 'clear').length;

for (const i of [2, 5, 8, 11, 14, 17]) test(`boss ${(i + 1) / 3} can be beaten`, () => assert.ok(wins(i, {}) >= 2));
test('with all hidden figures the last serpent is comforted', () => {
  const g = room(17, 77, {}, 63, 36);
  assert.ok(g.status === 'clear' && g.boss.hugged);
});
test('the hidden stars can be collected', () => {
  for (const i of [1, 4, 13]) assert.ok(room(i, 154, { secret: true }).secrets, `room ${i}`);
});
test('whoever steers blindly loses', () => {
  const g = new Game('normal', () => {}, seeded(5));
  g.load(14);
  for (let n = 0; g.status === 'play' && g.t < 200; n++) (g.input.turn = Math.sin(n / 90)), g.update(1 / 60);
  assert.equal(g.status, 'over');
});
