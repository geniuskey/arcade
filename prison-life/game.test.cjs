const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Escape, point, blocks } = require('./game.js');
const quiet = () => {};
const idle = { x: 0, y: 0 };

test('All objectives and patrol points have a walkable path', () => {
  const game = new Escape(quiet);
  for (const [index, level] of blocks.entries()) {
    game.load(index);
    assert.ok(level.map.every((row) => row.length === 19));
    for (const target of [game.exit, ...game.items, ...game.guards.flatMap((g) => g.path)]) {
      assert.ok(game.route(game.player, target).length);
    }
  }
});

test('Bars block sight, doorways allow it, and guards cannot catch a memory', () => {
  const game = new Escape(quiet);
  assert.equal(game.clear(point(2, 4), point(2, 2)), false);
  assert.equal(game.clear(point(3, 4), point(3, 2)), true);
  const guard = game.guards[0];
  game.player.grace = 0;
  Object.assign(guard, { mode: 'chase', memory: 1, last: point(6, 4) });
  game.updateGuard(guard, 1 / 90);
  assert.equal(guard.mode, 'search');
  assert.equal(game.catches, 0);
});

test('The dash respects walls and its cooldown', () => {
  const game = new Escape(quiet);
  for (let i = 0; i < 24; i++) game.update(1 / 120, { x: 1, y: 0, dash: true });
  assert.ok(game.player.x > 3.5 && game.player.x < 3.75);
  assert.equal(game.player.dash, 0);
  assert.ok(game.player.cooldown > 0);
});

test('Failed timing attracts a guard and a successful retry persists after capture', () => {
  const game = new Escape(quiet);
  game.load(1);
  const terminal = game.targets[0];
  Object.assign(game.player, point(1, 1));
  game.clock = 0.4;
  game.use();
  assert.ok(game.chased);
  assert.equal(game.targets.length, 2);
  game.clock = Math.PI / 3.6;
  game.use();
  game.capture();
  for (let i = 0; i < 120; i++) game.update(1 / 120, idle);
  assert.ok(terminal.done);
  assert.equal(game.targets.length, 1);
  assert.equal(game.catches, 1);
  assert.equal(game.chased, false);
});

test('All three stages can be cleared with every star, no alarms and no captures', () => {
  const game = new Escape(quiet);
  // Directions and durations at 60 Hz. W waits, E interacts with the terminal.
  const inputs = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], W: [0, 0], E: [0, 0] };
  const runs = [
    'W70 R19 U133 L19 R38 D38 R76 U57 R19 L19 D57 R57 D19 R19 D19 R39 D38 R38 L19 U76 L19 U57 R45',
    'L95 U76 L57 R57 U76 L57 E1 R304 W5 E1 L140',
    'U76 W500 R38 U38 L38 U38 R76 D57 R38 U19 R76 W120 D19 R39 U57 R76 L76 D57 L38 U19 L19 U38 L8',
  ];
  for (const [index, run] of runs.entries()) {
    game.load(index);
    for (const segment of run.split(' ')) {
      const key = segment[0],
        [x, y] = inputs[key];
      for (let i = 0; i < Number(segment.slice(1)) * 2; i++) {
        game.update(1 / 120, { x, y, use: key === 'E' && i === 0 });
        assert.ok(game.guards.every((g) => game.fits(g.x, g.y)));
      }
    }
    assert.equal(game.status, index === 2 ? 'won' : 'clear');
    assert.equal(game.stars, index + 1);
    assert.equal(game.alarms + game.catches, 0);
  }
});
