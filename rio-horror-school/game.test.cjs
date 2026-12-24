const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Night, floors, walls, wrap, away } = require('./game.js');

const dt = 1 / 60;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const quiet = () => {};
const night = (index, level = 'normal', seed = 7, emit = quiet) => {
  const game = new Night(level, emit, seeded(seed));
  game.load(index);
  game.grace = 0;
  return game;
};

// Walks to a target while facing any direction it likes, as a player strafing would.
function steer(game, target, face) {
  const p = game.player,
    route = game.field(target),
    here = game.at(route, p);
  let to = target;
  const x = Math.floor(p.x),
    y = Math.floor(p.y);
  if (here > 0)
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      if (route[(y + b) * game.w + x + a] === here - 1) {
        to = { x: x + a + 0.5, y: y + b + 0.5 };
        const side = a ? y + 0.5 - p.y : x + 0.5 - p.x;
        if (Math.abs(side) > 0.08) to = a ? { x: p.x, y: y + 0.5 } : { x: x + 0.5, y: p.y };
        break;
      }
  const heading = Math.atan2(to.y - p.y, to.x - p.x),
    look = face ?? heading;
  const turn = Math.max(-0.12, Math.min(0.12, wrap(look - p.a)));
  const rel = heading - (p.a + turn);
  return { x: Math.sin(rel), y: Math.cos(rel), turn };
}

function play(game, seconds = 400) {
  for (let i = 0; i < seconds * 60 && !['clear', 'won', 'over'].includes(game.status); i++) {
    if (game.status === 'caught') game.reset();
    const p = game.player;
    const goal =
      game.items.filter((t) => !t.taken).sort((a, b) => game.at(game.field(p), a) - game.at(game.field(p), b))[0] ||
      game.beforeExit();
    const [yuri, guard, child] = ['yuri', 'guard', 'child'].map((k) => game.ghosts.find((g) => g.kind === k));
    let face;
    if (yuri && !game.finale && away(yuri, p) < 4.5 && game.clear(p, yuri))
      face = Math.atan2(yuri.y - p.y, yuri.x - p.x);
    const input = steer(game, goal, face);
    if (game.finale) input.run = true;
    if (guard && away(guard, p) < 3.2 && guard.mode !== 'hunt') input.x = input.y = 0;
    if (child) input.light = p.light === away(child, p) < 9;
    if (game.got === 3 && away(game.exit, p) < 1.1)
      Object.assign(input, steer(game, game.exit), { x: 0, y: 1, turn: wrap(Math.atan2(game.exit.y - p.y, game.exit.x - p.x) - p.a) });
    game.update(dt, input);
  }
  return game.status;
}

test('Maps are rectangular, closed, and every spot is reachable even with one cell blocked', () => {
  for (const [index, floor] of floors.entries()) {
    assert.ok(floor.map.every((row) => row.length === floor.map[0].length), floor.name);
    const game = night(index);
    floor.map.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (!x || !y || x === game.w - 1 || y === game.h - 1) assert.ok('#X'.includes(c));
        if (c === 'D') {
          const across = walls.includes(row[x - 1]) && walls.includes(row[x + 1]);
          const down = walls.includes(floor.map[y - 1][x]) && walls.includes(floor.map[y + 1][x]);
          assert.ok(across !== down, `${floor.name} door ${x},${y}`);
        }
      }),
    );
    const spots = floor.map.flatMap((row, y) =>
      [...row].flatMap((c, x) => (c === 'i' ? [{ x: x + 0.5, y: y + 0.5 }] : [])),
    );
    assert.ok(spots.length >= 5);
    // Yuri can stand in any doorway without sealing somebody in.
    for (const door of game.doors.values()) {
      const x = Math.floor(door.x),
        y = Math.floor(door.y);
      game.cells[y][x] = '#';
      const d = game.field(game.start);
      for (const spot of [...spots, game.beforeExit()])
        assert.ok(game.at(d, spot) >= 0, `${floor.name} ${x},${y}`);
      game.cells[y][x] = 'D';
    }
  }
});

test('Yuri stands still while watched and approaches once you turn away', () => {
  const game = night(0, 'easy');
  const yuri = game.ghosts[0],
    x = yuri.x;
  for (let i = 0; i < 300; i++) game.update(dt, {});
  assert.equal(yuri.x, x);
  game.update(dt, { turn: Math.PI });
  for (let i = 0; i < 120; i++) game.update(dt, {});
  assert.ok(yuri.x < x - 2);
});

