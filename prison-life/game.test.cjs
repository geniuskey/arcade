const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Escape, blocks, walls, bars, wrap, away, toward } = require('./game.js');

const dt = 1 / 60;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const block = (index, level = 'normal', seed = 7, emit = () => {}) => {
  const game = new Escape(level, emit, seeded(seed));
  game.load(index);
  game.grace = 0;
  return game;
};
const run = (game, seconds, input = {}) => {
  for (let i = 0; i < seconds * 60; i++) game.update(dt, input);
};
// Leave one guard, standing still where the test needs him.
const post = (game, x, y, a) => {
  const g = game.guards.find((g) => g.kind === 'guard');
  game.guards = [g];
  Object.assign(g, { x, y, a, rest: 1e9 });
  return g;
};

// ---------- a patient player ----------
// Stays crouched, keeps out of every beam it can see coming, waits when the way is lit.
function danger(game) {
  const out = new Float32Array(game.w * game.h);
  const mark = (from, range, half, weight) => {
    for (let y = Math.max(0, Math.floor(from.y - range)); y <= Math.min(game.h - 1, from.y + range); y++)
      for (let x = Math.max(0, Math.floor(from.x - range)); x <= Math.min(game.w - 1, from.x + range); x++) {
        const p = { x: x + 0.5, y: y + 0.5 },
          d = away(from, p);
        if (d > range || ((from.key || d > 1.3) && Math.abs(wrap(toward(from, p) - from.a)) > half)) continue;
        if (game.clear(from, p, true)) out[y * game.w + x] += weight;
      }
  };
  for (const g of game.guards) mark(g, g.kind === 'dog' ? 4 : 6.6, 0.8, 1);
  for (const c of game.cameras) if (c.on) mark(c, 6, 0.55, 1);
  for (const l of game.lights) mark({ x: l.x, y: l.y, a: 0 }, 2.2, 4, 1);
  return out;
}
function plan(game, goal) {
  const cost = danger(game),
    p = game.player,
    from = Math.floor(p.y) * game.w + Math.floor(p.x);
  const to = Math.floor(goal.y) * game.w + Math.floor(goal.x);
  const d = new Map([[to, 0]]),
    open = [[0, to]];
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [k, n] = open.pop();
    if (k > d.get(n)) continue;
    for (const step of [1, -1, game.w, -game.w]) {
      const m = n + step;
      if (m < 0 || m >= cost.length || '#KPXHT=%ctb'.includes(game.cells[Math.floor(m / game.w)][m % game.w])) continue;
      const v = k + 1 + cost[n] * 12;
      if (v < (d.get(m) ?? Infinity)) {
        d.set(m, v);
        open.push([v, m]);
      }
    }
  }
  let best = from;
  for (const step of [1, -1, game.w, -game.w])
    if ((d.get(from + step) ?? Infinity) < d.get(best)) best = from + step;
  if (cost[best] && !cost[from]) return from;
  if (cost[from]) {
    const calm = [1, -1, game.w, -game.w].filter((s) => d.has(from + s) && !cost[from + s]);
    if (calm.length && cost[best]) best = from + calm[0];
  }
  return best;
}
function play(game, seconds = 240) {
  let next;
  for (let i = 0; i < seconds * 60 && !['clear', 'won', 'over'].includes(game.status); i++) {
    if (game.status === 'caught') game.reset();
    const p = game.player,
      field = game.field(p),
      job = game.target();
    const input = { crouch: !p.crouch };
    if (job && ['switch', 'cut'].includes(job.type)) {
      input.hold = true;
      game.update(dt, input);
      continue;
    }
    if (job?.type === 'steal' || job?.type === 'openDoor') {
      game.update(dt, { use: true });
      continue;
    }
    if (i % 6 === 0) {
      const keyed = game.guards.filter((g) => g.key).map((g) => {
        for (let r = 1; r > 0.2; r -= 0.2) {
          const at = { x: g.x - Math.cos(g.a) * r, y: g.y - Math.sin(g.a) * r };
          if (game.at(field, at) >= 0) return at;
        }
        return g;
      });
      const goal =
        [...keyed, ...game.items.filter((t) => !t.taken), ...game.switches.filter((s) => !s.done).map((s) => game.beside(s))].sort(
          (a, b) => game.at(field, a) - game.at(field, b),
        )[0] || game.beside(game.exit);
      next = plan(game, goal);
      if (game.open && away(goal, p) < 0.4) next = null;
    }
    const to = next === null ? game.exit : { x: (next % game.w) + 0.5, y: Math.floor(next / game.w) + 0.5 };
    if (away(to, p) > 0.06) {
      // Keep to the middle of the cells to get round the corners.
      let aim = to;
      const flat = Math.abs(to.x - p.x) > Math.abs(to.y - p.y);
      const side = flat ? to.y - p.y : to.x - p.x;
      if (Math.abs(side) > 0.1) aim = flat ? { x: p.x, y: to.y } : { x: to.x, y: p.y };
      const rel = toward(p, aim) - p.a;
      input.x = Math.sin(rel);
      input.y = Math.cos(rel);
    }
    game.update(dt, input);
  }
  return game.status;
}

test('Maps are closed, and every place and patrol can be reached', () => {
  for (const [index, { map, name, hides, guards, need }] of blocks.entries()) {
    const game = block(index);
    assert.ok(map.every((row) => row.length === map[0].length), name);
    map.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (!x || !y || x === game.w - 1 || y === game.h - 1) assert.ok('#XT'.includes(c), `${name} edge ${x},${y}`);
        if (c === 'D') {
          const across = (walls + bars).includes(row[x - 1]) && walls.includes(row[x + 1]);
          const down = walls.includes(map[y - 1][x]) && walls.includes(map[y + 1][x]);
          assert.ok(across !== down, `${name} door ${x},${y}`);
        }
      }),
    );
    const d = game.field(game.start);
    const places = [
      game.beside(game.exit),
      game.evidence,
      ...game.items,
      ...game.switches.map((s) => game.beside(s)),
      ...guards.flatMap((g) => g.path.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }))),
    ];
    for (const p of places) assert.ok(game.at(d, p) >= 0, `${name} ${JSON.stringify(p)}`);
    for (const [x, y] of hides) {
      assert.equal(map[y][x], '#', `${name} locker ${x},${y}`);
      assert.ok(near.some(([a, b]) => d[(y + b) * game.w + x + a] >= 0), `${name} locker ${x},${y}`);
    }
    const jobs = game.guards.filter((g) => g.key).length + game.items.length + game.switches.length;
    assert.equal(jobs, need, name);
  }
});

test('A guard sees what is in front of him, not what is behind', () => {
  for (const [a, seen] of [[Math.PI, true], [0, false]]) {
    const game = block(0);
    post(game, 10.5, 4.5, a);
    Object.assign(game.player, { x: 7.5, y: 4.5 });
    run(game, 0.5);
    assert.equal(game.exposure > 0, seen);
  }
});

test('Crouching behind a crate hides you, standing up does not', () => {
  for (const crouch of [true, false]) {
    const game = block(0);
    post(game, 7.6, 6.5, Math.PI);
    Object.assign(game.player, { x: 3.5, y: 6.5, crouch });
    // Three crates lie between them.
    run(game, 1);
    assert.equal(game.exposure > 0, !crouch);
  }
});

test('Bars stop bodies but not eyes', () => {
  const game = block(0);
  post(game, 5.5, 5.5, -Math.PI / 2);
  Object.assign(game.player, { x: 5.5, y: 2.4 });
  assert.ok(game.sees(game.guards[0]));
  assert.ok(!game.fits(5.5, 3.5));
});

test('Keys come off a belt only from behind, and walking gives you away', () => {
  const game = block(0);
  const g = post(game, 10.5, 9.5, 0);
  Object.assign(game.player, { x: 11.4, y: 9.5 });
  assert.notEqual(game.target()?.type, 'steal');
  Object.assign(game.player, { x: 9.6, y: 9.5, a: 0, crouch: true });
  game.update(dt, { use: true });
  assert.equal(game.got, 1);
  assert.equal(g.key, false);
  game.capture(g);
  game.reset();
  assert.deepEqual(game.guards.map((g) => g.key), [false, true]);

  for (const crouch of [true, false]) {
    const quiet = block(0);
    const g = post(quiet, 10.5, 9.5, 0);
    Object.assign(quiet.player, { x: 7.5, y: 9.5, a: 0, crouch });
    run(quiet, 0.8, { y: 1 });
    assert.equal(g.mode, crouch ? 'patrol' : 'check');
  }
});

test('A coin draws a guard to where it lands', () => {
  const game = block(0);
  const g = post(game, 10, 9.5, 0);
  Object.assign(game.player, { x: 8.5, y: 9.5, a: Math.PI, crouch: true });
  game.update(dt, { throw: true });
  run(game, 1.4);
  assert.equal(g.mode, 'check');
  assert.ok(g.goal.x < 7);
  assert.equal(game.coins, 2);
});

