// A driver for the tests. It uses the same input as the player and reacts with human delay.
const { Battle, STEEL, turn } = require('./game.js');
const { Run } = require('./run.js');
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function think(g, brain) {
  const p = g.me,
    i = g.input;
  const foes = g.tanks.filter((t) => t.team && t.type !== 'core');
  const near = (list) => list.reduce((b, t) => (!b || Math.hypot(t.x - p.x, t.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? t : b), null);
  const seen = foes.filter((t) => g.sees(p, t));
  let foe = near(seen) || near(foes) || g.core;
  if (g.kind === 'fortress' && !seen.length) foe = g.core;
  if (!foe || foe.hp <= 0) return Object.assign(i, { x: 0, y: 0, fire: false, shield: false });
  const d = Math.hypot(foe.x - p.x, foe.y - p.y),
    clear = g.sees(p, foe);
  const a = Math.atan2(foe.y - p.y, foe.x - p.x),
    lead = foe.still ? 0 : (d / 250) * 0.8;
  i.aim = Math.atan2(foe.y - p.y + Math.sin(foe.hull) * foe.v * lead, foe.x - p.x + Math.cos(foe.hull) * foe.v * lead) + (g.random() - 0.5) * brain.sway;
  if (foe.type === 'dozer' && foe.stun <= 0) i.fire = d < 200;
  else i.fire = clear || g.kind === 'fortress' ? d < 230 || foe === g.core : false;
  // no use shooting at a raised shield
  if (foe.plate > 0 && Math.cos(a - foe.hull) < 0) i.fire = false;
  // keep a distance and circle; behind slow, thick-fronted tanks if there is room
  // a fortress is entered from its western side, straight through the bricks
  const gate = foe === g.core && p.x < g.core.x - 60 ? { x: g.core.x - 130, y: g.core.y } : null;
  let go = gate && Math.hypot(gate.x - p.x, gate.y - p.y) > 20 && p.x < gate.x ? g.route(p, gate) : gate ? a : !clear && !(g.kind === 'fortress' && d < 200) ? g.route(p, foe) : d > 125 ? a : d < 75 ? a + Math.PI : a + 1.57 * brain.side;
  if (foe.type === 'dozer' && foe.stun > 0) go = Math.atan2(foe.y - Math.sin(foe.hull) * 60 - p.y, foe.x - Math.cos(foe.hull) * 60 - p.x);
  if (foe.type === 'dozer' && (foe.state === 'charge' || foe.state === 'warn')) go = foe.hull + 1.57 * brain.side;
  for (const l of g.lobs) if (Math.hypot(l.tx - p.x, l.ty - p.y) < l.r + 16) go = Math.atan2(p.y - l.ty, p.x - l.tx || 0.1);
  for (const o of [0, 0.7, -0.7, 1.4, -1.4]) {
    const x = p.x + Math.cos(go + o) * 22,
      y = p.y + Math.sin(go + o) * 22;
    if (g.solid(x, y) || g.mines.some((m) => m.team && Math.hypot(m.x - x, m.y - y) < 20)) continue;
    go += o;
    break;
  }
  if (g.random() < 0.02) brain.side *= -1;
  i.x = Math.cos(go);
  i.y = Math.sin(go);
  // raise the shield when a shell is about to land, as often as a person would manage it
  const threat = g.shells.find((s) => {
    if (!s.team || s.seen) return false;
    const dx = p.x - s.x,
      dy = p.y - s.y,
      v = Math.hypot(s.vx, s.vy),
      t = (dx * s.vx + dy * s.vy) / v / v;
    return t > 0 && t < brain.eye && Math.abs(dx * s.vy - dy * s.vx) / v < 18;
  });
  if (threat && !brain.hold) {
    threat.seen = true;
    if (g.random() < brain.care) brain.hold = 5;
  }
  i.shield = brain.hold > 0;
  if (brain.hold) brain.hold--;
}
function fight(g, skill = {}, limit = 150) {
  const brain = { side: 1, hold: 0, sway: 0.14, care: 0.55, eye: 0.17, ...skill };
  for (let n = 0; g.t < limit && g.status === 'play'; n++) {
    if (n % 4 === 0) think(g, brain);
    g.update(1 / 60);
  }
  return g;
}
// The whole run, taking parts that suit each other and roads that keep the tank alive.
function campaign(mode, seed, skill, hull) {
  const random = seeded(seed * 7919 + 13),
    run = new Run(mode, hull, random);
  for (;;) {
    const roads = run.ahead,
      next = run.map[run.act][run.row + 1];
    const taste = (i) => ({ repair: run.hp < run.stats.hp * 0.6 ? 9 : 0, shop: run.scrap > 40 ? 5 : 0, elite: run.hp > run.stats.hp * 0.7 ? 4 : 1, convoy: 3, fortress: 3, fight: 3, boss: 9 })[next[i]];
    const place = run.go(roads.sort((a, b) => taste(b) - taste(a))[0]);
    if (place === 'repair') run.mend(0.5);
    else if (place === 'shop') {
      for (const id of run.offer(4)) if (run.scrap >= run.price(id)) (run.scrap -= run.price(id)), run.mount(id);
    } else {
      const g = fight(new Battle(run.plan(), undefined, random), skill);
      if (g.status !== 'clear') return { run, g, won: false };
      if (run.after(g)) return { run, g, won: true };
      if (!g.lost) run.mount(run.offer(3)[0]);
      if (place === 'elite') run.mount(run.offer(3)[0]);
    }
  }
}
module.exports = { seeded, fight, campaign, think, STEEL, turn };
