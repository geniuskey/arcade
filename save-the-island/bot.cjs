// A captain for the tests. It uses the player's own input and thinks only a few times a second.
const { Battle, Voyage, stops, rooms, HELM, ROPE, solve, fall, zoneAt } = require('./game.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function think(g, b) {
  const p = g.me,
    i = g.input,
    c = g.context();
  i.press = false;
  i.at = b.go = b.hold = null;
  const go = (at) => {
    b.go = at;
    const w = g.route(p, at);
    return !w.x && !w.y && !p.climb;
  };
  const near = (list) => list.reduce((a, q) => (!a || Math.abs(q.x - p.x) + Math.abs(q.level - p.level) * 50 < Math.abs(a.x - p.x) + Math.abs(a.level - p.level) * 50 ? q : a), null);
  if (c?.type === 'swing') return void (i.press = true);
  const foe = g.foes.find((f) => !f.gone);
  const danger = foe && ((foe.state === 'charge' && foe.x < 84 + foe.len / 2 + 60) || g.shots.some((s) => s.kind === 'torp' && s.x < 125));
  const coming = foe && (foe.state === 'charge' || foe.state === 'warn' || g.shots.some((s) => s.kind === 'torp'));
  if (coming && b.turns && g.rest < 1 && !g.holes.some((h) => h.zone === 6)) return void (go(HELM) && danger && (i.press = true));
  if (b.arms && g.arms.length) return void go({ level: 0, x: near(g.arms.map((a) => ({ x: a.x, level: 0 }))).x });
  if (g.pirates.length) return void go(near(g.pirates));
  const fire = [1, 2, 8, 4, 0, 3, 5, 6, 7].find((z) => g.fire[z]);
  if (fire !== undefined) return void (go({ level: rooms[fire].level, x: Math.max(rooms[fire].x0 + 9, Math.min(rooms[fire].x1 - 9, p.x)) }), (b.hold = ['douse']));
  if (g.boat?.state === 'near' && b.boats && g.load < 1.8) return void (go({ level: 0, x: ROPE.x - 4 }), (b.hold = ['rope', 'fix']));
  const wet = g.holes.filter((h) => h.wet).map((h) => ({ x: h.x, level: rooms[h.zone].level }));
  if (wet.length > b.brave || (g.load > 1.2 && wet.length)) return void (go(near(wet)), (b.hold = ['fix']));
  if (g.load > 1.5) return void (go({ level: 2, x: 0 }), (b.hold = ['pump', 'fix']));
  if (!foe) return;
  const guns = g.guns.filter((q) => g.works(q));
  const gun = near(guns);
  if (!gun) return void (go(near(g.holes.map((h) => ({ x: h.x, level: rooms[h.zone].level }))) || { level: 2, x: 0 }), (b.hold = ['pump', 'fix']));
  if (!go(gun)) return;
  const m = g.out(g.ship, gun.mx, gun.my);
  let x = foe.x,
    y = foe.y - 2;
  if (foe.plated) {
    const port = foe.guns.find((q) => q.mark && !q.gone);
    if (!port) return;
    x += port.x;
    y = foe.y - 14;
  } else if (foe.low && foe.state === 'under') (x -= 6), (y = foe.y - 33);
  const tricky = foe.id === 'swift' || foe.ram || (foe.id === 'flag' && !foe.plated);
  g.kind = tricky && foe.sail > 0 && g.stock.chain > 0 && b.wise ? 'chain' : foe.sail > 0 && g.stock.fire > 0 && !foe.burn && !foe.plated && b.wise ? 'fire' : 'ball';
  if (g.kind === 'chain') y = foe.y - 66;
  if (g.shown(foe) < 0.2) return;
  const t = (x - m.x) / 190;
  const drift = b.last?.f === foe ? (foe.x - b.last.x) / Math.max(0.05, g.t - b.last.t) : 0;
  b.last = { f: foe, x: foe.x, t: g.t };
  const want = solve(x + drift * t * 0.7 - m.x, y - m.y, g.wind) + g.ship.a + b.sway * Math.sin(g.t * 7.3);
  // point the hand so that the barrel ends up there
  i.at = { x, y: gun.my + fall(want, x - gun.mx, g.wind) };
  if (Math.abs(Math.max(gun.low, want) - gun.aim) < 0.03 && gun.load >= 1) i.press = true;
}
const skills = {
  good: { turns: true, arms: true, boats: true, wise: true, brave: 0, sway: 0.02, every: 9 },
  plain: { turns: true, arms: true, boats: true, wise: false, brave: 1, sway: 0.06, every: 18 },
  clumsy: { turns: false, arms: false, boats: false, wise: false, brave: 3, sway: 0.12, every: 30 },
};
function fight(g, skill = 'plain', limit = 240) {
  const b = { ...skills[skill] };
  for (let n = 0; g.t < limit && g.status === 'play'; n++) {
    if (n % b.every === 0) think(g, b);
    // Feet and hands follow the last decision without pause.
    const w = b.go && g.status === 'play' ? g.route(g.me, b.go) : { x: 0, y: 0 };
    g.input.x = w.x;
    g.input.y = w.y;
    g.input.act = !!b.hold?.includes(g.context()?.type);
    g.update(1 / 60);
    b.peak = Math.max(b.peak || 0, g.load);
  }
  g.peak = b.peak;
  return g;
}
// One stop, with the refits a player would have by then.
function stopAt(at, { mode = 'normal', skill = 'plain', seed = 1, picks = true } = {}) {
  const r = seeded(seed * 7919 + at * 31 + 5),
    v = new Voyage(mode, r);
  while (v.at < at) {
    if (stops[v.at].meet) v.meet(['raft', 'light'].indexOf(stops[v.at].meet) ? (r() < 0.5 ? 'beacon' : 'goods') : r() < 0.5 ? 'gun' : 'wood');
    else {
      if (picks) v.mount(v.offer()[0]);
      v.at++;
    }
  }
  return fight(v.battle(() => {}, r), skill);
}
module.exports = { fight, stopAt, seeded, skills, think, Battle, zoneAt };