test('A guard loses you once you are out of sight, and a locker keeps you safe', () => {
  const game = block(1);
  const g = post(game, 14.5, 13.5, Math.PI);
  Object.assign(game.player, { x: 10.5, y: 13.4, a: -Math.PI / 2 });
  game.update(dt, { use: true });
  assert.equal(game.player.hidden, null);
  g.a = 0;
  game.update(dt, { use: true });
  assert.ok(game.player.hidden);
  g.rest = 0;
  g.last = { x: 10.5, y: 13.5 };
  game.pursue(g);
  run(game, 20);
  assert.equal(game.status, 'play');
  assert.equal(g.mode, 'patrol');
  game.update(dt, { use: true });
  assert.ok(!game.player.hidden && game.fits(game.player.x, game.player.y));
});

test('A switch takes its lamps and cameras with it and brings a guard', () => {
  const game = block(2);
  Object.assign(game.player, { x: 1.5, y: 14.5 });
  for (const g of game.guards) Object.assign(g, { x: 25.5, y: 4.5 });
  run(game, 1);
  assert.equal(game.got, 0);
  run(game, 2, { hold: true });
  assert.equal(game.got, 1);
  assert.ok(game.cameras.filter((c) => c.zone === 1).every((c) => !c.on));
  assert.ok(game.cameras.some((c) => c.on));
  run(game, 3.2);
  assert.ok(game.guards.some((g) => g.mode === 'check'));
});

test('A searchlight passes over an inmate pressed against a crate', () => {
  for (const crouch of [true, false]) {
    const game = block(3);
    game.guards = [];
    game.sweep = () => {};
    Object.assign(game.lights[0], { x: 9.5, y: 1.5 });
    Object.assign(game.player, { x: 9.5, y: 1.5, crouch });
    run(game, 2);
    assert.equal(game.alarms > 0, !crouch);
  }
});

test('Being caught keeps what you stole, and the last chance ends the game', () => {
  const game = block(1);
  Object.assign(game.player, { x: game.items[0].x, y: game.items[0].y });
  game.update(dt, {});
  assert.equal(game.got, 1);
  for (const status of ['caught', 'caught', 'over']) {
    game.capture(game.guards[0]);
    assert.equal(game.status, status);
    if (status === 'caught') game.reset();
  }
  assert.equal(game.got, 1);
});

test('A patient player can clear every block on every difficulty', () => {
  for (const level of process.env.LEVEL ? [process.env.LEVEL] : ['easy', 'normal', 'hard'])
    for (let index = 0; index < 4; index++) {
      let wins = 0;
      const notes = [];
      for (let seed = 1; seed <= 6; seed++) {
        const game = block(index, level, seed * 991);
        // Start each run at another moment of the patrols and sweeps.
        game.clock = seed * 7;
        for (const g of game.guards) {
          const i = (seed + g.id) % g.path.length;
          Object.assign(g, g.path[i], { next: (i + 1) % g.path.length });
        }
        const status = play(game);
        if (status === 'clear' || status === 'won') wins++;
        notes.push(`${status}${Math.round(game.time)}s/${game.catches}/${game.got}`);
      }
      if (process.env.SHOW) console.log(level, blocks[index].name, wins, notes.join(' '));
      assert.ok(wins >= 3 || process.env.SHOW, `${level} ${blocks[index].name} ${notes}`);
    }
});

test('Cell doors stay shut until used, stay open and can close from either side', () => {
  const game = block(0);
  game.guards = [];
  assert.equal(game.doors.size, 14);
  const p = game.player;
  Object.assign(p, { x: 3.5, y: 12.5 });
  run(game, 0.5, { y: 1 });
  assert.equal(game.door(3, 11).open, 0);
  assert.equal(game.target().type, 'openDoor');
  game.use();
  run(game, 0.4);
  p.y = 11.5;
  assert.equal(game.target(), null);
  p.y = 10.5;
  run(game, 3);
  assert.equal(game.blocked(3, 11), false);
  assert.equal(game.target().type, 'closeDoor');
  game.use();
  run(game, 0.4);
  assert.equal(game.blocked(3, 11), true);
  assert.equal(game.opaque(3, 11), false);
  const inside = { x: 3.5, y: 12.5 };
  assert.ok(game.clear(inside, p));
  assert.ok(game.clear(p, inside, true));
  game.use();
  run(game, 0.4);
  assert.equal(game.blocked(3, 11), false);
});

test('Guards see through cell gates but cannot open or cross them', () => {
  for (const open of [false, true]) {
    const game = block(0);
    const g = post(game, 3.5, 9.5, Math.PI / 2);
    Object.assign(game.player, { x: 3.5, y: 12.5 });
    if (open) game.use();
    assert.ok(game.sees(g));
    run(game, 5);
    assert.equal(g.mode, 'chase');
    assert.ok(g.y >= 10 && g.y < 11);
    assert.equal(game.door(3, 11).open, Number(open));
    assert.equal(game.status, 'play');
  }
});

test('Morning suspends patrols until 18:00 and the clock wraps at midnight', () => {
  const game = block(0);
  game.grace = 100;
  game.time = 12;
  assert.equal(game.minutes, 360);
  assert.ok(game.daytime);
  const g = game.guards[0], x = g.x;
  run(game, 2);
  assert.equal(g.x, x);
  game.time = 156;
  assert.equal(game.minutes, 1080);
  assert.ok(!game.daytime);
  run(game, 1);
  assert.ok(g.x > x);
  game.time = 228;
  assert.equal(game.minutes, 0);
});

test('Each cell starts with one occupant and the companion joins through the neighboring gate', () => {
  const game = block(0);
  game.guards = [];
  const occupants = [game.player, ...game.inmates];
  assert.equal(occupants.length, 14);
  for (const gate of game.doors.values())
    assert.equal(occupants.filter((p) => p.x === gate.x - 1 && Math.abs(p.y - gate.y) === 2).length, 1);
  assert.ok(game.buddy.waiting);
  Object.assign(game.player, { x: 7.5, y: 10.5 });
  game.use();
  run(game, 0.4);
  run(game, 1.6, { y: 1 });
  assert.ok(game.buddy.y < 11);
  assert.ok(away(game.buddy, game.player) < 1.1);
});

test('Dawn ends a chase and guards ignore even face-to-face contact until night', () => {
  const game = block(0);
  const g = post(game, 10.5, 4.5, 0);
  Object.assign(game.player, { x: 10.9, y: 4.5 });
  game.time = 12 - dt / 2;
  game.pursue(g);
  assert.ok(game.chased);
  run(game, 2);
  assert.equal(game.status, 'play');
  assert.equal(game.chased, false);
  assert.equal(g.alert, 0);
  assert.equal(game.danger, 0);
  assert.equal(g.x, 10.5);
  game.time = 156;
  game.update(dt, {});
  assert.equal(game.status, 'caught');
});

test('Sleeping beside a cell bed skips to dawn before or after midnight without changing the record', () => {
  for (const time of [0, 156, 228, 287]) {
    const game = block(0);
    game.time = time;
    game.pursue(game.guards[0]);
    assert.equal(game.target()?.type, 'lie');
    game.use();
    assert.ok(game.player.bed);
    assert.equal(game.target()?.type, 'rise');
    game.update(dt, { sleep: true });
    assert.equal(game.minutes, 360);
    assert.equal(game.time, time + dt);
    assert.ok(game.daytime);
    assert.ok(!game.chased);
    assert.equal(game.player.bed, null);
    assert.equal(game.target()?.type, 'lie');
    run(game, 1);
    assert.equal(game.minutes, 365);
  }
});

test('Sleeping requires a nearby bed and does not replace the door prompt', () => {
  const game = block(0);
  Object.assign(game.player, { x: 3.5, y: 13.5 });
  assert.equal(game.target(), null);
  game.player.y = 12.5;
  assert.equal(game.target()?.type, 'openDoor');
});

test('Resting is separate from sleep and daytime naps do not skip time', () => {
  const game = block(0);
  game.time = 15;
  game.use();
  run(game, 1, { y: 1, sleep: true });
  assert.ok(game.player.bed);
  assert.equal(game.player.y, game.start.y);
  assert.equal(game.minutes, 380);
  game.use();
  assert.equal(game.player.bed, null);
});

test('At night all 13 inmates sleep in separate bunks until the player skips to dawn', () => {
  const game = block(0);
  const beds = game.inmates.map((i) => game.sleepingAt(i));
  assert.equal(new Set(beds.map((b) => b.x + ',' + b.y)).size, 13);
  assert.ok(beds.every((b) => game.cell(b.x, b.y) === 'b'));
  Object.assign(game.player, { x: game.neighbor.x, y: game.neighbor.y });
  assert.equal(game.target(), null);
  Object.assign(game.player, game.start);
  game.use();
  game.sleep();
  assert.equal(game.minutes, 360);
  assert.ok(game.inmates.every((i) => !game.sleepingAt(i)));
});

