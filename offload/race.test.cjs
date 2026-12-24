// Whole seasons, driven by a bot that uses the pedals a player has.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Race, tracks, rivals, newSeason, score, table, buy, parts } = require('./game.js');

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const good = { drift: 1, land: 0.93, line: 0.85, bold: 0.7, mass: 1 };
const plain = { drift: 0, land: 0, line: 0.6, bold: 0.3, mass: 1 }; // brakes for bends and lets the nose go
const human = { drift: 0.6, land: 0.62, line: 0.6, bold: 0.5, mass: 1 }; // some of both, not always
function race(track, level, skill, up, round, seed) {
  const random = seeded(seed),
    seen = {},
    r = new Race({ track, level, up, round, random, emit: (n, c) => c?.id === 'p1' && (seen[n] = (seen[n] || 0) + 1) });
  const me = r.players[0];
  while (!r.over && r.t < 400) {
    const input = r.t > 0 ? r.think(me, skill, 1 / 60) : {};
    if (me.air && !skill.land) input.gas = input.brake = false;
    r.update(1 / 60, [input]);
  }
  return { r, me, seen };
}
function season(level, skill, seed) {
  const s = newSeason(),
    places = [];
  for (let i = 0; i < tracks.length; i++) {
    const { r, me, seen } = race(i, level, skill, { ...s.up }, i, seed * 101 + i);
    assert.ok(me.done, `${tracks[i].name} not finished`);
    places.push(me.place);
    if (process.env.SHOW && seed === 1) console.log(level, skill === good ? 'good ' : 'plain', tracks[i].id, 'P' + me.place, me.done.toFixed(1), 'lap', me.best.toFixed(1), JSON.stringify(seen), r.order.map((c) => c.id + ' ' + ((me.s - c.s) / 50 + (c.done && c.done < me.done ? c.done - me.done : 0)).toFixed(1)).join(', '));
    score(s, r.order);
    for (let more = true; more; ) more = Object.keys(parts).sort((a, b) => s.up[a] - s.up[b]).some((p) => buy(s, p));
  }
  return { places, champion: table(s)[0][0] === 'p1', points: s.points.p1, rank: table(s).findIndex(([id]) => id === 'p1') + 1 };
}
const seasons = (level, skill, n = 3) => Array.from({ length: n }, (_, i) => season(level, skill, i + 1));

test('normal: good jumps and drifts win the season', () => {
  const all = seasons('normal', good);
  if (process.env.SHOW) console.log(all.map((s) => s.places.join('') + ' #' + s.rank));
  assert.ok(all.filter((s) => s.champion).length >= 2);
});
test('normal: without them there is no title', () => {
  const all = seasons('normal', plain);
  if (process.env.SHOW) console.log(all.map((s) => s.places.join('') + ' #' + s.rank));
  assert.ok(all.every((s) => s.rank > 2));
});
test('normal: a middling driver is in the middle of it', () => {
  const all = seasons('normal', human, 4),
    places = all.flatMap((s) => s.places),
    mean = places.reduce((a, b) => a + b) / places.length;
  if (process.env.SHOW) console.log('human', all.map((s) => s.places.join('') + ' #' + s.rank));
  assert.ok(mean > 1.4 && mean < 4.5, 'mean place ' + mean);
});
test('easy: even a plain driver sees the podium', () => {
  const all = seasons('easy', plain, 2);
  if (process.env.SHOW) console.log(all.map((s) => s.places.join('') + ' #' + s.rank));
  assert.ok(all.some((s) => s.places.some((p) => p <= 3)));
});
test('hard: the good driver has to fight for it', () => {
  const all = seasons('hard', good);
  if (process.env.SHOW) console.log(all.map((s) => s.places.join('') + ' #' + s.rank));
  assert.ok(all.some((s) => s.places.includes(1)) && all.some((s) => s.places.some((p) => p > 1)));
});