test('Turning around in time stops the grab, ignoring her breath does not', () => {
  for (const turn of [true, false]) {
    let breath = 0;
    const game = night(0, 'normal', 7, (name) => name === 'breath' && breath++);
    Object.assign(game.player, { x: 5.5, y: 7.5, a: 0 });
    Object.assign(game.ghosts[0], { x: 4.6, y: 7.5 });
    for (let i = 0; i < 90; i++) game.update(dt, { back: turn && i === 20 });
    assert.equal(breath, 1);
    assert.equal(game.status, turn ? 'play' : 'caught');
  }
});

test('A blackout moves Yuri closer but can never catch', () => {
  const game = night(0, 'hard');
  game.ghosts[0].x = 5;
  for (let i = 0; i < 60 * 40; i++) game.update(dt, {});
  assert.equal(game.status, 'play');
  assert.ok(game.ghosts[0].x < 4);
});

test('The guard hears running, not standing still, and prefers a ball', () => {
  const game = night(1);
  const guard = game.ghosts[0];
  Object.assign(game.player, { x: 13.5, y: 2.5, a: 0 });
  for (let i = 0; i < 30; i++) game.update(dt, {});
  assert.equal(guard.mode, 'roam');
  for (let i = 0; i < 40; i++) game.update(dt, { y: 1, run: true });
  assert.equal(guard.mode, 'hunt');
  game.update(dt, { throw: true });
  for (let i = 0; i < 90; i++) game.update(dt, {});
  assert.ok(guard.decoy);
  assert.equal(game.balls, 2);
});

test('The child follows light and forgets you in the dark', () => {
  const game = night(2);
  const child = game.ghosts[0];
  Object.assign(child, { x: 15.5, y: 16.5 });
  Object.assign(game.player, { x: 21.5, y: 16.5, a: 0 });
  game.update(dt, {});
  assert.equal(child.mode, 'hunt');
  game.update(dt, { light: true });
  Object.assign(game.player, { x: 25.5, y: 12.5 });
  for (let i = 0; i < 60 * 6; i++) game.update(dt, {});
  assert.equal(child.mode, 'roam');
  assert.equal(game.status, 'play');
});

test('Being caught keeps items, costs a life, and ends the game at zero', () => {
  const game = night(1);
  Object.assign(game.player, { x: game.items[0].x, y: game.items[0].y });
  game.update(dt, {});
  assert.equal(game.got, 1);
  for (const status of ['caught', 'caught', 'over']) {
    game.capture(game.ghosts[0]);
    assert.equal(game.status, status);
    if (status === 'caught') game.reset();
  }
  assert.equal(game.got, 1);
});

test('Every cabinet can be entered, is safe from everybody, and lets you out where you came in', () => {
  for (const [index, floor] of floors.entries())
    for (const [x, y] of floor.hides) {
      assert.equal(floor.map[y][x], '#');
      const game = night(index);
      const front = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([a, b]) => ({ x: x + a + 0.5, y: y + b + 0.5 }))
        .find((p) => '.,'.includes(game.cell(p.x, p.y)));
      assert.ok(front && game.at(game.field(game.start), front) >= 0, `${floor.name} ${x},${y}`);
      Object.assign(game.player, front);
      game.finale = index === 3 && x > 13;
      game.update(dt, { hide: true });
      assert.ok(game.player.hidden);
      for (let i = 0; i < 60 * 30; i++) game.update(dt, { x: 1, y: 1, run: true, turn: 0.01 });
      assert.equal(game.status, 'play');
      game.update(dt, { hide: true });
      assert.ok(!game.player.hidden && game.player.light && game.fits(game.player.x, game.player.y));
      assert.ok(away(game.player, front) < 0.1);
    }
});

test('Yuri leaves a hidden player alone, but a ghost at your back stops you hiding', () => {
  const game = night(0);
  const yuri = game.ghosts[0];
  Object.assign(game.player, { x: 12.5, y: 7.4, a: 0 });
  Object.assign(yuri, { x: 11.6, y: 7.5 });
  game.update(dt, { hide: true });
  assert.equal(game.player.hidden, null);
  yuri.x = 9.5;
  game.update(dt, { hide: true });
  let far = 0;
  for (let i = 0; i < 60 * 12; i++) {
    game.update(dt, {});
    far = Math.max(far, away(yuri, game.player));
  }
  assert.ok(far > 5);
});

test('A careful player can clear every floor on every difficulty', () => {
  for (const level of ['easy', 'normal', 'hard'])
    for (let index = 0; index < 4; index++) {
      let wins = 0;
      const notes = [];
      for (let seed = 1; seed <= 12; seed++) {
        const game = night(index, level, seed * 991);
        const status = play(game);
        if (status === 'clear' || status === 'won') wins++;
        notes.push(status + Math.round(game.time) + 's/' + game.catches);
      }
      if (process.env.SHOW) console.log(level, floors[index].name, wins, notes.join(' '));
      assert.ok(wins >= 6, `${level} ${floors[index].name} ${notes}`);
    }
});