test('Natural dawn wakes inmates and dusk returns them to bed except a rescued buddy', () => {
  const game = block(0);
  game.time = 12 - dt / 2;
  game.update(dt, {});
  assert.ok(game.inmates.every((i) => !game.sleepingAt(i)));
  game.buddy.waiting = false;
  game.time = 156 - dt / 2;
  game.update(dt, {});
  assert.equal(game.inmates.filter((i) => game.sleepingAt(i)).length, 12);
  assert.equal(game.sleepingAt(game.neighbor), null);
});

test('Inmates open their own gates, eat together at noon and return before lights out', () => {
  const game = block(0);
  game.use();
  game.sleep();
  run(game, 4);
  assert.ok(game.inmates.every((i) => i.stop === 3 && !game.blocked(i.x, i.y)));
  assert.ok(game.buddy.waiting);
  assert.equal(game.door(3, 11).open, 0);
  game.time += 68;
  run(game, 5);
  assert.ok(game.lunch);
  assert.ok(game.inmates.every((i) => i.eating && !game.blocked(i.x, i.y)));
  assert.equal(new Set(game.inmates.map((i) => i.x + ',' + i.y)).size, 13);
  run(game, 12);
  assert.ok(!game.lunch);
  assert.ok(game.inmates.every((i) => i.stop === 3 && !i.eating));
  game.time = 138;
  run(game, 5);
  assert.ok(game.inmates.every((i) => i.stop === 0));
});

test('Each cell has usable furniture without blocking the door or bed', () => {
  const game = block(0);
  assert.equal(game.furniture.length, 42);
  const p = game.player;
  const [toilet, sink, cabinet] = game.furniture.slice(21, 24);
  assert.equal(game.target().type, 'lie');
  assert.ok(game.fits(p.x, p.y));
  assert.ok(!game.fits(toilet.x, toilet.y));
  p.a = toward(p, toilet);
  assert.equal(game.target().type, 'toilet');
  game.use();
  assert.equal(game.target().type, 'flush');
  run(game, 0.3, { y: 1 });
  assert.equal(p.x, game.start.x);
  game.use();
  assert.equal(p.seat, null);
  assert.ok(toilet.runningUntil > game.clock);
  Object.assign(p, { stamina: 0, tired: true, a: toward(p, sink) });
  game.use();
  assert.equal(p.stamina, 1);
  assert.ok(!p.tired);
  p.a = toward(p, cabinet);
  game.use();
  assert.ok(cabinet.open);
  assert.equal(game.coins, 4);
  game.use();
  assert.ok(!cabinet.open);
  game.use();
  assert.equal(game.coins, 4);
});

test('The companion walks outside, joins nearby, steps aside and follows', () => {
  const game = block(0);
  game.guards = [];
  game.time = 12;
  run(game, 4);
  const b = game.buddy, start = b.x;
  run(game, 5);
  assert.ok(b.waiting && Math.abs(b.x - start) > 1);
  Object.assign(game.player, { x: b.x, y: b.y - 0.6, a: 0 });
  run(game, 1.5);
  assert.ok(!b.waiting && game.fits(b.x, b.y));
  assert.ok(Math.abs(b.y - game.player.y) > 0.8);
  const x = b.x;
  run(game, 2, { y: 1 });
  assert.ok(b.x > x + 2);
});

test('A flush brings a guard to the gate and back to patrol without chasing the occupant', () => {
  const game = block(0);
  const g = post(game, 5.5, 10.5, Math.PI);
  const toilet = game.furniture.find((f) => f.kind === 'toilet' && f.gate.x === 3.5 && f.gate.y === 11.5);
  game.player.a = toward(game.player, toilet);
  game.use();
  game.use();
  assert.equal(g.mode, 'check');
  assert.deepEqual(g.goal, { x: 3.5, y: 10.5 });
  run(game, 1.6);
  assert.ok(away(g, g.goal) < 0.05);
  assert.equal(g.alert, 0);
  run(game, 4);
  assert.equal(g.mode, 'patrol');
  assert.ok(away(g, toilet.gate) > 2.5);
  assert.equal(g.flushVisit, null);
  assert.equal(game.alarms, 0);
  assert.equal(game.catches, 0);
});

test('Lunch is served at cell block tables once per day and restores stamina', () => {
  const game = block(0);
  const p = game.player;
  const table = game.tables[0];
  game.guards = [];
  assert.equal(game.tables.length, 8);
  game.time = 84;
  assert.ok(game.lunch);
  assert.notEqual(game.target()?.type, 'eat');
  Object.assign(p, { x: table.x, y: table.y - 1, tired: true, stamina: 0 });
  assert.equal(game.target().type, 'eat');
  game.update(dt, { use: true });
  assert.ok(p.meal > 0);
  run(game, 1, { x: 1 });
  assert.equal(p.x, table.x);
  run(game, 0.7);
  assert.equal(p.meal, 0);
  assert.equal(p.stamina, 1);
  assert.ok(!p.tired && !game.serving);
  game.time = 84 + 288;
  assert.equal(game.target().type, 'eat');
  game.time += 12;
  assert.ok(!game.serving);
  assert.notEqual(game.target()?.type, 'eat');
});

test('A guard tracks a separated buddy, returns them to their cell and allows rescue', () => {
  const game = block(0);
  const g = post(game, 10.5, 10.5, Math.PI);
  const b = game.buddy;
  Object.assign(b, { x: 8.5, y: 10.5, waiting: false });
  const lives = game.lives;
  for (let n = 0; n < 240 && !b.detained; n++) game.guard(g, dt);
  assert.ok(b.detained);
  assert.equal(game.status, 'play');
  assert.equal(game.lives, lives);
  assert.equal(game.catches, 0);
  assert.equal(g.mode, 'patrol');
  assert.equal(b.x, 6.5);
  Object.assign(game.player, { x: 7.5, y: 10.5 });
  assert.equal(game.target()?.type, 'rescue');
  game.use();
  run(game, 1.5);
  assert.ok(!b.waiting && !b.detained && b.y < 11);
});

test('Daytime guards leave companions alone, and an unjoined inmate is safe at night', () => {
  const game = block(0);
  const g = post(game, 5.99, 13.5, 0);
  game.guard(g, dt);
  assert.ok(!game.buddy.detained);
  game.time = 12;
  game.buddy.waiting = false;
  game.guard(g, dt);
  assert.ok(!game.buddy.detained);
});

test('A captured companion in later blocks can be recovered at the entrance', () => {
  const game = block(2);
  const b = game.buddy;
  game.update(dt, { crouch: true });
  assert.ok(b.crouch);
  game.captureBuddy();
  assert.ok(b.detained);
  assert.equal(game.target()?.type, 'rescue');
  game.use();
  assert.ok(!b.detained && !b.waiting);
  assert.ok(b.safeUntil > game.clock);
});

test('Door sound events follow motion and stops, including automatic closure', () => {
  const heard = [];
  const game = block(0, 'normal', 7, (name, data) => {
    if (name === 'door' || name === 'doorStop') heard.push([name, data.opening]);
  });
  game.guards = [];
  Object.assign(game.player, { x: 3.5, y: 12.5 });
  for (let i = 0; i < 2; i++) {
    game.use();
    run(game, 0.5);
  }
  game.openDoor(game.door(7, 11));
  run(game, 2);
  const cycle = [['door', true], ['doorStop', true], ['door', false], ['doorStop', false]];
  assert.deepEqual(heard, [...cycle, ...cycle]);
});

test('Bed and toilet allow looking around but no movement or jumping', () => {
  const game = block(0);
  const p = game.player;
  for (const mode of ['bed', 'seat']) {
    if (mode === 'seat') p.a = toward(p, game.furniture[21]);
    game.use();
    assert.ok(p[mode]);
    const a = p.a;
    game.update(dt, { turn: 0.7, y: 1, jump: true });
    assert.notEqual(p.a, a);
    assert.equal(p.y, game.start.y);
    assert.equal(p.z, 0);
    game.use();
  }
});

test('Jump lands on a crate, drops to the floor and does not cross a closed gate', () => {
  const events = [];
  const game = block(0, 'normal', 7, (name) => events.push(name));
  game.guards = [];
  const p = game.player;
  Object.assign(p, { x: 5.5, y: 5.4, a: Math.PI / 2 });
  game.update(dt, { jump: true });
  run(game, 0.25, { y: 1, run: true });
  assert.ok(p.z > 0.48);
  game.update(dt, { jump: true });
  run(game, 0.9, { y: 1, run: true });
  assert.ok(p.y > 7 && p.z === 0);
  assert.deepEqual(events.filter((e) => ['jump', 'land'].includes(e)), ['jump', 'land', 'land']);
  Object.assign(p, { x: 3.5, y: 12.5, a: -Math.PI / 2 });
  game.update(dt, { jump: true });
  run(game, 1, { y: 1 });
  assert.ok(p.y > 12);
});

