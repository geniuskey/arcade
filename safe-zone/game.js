'use strict';
// The rules: robots with jet boots, green rings and the pulse that sweeps everything else away. No DOM.
(() => {
  const { missions, arenas } = typeof module !== 'undefined' ? require('./maps.js') : window.SafeMaps;
  const T = 16,
    GRAVITY = 620,
    RUN = 92,
    JUMP = 205,
    JET = 125, // fastest climb on the jets
    FUEL = 0.55,
    REACH = 122, // of the hook
    SWEEP = 520, // speed of the pulse
    WARN = 3;
  const levels = {
    easy: { hp: 5, slow: 1.3 },
    normal: { hp: 3, slow: 1 },
    hard: { hp: 2, slow: 0.86 },
  };
  const sizes = { E: 38, O: 36, o: 24, C: 30, S: 36 };
  const CELLS = 3,
    beam = [0, 20, 24, 29]; // reach of a beacon by batteries left
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  class World {
    constructor(level = 'normal', emit = () => {}, random = Math.random) {
      this.level = level;
      this.emit = emit;
      this.random = random;
    }
    // people: [{ human, ai, team }]
    load(spec, people, versus = false) {
      const s = (this.spec = spec),
        rules = levels[this.level];
      Object.assign(this, { versus, t: 0, status: 'play', winner: null, ties: 0, killer: '', gust: 0, wide: s.w * T, tall: s.h * T, saved: 0, hurts: 0 });
      this.lava = this.tall - 7;
      this.cells = new Uint8Array(s.w * s.h); // 1 rock, 2 ice, 3 thin
      const fill = (list, v) => {
        for (const [x, y, w, h = 1] of list || []) for (let j = y; j < Math.min(s.h, y + h); j++) this.cells.fill(v, j * s.w + x, j * s.w + x + w);
      };
      fill(s.rock, 1);
      fill(s.ice, 2);
      fill(s.thin, 3);
      for (const k of ['robots', 'rings', 'beacons', 'kids', 'foes', 'spouts', 'spikes', 'items', 'shots']) this[k] = [];
      const starts = [];
      this.gate = null;
      for (const [kind, tx, ty] of s.things) {
        const x = (tx + 0.5) * T,
          y = ty * T;
        if (kind === '@') starts.push({ x, y });
        else if (kind in sizes) {
          const ring = this.ring(kind, x, y, sizes[kind]);
          if (kind === 'E') this.gate = ring;
        } else if (kind === 'B') this.beacon(x, y);
        else if (kind === 'k') this.kids.push({ kid: true, x, y, w: 4, h: 9, vx: 0, vy: 0, dir: 1, state: 'sleep', home: { x, y }, wake: 0, name: this.kids.length });
        else if (kind === 'n') this.foes.push({ kind: 'beetle', x, y, w: 6, h: 9, vx: 0, vy: 0, dir: -1, stun: 0 });
        else if (kind === 't') this.foes.push({ kind: 'thief', x, y, w: 7, h: 9, vx: 0, vy: 0, dir: -1, stun: 0, fly: true, home: { x, y }, load: null });
        else if (kind === 'm') this.foes.push({ kind: 'moth', x, y, w: 5, h: 8, vx: 0, vy: 0, dir: 1, stun: 0, fly: true, on: null });
        else if (kind === 'G') this.spouts.push({ x, y: this.lava, t: this.random() * 3 });
        else if (kind === 'v') this.spikes.push({ x, y, top: y, t: 0, vy: 0, state: 'hang' });
        else this.items.push({ kind, x, y, t: 0 });
      }
      for (const [a, b, y] of s.slide || []) {
        const r = this.ring('M', (a + 0.5) * T, y * T, versus ? 20 : 32);
        Object.assign(r, { a: r.x, b: (b + 0.5) * T });
      }
      for (const spots of versus ? [] : s.hop || []) {
        const at = spots.map(([x, y]) => ({ x: (x + 0.5) * T, y: y * T - 8 }));
        Object.assign(this.ring('H', at[0].x, at[0].y + 8, 30), { spots: at, i: 0 });
      }
      const hp = versus ? 3 : rules.hp + (s.boss ? 1 : 0);
      this.robots = people.map((p, i) => {
        const at = starts[i % starts.length];
        return {
          i, human: !!p.human, ai: p.ai, team: p.team ?? i, hp, full: hp,
          x: at.x, y: at.y, w: 5, h: 17, vx: 0, vy: 0, dir: at.x < this.wide / 2 ? 1 : -1,
          in: { x: 0, y: 0, j: false, a: false, b: false }, was: {}, ground: true, fuel: FUEL, coyote: 0, press: 0, air: 0,
          hand: null, wind: 0, fresh: false, hook: null, zip: null, cool: 0, swing: 0, stun: 0, push: 0, safe: 0, drop: 0, out: false, trail: [],
        };
      });
      this.boss = null;
      if (s.boss) this.boss = (typeof module !== 'undefined' ? require('./bosses.js') : window.SafeBosses)[s.boss](this);
      this.pulse = { n: 0, t: this.period, front: null, dir: s.dirs[0], beep: 4, off: false };
      if (versus) this.deal();
      this.guard();
    }
    get period() {
      const n = this.pulse?.n || 0;
      return this.versus ? Math.max(4.6, this.spec.period - n * 0.35) : this.spec.period * levels[this.level].slow * (this.boss?.haste || 1);
    }

    // ---------- ground ----------
    at(tx, ty) {
      if (tx < 0 || tx >= this.spec.w) return 1;
      if (ty < 0 || ty >= this.spec.h) return 0;
      return this.cells[ty * this.spec.w + tx];
    }
    rock(x, y) {
      const v = this.at(Math.floor(x / T), Math.floor(y / T));
      return v === 1 || v === 2;
    }
    clear(a, b) {
      const d = near(a, b),
        n = Math.ceil(d / 6);
      for (let k = 1; k < n; k++) if (this.rock(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n)) return false;
      return true;
    }
    // Moves a body and stops it at the rock. y is where the feet are.
    slide(b, dt) {
      const x = b.x + b.vx * dt;
      b.wall = 0;
      if (b.vx) {
        const d = Math.sign(b.vx),
          edge = x + d * b.w;
        let hit = false;
        for (let y = b.y - b.h + 1; ; y += T) {
          const yy = Math.min(y, b.y - 1);
          if (this.rock(edge, yy)) hit = true;
          if (yy === b.y - 1) break;
        }
        if (hit) {
          b.x = d > 0 ? Math.floor(edge / T) * T - b.w - 0.01 : (Math.floor(edge / T) + 1) * T + b.w + 0.01;
          b.vx = 0;
          b.wall = d;
        } else b.x = x;
      }
      const from = b.y,
        y = from + b.vy * dt;
      b.ground = false;
      const cols = [b.x - b.w + 0.5, b.x + b.w - 0.5];
      if (b.vy >= 0) {
        const row = Math.floor(y / T),
          top = row * T;
        for (const cx of cols) {
          const v = this.at(Math.floor(cx / T), row);
          if (v === 1 || v === 2 || (v === 3 && from <= top + 0.5 && !(b.drop > 0))) {
            b.y = top;
            b.vy = 0;
            b.ground = true;
            b.ice = v === 2;
            return;
          }
        }
        b.y = y;
      } else {
        const head = y - b.h;
        if (cols.some((cx) => this.rock(cx, head))) {
          b.vy = 0;
          b.y = (Math.floor(head / T) + 1) * T + b.h + 0.01;
        } else b.y = y;
      }
    }

    // ---------- rings and beacons ----------
    ring(kind, x, y, r) {
      const ring = { kind, x, y: y - 8, r, base: r, on: kind !== 'C', power: 0, cap: 0, dim: 0 };
      this.rings.push(ring);
      return ring;
    }
    // Where a travelling ring is at a given time
    place(r, t) {
      if (r.kind === 'M') return { x: r.a + ((r.b - r.a) * (1 - Math.cos((t * 60 * Math.PI) / Math.max(150, Math.abs(r.b - r.a) * 1.75)))) / 2, y: r.y };
      if (r.kind !== 'R') return r;
      const a = t * 0.5 + r.turn * Math.PI,
        h = this.spec.heart;
      return { x: h[0] * T + Math.cos(a) * 122, y: h[1] * T + Math.sin(a) * 62 };
    }
    beacon(x, y, cells = CELLS) {
      const b = { beacon: true, x, y, w: 4, h: 12, vx: 0, vy: 0, state: 'air', cells, cap: 0, dim: 0 };
      this.beacons.push(b);
      return b;
    }
    // Every circle of light there is at this moment
    get lights() {
      const list = [];
      for (const r of this.rings) if (r.on && r.r > 4) list.push(r);
      for (const b of this.beacons) if (b.state === 'set' && b.cells > 0) list.push(b);
      return list;
    }
    reach(l) {
      const r = l.beacon ? beam[Math.min(CELLS, l.cells)] : l.r;
      return r * (1 - 0.45 * l.dim);
    }
    heart(l) {
      return l.beacon ? l.y - 8 : l.y;
    }
    inside(l, e, more = 0) {
      return Math.hypot(e.x - l.x, e.y - (e.h || 0) / 2 - this.heart(l)) < this.reach(l) + more;
    }
    lit(e, more = 0) {
      return this.lights.some((l) => this.inside(l, e, more));
    }
    // Who is covered right now. A ring with seats covers those nearest to its middle.
    guard() {
      const alive = this.robots.filter((r) => !r.out);
      for (const r of alive) r.kept = false;
      for (const l of this.lights) {
        const inn = alive.filter((r) => this.inside(l, r)).sort((a, b) => Math.abs(a.x - l.x) + Math.abs(a.y - 8 - this.heart(l)) * 0.5 - Math.abs(b.x - l.x) - Math.abs(b.y - 8 - this.heart(l)) * 0.5);
        for (const r of l.cap ? inn.slice(0, l.cap) : inn) r.kept = true;
      }
    }
    // Seconds until the pulse arrives at a place
    eta(x, y) {
      const p = this.pulse,
        d = this.along(p.dir, x, y);
      return p.front === null ? p.t + d / SWEEP : (d - p.front) / SWEEP;
    }
    along(dir, x, y) {
      const h = this.spec.heart;
      return dir === 'R' ? x : dir === 'L' ? this.wide - x : dir === 'U' ? this.tall - y : dir === 'D' ? y + 20 : Math.hypot(x - h[0] * T, y - h[1] * T);
    }
    beat(dt) {
      const p = this.pulse;
      if (p.front === null) {
        p.t -= dt;
        while (p.beep > 1 && p.t < p.beep - 1) {
          p.beep--;
          if (p.t > 0 && p.beep <= WARN) this.emit('beep', p.beep);
        }
        if (p.t <= 0) {
          if (p.off) return this.settle(); // the heart choked on it
          p.front = 0;
          this.struck = new Set();
          this.emit('pulse', p);
        }
        return;
      }
      p.front += SWEEP * dt;
      const hit = (e) => {
        if (this.struck.has(e) || this.along(p.dir, e.x, e.y - (e.h || 0) / 2) > p.front) return false;
        this.struck.add(e);
        return true;
      };
      this.guard();
      for (const r of this.robots) {
        if (r.out || !hit(r)) continue;
        if (r.kept) this.emit('kept', r);
        else this.hurt(r, 'pulse', p.dir === 'L' ? -1 : 1);
      }
      for (const k of this.kids) if (k.state !== 'sleep' && k.state !== 'off' && hit(k) && !this.lit(k, 3)) this.fade(k);
      for (const f of [...this.foes]) if (hit(f) && !this.lit(f)) this.beaten(f);
      if (this.boss && hit(this.boss)) this.boss.pulse?.(this);
      const far = p.dir === 'R' || p.dir === 'L' ? this.wide : p.dir === 'O' ? Math.hypot(this.wide, this.tall) * 0.75 : this.tall + 20;
      if (p.front > far) this.settle(true);
    }
    // The pulse is over: batteries go down, rings change
    settle(real = false) {
      const p = this.pulse;
      if (real) {
        for (const b of this.beacons) {
          if (b.state !== 'set') continue;
          if (!this.versus && this.rings.some((r) => r.on && 'EO'.includes(r.kind) && this.inside(r, b))) (b.cells = CELLS), this.emit('charge', b);
          else if (!b.still && b.cells && --b.cells === 0) this.emit('empty', b);
        }
        for (const r of this.rings) {
          if (r.kind === 'C') (r.power = 0), (r.on = false);
          if (r.kind === 'S') r.r = Math.max(12, r.r * 0.8);
        }
        if (this.gate) this.lift();
      }
      // If one pulse takes everybody who was left, they get up for another try.
      if (this.versus && real && !this.robots.some((r) => !r.out)) {
        const last = this.robots.filter((r) => r.fell === p.n),
          gap = (r) => Math.min(...this.lights.map((l) => near(l, r)), 999);
        this.ties = this.ties + 1;
        // The third time, whoever was closest to a light has won.
        const up = this.ties > 2 ? [last.sort((a, b) => gap(a) - gap(b))[0]] : last;
        for (const r of up) Object.assign(r, { out: false, hp: 1, safe: 1, stun: 0, vx: 0, vy: 0 });
        if (up.length > 1) this.emit('again');
      }
      p.n++;
      for (const r of this.rings) if (r.kind === 'H' && r.spots) (r.i = (r.i + 1) % r.spots.length), Object.assign(r, r.spots[r.i]), this.emit('hop', r);
      Object.assign(p, { front: null, t: this.period, dir: this.spec.dirs[p.n % this.spec.dirs.length], beep: 4, off: false });
      if (this.status === 'play' && this.versus) this.deal();
      this.emit('calm');
    }
    // The gate takes everybody in it when the pulse feeds it
    lift() {
      const me = this.robots[0];
      if (this.status !== 'play' || me.out || !this.inside(this.gate, me, 2)) return;
      this.saved = this.boarding();
      this.finish('clear');
    }
    boarding() {
      return this.kids.filter((k) => k.state !== 'sleep' && this.inside(this.gate, k, 5)).length;
    }
    // Versus: always one seat fewer than there are robots
    deal() {
      const s = this.spec,
        n = this.pulse.n,
        alive = this.robots.filter((r) => !r.out).length,
        seats = Math.max(1, alive - 1),
        spots = (s.spots || []).map(([x, y]) => ({ x: (x + 0.5) * T, y: y * T }));
      const pick = (count) => {
        const old = this.rings.map((r) => r.x + ',' + (r.y + 8));
        const free = spots.filter((p) => !old.includes(p.x + ',' + p.y));
        const out = [];
        while (out.length < count && free.length) {
          const p = free.splice(Math.floor(this.random() * free.length), 1)[0];
          out.push(p);
        }
        return out;
      };
      const size = Math.max(13, 25 - n * 1.6);
      if (s.rule === 'chairs') {
        const at = pick(seats);
        this.rings = [];
        for (const p of at) this.ring('H', p.x, p.y, size).cap = 1;
        this.emit('hop', this.rings[0]);
      } else if (s.rule === 'wake') {
        const at = pick(Math.min(3, seats));
        this.rings = [];
        for (const p of at) this.ring('C', p.x, p.y, size + 2).cap = 1;
      } else if (s.rule === 'split') {
        const count = Math.min(seats, 1 + (n >> 1)),
          at = n ? pick(count) : [spots[0]];
        this.rings = [];
        at.forEach((p, i) => (this.ring('H', p.x, p.y, n ? Math.max(14, 36 / Math.sqrt(count) - n) : 40).cap = Math.floor(seats / count) + (i < seats % count ? 1 : 0)));
        this.emit(n ? 'split' : 'hop', this.rings[0]);
      } else if (s.rule === 'slide') {
        this.rings.forEach((r, i) => Object.assign(r, { on: i < seats, cap: 1, r: size }));
      } else if (s.rule === 'orbit') {
        const count = Math.min(2, seats);
        while (this.rings.length < 2) Object.assign(this.ring('R', 0, 0, size), { turn: this.rings.length });
        this.rings.forEach((r, i) => Object.assign(r, { on: i < count, cap: i ? 1 : Math.max(1, seats - 1), r: size + 3 }));
      } else if (s.rule === 'drop') {
        // New ones come down, the old ones are spent
        const keep = this.beacons.filter((b) => b.cells > 0);
        for (const r of this.robots) if (r.hand?.beacon && !keep.includes(r.hand)) r.hand = null;
        this.beacons = keep;
        for (const p of pick(spots.length)) {
          if (this.beacons.length >= seats) break;
          const b = this.beacon(p.x, -20 - this.random() * 40, 1);
          b.cap = 1;
          this.emit('fall', b);
        }
        for (const b of this.beacons.splice(seats)) for (const r of this.robots) if (r.hand === b) r.hand = null;
      }
    }

    // ---------- robots ----------
    // Running, hopping and flying. Also used to try out jumps for the machines.
    drive(r, dt) {
      const i = r.in,
        free = r.stun <= 0;
      r.drop -= dt;
      r.push -= dt;
      const want = free ? clamp(i.x, -1, 1) * RUN * (r.hand ? 0.92 : 1) : 0;
      const grip = r.push > 0 ? 130 : r.ground ? (r.ice ? 260 : 1100) : 620;
      if (r.zip) {
        const d = Math.hypot(r.zip.x - r.x, r.zip.y - (r.y - 9)) || 1;
        r.vx = ((r.zip.x - r.x) / d) * 290;
        r.vy = ((r.zip.y - (r.y - 9)) / d) * 290;
        r.zip.t -= dt;
        if (d < 14 || r.zip.t <= 0) {
          r.zip = null;
          r.vy = Math.min(r.vy, -60) * 0.75;
          r.vx *= 0.6;
          r.fuel = Math.max(r.fuel, 0.3);
        }
      } else {
        r.vx += clamp(want - r.vx, -grip * dt, grip * dt);
        if (!r.ground) r.vx += this.gust * dt;
        r.vy = Math.min(270, r.vy + GRAVITY * dt);
      }
      if (free && Math.abs(i.x) > 0.25) r.dir = Math.sign(i.x);
      r.coyote = r.ground ? 0.09 : r.coyote - dt;
      r.press = i.j && !r.was.j ? 0.11 : r.press - dt;
      r.air = r.ground ? 0 : r.air + dt;
      r.burn = false;
      if (r.ground) r.fuel = FUEL;
      if (free && !r.zip) {
        const thin = r.ground && i.y > 0.6 && this.at(Math.floor(r.x / T), Math.floor(r.y / T)) === 3;
        if (thin && (r.press > 0 || !(r.was.y > 0.6))) (r.drop = 0.16), (r.press = 0);
        else if (r.press > 0 && r.coyote > 0) {
          r.vy = -JUMP;
          r.press = r.coyote = 0;
          r.ground = false;
          r.air = 0.001;
          if (!r.ghost) this.emit('jump', r);
        } else if (i.j && !r.ground && r.fuel > 0 && r.air > 0.12 && r.vy > -JET) {
          r.vy = Math.max(-JET, r.vy - 1750 * dt);
          r.fuel -= dt;
          r.burn = true;
        }
      }
      const fell = r.vy,
        flew = !r.ground;
      this.slide(r, dt);
      if (r.wall && r.zip) r.zip = null;
      if (r.ground && flew && fell > 120 && !r.ghost) this.emit('land', r);
      if (r.y < 10) (r.y = 10), (r.vy = Math.max(0, r.vy));
    }
    robot(r, dt) {
      if (r.out) return;
      r.stun -= dt;
      r.safe -= dt;
      r.cool -= dt;
      r.swing -= dt;
      this.drive(r, dt);
      if (r.y > this.lava + 4) {
        r.y = this.lava + 3;
        this.hurt(r, 'lava', 0, true);
        r.vy = -330;
        r.fuel = FUEL;
        r.zip = null;
      }
      this.hands(r, dt);
      this.line(r, dt);
      if (r.hand) Object.assign(r.hand, { x: r.x, y: r.y - r.h - 1, vx: 0, vy: 0 });
      r.was = { ...r.in };
      if (this.kids.length && !r.i) this.track(r);
    }
    hands(r, dt) {
      const i = r.in;
      if (r.stun > 0) return void (r.wind = 0);
      if (r.hand) {
        if (r.fresh) {
          if (!i.a) r.fresh = false;
        } else if (i.a) r.wind = Math.min(0.6, r.wind + dt);
        else if (r.wind) this.toss(r);
        return;
      }
      if (!i.a || r.was.a || r.swing > 0) return;
      const thing = this.graspable(r);
      if (thing) this.take(r, thing);
      else this.shove(r);
    }
    graspable(r) {
      const list = [...this.beacons.filter((b) => b.state !== 'held' && !b.lock), ...this.kids.filter((k) => ['stay', 'off', 'air'].includes(k.state))];
      let best = null,
        d = 19;
      for (const o of list) {
        const q = Math.hypot(o.x - r.x - r.dir * 3, o.y - r.y);
        if (q < d) (d = q), (best = o);
      }
      return best;
    }
    take(r, o) {
      if (r.hand || r.out) return;
      for (const f of this.foes) if (f.load === o) f.load = null;
      for (const q of this.robots) if (q.hand === o) (q.hand = null), (q.wind = 0);
      r.hand = o;
      r.fresh = r.in.a;
      r.wind = 0;
      if (o.kid) (o.was = o.state === 'off' ? 'off' : 'stay'), (o.state = 'held');
      else (o.state = 'held'), (o.last = r);
      o.dim = 0;
      this.emit('take', r);
    }
    release(r) {
      const o = r.hand;
      if (!o) return null;
      r.hand = null;
      r.wind = 0;
      if (o.kid) o.state = o.was === 'off' ? 'off' : 'air';
      else o.state = 'air';
      o.rest = 0.25;
      return o;
    }
    // How a thing will fly if it is let go now
    aim(r) {
      const k = clamp((r.wind - 0.14) / 0.42, 0, 1);
      if (r.wind < 0.14) return { vx: 0, vy: 0, k: 0 };
      const up = r.in.y < -0.4 ? 1.5 : r.in.y > 0.4 ? 0.35 : 1;
      return { vx: r.dir * (70 + 150 * k) * (up > 1 ? 0.55 : 1), vy: -(120 + 130 * k) * up, k };
    }
    toss(r) {
      const v = this.aim(r),
        o = this.release(r);
      if (v.k === 0 && !v.vx) {
        // set down gently in front of the feet
        Object.assign(o, { x: r.x + r.dir * (this.rock(r.x + r.dir * 10, r.y - 4) ? 0 : 6), y: r.y - (r.ground ? 1 : 2), vx: 0, vy: 0 });
        this.emit('put', r);
      } else {
        Object.assign(o, { x: r.x, y: r.y - r.h + 2, vx: v.vx + r.vx * 0.3, vy: v.vy });
        this.emit('toss', r);
      }
    }
    shove(r) {
      r.swing = 0.42;
      this.emit('swing', r);
      const hit = (o, up = 0) => Math.abs(o.x - r.x - r.dir * 11) < 13 + o.w && Math.abs(o.y - o.h / 2 - (r.y - 8)) < 14 + up;
      for (const o of this.robots)
        if (o !== r && !o.out && o.team !== r.team && hit(o)) {
          this.knock(o, r.dir * 235, -95, 0.26);
          this.emit('shove', o);
        }
      for (const f of this.foes) if (hit(f, 4)) this.swat(f, r.dir);
      // feathers and shards can be knocked out of the air
      for (const s of this.shots)
        if (Math.abs(s.x - r.x - r.dir * 9) < 20 && Math.abs(s.y - r.y + 10) < 24) (s.t = 99), this.emit('swat', s);
    }
    knock(o, vx, vy, stun) {
      o.vx = vx;
      o.vy = vy;
      o.push = 0.32;
      o.stun = Math.max(o.stun, stun);
      o.zip = o.hook = null;
      o.ground = false;
      const q = this.release(o);
      if (q) (q.vx = vx * 0.5), (q.vy = -120);
    }
    hurt(r, why, dir = 0, soft = false) {
      if (r.out || r.safe > 0 || this.status !== 'play') return;
      r.hp--;
      this.hurts++;
      r.safe = this.versus ? 0.8 : 1.5;
      if (!soft) this.knock(r, (dir || -r.dir) * 150, -130, 0.3);
      else this.release(r);
      this.emit('hurt', r, why);
      if (r.hp > 0) return;
      r.out = true;
      r.fell = this.pulse.front === null ? -1 : this.pulse.n;
      r.hook = null;
      this.emit('out', r);
      if (!this.versus) (this.killer = why), this.finish('over');
    }

    // ---------- the hook ----------
    line(r, dt) {
      const h = r.hook;
      if (!h) {
        if (r.in.b && !r.was.b && r.cool <= 0 && r.stun <= 0) this.cast(r);
        return;
      }
      h.t += dt;
      const o = h.target;
      if (h.back) {
        const d = Math.hypot(r.x - h.x, r.y - 10 - h.y);
        if (d < 12 || h.t > 0.8) return void (r.hook = null);
        h.x += ((r.x - h.x) / d) * 520 * dt;
        h.y += ((r.y - 10 - h.y) / d) * 520 * dt;
        return;
      }
      if (o) {
        const ty = o.y - (o.h || 0) / 2,
          d = Math.hypot(o.x - h.x, ty - h.y);
        if (d < 9) return this.catch(r, o);
        (h.vx = ((o.x - h.x) / d) * 440), (h.vy = ((ty - h.y) / d) * 440);
      }
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (this.rock(h.x, h.y)) {
        r.zip = { x: h.x - h.vx * 0.012, y: h.y - h.vy * 0.012, t: 0.5 };
        r.hook = null;
        r.ground = false;
        this.emit('zip', r);
      } else if (h.t * 440 > REACH) (h.back = true), (h.t = 0);
    }
    cast(r) {
      const i = r.in;
      let ax = Math.abs(i.x) > 0.3 ? Math.sign(i.x) : 0,
        ay = i.y < -0.4 ? -1 : i.y > 0.4 && !r.ground ? 1 : 0;
      if (!ax && !ay) ax = r.dir;
      if (i.j && !ay) ay = -0.55; // the jump key is also "up"
      const aim = Math.atan2(ay, ax),
        from = { x: r.x, y: r.y - 10 };
      const list = [
        ...this.robots.filter((o) => o !== r && !o.out && o.team !== r.team),
        ...this.beacons.filter((b) => r.hand !== b && !(b.state === 'held' && this.robots.some((q) => q.hand === b))),
        ...this.kids.filter((k) => ['stay', 'off', 'air', 'taken', 'sleep'].includes(k.state)),
        ...this.foes,
        ...(this.boss?.hooks?.(this) || []),
      ];
      let best = null,
        low = 1e9;
      for (const o of list) {
        const to = { x: o.x, y: o.y - (o.h || 0) / 2 },
          d = near(from, to);
        if (d > REACH || d < 14 || !this.clear(from, to)) continue;
        let off = Math.abs(Math.atan2(to.y - from.y, to.x - from.x) - aim);
        off = Math.min(off, Math.PI * 2 - off);
        if (off > 0.85) continue;
        const cost = d + off * 70 + (this.inside({ x: from.x, y: from.y, r: 26, dim: 0 }, o) ? 30 : 0);
        if (cost < low) (low = cost), (best = o);
      }
      r.hook = { x: from.x, y: from.y, vx: Math.cos(aim) * 440, vy: Math.sin(aim) * 440, t: 0, target: best };
      r.cool = 0.85;
      this.emit('cast', r);
    }
    catch(r, o) {
      const d = Math.hypot(r.x - o.x, r.y - o.y) || 1,
        dx = (r.x - o.x) / d;
      Object.assign(r.hook, { back: true, t: 0 });
      this.emit('caught', o);
      if (o.beacon || o.kid) {
        if (o.lock) return;
        for (const f of this.foes) if (f.load === o) (f.load = null), (f.stun = 1);
        if (o.state === 'sleep') o.state = 'stay';
        if (r.hand) Object.assign(o, { vx: dx * 170, vy: -130, state: o.state === 'off' ? 'off' : 'air', rest: 0.25 });
        else this.take(r, o);
      } else if (o.kind) {
        // small foes are flung past the hooker's head
        Object.assign(o, { vx: dx * 200, vy: -120, stun: 1.6, ground: false });
        o.on = null;
        if (o.load) this.dropLoad(o);
      } else if (o.part) this.boss.hooked(this, r, o);
      else this.knock(o, dx * (70 + d * 2.1), -105, 0.3);
    }

    // ---------- things that fall ----------
    loose(o, dt) {
      o.vy = Math.min(260, o.vy + GRAVITY * dt);
      if (o.ground) o.vx *= Math.exp(-dt * 9);
      this.slide(o, dt);
      if (o.rest > 0) o.rest -= dt;
    }
    thing(b, dt) {
      if (b.state === 'held' || b.lock) return;
      const was = b.ground;
      this.loose(b, dt);
      if (b.state === 'air' && b.ground && Math.abs(b.vx) < 30) (b.state = 'set'), this.emit('plant', b);
      else if (b.state === 'set' && !b.ground && !was) b.state = 'air';
      if (b.y > this.lava) {
        // It floats up again where it can be reached.
        const at = this.versus ? { x: this.wide / 2, y: -20 } : { x: this.robots[0].x, y: this.robots[0].y - 90 };
        Object.assign(b, { x: clamp(at.x, 20, this.wide - 20), y: at.y, vx: 0, vy: 0, state: 'air', cells: Math.max(1, b.cells - 1) });
        this.emit('sink', b);
      }
    }
    kid(k, i, dt) {
      const me = this.robots[0];
      if (k.state === 'held' || k.state === 'taken') return;
      if (k.state === 'sleep') {
        if (!me.out && Math.abs(me.x - k.x) < 15 && Math.abs(me.y - k.y) < 18) (k.state = 'follow'), (k.t = 0), this.emit('found', k);
        return;
      }
      if (k.state === 'follow') {
        const d = this.spot(k);
        k.t += dt;
        const f = Math.min(1, dt * 16);
        k.dir = Math.sign(d.x - k.x) || k.dir;
        k.moving = Math.abs(d.x - k.x) + Math.abs(d.y - k.y) > 1;
        k.x += (d.x - k.x) * f;
        k.y += (d.y - k.y) * f;
        return;
      }
      this.loose(k, dt);
      if (k.state === 'air' && k.ground) k.state = 'stay';
      if (k.y > this.lava) {
        Object.assign(k, { ...k.home, vx: 0, vy: 0, state: 'sleep' });
        this.emit('sank', k);
        return;
      }
      if (k.state === 'off') {
        k.wake = this.lit(k) ? k.wake + dt : 0;
        if (k.wake > 1.2) (k.state = 'stay'), (k.wake = 0), this.emit('woke', k);
      } else if (k.state === 'stay' && !(k.rest > 0) && !me.out && Math.abs(me.x - k.x) < 13 && Math.abs(me.y - k.y) < 14) (k.state = 'follow'), (k.t = 0), this.emit('join', k);
    }
    // Small robots walk exactly where the red one went.
    track(r) {
      const t = r.trail,
        last = t[t.length - 1];
      if (!last || Math.hypot(last.x - r.x, last.y - r.y) > 2) {
        t.push({ x: r.x, y: Math.min(r.y, this.lava - 6) });
        if (t.length > 160) t.shift();
        r.idle = 0;
      } else r.idle = (r.idle || 0) + 1 / 60;
    }
    spot(k) {
      const r = this.robots[0],
        line = this.kids.filter((q) => q.state === 'follow'),
        // they bunch up when the leader stands still
        gap = r.idle > 0.4 ? 5 : 11;
      let far = (line.indexOf(k) + 1) * gap,
        at = { x: r.x, y: r.y };
      for (let j = r.trail.length - 1; j >= 0; j--) {
        const p = r.trail[j],
          d = near(p, at);
        if (d >= far) return { x: at.x + ((p.x - at.x) * far) / d, y: at.y + ((p.y - at.y) * far) / d };
        far -= d;
        at = p;
      }
      return at;
    }
    fade(k) {
      for (const r of this.robots) if (r.hand === k) this.release(r);
      for (const f of this.foes) if (f.load === k) f.load = null;
      Object.assign(k, { state: 'off', wake: 0, vy: -90, vx: 0 });
      this.emit('fade', k);
    }

    // ---------- small foes ----------
    swat(f, dir) {
      Object.assign(f, { vx: dir * 210, vy: -110, stun: 1.6, on: null, ground: false });
      if (f.load) this.dropLoad(f);
      this.emit('swat', f);
    }
    dropLoad(f) {
      const o = f.load;
      f.load = null;
      Object.assign(o, { state: 'air', vx: 0, vy: 0, rest: 0.1 });
    }
    beaten(f) {
      if (f.load) this.dropLoad(f);
      this.foes = this.foes.filter((q) => q !== f);
      this.emit('beaten', f);
    }
    foe(f, dt) {
      const me = this.robots[0];
      f.t = (f.t || 0) + dt;
      f.stun -= dt;
      if (f.stun > 0) {
        this.loose(f, dt);
        if (f.y > this.lava) this.beaten(f);
        return;
      }
      if (f.kind === 'beetle') {
        f.vx = f.dir * 30;
        f.vy += GRAVITY * dt;
        this.slide(f, dt);
        if (f.wall || (f.ground && !this.at(Math.floor((f.x + f.dir * 8) / T), Math.floor(f.y / T)))) f.dir *= -1;
        if (f.y > this.lava) return this.beaten(f);
      } else if (f.kind === 'thief') {
        // After beacons nobody holds, and small robots left standing
        let goal = f.home;
        if (f.load) {
          Object.assign(f.load, { x: f.x, y: f.y + 13, vx: 0, vy: 0 });
          goal = { x: f.home.x, y: f.home.y };
          if (near(f, goal) < 8 && f.t > 6) this.dropLoad(f), (f.stun = 0.1);
        } else {
          const list = [...this.beacons.filter((b) => b.state === 'set'), ...this.kids.filter((k) => k.state === 'stay' || k.state === 'off')].filter((o) => near(o, f.home) < 260);
          const o = list.sort((a, b) => near(a, f) - near(b, f))[0];
          if (o) goal = { x: o.x, y: o.y - 10 };
          if (o && near(f, goal) < 7) {
            f.load = o;
            f.t = 0;
            o.state = o.kid ? 'taken' : 'held';
            this.emit('steal', f);
          }
        }
        const d = near(f, goal) || 1,
          v = f.load ? 34 : 58;
        const k = Math.min(1, d / 12);
        f.vx += (((goal.x - f.x) / d) * v * k - f.vx) * Math.min(1, dt * 4);
        f.vy += (((goal.y - f.y) / d) * v * k + Math.sin(f.t * 3) * 6 - f.vy) * Math.min(1, dt * 4);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.dir = Math.sign(f.vx) || f.dir;
        return;
      } else {
        // The moth settles on a ring and drinks its light.
        if (!f.on || !this.lights.includes(f.on)) f.on = this.lights.filter((l) => l !== this.gate && near(l, f) < 170).sort((a, b) => near(a, f) - near(b, f))[0] || null;
        const goal = f.on ? { x: f.on.x + Math.cos(f.t * 2) * 5, y: this.heart(f.on) - 7 } : { x: f.x + Math.cos(f.t) * 30, y: f.y + Math.sin(f.t * 1.7) * 20 };
        const d = near(f, goal) || 1,
          v = Math.min(44, d * 4);
        f.x += ((goal.x - f.x) / d) * v * dt;
        f.y += ((goal.y - f.y) / d) * v * dt;
        if (f.on && d < 9) f.on.sip = 0.2;
        return;
      }
      if (Math.abs(f.x - me.x) < f.w + me.w && me.y > f.y - f.h && me.y - me.h < f.y && !me.out) this.hurt(me, 'foe', Math.sign(me.x - f.x) || 1);
      for (const k of this.kids) if (k.state === 'follow' && k.t > 1 && Math.abs(f.x - k.x) < 8 && Math.abs(f.y - k.y) < 9) Object.assign(k, { state: 'air', vx: f.dir * 80, vy: -150, rest: 0.5 }), this.emit('bump', k);
    }

    // ---------- the world ----------
    update(dt) {
      if (this.status !== 'play') return;
      this.t += dt;
      const s = this.spec;
      // gusts: three seconds of wind, three of calm, now from one side, now from the other
      if (s.wind) {
        const c = this.t % 6,
          side = Math.floor(this.t / 6) % 2 ? -1 : 1;
        if (c > 2.4 && c - dt <= 2.4) this.emit('gust', side);
        this.gust = s.wind * side * clamp(Math.min(c - 3, 6 - c) * 2.5, 0, 1);
      }
      for (const l of [...this.rings, ...this.beacons]) {
        l.sip = (l.sip || 0) - dt;
        l.dim = clamp(l.dim + (l.sip > 0 ? 0.5 : -1.5) * dt, 0, 1);
      }
      for (const r of this.rings) {
        if (r.kind === 'M' || r.kind === 'R') Object.assign(r, this.place(r, this.t));
        else if (r.kind === 'C') {
          const n = this.robots.filter((q) => !q.out && Math.hypot(q.x - r.x, q.y - 8 - r.y) < r.r).length;
          if (!r.on) {
            const was = r.power;
            r.power = clamp(r.power + (n ? 0.62 : -0.12) * dt, 0, 1);
            if (r.power >= 1) (r.on = true), this.emit('awake', r);
            else if (n && Math.floor(was * 4) !== Math.floor(r.power * 4)) this.emit('fill', r);
          }
        }
      }
      for (const r of this.robots) if (r.ai !== undefined && !r.out) this.think?.(this, r, dt);
      for (const r of this.robots) this.robot(r, dt);
      this.touch(dt);
      for (const b of this.beacons) this.thing(b, dt);
      this.kids.forEach((k, i) => this.kid(k, i, dt));
      for (const f of [...this.foes]) this.foe(f, dt);
      this.hazards(dt);
      this.boss?.update(this, this.level === 'easy' ? dt * 0.8 : dt);
      if (this.status === 'play') this.beat(dt);
      this.guard();
      if (this.versus && this.status === 'play' && this.pulse.front === null) {
        const left = this.robots.filter((r) => !r.out);
        if (left.length < 2) (this.winner = left[0] || null), this.finish('over');
      }
    }
    // Robots cannot stand in the same place.
    touch(dt) {
      for (const a of this.robots)
        for (const b of this.robots) {
          if (b.i <= a.i || a.out || b.out || Math.abs(a.y - b.y) > 14) continue;
          const d = b.x - a.x || 0.1;
          if (Math.abs(d) > 11) continue;
          const f = Math.sign(d) * (11 - Math.abs(d)) * 9;
          if (!this.rock(a.x - Math.sign(d) * 7, a.y - 5)) a.x -= f * dt;
          if (!this.rock(b.x + Math.sign(d) * 7, b.y - 5)) b.x += f * dt;
        }
    }
    hazards(dt) {
      const all = this.robots.filter((r) => !r.out);
      for (const s of this.spouts) {
        const was = s.t;
        s.t = (s.t + dt) % 4.6;
        if (s.t > 2.8 && was <= 2.8) this.emit('rumble', s);
        if (s.t > 3.6 && was <= 3.6) this.emit('spout', s);
        s.high = s.t > 3.6 ? Math.sin((s.t - 3.6) * Math.PI) * 108 : 0;
        for (const r of all) if (s.high > 10 && Math.abs(r.x - s.x) < 11 && r.y > s.y - s.high) this.hurt(r, 'lava', Math.sign(r.x - s.x) || 1);
      }
      for (const s of this.spikes) {
        s.t -= dt;
        if (s.state === 'hang') {
          if (all.some((r) => Math.abs(r.x - s.x) < 15 && r.y > s.y && r.y < s.y + 190)) (s.state = 'shake'), (s.t = 0.5), this.emit('crack', s);
        } else if (s.state === 'shake') {
          if (s.t <= 0) (s.state = 'fall'), (s.vy = 40);
        } else if (s.state === 'fall') {
          s.vy += 560 * dt;
          s.y += s.vy * dt;
          for (const r of all) if (Math.abs(r.x - s.x) < 8 && s.y + 12 > r.y - r.h && s.y < r.y) this.hurt(r, 'ice', Math.sign(r.x - s.x) || 1);
          if (this.rock(s.x, s.y + 12) || s.y > this.lava) this.emit('shatter', s), Object.assign(s, { state: 'gone', t: 5, y: s.top, vy: 0 });
        } else if (s.t <= 0) s.state = 'hang';
      }
      for (const it of [...this.items]) {
        it.t += dt;
        const r = all.find((q) => q.human !== undefined && Math.abs(q.x - it.x) < 13 && Math.abs(q.y - 6 - it.y + 6) < 17);
        if (!r) continue;
        if (it.kind === 'h') {
          if (r.hp >= r.full) continue;
          r.hp++;
        } else {
          const b = this.beacons[0];
          if (!b || b.cells >= CELLS) continue;
          b.cells = CELLS;
        }
        this.items = this.items.filter((q) => q !== it);
        this.emit(it.kind === 'h' ? 'mend' : 'charge', r);
      }
    }
    finish(status) {
      if (this.status !== 'play') return;
      this.status = status;
      this.emit(status);
    }
  }
  const api = { World, missions, arenas, levels, T, GRAVITY, RUN, WARN, SWEEP, FUEL, REACH, CELLS, clamp, near };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Safe = api;
})();
