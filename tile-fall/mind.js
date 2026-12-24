'use strict';
// How the computer runs. It presses the same buttons as a person and only looks a few times a second.
(() => {
  const { around, beam, DY, H, GONE } = typeof module !== 'undefined' ? require('./game.js') : window.Tiles;
  const skills = [
    { look: 0.42, slip: 0.34, stomp: 0.2, far: 4, deep: 0, dull: 0.4, blind: 0.6 },
    { look: 0.2, slip: 0.1, stomp: 0.6, far: 12, deep: 4, dull: 0.16, blind: 0.25 },
    { look: 0.1, slip: 0, stomp: 0.95, far: 20, deep: 9, dull: 0.03, blind: 0 },
  ];
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const step = (t, d) => [t.c + around[t.c & 1][d][0], t.r + around[t.c & 1][d][1]];
  const sound = (t) => t && t.state === 0 && !t.loose;

  // Everything one move can reach: a step, a hop over one hole or a long jump over two.
  function moves(g, t) {
    const list = [];
    for (let d = 0; d < 6; d++) {
      let c = t.c,
        r = t.r;
      for (let far = 1; far <= 3; far++) {
        const [a, b] = around[c & 1][d];
        c += a;
        r += b;
        const n = g.cell(t.f, c, r);
        if (g.up(n)) {
          list.push({ n, d, far });
          if (sound(n)) break;
        }
      }
    }
    return list;
  }
  // How much sound ground is left around a tile, up to a limit
  function room(g, t, without, most) {
    const seen = new Set([t, without]),
      list = [t];
    for (let i = 0; i < list.length && list.length < most; i++) for (const n of g.ring(list[i])) if (sound(n) && !seen.has(n)) seen.add(n), list.push(n);
    return list.length;
  }
  // The longest walk that is left from a tile when every step takes its tile away
  function walk(g, t, used, deep, count) {
    let best = 0;
    if (!deep || count.n-- < 0) return 0;
    for (const n of g.ring(t)) {
      if (!sound(n) || used.has(n)) continue;
      used.add(n);
      best = Math.max(best, 1 + walk(g, n, used, deep - 1, count));
      used.delete(n);
      if (best === deep) break;
    }
    return best;
  }
  function wander(g, a, s, extra) {
    const m0 = g.random(); // now and then it overlooks the cracks
    let best = null,
      top = -1e9;
    for (const m of moves(g, a.tile)) {
      const n = m.n;
      if (n.type === 's' && !extra.springs) continue;
      let v = Math.min(s.far, room(g, n, a.tile, s.far)) * 1.6 - m.far * 1.5 + g.random() * 2;
      if (s.deep) v += walk(g, n, new Set([a.tile, n]), s.deep, { n: 160 }) * 2.4;
      if (n.state === 1 && m0 >= s.blind) v -= n.t < 0.5 || n.loose ? 30 : 8;
      if (n.type === 'b') v -= 14;
      if (n.type === 'A' || n.type === 'r') v += 6;
      for (const b of g.balls) if (b.f === n.f && gap(b, n) < 24) v -= 14;
      // keep the way it is running, or it would dither
      if (a.mind.d === m.d) v += 1.5;
      v += extra.score ? extra.score(n) : 0;
      if (v > top) (top = v), (best = m);
    }
    // resting on a rock is fine as long as nothing is coming
    if ((a.sit || 0) < 1.1 && sound(a.tile) && (a.tile.type === 'A' || a.tile.type === 'r') && (extra.score ? extra.score(a.tile) : 0) + 12 > top && !g.balls.some((b) => gap(b, a.tile) < 24)) return null;
    return best;
  }
  function follow(g, a, goal, wary = true) {
    const bad = (t) => (t.state === 1 && (t.t < 0.45 || t.loose)) || t.type === 's' || (wary && t.type === 'b') || g.balls.some((b) => b.f === t.f && b.t < 1 && gap(b, t) < 22);
    const way = g.path(a.tile, goal, { long: true, avoid: (t) => bad(t) && !goal(t) });
    if (!way) return wary ? follow(g, a, goal, false) : null;
    const far = Math.round(gap(way.first, a.tile) / DY);
    return { n: way.first, d: beam.findIndex((b) => Math.abs(b[0] * far * DY - (way.first.x - a.tile.x)) < 1 && Math.abs(b[1] * far * DY - (way.first.y - a.tile.y)) < 1), far, end: way.end };
  }
  // Is somebody standing where a stomp would go? Tells the direction.
  function shot(g, a, foes, reach = 4) {
    for (let d = 0; d < 6; d++) {
      let t = g.next(a.tile, d);
      for (let k = 0; k < reach && g.up(t) && t.type !== 'A'; k++, t = g.next(t, d)) {
        if (foes.some((e) => e.ground !== false && e.f === t.f && gap(e, t) < 15)) return d;
        if (t.type === 'r') break;
      }
    }
    return -1;
  }
  function bossShot(g, a) {
    const b = g.boss,
      mid = b && g.at(b.f, b.x, b.y);
    if (!mid || b.f !== a.f || b.state === 'leap' || b.state === 'charge') return -1;
    const feet = new Set([mid, ...g.ring(mid)].filter((t) => t && t.state === 0));
    let best = -1,
      most = 0;
    for (let d = 0; d < 6; d++) {
      let n = 0,
        t = g.next(a.tile, d);
      for (let k = 0; k < 4 && g.up(t) && t.type !== 'A'; k++, t = g.next(t, d)) {
        if (feet.has(t)) n++;
        if (t.type === 'r') break;
      }
      if (n > most) (most = n), (best = d);
    }
    return most >= Math.min(2, feet.size) ? best : -1;
  }
  function below(g, a) {
    const d = [0, 1, 2, 3, 4, 5].find((d) => !g.up(g.next(a.tile, d)));
    if (d === undefined || a.f === g.floors.length - 1) return null;
    return { n: { x: a.tile.x + beam[d][0] * DY, y: a.tile.y + beam[d][1] * DY, f: a.f }, d, far: 1, hole: true };
  }
  function decide(g, a, s) {
    const m = a.mind,
      k = g.goal.kind,
      others = g.runners.filter((o) => o !== a && !o.out && o.team !== a.team),
      foes = [...others, ...(a.team === 0 ? g.foes : [])];
    m.stomp = -1;
    if (!a.cool && a.ground && k !== 'stroke' && g.random() < s.stomp) {
      const d = g.boss && a.team === 0 ? bossShot(g, a) : shot(g, a, foes);
      // a partner must not be hit, and the ground under a chase is needed
      if (d >= 0 && !(a.ally && shot(g, a, g.runners.slice(0, 1)) === d)) m.stomp = d;
    }
    if (g.random() < s.slip) return m.to;
    const near = (n, list, r, w) => list.reduce((v, e) => (e.f === n.f && gap(e, n) < r ? v - (w * (r - gap(e, n))) / r : v), 0);
    if (a.leader || a.rival || (a.human && !g.versus)) {
      const rain = a.keen && g.items.find((i) => i.kind === 'rain');
      if (rain && (rain.f === a.f || (rain.f > a.f && (k === 'kids' || (k === 'seeds' && g.got > g.need - 4))))) {
        const to = rain.f === a.f ? follow(g, a, (t) => t === g.at(rain.f, rain.x, rain.y)) : below(g, a);
        if (to) return to;
      }
      if (k === 'seeds') {
        const seeds = g.items.filter((i) => i.f === a.f && !i.vz && i.kind === 'seed'),
          spots = new Map(seeds.map((i) => [g.at(i.f, i.x, i.y), i]));
        const to = seeds.length && follow(g, a, (t) => spots.has(t));
        if (to) return to;
        if (seeds.length || g.items.some((i) => i.f > a.f)) {
          // nothing left up here that can be reached: go through the next hole
          const hole = below(g, a);
          if (hole) return hole;
        }
      }
      if (k === 'gate' || k === 'race' || k === 'kids') {
        const lone = k === 'kids' && g.kids.filter((q) => q.state === 'wait' && q.f === a.f);
        const enough = k === 'kids' && g.saved + g.kids.filter((q) => q.state === 'follow').length >= g.need;
        if (k === 'kids' && !enough && lone.length) {
          const to = follow(g, a, (t) => lone.some((q) => gap(q, t) < 14));
          if (to) return to;
        }
        if (k === 'kids' && a.tile.type === 'E') return null;
        const to = follow(g, a, (t) => t.type === 'E') || (a.f > 0 && follow(g, a, (t) => t.type === 's', false));
        if (to) return to;
      }
    }
    if (g.boss && a.team === 0) {
      const b = g.boss,
        late = b.state === 'rest' || b.state === 'walk';
      return wander(g, a, s, {
        score: (n) => {
          const d = gap(n, b);
          let v = -Math.abs(d - (late ? 66 : 84)) / 9;
          if (b.state === 'warn' && b.act === 'slam' && gap(n, b.to) < 60) v -= 16;
          if ((b.state === 'warn' && b.act === 'charge') || b.state === 'charge') {
            const x = Math.cos(b.face),
              y = Math.sin(b.face),
              along = (n.x - b.x) * x + (n.y - b.y) * y;
            if (along > 0 && Math.abs((n.x - b.x) * y - (n.y - b.y) * x) < 34) v -= 16;
          }
          return v;
        },
      });
    }
    return wander(g, a, s, { springs: g.versus && a.f > 0 && g.random() < 0.7, score: (n) => near(n, foes, 42, 7) - (foes.length && n.f === foes[0].f && !g.versus ? Math.abs(gap(n, foes.reduce((p, q) => (gap(p, n) < gap(q, n) ? p : q))) - 62) / 12 : 0) });
  }
  function think(g, a, dt, level = 1) {
    const s = typeof level === 'number' ? skills[level] : level,
      i = a.in,
      m = (a.mind ??= { wait: 0, to: null, d: -1 });
    Object.assign(i, { x: 0, y: 0, b: false });
    if (a.out) return;
    m.wait -= dt;
    if (a.ground && a.tile) {
      // what it set out to do it finishes, unless the ground ahead goes
      m.busy = (m.busy || 0) - dt;
      const on = m.to && !m.to.hole && a.tile !== m.to.n && !m.air && m.busy > 0 && g.up(m.to.n) && !(m.to.n.state && m.to.n.t < 0.2);
      if (!on && (m.wait <= 0 || (m.to && a.tile === m.to.n) || m.air || ((a.tile.state === 1 || a.sit > 1.1) && !m.to))) {
        m.wait = s.look;
        m.busy = 0.75;
        m.air = false;
        if (g.goal.kind === 'stroke') m.plan ??= stroke(g) || [];
        if (m.plan) {
          while (m.plan.length && m.plan[0].t === a.tile) m.plan.shift();
          m.to = m.plan[0] && { n: m.plan[0].t, d: m.plan[0].d, far: m.plan[0].far };
        } else m.to = decide(g, a, s);
        m.d = m.to?.d ?? -1;
        if (m.stomp >= 0) m.turn = 0.05;
      }
      if (m.stomp >= 0) {
        // face it first, then strike
        i.x = beam[m.stomp][0];
        i.y = beam[m.stomp][1];
        if ((m.turn -= dt) <= 0) (i.b = true), (m.stomp = -1);
        i.a = false;
        return;
      }
      const to = m.to;
      i.a = false;
      if (!to) return;
      const x = to.n.x - a.x,
        y = to.n.y - a.y,
        d = Math.hypot(x, y);
      if (d > 3) (i.x = x / d), (i.y = y / d);
      // the tile just left may still be there for a moment
      if (m.plan && to.far > 1 && gap(a, a.tile) < 12) {
        let q = a.tile,
          held = false;
        for (let n = 1; n < to.far; n++) {
          const [c, r] = step(q, to.d),
            t = g.cell(a.f, c, r);
          q = { c, r };
          if (g.up(t) && t.type !== '*') held = true;
        }
        if (held) return void (i.x = i.y = 0);
      }
      const slow = a.tile.type === 'i' ? 9 : 5;
      if (d < slow) (i.x = -a.vx / 200), (i.y = -a.vy / 200);
      if (to.far > 1 && !to.hole) {
        // off the edge of this tile, once it is running
        const ahead = g.under(a.f, a.x + i.x * 5, a.y + i.y * 5, 2.5);
        const pace = (a.vx * x + a.vy * y) / (d || 1);
        const along = ((a.x - a.tile.x) * x + (a.y - a.tile.y) * y) / (d || 1);
        if (pace > 35 && ((!ahead && along > 0) || along > 12.5)) i.a = !a.was.a;
      }
      return;
    }
    // in the air: towards the goal, or to whatever ground is left below
    if (!m.air) m.lost = 0;
    m.air = true;
    let to = m.to?.hole ? null : m.to?.n;
    if (!to || !g.up(to) || a.z < to.z - 6 || a.sprung) {
      const f = a.sprung ? Math.max(0, a.from - 1, a.z < -(a.from - 1) * H - 4 && a.vz < 0 ? a.f : 0) : a.f;
      // thrown off its plan, it needs a moment to see where to land
      if (!a.sprung && (m.lost += dt) < s.dull) return;
      let near = 1e9;
      to = null;
      for (const t of g.floors[Math.min(f, g.floors.length - 1)].map.values()) {
        if (t.state === GONE || (t.type === 's' && a.sprung)) continue;
        const d = gap(t, a) + (sound(t) ? 0 : 30) + (t.type === 'b' ? 20 : 0);
        if (d < near) (near = d), (to = t);
      }
    }
    if (!to) return;
    const x = to.x - a.x,
      y = to.y - a.y,
      d = Math.hypot(x, y);
    const fly = Math.max(0.05, a.vz / 520 + Math.sqrt(Math.max(0, (a.vz / 520) ** 2 + (2 * (a.z - to.z)) / 520)));
    const want = Math.min(1, d / fly / 80);
    if (d > 1) (i.x = (x / d) * want), (i.y = (y / d) * want);
    i.a = a.vz > 0 && (m.to?.far > 2 || (m.to?.far > 1 && a.air < 0.12));
  }

  // One line over every glass tile. Returns the steps, or null if there is none.
  function stroke(g, limit = 4e5) {
    const f = g.board,
      start = g.at(f, g.marks['@'][f].x, g.marks['@'][f].y),
      all = [...g.floors[f].map.values()].filter((t) => t.type === 'c' || t.type === '='),
      left = new Set(all),
      steps = [];
    let n = 0,
      bridged = false;
    left.delete(start);
    const visits = new Map();
    const open = (t) => t && (t.type === '*' || (left.has(t) && (t.type !== '=' || bridged)));
    const go = (t) => {
      if (!left.size) return true;
      if (n++ > limit) return false;
      const list = [];
      for (let d = 0; d < 6; d++) {
        let c = t.c,
          r = t.r;
        for (let far = 1; far <= 3; far++) {
          const [a, b] = around[c & 1][d];
          c += a;
          r += b;
          const m = g.cell(f, c, r);
          if (open(m)) {
            list.push({ t: m, d, far });
            break;
          }
        }
      }
      const free = (m) => [0, 1, 2, 3, 4, 5].filter((d) => open(g.next(m.t, d))).length;
      list.sort((a, b) => free(a) - free(b) || a.far - b.far);
      for (const m of list) {
        const sw = m.t.type === '*',
          was = bridged;
        if (sw && (visits.get(m.t) || 0) >= 2) continue;
        if (sw) visits.set(m.t, (visits.get(m.t) || 0) + 1), (bridged = true);
        else left.delete(m.t);
        steps.push(m);
        if (go(m.t)) return true;
        steps.pop();
        if (sw) visits.set(m.t, visits.get(m.t) - 1), (bridged = was);
        else left.add(m.t);
      }
      return false;
    };
    return go(start) ? steps : null;
  }
  const api = { think, skills, stroke };
  if (typeof module !== 'undefined') module.exports = api;
  else window.TileMind = api;
})();
