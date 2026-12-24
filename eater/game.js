'use strict';
// The rules of the hole. No DOM.
(() => {
  const { scales, traits, ELEMENTS } = typeof require !== 'undefined' ? require('./scales.js') : window.Scales;
  const TAU = Math.PI * 2;
  const EDGE = 1180, // radius of a scale
    FULL = 44, // size that wakes the boss
    START = 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const hot = { star: 1, sun: 1, pulsar: 1 };
  const LAPS = { gulp: 3, grump: 2, first: 5 };

  class Hole {
    constructor(mode = 'normal', emit = () => {}, random = Math.random) {
      this.mode = mode;
      this.endless = mode === 'endless';
      this.easy = mode === 'easy';
      this.emit = emit;
      this.random = random;
      this.input = { x: 0, y: 0, jet: false };
      this.traits = {};
      this.lamps = 0;
      this.spared = 0;
      this.eaten = 0;
      this.time = 0;
      this.hp = this.max;
      this.load(0);
    }
    has(id) {
      return this.traits[id] || 0;
    }
    get max() {
      return (this.easy ? 7 : 5) + this.has('light');
    }
    // Everything that chases you keeps up with your size; on the screen its speed stays the same.
    get pace() {
      return (this.me.R / START) ** 0.72;
    }
    get reach() {
      return this.me.R * 6.2 * (1 + 0.2 * this.has('iron'));
    }
    get beam() {
      return { long: this.me.R * 5.4 * (1 + 0.25 * this.has('fire')), tail: 1.45, wide: this.me.R * 0.36, power: 30 * (1 + 0.35 * this.has('fire')) };
    }
    get level() {
      return this.endless ? this.index : 0;
    }
    get full() {
      return this.easy ? 40 : FULL;
    }
    get grown() {
      return clamp((this.me.R - START) / (this.full - START), 0, 1);
    }
    // Tonnes, for show: each scale is a different order of magnitude.
    get mass() {
      return this.me.goal ** 2 * 3 * 4000 ** this.index;
    }
    get size() {
      const list = this.scale.sizes;
      return list[Math.min(list.length - 1, Math.floor(this.grown * list.length))];
    }

    // ---------- building a scale ----------
    load(index) {
      this.index = index;
      this.scale = scales[index % scales.length];
      this.t = 0;
      this.status = 'play';
      this.things = [];
      this.foes = [];
      this.shots = [];
      this.holes = [];
      this.waves = [];
      this.boss = null;
      this.disk = 40;
      this.mix = { ice: 1, iron: 1, fire: 2, light: 1 }; // colours of the disk
      this.diet = { ice: 0, iron: 0, fire: 0, light: 0 };
      this.heal = 0;
      this.safe = 2;
      this.netted = this.dull = this.catch = 0;
      this.lit = this.lamps;
      this.beat = { n: 0, t: 0, on: 0 };
      this.hunt = 6;
      this.clock = this.scale.clock || 0;
      this.jetting = false;
      this.aim = -Math.PI / 2;
      const [x, y] = this.scale.start;
      this.me = { x, y, vx: 0, vy: 0, R: START, goal: START };
      for (const f of this.scale.fields) this.scatter(f);
      if (this.scale.sun) this.add('sun', 'fire', 0, 0, this.scale.sun);
      this.homes = 0;
      if (!this.endless)
        for (const [hx, hy, name] of this.scale.homes) {
          Object.assign(this.add('home', 'light', hx, hy, 13), { name, home: [hx, hy] });
          this.homes++;
        }
      if (this.scale.rival) this.holes.push(this.rival(this.scale.rival.who, ...this.scale.rival.at, this.scale.rival.R));
      if (this.scale.boss === 'first') this.holes.push(this.rival('first', 0, 0, 58));
    }
    add(kind, el, x, y, r) {
      const o = { kind, el: el || ELEMENTS[Math.floor(this.random() * 4)], x, y, vx: 0, vy: 0, r, hp: r * 0.8, a: this.random() * TAU, spin: (this.random() - 0.5) * 0.8, seed: Math.floor(this.random() * 64) };
      if (kind === 'sun') o.hp = Infinity;
      if (kind === 'pulsar') o.hp = 26;
      this.things.push(o);
      return o;
    }
    scatter([kind, el, n, small, large, shape, a, b, c]) {
      const [sx, sy] = this.scale.start;
      for (let i = 0; i < n; i++) {
        const r = small + (large - small) * this.random() ** 1.4;
        for (let tries = 0; tries < 12; tries++) {
          let x, y;
          if (shape === 'at') {
            const d = c * Math.sqrt(this.random()), t = this.random() * TAU;
            (x = a + Math.cos(t) * d), (y = b + Math.sin(t) * d);
          } else {
            const t = shape === 'arc' ? (b + ((c - b) * (i + 0.5)) / n) * TAU : this.random() * TAU,
              d = shape === 'arc' ? a + (this.random() - 0.5) * 16 : Math.sqrt(a * a + (b * b - a * a) * this.random());
            (x = Math.cos(t) * d), (y = Math.sin(t) * d);
          }
          if (Math.hypot(x - sx, y - sy) < 24 + r * 2.2) continue;
          if (r > 9 && shape !== 'arc' && this.things.some((o) => o.r > 9 && Math.hypot(o.x - x, o.y - y) < o.r + r + 5)) continue;
          if (this.scale.homes.some((h) => Math.hypot(h[0] - x, h[1] - y) < 46 + r)) continue;
          this.add(kind, el, x, y, r);
          break;
        }
      }
    }
    rival(who, x, y, R) {
      return { who, x, y, vx: 0, vy: 0, R, laps: LAPS[who], of: LAPS[who], sweep: 0, last: 0, state: 'roam', t: 3, a: 0, spin: 1, asleep: who === 'first' };
    }

    // ---------- each moment ----------
    update(dt) {
      if (this.status === 'over' || this.status === 'clear') return;
      this.t += dt;
      this.time += dt;
      this.dull = Math.max(0, this.dull - dt);
      this.safe = Math.max(0, this.safe - dt);
      const slow = this.dull ? 0.35 : 1;
      this.move(dt);
      this.drift(dt * (this.dull ? 0.7 : 1));
      if (this.jetting) this.burn(dt);
      this.grind(dt);
      if (this.boss) {
        const far = Math.hypot(this.boss.x, this.boss.y) / (EDGE * 0.72);
        if (far > 1 && this.boss.kind !== 'duel') (this.boss.x /= far), (this.boss.y /= far);
      }
      if (this.status === 'play') {
        this.hunters(dt * slow);
        this.fly(dt * slow);
        this.rivals(dt * slow);
        if (this.boss?.kind) this[this.boss.kind](this.boss, dt * slow);
        this.rhythm(dt * slow);
        this.ticking(dt * slow);
        this.refill(dt);
        if (!this.boss && this.me.R >= this.full - 0.3) this.wake();
      } else if (this.status === 'feast' && (this.feast -= dt) <= 0) this.finish();
      const m = this.me;
      m.R += (m.goal - m.R) * Math.min(1, dt * 3);
      if (this.endless) m.goal = Math.max(START * 0.9, m.goal * (1 - dt * (0.004 + 0.0012 * this.index)));
      if (this.has('nova') && this.disk >= 100 && this.status === 'play') {
        this.disk = 45;
        this.blast(m.x, m.y, m.R * 5.5, 45, 'nova');
      }
      this.catch = Math.max(0, this.catch - dt);
      for (const k in this.mix) this.mix[k] *= 1 - dt * 0.12;
      if (!Number.isFinite(m.x + m.y + m.R)) throw new Error('lost in space');
    }
    move(dt) {
      const m = this.me, i = this.input,
        n = Math.hypot(i.x, i.y), ix = n > 1 ? i.x / n : i.x, iy = n > 1 ? i.y / n : i.y;
      if (n > 0.1) this.aim += clamp(turn(Math.atan2(iy, ix) - this.aim), -9 * dt, 9 * dt);
      const was = this.jetting;
      this.jetting = i.jet && (this.disk > 0 || m.goal > START * 1.05);
      if (this.jetting !== was) this.emit(this.jetting ? 'jet' : 'still');
      let speed = 112 * this.pace, pull = 5;
      if (this.netted) {
        this.netted = Math.max(0, this.netted - dt * (this.jetting ? 3 : 1));
        speed *= 0.42;
      }
      let tx = ix * speed, ty = iy * speed;
      if (this.jetting) {
        // It pushes like a rocket, not like a wheel: the hole keeps sliding for a while.
        tx = Math.cos(this.aim) * speed * 1.75;
        ty = Math.sin(this.aim) * speed * 1.75;
        pull = 2.6;
        // The disk is the fuel; after that the hole burns itself.
        if (this.disk > 0) this.disk = Math.max(0, this.disk - 27 * dt);
        else m.goal = Math.max(START, m.goal * (1 - 0.06 * dt));
      }
      m.vx += (tx - m.vx) * Math.min(1, pull * dt);
      m.vy += (ty - m.vy) * Math.min(1, pull * dt);
      // The rim is a current that carries you back.
      const d = Math.hypot(m.x, m.y);
      if (d > EDGE) {
        const k = (d - EDGE) * 6 * dt;
        m.vx -= (m.x / d) * k;
        m.vy -= (m.y / d) * k;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
    // How strongly a hole of size R draws something of size r at distance d
    draw(R, r, d) {
      const s = r / R;
      return 24 * R * (R / Math.max(d, R)) ** 2 * clamp(1.15 - s * 0.55, 0.03, 1);
    }
    drift(dt) {
      const m = this.me, reach = this.reach, feast = this.status === 'feast',
        w = this.scale.flow, spiral = this.scale.spiral || 0;
      for (const o of this.things) {
        if (o.kind === 'sun') {
          const d = Math.hypot(m.x - o.x, m.y - o.y);
          if (feast) this.pull(o, m, d, 9, dt), (o.r *= 1 - dt);
          else {
            this.lean(o, d, dt);
            if (d < o.r + m.R * 0.9) this.bump(o, d), this.hurt('star');
          }
          if (feast && d < m.R + o.r * 0.3) this.swallow(o);
          continue;
        }
        // Left alone, everything goes with the slow turning of its scale.
        const far = Math.hypot(o.x, o.y) || 1;
        let fx = -o.y * w - (o.x / far) * spiral, fy = o.x * w - (o.y / far) * spiral;
        if (o.home) {
          (fx = (o.home[0] - o.x) * 1.5), (fy = (o.home[1] - o.y) * 1.5);
          if (feast) (fx = 0), (fy = -260);
        } else if (far > EDGE) (fx = -o.x * 0.1), (fy = -o.y * 0.1);
        const ease = Math.min(1, dt * (o.home ? 3 : 0.7));
        o.vx += (fx - o.vx) * ease;
        o.vy += (fy - o.vy) * ease;
        const dx = m.x - o.x, dy = m.y - o.y, d = Math.hypot(dx, dy) || 1;
        if (feast && !o.home) this.pull(o, m, d, 9, dt);
        else if (d < reach) this.pull(o, m, d, o.home ? 0.14 : 1, dt);
        for (const h of this.holes) {
          const e = Math.hypot(h.x - o.x, h.y - o.y) || 1;
          if (e < h.R * 5 && !o.home) this.pull(o, h, e, 0.8, dt);
          if (e < h.R * 0.95 && o.r < h.R && !o.home) (o.gone = true), this.emit('stolen', o);
        }
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.a += o.spin * dt;
        if (feast && o.home) continue;
        const fits = o.r < m.R * 0.95 || feast;
        if (o.kind === 'star' && !fits) this.lean(o, d, dt);
        if (fits ? d < m.R + o.r * 0.35 : d < m.R * 0.85 + o.r) {
          if (fits && !(o.kind === 'pulsar' && m.R < o.r * 1.8)) this.swallow(o);
          else {
            this.bump(o, d);
            if (hot[o.kind]) this.hurt('star');
          }
        }
      }
      this.things = this.things.filter((o) => !o.gone);
    }
    pull(o, h, d, k, dt) {
      const f = this.draw(h.R, o.r, d) * k * dt, nx = (h.x - o.x) / d, ny = (h.y - o.y) / d;
      // A push to the side makes it a spiral.
      o.vx += (nx - ny * 0.42) * f;
      o.vy += (ny + nx * 0.42) * f;
      if (d < h.R * 3) (o.vx -= o.vx * 1.4 * dt), (o.vy -= o.vy * 1.4 * dt);
    }
    // Something heavier than the hole draws the hole.
    lean(o, d, dt) {
      const near = o.r * 3.2 + this.me.R;
      if (d > near) return;
      const f = 70 * this.pace * (1 - d / near) * dt * 3;
      this.me.vx += ((o.x - this.me.x) / d) * f;
      this.me.vy += ((o.y - this.me.y) / d) * f;
    }
    bump(o, d) {
      const m = this.me, nx = (m.x - o.x) / (d || 1), ny = (m.y - o.y) / (d || 1),
        deep = m.R * 0.85 + o.r - d, v = m.vx * nx + m.vy * ny;
      m.x += nx * Math.max(0, deep);
      m.y += ny * Math.max(0, deep);
      if (v < 0) {
        if (v < -40 * this.pace) this.emit('bump', { x: m.x - nx * m.R, y: m.y - ny * m.R });
        m.vx -= nx * v * 1.5;
        m.vy -= ny * v * 1.5;
      }
      if (!hot[o.kind] && o.kind !== 'sun') (o.vx -= nx * 12), (o.vy -= ny * 12);
    }

    // ---------- eating ----------
    swallow(o) {
      o.gone = true;
      const m = this.me, gain = o.r * o.r * (this.index ? 0.1 : 0.13);
      if (o.kind === 'home') {
        this.eaten++;
        this.homes--;
        this.hp = this.max;
        m.goal *= 1.1;
        this.disk = 100;
        return this.emit('silence', o);
      }
      this.grow(gain);
      const share = Math.min(40, ((o.r * o.r) / (m.goal * m.goal)) * 85);
      this.disk = Math.min(100, this.disk + share + 0.7);
      this.mix[o.el] += share * 0.12 + 0.05;
      this.diet[o.el] += share + 0.2;
      if (o.el === 'light' && this.hp < this.max) {
        this.heal += (share + 0.5) * (1 + this.has('light') * 0.5);
        if (this.heal >= 55) (this.heal = 0), this.hp++, this.emit('mend');
      }
      this.emit('eat', o);
    }
    grow(gain) {
      const top = this.boss ? this.full * 1.25 : this.full + 0.5;
      this.me.goal = Math.min(Math.max(top, this.me.goal), Math.sqrt(this.me.goal ** 2 + gain));
    }
    // Cut something too big into four that fit.
    cut(o) {
      o.gone = true;
      if (o.kind === 'home') {
        this.eaten++;
        this.homes--;
        this.emit('silence', o);
      } else this.emit('cut', o);
      const n = o.r > 20 ? 5 : 4, r = o.r * (n > 4 ? 0.41 : 0.46), kind = { gas: 'cloud', galaxy: 'cluster', planet: 'rock', moon: 'rock', home: 'rock', pulsar: 'rock' }[o.kind] || o.kind;
      for (let i = 0; i < n; i++) {
        const a = o.a + (i * TAU) / n, p = this.add(kind, o.el, o.x + Math.cos(a) * o.r * 0.5, o.y + Math.sin(a) * o.r * 0.5, r);
        p.vx = Math.cos(a) * o.r * 1.4;
        p.vy = Math.sin(a) * o.r * 1.4;
        p.piece = true;
      }
      if (this.has('steam')) this.blast(o.x, o.y, this.me.R * 3.4, 30, 'steam');
    }
    // The jet goes both ways, and reaches farther behind: burn what chases you while you flee.
    inBeam(o, r = o.r) {
      const m = this.me, b = this.beam, dx = o.x - m.x, dy = o.y - m.y,
        along = dx * Math.cos(this.aim) + dy * Math.sin(this.aim), off = Math.abs(dy * Math.cos(this.aim) - dx * Math.sin(this.aim));
      return off < b.wide + r && Math.abs(along) < b.long * (along < 0 ? b.tail : 1) + r;
    }
    burn(dt) {
      const p = this.beam.power * dt, m = this.me;
      for (const o of this.things) if (!o.gone && o.r > m.R * 0.7 && this.inBeam(o)) this.scorch(o, p);
      for (const f of this.foes) if (this.inBeam(f)) this.wound(f, p * 2);
      for (const s of this.shots) if (s.kind !== 'bolt' && !s.gone && this.inBeam(s)) s.kind === 'mine' ? this.pop(s) : (s.gone = true);
      const b = this.boss;
      if (!b || this.status !== 'play') return;
      if (b.parts?.length) {
        for (const q of b.parts) if (this.inBeam(q)) this.chip(b, q, p);
      } else if (b.hp > 0 && this.inBeam(b)) this.chip(b, b, p);
    }
    scorch(o, p) {
      if (o.kind === 'sun') return;
      o.hp -= p;
      o.hit = this.t;
      if (o.hp <= 0) this.cut(o);
    }
    chip(b, q, p) {
      q.hp -= p;
      q.hit = this.t;
      if (q.hp > 0) return;
      if (q !== b) {
        b.parts = b.parts.filter((v) => v !== q);
        this.emit('part', q);
        for (let i = 0; i < 3; i++) this.spit('rock', 'iron', q, q.r * 0.6, 60);
        if (!b.parts.length) this.emit('bare', b);
      } else this.beaten();
    }
    // The disk is a weapon: whatever it touches is ground down.
    grind(dt) {
      const m = this.me, far = m.R * 2.5, p = 16 * (this.disk / 100) * (this.has('melt') ? 2.2 : 1) * dt;
      for (const f of this.foes) if (Math.hypot(f.x - m.x, f.y - m.y) < far + f.r) this.wound(f, p * 1.6);
      for (const o of this.things) if (o.r >= m.R * 0.95 && !o.home && !o.gone && Math.hypot(o.x - m.x, o.y - m.y) < far + o.r) this.scorch(o, p * 0.4);
      if (this.has('moons'))
        for (const s of this.moons) for (const f of this.foes) if (Math.hypot(f.x - s.x, f.y - s.y) < f.r + m.R * 0.4) this.wound(f, 60 * dt);
      if (this.boss?.parts?.length) for (const q of this.boss.parts) if (Math.hypot(q.x - m.x, q.y - m.y) < far + q.r) this.chip(this.boss, q, p * 0.5);
    }
    get moons() {
      return [0, 1].map((k) => ({ x: this.me.x + Math.cos(this.t * 2.6 + k * 3.14) * this.me.R * 3.6, y: this.me.y + Math.sin(this.t * 2.6 + k * 3.14) * this.me.R * 3.6 }));
    }
    blast(x, y, r, power, kind) {
      this.emit('blast', { x, y, r, kind });
      for (const f of this.foes) if (Math.hypot(f.x - x, f.y - y) < r + f.r) this.wound(f, power);
      for (const s of this.shots) if (Math.hypot(s.x - x, s.y - y) < r) s.gone = true;
    }
    wound(f, p) {
      f.hp -= p;
      f.hit = this.t;
      if (f.hp > 0 || f.gone) return;
      f.gone = true;
      this.emit('down', f);
      for (let i = 0; i < 3; i++) this.spit('bolt', 'iron', f, f.r * 0.5, 40);
    }
    spit(kind, el, from, r, v) {
      const a = this.random() * TAU, o = this.add(kind, el, from.x + Math.cos(a) * 3, from.y + Math.sin(a) * 3, r);
      o.vx = Math.cos(a) * v * this.pace;
      o.vy = Math.sin(a) * v * this.pace;
      return o;
    }
    hurt(by) {
      if (this.safe || this.status !== 'play') return;
      this.safe = 1.5;
      if (this.lit) return this.lit--, this.emit('lamp');
      this.hp--;
      this.by = by;
      if (this.has('slow')) this.dull = 2.5;
      // Some of the mass flies off; quick holes get it back.
      const m = this.me, lost = m.goal * 0.05;
      if (m.goal > START * 1.1) {
        m.goal -= lost;
        for (let i = 0; i < 6; i++) this.spit('dust', this.random() < 0.5 ? 'fire' : 'light', m, m.R * 0.13, 170);
      }
      this.emit('hurt', by);
      if (this.hp <= 0) {
        this.status = 'over';
        this.emit('over');
      }
    }

    // ---------- hunters ----------
    hunters(dt) {
      const h = this.scale.hunt, m = this.me, S = this.pace, busy = this.boss && this.boss.kind !== 'fort';
      const most = h.most + Math.min(4, this.level >> 1) - (this.easy ? 1 : 0) - (this.boss ? 2 : 0);
      if (m.R > h.from && (this.hunt -= dt) <= 0) {
        this.hunt = h.every * (this.easy ? 1.4 : 1) * (busy ? 1.5 : 1) * 0.94 ** this.level;
        const n = Math.min(this.easy ? 1 : 2, most - this.foes.length), a = this.random() * TAU;
        for (let i = 0; i < n; i++) this.ship(h.kinds[Math.floor(this.random() * h.kinds.length)], m.x + Math.cos(a + i * 0.3) * 330 * S, m.y + Math.sin(a + i * 0.3) * 330 * S);
        if (n > 0) this.emit('hunt');
      }
      for (const f of this.foes) {
        const dx = m.x - f.x, dy = m.y - f.y, d = Math.hypot(dx, dy) || 1, k = this.has('ice') && d < m.R * 4 ? 1 - 0.22 * this.has('ice') : 1;
        const want = f.kind === 'net' ? 120 : f.kind === 'gun' ? 165 : 140;
        let go = clamp((d - want * S) / (60 * S), -1, 1) * 78 * S * k;
        const side = f.side * 42 * S * k;
        f.vx += ((dx / d) * go - (dy / d) * side - f.vx) * Math.min(1, dt * 2.4);
        f.vy += ((dy / d) * go + (dx / d) * side - f.vy) * Math.min(1, dt * 2.4);
        // Engines fight the pull, and lose close to the hole.
        if (d < m.R * 4.5) (f.vx += (dx / d) * this.draw(m.R, f.r, d) * 0.55 * dt), (f.vy += (dy / d) * this.draw(m.R, f.r, d) * 0.55 * dt);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.a = Math.atan2(dy, dx);
        if (d < m.R + f.r * 0.5) {
          f.gone = true;
          this.swallow({ kind: 'bolt', el: 'iron', x: f.x, y: f.y, r: f.r });
          this.emit('gulp', f);
          continue;
        }
        if ((f.wait -= dt * k) > 0) continue;
        if (f.kind === 'gun' && !f.lock) {
          f.lock = f.a;
          f.wait = 0.75;
          this.emit('lock', f);
          continue;
        }
        if (d > 300 * S) continue;
        this.fire(f.kind === 'gun' ? 'bolt' : f.kind, f.x, f.y, f.kind === 'gun' ? f.lock : f.a);
        f.lock = 0;
        f.wait = (f.kind === 'gun' ? 2.4 : 3.4) + this.random();
      }
      this.foes = this.foes.filter((f) => !f.gone && Math.hypot(f.x - m.x, f.y - m.y) < 900 * S);
    }
    ship(kind, x, y) {
      const S = this.pace, f = { kind, x, y, vx: 0, vy: 0, r: 6 * S, hp: 9 + this.level * 1.5, a: 0, side: this.random() < 0.5 ? -1 : 1, wait: 1.2 + this.random() * 1.6 };
      this.foes.push(f);
      return f;
    }
    fire(kind, x, y, a, v) {
      const S = this.pace, speed = v || { bolt: 250, net: 115, mine: 45, ball: 95 }[kind];
      const s = { kind, x, y, vx: Math.cos(a) * speed * S, vy: Math.sin(a) * speed * S, a, r: { bolt: 2.6, net: 8, mine: 5, ball: 5 }[kind] * S, t: 0 };
      this.shots.push(s);
      this.emit('fire', s);
      return s;
    }
    pop(s) {
      s.gone = true;
      this.emit('blast', { x: s.x, y: s.y, r: s.r * 4, kind: 'mine' });
      for (const f of this.foes) if (Math.hypot(f.x - s.x, f.y - s.y) < s.r * 4 + f.r) this.wound(f, 20);
    }
    fly(dt) {
      const m = this.me;
      for (const s of this.shots) {
        if (s.gone) continue;
        s.t += dt;
        const dx = m.x - s.x, dy = m.y - s.y, d = Math.hypot(dx, dy) || 1, k = this.has('ice') && d < m.R * 4 ? 1 - 0.22 * this.has('ice') : 1;
        // Shots bend round the hole; mines fall into it.
        if (d < m.R * 6) {
          const f = this.draw(m.R, 1, d) * (s.kind === 'mine' ? 0.32 : 0.1) * dt;
          (s.vx += (dx / d) * f), (s.vy += (dy / d) * f);
        }
        if (s.kind === 'mine') (s.vx *= 1 - 0.5 * dt), (s.vy *= 1 - 0.5 * dt);
        s.x += s.vx * dt * k;
        s.y += s.vy * dt * k;
        if (s.t > (s.kind === 'mine' ? 12 : 5)) s.gone = true;
        if (s.kind === 'bolt' || s.kind === 'ball') {
          if (this.has('magnet') && !this.catch && d < m.R * 3) {
            s.gone = true;
            this.catch = 4;
            this.disk = Math.min(100, this.disk + 8);
            this.emit('caught', s);
            continue;
          }
          if (this.things.some((o) => o.r > 9 && o.r > s.r * 1.6 && Math.hypot(o.x - s.x, o.y - s.y) < o.r)) (s.gone = true), this.emit('spark', s);
        }
        if (d < m.R * 0.85 + s.r && !s.gone) {
          s.gone = true;
          if (s.kind === 'net') (this.netted = 2), this.emit('netted');
          else if (s.kind === 'mine') this.pop(s), this.hurt('mine');
          else this.hurt(s.kind);
        }
      }
      this.shots = this.shots.filter((s) => !s.gone);
    }

    // ---------- other holes ----------
    // Circle one and its matter comes over to you: every full turn round it takes a layer.
    rivals(dt) {
      const m = this.me, S = this.pace;
      for (const h of this.holes) {
        const dx = m.x - h.x, dy = m.y - h.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), band = h.R * 3.4 + m.R * 2.4;
        h.near = d < band;
        if (h.asleep) {
          if (d < h.R * 3.5) this.lean({ x: h.x, y: h.y, r: h.R * 1.1 }, d, dt);
          if (d < h.R + m.R * 0.8) this.throwOff(h, d), this.hurt('hole');
          continue;
        }
        if (h.near && h.laps) {
          const step = turn(a - h.last);
          if (Math.abs(step) < 0.5) h.sweep += step;
          this.lean({ x: h.x, y: h.y, r: h.R * 0.9 }, d, dt * (h.state === 'inhale' ? 3.4 : 0.8));
          if (Math.abs(h.sweep) >= TAU) {
            h.sweep = 0;
            h.laps--;
            h.R *= h.who === 'first' ? 0.86 : 0.82;
            this.grow(m.goal * m.goal * 0.05);
            this.disk = Math.min(100, this.disk + 30);
            for (let i = 0; i < 5; i++) this.spit('cloud', ELEMENTS[i % 4], h, m.R * 0.24, 120);
            this.emit('lap', h);
            // No rest for the one who just lost a layer
            Object.assign(h, { state: 'charge', t: h.laps ? 0.9 : 3, a: a, dash: false });
          }
        } else if (h.sweep) h.sweep -= Math.sign(h.sweep) * Math.min(Math.abs(h.sweep), dt * 1.4);
        h.last = a;
        if (!h.laps && h.R < m.R * 1.02) {
          if (d < m.R + h.R * 0.5) {
            h.gone = true;
            this.swallow({ kind: 'cloud', el: 'light', x: h.x, y: h.y, r: h.R * 0.8 });
            this.emit('merge', h);
            if (this.boss?.hole === h) this.beaten();
            continue;
          }
        } else if (d < h.R + m.R * 0.75) this.throwOff(h, d), this.hurt('hole');
        this.mind(h, d, a, dt, S);
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        // No way out of a scale, not even for the one that flees
        const out = Math.hypot(h.x, h.y) / (EDGE * 0.94);
        if (out > 1) (h.x /= out), (h.y /= out);
      }
      this.holes = this.holes.filter((h) => !h.gone);
    }
    throwOff(h, d) {
      const m = this.me, k = 330 * this.pace;
      m.vx = ((m.x - h.x) / d) * k;
      m.vy = ((m.y - h.y) / d) * k;
    }
    mind(h, d, a, dt, S) {
      const m = this.me, go = (x, y, v) => ((h.vx += (x * v * S - h.vx) * Math.min(1, dt * 2.5)), (h.vy += (y * v * S - h.vy) * Math.min(1, dt * 2.5)));
      h.t -= dt;
      const first = h.who === 'first', calm = this.easy ? 1.3 : 1;
      if (!h.laps) return go(-Math.cos(a), -Math.sin(a), 62); // nothing left but to run
      if (h.state === 'charge') {
        if (!h.dash) {
          go(0, 0, 0);
          if (h.t <= 0) (h.dash = true), (h.a = a), (h.t = 0.9), this.emit('dash', h);
        } else {
          (h.vx = Math.cos(h.a) * 235 * S), (h.vy = Math.sin(h.a) * 235 * S);
          if (h.t <= 0) Object.assign(h, { state: 'roam', t: (first ? 1.6 : 2.6) * calm, dash: false });
        }
      } else if (h.state === 'beams') {
        go(0, 0, 0);
        if (h.warm > 0) {
          if ((h.warm -= dt) <= 0) this.emit('beams', h);
        } else {
          h.a += h.spin * dt * (1 + (h.of - h.laps) * 0.08);
          const off = Math.abs(Math.sin(a - h.a)) * d;
          if (off < h.R * 0.22 + m.R * 0.6 && d < 520 * S) this.hurt('beam');
        }
        if (h.t <= 0) Object.assign(h, { state: 'roam', t: 1.8 * calm });
      } else if (h.state === 'inhale') {
        go(0, 0, 0);
        if (h.t <= 0) Object.assign(h, { state: 'roam', t: 1.6 * calm });
      } else {
        // The greedy one follows its nose, the grumpy one follows you.
        let to = m, v = first ? 40 : 58;
        if (h.who === 'gulp' && h.laps > 1) {
          let best = 1e9;
          for (const o of this.things) {
            const e = Math.hypot(o.x - h.x, o.y - h.y);
            if (o.r > 4 && o.r < h.R && !o.home && e < best) (best = e), (to = o);
          }
          v = 70;
        } else if (!this.boss && this.me.R < this.scale.rival?.from) v = 0;
        const e = Math.hypot(to.x - h.x, to.y - h.y) || 1, back = to === m && d < h.R * 2.4 ? -0.5 : 1;
        go(((to.x - h.x) / e) * back, ((to.y - h.y) / e) * back, v);
        if (h.t <= 0 && d < 420 * S) {
          const pick = first ? ['beams', 'burp', 'inhale', 'charge', 'beams'][Math.floor(this.random() * 5)] : this.random() < 0.6 ? 'charge' : 'burp';
          if (pick === 'burp') {
            const n = (first ? 12 : 7) - (this.easy ? 3 : 0), gap = this.random() * TAU;
            for (let i = 0; i < n; i++) this.fire('ball', h.x, h.y, gap + (i * TAU) / (n + 1), 105);
            h.t = 2.6 * calm;
          } else if (pick === 'charge') Object.assign(h, { state: 'charge', t: 0.85, dash: false, a });
          else if (pick === 'inhale') Object.assign(h, { state: 'inhale', t: 2.2 });
          else Object.assign(h, { state: 'beams', t: 4.2, warm: 1, a: a + 1.2 * (this.random() < 0.5 ? 1 : -1), spin: this.random() < 0.5 ? -0.9 : 0.9 });
          this.emit('mood', h);
        }
      }
    }

    // ---------- hazards of a scale ----------
    // Pulsars all keep the same time: a thin line shows where the next flash will be.
    rhythm(dt) {
      if (!this.scale.beat && this.boss?.kind !== 'keeper') return;
      const b = this.beat, m = this.me;
      b.on = Math.max(0, b.on - dt);
      if ((b.t += dt) >= b.of) {
        b.t -= b.of;
        b.n++;
        b.on = 0.26;
        this.emit('beat', b.n);
      }
      b.of = this.boss?.kind === 'keeper' ? [0.72, 0.86, 1][Math.ceil((this.boss.hp / this.boss.max) * 3) - 1] || 1 : this.scale.beat || 1.2;
      if (this.easy) b.of *= 1.2;
      if (!b.on) return;
      for (const o of [...this.things.filter((q) => q.kind === 'pulsar'), ...(this.boss?.kind === 'keeper' ? [this.boss] : [])]) {
        const d = Math.hypot(m.x - o.x, m.y - o.y), long = this.flash(o);
        if (d > long + m.R) continue;
        const a = Math.atan2(m.y - o.y, m.x - o.x), arms = o.arms || 2;
        for (let i = 0; i < arms; i++)
          if (Math.abs(turn(a - this.arm(o, b.n, i))) < Math.min(0.6, (m.R * 0.7 + 6) / d) && !this.shade(o, m, d)) {
            this.hurt('flash');
            break;
          }
      }
    }
    arm(o, n, i) {
      return (o.seed || 0) + n * (o.arms ? 0.42 : 0.55) + (i * TAU) / (o.arms || 2);
    }
    flash(o) {
      return o.arms ? 560 * this.pace : 330;
    }
    // Something solid stands between a light and the hole.
    shade(o, m, d) {
      const nx = (m.x - o.x) / d, ny = (m.y - o.y) / d;
      return this.things.some((q) => {
        if (q === o || q.r < 12 || q.kind === 'sun') return false;
        const along = (q.x - o.x) * nx + (q.y - o.y) * ny;
        return along > 0 && along < d - q.r * 0.5 && Math.abs((q.y - o.y) * nx - (q.x - o.x) * ny) < q.r;
      });
    }
    // The dying star: every so often it throws off a shell of fire.
    ticking(dt) {
      if (this.scale.clock) {
        const was = this.clock;
        this.clock -= dt;
        if (was > 4 && this.clock <= 4) this.emit('omen');
        if (this.clock <= 0) {
          this.clock = this.scale.clock * (this.easy ? 1.25 : 1);
          const sun = this.things.find((o) => o.kind === 'sun');
          if (sun) this.waves.push({ x: sun.x, y: sun.y, r: sun.r, v: 380, sun }), this.emit('shell', sun);
        }
      }
      const m = this.me;
      for (const w of this.waves) {
        w.r += w.v * dt;
        const d = Math.hypot(m.x - w.x, m.y - w.y) || 1;
        if (!w.met && d < w.r + m.R * 0.4) {
          w.met = true;
          // Shelter behind a rock, or cut through it with the jet
          if (this.jetting) this.emit('pierce');
          else if (!this.shade(w, m, d)) (m.vx += ((m.x - w.x) / d) * 300 * this.pace), (m.vy += ((m.y - w.y) / d) * 300 * this.pace), this.hurt('shell');
          else this.emit('sheltered');
        }
        for (const o of this.things) {
          if (o.kind === 'sun' || o.home || o.r > 20) continue;
          const e = Math.hypot(o.x - w.x, o.y - w.y) || 1;
          if (Math.abs(e - w.r) < 12) (o.vx += ((o.x - w.x) / e) * 14), (o.vy += ((o.y - w.y) / e) * 14);
        }
      }
      this.waves = this.waves.filter((w) => w.r < 1700);
    }
    // Never leave a hole hungry: more drifts in from beyond the screen.
    refill(dt) {
      if ((this.more = (this.more || 0) - dt) > 0) return;
      this.more = 0.5;
      const m = this.me, near = 420 * this.pace;
      let food = 0;
      for (const o of this.things) if (o.r < m.R * 0.9 && !o.home && Math.abs(o.x - m.x) < near && Math.abs(o.y - m.y) < near) food += o.r * o.r;
      if (food > m.R * m.R * 2.6 || this.things.length > 800) return;
      const like = this.scale.fields.filter((f) => f[3] < 9 && f[0] !== 'dust');
      for (let i = 0; i < 4; i++) {
        const f = like[Math.floor(this.random() * like.length)], a = this.random() * TAU, d = near * 0.62;
        const x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d;
        if (Math.hypot(x, y) > EDGE) continue;
        const o = this.add(f[0], f[1], x, y, m.R * (0.22 + this.random() * 0.24));
        o.vx = -Math.cos(a) * 20 * this.pace;
        o.vy = -Math.sin(a) * 20 * this.pace;
      }
    }

    // ---------- bosses ----------
    wake() {
      const m = this.me, S = this.pace, kind = this.scale.boss, hard = (this.easy ? 0.75 : 1) * (1 + 0.12 * this.level);
      const far = Math.hypot(m.x, m.y) || 1, x = m.x - (m.x / far) * 180 * S, y = m.y - (m.y / far) * 180 * S;
      this.boss = far < 60 ? { x: m.x, y: m.y - 180 * S } : { x, y };
      const b = this.boss;
      // A roaming rival keeps out of it.
      this.holes = this.holes.filter((h) => h.who !== 'grump');
      if (kind === 'broom' || kind === 'fort') {
        const n = kind === 'broom' ? 4 : 6;
        Object.assign(b, { kind: 'fort', name: kind, r: kind === 'broom' ? 40 : 50, hp: 70 * hard, max: 70 * hard, a: 0, vx: 0, vy: 0, t: 2.5, turn: 0, spin: kind === 'broom' ? 0.35 : 0.55 });
        b.parts = Array.from({ length: n }, (_, i) => ({ i, n, r: kind === 'broom' ? 17 : 16, hp: (kind === 'broom' ? 44 : 38) * hard, max: (kind === 'broom' ? 44 : 38) * hard, x: b.x, y: b.y }));
      } else if (kind === 'keeper') Object.assign(b, { kind, name: kind, r: 34, hp: 260 * hard, max: 260 * hard, arms: 3, seed: 0, vx: 0, vy: 0, t: 6 });
      else if (kind === 'white') Object.assign(b, { kind, name: kind, r: 38, hp: 280 * hard, max: 280 * hard, vx: 0, vy: 0, t: 3, gush: 0 });
      else {
        const h = kind === 'first' ? this.holes.find((q) => q.who === 'first') || this.rival('first', b.x, b.y, 58) : this.rival('gulp', b.x, b.y, 50);
        h.asleep = false;
        if (kind === 'first') h.R = 58;
        if (!this.holes.includes(h)) this.holes.push(h);
        this.boss = { kind: 'duel', name: kind, hole: h, x: h.x, y: h.y };
      }
      this.safe = Math.max(this.safe, 1.5);
      this.emit('boss', kind);
    }
    get bossLife() {
      const b = this.boss;
      if (!b) return 0;
      if (b.kind === 'duel') return this.status === 'play' ? Math.max(0.04, b.hole.laps / b.hole.of) : 0;
      if (!b.parts) return Math.max(0, b.hp / b.max);
      return Math.max(0, (b.parts.reduce((n, q) => n + Math.max(0, q.hp), 0) + b.hp) / (b.max + b.parts.reduce((n, q) => q.n * q.max, 0) || b.max));
    }
    duel(b) {
      b.x = b.hole.x;
      b.y = b.hole.y;
    }
    // Machines: guns on a turning ring, a core inside
    fort(b, dt) {
      const m = this.me, S = this.pace, dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy) || 1, bare = !b.parts.length;
      const v = clamp((d - 118 * S) / (40 * S), -0.7, 1) * 40 * S;
      b.vx += ((dx / d) * v - b.vx) * Math.min(1, dt * 1.5);
      b.vy += ((dy / d) * v - b.vy) * Math.min(1, dt * 1.5);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.spin * dt * (b.sweep > 0 ? 0 : 1);
      for (const q of b.parts) {
        const a = b.a + (q.i * TAU) / q.n;
        q.a = a;
        q.x = b.x + Math.cos(a) * (b.r + q.r * 0.9);
        q.y = b.y + Math.sin(a) * (b.r + q.r * 0.9);
        if (Math.hypot(m.x - q.x, m.y - q.y) < q.r + m.R * 0.7) this.bump(q, Math.hypot(m.x - q.x, m.y - q.y)), this.hurt('ship');
      }
      if (d < b.r + m.R * 0.75) this.bump(b, d), this.hurt('ship');
      if (b.sweep > 0) {
        b.sweep -= dt;
        // A broad ray that was announced by a line
        if (b.sweep < 1.1) {
          if (!b.lit) (b.lit = true), this.emit('ray', b);
          b.ray += b.way * 0.42 * dt;
          const off = Math.abs(Math.sin(Math.atan2(dy, dx) - b.ray)) * d;
          if (Math.cos(Math.atan2(dy, dx) - b.ray) > 0 && off < 11 * S + m.R * 0.6 && d < 560 * S) this.hurt('beam');
        }
        return;
      }
      if ((b.t -= dt) > 0) return;
      const calm = this.easy ? 1.4 : 1, a = Math.atan2(dy, dx), pick = b.turn++ % (b.name === 'fort' ? 4 : 3);
      b.t = (bare ? 1.5 : 2.4) * calm;
      if (pick === 0) for (const q of bare ? [b, b, b] : b.parts) this.fire('ball', q.x, q.y, Math.atan2(m.y - q.y, m.x - q.x) + (this.random() - 0.5) * 0.7, 100);
      else if (pick === 1) for (let i = -1; i <= 1; i++) this.fire('net', b.x, b.y, a + i * 0.4);
      else if (pick === 2) Object.assign(b, { sweep: 2.2, lit: false, ray: a - 0.42 * (b.way = this.random() < 0.5 ? 1 : -1) }), this.emit('lock', b);
      else if (this.foes.length < 4) for (let i = 0; i < 2; i++) this.ship(i ? 'gun' : 'mine', b.x + (this.random() - 0.5) * 40, b.y + (this.random() - 0.5) * 40), this.emit('hunt');
    }
    keeper(b, dt) {
      const m = this.me, S = this.pace, d = Math.hypot(m.x - b.x, m.y - b.y) || 1;
      b.x += ((m.x - b.x) / d) * 14 * S * dt * (d > 110 * S ? 1 : 0);
      b.y += ((m.y - b.y) / d) * 14 * S * dt * (d > 110 * S ? 1 : 0);
      if (d < b.r + m.R * 0.8) this.bump(b, d), this.hurt('star');
      if ((b.t -= dt) > 0) return;
      b.t = this.easy ? 6.5 : 4.6;
      const n = 9, gap = this.random() * TAU;
      for (let i = 0; i < n; i++) this.fire('ball', b.x, b.y, gap + (i * TAU) / (n + 1), 85);
    }
    // The white hole gives back what others have swallowed, all at once.
    white(b, dt) {
      const m = this.me, S = this.pace, dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy) || 1;
      b.gush = Math.max(0, b.gush - dt);
      const near = 250 * S;
      if (d < near) {
        const f = (b.gush ? 620 : 210) * S * (1 - d / near) * dt * (this.jetting ? 0.6 : 1);
        m.vx += (dx / d) * f;
        m.vy += (dy / d) * f;
      }
      for (const o of this.things) {
        const e = Math.hypot(o.x - b.x, o.y - b.y) || 1;
        if (e < near * 0.7 && !o.home) (o.vx += ((o.x - b.x) / e) * 200 * dt), (o.vy += ((o.y - b.y) / e) * 200 * dt);
      }
      if (d < b.r + m.R * 0.8) this.bump(b, d), this.hurt('white');
      if ((b.t -= dt) > 0) return;
      b.turn = (b.turn || 0) + 1;
      if (b.turn % 3 === 0) {
        b.t = 3.4;
        b.gush = 1.8;
        const n = this.easy ? 10 : 15, gap = Math.atan2(dy, dx) + (this.random() - 0.5) * 1.6;
        for (let i = 2; i < n - 1; i++) this.fire('ball', b.x, b.y, gap + (i * TAU) / n, 120);
        this.emit('gush', b);
      } else {
        b.t = this.easy ? 2.2 : 1.6;
        for (let i = 0; i < 5; i++) this.spit(['star', 'rock', 'cloud', 'planet'][i % 4], 0, b, m.R * (0.2 + this.random() * 0.22), 190);
        for (let i = -1; i <= 1; i++) this.fire('ball', b.x, b.y, Math.atan2(dy, dx) + i * 0.32, 130);
        this.emit('spew', b);
      }
    }
    beaten() {
      if (this.status !== 'play') return;
      const b = this.boss;
      this.status = 'feast';
      this.feast = 3;
      this.shots = [];
      this.waves = [];
      for (const f of this.foes) f.gone = true;
      this.foes = [];
      this.netted = 0;
      if (b.kind !== 'duel') for (let i = 0; i < 12; i++) this.spit(b.kind === 'fort' ? 'module' : 'cloud', b.kind === 'fort' ? 'iron' : ELEMENTS[i % 4], b, this.me.R * 0.3, 150);
      this.emit('beaten', b);
    }
    finish() {
      this.spared += this.homes;
      this.bonus = this.homes > 0 && this.homes === this.scale.homes.length;
      if (this.bonus) this.lamps++;
      this.status = 'clear';
      this.emit('clear');
    }

    // ---------- between scales ----------
    // Three gifts; the first ones grow from what was eaten most.
    offer() {
      const order = [...ELEMENTS].sort((a, b) => this.diet[b] - this.diet[a]), open = (id) => this.has(id) < traits[id].max;
      const pair = Object.keys(traits).filter((id) => traits[id].need.length === 2 && open(id));
      const list = [order[0], pair.find((id) => traits[id].need.includes(order[0]) && traits[id].need.includes(order[1])), order[1]].filter((id) => id && open(id));
      const rest = [...pair.filter((id) => traits[id].need.includes(order[0])), ...order, ...pair];
      for (const id of rest) if (list.length < 3 && open(id) && !list.includes(id)) list.push(id);
      return list.slice(0, 3);
    }
    take(id) {
      this.traits[id] = this.has(id) + 1;
      if (id === 'light') this.hp++;
    }
    next() {
      const hp = Math.min(this.max, this.hp + 2);
      this.load(this.index + 1);
      this.hp = hp;
    }
    snapshot() {
      return { index: this.index, traits: { ...this.traits }, lamps: this.lamps, spared: this.spared, eaten: this.eaten, time: Math.round(this.time), hp: this.hp };
    }
    restore(s, boss) {
      Object.assign(this, { traits: { ...s.traits }, lamps: s.lamps, spared: s.spared, eaten: s.eaten, time: s.time });
      this.load(s.index);
      this.hp = clamp(s.hp, 3, this.max);
      // Lost against the boss: it is still there, and so are you.
      if (boss) {
        this.me.R = this.me.goal = this.full;
        this.disk = 100;
        this.hp = Math.max(this.hp, this.max - 1);
        this.eaten = boss.eaten;
        for (const o of this.things) if (o.home && !boss.homes.includes(o.name)) (o.gone = true), this.homes--;
        this.things = this.things.filter((o) => !o.gone && (o.r > 16 || Math.hypot(o.x - this.me.x, o.y - this.me.y) > 90));
      }
    }
  }
  // Tonnes in words: 만, 억, 조 …
  const units = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
  function weight(m) {
    let i = 0;
    while (m >= 1e4 && i < units.length - 1) (m /= 1e4), i++;
    return (m < 100 && i ? m.toFixed(1) : Math.floor(m).toLocaleString('en')) + units[i];
  }
  const api = { Hole, scales, traits, ELEMENTS, EDGE, FULL, START, weight, turn };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Eater = api;
})();
