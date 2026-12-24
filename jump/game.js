'use strict';
// Rules of the voyage, without any DOM. Every planet pulls; the nearest surface is "down".
(() => {
  const TAU = Math.PI * 2;
  const G = 520, // pull, px/s²
    RUN = 98,
    JUMP = 252,
    JET = 200,
    CELLS = 2, // jets between two landings
    DUST = 25, // stardust for one heart
    EYES = 5, // of the star eater
    BODY = 11; // the hero's middle above the feet
  const levels = { easy: { hearts: 5, preview: 1.5 }, normal: { hearts: 3, preview: 0.42 }, endless: { hearts: 3, preview: 0.42 } };
  const rad = (d) => (d * Math.PI) / 180;
  const turn = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI; // to -π..π

  // ---------- the galaxies ----------
  // Planet: [name, from, degrees, gap, radius, options]. 0° is right, -90° is up.
  // things: planet -> list of [kind, degrees, height or option]
  const stages = [
    {
      name: '푸른 정원',
      sky: 'sky',
      planets: [
        ['a', 0, 0, 0, 52],
        ['b', 'a', -25, 58, 34],
        ['c', 'b', 25, 66, 62],
        ['d', 'c', -65, 62, 30],
        ['e', 'd', -150, 72, 46],
        ['f', 'd', -15, 74, 56],
        ['g', 'f', 55, 150, 24],
        ['h', 'f', -80, 70, 38],
        ['k', 'h', -160, 74, 30],
        ['i', 'h', -10, 78, 68],
      ],
      things: {
        b: [['star', -60, 26]],
        c: [['slug', 60], ['slug', 200], ['star', 80, 18]],
        e: [['slug', -60], ['star', 180, 18]],
        f: [['slug', 0], ['slug', 180], ['star', 95, 20]],
        g: [['gem', 45, 20]],
        k: [['heart', -120, 18]],
        i: [['slug', 60], ['slug', 180], ['slug', 300], ['star', 60, 22], ['goal', -45, 44]],
      },
    },
    {
      name: '불타는 분화구',
      sky: 'crater',
      planets: [
        ['a', 0, 0, 0, 48],
        ['b', 'a', -50, 64, 44, { lava: [[-20, 34]] }],
        ['c', 'b', 0, 62, 24, { crumble: 1 }],
        ['d', 'c', -12, 62, 24, { crumble: 1 }],
        ['e', 'd', 15, 66, 60, { lava: [[90, 60], [-60, 26, 1]] }],
        ['f', 'e', -75, 70, 28, { crumble: 1 }],
        ['g', 'f', -110, 66, 52, { lava: [[0, 40, 1], [180, 40, 1]] }],
        ['h', 'g', 175, 120, 26, { crumble: 1 }],
        ['m', 'h', 160, 70, 30, { lava: [[180, 80]] }],
        ['i', 'g', -45, 72, 24, { crumble: 1 }],
        ['j', 'i', 10, 70, 26, { crumble: 1 }],
        ['k', 'j', 10, 66, 70, { lava: [[-90, 30, 1], [30, 30, 1], [150, 30, 1]] }],
      ],
      things: {
        b: [['star', -20, 44]],
        d: [['star', -90, 40]],
        e: [['slug', 10], ['star', 40, 18]],
        g: [['slug', 90], ['star', -90, 30], ['heart', 90, 18]],
        m: [['gem', 180, 34]],
        k: [['slug', -30], ['slug', 210], ['star', 90, 20], ['goal', -30, 44]],
      },
    },
    {
      name: '태엽 궤도',
      sky: 'factory',
      planets: [
        ['a', 0, 0, 0, 46],
        ['b', 'a', -10, 82, 30, { slide: [0, 46, 1.1] }],
        ['c', 'b', 0, 84, 54, { spin: 0.7 }],
        ['d', 'c', -60, 116, 24, { orbit: [40, 1] }],
        ['e', 'd', -75, 112, 58, { spin: -0.8 }],
        ['f', 'e', 175, 116, 26, { slide: [44, 0, 1] }],
        ['g', 'f', 180, 112, 44, { spin: 0.9 }],
        ['h', 'e', 0, 110, 26, { orbit: [36, -1.2] }],
        ['i', 'h', 25, 108, 26, { orbit: [36, 1.2] }],
        ['j', 'i', -20, 108, 66, { spin: 0.5 }],
        ['n', 'j', 80, 150, 24, { slide: [40, 0, 1.3] }],
      ],
      things: {
        b: [['star', 90, 20]],
        c: [['urchin', 90], ['star', 120, 34]],
        e: [['urchin', 0], ['slug', 180], ['star', -90, 34]],
        g: [['urchin', 180], ['star', 180, 34], ['heart', 0, 18]],
        j: [['urchin', 90], ['slug', -30], ['slug', 200], ['star', 40, 34], ['goal', -60, 44]],
        n: [['gem', 90, 20]],
      },
    },
    {
      name: '얼어붙은 천문대',
      sky: 'observatory',
      planets: [
        ['a', 0, 0, 0, 50, { ice: 1 }],
        ['b', 'a', -40, 66, 42, { ice: 1 }],
        ['c', 'b', 0, 330, 54, { ice: 1 }],
        ['d', 'c', 70, 72, 34, { ice: 1 }],
        ['e', 'c', -80, 76, 40, { ice: 1, lava: [[90, 50]] }],
        ['f', 'e', -100, 320, 50, { ice: 1 }],
        ['g', 'f', 180, 84, 30, { ice: 1 }],
        ['q', 'g', -165, 300, 28, { ice: 1 }],
        ['h', 'f', 0, 86, 28, { ice: 1, slide: [0, 30, 1] }],
        ['i', 'h', 15, 330, 70, { ice: 1 }],
      ],
      // [planet, degrees, height, target planet]
      rings: [['b', 0, 46, 'c'], ['e', -100, 46, 'f'], ['g', -165, 74, 'q'], ['q', 90, 44, 'g'], ['h', 15, 50, 'i']],
      things: {
        a: [['slug', 100]],
        b: [['star', -110, 24]],
        c: [['slug', 0], ['urchin', 180], ['heart', 180, 34]],
        d: [['star', 90, 20]],
        e: [['star', 90, 44]],
        f: [['urchin', 90], ['slug', -90], ['star', 90, 36]],
        q: [['gem', 180, 20]],
        i: [['urchin', 90], ['urchin', 270], ['slug', 0], ['star', 90, 36], ['goal', -30, 46]],
      },
    },
    {
      name: '은하의 심장',
      sky: 'galaxy',
      planets: [
        ['a', 0, 0, 0, 48],
        ['b', 'a', -30, 72, 40],
        ['c', 'b', 20, 90, 34, { crumble: 1 }],
        ['d', 'c', -10, 80, 56, { spin: 0.6, lava: [[90, 40]] }],
        ['e', 'd', -80, 104, 28, { orbit: [30, 1.1] }],
        ['f', 'e', -100, 104, 50, { lava: [[0, 36, 1]] }],
        ['g', 'f', 170, 84, 28, { crumble: 1 }],
        ['h', 'g', 180, 80, 46, { ice: 1 }],
        ['i', 'f', -50, 82, 30],
        ['j', 'i', 0, 320, 44],
        ['k', 'j', 20, 86, 70, { spin: -0.5, lava: [[90, 30, 1]] }],
        ['p', 'h', -100, 150, 24],
      ],
      rings: [['i', 0, 46, 'j']],
      // [planet, degrees, distance from its surface, reach]
      holes: [['b', 80, 110, 100], ['d', 20, 130, 110], ['h', 100, 105, 95], ['i', 20, 150, 100], ['p', 0, 105, 90]],
      things: {
        b: [['slug', 60], ['star', 80, 26]],
        d: [['urchin', 180], ['star', 30, 36]],
        f: [['slug', 90], ['slug', -90], ['heart', -110, 18]],
        h: [['urchin', 0], ['star', 100, 30]],
        p: [['gem', -90, 20]],
        j: [['slug', 90], ['star', -90, 40]],
        k: [['urchin', 0], ['slug', 180], ['star', 90, 40], ['goal', -30, 46]],
      },
    },
    {
      name: '별을 먹는 자',
      sky: 'galaxy',
      boss: true,
      planets: [
        ['a', 0, 0, 0, 34],
        ['z', 'a', 0, 74, 88, { spin: 0.12, boss: 1 }],
        ['b', 'z', -60, 74, 24],
        ['c', 'z', 60, 74, 24],
      ],
      things: { b: [['heart', -60, 18]], c: [['heart', 60, 18]] },
    },
  ];

  class Voyage {
    constructor(level, emit = () => {}, random = Math.random) {
      this.mode = level;
      this.level = levels[level];
      this.endless = level === 'endless';
      this.emit = emit;
      this.random = random;
      this.hearts = this.level.hearts;
      this.gems = 0; // one bit per galaxy
      this.time = 0;
      this.falls = 0;
    }
    load(index) {
      const s = this.endless ? { name: '초신성', sky: 'earth' } : stages[index];
      Object.assign(this, {
        index, stage: s, t: 0, status: 'play', killer: '', hearts: this.level.hearts,
        planets: [], items: [], foes: [], rings: [], holes: [],
        stars: 0, need: 0, dust: 0, goal: null, boss: null, safe: 0, jumps: 0, jets: 0, walked: 0, height: 0, landed: 0, nova: null,
      });
      if (this.endless) this.begin();
      else this.build(s);
      const home = this.planets[0];
      this.hero = { x: 0, y: 0, vx: 0, vy: 0, on: home, near: home, a: s.boss ? -2.2 : -Math.PI / 2, v: 0, spin: 0, face: 1, up: -Math.PI / 2, cells: CELLS, held: false, free: 0 };
      this.dir = { x: 0, y: 0 };
      this.spot = { p: home, a: this.hero.a };
      this.stick();
    }
    addPlanet(x, y, r, o = {}) {
      const p = { x, y, r, bx: x, by: y, turn: 0, gone: 0, wear: 0, ...o, lava: (o.lava || []).map(([a, w, pulse]) => ({ a: rad(a), w: rad(w) / 2, pulse })), id: this.planets.length };
      this.planets.push(p);
      this.place(p, this.t);
      return p;
    }
    beside(p, deg, gap, r = 0) {
      const d = p.r + gap + r;
      return [p.bx + Math.cos(rad(deg)) * d, p.by + Math.sin(rad(deg)) * d];
    }
    build(s) {
      const by = {};
      for (const [name, from, deg, gap, r, o] of s.planets) {
        const old = by[from],
          [x, y] = old ? this.beside(old, deg, gap, r) : [0, 0];
        by[name] = this.addPlanet(x, y, r, o);
        by[name].name = name;
        // A line of stardust shows the way across.
        if (old && gap < 300) for (let i = 1; i <= 4; i++) this.item('dust', ...this.beside(old, deg, (gap * i) / 5));
      }
      for (const [name, deg, h, to] of s.rings || []) {
        const p = by[name],
          q = by[to],
          [x, y] = this.beside(p, deg, h),
          d = Math.hypot(q.bx - x, q.by - y);
        this.rings.push({ x, y, a: Math.atan2(q.by - y, q.bx - x), time: Math.max(0.1, (d - q.r - 30) / 430) });
        for (let i = 1; i < 8; i++) this.item('dust', x + ((q.bx - x) * i * (d - q.r)) / d / 8, y + ((q.by - y) * i * (d - q.r)) / d / 8);
      }
      for (const [name, deg, gap, reach] of s.holes || []) {
        const [x, y] = this.beside(by[name], deg, gap);
        this.holes.push({ x, y, reach, core: 13 });
      }
      for (const name in s.things)
        for (const [kind, deg, h] of s.things[name]) {
          const p = by[name];
          if (kind === 'slug' || kind === 'urchin') this.foe(kind, p, rad(deg));
          else if (kind === 'goal') this.goal = { p, a: rad(deg), h, x: 0, y: 0, lit: false };
          else this.item(kind, 0, 0, p, rad(deg), h);
          if (kind === 'star') this.need++;
        }
      if (s.boss) this.boss = { p: by.z, hp: EYES, eyes: Array.from({ length: EYES }, (_, i) => ({ a: (i * TAU) / EYES, dead: false, open: 0 })), now: null, clock: 3, waves: [], spikes: [], aim: 4, hatch: 6, hit: 0 };
      this.carry();
    }
    item(kind, x, y, p, a, h) {
      this.items.push({ kind, x, y, p, a, h });
    }
    foe(kind, p, a, dir = this.foes.length % 2 ? 1 : -1) {
      this.foes.push({ kind, p, a, dir, speed: kind === 'slug' ? 24 : 34, x: 0, y: 0 });
    }

    // ---------- endless: a chain of worlds above an exploding star ----------
    begin() {
      const p = this.addPlanet(0, 0, 52, { look: 0 });
      this.last = p;
      this.count = 0;
      this.nova = 330;
      this.extend();
    }
    extend() {
      const rnd = this.random,
        pick = (a, b) => a + (b - a) * rnd();
      while (this.last.by > this.top() - 700) {
        const n = ++this.count,
          hard = Math.min(1, n / 45),
          from = this.last,
          moving = n > 8 && rnd() < 0.2 + hard * 0.15;
        let x, y, r;
        for (let i = 0; ; i++) {
          r = Math.round(moving ? pick(24, 32) : pick(26, 60 - hard * 12));
          [x, y] = this.beside(from, -90 + pick(-1, 1) * 62, pick(58, 82 + hard * 18) + (moving ? 30 : 0), r);
          if (i > 20 || (Math.abs(x) < 260 && this.planets.slice(-5).every((q) => q === from || Math.hypot(q.bx - x, q.by - y) > q.r + r + 60))) break;
        }
        const o = { look: Math.floor(n / 12) % 5 };
        const calm = moving || n < 3;
        if (moving) o.slide = [30, 0, pick(0.8, 1.3), pick(0, 6)];
        else if (n > 5 && rnd() < 0.18 && !from.crumble) (o.crumble = 1), (r = Math.min(r, 34));
        else if (n > 10 && r > 38 && rnd() < 0.4) o.lava = [[pick(0, 360), pick(28, 44), rnd() < 0.5 ? 1 : 0]];
        else if (n > 14 && rnd() < 0.3) o.spin = pick(0.4, 0.8) * (rnd() < 0.5 ? -1 : 1);
        const p = this.addPlanet(x, y, r, o);
        const dx = x - from.bx, dy = y - from.by, d = Math.hypot(dx, dy);
        for (let i = 1; i <= 4; i++) this.item('dust', from.bx + (dx / d) * (from.r + ((d - from.r - r) * i) / 5), from.by + (dy / d) * (from.r + ((d - from.r - r) * i) / 5));
        if (!calm && !o.crumble && r > 32 && rnd() < 0.35 + hard * 0.4) this.foe(n > 16 && rnd() < 0.35 ? 'urchin' : 'slug', p, pick(0, TAU));
        if (n % 14 === 0) this.item('heart', 0, 0, p, pick(0, TAU), 18);
        this.last = p;
      }
      // What the blast has swallowed is gone for good.
      const under = (o) => (o.p ? o.p.by : o.y) < this.nova + 250;
      this.planets = this.planets.filter((p) => p.by - p.r < this.nova + 150 || p === this.hero?.on);
      this.items = this.items.filter(under);
      this.foes = this.foes.filter(under);
    }
    top() {
      return this.hero ? Math.min(this.hero.y, -this.height * 10) : 0;
    }

    // ---------- geometry ----------
    place(p, t) {
      p.x = p.bx;
      p.y = p.by;
      if (p.orbit) {
        const [R, w] = p.orbit;
        p.x += Math.cos(t * w) * R;
        p.y += Math.sin(t * w) * R;
      } else if (p.slide) {
        const s = Math.sin(t * p.slide[2] + (p.slide[3] || 0));
        p.x += p.slide[0] * s;
        p.y += p.slide[1] * s;
      }
    }
    carry() {
      const put = (o, h) => {
        o.x = o.p.x + Math.cos(o.a) * (o.p.r + h);
        o.y = o.p.y + Math.sin(o.a) * (o.p.r + h);
      };
      for (const i of this.items) if (i.p) put(i, i.h);
      for (const f of this.foes) put(f, 7);
      if (this.goal) put(this.goal, this.goal.h);
    }
    nearest(x, y, old) {
      let best = null,
        least = Infinity;
      for (const p of this.planets) {
        if (p.gone) continue;
        const d = Math.hypot(x - p.x, y - p.y) - p.r - (p === old ? 5 : 0);
        if (d < least) (least = d), (best = p);
      }
      return best;
    }
    // Which way round the planet a held direction means, as seen on the screen.
    round(x, y, up) {
      const ux = Math.cos(up),
        uy = Math.sin(up);
      if (x) return uy > 0.35 ? -x : x;
      if (y && Math.abs(ux) > 0.35) return ux > 0 ? y : -y;
      return 0;
    }
    steer(x, y) {
      if (this.dir.x === x && this.dir.y === y) return;
      this.dir = { x, y };
      this.hero.spin = this.round(x, y, this.hero.up);
    }
    stick() {
      const h = this.hero,
        p = h.on;
      h.x = p.x + Math.cos(h.a) * p.r;
      h.y = p.y + Math.sin(h.a) * p.r;
      h.up = h.a;
    }
    // One moment of flight. Also used for the dotted preview.
    fly(h, dt) {
      if (h.free > 0) h.free -= dt;
      else {
        const p = this.nearest(h.x, h.y, h.near);
        if (p !== h.near) {
          h.near = p;
          h.up = Math.atan2(h.y - p.y, h.x - p.x);
          h.spin = this.round(this.dir.x, this.dir.y, h.up);
        } else h.up = Math.atan2(h.y - p.y, h.x - p.x);
        const ux = Math.cos(h.up),
          uy = Math.sin(h.up);
        let rise = h.vx * ux + h.vy * uy,
          side = -h.vx * uy + h.vy * ux;
        rise = Math.max(-330, rise - G * (rise > 70 && !h.held ? 2.3 : 1) * dt);
        if (h.spin) {
          const want = h.spin * RUN;
          if (side * h.spin < RUN) side += Math.sign(want - side) * Math.min(Math.abs(want - side), 340 * dt);
        }
        h.vx = rise * ux - side * uy;
        h.vy = rise * uy + side * ux;
        for (const o of this.holes) {
          const dx = o.x - h.x,
            dy = o.y - h.y,
            d = Math.hypot(dx, dy);
          if (d < o.reach) {
            const f = (260 + 500 * (1 - d / o.reach)) * dt;
            h.vx += (dx / d) * f;
            h.vy += (dy / d) * f;
          }
        }
      }
      h.x += h.vx * dt;
      h.y += h.vy * dt;
    }
    launch(h) {
      const p = h.on,
        ux = Math.cos(h.a),
        uy = Math.sin(h.a),
        side = h.v + p.turn * p.r;
      h.on = null;
      h.near = p;
      h.vx = ux * JUMP - uy * side;
      h.vy = uy * JUMP + ux * side;
      h.x += ux;
      h.y += uy;
      h.held = true;
      h.free = 0;
    }
    // Where a jump from here would go: all of it in the first galaxy, later only the start.
    path() {
      const h = { ...this.hero },
        list = [];
      if (!h.on) return list;
      const from = h.on;
      this.launch(h);
      for (let t = 0; t < (this.index === 0 && !this.endless ? 1.5 : this.level.preview); t += 1 / 60) {
        this.fly(h, 1 / 60);
        const d = Math.hypot(h.x - h.near.x, h.y - h.near.y) - h.near.r;
        list.push([h.x, h.y]);
        if (d <= 0) return Object.assign(list, { to: h.near !== from ? h.near : null });
      }
      return list;
    }

    // ---------- the player's buttons ----------
    jump() {
      const h = this.hero;
      if (this.status !== 'play') return;
      if (h.on) {
        this.launch(h);
        this.jumps++;
        this.emit('jump');
      } else if (h.cells > 0) {
        h.cells--;
        h.free = 0;
        const ux = Math.cos(h.up),
          uy = Math.sin(h.up),
          side = h.spin ? h.spin * Math.max(RUN * 1.25, h.spin * (-h.vx * uy + h.vy * ux)) : (-h.vx * uy + h.vy * ux) * 0.6;
        h.vx = ux * JET - uy * side;
        h.vy = uy * JET + ux * side;
        h.held = true;
        this.jets++;
        this.emit('jet');
      } else this.want = 0.12; // a press just before landing still counts
    }
    release() {
      this.hero.held = false;
    }

    // ---------- time ----------
    update(dt) {
      if (this.status !== 'play') return;
      const h = this.hero;
      this.t += dt;
      this.time += dt;
      this.safe = Math.max(0, this.safe - dt);
      this.want = Math.max(0, (this.want || 0) - dt);
      for (const p of this.planets) {
        this.place(p, this.t);
        p.turn = p.spin || 0;
        if (p.turn) for (const l of p.lava) l.a += p.turn * dt;
        if (p.gone && (p.gone -= dt) <= 0) (p.gone = 0), (p.wear = 0);
        else if (p.wear && !p.gone && (p.wear += dt) > 2.1) {
          p.gone = 3.2;
          this.emit('crumble', p);
          if (h.on === p) {
            h.on = null;
            h.held = false;
            h.vx = h.vy = 0;
            h.near = this.nearest(h.x, h.y);
          }
        }
      }
      for (const f of this.foes) f.a += ((f.dir * f.speed) / f.p.r + f.p.turn) * dt;
      this.carry();
      if (h.on) this.walk(h, dt);
      else {
        this.fly(h, dt);
        const p = h.near,
          dx = h.x - p.x,
          dy = h.y - p.y,
          d = Math.hypot(dx, dy);
        if (h.free > 0) {
          const q = this.nearest(h.x, h.y);
          if (Math.hypot(h.x - q.x, h.y - q.y) < q.r) (h.near = q), this.land(q);
        } else if (d <= p.r && h.vx * dx + h.vy * dy <= 0) this.land(p);
        else if (d < p.r) (h.x = p.x + (dx / d) * p.r), (h.y = p.y + (dy / d) * p.r);
      }
      if (h.spin) h.face = h.spin;
      this.meet(h);
      if (this.boss && this.status === 'play') this.rage(dt);
      if (this.endless && this.status === 'play') this.burn(dt);
    }
    walk(h, dt) {
      const p = h.on,
        want = h.spin * RUN,
        grip = p.ice ? 110 : 900;
      h.v += Math.sign(want - h.v) * Math.min(Math.abs(want - h.v), grip * dt);
      if (Math.abs(h.v) > 5) this.walked += dt;
      h.a += (h.v / p.r + p.turn) * dt;
      this.stick();
      if (!this.safe) for (const l of p.lava) if (this.hot(l) && Math.abs(turn(h.a - l.a)) < l.w) return this.hurt('lava');
      if (!p.crumble && !p.lava.some((l) => Math.abs(turn(h.a - l.a)) < l.w + 0.2)) this.spot = { p, a: h.a };
    }
    // Lava that breathes: 1.6 s cool, then it glows for a moment, then 1.4 s hot.
    hot(l) {
      return !l.pulse || this.t % 3 > 1.6;
    }
    land(p) {
      const h = this.hero,
        ux = Math.cos(h.up), uy = Math.sin(h.up),
        fresh = !p.seen;
      h.on = p;
      h.a = Math.atan2(h.y - p.y, h.x - p.x);
      h.v = Math.max(-150, Math.min(150, -h.vx * uy + h.vy * ux)) - p.turn * p.r;
      h.free = 0;
      h.cells = CELLS;
      p.seen = true;
      if (p.crumble && !p.wear) p.wear = 0.001;
      this.stick();
      h.spin = this.round(this.dir.x, this.dir.y, h.up);
      if (fresh) this.landed++;
      this.emit('land', p);
      if (this.want > 0) (this.want = 0), this.jump();
    }
    meet(h) {
      const mx = h.x + Math.cos(h.up) * BODY,
        my = h.y + Math.sin(h.up) * BODY;
      const near = (o, r) => (o.x - mx) ** 2 + (o.y - my) ** 2 < r * r;
      const falling = !h.on && h.vx * Math.cos(h.up) + h.vy * Math.sin(h.up) < 20;
      this.items = this.items.filter((i) => {
        if (!near(i, i.kind === 'dust' ? 20 : 21)) return true;
        if (i.kind === 'heart' && this.hearts >= this.level.hearts) return true;
        if (i.kind === 'dust') {
          this.emit('dust', i);
          if (++this.dust >= DUST) {
            this.dust = 0;
            this.heal();
          }
        } else if (i.kind === 'heart') this.heal();
        else if (i.kind === 'gem') {
          this.gems |= 1 << this.index;
          this.emit('gem', i);
        } else {
          this.stars++;
          this.emit('star', i);
          if (this.stars === this.need) (this.goal.lit = true), this.emit('awake', this.goal);
        }
        return false;
      });
      for (const r of this.rings)
        if (h.free <= 0 && near(r, 20)) {
          h.on = null;
          Object.assign(h, { x: r.x, y: r.y, vx: Math.cos(r.a) * 430, vy: Math.sin(r.a) * 430, free: r.time, cells: CELLS, held: false });
          this.emit('ring', r);
          break;
        }
      for (const f of this.foes) {
        if (!near(f, 16)) continue;
        if (f.kind === 'slug' && falling) {
          f.dead = true;
          this.bounce(h);
          for (const k of [-0.25, 0, 0.25]) this.item('dust', 0, 0, f.p, f.a + k, 34);
          this.emit('stomp', f);
        } else if (!this.safe) return this.hurt(f.kind);
      }
      this.foes = this.foes.filter((f) => !f.dead);
      for (const o of this.holes) if ((o.x - mx) ** 2 + (o.y - my) ** 2 < o.core ** 2) return this.lose('hole');
      if (!h.on && h.free <= 0 && Math.hypot(h.x - h.near.x, h.y - h.near.y) - h.near.r > 300) return this.lose('void');
      if (this.goal?.lit && near(this.goal, 26)) {
        this.status = 'clear';
        this.emit('clear');
      }
    }
    bounce(h, power = 215) {
      const ux = Math.cos(h.up),
        uy = Math.sin(h.up),
        side = h.on ? h.v : -h.vx * uy + h.vy * ux;
      if (h.on) (h.near = h.on), (h.on = null), (h.x += ux), (h.y += uy);
      h.vx = ux * power - uy * side;
      h.vy = uy * power + ux * side;
      h.held = true;
      h.cells = CELLS;
    }
    heal() {
      if (this.hearts < this.level.hearts) this.hearts++;
      this.emit('heart');
    }
    hurt(why) {
      this.hearts--;
      this.falls++;
      this.safe = 1.7;
      this.emit('hurt', why);
      if (this.hearts <= 0) return this.end(why);
      const h = this.hero;
      if (h.on) h.v = 0;
      this.bounce(h, 190);
    }
    // Swallowed: back to the last firm ground.
    lose(why) {
      this.hearts--;
      this.falls++;
      this.emit('hurt', why);
      if (this.hearts <= 0) return this.end(why);
      const h = this.hero;
      this.safe = 2.2;
      Object.assign(h, { on: this.spot.p, near: this.spot.p, a: this.spot.a, v: 0, vx: 0, vy: 0, free: 0, cells: CELLS });
      this.stick();
      h.spin = this.round(this.dir.x, this.dir.y, h.up);
      this.emit('back');
    }
    end(why) {
      this.status = 'over';
      this.killer = why;
      this.emit('over');
    }
    burn(dt) {
      const h = this.hero,
        high = Math.floor(-h.y / 10);
      if (high > this.height) {
        if (Math.floor(high / 100) > Math.floor(this.height / 100)) this.emit('height', Math.floor(high / 100) * 100);
        this.height = high;
        this.extend();
      }
      if (this.jumps) this.nova = Math.min(this.nova - (Math.min(56, 20 + this.t * 0.24) + Math.max(0, this.t - 150) * 0.1) * dt, -this.height * 10 + 430);
      if (h.y > this.nova) {
        this.hearts = 0;
        this.emit('hurt', 'nova');
        this.end('nova');
      }
    }
    get danger() {
      return this.nova === null ? 0 : Math.max(0, Math.min(1, 1 - (this.nova - this.hero.y) / 190));
    }

    // ---------- the star eater ----------
    rage(dt) {
      const b = this.boss,
        p = b.p,
        h = this.hero,
        onIt = h.near === p;
      const wrath = (EYES - b.hp) / 2; // 0 to 2
      b.hit = Math.max(0, b.hit - dt);
      for (const e of b.eyes) {
        e.a += p.turn * dt;
        e.open += ((b.now === e ? 1 : 0) - e.open) * Math.min(1, dt * 9);
      }
      if ((b.clock -= dt) <= 0) {
        if (b.now) {
          // The lid slams shut and shakes the ground both ways.
          for (const d of [-1, 1]) b.waves.push({ a: b.now.a, d, life: 2.4 - wrath * 0.1 });
          b.now = null;
          b.clock = 1.5;
          this.emit('slam');
        } else {
          const live = b.eyes.filter((e) => !e.dead).sort((x, y) => Math.abs(turn(y.a - h.up)) - Math.abs(turn(x.a - h.up)));
          b.now = live[0];
          b.clock = 5.2 - wrath * 0.5;
          this.emit('eye', b.now);
        }
      }
      for (const w of b.waves) (w.a += (w.d * (1.3 + wrath * 0.15) + p.turn) * dt), (w.life -= dt);
      b.waves = b.waves.filter((w) => w.life > 0);
      if (wrath && (b.aim -= dt) <= 0 && onIt) {
        b.aim = 3.4 - wrath * 0.4;
        b.spikes.push({ a: h.up, t: 0 });
        this.emit('warn');
      }
      for (const s of b.spikes) {
        const was = s.t;
        s.t += dt;
        s.a += p.turn * dt;
        if (was < 1 && s.t >= 1) this.emit('spike', s);
      }
      b.spikes = b.spikes.filter((s) => s.t < 1.9);
      if (wrath >= 1 && (b.hatch -= dt) <= 0 && this.foes.length < 2) {
        b.hatch = 7;
        this.foe('slug', p, h.up + Math.PI);
      }
      if (!onIt) return;
      const high = Math.hypot(h.x - p.x, h.y - p.y) - p.r,
        apart = (a) => Math.abs(turn(h.up - a)) * p.r;
      const fall = !h.on && h.vx * Math.cos(h.up) + h.vy * Math.sin(h.up) < 0;
      const e = b.now;
      if (e && e.open > 0.5 && !b.hit && apart(e.a) < 20 && high < 14) {
        if (fall) {
          e.dead = true;
          b.now = null;
          b.hp--;
          b.hit = 1.5;
          b.clock = 4.2;
          // Every eye left shuts at once, and the pain runs round the planet.
          b.waves = b.eyes.filter((o) => !o.dead).slice(0, 2).map((o, i) => ({ a: o.a, d: i ? 1 : -1, life: 3.2 }));
          b.aim = Math.min(b.aim, 1.6);
          this.bounce(h, 300);
          this.safe = 1.2;
          this.emit('bosshit', e);
          if (!b.hp) {
            this.status = 'clear';
            this.emit('clear');
          }
          return;
        } else if (h.on && !this.safe) return this.hurt('eye');
      }
      if (this.safe) return;
      if (b.waves.some((w) => apart(w.a) < 7 && high < 13)) return this.hurt('wave');
      if (b.spikes.some((s) => s.t > 1 && s.t < 1.7 && apart(s.a) < 14 && high < 24)) return this.hurt('spike');
    }
  }
  const api = { Voyage, stages, G, RUN, JUMP, JET, CELLS, DUST, EYES, BODY, turn };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Galaxy = api;
})();
