const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Escape, blocks, walls, wrap, away, toward } = require('./game.js');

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
    if (job?.type === 'steal') {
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
          const across = walls.includes(row[x - 1]) && walls.includes(row[x + 1]);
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