test('A night coin hit incapacitates a guard through noises and resets until dawn', () => {
  const game = block(0);
  const g = post(game, 7.5, 4.5, 0);
  Object.assign(game.player, { x: 4.5, y: 4.5, a: 0 });
  game.update(dt, { throw: true });
  run(game, 0.5);
  assert.equal(g.mode, 'down');
  assert.equal(game.coin, null);
  game.noise(game.player, 9);
  assert.equal(g.mode, 'down');
  assert.equal(game.sees(g), false);
  game.reset();
  assert.equal(game.guards[0].mode, 'down');
  game.use();
  game.sleep();
  assert.equal(game.guards[0].mode, 'patrol');
});

test('Multiple thrown coins stay on the floor and can be retrieved exactly once', () => {
  const game = block(0);
  game.guards = [];
  Object.assign(game.player, { x: 10.5, y: 4.5, a: 0 });
  for (const a of [0, Math.PI]) {
    game.player.a = a;
    game.update(dt, { throw: true });
    run(game, 6);
  }
  assert.equal(game.coins, 1);
  assert.equal(game.droppedCoins.length, 2);
  for (const coin of [...game.droppedCoins]) {
    Object.assign(game.player, coin);
    game.update(dt, {});
    game.update(dt, {});
  }
  assert.equal(game.coins, 3);
  assert.equal(game.droppedCoins.length, 0);
});

test('A coin hitting a guard can be picked up without waking the guard', () => {
  const game = block(0);
  const g = post(game, 7.5, 4.5, 0);
  Object.assign(game.player, { x: 4.5, y: 4.5, a: 0 });
  game.update(dt, { throw: true });
  run(game, 0.6);
  assert.equal(game.droppedCoins.length, 1);
  run(game, 1.2, { y: 1 });
  assert.equal(game.coins, 3);
  assert.equal(g.mode, 'down');
  assert.equal(game.droppedCoins.length, 0);
});

test('A crate hides the player, allows peeking and returns them to their starting side', () => {
  const game = block(0);
  const p = game.player;
  Object.assign(p, { x: 5.5, y: 5.5, a: Math.PI / 2 });
  const g = post(game, 5.5, 4.1, Math.PI / 2);
  assert.equal(game.target().spot.kind, 'crate');
  game.use();
  assert.equal(p.hidden, null);
  g.a = -Math.PI / 2;
  game.use();
  assert.equal(p.hidden.kind, 'crate');
  assert.equal(game.cell(p.x, p.y), 'c');
  g.a = Math.PI / 2;
  const facing = p.a;
  run(game, 1, { turn: 0.1, jump: true, y: 1 });
  assert.equal(game.sees(g), false);
  assert.notEqual(p.a, facing);
  assert.equal(p.z, 0);
  game.use();
  assert.equal(p.hidden, null);
  assert.equal(p.x, 5.5);
  assert.equal(p.y, 5.5);
  assert.ok(game.fits(p.x, p.y));
});

test('both endings lead to a safe living room with a single birthday wish', () => {
  for (const papers of [0, 4]) {
    const events = [];
    const game = block(blocks.length - 1, 'normal', 7, e => events.push(e));
    game.time = 123;
    game.papers = papers;
    game.leave();
    assert.equal(game.status, 'won');
    game.enterHome();
    game.update(dt, { use: true });
    assert.ok(game.cake.lit);
    run(game, 2, { y: 1, use: true, throw: true });
    assert.ok(game.player.y < 5 && game.player.y > 4);
    assert.equal(events.filter(e => e === 'wish').length, 1);
    assert.equal(game.guards.length, 0);
    assert.equal(game.coin, null);
    assert.equal(game.time, 123);
    assert.equal(game.papers, papers);
  }
});

test('dog stops chasing at dawn, ignores noise and proximity until noon', () => {
  const game = block(1);
  const dog = game.guards.find(g => g.kind === 'dog');
  game.time = 11.99;
  Object.assign(dog, { mode: 'chase', quarry: game.buddy, alert: 1 });
  Object.assign(game.player, { x: dog.x, y: dog.y });
  game.update(dt, {});
  game.noise(game.player, 10);
  run(game, 1);
  assert.ok(game.sleepingDog(dog));
  assert.equal(dog.mode, 'patrol');
  assert.equal(dog.moved, 0);
  assert.equal(game.status, 'play');
  game.time = 84;
  assert.ok(!game.sleepingDog(dog));
  game.update(dt, {});
  assert.notEqual(game.status, 'play');
});

test('walk through the front door both ways without resetting the birthday or escape time', () => {
  for (const lit of [true, false]) {
    const events = [];
    const game = block(3, 'normal', 7, e => events.push(e));
    game.time = 103;
    game.enterHome();
    game.cake.lit = lit;
    run(game, 2, { x: -1, y: 0.32 });
    assert.equal(game.homeAction, 'outside');
    game.update(dt, { use: true });
    assert.ok(game.block.outdoor);
    assert.equal(game.homeAction, '');
    run(game, 1, { y: 1 });
    assert.ok(game.player.y < 15);
    run(game, 2, { y: -1 });
    assert.equal(game.homeAction, 'inside');
    game.update(dt, { use: true });
    assert.equal(game.block.outdoor, false);
    assert.equal(game.homeAction, '');
    assert.equal(game.cake.lit, lit);
    assert.equal(game.time, 103);
    assert.equal(events.filter(e => e === 'frontDoor').length, 2);
  }
});

test('garden gate leads to the village and gifts survive the walk home', () => {
  const game = block(3);
  game.enterHome();
  game.loadHome(true);
  const use = action => {
    assert.equal(game.homeAction, action);
    game.update(dt, { use: true });
  };
  run(game, 9, { y: 1 });
  use('village');
  assert.ok(game.block.village);
  assert.equal(game.homeAction, '');
  for (const shop of game.block.shops) {
    Object.assign(game.player, { x: shop.x, y: shop.y + 1 });
    assert.ok(game.fits(game.player.x, game.player.y));
    use('enterShop');
    assert.equal(game.block.shop, shop);
    run(game, 1.4, {y:1});
    assert.equal(game.homeAction, 'counter');
    if (['bread','bouquet'].includes(shop.action)) use('counter');
    run(game, 2, {y:-1});
    use('leaveShop');
    assert.equal(game.player.x, shop.x);
    assert.equal(game.player.y, shop.y + 2);
  }
  Object.assign(game.player, game.start, {a:-Math.PI/2});
  run(game, 1, { y: -1 });
  use('yard');
  assert.ok(!game.block.village && game.block.outdoor);
  run(game, 9, { y: 1 });
  use('inside');
  assert.ok(!game.block.outdoor);
  assert.equal(game.gifts.size, 2);
  assert.ok(game.cake.lit);
});

test('all sixteen rooms connect to the stairs and the birthday stays downstairs', () => {
  const game = block(3);
  game.enterHome();
  game.gifts.add('bread');
  for (const floor of [1, 2]) {
    assert.equal(game.block.floor, floor);
    const queue = [[6, 5]], seen = new Set(['6,5']), names = new Set();
    for (const [x, y] of queue) {
      Object.assign(game.player, { x: x + 0.5, y: y + 0.5 });
      names.add(game.roomName);
      if (floor === 2) assert.ok(!['wish', 'outside'].includes(game.homeAction));
      for (const [dx, dy] of near) {
        const a = x + dx, b = y + dy, key = [a,b].join(',');
        if (!seen.has(key) && game.fits(a + 0.5, b + 0.5)) {
          seen.add(key);
          queue.push([a,b]);
        }
      }
    }
    assert.equal(names.size, 9);
    assert.ok(seen.has('7,5'));
    assert.ok(seen.has('4,6'));
    Object.assign(game.player, { x: 7.5, y: 5.5 });
    assert.equal(game.homeAction, floor === 1 ? 'upstairs' : 'downstairs');
    game.update(dt, { use: true });
    assert.equal(game.homeAction, '');
  }
  assert.equal(game.block.floor, 1);
  assert.ok(game.gifts.has('bread') && game.cake.lit);
});

