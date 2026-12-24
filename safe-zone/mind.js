'use strict';
// Finds ways between the islands and plays the machine robots.
(() => {
  const { T, RUN, FUEL, GRAVITY, clamp } = typeof module !== 'undefined' ? require('./game.js') : window.Safe;

  // ---------- ways ----------
  // Ground is cut into level stretches. Jumps between them are tried out with the real physics.
  class Nav {
    constructor(w) {
      this.w = w;
      this.segs = [];
      const s = w.spec;
      for (let y = 1; y < s.h; y++) {
        let from = -1;
        for (let x = 0; x <= s.w; x++) {
          const ok = x < s.w && w.at(x, y) && !w.rock(x * T + 8, y * T - 8) && !w.rock(x * T + 8, y * T - 20);
          if (ok && from < 0) from = x;
          if (!ok && from >= 0) this.segs.push({ i: this.segs.length, y: y * T, a: from * T + 2, b: x * T - 2, thin: w.at(from, y) === 3, ways: [] }), (from = -1);
        }
      }
      const gust = w.gust;
      w.gust = 0;
      for (const a of this.segs)
        for (const b of this.segs) {
          if (a === b || a.y - b.y > 7 * T || Math.max(b.a - a.b, a.a - b.b) > 9 * T) continue;
          const way = this.link(a, b);
          if (way) a.ways.push(way);
        }
      w.gust = gust;
      this.table();
    }
    link(a, b) {
      const mid = clamp((b.a + b.b) / 2, a.a, a.b),
        offs = new Set([clamp(b.a - 10, a.a, a.b), clamp(b.b + 10, a.a, a.b), clamp(b.a + 12, a.a, a.b), clamp(b.b - 12, a.a, a.b), mid].map(Math.round));
      let best = null;
      const plans = [];
      for (const off of offs)
        for (const land of new Set([clamp(off, b.a + 6, b.b - 6), b.a + 8, b.b - 8].map(Math.round)))
          for (const mode of [0, 1]) plans.push({ off, land, mode });
      if (b.y > a.y) {
        plans.push({ off: a.b + 9, land: clamp(a.b + 12, b.a + 6, b.b - 6), mode: 3 }, { off: a.a - 9, land: clamp(a.a - 12, b.a + 6, b.b - 6), mode: 3 });
        if (a.thin) for (const off of offs) plans.push({ off, land: clamp(off, b.a + 6, b.b - 6), mode: 2 });
      }
      plans.sort((p, q) => Math.abs(p.off - p.land) - Math.abs(q.off - q.land));
      for (const p of plans) {
        if (Math.abs(p.off - p.land) > 9 * T) continue;
        const cost = this.test(a, b, p);
        if (cost && (!best || cost < best.cost - 0.05)) best = { ...p, from: a, to: b, cost };
        if (best && best.cost < 0.9) break;
      }
      return best;
    }
    test(a, b, p) {
      const r = { ghost: true, x: clamp(p.off, a.a, a.b), y: a.y, w: 5, h: 17, vx: 0, vy: 0, dir: 1, in: { x: 0, y: 0, j: false }, was: {}, ground: true, fuel: FUEL, coyote: 0, press: 0, air: 0, stun: 0, push: 0, drop: 0, zip: null };
      const way = { ...p, from: a, to: b };
      let left = false;
      for (let t = 0; t < 2.6; t += 1 / 60) {
        this.steer(r, way);
        this.w.drive(r, 1 / 60);
        r.was = { ...r.in };
        if (!r.ground) left = true;
        if (r.y > this.w.lava - 4) return 0;
        if (left && r.ground) return Math.abs(r.y - b.y) < 3 && r.x > b.a - 5 && r.x < b.b + 5 ? t : 0;
      }
      return 0;
    }
    // One step of a planned jump
    steer(r, way) {
      const i = r.in,
        dx = way.land - r.x;
      i.y = 0;
      if (r.ground && Math.abs(r.y - way.from.y) < 3) {
        const to = way.off - r.x;
        i.j = false;
        i.x = Math.abs(to) < 1.5 ? 0 : clamp(to / 6, -1, 1);
        if (Math.abs(i.x) < 0.35 && i.x) i.x = Math.sign(i.x) * 0.35;
        if (way.mode === 3) i.x = Math.sign(to);
        else if (Math.abs(to) < 4) {
          if (way.mode === 2) i.y = 1;
          i.j = !r.was.j;
        }
        return;
      }
      const below = r.y > way.to.y - 2;
      i.x = way.mode === 1 && below && r.vy < 40 && (r.fuel > 0 || r.vy < 0) ? 0 : Math.abs(dx) < 2 ? 0 : clamp(dx / 7, -1, 1);
      if (way.mode === 2 && r.y < way.from.y + 14) i.y = 1;
      const drop = Math.max(0, way.to.y - r.y),
        fall = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * GRAVITY * drop))) / GRAVITY;
      i.j = way.mode !== 2 && (r.y > way.to.y - (r.vy < 0 ? 7 : -1) || Math.abs(dx) > RUN * fall * 0.85 + 3);
      if (way.mode === 3 && r.y < way.from.y + 3) i.j = false;
    }
    // Shortest times between all stretches
    table() {
      const n = this.segs.length;
      this.far = this.segs.map((_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
      this.first = this.segs.map(() => Array(n).fill(null));
      for (const a of this.segs) for (const e of a.ways) (this.far[a.i][e.to.i] = e.cost + 0.12 + Math.abs(e.off - (a.a + a.b) / 2) / RUN / 2), (this.first[a.i][e.to.i] = e);
      for (let k = 0; k < n; k++)
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++)
            if (this.far[i][k] + this.far[k][j] < this.far[i][j]) (this.far[i][j] = this.far[i][k] + this.far[k][j]), (this.first[i][j] = this.first[i][k]);
    }
    on(e) {
      return this.segs.find((s) => Math.abs(s.y - e.y) < 3 && e.x > s.a - 8 && e.x < s.b + 8) || null;
    }
    under(x, y) {
      let best = null;
      for (const s of this.segs) if (s.y > y - 4 && x > s.a - 6 && x < s.b + 6 && (!best || s.y < best.y)) best = s;
      if (best) return best;
      // nothing below: whichever is closest
      let d = 1e9;
      for (const s of this.segs) {
        const q = Math.abs(clamp(x, s.a, s.b) - x) + Math.abs(s.y - y);
        if (q < d) (d = q), (best = s);
      }
      return best;
    }
    // Seconds to walk and jump from a robot to a place
    time(r, x, y) {
      const a = this.on(r) || this.under(r.x, r.y),
        b = this.under(x, y),
        to = clamp(x, b.a, b.b);
      if (a === b) return Math.abs(r.x - to) / 86;
      const e = this.first[a.i][b.i];
      return e ? Math.abs(r.x - e.off) / 86 + this.far[a.i][b.i] + Math.abs(to - e.land) / 200 : Infinity;
    }
    // Sets the controls so that the robot gets there. Returns true on arrival.
    go(r, x, y, close = 3) {
      const i = r.in,
        b = this.under(x, y),
        to = clamp(x, b.a, b.b);
      if (r.stun > 0 || (r.way && !r.ground && r.y > r.way.to.y + 30 && r.vy > 0 && r.fuel <= 0.05)) r.way = null;
      if (!r.ground) {
        if (r.way) return this.steer(r, r.way), false;
        // thrown off the path: make for the nearest ground, on jets
        const s = [...this.segs].sort((p, q) => Math.abs(clamp(r.x, p.a, p.b) - r.x) + Math.max(0, r.y - p.y) * 3 + Math.abs(p.y - r.y) * 0.3 - Math.abs(clamp(r.x, q.a, q.b) - r.x) - Math.max(0, r.y - q.y) * 3 - Math.abs(q.y - r.y) * 0.3)[0];
        i.x = clamp((clamp(r.x, s.a + 6, s.b - 6) - r.x) / 6, -1, 1);
        i.j = r.y > s.y + 1 || (Math.abs(i.x) > 0.9 && r.y > s.y - 40 && r.vy > 0);
        i.y = 0;
        return false;
      }
      const a = this.on(r);
      if (!a || a === b) {
        r.way = null;
        i.j = false;
        i.y = 0;
        const d = to - r.x;
        i.x = Math.abs(d) < close ? 0 : clamp(d / 10, -1, 1);
        if (i.x && Math.abs(i.x) < 0.4) i.x = Math.sign(i.x) * 0.4;
        return Math.abs(d) < close;
      }
      const e = this.first[a.i][b.i];
      if (!e) return (i.x = i.y = 0), (i.j = false);
      r.way = e;
      this.steer(r, e);
      return false;
    }
  }

  // ---------- the machine robots ----------
  const minds = [
    { wait: 0.5, late: 0.8, bold: 0.2, hook: 0.12, miss: 0.55, when: 3 },
    { wait: 0.32, late: 0.4, bold: 0.45, hook: 0.3, miss: 0.3, when: 2 },
    { wait: 0.12, late: 0, bold: 0.95, hook: 0.9, miss: 0.02, when: 0.8 },
  ];
  function think(w, r, dt) {
    const nav = (w.nav ||= new Nav(w)),
      m = minds[r.ai],
      b = (r.mind ||= { t: 0, goal: null, mood: 0 }),
      i = r.in;
    i.a = i.b = false;
    b.t -= dt;
    const eta = w.eta(r.x, r.y - 9);
    if (b.t <= 0) {
      b.t = m.wait * (0.7 + w.random() * 0.6);
      b.goal = plan(w, r, m, nav, eta);
      b.mood = w.random();
    }
    const g = b.goal;
    if (!g) return void ((i.x = 0), (i.j = false));
    const there = nav.go(r, g.x, g.y, g.close || 3);
    // A ring in mid air has to be jumped into.
    if (there && g.air && eta < 0.42 && eta > 0) i.j = true;
    if (!r.ground && g.air && eta < 0.5) (i.x = clamp((g.x - r.x) / 7, -1, 1)), (i.j = r.y - 8 > g.air);
    act(w, r, m, b, eta);
  }
  function plan(w, r, m, nav, eta) {
    const rivals = w.robots.filter((o) => o !== r && !o.out && o.team !== r.team);
    if (r.hand?.beacon) {
      // Somewhere quiet, not too far
      let best = null;
      for (const s of nav.segs)
        for (const x of [s.a + 14, (s.a + s.b) / 2, s.b - 14]) {
          const t = nav.time(r, x, s.y);
          if (t > eta - 0.6) continue;
          const room = Math.min(...rivals.map((o) => Math.hypot(o.x - x, (o.y - s.y) * 1.6)), 200);
          const score = room - t * 25;
          if (!best || score > best.score) best = { x, y: s.y, score };
        }
      return best || { x: r.x, y: r.y };
    }
    const list = [];
    for (const l of w.rings) {
      if (!l.on && l.kind !== 'C') continue;
      const at = w.place(l, w.t + clamp(eta, 0, 2.2)),
        seg = nav.under(at.x, at.y),
        x = clamp(at.x, seg.a, seg.b),
        air = Math.hypot(x - at.x, seg.y - 8 - at.y) > w.reach(l) - 4;
      list.push({ l, x, y: seg.y, air: air ? at.y : 0 });
    }
    for (const b of w.beacons) if (b.y > 0) list.push({ l: b, x: b.x, y: b.y - 2, close: 6 });
    let best = null;
    for (const o of list) {
      const t = nav.time(r, o.x, o.y),
        crowd = rivals.filter((q) => Math.hypot(q.x - o.x, q.y - o.y) < 26).length;
      const score = t + Math.max(0, crowd - (o.l.cap || 9) + 1) * (1 - m.bold) * 1.5 + (o.air ? 0.8 : 0) + w.random() * m.late + (t > eta ? 4 : 0);
      if (!best || score < best.score) best = { ...o, score, t };
    }
    if (!best) return null;
    // Time to spare: pick a quarrel
    if (eta > best.t + 2.4 && w.random() < m.bold * 0.5 && rivals.length) {
      const o = rivals.sort((a, b) => Math.abs(a.x - r.x) + Math.abs(a.y - r.y) - Math.abs(b.x - r.x) - Math.abs(b.y - r.y))[0];
      if (nav.time(r, o.x, o.y) < 1.2) return { x: o.x - Math.sign(o.x - r.x) * 12, y: o.y, foe: o };
    }
    return { ...best, x: best.x + (w.random() - 0.5) * m.miss * 26 };
  }
  function act(w, r, m, b, eta) {
    const i = r.in;
    if (r.hand) {
      // A tap sets it down.
      if (r.hand.beacon && r.ground && eta < 0.75 + b.mood * 0.6 && !r.fresh) i.a = !r.was.a;
      return;
    }
    const free = w.beacons.find((q) => q.state !== 'held' && Math.abs(q.x - r.x) < 15 && Math.abs(q.y - r.y) < 14);
    if (free && !r.was.a) {
      const mine = free.state === 'set' && w.inside(free, r) && r.kept;
      if (!mine && eta > 0.35) i.a = true;
    }
    if (i.a || r.swing > 0) return;
    const rivals = w.robots.filter((o) => o !== r && !o.out && o.team !== r.team);
    const beside = rivals.find((o) => Math.abs(o.x - r.x) < 22 && Math.abs(o.y - r.y) < 14 && o.safe <= 0);
    if (beside && !r.was.a && b.mood < m.bold && !free && (eta < m.when || b.mood < 0.06) && eta > 0.05) {
      r.dir = Math.sign(beside.x - r.x) || r.dir;
      if (Math.abs(i.x) > 0.25) i.x = r.dir * 0.3;
      i.a = true;
      b.mood = 1;
    } else if (r.cool <= 0 && !r.was.b && b.mood < m.hook) {
      // Pull somebody out of the light he is standing in, or a beacon away from him
      const o = rivals.find((q) => (q.kept || q.hand) && Math.hypot(q.x - r.x, q.y - r.y) < 112 && w.clear({ x: r.x, y: r.y - 10 }, { x: q.x, y: q.y - 8 }));
      if (o && eta < 2.4 && (eta > 0.12 || !r.kept) && !w.lit(r, 6)) {
        r.dir = Math.sign(o.x - r.x) || 1;
        i.x = r.dir * (Math.abs(o.y - r.y) > Math.abs(o.x - r.x) ? 0 : 0.31);
        i.y = o.y < r.y - 20 ? -1 : 0;
        i.b = true;
        b.mood = 1;
      }
    }
  }
  const api = { Nav, think, minds };
  if (typeof module !== 'undefined') module.exports = api;
  else window.SafeMind = api;
})();
