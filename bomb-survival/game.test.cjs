const test = require('node:test'),
  assert = require('node:assert');
const B = require('./game.js'),
  setup = require('./setup.js'),
  { dice } = require('./bot.cjs');

// An empty hall with one person in it and no bombs but those the test adds
const HALL = ['#'.repeat(25), ...Array.from({ length: 12 }, (_, y) => '#' + (y === 6 ? '...........1' + '.'.repeat(11) : '.'.repeat(23)) + '#'), '#'.repeat(25)];
function hall(change = (m) => m) {
  const heard = [];
  const g = new B.Brawl('normal', (n) => heard.push(n), dice(9));
  g.load({ name: 'test', goal: { kind: 'time', time: 999 }, bombs: { bomb: 1 }, rate: 9999, cap: 0, map: change([...HALL]) }, [{ human: true, team: 0, hp: 4 }]);
  g.robots[0].safe = 0;
  return { g, me: g.robots[0], heard };
}
const step = (g, s) => {
  for (let i = 0; i < Math.round(s * 120); i++) g.update(1 / 120);
};
const tap = (g, me, key) => {
  me.in[key] = true;
  step(g, 0.03);
  me.in[key] = false;
  step(g, 0.03);
};
const place = (g, me, more) => {
  const b = { kind: 'bomb', x: me.x, y: me.y, z: 0, vx: 0, vy: 0, vz: 0, fuse: 3, state: 'lie', ...more };
  g.bombs.push(b);
  return b;
};

test('maps have the right size, starts and walls', () => {
  for (const s of [...B.shifts, ...B.arenas]) {
    assert.equal(s.map.length, B.ROWS, s.name);
    for (const l of s.map) assert.equal(l.length, B.COLS, s.name);
    assert.ok(s.map.join('').includes('1'), s.name);
  }
  assert.equal(B.shifts.length, 11);
  assert.equal(B.shifts.filter((s) => s.goal.kind === 'boss').length, 3);
});
test('a bomb is picked up, keeps burning, and flies further the longer the button is held', () => {
  const far = [0.05, 0.4].map((hold) => {
    const { g, me } = hall();
    const b = place(g, me);
    tap(g, me, 'a');
    assert.equal(me.carry, b);
    const fuse = b.fuse;
    step(g, 0.2);
    assert.ok(b.fuse < fuse);
    const x = me.x;
    me.dx = 1;
    me.dy = 0;
    me.in.a = true;
    step(g, hold);
    me.in.a = false;
    step(g, 0.6);
    assert.equal(me.carry, null);
    return b.x - x;
  });
  assert.ok(far[0] > 20 && far[1] > far[0] + 30, String(far));
});
test('a bomb held too long goes off in the hands', () => {
  const { g, me } = hall();
  place(g, me, { fuse: 0.5 });
  tap(g, me, 'a');
  step(g, 0.8);
  assert.equal(me.hp, 3);
});
test('a dash kicks a bomb away', () => {
  const { g, me } = hall();
  const b = place(g, me, { x: me.x + 20 });
  me.dx = 1;
  me.dy = 0;
  me.in.x = 1;
  tap(g, me, 'b');
  me.in.x = 0;
  step(g, 0.5);
  assert.ok(b.x > me.x + 20, `${b.x} ${me.x}`);
});
test('a pit swallows the careless; a dash crosses it', () => {
  const pit = (m) => ((m[7] = m[7].slice(0, 14) + '  ' + m[7].slice(16)), m);
  const walk = hall(pit);
  walk.me.in.x = 1;
  step(walk.g, 1.2);
  assert.ok(walk.heard.includes('fall'));
  assert.equal(walk.me.hp, 3);
  const leap = hall(pit);
  leap.me.x = 14 * 16 - 8;
  leap.me.in.x = 1;
  leap.me.in.b = true;
  step(leap.g, 0.35);
  assert.ok(leap.me.x > 16 * 16, String(leap.me.x));
  assert.equal(leap.me.hp, 4);
});
test('a wound protects for a moment', () => {
  const { g, me } = hall();
  place(g, me, { fuse: 0.02 });
  place(g, me, { fuse: 0.06 });
  step(g, 0.3);
  assert.equal(me.hp, 3);
});
test('lasting the time clears the shift, and nothing hurts after that', () => {
  const g = setup.shift(new B.Brawl('normal', () => {}, dice(4)), 1);
  g.robots[0].hp = 99;
  step(g, 41);
  assert.equal(g.status, 'clear');
  const hp = g.robots[0].hp;
  step(g, 3);
  assert.equal(g.robots[0].hp, hp);
});
test("a friend's bomb does no harm, a rival's does", () => {
  for (const [team, hp] of [[0, 4], [1, 3]]) {
    const { g, me } = hall();
    place(g, me, { fuse: 0.02, by: { team, i: 1, x: 40, y: 40 } });
    step(g, 0.2);
    assert.equal(me.hp, hp);
  }
});
