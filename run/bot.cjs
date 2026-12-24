// A pilot for the tests. Looks 0.6 s ahead along nine courses and takes the safest one that keeps a target in line.
const { Flight, HIGH } = require('./game.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ways = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) ways.push([x, y, false], [x, y, true]);

function think(g, skill) {
  const p = g.ship;
  let best = null;
  const target = [...g.foes.filter((f) => f.x > p.x + 20 && f.x < g.wide), ...(g.boss ? g.boss.parts.filter((q) => !q.dead && !q.shut && !q.after.some((n) => g.boss.parts.some((o) => o.name === n && !o.dead))) : [])].sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
  let danger = 0;
  for (const [x, y, focus] of ways) {
    const n = Math.hypot(x, y) || 1,
      v = focus ? 58 : 128;
    let cost = 0;
    for (const t of [0.08, 0.18, 0.3, 0.45, 0.65]) {
      const k = 1.2 - t;
      const X = Math.max(12, Math.min(g.wide - 16, p.x + (x / n) * v * t)),
        Y = Math.max(7, Math.min(HIGH - 7, p.y + ((y / n) * v + g.wind) * t));
      const ahead = g.boss ? 0 : g.stage.speed * t;
      const room = g.room(X + ahead, Y);
      if (room < 9) cost += (9 - room) * 9 * k;
      for (const b of g.shots) {
        const d = Math.hypot(b.x + b.vx * t - X, b.y + b.vy * t - Y);
        if (d < 11) cost += (11 - d) * (d < 5 ? 14 : 2) * k;
      }
      for (const f of g.foes) {
        const d = Math.hypot(f.x - (f.kind === 'ram' && f.t > 1.9 ? 330 : 60) * t - X, f.y - Y) - f.r;
        if (d < 14) cost += (14 - d) * 6 * k;
      }
      if (g.boss) for (const q of [...g.boss.parts.filter((q) => !q.dead), ...(g.boss.body || [])]) {
        const d = Math.hypot(q.x - X, q.y - Y) - (q.r || 8);
        if (d < 26) cost += (26 - d) * 5 * k;
      }
      for (const b of g.beams) if (X < b.x && Math.abs(b.y - Y) < b.h / 2 + 7 && b.t + t > b.warn - 0.25) cost += 60 * k;
      for (const b of g.strikes) if (Math.abs(b.x - X) < 15 && b.t + t > 0.8) cost += 50 * k;
    }
    if (!x && !y && !focus) danger = cost;
    const X = p.x + (x / n) * v * 0.3,
      Y = p.y + (y / n) * v * 0.3;
    cost += Math.abs(X - g.wide * 0.2) * 0.05 + (target ? Math.abs(target.y - Y) * 0.09 : Math.abs(108 - Y) * 0.03) + (focus ? 0.4 : 0);
    if (!best || cost < best.cost) best = { cost, x, y, focus };
  }
  g.input = { x: best.x, y: best.y, focus: best.focus };
  if (skill.burn && (best.cost > 45 || (g.flow > 92 && (danger > 6 || g.boss)))) g.ignite();
}
// Flies one stage from the start, going back to the last checkpoint when shot down.
function fly(index, mode = 'normal', { seed = 5, tries = 6, burn = true, react = 4, mods = {}, wide = 384, cores = 0 } = {}) {
  const g = new Flight(mode, () => {}, seeded(seed * 7919), wide);
  g.mods = { ...mods };
  g.cores = cores;
  g.load(index);
  let lost = 0;
  for (let i = 0; g.status !== 'clear'; i++) {
    if (g.status === 'over') {
      if (++lost > tries) break;
      g.load(index, g.part);
    }
    if (g.status === 'supply') g.fit(g.offer()[0]), g.onward();
    if (i % react === 0) think(g, { burn });
    g.update(1 / 60);
    if (g.t > 400) break;
  }
  g.lost = lost;
  return g;
}
module.exports = { fly, seeded };
