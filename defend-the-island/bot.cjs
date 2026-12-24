// A player for the tests: builds where the routes pass, fires the castle gun by hand, knows nothing hidden.
const { Siege, towers } = require('./game.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function play(index, { mode = 'normal', perks, seed = 5, build = true, gun = true, skill = 1, limit = 1500, waves = 99, magic = true } = {}) {
  const g = new Siege(index, { mode, perks, random: seeded(seed) });
  // How many steps of route each spot covers, over both tides.
  const cells = [];
  g.lanes.forEach((_, i) => ['high', 'low'].forEach((tide) => {
    const r = g.route(i, tide);
    r.sea.slice(-12).forEach((c) => cells.push([...c, 'sea']));
    r.land.forEach((c) => cells.push([...c, 'land']));
  }));
  const cover = (s, r, kind) => cells.filter((c) => (!kind || c[2] === kind) && Math.hypot(c[0] - s.x, c[1] - s.y) <= r).length;
  const fog = g.island.waves.some((w) => /[fG]/.test(w)) || g.endless;
  let think = 0;
  const count = (k) => g.spots.filter((s) => s.tower?.kind === k).length;
  const invest = () => {
    const all = g.spots.filter((s) => s.tower), n = all.length;
    // Grow what stands before spreading out.
    const next = all.filter((s) => s.tower.step < 2).sort((a, b) => b.tower.worth - a.tower.worth);
    if (n >= 3 && next.length && (n >= 9 || next.filter((s) => s.tower.step === 0).length > 2 || n % 2 === 0)) {
      const s = next[0], step = s.tower.step ? (s.tower.kind === 'ballista' ? (s.x + s.y) % 2 ? 2 : 3 : s.tower.kind === 'cannon' ? 3 : s.tower.kind === 'light' ? 3 : 2) : 1;
      if (g.cost(s.tower.kind, step) <= g.gold) g.upgrade(s, step);
      if (n >= 6 || g.gold < 130) return;
    }
    const wish = ['ballista', 'cannon', 'ballista', 'cannon', 'tavern', 'cannon', 'ballista', 'oil', 'light', 'cannon'];
    const kinds = [wish[n % wish.length], n % 2 ? 'cannon' : 'ballista', 'ballista', 'cannon'];
    if (g.kinds.includes('bell') && n >= 6 && !count('bell')) kinds.unshift('bell');
    if (g.kinds.includes('whirl') && count('whirl') < 2 && n >= 3) kinds.unshift('whirl');
    if (fog && count('light') < 1 + (n > 5) && n >= 1) kinds.unshift('light');
    for (const kind of kinds) {
      if (!g.kinds.includes(kind)) continue;
      const def = towers[kind], r = def.steps[0].range;
      const worth = (s) => (kind === 'bell' ? all.filter((o) => Math.hypot(o.x - s.x, o.y - s.y) < 2.6).length : cover(s, r, kind === 'whirl' || kind === 'light' ? 'sea' : kind === 'tavern' || kind === 'oil' ? 'land' : null));
      const [best] = g.spots.filter((s) => !s.tower && s.sea === !!def.sea).map((s) => [s, worth(s)]).sort((a, b) => b[1] - a[1]);
      if (!best?.[1]) continue;
      if (g.build(best[0], kind)) best[0].tower.worth = best[1];
      return; // too dear for now: save up
    }
  };
  if (build) for (let i = 0; i < 4; i++) invest();
  g.call();
  const dt = 1 / 30;
  while (g.status === 'play' && g.t < limit && g.wave < waves) {
    if ((think -= dt) <= 0) {
      think = 0.4 / skill;
      if (build) invest();
      const seen = g.foes.filter((f) => g.visible(f) && f.x > -1 && f.y > -1 && f.x < 18 && f.y < 18);
      if (gun && g.reload <= 0 && seen.length) {
        const f = seen.sort((a, b) => g.left(a) - g.left(b) || a.hp - b.hp)[0];
        const d = Math.hypot(f.x - g.keep.x, f.y - g.keep.y), t = 0.32 + d * 0.055, lead = f.stuck || f.landed || f.foe ? 0 : f.speed * (1 - f.slow) * t;
        g.fire(f.x + Math.cos(f.dir) * lead, f.y + Math.sin(f.dir) * lead);
      }
      if (magic && g.storms && !g.stormWait && seen.length > 4) {
        const best = seen.map((f) => [f, seen.filter((o) => Math.hypot(o.x - f.x, o.y - f.y) < 2.2).length]).sort((a, b) => b[1] - a[1])[0];
        if (best[1] >= 4 || best[0].boss) g.thunder(best[0].x, best[0].y);
      }
      if (magic && g.moon && !g.moonWait) {
        const flat = g.foes.filter((f) => ',W'.includes(g.at(f.cx, f.cy)) && f.cx >= 0);
        if (g.tide === 'low' ? flat.filter((f) => !f.ship).length >= 4 : flat.filter((f) => f.ship).length >= 2) g.pull();
      }
    }
    g.update(dt);
  }
  return g;
}
module.exports = { play, seeded };
