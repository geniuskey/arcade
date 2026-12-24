'use strict';
// Who takes part in a shift or a round.
(() => {
  const B = typeof module !== 'undefined' ? require('./game.js') : window.Bombs;
  function shift(game, index, human = true) {
    const s = B.shifts[index],
      hp = B.levels[game.level].hp;
    const people = [{ human, team: 0, hp, ai: human ? undefined : 2 }];
    if (s.ally) people.push({ team: 0, hp: 3, ai: 1 });
    // The purple robot is a rival once, then a friend.
    for (const name of s.goal.rivals || []) people.push({ name, team: 1, hp: s.goal.hp });
    game.load(s, people);
    return game;
  }
  function round(game, arena, humans, bots) {
    const people = [];
    for (let i = 0; i < humans + bots; i++) people.push({ human: i < humans, team: i, hp: 3 });
    game.load(B.arenas[arena], people, true);
    return game;
  }
  const api = { shift, round };
  if (typeof module !== 'undefined') module.exports = api;
  else window.BombSetup = api;
})();