test('home furniture, sleep, arcade and garden benches', () => {
  const events = [];
  const g = block(3, 'normal', 7, (name, data) => events.push([name, data?.action]));
  g.enterHome();
  const use = (x, y, action, a = -Math.PI / 2) => {
    Object.assign(g.player, {x, y, a});
    assert.equal(g.homeAction, action);
    g.update(dt, {use:true});
  };
  use(1.5, 2.5, 'drawer');
  assert.equal(g.drawers.size, 1);
  use(1.5, 2.5, 'drawer');
  assert.equal(g.drawers.size, 0);
  use(20.5, 16.5, 'piano');
  g.loadHome(false, false, 2);
  use(14.5, 3.5, 'bed');
  assert.ok(g.player.bed);
  g.update(dt, {turn:0.5});
  assert.notEqual(g.player.a, Math.PI / 2);
  g.update(dt, {sleep:true});
  assert.equal(g.houseMinutes, 1860);
  assert.equal(g.player.bed, null);
  use(2.5, 16.5, 'game', Math.PI / 2);
  assert.deepEqual(events.at(-1), ['furnishing','game']);
  g.loadHome(true);
  use(4.5, 7.5, 'sit');
  assert.ok(g.player.seat);
  g.update(dt, {use:true});
  assert.equal(g.player.seat, null);
  use(8.5, 10.5, 'fountain');
});

test('village sidewalks stay clear and every shop connects to the garden gate', () => {
  const game = block(3);
  game.enterHome();
  game.loadHome(true, true);
  const queue = [[24, 42]], seen = new Set(['24,42']);
  for (const [x, y] of queue) for (const [dx, dy] of near) {
    const a = x + dx, b = y + dy, key = [a,b].join(',');
    if (!seen.has(key) && game.fits(a + 0.5, b + 0.5)) {
      queue.push([a,b]);
      seen.add(key);
    }
  }
  for (const shop of game.block.shops) assert.ok(seen.has([shop.x-0.5,shop.y+0.5].join(',')));
  assert.equal(game.locals.length, 32);
  for (let i = 0; i < 600; i++) {
    game.walkTown(0.1);
    for (const p of game.locals) assert.ok(game.fits(p.x,p.y));
  }
  assert.ok(game.locals.every(p => p.steps > 30));
});

test('shop theft is separate from normal interaction and arrest ends the chase', () => {
  const events = [];
  const game = block(3, 'normal', 7, e => events.push(e));
  game.enterHome();
  game.update(dt, {crime:true});
  assert.equal(game.wanted,null);
  game.loadHome(true,true);
  const shop = game.block.shops[13];
  Object.assign(game.player,{x:shop.x,y:shop.y+1});
  game.update(dt,{use:true});
  run(game,1.4,{y:1});
  game.update(dt,{use:true});
  assert.equal(game.wanted,null);
  assert.ok(game.gifts.has('bread'));
  game.update(dt,{crime:true});
  assert.equal(game.loot,50);
  assert.equal(game.crimeTarget,null);
  run(game,9);
  assert.equal(game.status,'arrested');
  assert.equal(game.loot,0);
  assert.equal(events.filter(e=>e==='arrested').length,1);
});

test('leaving a shop keeps the alert and dispatches police to the street', () => {
  const game = block(3);
  game.enterHome();
  game.loadHome(true,true);
  const shop = game.block.shops[2];
  Object.assign(game.player,{x:shop.x,y:shop.y+1});
  game.update(dt,{use:true});
  run(game,1.4,{y:1});
  game.update(dt,{crime:true});
  run(game,2,{y:-1});
  game.update(dt,{use:true});
  assert.ok(game.block.village);
  assert.ok(game.wanted.officers.length);
  assert.equal(game.homeAction,'');
  run(game,6);
  assert.equal(game.status,'arrested');
});

test('pickpocketing a resident once and evading police', () => {
  const game = block(3);
  game.enterHome();
  game.loadHome(true,true);
  const person = game.locals[0];
  Object.assign(game.player, {x:person.x,y:person.y+1,a:-Math.PI/2});
  game.update(dt,{crime:true});
  assert.equal(game.loot,20);
  assert.ok(game.wanted.officers.length);
  game.update(dt,{crime:true});
  assert.equal(game.loot,20);
  Object.assign(game.player, game.start);
  run(game,6.2);
  assert.equal(game.wanted,null);
  assert.equal(game.loot,20);
  Object.assign(game.player, {x:person.x,y:person.y+1,a:-Math.PI/2});
  assert.equal(game.crimeTarget,null);
});

test('stolen coins pay for goods only at the counter after the pursuit ends', () => {
  const g = block(3);
  g.enterHome();
  g.loadHome(true,true);
  const bakery = g.block.shops[13];
  const person = g.locals[0];
  Object.assign(g.player, {x:person.x,y:person.y+1,a:-Math.PI/2});
  g.update(dt,{crime:true});
  assert.equal(g.loot,20);
  assert.equal(g.canOpenBag,false);
  Object.assign(g.player,g.start);
  run(g,6.2);
  assert.equal(g.buy(),false);
  Object.assign(g.player,{x:bakery.x,y:bakery.y+1,a:-Math.PI/2});
  g.update(dt,{use:true});
  assert.equal(g.buy(),false);
  run(g,1.4,{y:1});
  assert.ok(g.buy() && g.buy());
  assert.equal(g.loot,10);
  assert.equal(g.bag.get('bread').count,2);
  run(g,2,{y:-1});
  g.update(dt,{use:true});
  g.player.stamina = 0.2;
  assert.ok(g.usePurchase('bread'));
  assert.equal(g.player.stamina,1);
  assert.equal(g.bag.get('bread').count,1);
  assert.equal(g.usePurchase('bread'),false);
  run(g,2);
  assert.ok(g.usePurchase('bread'));
  assert.ok(!g.bag.has('bread'));
});

test('insufficient money and duplicate equipment never debit the wallet', () => {
  const g = block(3);
  g.enterHome();
  g.loadHome(true,true);
  const arcade = g.block.shops[9];
  Object.assign(g.player,{x:arcade.x,y:arcade.y+1,a:-Math.PI/2});
  g.update(dt,{use:true});
  run(g,1.4,{y:1});
  assert.equal(g.buy(),false);
  assert.equal(g.loot,0);
  g.loot=100;
  assert.ok(g.buy());
  assert.ok(!g.buy());
  assert.equal(g.loot,60);
  assert.ok(g.usePurchase('game') && g.usePurchase('game'));
});

test('garage, driving, braking, parking and reboarding on village roads', () => {
  const g = block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:12.5,y:41});
  assert.equal(g.homeAction,'ride');
  g.update(dt,{use:true});
  assert.equal(g.homeAction,'park');
  assert.ok(!g.canOpenBag);
  run(g,1.8,{y:1});
  assert.ok(g.car.y < 35 && g.car.speed > 6);
  run(g,0.5,{run:true});
  assert.equal(g.car.speed,0);
  const parked = {...g.car};
  g.update(dt,{use:true});
  assert.equal(g.homeAction,'ride');
  assert.ok(!g.player.driving);
  g.update(dt,{use:true});
  assert.equal(g.player.y,parked.y);
  run(g,0.8,{x:1});
  assert.ok(g.car.a > -0.2);
  run(g,2,{y:1});
  assert.ok(g.block.roads[Math.floor(g.player.y)][Math.floor(g.player.x)]);
});

test('sidewalk driving knocks down residents and pursuing officers, but walls stop the car', () => {
  const g = block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.car,{x:18.5,y:42.5,a:0});
  Object.assign(g.player,{x:18.5,y:42.5});
  g.update(dt,{use:true});
  const local = g.locals[0];
  Object.assign(local,{x:20,y:42.5,wait:2});
  run(g,0.6,{y:1});
  assert.ok(local.down > 0 && g.wanted);
  assert.ok(!g.block.roads[42][19]);
  const officer = g.wanted.officers[0];
  Object.assign(officer,{x:21,y:42.5});
  run(g,0.4,{y:1});
  assert.ok(officer.down > 0);
  assert.equal(g.status,'play');
  assert.ok(g.car.x > 21);
  g.car.a = Math.PI/2;
  run(g,0.9,{y:1});
  assert.equal(g.car.speed,0);
  assert.ok(g.car.y < 44);
  g.walkTown(9);
  assert.ok(local.down <= 0);
});

test('police cannot arrest a stopped driver until the driver exits', () => {
  const g = block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:12.5,y:41});
  g.update(dt,{use:true});
  const officer = {x:g.car.x+0.4,y:g.car.y,a:Math.PI,moved:0};
  g.wanted = {hidden:0, delay:0, officers:[officer], refresh:0};
  g.loot = 50;
  run(g,1);
  assert.equal(g.status,'play');
  assert.equal(g.loot,50);
  assert.ok(g.wanted && g.player.driving);
  g.update(dt,{use:true});
  assert.ok(!g.player.driving);
  run(g,1);
  assert.equal(g.status,'arrested');
});

