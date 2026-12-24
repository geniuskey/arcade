'use strict';
// Lets the machine minds play whole games through the ordinary four inputs.
const B = require('./game.js'),
  setup = require('./setup.js');
const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const run = (game, limit = 200) => {
  while (game.t < limit && game.status === 'play') game.update(1 / 60);
  return game;
};
// How many of n tries at a shift end well
function shift(level, index, n) {
  let won = 0;
  for (let s = 1; s <= n; s++) won += run(setup.shift(new B.Brawl(level, () => {}, dice(s * 77)), index, false)).status === 'clear';
  return won;
}
// How many of n duels the first mind wins, both corners taken in turn
function duel(a, b, n) {
  let won = 0;
  for (let s = 1; s <= n; s++) {
    const g = setup.round(new B.Brawl('normal', () => {}, dice(s * 51)), s % B.arenas.length, 0, 2);
    g.robots[0].ai = s % 2 ? a : b;
    g.robots[1].ai = s % 2 ? b : a;
    won += run(g).winner === g.robots[s % 2 ? 0 : 1];
  }
  return won;
}
module.exports = { dice, run, shift, duel };
