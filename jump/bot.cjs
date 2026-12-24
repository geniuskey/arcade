// A player for the tests: finds every crossing between planets, then plays a galaxy for real.
const { Voyage, turn } = require('./game.js');

const voyage = (index, mode = 'normal', random) => {
  const g = new Voyage(mode, undefined, random);
  g.load(index);
  return g;
};
// A light twin of the whole state, to try things out in.
const copy = (g) => {
  const w = Object.assign(Object.create(Voyage.prototype), g, { emit() {} });
  const twins = new Map(g.planets.map((p) => [p, { ...p, lava: p.lava.map((l) => ({ ...l })) }]));
  // The blast may already have taken a planet the hero still remembers.
  const twin = (p) => p && (twins.get(p) || twins.set(p, { ...p }).get(p));
  const move = (o) => ({ ...o, p: twin(o.p) });
  w.planets = g.planets.map((p) => twins.get(p));
  w.items = g.items.map(move);
  w.foes = g.foes.map(move);
  w.goal = g.goal && move(g.goal);
  w.spot = move(g.spot);
  if (g.boss) {
    const eyes = g.boss.eyes.map((e) => ({ ...e }));
    w.boss = { ...g.boss, p: twins.get(g.boss.p), eyes, now: g.boss.now && eyes[g.boss.eyes.indexOf(g.boss.now)], waves: g.boss.waves.map((o) => ({ ...o })), spikes: g.boss.spikes.map((o) => ({ ...o })) };
  }
  w.hero = { ...g.hero, on: twin(g.hero.on), near: twin(g.hero.near) };
  return w;
};

