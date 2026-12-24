// Plays the person's seat through the ordinary input, with a given skill, for the tests.
const { Match } = require('./game.js');
const story = require('./story.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function play(setup, seed = 1, limit = 1500, watch, steer) {
  const log = {};
  let longest = 0;
  const g = new Match(setup, (name, d) => {
    log[name] = (log[name] || 0) + 1;
    if (name === 'cross') longest = Math.max(longest, d);
    watch?.(name, d);
  }, seeded(seed * 7919 + 13));
  while (!g.winner && g.t < limit) {
    steer?.(g);
    g.update(1 / 120);
  }
  return { g, log, longest, won: g.winner === g.teams[0] };
}
// What training a player would have at a beach, one step after each win
function trained(index) {
  const train = {};
  for (let i = 0; i < Math.min(index, 7); i++) {
    const d = story.drills[i % 4].id;
    train[d] = (train[d] || 0) + 1;
  }
  return train;
}
function tour(index, mode, skill, seed, style) {
  const d = story.pairing(index, { mode, mate: ['bori', 'bori', 'bori', 'dodam', 'dodam', 'yeoul', 'yeoul', 'maru', 'yeoul'][index], train: trained(index) });
  Object.assign(d.sides[0].players[0], { robot: true, level: skill });
  if (style) d.sides[0].style = style;
  return play(d, seed);
}
module.exports = { play, tour, seeded, story };
