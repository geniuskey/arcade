// Plays stages and rounds for the tests, with the same buttons as a person.
const { Fall, maps } = require('./game.js');
const { think, skills } = require('./mind.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const STEP = 1 / 120;
function play(index, { level = 'normal', seed = 1, skill = 2, limit = 240, keen = false, emit } = {}) {
  const g = new Fall(maps.stages[index], { level, random: seeded(seed * 7919 + 13), emit });
  const me = g.runners[0];
  me.keen = keen;
  while (g.status === 'play' && g.t < limit) {
    for (const a of g.runners) think(g, a, STEP, a === me ? skill : a.ally ? 1 : g.L.bot);
    g.update(STEP);
  }
  return g;
}
function round(arena, minds, seed = 1) {
  const g = new Fall(maps.arenas[arena], { versus: true, humans: 0, bots: minds.length, random: seeded(seed * 7919 + 13) });
  while (g.status === 'play' && g.t < 120) {
    for (const a of g.runners) think(g, a, STEP, minds[a.i]);
    g.update(STEP);
  }
  return g;
}
module.exports = { play, round, seeded, skills, STEP };
