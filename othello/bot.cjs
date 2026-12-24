// Plays whole games between two minds, for the tests and for tuning.
const { Match, Board, cards } = require('./game.js');
const { think } = require('./brain.js');
const { folks, howOf } = require('./folks.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// People: a beginner looks one move ahead, a thoughtful player three, a strong one five.
const people = {
  greedy: { depth: 1, end: 1, slip: 60, style: { disc: 60, mob: 0, front: 0, corner: 0, near: 0, edge: 0 } },
  novice: { depth: 1, end: 3, slip: 200 },
  casual: { depth: 2, end: 5, slip: 130 },
  good: { depth: 4, end: 9, slip: 70 },
  strong: { depth: 6, end: 12, slip: 20 },
};
function duel(board, black, white, seed, opening = 0) {
  const random = seeded(seed * 7919 + 13),
    m = new Match(board, {});
  let n = 0;
  while (!m.over) {
    const how = m.turn === 1 ? black : white,
      list = m.moves();
    const s = m.record.length < opening ? list[Math.floor(random() * list.length)] : think(m.board, typeof how === 'function' ? how(n >> 1) : how, random).s;
    n++;
    m.play(s);
  }
  return m;
}
const meet = (id, who, seed, soft) => {
  const f = folks.find((q) => q.id === id);
  return duel(f.board, people[who] || who, (turn) => howOf(f, turn, soft), seed);
};
module.exports = { seeded, people, duel, meet, Match, Board, cards, folks };
