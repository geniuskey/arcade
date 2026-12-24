'use strict';
// Plays the missions with the ordinary controls, to prove that they can be finished.
const assert = require('node:assert/strict');
const { World, missions, arenas, clamp } = require('./game.js');
const { Nav, think } = require('./mind.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const tap = (r, k) => (r.in[k] = !r.was[k]);
function pilot(w, skill) {
  steer(w, skill);
  // Nobody jumps over a spout that is about to rise.
  const me = w.robots[0],
    to = me.x + me.in.x * 70;
  if (me.ground && me.in.x && w.eta(me.x, me.y) > 1.5 && w.spouts.some((s) => s.t > 2 && (s.x - me.x) * (s.x - to) < 0 && Math.abs(s.x - me.x) > 11)) (me.in.x = 0), (me.in.j = false);
}
function steer(w, skill) {
  const me = w.robots[0],
    i = me.in,
    nav = (w.nav ||= new Nav(w)),
    m = (me.plan ||= { t: 0 });
  i.a = i.b = false;
  const eta = w.eta(me.x, me.y - 9);
  const beacon = w.beacons[0],
    mine = me.hand === beacon && beacon;
  const go = (x, y, close) => nav.go(me, x, y, close);
  const stay = () => ((i.x = 0), (i.j = false), (i.y = 0));

  // Beetles are pushed off, thieves swatted.
  const pest = w.foes.find((f) => f.stun <= 0 && Math.abs(f.x - me.x) < 27 && Math.abs(f.y - f.h / 2 - me.y + 8) < 17 && f.kind !== 'moth');
  if (pest && me.ground) {
    me.dir = Math.sign(pest.x - me.x) || 1;
    if (me.hand) {
      i.x = -me.dir * 0.9;
      if (Math.abs(pest.x - me.x) < 20) i.j = true;
      return;
    }
    i.x = me.dir * 0.3;
    i.j = false;
    return void tap(me, 'a');
  }
  const shot = w.shots.find((s) => Math.hypot(s.x - me.x, s.y - me.y + 10) < 28);
  if (shot && !me.hand && me.swing <= 0) {
    i.x = (Math.sign(shot.x - me.x) || 1) * 0.3;
    i.j = false;
    me.dir = Math.sign(i.x);
    return void tap(me, 'a');
  }
  if (w.boss) return fights[w.boss.kind](w, { me, i, eta, nav, go, stay, mine, beacon });

  const line = w.kids.filter((k) => k.state === 'follow').length;
  const shelters = w.rings
    .filter((r) => (r.on || r.kind === 'C') && r.r > 11)
    .map((r) => {
      const at = w.place(r, w.t + Math.max(0, Math.min(eta, 9)));
      const s = nav.under(at.x, at.y);
      return { r, x: clamp(at.x, s.a, s.b), y: s.y - 2, wake: r.kind === 'C' && !r.on ? 1.8 * (1 - r.power) : 0 };
    });
  const time = (x, y) => nav.time(me, x, y);
  const spare = w.pulse.front !== null && eta < 0 ? w.period : eta;

  // The beacon lies somewhere: fetch it, unless it is keeping us alive.
  if (beacon && !mine) {
    const held = beacon.state === 'set' && w.inside(beacon, me, 4);
    const asleep = w.kids.some((k) => k.state === 'off' && w.inside(beacon, k, 2));
    if (held && ((eta > -0.05 && eta < 1.3) || w.pulse.front !== null || asleep)) return stay();
    if (me.hand && me.hand !== beacon) return void ((i.x = 0), tap(me, 'a'));
    if (beacon.state !== 'held' && time(beacon.x, beacon.y - 2) < spare - 0.4) {
      if (Math.hypot(beacon.x - me.x, beacon.y - me.y) < 15) return stay(), void (me.was.a || (i.a = true));
      return void go(beacon.x, beacon.y - 2, 4);
    }
  }
  // An empty beacon is filled in a big ring.
  const well = mine && !beacon.cells && shelters.filter((s) => 'OE'.includes(s.r.kind)).sort((a, b) => time(a.x, a.y) - time(b.x, b.y))[0];
  if (well && time(well.x, well.y) < eta - 0.2) {
    if (go(well.x, well.y) && !me.fresh && eta < 2) tap(me, 'a');
    return;
  }
  const wanted = w.kids.filter((k) => ['sleep', 'stay', 'off'].includes(k.state)).sort((a, b) => time(a.x, a.y - 2) - time(b.x, b.y - 2));
  const kid = wanted[0];
  const goal = kid ? { x: kid.x, y: kid.y - 2, kid } : { x: w.gate.x + (me.x < w.gate.x ? 1 : -1) * line * 3, y: w.gate.y, gate: true };
  if (me.hand?.kid) {
    // carry a sleeper to the nearest light
    const s = shelters.filter((q) => !q.wake).sort((a, b) => time(a.x, a.y) - time(b.x, b.y))[0];
    if (s && go(s.x, s.y)) tap(me, 'a');
    return;
  }
  const next = (from) => Math.min(...shelters.map((s) => nav.far[nav.under(from.x, from.y).i][nav.under(s.x, s.y).i] + s.wake + Math.abs(from.x - s.x) / 200));
  const need = mine && beacon.cells ? 0.9 : next(goal) + 0.7;
  if (time(goal.x, goal.y) + (goal.gate ? 0.3 : need) < spare - skill.care) {
    if (kid?.state === 'off' && mine && beacon.cells && Math.hypot(kid.x - me.x, kid.y - me.y) < 14) return stay(), void tap(me, 'a');
    if (go(goal.x, goal.y) && kid) {
      if (kid.state === 'off' && !mine) tap(me, 'a');
    }
    return;
  }
  // No time: into a ring, or make one.
  const s = shelters.filter((q) => time(q.x, q.y) + q.wake < eta - 0.15).sort((a, b) => time(a.x, a.y) + a.wake - time(b.x, b.y) - b.wake)[0];
  if (mine && beacon.cells && (!s || time(s.x, s.y) > 1.2)) {
    if (eta < 1.05 && me.ground) {
      stay();
      if (!me.fresh) tap(me, 'a');
      return;
    }
    if (time(goal.x, goal.y) < eta - 1) go(goal.x, goal.y);
    else if (me.ground) stay();
    else go(me.x, me.y);
    return;
  }
  if (s) {
    const from = me.x < s.x ? 1 : -1;
    m.side = line && Math.abs(me.x - s.x) > 14 ? from : m.side || 0;
    const there = go(s.x + (m.side * line * 3 || 0), s.y);
    if (there && mine && beacon.cells < 3 && 'OE'.includes(s.r.kind) && !me.fresh && eta < 1.5) tap(me, 'a');
    return;
  }
  // too late for anything but hope
  if (me.ground) stay();
  else go(me.x, me.y);
}

const fights = {
  turtle(w, { me, i, eta, nav, go, stay }) {
    const b = w.boss,
      stone = b.stone;
    if (me.hand) {
      const high = (me.plan.high ||= me.x < 224 ? { x: 88, y: 126 } : { x: 360, y: 126 });
      if (go(high.x, high.y) && eta < 1.6 && !me.fresh) tap(me, 'a');
      return;
    }
    me.plan.high = null;
    if (stone && stone.state === 'set' && w.inside(stone, me, 3)) return stay();
    if (stone && stone.state !== 'held') {
      const d = Math.hypot(stone.x - me.x, stone.y - me.y);
      if (d < 15) return stay(), void tap(me, 'a');
      if (d < 110 && me.cool <= 0 && w.clear({ x: me.x, y: me.y - 10 }, { x: stone.x, y: stone.y - 6 })) {
        me.dir = i.x = Math.sign(stone.x - me.x) || 1;
        i.x *= 0.4;
        i.y = stone.y < me.y - 40 ? -1 : 0;
        return void tap(me, 'b');
      }
      return void go(stone.x, stone.y - 2, 5);
    }
    // Stand between it and the far wall, then hop over the charge.
    if (b.state === 'charge' && Math.abs(b.x - me.x) < 62 && Math.sign(me.x - b.x) === b.dir) return void ((i.j = true), (i.x = -b.dir));
    if (!me.ground) return void ((i.j = me.vy > -40 && Math.abs(me.x - b.x) < 40), (i.x = Math.sign(me.x - b.x) || 1));
    if (Math.abs(me.x - b.x) < 58 && b.state !== 'daze') return void ((i.x = Math.sign(me.x - b.x) || 1), (i.j = me.x < 24 || me.x > w.wide - 24));
    if (me.y < 170) return void go(clamp(me.x, 60, 390), 174);
    i.x = i.j = i.y = 0;
  },
  hawk(w, { me, i, eta, nav, go, stay }) {
    const b = w.boss;
    if (['mark', 'dive'].includes(b.state) && b.goal && me.ground && Math.abs(b.goal.x - me.x) < 34 && eta > 0.5) return void ((i.j = false), (i.x = me.x < 40 || (me.x > 160 && me.x < 230) || (me.x > 330 && me.x < 400) ? 1 : -1));
    if (me.hand) {
      if (go(clamp(me.x, 24, 456), me.y - 2, 200) && me.ground && eta < 1 && !me.fresh) tap(me, 'a');
      return;
    }
    const stone = b.stone;
    if (stone && stone.state === 'set' && w.inside(stone, me, 2) && eta < 1.5) return stay();
    if (stone && stone.state !== 'held') {
      if (Math.hypot(stone.x - me.x, stone.y - me.y) < 15) return stay(), void tap(me, 'a');
      return void go(stone.x, stone.y - 2, 5);
    }
    const plume = w.shots.find((s) => Math.abs(s.x + s.vx * 0.5 - me.x) < 17 && s.y < me.y && s.y > me.y - 80);
    if (plume && me.ground) return void ((i.j = false), (i.x = me.x < 30 || (me.x > 176 && me.x < 200) ? 1 : me.x > 450 || (me.x > 290 && me.x < 310) ? -1 : Math.sign(me.x - plume.x - plume.vx * 0.5) || 1));
    const o = b.orb,
      d = Math.hypot(o.x - me.x, o.y - me.y + 10);
    if (d < 108 && me.cool <= 0 && !me.hook) {
      const dx = o.x - me.x,
        dy = o.y - me.y + 10;
      i.j = false;
      i.x = Math.abs(dx) > Math.abs(dy) * 0.45 ? Math.sign(dx) : 0;
      i.y = -dy > Math.abs(dx) * 0.45 ? -1 : 0;
      return void tap(me, 'b');
    }
    const post = o.x < 240 ? { x: 128, y: 174 } : { x: 352, y: 174 };
    go(post.x, post.y, 20);
  },
  // Waits beside the light it is curled round and pulls that light away at the last moment.
  worm(w, { me, i, eta, go, stay }) {
    const b = w.boss,
      c = b.cores[b.i],
      left = me.x < 248;
    if (me.hand) return stay(), void (me.ground && !me.fresh && tap(me, 'a'));
    if (b.cores.some((q) => q.state === 'set' && Math.abs(q.x - q.home.x) > 6 && w.inside(q, me)) && eta < 2) return stay();
    const post = b.i === 1 ? { x: left ? 176 : 320, y: 110 } : { x: b.i ? 318 : 162, y: 190 };
    const there = go(post.x, post.y, 5);
    if (there && b.state === 'up' && eta < 1.2 && eta > 0.4) {
      me.dir = Math.sign(c.x - me.x);
      i.x = me.dir * 0.4;
      tap(me, 'b');
    }
  },
  core(w, { me, i, eta, nav, go, stay }) {
    const b = w.boss,
      free = w.beacons.find((q) => q.state !== 'held' && q.y > 0);
    const hand = b.hands.find((h) => ['hunt', 'hold', 'slam'].includes(h.state) && Math.abs(h.x - me.x) < 36);
    if (hand && hand.state !== 'hunt' && me.ground && !me.wind && eta > 0.6) return void ((i.x = me.x < 60 || (me.x > 256 && me.x < 440) ? 1 : -1));
    if (me.hand) {
      const left = me.x < b.x,
        x = left ? 122 : 390;
      const there = go(x, 126);
      if (me.wind || (there && me.ground)) {
        i.x = left ? 0.3 : -0.3;
        i.j = false;
        i.a = !me.fresh && w.pulse.front === null && w.pulse.t < 3.2 && me.wind < 0.5;
        if (me.wind && !i.a && b.open < 0.6) i.a = true;
      }
      return;
    }
    const ring = w.rings.find((r) => r.kind === 'H');
    if (!w.pulse.off && (eta < nav.time(me, ring.x, ring.y) + 1.6 || !free)) return void go(ring.x, ring.y);
    if (free) {
      if (Math.hypot(free.x - me.x, free.y - me.y) < 15) return stay(), void tap(me, 'a');
      return void go(free.x, free.y - 2, 4);
    }
    if (me.ground) stay();
    else go(me.x, me.y);
  },
};

function play(index, { level = 'normal', seed = 5, care = 0.25, react = 3 + (seed % 3), limit = 400, watch } = {}) {
  const log = {};
  const w = new World(level, (n, d, why) => ((log[n + (why ? ':' + why : '')] = (log[n + (why ? ':' + why : '')] || 0) + 1), watch?.(n, d, why)), seeded(seed * 7919));
  w.load(missions[index], [{ human: true, team: 0 }]);
  for (let n = 0; w.t < limit && w.status === 'play'; n++) {
    if (n % react === 0) pilot(w, { care });
    w.update(1 / 60);
  }
  return { w, log, status: w.status, hp: w.robots[0].hp, saved: w.saved, kids: w.kids.length, t: w.t };
}
function match(arena, minds, seed = 1, limit = 240) {
  const w = new World('normal', () => {}, seeded(seed * 104729));
  w.think = think;
  w.load(arenas[arena], minds.map((ai) => ({ ai })), true);
  for (; w.t < limit && w.status === 'play'; ) w.update(1 / 60);
  return w;
}
// A mission has to be winnable on every level, and by most tries on the normal one.
function proof(test, i) {
  test(`${i + 1} ${missions[i].name}`, () => {
    const wins = (level, tries) => Array.from({ length: tries }, (_, k) => play(i, { level, seed: k + 1, limit: 240 })).filter((r) => r.status === 'clear');
    const usual = wins('normal', 6);
    assert.ok(usual.length >= 3, `${usual.length} of 6 on normal`);
    assert.ok(wins('easy', 3).length >= 2, 'easy');
    assert.ok(wins('hard', 6).length >= 1, 'hard');
    // nobody has to be left behind
    assert.ok(usual.some((r) => r.saved === r.kids), 'everybody saved');
  });
}
module.exports = { play, match, seeded, pilot, proof };