test('ramming every storefront opens its footprint and persists on return', () => {
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  g.player.driving=true;
  g.block.traffic=[]; // Isolate building collisions from passing cars.
  for (const shop of g.block.shops) {
    Object.assign(g.car,{x:shop.x,y:shop.y+3,a:-Math.PI/2,speed:6});
    run(g,0.7,{y:1});
    assert.ok(g.block.ruins.has(shop));
    assert.ok(g.car.y<shop.y);
    assert.ok(g.wanted);
  }
  assert.equal(g.block.buildings.size,0);
  g.loadHome(true);
  g.loadHome(true,true);
  for (const shop of g.block.shops) {
    Object.assign(g.player,{x:shop.x,y:shop.y+1});
    assert.ok(!g.nearbyShop);
    assert.ok(!g.blocked(shop.x,shop.y));
  }
});

test('car smashes fountains, garage and street props while preserving village limits', () => {
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  g.player.driving=true;
  for(const item of [...g.block.plazas,...g.block.props,{x:10.5,y:42.5}]){
    Object.assign(g.car,{x:item.x,y:item.y+0.58,a:-Math.PI/2,speed:5});
    g.update(dt,{y:1});
    assert.ok(!g.blocked(item.x,item.y));
    if(item.kind) assert.ok(item.broken);
  }
  assert.ok(g.block.ruins.has(g.block.garage));
  assert.ok(g.blocked(12.5,44.5));
  assert.ok(g.bursts.length);
});

test('three northbound roads allow endless travel, braking and a return to the same entrance', () => {
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  for(const x of [12.5,24.5,36.5]){
    Object.assign(g.car,{x,y:6,a:-Math.PI/2});
    Object.assign(g.player,{x,y:6,driving:true});
    run(g,2,{y:1});
    assert.equal(g.highway.exitX,x);
    assert.equal(g.homeAction,'returnTown');
    g.highway.traffic=[]; // Exercise uninterrupted top speed independently of traffic.
    run(g,25,{x:1,y:1});
    assert.equal(g.car.speed,30);
    assert.ok(g.highway.meters>1000 && g.highway.offset<=4.7);
    g.highway.meters=1000000;
    run(g,1,{x:-1,y:1});
    assert.ok(g.highway.meters>1000049 && g.highway.offset<0);
    run(g,2,{run:true});
    assert.equal(g.car.speed,0);
    g.update(dt,{use:true});
    assert.equal(g.highway,null);
    assert.equal(g.car.x,x);
    assert.equal(g.homeAction,'park');
    run(g,0.5,{y:1});
    assert.ok(g.player.y>2.5);
  }
});

test('highway traffic moves, can be overtaken and breaks on impact, with automatic repair', () => {
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  g.player.driving=true;
  g.enterHighway(24.5);
  const road=g.highway;
  assert.equal(road.traffic.length,12);
  const car=road.traffic[4];
  road.traffic=[car];
  run(g,0.5);
  assert.ok(car.gap>36);
  g.car.speed=30;
  road.offset=3.7;
  car.gap=5;
  run(g,0.4,{y:1});
  assert.ok(car.gap<0 && !car.broken);
  road.offset=0;
  assert.ok(!g.wanted);
  let chase;
  for(let i=1;i<=3;i++){
    Object.assign(car,{gap:4.4,broken:false});
    g.car.speed=30;
    g.update(dt,{y:1});
    assert.ok(car.broken && g.car.speed<12);
    assert.ok(g.wanted && road.patrols[0]);
    if (i===1) chase=road.patrols[0];
    assert.equal(road.patrols[0],chase);
    assert.equal(road.patrols.length,i);
    assert.equal(road.damage,i);
    run(g,0.15,{y:1});
    assert.equal(road.damage,i);
  }
  assert.equal(g.car.speed,0);
  run(g,3.1,{y:1});
  assert.equal(road.damage,0);
  assert.ok(g.car.speed>0);
  car.gap=330;
  g.update(dt,{});
  assert.ok(!car.broken && car.gap<0);
});

test('village traffic turns on roads and gives way to pedestrians', () => {
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  const cars=g.block.traffic;
  assert.equal(cars.length,12);
  const first=cars[0], start={...first};
  g.locals=[{x:first.x+0.9,y:first.y,wait:2}];
  run(g,0.5);
  assert.equal(away(first,start),0);
  g.locals=[];
  const turns=new Set();
  for (let i=0;i<60*24;i++){
    g.update(dt,{});
    for (const car of cars){
      assert.ok(g.block.roads[Math.floor(car.y)][Math.floor(car.x)]);
      if (car.next===9 || car.next===27) turns.add(car);
    }
  }
  assert.equal(turns.size,cars.length);
});

test('village crash breaks the other car, damages ours and respawns traffic away from us', () => {
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  const other=g.block.traffic[0];
  g.block.traffic=[other];
  Object.assign(g.car,{x:other.x-1.56,y:other.y,a:0,speed:6});
  Object.assign(g.player,{x:g.car.x,y:g.car.y,driving:true});
  g.update(dt,{y:1});
  assert.ok(other.respawn>0 && g.car.speed<3);
  assert.ok(g.wanted.patrols[0] && g.wanted.officers.length);
  assert.equal(g.car.damage,1);
  assert.ok(g.bursts.length);
  run(g,10.1,{run:true});
  assert.equal(other.respawn,0);
  assert.ok(away(g.player,other)>7);
});

test('town straight reaches highway speed, brakes and stops at the outer wall', () => {
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  g.block.traffic=[];
  g.locals=[];
  Object.assign(g.player,{x:12.5,y:41});
  g.update(dt,{use:true});
  run(g,2.4,{y:1});
  assert.equal(g.highway,null);
  assert.equal(g.car.speed*6,180);
  run(g,0.7,{run:true});
  assert.equal(g.car.speed,0);
  assert.ok(g.car.y>2);
  g.car.a=Math.PI/2;
  run(g,3,{y:1});
  assert.ok(g.car.y<44);
  assert.equal(g.car.speed,0);
});

test('a car hitting the player on foot stops and police arrest its driver only', () => {
  const events=[];
  const g=block(3,'normal',7,name=>events.push(name));
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:23.7,y:16.5,a:-Math.PI/2});
  Object.assign(g.block.traffic[0],{x:23.7,y:13,a:Math.PI/2,next:9});
  g.loot=45;
  const car=g.block.traffic[0];
  run(g,1.5);
  assert.ok(car.incident && !car.incident.arrested);
  const at={...car}, fallen={...g.player};
  assert.ok(g.player.down>0 && !g.canOpenBag);
  run(g,2.4,{y:1,jump:true,use:true,crime:true});
  assert.equal(away(g.player,fallen),0);
  assert.ok(g.player.down>0 && !g.player.airborne);
  assert.equal(away(at,car),0);
  assert.ok(car.incident.arrested);
  assert.equal(g.status,'play');
  assert.equal(g.loot,45);
  assert.equal(g.wanted,null);
  run(g,3);
  assert.ok(car.respawn>0 && !car.incident);
  assert.ok(g.ambulance.arrived);
  run(g,1);
  assert.ok(g.block.hospital && !g.ambulance);
  assert.equal(g.homeAction,'');
  run(g,3);
  assert.equal(g.homeAction,'getUp');
  g.update(dt,{use:true});
  assert.ok(!g.player.inTreatment && g.block.hospital);
  assert.equal(g.homeAction,'');
  run(g,6,{y:1});
  assert.equal(g.homeAction,'discharge');
  g.update(dt,{use:true});
  assert.ok(g.block.village && !g.player.down);
  assert.equal(g.loot,45);
  assert.equal(events.filter(e=>e==='ambulanceArrived').length,1);
  run(g,0.2,{y:-1});
  assert.ok(away(g.player,fallen)>0.1);
  assert.equal(events.filter(e=>e==='driverArrested').length,1);
});

test('tunnels repeat after the exit and a bus has a longer collision footprint',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  g.enterHighway(12.5);
  const road=g.highway;
  for(const base of [0,900,900000]){
    road.meters=base+199;
    assert.equal(g.tunnel.start,1);
    road.meters++;
    assert.ok(g.tunnel.inside);
    assert.equal(g.tunnel.end,300);
    road.meters+=300;
    assert.ok(!g.tunnel.inside);
    assert.equal(g.tunnel.start,600);
  }
  const bus=road.traffic.find(c=>c.bus);
  assert.ok(bus);
  road.offset=bus.offset;
  bus.gap=7.4;
  g.car.speed=30;
  g.driveHighway(dt,{y:1});
  assert.ok(bus.broken && road.impact.bus);
  assert.ok(g.wanted && road.patrols[0]);
  assert.equal(road.damage,1);
});

