'use strict';
// The computer player. It moves the same mallet with the same input as a person:
// it sees the puck a moment late, guesses with an error, and now and then nods off.
(() => {
  const H = typeof module !== 'undefined' ? require('./game.js') : window.Hockey;
  const { L, W, PUCK, MOUTH, COST } = H;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, t) => a + (b - a) * t;

  // One number for strength; an opponent's style bends the rest.
  const brain = (s, style = {}) => {
    const b = {
      speed: mix(210, 620, s), // moving into position
      strike: mix(300, 820, s),
      delay: mix(0.27, 0.075, s),
      err: mix(34, 9, s),
      lapse: mix(0.3, 0.03, s),
      charge: mix(0.16, 0.6, s),
      steal: mix(0.03, 0.62, s),
      timing: mix(0.075, 0.022, s),
      bank: 0.25,
      home: 34,
      forward: 0.5, // how far it comes out to attack
    };
    for (const k in style) b[k] = typeof style[k] === 'function' ? style[k](b[k]) : style[k];
    return b;
  };

  class Mind {
    constructor(game, side, b, random = Math.random) {
      Object.assign(this, { game, side, b, random, seen: [], hand: null, miss: 0, nap: 0, plan: null, press: 0, wait: 0, last: null, roll: null, t: 0 });
    }
    // Everything below thinks as if it played from the left.
    flip(p) {
      return this.side ? { ...p, x: L - p.x, y: W - p.y, vx: -p.vx, vy: -p.vy, spin: p.spin } : { ...p };
    }
    look() {
      const g = this.game;
      this.seen.unshift(
        g.pucks.map((q) => {
          const p = this.flip(q);
          p.q = q;
          // A ghost shot is lost from sight beyond the middle.
          p.hidden = q.load?.kind === 'ghost' && q.load.by !== this.side && p.x < L / 2 && p.x > 62;
          return p;
        }),
      );
      if (this.seen.length > 40) this.seen.pop();
    }
    gauss() {
      return this.random() + this.random() + this.random() - 1.5;
    }
    think(dt) {
      this.t += dt;
      this.look();
      const g = this.game,
        s = g.sides[this.side],
        b = this.b,
        me = this.flip(s),
        foe = this.flip(g.sides[1 - this.side]);
      this.hand ??= { x: me.x, y: me.y };
      this.nap = Math.max(0, this.nap - dt);
      const late = Math.round((b.delay + this.nap) * 60),
        view = this.seen[Math.min(late, this.seen.length - 1)];
      const mouth = this.side ? W - g.mouth(1) : g.mouth(0),
        far = this.side ? W - g.mouth(0) : g.mouth(1);

      // Which puck matters: the one that will be here first.
      let p = null,
        worst = 1e9;
      for (const o of view) {
        if (o.wait > 0 || o.q.gone) continue;
        const due = o.vx < -30 ? (o.x - me.x) / -o.vx : o.x < L / 2 ? 0.6 + o.x / 400 : 3 + o.x / 400;
        const w = due + (o.decoy ? 0.05 * this.gauss() : 0);
        if (w < worst) (worst = w), (p = o);
      }
      if (p?.hidden) {
        const before = this.seen.find((v) => v.some((o) => o.q === p.q && !o.hidden));
        const o = before?.find((o) => o.q === p.q);
        if (o) p = { ...p, x: Math.max(70, o.x + o.vx * 0.12), y: clamp(o.y + this.miss, 10, W - 10) };
      }
      let to = { x: b.home, y: mix(W / 2, mouth, 0.8) },
        pace = b.speed,
        act = false;
      if (p) {
        // A new blow by the other side: a new guess, and perhaps a nap.
        const sign = p.q.by + ':' + Math.sign(p.vx) + ':' + (p.load ? p.load.swaps + p.load.kind : '');
        if (sign !== this.last) {
          this.last = sign;
          this.miss = this.gauss() * b.err * 1.3 * (g.table.dark ? 1.25 : 1) * (p.load && p.load.by !== this.side ? 2.6 : 1) * (1 + g.heat * 0.6);
          if (p.load && p.load.by !== this.side) this.nap = 0.06;
          if (p.q.by !== this.side && this.random() < b.lapse) this.nap = 0.12 + this.random() * 0.2;
          this.roll = this.random();
          this.plan = null;
        }
        const lag = late / 60,
          now = { x: p.x + p.vx * lag, y: p.y + p.vy * lag };
        if (now.y < PUCK) now.y = 2 * PUCK - now.y;
        if (now.y > W - PUCK) now.y = 2 * (W - PUCK) - now.y;
        const v = Math.hypot(p.vx, p.vy);
        if (s.grip) return this.aim(dt, s, me, foe, far);
        const attack = now.x < L / 2 + 6 && v < 330 + b.forward * 160 && p.vx > -300 + (1 - b.forward) * 120 && !(p.load && p.load.by !== this.side);
        if (attack) ({ to, pace, act } = this.strike(now, p, me, s, foe, far));
        else if (p.vx < -30) {
          // stand where it will arrive
          const line = this.home(now, p, b);
          to = { x: b.home + (v < 260 ? 16 : 0), y: clamp(line + this.miss, mouth - MOUTH / 2 - 8, mouth + MOUTH / 2 + 8) };
          pace = b.speed * (v > 420 ? 1.25 : 1);
        } else to = { x: b.home + 22 * b.forward, y: mix(mouth, now.y, 0.35) };
        // steal a loaded shot with a well-timed press
        if (p.load && p.load.by !== this.side) {
          const real = this.flip(p.q),
            gap = Math.hypot(real.x - me.x, real.y - me.y) - me.r - PUCK,
            close = -((real.vx - me.vx) * (real.x - me.x) + (real.vy - me.vy) * (real.y - me.y)) / (gap + me.r + PUCK);
          this.due ??= 0.085 + this.gauss() * b.timing * 1.6;
          if (this.roll < b.steal && close > 60 && gap / close < this.due && !this.press) this.press = 0.05;
        } else this.due = null;
      }
      this.press = Math.max(0, this.press - dt);
      this.go(to, pace, dt, act || this.press > 0);
    }
    // y where the puck crosses the home line, folding the path at the rails
    home(now, p, b) {
      const t = Math.max(0, (now.x - b.home) / Math.max(40, -p.vx)),
        span = W - 2 * PUCK;
      let y = now.y + p.vy * t + p.spin * p.vx * t * t * 0.5 * (b.err < 14 ? 1 : 0) - PUCK;
      y = ((y % (2 * span)) + 2 * span) % (2 * span);
      return (y > span ? 2 * span - y : y) + PUCK;
    }
    strike(now, p, me, s, foe, far) {
      const b = this.b;
      if (!this.plan) {
        const side = foe.y > far ? -1 : 1, // the open corner
          bank = this.random() < b.bank;
        let ty = far + side * (MOUTH / 2 - 14);
        if (bank) ty = this.random() < 0.5 ? -ty : 2 * W - ty;
        this.plan = { ty: ty + this.miss * 0.7, load: s.energy >= COST * s.kind.cost && this.random() < b.charge };
      }
      const a = Math.atan2(this.plan.ty - now.y, L - now.x),
        ux = Math.cos(a),
        uy = Math.sin(a),
        R = me.r + PUCK;
      // never knock it backwards: walk around first
      if (me.x > now.x - 2) {
        const round = now.y > W / 2 ? -1 : 1;
        const beside = Math.abs(me.y - now.y) < R + 3;
        return { to: { x: Math.max(16, now.x - R - 14), y: beside && me.x > now.x - 2 ? now.y + round * (R + 12) : me.y }, pace: b.speed * 1.2, act: false };
      }
      if (this.plan.load) {
        const d = Math.hypot(now.x - me.x, now.y - me.y);
        if (d < R + 14 && this.wait <= 0) (this.wait = 0.5), (this.press = 0.5);
        return { to: { x: now.x - ux * (R - 4), y: now.y - uy * (R - 4) }, pace: b.speed * 0.8, act: this.press > 0 };
      }
      const behind = { x: now.x - ux * (R + 12), y: now.y - uy * (R + 12) },
        dx = now.x - me.x,
        dy = now.y - me.y,
        d = Math.hypot(dx, dy) || 1,
        lined = (dx * ux + dy * uy) / d;
      if (lined > 0.94 && d < R + 34) return { to: { x: now.x + ux * 34, y: now.y + uy * 34 }, pace: b.strike, act: false };
      return { to: behind, pace: b.speed * 1.15, act: false };
    }
    // With the puck in hand: turn towards the open corner, then let go.
    aim(dt, s, me, foe, far) {
      const b = this.b;
      this.plan ??= { ty: far + (foe.y > far ? -1 : 1) * (MOUTH / 2 - 14), load: true };
      this.plan.until ??= 0.42 + this.random() * 0.35;
      const a = Math.atan2(this.plan.ty - me.y, L - me.x),
        real = this.side ? s.angle - Math.PI : s.angle,
        off = Math.atan2(Math.sin(a - real), Math.cos(a - real));
      const done = (s.charge >= 1 || s.energy < COST * s.kind.cost) && s.held > this.plan.until && Math.abs(off) < 0.12 + b.err * 0.006;
      this.press = 0;
      this.go({ x: me.x + Math.cos(a) * 9, y: me.y + Math.sin(a) * 9 }, 120, dt, !(done || s.held > 1.3));
      if (done) this.plan = null;
    }
    go(to, pace, dt, act) {
      const h = this.hand,
        s = this.game.sides[this.side],
        me = this.flip(s);
      this.wait = Math.max(0, this.wait - dt);
      // the hand cannot run far ahead of the mallet
      const lead = pace / s.kind.follow + 5;
      h.x = me.x + clamp(h.x - me.x, -lead, lead);
      h.y = me.y + clamp(h.y - me.y, -lead, lead);
      const dx = to.x - h.x,
        dy = to.y - h.y,
        d = Math.hypot(dx, dy),
        step = Math.min(d * Math.min(1, dt * 22), pace * dt);
      if (d > 0.5) (h.x += (dx / d) * step), (h.y += (dy / d) * step);
      s.in.aim = this.side ? { x: L - h.x, y: W - h.y } : { x: h.x, y: h.y };
      s.in.act = act;
    }
  }
  const levels = [
    ['새내기', 0.12],
    ['보통', 0.38],
    ['강함', 0.64],
    ['챔피언', 0.92],
  ];
  const api = { Mind, brain, levels };
  if (typeof module !== 'undefined') module.exports = api;
  else window.HockeyMind = api;
})();
