// A guard for the tests. Uses only pointer, grab and release, with a human reaction time.
const { Watch, levels, ORBIT, turn, react } = require('./game.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const dist = (o) => Math.hypot(o.x, o.y);

function guard(g, { react: delay = 0.25, blur = 0.06, throws = true } = {}, random = seeded(5)) {
  let wait = 0,
    left = 400;
  while (g.status === 'play' && left > 0) {
    left -= 1 / 60;
    if ((wait -= 1 / 60) <= 0) {
      wait = delay * (0.7 + random() * 0.6);
      if (g.energy >= 100 && g.rocks.filter((b) => !b.mine && !b.held && !b.idle && dist(b) < 150).length > 3) g.pulse();
      const b = g.held[0];
      if (b && throws) {
        // Throw at raiders or at the rock that lands next, ahead of it, best of all something it reacts with.
        const v = 260,
          s = g.sat;
        const list = [...g.ships, ...g.rocks.filter((o) => !o.mine && !o.held && !o.idle && dist(o) < 230)]
          .map((o) => ({ o, off: Math.abs(turn(Math.atan2(o.y - s.y, o.x - s.x) - Math.atan2(o.y, o.x))), worth: (o.boss ? 160 : o.kind && o.kind !== 'part' ? 90 : 0) + (react(b.el, o.el) ? 60 : 0) - dist(o) - Math.abs(turn(Math.atan2(o.y, o.x) - s.a)) * 60 }))
          .sort((x, y) => y.worth - x.worth);
        if (list.length || b.power >= 1) {
          const o = list[0]?.o || { x: s.x * 3, y: s.y * 3 };
          const d = Math.hypot(o.x - s.x, o.y - s.y) / v,
            x = o.x + (o.vx || 0) * d, y = o.y + (o.vy || 0) * d;
          if (Math.abs(turn(Math.atan2(y, x) - s.a)) < 0.5 && b.power > 0.3) {
            const e = (random() - 0.5) * 2 * blur, dx = x - s.x, dy = y - s.y;
            g.aimAt(s.x + dx - dy * e, s.y + dy + dx * e);
            g.release();
          } else g.aimAt(x, y);
        }
      } else {
        const next = g.rocks.filter((o) => !o.mine && !o.held && !o.idle).sort((x, y) => dist(x) - dist(y))[0] || (g.ships.length ? g.rocks.filter((o) => o.idle || o.mine).sort((x, y) => dist(x) - dist(y))[0] : null);
        if (next) {
          g.aimAt(next.x, next.y);
          if (!g.holding) g.grab(false);
        }
      }
    }
    g.update(1 / 60);
  }
  return g;
}
// The same with nothing but the keys: left, right, hold, let go.
function keysGuard(g, { react: delay = 0.3 } = {}, random = seeded(5)) {
  let wait = 0, left = 400;
  while (g.status === 'play' && left > 0) {
    left -= 1 / 60;
    if ((wait -= 1 / 60) <= 0) {
      wait = delay * (0.7 + random() * 0.6);
      if (g.energy >= 100 && g.rocks.filter((b) => !b.mine && !b.held && !b.idle && dist(b) < 150).length > 3) g.pulse();
      const b = g.held[0];
      const next = g.rocks.filter((o) => !o.mine && !o.held && !o.idle).sort((x, y) => dist(x) - dist(y))[0] || g.ships[0];
      const off = next ? turn(Math.atan2(next.y, next.x) - g.sat.a) : 0;
      g.swing(Math.abs(off) > 0.25 ? Math.sign(off) : 0);
      if (!g.holding) g.grab(true);
      else if (b && b.power > 0.4 && g.target) g.release();
    }
    g.update(1 / 60);
  }
  return g;
}
// Whole campaign: takes the first offer, rebuilds what it can.
function campaign(mode, seed, skill, nights = 12) {
  const random = seeded(seed),
    g = new Watch(mode, () => {}, random),
    log = [];
  let tries = 0;
  for (let i = 0; i < nights; ) {
    const save = g.snapshot(),
      t = g.time;
    (skill.keys ? keysGuard : guard)(g, skill, random);
    log.push(`${i + 1}:${g.status === 'clear' ? '' : 'X'}${g.living}c ${g.panels.filter(Boolean).length}p ${(g.time - t).toFixed(0)}s ${g.ore.toFixed(0)}o`);
    if (g.status !== 'clear') {
      if (++tries > 6) break;
      g.again(save);
      continue;
    }
    const pick = g.offer()[0];
    if (pick) g.take(pick);
    while (g.rebuild('city'));
    g.rebuild('shield');
    for (let id; (id = g.offer()[0]) && g.rebuild('more'); ) g.take(id);
    if (++i < nights) g.load(i);
  }
  return { g, log, tries };
}
module.exports = { Watch, levels, guard, keysGuard, campaign, seeded, ORBIT };