test('hospital rounds stay clear of equipment and each device can be operated',()=>{
  const g=block(3);
  g.enterHome();
  g.admitHospital();
  assert.equal(g.block.people.length,7);
  for(let i=0;i<60*45;i++){
    g.update(dt,{});
    for(const person of g.block.people) assert.ok(g.fits(person.x,person.y));
  }
  for(const person of g.block.people) assert.ok(person.steps>10);
  g.update(dt,{use:true});
  for(const device of g.furniture){
    const at=near.map(([x,y])=>({x:device.x+x*.8,y:device.y+y*.8})).find(p=>g.fits(p.x,p.y));
    assert.ok(at);
    Object.assign(g.player,at,{a:toward(at,device)});
    assert.equal(g.homeAction,'equipment');
    g.update(dt,{use:true});
    assert.ok(device.active);
  }
});

test('a wanted driver is pursued on the highway until outrunning the patrol or returning to town',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  g.player.driving=true;
  g.enterHighway(24.5);
  assert.ok(!g.highway.patrols[0]);
  g.update(dt,{use:true});
  g.wanted={hidden:5,delay:0,officers:[],refresh:0};
  g.enterHighway(24.5);
  run(g,7,{run:true});
  assert.ok(g.wanted && g.highway.patrols[0].gap<10);
  assert.equal(g.status,'play');
  g.update(dt,{use:true});
  assert.ok(g.wanted.officers.length);
  g.enterHighway(24.5);
  g.highway.traffic=[];
  run(g,1,{y:1,x:1});
  assert.ok(g.highway.patrols[0].offset>0);
  run(g,11,{y:1});
  assert.equal(g.wanted,null);
  assert.equal(g.highway.patrols.length,0);
});

test('town patrol routes around shops and resumes after a highway round trip',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.car,{x:6.5,y:8.5});
  Object.assign(g.player,{x:6.5,y:8.5,driving:true});
  g.wanted={hidden:0,delay:0,officers:[],refresh:0};
  g.dispatch();
  const cop=g.wanted.patrols[0];
  assert.ok(cop);
  Object.assign(cop,{x:6.5,y:2.5});
  g.aim(cop,g.player);
  for(let i=0;i<240;i++){
    g.update(dt,{});
    assert.ok(!g.blocked(cop.x,cop.y));
  }
  assert.ok(away(cop,g.player)<3);
  assert.equal(g.status,'play');
  g.enterHighway(24.5);
  assert.ok(g.highway.patrols[0]);
  g.update(dt,{use:true});
  assert.ok(g.wanted.patrols[0] && g.wanted.patrols[0]!==cop);
  const distance=away(g.wanted.patrols[0],g.player);
  run(g,.75);
  assert.ok(away(g.wanted.patrols[0],g.player)<distance);
});

test('ramming the town patrol destroys only its car and damages the player once',()=>{
  const events=[];
  const g=block(3,'normal',7,name=>events.push(name));
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.car,{x:24.5,y:9.5});
  Object.assign(g.player,{x:24.5,y:9.5,a:g.car.a,driving:true});
  g.wanted={hidden:0,delay:0,officers:[],refresh:0};
  g.dispatch();
  const patrol=g.wanted.patrols[0];
  Object.assign(patrol,{x:24.5,y:4.5,a:Math.PI/2});
  g.aim(patrol,g.player);
  run(g,1.5);
  assert.equal(g.wanted.patrols[0],patrol);
  run(g,.7,{y:1});
  assert.equal(g.wanted.patrols.length,0);
  assert.ok(g.wanted.officers.length && g.bursts.length);
  assert.equal(g.car.damage,1);
  assert.equal(events.filter(e=>e==='patrolCrash').length,1);
  assert.equal(g.status,'play');
});

test('vehicle destruction escalates to five police cars across roads, then resets',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.car,{x:24.5,y:23.5});
  Object.assign(g.player,{x:24.5,y:23.5,driving:true});
  for(let i=1;i<=7;i++){
    g.reportVehicleDamage();
    const cars=g.wanted.patrols;
    assert.equal(cars.length,Math.min(5,i));
    for(const c of cars) assert.ok(cars.every(o=>o===c || away(o,c)>=2.5));
  }
  const cop=g.wanted.patrols[0];
  Object.assign(cop,{x:g.car.x,y:g.car.y-1});
  g.car.speed=8;
  g.hitTraffic(cop);
  assert.equal(g.wanted.patrols.length,4);
  assert.ok(!g.wanted.patrols.includes(cop));
  g.enterHighway(24.5);
  assert.equal(g.highway.patrols.length,5);
  g.update(dt,{use:true});
  assert.equal(g.wanted.patrols.length,5);
  g.enterHighway(24.5);
  g.highway.traffic=[];
  run(g,15,{y:1});
  assert.equal(g.wanted,null);
  g.reportVehicleDamage();
  assert.equal(g.highway.patrols.length,1);
});

test('fifth vehicle calls one helicopter, also when it is a police car; wrecks persist',()=>{
  const events=[];
  const g=block(3,'normal',7,name=>events.push(name));
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.car,{x:24.5,y:23.5,speed:12});
  Object.assign(g.player,{x:24.5,y:23.5,a:g.car.a,driving:true});
  for(let i=0;i<4;i++)g.reportVehicleDamage();
  assert.ok(!g.wanted.helicopter);
  const patrol=g.wanted.patrols[0];
  Object.assign(patrol,{x:24.5,y:22.5});
  g.hitTraffic(patrol);
  const heli=g.wanted.helicopter;
  assert.ok(heli && g.wrecks[0].patrol);
  g.reportVehicleDamage();
  assert.equal(g.wanted.helicopter,heli);
  run(g,5.2,{run:true});
  assert.ok(heli.age>5 && events.includes('rotor'));
  assert.equal(g.wrecks.length,1);
  g.enterHighway(24.5);
  g.highway.traffic=[];
  g.highway.meters=230;
  events.length=0;
  run(g,1);
  assert.ok(!events.includes('rotor'));
  g.highway.meters=510;
  run(g,1);
  assert.ok(events.includes('rotor'));
  run(g,14,{y:1});
  assert.equal(g.wanted,null);
});

test('a low helicopter can be rammed and replaced while its wreck survives leaving town',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.car,{x:24.5,y:23.5});
  Object.assign(g.player,{x:24.5,y:23.5,a:g.car.a,driving:true});
  g.block.traffic=[];
  g.locals=[];
  for(let i=0;i<5;i++) g.reportVehicleDamage();
  const firstPass=g.wanted.helicopter.nextPass;
  assert.ok(firstPass>=20 && firstPass<=35);
  run(g,firstPass-1);
  assert.equal(g.wanted.helicopter.drop,0);
  run(g,2);
  assert.ok(g.wanted.helicopter.drop>.8);
  run(g,1.35,{y:1});
  assert.equal(g.wanted.helicopter,null);
  assert.ok(g.wanted.heliDestroyed);
  g.reportVehicleDamage();
  assert.ok(!g.wanted.helicopter);
  run(g,8,{run:true});
  assert.ok(g.wanted.helicopter);
  const wreck=g.wrecks.find(w=>w.helicopter);
  assert.ok(wreck);
  const at={...wreck};
  g.loadHome(true);
  g.loadHome(true,true);
  assert.ok(g.wrecks.includes(wreck));
  assert.equal(away(at,wreck),0);
});

test('highway helicopter impact leaves a wreck at its original highway distance',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  g.player.driving=true;
  g.enterHighway(24.5);
  g.highway.traffic=[];
  for(let i=0;i<5;i++)g.reportVehicleDamage();
  const heli=g.wanted.helicopter;
  run(g,heli.nextPass+1);
  assert.equal(heli.drop,1);
  run(g,3.1,{y:1});
  assert.ok(g.wanted.heliDestroyed);
  const wreck=[...g.nearbyWrecks()].find(w=>w.helicopter);
  assert.ok(wreck);
  g.update(dt,{use:true});
  g.enterHighway(24.5);
  assert.ok([...g.nearbyWrecks()].includes(wreck));
});

test('helicopter climbs after a brief pass and stays high between passes',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:24.5,y:23.5,a:-Math.PI/2,driving:true});
  for(let i=0;i<5;i++)g.reportVehicleDamage();
  const h=g.wanted.helicopter;
  const first=h.nextPass;
  for(let i=0;i<Math.ceil((first+5)/dt);i++)g.flyHelicopter(dt);
  assert.equal(h.drop,0);
  assert.equal(h.intercept,null);
  assert.ok(h.nextPass-first>=20 && h.nextPass-first<=35+dt);
  for(let i=0;i<14/dt;i++)g.flyHelicopter(dt);
  assert.equal(h.drop,0);
});

