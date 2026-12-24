// Matches between two minds, for the tests.
const { Match } = require('./game.js');
const { Mind, brain } = require('./mind.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// a, b: { s, style, mallet, shot }
function duel(a, b, { table, phases, to = 7, seed = 1, limit = 900, emit } = {}) {
  const random = seeded(seed * 7919 + 13);
  for (let k = 0; k < 5; k++) random();
  const count = {};
  const g = new Match({ sides: [a, b].map((p) => ({ mallet: p.mallet || 'blue', shot: p.shot || 'curve' })), table, phases, to, random, emit: (n, d) => ((count[n] = (count[n] || 0) + 1), n === 'goal' && d.load && (count[d.stolen ? 'stolen' : d.load] = (count[d.stolen ? 'stolen' : d.load] || 0) + 1), emit?.(n, d, g)) });
  const minds = [a, b].map((p, i) => new Mind(g, i, p.brain || brain(p.s, p.style), random));
  while (g.over === null && g.t < limit) {
    if (g.stop <= 0) for (const m of minds) m.think(1 / 60);
    g.update(1 / 60);
  }
  return { g, count };
}
module.exports = { duel, seeded };
