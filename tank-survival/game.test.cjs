'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { seeded } = require('./bot.cjs');
const { Battle, START, types, STEEL, BRICK, BARREL, FLOOR, RUBBLE, TILE } = require('./game.js');

// An empty yard with one enemy that never acts, and a log of what happened.
function yard(extra = {}, type = 'gunner') {
  const log = [];
  const g = new Battle({ kind: 'fight', depth: 0, mode: 'hard', stats: { ...START, ...extra } }, (name, data) => log.push([name, data]), seeded(7));
  g.put(1, 1, g.W - 2, g.H - 2, FLOOR);
  g.spread();
  g.waves = [['gunner']];
  g.next = 999;
  g.think = () => {};
  Object.assign(g.me, { x: 200, y: 200 });
  const foe = type && Object.assign(g.add(type, 300, 200), { hp: 500, max: 500 });
  return { g, foe, log, has: (name) => log.some((l) => l[0] === name), run: (s) => { for (let k = 0; k < s * 60; k++) g.update(1 / 60); } };
}
const shot = (g, x, y, a, o = {}) => g.shell(x, y, a, 200, { team: 0, dmg: 20, ...o });

test('the front stops shells and the rear lets them through', () => {
  const hurt = (hull) => {
    const { g, foe, run } = yard();
    foe.hull = hull;
    shot(g, 250, 200, 0);
    run(0.5);
    return 500 - foe.hp;
  };
  assert.ok(Math.abs(hurt(Math.PI) - 20 * types.gunner.front) < 0.01);
  assert.ok(Math.abs(hurt(Math.PI / 2) - 20) < 0.01);
  assert.ok(Math.abs(hurt(0) - 20 * types.gunner.rear) < 0.01);
});
test('the same armour rule protects the player', () => {
  const hurt = (hull) => {
    const { g, run } = yard({}, null);
    g.me.hull = hull;
    shot(g, 260, 200, Math.PI, { team: 1 });
    run(0.5);
    return 100 - g.me.hp;
  };
  assert.ok(hurt(0) < hurt(Math.PI / 2) && hurt(Math.PI / 2) < hurt(Math.PI));
});
test('shells bounce off steel, grow hotter, and stop when out of bounces', () => {
  const { g, log, run } = yard({ heat: 1 }, null);
  g.put(16, 5, 1, 15, STEEL);
  const s = shot(g, 230, 200, 0, { bounce: 1, mine: true });
  run(0.3);
  assert.ok(s.vx < 0);
  assert.ok(Math.abs(s.dmg - 28) < 0.01);
  run(3);
  assert.equal(log.filter((l) => l[0] === 'bounce').length, 1);
  assert.equal(g.shells.length, 0);
});
test('brick crumbles into rubble and steel never does', () => {
  const { g, run } = yard({}, null);
  g.put(17, 12, 1, 1, BRICK);
  g.put(20, 12, 1, 1, STEEL);
  g.wear.fill(36);
  for (let k = 0; k < 2; k++) shot(g, 250, 200, 0), run(0.5);
  assert.equal(g.at(17 * TILE + 5, 200), RUBBLE);
  for (let k = 0; k < 9; k++) shot(g, 290, 200, 0), run(0.4);
  assert.equal(g.at(20 * TILE + 5, 200), STEEL);
});
test('a barrel blows up everyone beside it', () => {
  const { g, foe, has, run } = yard();
  g.put(17, 12, 1, 1, BARREL);
  g.wear[12 * g.W + 17] = 1;
  shot(g, 250, 200, 0);
  run(0.4);
  assert.ok(has('boom') && foe.hp < 500);
});
test('a shield raised in time throws the shell back; a late one only blocks', () => {
  const first = yard();
  shot(first.g, 250, 200, Math.PI, { team: 1, dmg: 10 });
  first.run(0.1);
  first.g.input.shield = true;
  first.run(0.12);
  assert.ok(first.has('reflect'));
  assert.equal(first.g.me.hp, 100);
  first.run(0.6);
  assert.ok(first.foe.hp < 500, 'the shell comes back to the enemy');

  const late = yard();
  late.g.input.shield = true;
  late.run(0.6);
  shot(late.g, 250, 200, Math.PI, { team: 1, dmg: 10 });
  late.run(0.3);
  assert.ok(late.has('block') && !late.has('reflect'));
  assert.equal(late.g.me.hp, 100);
});
test('holding the shield too long breaks it, and it comes back', () => {
  const { g, has, run } = yard(); // the idle enemy keeps the battle going
  g.input.shield = true;
  run(8);
  assert.ok(has('crack') && !g.me.shield.on, 'a held button does not raise it again');
  g.input.shield = false;
  run(3);
  assert.ok(g.me.shield.energy > 30);
  g.input.shield = true;
  run(0.1);
  assert.ok(g.me.shield.on, 'it can be raised again');
});
test('the gun does not fire behind the shield', () => {
  const { g, run } = yard({}, null);
  g.input.shield = g.input.fire = true;
  run(0.5);
  assert.equal(g.shells.length, 0);
});
test('a tank backs away with its front to the enemy', () => {
  const { g, run } = yard({}, null);
  Object.assign(g.input, { x: -1, aim: 0 });
  run(1);
  assert.ok(g.me.x < 170);
  assert.ok(Math.cos(g.me.hull) > 0.9);
});
test('parts change the shots', () => {
  const { g, foe, has, run } = yard({ count: 3, burn: 1, chain: 1, blast: 23 });
  const other = Object.assign(g.add('gunner', 330, 240), { hp: 500 });
  g.input.fire = true;
  run(0.02);
  assert.equal(g.shells.length, 3);
  g.input.fire = false;
  run(1);
  assert.ok(foe.fire > 0 && has('arc') && other.hp < 500);
});
test('a piercing shell goes through to the next tank', () => {
  const { g, foe, run } = yard({ pierce: 1 });
  const next = Object.assign(g.add('gunner', 340, 200), { hp: 500 });
  shot(g, 260, 200, 0, { mine: true });
  run(0.6);
  assert.ok(foe.hp < 500 && next.hp < 500);
});
test('losing the truck does not end the battle, but is remembered', () => {
  const g = new Battle({ kind: 'convoy', depth: 1 });
  g.wound(g.truck, 9999, 'shell');
  g.update(1 / 60);
  assert.ok(g.lost && g.status === 'play');
});
test('breaking the generator clears a fortress', () => {
  const g = new Battle({ kind: 'fortress', depth: 2 });
  g.wound(g.core, 9999, 'shell');
  g.update(1 / 60);
  assert.equal(g.status, 'clear');
});
test('a charging bulldozer is stunned by steel', () => {
  const { g, has } = yard({}, null);
  const t = g.add('dozer', 400, 200);
  Object.assign(t, { hull: 0, state: 'charge', clock: 2.6 });
  for (let k = 0; k < 120 && t.state === 'charge'; k++) g.dozer(t, 1 / 60);
  assert.equal(t.state, 'stun');
  assert.ok(has('stun'));
});
test('every arena lets enemies reach the player', () => {
  for (const kind of ['fight', 'convoy', 'fortress', 'boss'])
    for (let k = 0; k < 40; k++) {
      const g = new Battle({ kind, depth: kind === 'boss' ? 3 : 5 });
      const steps = g.field(g.me);
      const open = g.open.reduce((s, v) => s + v, 0),
        near = steps.reduce((s, v) => s + (v >= 0), 0);
      assert.ok(near > open * (kind === 'fortress' ? 0.55 : 0.8), `${kind}: ${near} of ${open}`);
    }
});