test('police helicopter boarding, flight, landing and reboarding',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:24.5,y:23.5,a:-Math.PI/2,driving:true});
  for(let i=0;i<5;i++)g.reportVehicleDamage();
  const h=g.wanted.helicopter;
  Object.assign(h,{x:24.5,y:21.5});
  assert.equal(g.homeAction,'park');
  h.drop=1;
  assert.equal(g.homeAction,'pilot');
  g.updateHouse(dt,{use:true});
  assert.ok(g.player.flying && !g.player.driving);
  assert.equal(g.wanted.helicopter,null);
  for(let i=0;i<2/dt;i++)g.updateHouse(dt,{y:1,climb:true});
  assert.ok(g.flight.altitude>4 && g.player.y<20);
  for(let i=0;i<10/dt;i++)g.updateHouse(dt,{climb:true});
  assert.equal(g.flight.altitude,38);
  g.block.traffic.length=0;
  g.updateHouse(dt,{use:true});
  for(let i=0;i<8/dt;i++)g.updateHouse(dt,{});
  assert.ok(g.flight.landed && !g.player.flying);
  assert.equal(g.homeAction,'pilot');
  g.updateHouse(dt,{use:true});
  assert.ok(g.player.flying);
});

test('flight crosses village borders, follows highway tunnels and lands on shop roofs',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:24.5,y:2,a:-Math.PI/2,flying:true});
  g.flight={x:24.5,y:2,altitude:4,age:0,speed:0,bank:0,rotor:0};
  const run=(secs,input)=>{for(let i=0;i<secs/dt;i++)g.updateHouse(dt,input);};
  run(6,{y:1});
  assert.equal(g.flightRoad.tunnel,true);
  assert.equal(g.homeAction,'returnFlight');
  run(12,{y:1});
  assert.ok(g.flightRoad.meters>400);
  g.updateHouse(dt,{use:true});
  assert.ok(!g.outsideTown && g.player.flying);
  for(const r of g.block.shops){
    Object.assign(g.player,{x:r.x-2,y:r.y-2});
    assert.equal(g.homeAction,'landRoof');
    g.updateHouse(dt,{use:true});
    run(2,{});
    assert.equal(g.player.rooftop,r);
    assert.equal(g.flight.altitude,g.roofHeight(r));
    assert.equal(g.homeAction,'pilot');
    g.updateHouse(dt,{use:true});
    assert.ok(g.player.flying && !g.player.rooftop);
    run(1,{});
  }
});

test('roof jumps clear each building and restore street movement',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  const p=g.player;
  for(const r of g.block.shops){
    for(const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1]]){
      g.flight={roof:r,landed:true,x:r.x,y:r.y-1.5,altitude:g.roofHeight(r)};
      Object.assign(p,{rooftop:r,x:r.x+dx*3.2,y:r.y-1.5+dy*1.7});
      g.updateHouse(dt,{jump:true});
      assert.ok(p.airborne && p.roofJump);
      for(let i=0;i<100 && p.airborne;i++)g.updateHouse(dt,{});
      assert.ok(!p.airborne && !p.rooftop && !p.z && g.fits(p.x,p.y));
      assert.equal(g.boardableHeli,null);
    }
  }
});

test('helicopter guns alternate, stop on release and damage town and highway targets',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  const shots=[];
  g.emit=(name,data)=>{if(name==='gunfire')shots.push(data);};
  const p=g.player;
  Object.assign(p,{x:24.5,y:30,a:-Math.PI/2,flying:true});
  const f=g.flight={x:p.x,y:p.y,altitude:4,age:0,speed:0,bank:0,rotor:0};
  const range=p.y-g.gunAim.y;
  const shop=g.block.shops[1];
  p.x=f.x=shop.x;
  p.y=f.y=shop.y-1.5+range;
  for(let i=0;i<48;i++)g.updateHouse(dt,{fire:true});
  assert.equal(shots.length,8);
  assert.equal(shots[0],-shots[1]);
  assert.ok(g.block.ruins.has(shop));
  for(let i=0;i<30;i++)g.updateHouse(dt,{});
  assert.equal(shots.length,8);
  p.x=f.x=24.5;
  p.y=f.y=-42;
  for(let i=0;i<120;i++)g.updateHouse(dt,{fire:true});
  assert.ok(g.airWrecks.size>0);
});

test('stolen helicopter draws replacements and spinning guns can shoot them down',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:24.5,y:23.5,a:-Math.PI/2,driving:true});
  for(let i=0;i<5;i++)g.reportVehicleDamage();
  Object.assign(g.wanted.helicopter,{x:24.5,y:21.5,drop:1});
  g.updateHouse(dt,{use:true});
  const tick=(seconds,input={})=>{for(let i=0;i<seconds/dt;i++)g.updateHouse(dt,input);};
  tick(3.2,{y:1});
  const first=g.wanted.helicopter;
  assert.ok(first && first.hp===8);
  tick(.3,{fire:true});
  assert.ok(g.flight.angle && g.flight.spin && first.hp<8);
  for(let i=0;i<360 && g.wanted.helicopter;i++)g.updateHouse(dt,{fire:true});
  assert.equal(g.wanted.helicopter,null);
  assert.equal(g.fallingHelis.length,1);
  const altitude=g.fallingHelis[0].z;
  tick(.5);
  assert.ok(g.fallingHelis[0].z<altitude);
  tick(1);
  assert.equal(g.fallingHelis.length,0);
  assert.ok(g.wrecks.some(v=>v.helicopter));
  assert.equal(g.flight.spin,0);
  tick(4);
  assert.ok(g.wanted.helicopter && g.wanted.helicopter!==first);
  assert.equal(g.pursuers.length,2);
  for(let i=0;i<600 && g.wanted.kills<2;i++)g.updateHouse(dt,{fire:true});
  assert.equal(g.wanted.kills,2);
  tick(6);
  assert.equal(g.pursuers.length,3);
});

test('police bursts can be dodged, subtract exact HP and send a downed pilot to hospital',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:24.5,y:23.5,a:-Math.PI/2,driving:true});
  for(let i=0;i<5;i++)g.reportVehicleDamage();
  Object.assign(g.wanted.helicopter,{x:24.5,y:21.5,drop:1});
  g.updateHouse(dt,{use:true});
  const tick=(seconds,input={})=>{for(let i=0;i<seconds/dt;i++)g.updateHouse(dt,input);};
  tick(5.3);
  assert.ok(g.wanted.helicopter.volley);
  tick(1.5,{climb:true});
  assert.equal(g.flight.hp,999999999999999999n);
  tick(5);
  assert.equal(g.flight.hp,999999999999999995n);
  g.flight.hp=1n;
  tick(7);
  assert.equal(g.flight,null);
  assert.ok(g.block.hospital && g.player.inTreatment);
  assert.ok(g.wrecks.some(v=>v.helicopter));
});

test('air missiles lock, reload, warn, miss moving targets and damage stationary pilots',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:24.5,y:23.5,a:-Math.PI/2,driving:true});
  for(let i=0;i<5;i++)g.reportVehicleDamage();
  Object.assign(g.wanted.helicopter,{x:24.5,y:21.5,drop:1});
  g.updateHouse(dt,{use:true});
  const tick=(seconds,input={})=>{for(let i=0;i<seconds/dt;i++)g.updateHouse(dt,input);};
  tick(3.4);
  const f=g.flight,h=g.wanted.helicopter;
  tick(.2,{missile:true});
  assert.equal(f.missiles.length,1);
  assert.equal(f.missiles[0].aim.heli,h);
  tick(.8);
  assert.equal(g.wanted.kills,1);
  tick(4.3);
  const cop=g.wanted.helicopter;
  cop.attackAt=Infinity;
  cop.missileAt=f.age;
  for(const wing of g.wanted.wing)wing.attackAt=Infinity;
  tick(.1);
  assert.ok(f.missiles.some(m=>m.enemy));
  tick(1.9,{climb:true});
  assert.equal(f.hp,999999999999999999n);
  cop.missileAt=f.age;
  tick(2);
  assert.equal(f.hp,999999999999999974n);
  tick(.1,{missile:true});
  assert.ok(f.missiles.some(m=>!m.enemy));
});

test('free look does not steer the helicopter at 400 km/h',()=>{
  const g=block(3);
  g.enterHome();
  g.loadHome(true,true);
  Object.assign(g.player,{x:24.5,y:-10,a:-Math.PI/2,flying:true});
  g.flight={x:24.5,y:-10,altitude:8,age:0,speed:0,bank:0,rotor:0};
  g.updateHouse(dt,{turn:Math.PI/2});
  assert.ok(Math.abs(g.flight.look-Math.PI/2)<.001);
  g.updateHouse(dt,{rear:true});
  for(let i=0;i<7/dt;i++)g.updateHouse(dt,{y:1});
  assert.equal(g.flight.look,Math.PI);
  assert.equal(g.flight.speed*3.6,400);
  assert.ok(Math.abs(g.player.x-24.5)<.001);
  const m=g.flightRoad.meters;
  for(let i=0;i<Math.round(1/dt);i++)g.updateHouse(dt,{y:1});
  assert.ok(Math.abs(g.flightRoad.meters-m-400/3.6)<.01);
  g.updateHouse(dt,{center:true});
  assert.equal(g.flight.look,0);
});
