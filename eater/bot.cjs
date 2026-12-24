// A player for the tests. It steers with the same input as a person and looks a few times a second.
const { Hole, START, turn } = require('./game.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TAU = Math.PI * 2;

function think(g, b) {
  const m = g.me, S = g.pace, v = 112 * S, i = g.input;
  let best = -1e9, dir = 0, still = false;
  const duel = g.holes.find((h) => !h.asleep && (g.boss?.hole === h || h.near)),
    boss = g.boss && g.boss.kind !== 'duel' ? g.boss : null;
  const aim = boss ? (boss.parts?.length ? boss.parts.reduce((a, q) => (Math.hypot(q.x - m.x, q.y - m.y) < Math.hypot(a.x - m.x, a.y - m.y) ? q : a)) : boss) : null;
  const food = g.things.filter((o) => o.r < m.R * 0.9 && !o.home && !(o.kind === 'pulsar' && m.R < o.r * 1.8) && Math.abs(o.x - m.x) < 420 * S && Math.abs(o.y - m.y) < 420 * S);
  const solid = g.things.filter((o) => (o.r >= m.R * 0.9 || o.home) && Math.hypot(o.x - m.x, o.y - m.y) < o.r + 200 * S);
  for (let k = 0; k <= 20; k++) {
    const a = (k / 20) * TAU, go = k < 20 ? v : 0, vx = Math.cos(a) * go, vy = Math.sin(a) * go;
    let s = 0;
    for (const T of [0.35, 0.8]) {
      const x = m.x + vx * T, y = m.y + vy * T;
      if (Math.hypot(x, y) > 1150) s -= 6;
      for (const o of solid) {
        const d = Math.hypot(o.x - x, o.y - y), hot = o.kind === 'star' || o.kind === 'sun' || o.kind === 'pulsar';
        if (d < o.r + m.R * (o.home ? 2.4 : hot ? 1.8 : 1.05)) s -= o.home ? (b.kind ? 30 : 0) : hot ? 25 : 4;
      }
      for (const q of g.shots) if (Math.hypot(q.x + q.vx * T - x, q.y + q.vy * T - y) < m.R + q.r + 14 * S) s -= q.kind === 'net' ? 7 : 16;
      for (const h of g.holes) {
        const d = Math.hypot(h.x + h.vx * T - x, h.y + h.vy * T - y);
        if (h.laps && d < h.R * 1.35 + m.R) s -= 28;
        if (h.state === 'beams' && Math.abs(Math.sin(Math.atan2(y - h.y, x - h.x) - h.a - (h.warm > 0 ? 0 : h.spin * T))) * d < h.R * 0.3 + m.R * 1.1) s -= 22;
      }
      if (boss) {
        const d = Math.hypot(boss.x - x, boss.y - y);
        if (d < boss.r * (boss.parts?.length ? 1.9 : 1) + m.R * 1.3) s -= 26;
        if (boss.sweep > 0) {
          // the ray turns: keep out of all it still has to cover
          const left = Math.min(1.1, boss.sweep) * 0.42, off = turn(Math.atan2(y - boss.y, x - boss.x) - boss.ray) * boss.way, slack = (14 * S + m.R * 1.1) / d;
          if (off > -slack && off < Math.min(left, 0.42 * T + 0.1) + slack) s -= 24;
        }
      }
      const lamps = [...g.things.filter((o) => o.kind === 'pulsar'), ...(g.boss?.kind === 'keeper' ? [g.boss] : [])];
      const n = g.beat.n + (g.beat.t + T > (g.beat.of || 1) - 0.1 ? 1 : 0);
      if (g.beat.t + T > (g.beat.of || 1) - 0.15)
        for (const o of lamps) {
          const d = Math.hypot(x - o.x, y - o.y);
          if (d < g.flash(o) + m.R) for (let j = 0; j < (o.arms || 2); j++) if (Math.abs(turn(Math.atan2(y - o.y, x - o.x) - g.arm(o, n, j))) < (m.R * 0.9 + 8) / d) s -= 18;
        }
      for (const w of g.waves) if (!w.met && Math.abs(Math.hypot(x - w.x, y - w.y) - w.r - w.v * T) < 40) s -= 1;
    }
    // where to
    const x = m.x + vx * 0.6, y = m.y + vy * 0.6;
    if (duel && g.boss?.hole === duel || (duel && duel.laps && m.R > 24)) {
      const d = Math.hypot(x - duel.x, y - duel.y);
      if (duel.laps) {
        const want = duel.R * 2.2 + m.R * 1.3, step = turn(Math.atan2(y - duel.y, x - duel.x) - Math.atan2(m.y - duel.y, m.x - duel.x)) * (duel.sweep < 0 ? -1 : 1);
        s += 7 * step - (Math.abs(d - want) / want) * 6;
      } else s -= (d / v) * 4;
    } else if (aim && g.disk > (b.low ? 4 : 12)) {
      const d = Math.hypot(x - aim.x, y - aim.y), want = g.beam.long * 0.95 + aim.r * 0.5;
      s -= (Math.abs(d - want) / want) * 7;
    } else for (const o of food) {
      const d = Math.hypot(o.x - x, o.y - y) + 12 * S;
      s += (o.r * o.r / (m.R * m.R)) * 60 * (20 * S / d) + 14 * S / d;
    }
    s += Math.cos(a - b.dir) * 0.25 + g.random() * b.slip;
    if (s > best) (best = s), (dir = a), (still = k === 20);
  }
  b.dir = dir;
  b.best = best;
  Object.assign(i, still ? { x: 0, y: 0 } : { x: Math.cos(dir), y: Math.sin(dir) });
  // the jet: at bosses, at walls when hungry, through the star's shell
  i.jet = false;
  if (aim && g.disk > 1 && best > -8) {
    const a = Math.atan2(aim.y - m.y, aim.x - m.x), d = Math.hypot(aim.x - m.x, aim.y - m.y);
    if (b.fuel || g.disk > 35) b.fuel = g.disk > 3;
    if (b.fuel && d < g.beam.long * 1.45 + aim.r) {
      // near: flee and burn it from behind; far: ahead, coming closer
      const away = d < g.beam.long * (b.away ? 1.3 : 0.75) + aim.r ? Math.PI : 0;
      b.away = away;
      (i.x = Math.cos(a + away)), (i.y = Math.sin(a + away)), (i.jet = Math.abs(turn(a + away - g.aim)) < 0.5);
    }
  } else if (!g.boss && g.disk > 60) {
    const o = solid.find((q) => !q.home && q.kind !== 'sun' && q.kind !== 'star' && Math.hypot(q.x - m.x, q.y - m.y) < g.beam.long * 0.8 + q.r);
    if (o && food.length < 14) b.wall = o;
  }
  if (b.wall) {
    if (b.wall.gone || g.disk < 4 || g.boss) b.wall = null;
    else {
      const a = Math.atan2(b.wall.y - m.y, b.wall.x - m.x);
      (i.x = Math.cos(a)), (i.y = Math.sin(a)), (i.jet = Math.abs(turn(a - g.aim)) < 0.4);
    }
  }
  if (b.pierce && g.waves.some((w) => !w.met && Math.hypot(m.x - w.x, m.y - w.y) - w.r < 90 * S && Math.hypot(m.x - w.x, m.y - w.y) > w.r)) i.jet = true;
}
// Plays until the scale is won or time is up. Returns the state.
function live(g, skill = {}, limit = 420) {
  const b = { dir: 0, kind: true, slip: 0.3, look: 8, pierce: true, ...skill };
  for (let n = 0; g.t < limit && g.status !== 'over' && g.status !== 'clear'; n++) {
    if (n % b.look === 0) think(g, b);
    g.update(1 / 60);
  }
  return g;
}
function campaign(mode, seed, skill = {}, limit = 420) {
  const log = [], g = new Hole(mode, (n, d) => n === 'hurt' && (log.by[d] = (log.by[d] || 0) + 1), seeded(seed * 7919));
  log.by = {};
  let tries = 0;
  for (;;) {
    const at = g.snapshot();
    g.woke = 0;
    live(g, skill, limit);
    if (g.status !== 'clear') {
      const boss = g.boss && { eaten: g.eaten, homes: g.things.filter((o) => o.home).map((o) => o.name) };
      log.push({ i: g.index, end: g.status, t: Math.round(g.t), R: Math.round(g.me.R), by: g.by, boss: g.boss?.name });
      if (++tries > (skill.tries ?? 8)) return { g, log, won: false, tries };
      g.restore(at, boss);
      continue;
    }
    log.push({ i: g.index, end: 'ok', t: Math.round(g.t), hp: g.hp, homes: g.homes });
    if (g.index === 5 && mode !== 'endless') return { g, log, won: true, tries };
    g.take(g.offer()[Math.floor(g.random() * 3)]);
    g.next();
  }
}
module.exports = { live, think, campaign, seeded, Hole, START };
