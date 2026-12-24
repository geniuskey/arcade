'use strict';
// Rules of the watch, without any DOM. The planet sits at 0, 0. A satellite rides a ring
// around it, catches what falls and throws it back.
(() => {
  const { nights, chapters, upgrades } = typeof module !== 'undefined' ? require('./nights.js') : window.Nights;
  const TAU = Math.PI * 2;
  const PLANET = 46,
    SHIELD = 74,
    ORBIT = 94, // of the satellite
    FAR = 168, // where raiders wait
    EDGE = 330, // where things appear
    OUT = 430, // and are forgotten
    ROPE = 25,
    LIFE = 2.2, // of a throw, in seconds
    PANELS = 12,
    CITIES = 6;
  const SIZE = [0, 7, 11, 16];
  // count and speed grow by these shares every night; boss: how much a boss can take
  const levels = {
    easy: { speed: 0.85, count: 0.9, more: 0.06, faster: 0.02, boss: 1.1 },
    normal: { speed: 1.05, count: 1.15, more: 0.15, faster: 0.055, boss: 2.1 },
    endless: { speed: 1.3, count: 1.35, more: 0.02, faster: 0.22, boss: 2 },
  };
  const ships = {
    scout: { r: 9, hp: 1, ore: 2 },
    hauler: { r: 14, hp: 4, ore: 5 },
    guard: { r: 11, hp: 3, ore: 4 },
    bomber: { r: 11, hp: 2, ore: 4 },
    mole: { r: 25, hp: 20, ore: 20, boss: true },
    fort: { r: 23, hp: 24, ore: 25, boss: true },
    twins: { r: 19, hp: 16, ore: 15, boss: true },
    queen: { r: 21, hp: 34, ore: 40, boss: true },
    part: { r: 10, hp: 4, ore: 1 },
  };
  const norm = (a) => ((a % TAU) + TAU) % TAU;
  const turn = (a) => norm(a + Math.PI) - Math.PI;
  const hypot = Math.hypot;
  // Two different elements meeting.
  const reactions = { 'ice magma': 'steam', 'magma metal': 'shards', 'ice metal': 'frost', 'crystal ice': 'prism', 'crystal magma': 'flare', 'crystal metal': 'well' };
  const react = (a, b) => reactions[[a, b].sort().join(' ')];

  class Watch {
    constructor(mode, emit = () => {}, random = Math.random) {
      this.mode = mode;
      this.level = levels[mode];
      this.endless = mode === 'endless';
      this.emit = emit;
      this.random = random;
      this.ups = {};
      this.ore = 0;
      this.extra = 0;
      this.score = 0;
      this.time = 0;
      this.seen = {}; // reactions met so far
      this.bestChain = 0;
      this.panels = Array(PANELS).fill(1);
      this.cities = Array(CITIES).fill(true);
      this.sat = { a: -Math.PI / 2, x: 0, y: -ORBIT, spin: 0 };
      this.load(0);
    }
    up(id) {
      return this.ups[id] || 0;
    }
    pick(a, b) {
      return a + (b - a) * this.random();
    }
    get reach() {
      return 62 + this.up('reach') * 22;
    }
    // How far the night has gone, 0 to 1; the boss is a part of its own.
    get progress() {
      const parts = this.night.waves.length + (this.night.boss ? 1 : 0);
      const now = this.boss ? 0 : this.wave < 0 ? -1 : Math.min(1, this.clock / this.night.waves[this.wave][0]) - 1;
      return this.status === 'clear' ? 1 : Math.max(0, (this.wave + 1 + now) / parts);
    }
    get living() {
      return this.cities.filter(Boolean).length;
    }
    cityAngle(i) {
      return ((i + 0.5) / CITIES) * TAU - Math.PI / 2;
    }

    // ---------- a night ----------
    load(index) {
      const n = this.endless ? this.madeUp(index) : nights[index];
      const chapter = this.endless ? Math.floor(index / 5) % 4 : Math.floor(index / 3);
      Object.assign(this, {
        index, night: n, chapter, sky: chapters[chapter].sky, status: 'play', t: 0,
        rocks: [], ships: [], shots: [], bolts: [], wells: [], held: [], queue: [], wave: -1, rest: 1.2, boss: null,
        holding: false, aim: null, target: null, keys: false, point: this.point || { x: 0, y: -160 },
        chain: 0, chainT: 0, energy: Math.max(40, this.energy || 0), pause: 0, mend: 0, shoot: 2,
        moon: null, gates: [], comet: null, cometT: 5, pebble: 0, lost: 0, slow: 0, stray: 1.6, side: 0,
      });
      if (this.sky === 'moon') this.moon = { a: 0.6, r: 17, R: 152, x: 0, y: 0 };
      if (this.sky === 'gate') this.gates = [{ a: 0.3, x: 0, y: 0 }, { a: 0.3 + Math.PI, x: 0, y: 0 }];
      this.heavens(0);
      this.follow(0);
    }
    madeUp(i) {
      const kinds = ['rock', 'magma', 'ice', 'metal', 'crystal'].slice(0, 2 + Math.floor(i / 2));
      const w = {},
        add = (k, n) => n >= 1 && (w[k] = (w[k] || 0) + Math.floor(n));
      const all = 9 + i * 1.5;
      for (let left = all; left > 0; left--) add(kinds[Math.floor(this.random() * kinds.length)] + (this.random() < 0.05 + i * 0.012 ? 3 : this.random() < 0.55 ? 2 : 1), 1);
      add('scout', 1 + i / 4);
      if (i > 2) add('leech', this.random() * (2 + i / 4));
      if (i > 3) add('hauler', this.random() * (1.3 + i / 8));
      if (i > 5) add('guard', this.random() * (1.5 + i / 8));
      if (i > 6) add('bomber', this.random() * (2 + i / 8));
      return { name: `${i + 1}번째 밤`, waves: [[Math.min(34, 16 + i), w]], boss: i % 5 === 4 ? ['mole', 'fort', 'twins', 'queen'][Math.floor(i / 5) % 4] : null };
    }
    nextWave() {
      const [secs, list] = this.night.waves[++this.wave];
      this.queue = [];
      for (const k in list) {
        const n = Math.max(1, Math.round(list[k] * this.level.count * (1 + this.index * this.level.more)));
        for (let i = 0; i < n; i++) this.queue.push({ kind: k, at: ((i + this.random()) / n) * secs * (/\d/.test(k) || k === 'leech' ? 1 : 0.7) });
      }
      this.queue.sort((a, b) => a.at - b.at);
      this.clock = 0;
      // Every wave leans on one side, so that there is somewhere to be.
      this.side = this.pick(0, TAU);
      this.emit('wave', this.wave);
    }
    spawn(kind) {
      const later = this.chapter / 3; // later nights come from more sides at once
      const a = this.side + this.pick(-1, 1) * (1.2 + later * 0.7) + (this.random() < 0.22 + later * 0.2 ? Math.PI : 0);
      this.side += this.pick(-0.25, 0.45);
      const m = /^(\D+)(\d)$/.exec(kind);
      if (m || kind === 'leech') {
        const size = m ? +m[2] : 1,
          speed = (kind === 'leech' ? 44 : [0, 41, 34, 27][size]) * this.level.speed * (1 + this.index * this.level.faster);
        this.rock(m ? m[1] : 'leech', size, Math.cos(a) * EDGE, Math.sin(a) * EDGE, -Math.cos(a) * speed, -Math.sin(a) * speed, { pace: speed });
      } else this.ship(kind, a);
    }
    rock(el, size, x, y, vx, vy, o = {}) {
      const b = { el, size, r: SIZE[size], hp: size, x, y, vx, vy, mine: false, pace: 34, cold: 0, gate: 0, turn: this.pick(0, TAU), hitT: 0, life: LIFE, ...o };
      this.rocks.push(b);
      return b;
    }
    ship(kind, a, o = {}) {
      const k = ships[kind],
        s = { kind, ...k, max: k.hp, a, R: EDGE, want: FAR, x: Math.cos(a) * EDGE, y: Math.sin(a) * EDGE, t: this.pick(0, 1.5), cold: 0, hurt: 0, plate: this.pick(0, TAU), ...o };
      if (k.boss) s.hp = s.max = Math.round(k.hp * this.level.boss * (this.endless ? 1 + this.index * 0.05 : 1));
      this.ships.push(s);
      return s;
    }
    summon(kind) {
      const a = -Math.PI / 2 + this.pick(-0.5, 0.5);
      const b = (this.boss = this.ship(kind, a, { want: 146, t: 0 }));
      const part = (i, n, dist, spin, extra) => this.ship('part', a, { host: b, slot: (i / n) * TAU, dist, spin, ...extra });
      if (kind === 'mole') for (let i = 0; i < 2; i++) part(i, 2, 36, 0.7, { r: 11, hp: 5, max: 5, look: 'claw' });
      if (kind === 'fort') for (let i = 0; i < 5; i++) part(i, 5, 37, -0.8, { r: 9, hp: 3, max: 3, look: 'ice' });
      if (kind === 'twins') {
        b.twin = this.ship('twins', a + Math.PI, { want: 146, t: 2.5, twin: b });
        for (const h of [b, b.twin]) this.ship('part', a, { host: h, slot: 0, dist: 31, spin: 1.5, r: 10, hp: 5, max: 5, look: 'plate' });
      }
      if (kind === 'queen') {
        b.past = [];
        for (let i = 0; i < 6; i++) this.ship('part', a, { host: b, tail: i + 1, r: 13 - i, hp: 4, max: 4, look: 'tail' });
      }
      this.emit('boss', kind);
    }

    // ---------- the player's hands ----------
    // Pointer: the satellite hurries to its side of the planet; throws fly at it.
    aimAt(x, y) {
      this.point = { x, y };
      this.keys = false;
    }
    // Keys: swing the satellite; throws look for a target by themselves.
    swing(dir) {
      this.sat.spin = dir;
      if (dir) this.keys = true;
    }
    grab(keys = this.keys) {
      this.keys = keys;
      this.holding = true;
    }
    release() {
      if (!this.holding) return;
      this.holding = false;
      if (!this.held.length || this.status !== 'play') return;
      const d = this.direction();
      this.held.forEach((b, i) => {
        const off = (i - (this.held.length - 1) / 2) * 0.13,
          a = d + off;
        const v = Math.min(620, (185 + b.keep * 0.8) * (1 + b.power * 0.45) * (1 + this.up('arm') * 0.25));
        b.held = false;
        b.mine = true;
        b.life = LIFE;
        b.fresh = 0.12;
        b.x = this.sat.x + Math.cos(a) * ROPE;
        b.y = this.sat.y + Math.sin(a) * ROPE;
        b.vx = Math.cos(a) * v;
        b.vy = Math.sin(a) * v;
      });
      const thrown = this.held;
      this.held = [];
      this.emit('throw', thrown[0]);
    }
    direction() {
      const s = this.sat;
      if (this.keys && this.target) {
        // Aim ahead of whatever moves.
        const g = this.target,
          d = hypot(g.x - s.x, g.y - s.y) / 300;
        return Math.atan2(g.y + (g.vy || 0) * d - s.y, g.x + (g.vx || 0) * d - s.x);
      }
      if (this.keys || hypot(this.point.x, this.point.y) < ORBIT + 14) return s.a;
      const a = Math.atan2(this.point.y - s.y, this.point.x - s.x);
      return s.a + Math.max(-1.45, Math.min(1.45, turn(a - s.a))); // never through the planet
    }
    // Keyboard only: the next target in turn.
    cycle(dir) {
      const list = this.targets();
      if (!list.length) return;
      this.target = list[(list.indexOf(this.target) + dir + list.length) % list.length];
      this.locked = true;
    }
    targets() {
      const s = this.sat;
      return [...this.ships.filter((e) => e.kind !== 'part'), ...this.rocks.filter((b) => !b.mine && !b.held && !b.idle)]
        .map((o) => {
          const x = o.x - s.x, y = o.y - s.y, off = Math.abs(turn(Math.atan2(y, x) - s.a));
          return { o, off, v: off * 90 + hypot(x, y) * 0.5 - (o.kind ? 60 : 0) };
        })
        .filter((c) => c.off < 1.4 && hypot(c.o.x, c.o.y) < 240)
        .sort((a, b) => a.v - b.v)
        .map((c) => c.o);
    }
    pulse() {
      if (this.energy < 100 || this.status !== 'play') return false;
      this.energy = 0;
      const far = 210 + this.up('pulse') * 40;
      for (const b of this.rocks) {
        const d = hypot(b.x, b.y);
        if (b.held || b.mine || d > far) continue;
        const v = 190 * (1.25 - d / far);
        if (b.latched !== undefined) delete b.latched;
        b.vx = (b.x / d) * v;
        b.vy = (b.y / d) * v;
      }
      for (const s of this.ships) if (!s.boss) s.cold = Math.max(s.cold, 2);
      this.shots = [];
      this.emit('pulse');
      return true;
    }

    // ---------- morning ----------
    offer() {
      const left = Object.keys(upgrades).filter((k) => this.up(k) < upgrades[k].max);
      const list = [];
      while (list.length < 3 && left.length) list.push(left.splice(Math.floor(this.random() * left.length), 1)[0]);
      return list;
    }
    take(id) {
      this.ups[id] = this.up(id) + 1;
      if (id === 'panel') this.panels = this.panels.map((p) => (p ? p + 1 : p));
    }
    get prices() {
      return { city: 45 + this.index * 4, shield: 25, more: 80 + this.extra * 80 };
    }
    rebuild(what) {
      const price = this.prices[what];
      if (this.ore < price) return false;
      if (what === 'more') this.extra++; // one more thing to choose
      else if (what === 'city') {
        const i = this.cities.indexOf(false);
        if (i < 0) return false;
        this.cities[i] = true;
      } else {
        const full = 1 + this.up('panel');
        if (this.panels.every((p) => p >= full)) return false;
        this.panels = this.panels.map(() => full);
      }
      this.ore -= price;
      return true;
    }
    snapshot() {
      return { index: this.index, ups: { ...this.ups }, ore: this.ore, extra: this.extra, score: this.score, time: this.time, cities: [...this.cities], panels: [...this.panels], seen: { ...this.seen }, bestChain: this.bestChain };
    }
    restore(s) {
      Object.assign(this, { ups: { ...s.ups }, ore: s.ore || 0, extra: s.extra || 0, score: s.score || 0, time: s.time || 0, seen: { ...s.seen }, bestChain: s.bestChain || 0, cities: [...s.cities], energy: 0 });
      this.panels = [...s.panels];
      this.load(s.index);
    }
    // Another go at a lost night: a whole shield and at least half the cities.
    again(s) {
      let left = 3 - s.cities.filter(Boolean).length;
      this.restore({ ...s, cities: s.cities.map((c) => c || left-- > 0), panels: Array(PANELS).fill(1 + (s.ups.panel || 0)) });
    }

    // ---------- time ----------
    update(dt) {
      if (this.status !== 'play') return;
      this.t += dt;
      this.time += dt;
      this.slow = Math.max(0, this.slow - dt);
      if (this.chainT > 0 && (this.chainT -= dt) <= 0) this.chain = 0;
      this.energy = Math.min(100, this.energy + this.living * 0.72 * (1 + this.up('pulse') * 0.4) * dt);
      this.heavens(dt);
      this.follow(dt);
      this.hold(dt);
      this.fall(dt);
      this.crash();
      this.raid(dt);
      this.sparks(dt);
      this.guardians(dt);
      this.rocks = this.rocks.filter((b) => b.hp > 0 && (b.held || b.x * b.x + b.y * b.y < OUT * OUT));
      this.held = this.held.filter((b) => b.hp > 0);
      this.schedule(dt);
      if (!this.living && this.status === 'play') {
        this.status = 'over';
        this.emit('over');
      }
    }
    schedule(dt) {
      if (this.queue.length) {
        this.clock += dt;
        while (this.queue.length && this.queue[0].at <= this.clock) this.spawn(this.queue.shift().kind);
        return;
      }
      if (this.ships.length) {
        // Raiders are never left without something to throw at them.
        if (!this.rocks.some((b) => !b.mine) && (this.stray -= dt) <= 0) (this.stray = 1.6), this.spawn(this.chapter && this.random() < 0.4 ? 'magma1' : 'rock1');
        return;
      }
      if (this.rocks.some((b) => !b.mine && !b.held && !b.idle)) return;
      if ((this.rest -= dt) > 0) return;
      this.rest = 2.2;
      if (this.wave + 1 < this.night.waves.length) this.nextWave();
      else if (this.night.boss && !this.boss) this.summon(this.night.boss);
      else {
        this.status = 'clear';
        // Half of what broke is patched by morning.
        const full = 1 + this.up('panel');
        this.panels = this.panels.map((p, i) => (p < full && i % 2 ? full : p));
        this.ore += 6 + this.living * 2;
        this.emit('clear');
      }
    }
    follow(dt) {
      const s = this.sat,
        top = 4.4 * (1 + this.up('engine') * 0.35);
      const old = s.a;
      if (this.keys) s.a += s.spin * Math.min(top, 3.1 + this.up('engine') * 0.8) * dt;
      else {
        const off = turn(Math.atan2(this.point.y, this.point.x) - s.a);
        s.a += Math.sign(off) * Math.min(Math.abs(off) * Math.min(1, dt * 14), top * dt);
      }
      s.v = dt ? (turn(s.a - old) / dt) * ORBIT : 0;
      s.x = Math.cos(s.a) * ORBIT;
      s.y = Math.sin(s.a) * ORBIT;
      if (this.keys) {
        const list = this.targets();
        if (!list.includes(this.target)) (this.target = list[0] || null), (this.locked = false);
        else if (!this.locked) this.target = list[0];
      }
    }
    hold(dt) {
      const s = this.sat;
      this.pause = Math.max(0, this.pause - dt);
      if (this.holding && !this.pause && this.held.length < 1 + this.up('twin')) {
        let best = null,
          least = Infinity;
        for (const b of this.rocks) {
          if (b.held || b.fresh > 0) continue;
          const near = hypot(b.x - s.x, b.y - s.y) - b.r;
          if (near > this.reach) continue;
          // Prefer what the pointer is on, then what is about to land.
          const v = (this.keys ? near : hypot(b.x - this.point.x, b.y - this.point.y)) + hypot(b.x, b.y) * 0.4 + (b.mine ? 60 : 0) + (b.idle ? 90 : 0);
          if (v < least) (least = v), (best = b);
        }
        if (best) {
          best.held = true;
          best.mine = false;
          best.idle = false;
          best.keep = Math.max(60, Math.min(260, hypot(best.vx, best.vy)));
          best.power = 0;
          best.cold = 0;
          delete best.latched;
          best.ang = Math.atan2(best.y - s.y, best.x - s.x);
          best.rope = hypot(best.x - s.x, best.y - s.y);
          if (best.el === 'rock' && this.up('ember')) best.el = 'magma';
          this.held.push(best);
          this.pause = 0.12;
          this.emit('grab', best);
        }
      }
      const dir = s.v < -20 ? -1 : 1;
      this.held.forEach((b, i) => {
        b.power = Math.min(1, b.power + dt * (0.9 + Math.abs(s.v) / 260));
        b.rope += (ROPE + b.r * 0.5 - b.rope) * Math.min(1, dt * 12);
        b.ang += dir * (5 + b.power * 6) * dt;
        const x = s.x + Math.cos(b.ang + i * 0.4) * b.rope,
          y = s.y + Math.sin(b.ang + i * 0.4) * b.rope;
        b.vx = dt ? (x - b.x) / dt : 0;
        b.vy = dt ? (y - b.y) / dt : 0;
        b.x = x;
        b.y = y;
      });
    }
    // The planet pulls at everything that nobody has thrown.
    fall(dt) {
      for (const b of this.rocks) {
        b.fresh = Math.max(0, (b.fresh || 0) - dt);
        b.gate = Math.max(0, b.gate - dt);
        b.hitT = Math.max(0, b.hitT - dt);
        if (b.held) continue;
        if (b.latched !== undefined) {
          this.gnaw(b, dt);
          continue;
        }
        if (b.cold > 0) {
          b.cold -= dt;
          b.vx *= 1 - Math.min(1, dt * 6);
          b.vy *= 1 - Math.min(1, dt * 6);
        } else if (b.idle) {
          const d = hypot(b.x, b.y),
            a = Math.atan2(b.y, b.x) + 0.18 * dt,
            R = d + (135 - d) * Math.min(1, dt);
          b.x = Math.cos(a) * R;
          b.y = Math.sin(a) * R;
          continue;
        } else if (b.mine) {
          // A throw glows for a while, then crumbles.
          if ((b.life -= dt) <= 0) {
            b.hp = 0;
            this.emit('fade', b);
            continue;
          }
          this.seek(b, dt);
        }
        else {
          const d = hypot(b.x, b.y) || 1,
            k = Math.min(1, dt * 0.55);
          b.vx += ((-b.x / d) * b.pace - b.vx) * k;
          b.vy += ((-b.y / d) * b.pace - b.vy) * k;
        }
        for (const w of this.wells) {
          const dx = w.x - b.x, dy = w.y - b.y, d = hypot(dx, dy) || 1;
          if (d < w.r) (b.vx += (dx / d) * 420 * dt), (b.vy += (dy / d) * 420 * dt);
        }
        const was = hypot(b.x, b.y);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const d = hypot(b.x, b.y);
        if (this.sky === 'ring' && !b.mine && b.el === 'rock' && was > 135 && d <= 135) {
          b.el = 'ice';
          this.emit('coat', b);
        }
        if (this.moon) this.cushion(b, this.moon);
        this.through(b);
        if (d < SHIELD + b.r) this.arrive(b, d);
      }
    }
    // Thrown rocks bend a little toward what is right in front of them.
    seek(b, dt) {
      const v = hypot(b.vx, b.vy);
      if (v < 60) return;
      const a = Math.atan2(b.vy, b.vx);
      let best = 0.3 + this.up('seek') * 0.15,
        to = null;
      const look = (o) => {
        const dx = o.x - b.x, dy = o.y - b.y, d = hypot(dx, dy);
        if (d > 190) return;
        const off = turn(Math.atan2(dy, dx) - a);
        if (Math.abs(off) < best) (best = Math.abs(off)), (to = off);
      };
      for (const s of this.ships) look(s);
      for (const o of this.rocks) if (!o.mine && !o.held && !o.idle) look(o);
      if (to === null) return;
      const na = a + Math.sign(to) * Math.min(Math.abs(to), (0.9 + this.up('seek') * 1.3) * dt);
      b.vx = Math.cos(na) * v;
      b.vy = Math.sin(na) * v;
    }
    cushion(b, m) {
      const dx = b.x - m.x, dy = b.y - m.y, d = hypot(dx, dy);
      if (d >= m.r + b.r || !d) return;
      const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
      b.x = m.x + nx * (m.r + b.r);
      b.y = m.y + ny * (m.r + b.r);
      if (vn < 0) {
        b.vx -= 2 * vn * nx;
        b.vy -= 2 * vn * ny;
        if (b.mine) this.emit('bank', b);
      }
    }
    through(b) {
      if (b.gate || !this.gates.length) return;
      for (let i = 0; i < 2; i++) {
        const p = this.gates[i],
          q = this.gates[1 - i];
        if (hypot(b.x - p.x, b.y - p.y) > 15) continue;
        const spin = q.a - p.a, c = Math.cos(spin), s = Math.sin(spin);
        [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c];
        b.x = q.x;
        b.y = q.y;
        b.gate = 0.8;
        this.emit('warp', { from: p, to: q });
        return;
      }
    }
    arrive(b, d) {
      const a = Math.atan2(b.y, b.x),
        i = Math.floor((norm(a) / TAU) * PANELS);
      if (b.mine) {
        // What you threw never hurts home.
        const nx = b.x / d, ny = b.y / d, vn = b.vx * nx + b.vy * ny;
        if (vn < 0) (b.vx -= 2 * vn * nx), (b.vy -= 2 * vn * ny);
        return;
      }
      if (this.panels[i] > 0) {
        if (b.el === 'leech') {
          b.latched = i;
          b.bite = 0;
          b.x = Math.cos(a) * (SHIELD + 6);
          b.y = Math.sin(a) * (SHIELD + 6);
          this.emit('latch', b);
          return;
        }
        b.hp = 0;
        this.crack(i, b.size > 2 ? 2 : 1, b);
      } else if (d < PLANET + b.r) {
        b.hp = 0;
        let best = -1,
          least = 0.42 + b.size * 0.05;
        this.cities.forEach((ok, c) => {
          const off = Math.abs(turn(this.cityAngle(c) - a));
          if (ok && off < least) (least = off), (best = c);
        });
        if (best >= 0) {
          this.cities[best] = false;
          this.lost++;
          this.emit('city', best);
        } else this.emit('crater', b);
      }
    }
    crack(i, n, at) {
      this.panels[i] = Math.max(0, this.panels[i] - n);
      this.emit(this.panels[i] ? 'dent' : 'panel', { i, x: at.x, y: at.y });
    }
    gnaw(b, dt) {
      if (!this.panels[b.latched]) return void delete b.latched;
      if ((b.bite += dt) > 2.6) {
        b.bite = 0;
        this.crack(b.latched, 1, b);
      }
    }

    // ---------- collisions ----------
    earn(n) {
      this.chain++;
      this.chainT = 1.7;
      this.bestChain = Math.max(this.bestChain, this.chain);
      this.score += n * 10 * Math.min(10, this.chain);
      if (this.chain % 4 === 0) {
        this.slow = 0.34;
        this.energy = Math.min(100, this.energy + 8);
        this.emit('chain', this.chain);
      }
    }
    pay(n, x, y) {
      this.ore += n * (1 + this.up('trade') * 0.5);
      this.emit('ore', { n, x, y });
    }
    crash() {
      const list = this.rocks;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.hp <= 0) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (b.hp <= 0 || !(a.mine || a.held || b.mine || b.held) || (a.held && b.held)) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy);
          if (d < a.r + b.r) this.knock(a, b, dx / (d || 1), dy / (d || 1), a.r + b.r - d);
          if (a.hp <= 0) break;
        }
        if (a.hp > 0 && (a.mine || a.held))
          for (const s of this.ships) {
            if (s.hp <= 0 || hypot(s.x - a.x, s.y - a.y) > s.r + a.r) continue;
            this.strike(a, s);
            if (a.hp <= 0) break;
          }
      }
      this.ships = this.ships.filter((s) => s.hp > 0);
    }
    // Billiards: momentum passes on and whatever is hit joins the player's side.
    knock(a, b, nx, ny, deep) {
      const own = a.mine || a.held ? a : b,
        other = own === a ? b : a;
      const both = (a.mine || a.held) && (b.mine || b.held);
      const kind = react(a.el, b.el);
      if (kind && !both) {
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        a.hp = b.hp = 0;
        this.earn(3);
        this.pay(2, x, y);
        return this.reaction(kind, x, y, Math.atan2(own.vy, own.vx), a.size + b.size);
      }
      const ma = a.held ? 60 : a.r * a.r, mb = b.held ? 60 : b.r * b.r,
        vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (!a.held) (a.x -= nx * deep * 0.5), (a.y -= ny * deep * 0.5);
      if (!b.held) (b.x += nx * deep * 0.5), (b.y += ny * deep * 0.5);
      if (vn >= 0) return;
      const p = (-1.85 * vn) / (1 / ma + 1 / mb);
      if (!a.held) (a.vx -= (p / ma) * nx), (a.vy -= (p / ma) * ny);
      if (!b.held) (b.vx += (p / mb) * nx), (b.vy += (p / mb) * ny);
      if (both || other.hitT) return;
      other.hitT = 0.15;
      if (own.held) {
        // On the rope a stone is a shield: it pushes things away and wears down.
        const x = other.x - this.sat.x, y = other.y - this.sat.y, d = hypot(x, y) || 1;
        (other.vx = (x / d) * 110), (other.vy = (y / d) * 110);
        other.hitT = 0.35;
        this.emit('clang', other);
        return this.wound(own, 1);
      }
      // A small stone only pushes a bigger one back; it is not won over.
      if (own.size >= other.size || other.idle) (other.mine = true), (other.life = LIFE);
      other.idle = false;
      other.cold = 0;
      delete other.latched;
      const v = hypot(other.vx, other.vy);
      if (v < 120) (other.vx *= 120 / (v || 1)), (other.vy *= 120 / (v || 1));
      this.emit('knock', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, el: other.el });
      this.earn(1);
      if (this.chain % 2) this.pay(1, other.x, other.y);
      this.wound(other, own.size);
      this.wound(own, 1);
    }
    wound(b, n) {
      if (b.hp <= 0) return;
      b.hp -= n;
      if (b.hp > 0) return;
      this.emit('break', b);
      const v = Math.max(150, hypot(b.vx, b.vy)),
        a = Math.atan2(b.vy, b.vx);
      const n2 = (b.size > 1 ? 2 : 0) + (b.shard ? 0 : this.up('split'));
      for (let i = 0; i < n2; i++) {
        const o = a + (i - (n2 - 1) / 2) * 0.7;
        this.rock(b.el, Math.max(1, b.size - 1), b.x + Math.cos(o) * 6, b.y + Math.sin(o) * 6, Math.cos(o) * v * 0.9, Math.sin(o) * v * 0.9, { mine: true, life: 1.1, hitT: 0.1, shard: true });
      }
    }
    strike(b, s) {
      if (b.held && b.hitT) return;
      const a = Math.atan2(b.y - s.y, b.x - s.x);
      const v = hypot(b.vx, b.vy);
      const bounce = () => {
        if (b.held) return;
        const nx = Math.cos(a), ny = Math.sin(a), vn = b.vx * nx + b.vy * ny;
        b.x = s.x + nx * (s.r + b.r + 1);
        b.y = s.y + ny * (s.r + b.r + 1);
        if (vn < 0) (b.vx -= 1.8 * vn * nx), (b.vy -= 1.8 * vn * ny);
      };
      if (s.kind === 'guard' && Math.abs(turn(a - s.plate)) < 1.5) {
        bounce();
        b.hitT = 0.2;
        this.emit('clang', b);
        return;
      }
      bounce();
      b.hitT = 0.2;
      let n = b.size + (v > 330 ? 1 : 0) + (b.el === 'metal' ? 1 : 0);
      if (s.kind === 'fort' || s.look === 'ice') n = b.el === 'ice' ? 1 : b.el === 'magma' ? n * 2 : n;
      const el = b.el,
        way = Math.atan2(b.vy, b.vx);
      this.harm(s, n);
      this.wound(b, 1);
      if (el === 'ice') s.cold = Math.max(s.cold, s.boss ? 0.8 : 2);
      else if (el === 'magma') this.blast(b.x, b.y, 26, 1);
      else if (el === 'crystal') this.volley(b.x, b.y, way, 2);
    }
    harm(s, n) {
      if (s.hp <= 0) return;
      s.hp -= n;
      s.hurt = 0.16;
      this.earn(2);
      this.emit('hit', s);
      if (s.hp > 0) return;
      this.pay(s.ore, s.x, s.y);
      this.emit('down', s);
      if (!s.boss) return;
      const other = s.twin;
      if (other && other.hp > 0) {
        if (this.boss === s) this.boss = other;
        other.rage = true;
      }
      for (const p of this.ships) if (p.host === s) p.hp = 0;
    }

    // ---------- elements ----------
    reaction(kind, x, y, a, size) {
      const k = 1 + this.up('blast') * 0.3;
      if (!this.seen[kind]) (this.seen[kind] = true), this.emit('learn', kind);
      this.emit('reaction', { kind, x, y, r: { steam: 62, flare: 88, frost: 120, well: 110 }[kind] * k || 40 });
      if (kind === 'steam') this.blast(x, y, 62 * k, 2 + (size > 3));
      else if (kind === 'flare') this.blast(x, y, 88 * k, 3);
      else if (kind === 'prism') this.volley(x, y, a, Math.round(5 * k));
      else if (kind === 'shards') {
        const n = Math.round(7 * k);
        for (let i = 0; i < n; i++) {
          const o = a + (i / n) * TAU;
          this.rock('metal', 1, x + Math.cos(o) * 8, y + Math.sin(o) * 8, Math.cos(o) * 270, Math.sin(o) * 270, { mine: true, life: 1.1, shard: true });
        }
      } else if (kind === 'frost') {
        for (const b of this.rocks) if (!b.mine && !b.held && hypot(b.x - x, b.y - y) < 120 * k) b.cold = 3.2;
        for (const s of this.ships) if (hypot(s.x - x, s.y - y) < 120 * k) s.cold = Math.max(s.cold, s.boss ? 1.2 : 3), this.harm(s, 1);
      } else if (kind === 'well') this.wells.push({ x, y, r: 110 * k, t: 1.2, k });
    }
    blast(x, y, r, n) {
      this.emit('blast', { x, y, r });
      for (const b of [...this.rocks]) {
        const d = hypot(b.x - x, b.y - y);
        if (b.held || b.hp <= 0 || b.mine || d > r + b.r) continue;
        b.mine = true;
        b.life = LIFE * 0.6;
        b.idle = false;
        delete b.latched;
        b.vx = ((b.x - x) / (d || 1)) * 220;
        b.vy = ((b.y - y) / (d || 1)) * 220;
        this.earn(1);
        this.pay(1, b.x, b.y);
        this.wound(b, n);
      }
      for (const s of this.ships) if (s.hp > 0 && hypot(s.x - x, s.y - y) < r + s.r) this.harm(s, n);
    }
    volley(x, y, a, n) {
      for (let i = 0; i < n; i++) this.bolts.push({ x, y, a: a + (i - (n - 1) / 2) * 0.6, t: 1.3 });
      this.emit('volley', { x, y });
    }
    // Homing sparks, and wells that draw everything in
    sparks(dt) {
      for (const b of this.bolts) {
        b.t -= dt;
        let best = null, least = 260;
        for (const o of this.ships) {
          const d = hypot(o.x - b.x, o.y - b.y);
          if (o.hp > 0 && d < least) (least = d), (best = o);
        }
        for (const o of this.rocks) {
          const d = hypot(o.x - b.x, o.y - b.y) + 30;
          if (!o.mine && !o.held && !o.idle && o.hp > 0 && d < least) (least = d), (best = o);
        }
        if (best) b.a += Math.max(-7 * dt, Math.min(7 * dt, turn(Math.atan2(best.y - b.y, best.x - b.x) - b.a)));
        b.x += Math.cos(b.a) * 300 * dt;
        b.y += Math.sin(b.a) * 300 * dt;
        if (best && hypot(best.x - b.x, best.y - b.y) < best.r + 5) {
          b.t = 0;
          if (best.kind) this.harm(best, 1);
          else {
            Object.assign(best, { mine: true, life: LIFE * 0.6, idle: false, vx: Math.cos(b.a) * 170, vy: Math.sin(b.a) * 170 });
            delete best.latched;
            this.earn(1);
            this.pay(1, best.x, best.y);
            this.wound(best, 1);
          }
        }
      }
      this.bolts = this.bolts.filter((b) => b.t > 0);
      for (const w of this.wells) if ((w.t -= dt) <= 0) this.blast(w.x, w.y, 46 * w.k, 3);
      this.wells = this.wells.filter((w) => w.t > 0);
      this.ships = this.ships.filter((s) => s.hp > 0);
    }

    // ---------- raiders ----------
    raid(dt) {
      for (const s of [...this.ships]) {
        s.hurt = Math.max(0, s.hurt - dt);
        if (s.cold > 0) {
          s.cold -= dt;
          continue;
        }
        s.t += dt;
        const ox = s.x, oy = s.y;
        if (s.kind === 'part') this.part(s, dt);
        else {
          if (s.kind === 'bomber') this.bomb(s, dt);
          else {
            s.R += (s.want - s.R) * Math.min(1, dt * 0.9);
            s.a += { scout: 0.36, hauler: 0.1, guard: -0.2, mole: 0.13, fort: -0.11, twins: 0.2, queen: 0.42 }[s.kind] * (s.rage ? 1.6 : 1) * dt;
            s.x = Math.cos(s.a) * s.R;
            s.y = Math.sin(s.a) * s.R;
          }
          this.act(s, dt);
        }
        s.vx = (s.x - ox) / dt;
        s.vy = (s.y - oy) / dt;
      }
      for (const b of this.shots) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const d = hypot(b.x, b.y);
        if (this.rocks.some((r) => (r.held || r.mine) && hypot(r.x - b.x, r.y - b.y) < r.r + 3)) b.gone = true;
        else if (d < SHIELD) {
          const i = Math.floor((norm(Math.atan2(b.y, b.x)) / TAU) * PANELS);
          if (this.panels[i]) (b.gone = true), this.crack(i, 1, b);
          else if (d < PLANET) {
            // Bullets through a hole only cost power.
            b.gone = true;
            this.energy = Math.max(0, this.energy - 12);
            this.emit('drain', b);
          }
        }
      }
      this.shots = this.shots.filter((b) => !b.gone);
    }
    every(s, secs) {
      if (s.R > s.want + 14 || s.t < secs) return false;
      s.t = 0;
      return true;
    }
    fire(s, el, size, spread = 0, pace = 46) {
      const a = Math.atan2(-s.y, -s.x) + spread;
      this.rock(el, size, s.x + Math.cos(a) * (s.r + 8), s.y + Math.sin(a) * (s.r + 8), Math.cos(a) * pace, Math.sin(a) * pace, { pace: pace * 0.85 * this.level.speed });
      this.emit('launch', s);
    }
    act(s, dt) {
      const k = s.kind;
      s.plate += 1.5 * dt;
      if (k === 'scout' && this.every(s, 3.4)) {
        const a = Math.atan2(-s.y, -s.x);
        this.shots.push({ x: s.x, y: s.y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80 });
        this.emit('shot', s);
      } else if (k === 'guard' && this.every(s, 4.2)) this.fire(s, 'leech', 1);
      else if (k === 'hauler' && this.every(s, 4.8)) this.fire(s, this.chapter ? ['magma', 'ice', 'metal', 'crystal'][Math.floor(this.random() * (this.chapter + 1))] : 'rock', 2);
      else if (k === 'mole') {
        if (this.every(s, 4)) for (const o of [-0.5, 0, 0.5]) this.fire(s, 'rock', o ? 1 : 2, o, 40);
      } else if (k === 'fort') {
        if (this.every(s, 3.6)) {
          s.n = (s.n || 0) + 1;
          if (s.n % 2) this.fire(s, 'magma', 2, 0.3), this.fire(s, 'ice', 1, -0.3);
          else this.fire(s, 'ice', 2, 0, 52);
          const arms = this.ships.filter((p) => p.host === s);
          if (s.n % 4 === 0 && arms.length < 5) {
            const slot = [0, 1, 2, 3, 4].map((i) => (i / 5) * TAU).find((q) => !arms.some((p) => p.slot === q));
            this.ship('part', s.a, { host: s, slot, dist: 37, spin: -0.8, r: 9, hp: 3, max: 3, look: 'ice', born: s.t });
          }
        }
      } else if (k === 'twins') {
        s.jump = (s.jump || 0) + dt;
        if (this.every(s, s.rage ? 2.6 : 4.2)) this.fire(s, s === this.boss ? 'metal' : 'magma', 2, this.pick(-0.3, 0.3), 50);
        if (s === this.boss && s.jump > 8 && s.R < s.want + 14) {
          s.jump = 0;
          const o = s.twin;
          if (o?.hp > 0) [s.a, o.a] = [o.a, s.a];
          else s.a += 2.4;
          this.emit('warp', { from: { x: s.x, y: s.y }, to: { x: Math.cos(s.a) * s.R, y: Math.sin(s.a) * s.R } });
        }
      } else if (k === 'queen') {
        s.age = (s.age || 0) + dt;
        // She sweeps in and out; the low pass is the chance to hit her.
        s.want = 150 + Math.sin(s.age * 0.55) * 22;
        s.past.unshift({ x: s.x, y: s.y });
        s.past.length = Math.min(s.past.length, 420);
        if (s.R < 190 && s.t > (s.hp < s.max / 2 ? 2.3 : 3.1)) {
          s.t = 0;
          s.n = (s.n || 0) + 1;
          this.fire(s, ['crystal', 'magma', 'metal', 'ice'][s.n % 4], s.n % 3 ? 2 : 3, 0, 48);
        }
      }
    }
    part(s, dt) {
      const h = s.host;
      if (s.tail) {
        // Links follow the head by distance travelled, not by time.
        let left = s.tail * 21 + 6,
          x = h.x, y = h.y;
        for (const p of h.past) {
          const d = hypot(p.x - x, p.y - y);
          if (d >= left) {
            x += ((p.x - x) / d) * left;
            y += ((p.y - y) / d) * left;
            left = 0;
            break;
          }
          left -= d;
          x = p.x;
          y = p.y;
        }
        s.x = x;
        s.y = y;
        return;
      }
      s.slot = norm(s.slot + s.spin * dt);
      s.x = h.x + Math.cos(s.slot) * s.dist;
      s.y = h.y + Math.sin(s.slot) * s.dist;
    }
    // Crosses the sky beside the planet and drops three embers.
    bomb(s, dt) {
      if (!s.way) {
        const a = s.a + Math.PI + (this.random() < 0.5 ? 1 : -1) * 0.42;
        s.way = { x: Math.cos(a) * 62, y: Math.sin(a) * 62 };
        s.n = 0;
      }
      s.x += s.way.x * dt;
      s.y += s.way.y * dt;
      const d = hypot(s.x, s.y);
      if (d < 175 && s.t > 1.1 && s.n < 3) (s.t = 0), s.n++, this.fire(s, 'magma', 1, 0, 44);
      if (d > EDGE + 40) s.hp = 0;
    }

    // ---------- moon, ring, gates and comets; tower and mending ----------
    heavens(dt) {
      if (this.moon) {
        this.moon.a = this.boss && this.boss.hp > 0 ? this.moon.a + turn(this.boss.a + Math.PI - this.moon.a) * dt * 0.5 : this.moon.a + 0.16 * dt;
        this.moon.x = Math.cos(this.moon.a) * this.moon.R;
        this.moon.y = Math.sin(this.moon.a) * this.moon.R;
      }
      for (const g of this.gates) {
        g.a += 0.13 * dt;
        g.x = Math.cos(g.a) * 146;
        g.y = Math.sin(g.a) * 146;
      }
      if (this.sky === 'ring' && (this.pebble -= dt) <= 0) {
        this.pebble = 2.2;
        if (this.rocks.filter((b) => b.idle).length < 7) {
          const a = this.pick(0, TAU);
          this.rock('ice', 1, Math.cos(a) * 135, Math.sin(a) * 135, 0, 0, { idle: true });
        }
      }
      if (this.sky !== 'comet') return;
      const c = this.comet;
      if (c) {
        if ((c.wait -= dt) <= 0) {
          this.rock(c.el, 3, c.x, c.y, c.vx, c.vy, { mine: true, life: 9, comet: true, hp: 4 });
          this.emit('comet', c);
          this.comet = null;
        }
      } else if ((this.cometT -= dt) <= 0) {
        this.cometT = 8;
        const a = this.pick(0, TAU),
          side = this.random() < 0.5 ? 1 : -1,
          off = this.pick(122, 150) * side;
        const px = Math.cos(a), py = Math.sin(a);
        this.comet = { x: px * -EDGE - py * off, y: py * -EDGE + px * off, vx: px * 185, vy: py * 185, wait: 1.7, el: ['ice', 'magma', 'crystal'][Math.floor(this.random() * 3)] };
        this.emit('omen', this.comet);
      }
    }
    guardians(dt) {
      if (this.up('regen') && this.panels.some((p) => !p) && (this.mend += dt) > 15 / this.up('regen')) {
        this.mend = 0;
        const i = this.panels.indexOf(0);
        this.panels[i] = 1;
        this.emit('mend', i);
      }
      if (!this.up('tower') || (this.shoot -= dt) > 0) return;
      const near = this.rocks.filter((b) => !b.mine && !b.held && !b.idle && hypot(b.x, b.y) < 190).sort((a, b) => hypot(a.x, a.y) - hypot(b.x, b.y))[0] || this.ships.find((s) => hypot(s.x, s.y) < 190);
      if (!near) return;
      this.shoot = 6 / this.up('tower');
      this.bolts.push({ x: 0, y: 0, a: Math.atan2(near.y, near.x), t: 1 });
      this.emit('tower', near);
    }
  }
  const api = { Watch, levels, PLANET, SHIELD, ORBIT, ROPE, PANELS, CITIES, EDGE, SIZE, norm, turn, react, reactions };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Meteor = api;
})();
