// A player for the tests. It steers and dashes through the same input as a person, a little late and a little off.
const S = require('./game.js');
const { Game, turn, clamp, far, CELL, TAU } = S;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Steps from the goal to every cell, wormholes included. The head then walks downhill.
function field(g, goal) {
  const W = g.cols,
    n = g.free.length,
    d = new Int32Array(n).fill(-1),
    todo = [g.cell(goal)];
  d[todo[0]] = 0;
  for (let k = 0; k < todo.length; k++) {
    const i = todo[k],
      x = i % W;
    const next = [x > 0 && i - 1, x < W - 1 && i + 1, i >= W && i - W, i < n - W && i + W];
    for (const p of g.portals) if (g.cell(p.to) === i) next.push(g.cell(p));
    for (const j of next) if (j !== false && d[j] < 0 && (g.free[j] || k === 0)) (d[j] = d[i] + 1), todo.push(j);
  }
  return d;
}
function heading(g, goal) {
  const h = g.head,
    W = g.cols;
  // straight on if nothing is in between
  const D = far(h, goal);
  let free = true;
  for (let s = 8; s < D && free; s += 8) free = g.clear(h.x + ((goal.x - h.x) * s) / D, h.y + ((goal.y - h.y) * s) / D, 7) && !g.portals.some((p) => far(p, { x: h.x + ((goal.x - h.x) * s) / D, y: h.y + ((goal.y - h.y) * s) / D }) < 13);
  if (free) return Math.atan2(goal.y - h.y, goal.x - h.x);
  const d = field(g, goal);
  let i = g.cell(h),
    p = null;
  for (let k = 0; k < 4; k++) {
    let best = i;
    const x = i % W;
    for (const j of [x > 0 && i - 1, x < W - 1 && i + 1, i - W, i + W, x > 0 && i - W - 1, x < W - 1 && i - W + 1, x > 0 && i + W - 1, x < W - 1 && i + W + 1]) if (j !== false && d[j] >= 0 && d[j] < d[best]) best = j;
    if (best === i) break;
    i = best;
    p = { x: (i % W) * CELL + CELL / 2, y: Math.floor(i / W) * CELL + CELL / 2 };
  }
  const gate = g.portals.find((q) => far(q, h) < 34 && d[g.cell(q)] >= 0 && d[g.cell(q)] <= d[g.cell(h)] && d[g.cell(q.to)] < d[g.cell(q)]);
  if (gate) p = gate;
  return p ? Math.atan2(p.y - h.y, p.x - h.x) : Math.atan2(goal.y - h.y, goal.x - h.x);
}

function think(g, me) {
  const h = g.head,
    near = (list) => list.filter((p) => g.reach[g.cell(p)]).reduce((b, p) => (!b || far(p, h) < far(b, h) ? p : b), null);
  const boss = g.boss && !g.boss.dead ? g.boss : null,
    goals = boss ? g.bosses.targets(boss).filter((p) => (p !== boss || !boss.long || boss.state === 'stun') && !(p.wings !== undefined && p.sit < 1)) : g.stars.length ? [...g.seals.filter((s) => !s.broken), ...g.stars.filter((s) => !s.lit), ...(me.secret ? g.faint.filter((s) => !s.found) : [])] : g.foes.filter((f) => f.born >= 1);
  if (!goals.includes(me.goal)) me.goal = null;
  me.goal ||= near(goals);
  const goal = me.goal,
    R = goal ? Math.max(20, (goal.r || 6) + (goal === boss ? 15 : 13)) : 20,
    need = Math.ceil(((R + 3) * TAU) / 8) + 2;
  let a;
  me.hungry = me.hungry ? g.len < need + 6 : g.len < need;
  const apple = near(g.apples.concat(g.beads));
  if (g.exit?.open && !(me.secret && goals.length)) a = heading(g, g.exit);
  else if (goal && !me.hungry && g.reach[g.cell(goal)]) {
    const d = far(goal, h);
    if (d > R + 30) a = heading(g, goal);
    else {
      const th = Math.atan2(h.y - goal.y, h.x - goal.x);
      if (!me.side) me.side = Math.sin(h.a - th) > 0 ? 1 : -1;
      a = th + me.side * (Math.PI / 2 + clamp((d - R) / 16, -1, 1) * 0.95);
    }
    if (d > R + 40) me.side = 0;
  } else if (apple) a = heading(g, apple);
  else a = h.a + 0.5;
  // keep clear of trouble in front
  const bad = [...g.foes.filter((f) => f !== goal && f.born >= 1).map((f) => [f, f.type === 'roller' ? 34 : 26]), ...g.shots.map((s) => [s, 26]), ...g.holes.filter((o) => !o.shut).map((o) => [o, 46])];
  for (const f of g.foes) if (f.body) bad.push(...f.body.map((b) => [b, 20]));
  if (boss) {
    if (boss.kind === 'angler' && goal === boss.lamp) bad.push([boss, 34]);
    else if (boss.kind === 'moths') bad.push(...boss.two.filter((m) => m.wrap <= 0).map((m) => [m, 26]));
    else if (!goals.includes(boss) && boss.kind !== 'hollow') bad.push([boss, boss.state === 'roll' || boss.state === 'charge' || boss.state === 'aim' ? 80 : 50]);
    if (boss.long) bad.push(...boss.body.map((b) => [b, 22]));
    if (boss.kind === 'hollow' && (boss.state === 'whole' || boss.state === 'mend')) bad.push([boss, 96]);
  }
  let x = Math.cos(a),
    y = Math.sin(a);
  for (const [p, r] of bad) {
    const d = far(p, h) || 1;
    if (d < r) (x += ((h.x - p.x) / d) * me.care * (1.6 - d / r) * 1.5), (y += ((h.y - p.y) / d) * me.care * (1.6 - d / r) * 1.5);
    if (d < 17 && g.len > 20 && g.dash <= 0 && g.random() < 0.1 * me.care) g.input.dash = true;
  }
  g.input.aim = Math.atan2(y, x) + (g.random() - 0.5) * me.sway;
}
// Plays one room to its end. skill: care 0..1, sway radians, late frames between decisions.
function play(g, skill = {}, limit = 240) {
  const me = { care: 1, sway: 0.25, late: 8, secret: false, ...skill };
  for (let n = 0; g.status === 'play' && g.t < limit; n++) {
    if (n % me.late === 0) think(g, me);
    g.update(1 / 60);
  }
  return g;
}
// The whole journey, trying each room again after a loss.
function journey(mode, seed, skill, tries = 8) {
  const g = new Game(mode, () => {}, seeded(seed * 7919 + 13)),
    log = [];
  for (let i = 0; i < 18; i++) {
    const kept = [...g.kinds],
      secrets = g.secrets;
    let n = 0,
      sum = 0;
    do {
      n++;
      g.kinds = [...kept];
      g.secrets = secrets;
      g.load(i);
      play(g, skill);
      sum += g.t;
    } while (g.status !== 'clear' && n < tries);
    log.push({ i, n, t: Math.round(g.t), len: g.len, ok: g.status === 'clear', killer: g.killer });
    if (g.status !== 'clear') break;
  }
  return { g, log, won: g.status === 'clear' && g.index === 17 };
}
module.exports = { seeded, play, think, journey };
