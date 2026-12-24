const test = require('node:test');
const assert = require('node:assert');
const { Match, NET, FULL } = require('./game.js');
const { seeded, story } = require('./bot.cjs');

const plain = (extra = {}) => ({ sides: [{ players: [{ human: true }, {}], level: 0.5 }, { players: [{}, {}], level: 0.5 }], ...extra });
const make = (extra, hear, seed = 5) => new Match(plain(extra), hear, seeded(seed));
const run = (g, seconds, each) => {
  for (let i = 0; i < seconds * 120; i++) {
    each?.(g);
    g.update(1 / 120);
  }
};
// Put the ball above the human, with everyone else out of the way.
function rally(g, ball, touches = 0) {
  const p = g.players[0];
  Object.assign(g, { status: 'rally', server: null });
  Object.assign(p, { x: -100, y: 0, state: 'run' });
  Object.assign(g.teams[0], { touches, last: touches ? g.players[1] : null });
  Object.assign(g.ball, { x: -100, y: 90, vx: 0, vy: 0, side: 0, combo: '' }, ball);
  g.launch();
  return p;
}
const until = (g, done, limit = 4) => {
  for (let i = 0; i < limit * 120 && !done(); i++) g.update(1 / 120);
  return done();
};

test('one press tosses the ball, another serves it over the net', () => {
  const seen = [];
  const g = make({}, (n) => seen.push(n));
  const p = g.players.find((q) => q.human);
  g.serveBy(g.teams[0]);
  if (g.server !== p) g.serveBy(g.teams[0]);
  assert.equal(g.server, p);
  run(g, 1);
  assert.equal(g.status, 'serve', 'it waits for the person');
  p.in.act = true;
  g.update(1 / 120);
  p.in.act = false;
  assert.equal(g.status, 'toss');
  until(g, () => g.ball.vy < 0 && g.ball.y < 60);
  p.in.act = true;
  assert.ok(until(g, () => seen.includes('served'), 2));
  assert.equal(g.status, 'rally');
});

test('timing decides how clean a dig is', () => {
  const grade = (gap) => {
    let q = null;
    const g = make({}, (n, d) => n === 'touch' && d.p.human && (q ??= d.q));
    const p = rally(g, {});
    until(g, () => {
      p.in.act = g.ball.y < 30 + gap;
      return q !== null;
    });
    return q;
  };
  assert.equal(grade(6), 1);
  assert.ok(grade(50) < 1, 'pressed too early');
  assert.ok(grade(-60) < grade(6), 'never pressed');
});

test('a clean touch feeds the rhythm of the pair and a poor one costs it', () => {
  const g = make();
  const p = rally(g, {});
  g.teams[0].rhythm = 2;
  g.feel(p, 1, 'dig');
  assert.ok(g.teams[0].rhythm > 2);
  const high = g.teams[0].rhythm;
  g.feel(p, 0.3, 'dig');
  assert.ok(g.teams[0].rhythm < high);
});

test('with a full rhythm the set calls a combination, chosen by direction', () => {
  for (const [x, want] of [[1, 'quick'], [-1, 'pipe'], [0, 'high']]) {
    let got;
    const g = make({}, (n, d) => n === 'combo' && (got = d.want));
    const p = rally(g, {}, 1);
    g.teams[0].rhythm = FULL;
    p.in.x = x;
    g.bump(p, 1, 'set');
    assert.equal(got, want);
  }
});

test('the direction held while hitting places the spike', () => {
  const landing = (x, y) => {
    const g = make();
    const p = rally(g, { x: -30, y: 100 }, 2);
    Object.assign(p, { x: -37, y: 43, state: 'jump' });
    Object.assign(p.in, { x, y });
    g.attack(p, 1);
    return g.drop(g.ball.r).x;
  };
  const [tip, sharp, mid, deep] = [landing(0, -1), landing(0, 1), landing(0, 0), landing(1, 0)];
  assert.ok(0 < tip && tip < sharp && sharp < mid && mid < deep && deep <= 200, [tip, sharp, mid, deep].join());
});

test('nobody touches twice in a row and a fourth touch is impossible', () => {
  const g = make();
  const p = rally(g, {});
  g.bump(p, 1, 'dig');
  assert.ok(!g.canTouch(p));
  assert.ok(g.canTouch(g.players[1]));
  g.teams[0].touches = 3;
  assert.ok(!g.canTouch(g.players[1]));
});

test('a ball outside the line counts for the other side', () => {
  let point;
  const g = make({}, (n, d) => n === 'point' && (point = d));
  rally(g, { x: 230, y: 20, side: 1 });
  g.hitter = g.players[0];
  for (const p of g.players) p.x = p.team.side * 30;
  assert.ok(until(g, () => point, 2));
  assert.equal(point.why, 'out');
  assert.equal(point.team, g.teams[1]);
});

test('seven points win, but only two ahead', () => {
  const g = make();
  const [a, b] = g.teams;
  Object.assign(a, { score: 6 });
  Object.assign(b, { score: 6 });
  g.status = 'rally';
  g.point(a, 'kill', g.players[0]);
  assert.equal(g.winner, null);
  g.status = 'rally';
  g.point(a, 'kill', g.players[0]);
  assert.equal(g.winner, a);
});

test('a ball never passes through the net', () => {
  const g = make();
  let through = 0,
    x = g.ball.x,
    y = g.ball.y;
  for (const p of g.players) p.robot = true;
  run(g, 120, () => {
    if (x * g.ball.x < 0 && Math.max(y, g.ball.y) < NET - 8 && Math.abs(x - g.ball.x) < 20 && g.status === 'rally') through++;
    x = g.ball.x;
    y = g.ball.y;
  });
  assert.equal(through, 0);
});

test('each beach changes the match in its own way', () => {
  const seen = (rule) => {
    const log = new Set();
    const g = make({ rule }, (n, d) => log.add(n === 'gust' && d ? 'wind' : n));
    for (const p of g.players) p.robot = true;
    const kinds = new Set(),
      halves = new Set();
    run(g, 240, () => (kinds.add(g.ball.kind), halves.add(Math.round(g.half))));
    return { log, kinds, halves, g };
  };
  assert.ok(seen('gust').log.has('wind'));
  assert.ok(seen('crabs').log.has('crab'));
  assert.ok(seen('wet').g.puddles.length > 0);
  assert.ok(seen('tide').halves.size > 1);
  assert.ok(seen('beachball').kinds.has('beach'));
  assert.ok(seen('moon').g.ball.g < 300);
});

test('everyone in the tour is named, and all partners join along the way', () => {
  assert.equal(story.beaches.length, 9);
  assert.equal(new Set(story.beaches.map((b) => b.team)).size, 9);
  assert.deepEqual(story.beaches.flatMap((b) => b.gift || []).sort(), ['dodam', 'maru', 'yeoul']);
});