// ---------- a player who thinks one jump ahead ----------
// First find every crossing by trying jumps, then play for real, looking 1 s ahead for danger.
const moves = [];
for (const x of [0, -1, 1]) for (const jets of [[], [0.42], [0.42, 0.85], [0.25, 0.5]]) moves.push({ x, jets });
function leap(g, a, move, start) {
  const w = g; // one twin, wound back before every try
  w.t = start;
  w.status = 'play';
  w.foes = [];
  w.goal = null;
  w.items = [...w.all];
  for (const p of w.planets) w.place(p, start), (p.gone = 0), (p.wear = 0);
  w.carry();
  const h = w.hero;
  h.a = a;
  h.v = h.free = 0;
  h.cells = 2;
  h.spin = 0;
  w.dir = { x: 0, y: 0 };
  w.stick();
  w.steer(move.x, 0);
  w.safe = 99;
  w.hearts = 2;
  w.falls = w.stars = w.dust = 0;
  const had = w.all;
  const from = h.on.id;
  w.jump();
  let t = 0,
    n = 0;
  while (!h.on && t < 4) {
    if (move.jets[n] <= t) n++, w.jump();
    w.update(1 / 60);
    t += 1 / 60;
    if (w.falls) return null;
  }
  const got = had.filter((i) => !w.items.includes(i)).map((i) => had.indexOf(i));
  return h.on ? { from, to: h.on.id, a, move, start, got } : null;
}
function crossings(index) {
  const g = voyage(index),
    edges = [];
  g.all = g.items.filter((i) => i.kind !== 'dust');
  const starts = g.planets.some((p) => p.orbit || p.slide) ? [0, 1.1, 2.3, 3.4, 4.6] : [0];
  for (const p of g.planets)
    for (let i = 0; i < 40; i++) for (const m of moves) for (const s of starts) {
      g.hero.on = g.hero.near = p;
      const e = leap(g, (i / 40) * Math.PI * 2, m, s);
      if (e) edges.push(e);
    }
  return edges;
}
// ---------- whole galaxies, played ----------
// Beam of short plans: hold a direction, maybe jump, maybe use a jet. No knowledge of the map beyond the crossings.
function route(edges, goal) {
  // hops to the goal, and which crossings start the shortest way
  const cost = new Map([[goal, 0]]);
  for (let more = true; more; ) {
    more = false;
    for (const e of edges) {
      const c = (cost.get(e.to) ?? Infinity) + 1 + e.move.jets.length * 0.1;
      if (c < (cost.get(e.from) ?? Infinity)) cost.set(e.from, c), (more = true);
    }
  }
  return cost;
}
function play(index, mode, limit) {
  const g = voyage(index, mode),
    edges = crossings(index).filter((e) => e.from !== e.to && e.move.jets.length < 2),
    routes = new Map(),
    to = (id) => routes.get(id) || routes.set(id, route(edges, id)).get(id);
  let target = null,
    cost;
  const plans = [];
  for (const x of [-1, 0, 1]) for (const [jump, jet] of [[0, 0], [1, 0], [1, 0.42], [1, 0.25]]) plans.push({ x, jump, jet });
  const value = (w) => {
    const h = w.hero,
      p = h.on || h.near;
    const c = cost.get(p.id) ?? 9;
    let v = -c * 1000 - (g.hearts - w.hearts) * 5000 + (w.items.length < g.items.length ? 1 : 0);
    if (w.status === 'over') v -= 1e5;
    if (w.status === 'clear') v += 1e6;
    if (w.stars > g.stars || w.hits) v += 1e5;
    if (p.id === target.p.id) v -= Math.hypot(h.x - target.x, h.y - target.y);
    else {
      let best = 1e3;
      for (const e of edges) if (e.from === p.id && (cost.get(e.to) ?? 99) < c) best = Math.min(best, Math.abs(turn(h.up - e.a)) * p.r);
      v -= best;
    }
    if (!h.on) v -= 15;
    return v;
  };
  while (g.t < limit && g.status === 'play') {
    const stars = g.items.filter((i) => i.kind === 'star');
    const next = g.goal?.lit ? g.goal : stars.map((s) => [s, to(s.p.id).get((g.hero.on || g.hero.near).id) ?? 99]).sort((a, b) => a[1] - b[1])[0][0];
    if (!target || (target !== next && !stars.includes(target))) (target = next), (cost = to(target.p.id));
    let best = null;
    for (const plan of plans)
      for (const len of [0.25, 0.7]) {
        if (plan.jump && !g.hero.on && !g.hero.cells) continue;
        const w = copy(g);
        w.steer(plan.x, 0);
        if (plan.jump) w.jump();
        let jet = plan.jet;
        for (let t = 0; t < 1.5 && w.status === 'play' && w.stars === g.stars; t += 1 / 60) {
          if (jet && t >= jet) (jet = 0), w.jump();
          if (t >= len && w.hero.on) break;
          w.update(1 / 60);
        }
        const v = value(w);
        if (!best || v > best.v) best = { v, plan };
      }
    g.steer(best.plan.x, 0);
    if (best.plan.jump) g.jump();
    for (let i = 0; i < 12; i++) g.update(1 / 60);
  }
  return g;
}

// Greedy play with the same buttons: every 0.1 s try all short plans and keep the best.
function chase(g, limit, value) {
  const plans = [];
  for (const x of [-1, 0, 1]) for (const [jump, jet] of [[0, 0], [1, 0], [1, 0.25], [1, 0.42]]) plans.push({ x, jump, jet });
  while (g.t < limit && g.status === 'play') {
    let best = null;
    for (const { x, jump, jet } of plans) {
      if (jump && !g.hero.on && !g.hero.cells) continue;
      const w = copy(g);
      w.extend = () => {};
      w.steer(x, 0);
      if (jump) w.jump();
      let wait = jet;
      for (let t = 0; t < 1.3 && w.status === 'play'; t += 1 / 60) {
        if (wait && t >= wait) (wait = 0), w.jump();
        if (t > 0.6 && w.hero.on) break;
        w.update(1 / 60);
      }
      const v = value(w) - (g.hearts - w.hearts) * 1e4 - (w.status === 'over' ? 1e6 : 0) - jump * 3;
      if (!best || v > best.v) best = { v, x, jump };
    }
    g.steer(best.x, 0);
    if (best.jump) g.jump();
    for (let i = 0; i < 6; i++) g.update(1 / 60);
  }
  return g;
}

module.exports = { voyage, crossings, play, chase };
