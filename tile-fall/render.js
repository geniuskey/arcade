'use strict';
// Draws the storeys from the lowest up, then whoever stands on each of them.
(() => {
  const { H, DY, GONE } = window.Tiles;
  const A = window.TileArt;
  const FLAT = 0.65; // how much the ground is foreshortened
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lean = (v, to, k) => v + (to - v) * k;
  const near = (h, k) => 'rgba(' + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join() + ',' + k + ')';
  const digits = {
    1: ['.#.', '##.', '.#.', '.#.', '###'],
    2: ['##.', '..#', '.#.', '#..', '###'],
    P: ['##.', '#.#', '##.', '#..', '#..'],
  };

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm;
      this.game = null;
      this.time = 0;
      addEventListener('resize', () => this.fit());
    }
    load(game, humans = 1) {
      const s = game.spec;
      this.game = game;
      this.humans = humans;
      this.tone = s.world ?? 0;
      this.bits = [];
      this.rings = [];
      this.words = [];
      this.shake = 0;
      this.walk = new Map();
      this.wide = Math.max(...game.floors.map((f) => f.cols)) * 24 + 12;
      this.deep = Math.max(...game.floors.map((f) => f.rows)) * DY * FLAT;
      this.shades = game.floors.map(() => 0);
      this.fades = game.floors.map(() => 1);
      this.cam = null;
      this.embers = Array.from({ length: 36 }, () => ({ x: Math.random(), y: Math.random(), v: 0.5 + Math.random(), s: Math.random() * TAU }));
      this.fit();
    }
    fit() {
      if (!this.game) return;
      const w = innerWidth,
        h = innerHeight,
        tall = h > w,
        touch = document.body.classList.contains('touch'),
        dpr = Math.min(3, devicePixelRatio || 1);
      // room taken by the readings above and the pads below
      this.top = tall ? 74 : 44;
      this.low = touch && tall ? 150 : 0;
      const road = this.wide > 340,
        need = road ? (tall ? 188 : 290) : this.wide + (tall ? 6 : 40),
        high = Math.min(this.deep, 190) + (this.game.floors.length > 1 ? H * 0.75 : 24) + 26;
      let k = Math.min(w / need, (h - this.top - this.low) / high);
      k = Math.max(1, Math.floor(k * dpr * 2) / (dpr * 2));
      this.k = k;
      this.w = Math.ceil(w / k);
      this.h = Math.ceil(h / k);
      this.canvas.width = this.w;
      this.canvas.height = this.h;
      this.canvas.style.width = this.w * k + 'px';
      this.canvas.style.height = this.h * k + 'px';
      this.c.imageSmoothingEnabled = false;
      this.cam = null;
    }
    // Where the camera looks: the people still in, or everybody
    aim() {
      const g = this.game;
      let list = g.runners.filter((a) => a.human && !a.out);
      if (!list.length) list = g.runners.filter((a) => !a.out);
      if (!list.length) list = g.runners.slice(0, 1);
      const mean = (f) => list.reduce((n, a) => n + f(a), 0) / list.length;
      const x = mean((a) => a.x + (this.wide > this.w ? Math.cos(a.face) * 14 : 0)),
        y = mean((a) => a.y),
        f = mean((a) => a.f);
      const room = (this.h * this.k - this.top - this.low) / this.k,
        lo = this.wide / 2 - 18;
      const cx = this.wide <= this.w + 24 ? lo : clamp(x, this.w / 2 - 34, this.wide - this.w / 2 + 6),
        fits = this.deep + 60 < room,
        cy = (fits ? this.deep / 2 : clamp(y * FLAT, 40, this.deep - 40)) + f * H + (g.spec.start ? -22 : g.floors.length > 1 && f < g.floors.length - 1 ? 14 : 0) - 8;
      // the middle of the free part of the screen
      return { x: cx, y: cy, off: this.top / this.k + room / 2, f: Math.max(...list.map((a) => a.f)), high: Math.min(...list.map((a) => a.f)), list };
    }
    X(x) {
      return Math.round(x) - this.ox;
    }
    Y(y, z) {
      return Math.round(y * FLAT - z) - this.oy;
    }

    // ---------- what happens ----------
    puff(x, y, z, n, colors, { v = 40, up = 40, life = 0.5, size = 2, pull = 160 } = {}) {
      if (this.calm) n = Math.ceil(n / 3);
      for (let i = 0; i < n && this.bits.length < 400; i++) {
        const a = Math.random() * TAU,
          s = v * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: up * (0.4 + Math.random() * 0.9), t: life * (0.6 + Math.random() * 0.6), all: life, color: colors[i % colors.length], size: size + (i & 1), pull });
      }
    }
    ring(x, y, z, r, color, t = 0.4) {
      this.rings.push({ x, y, z, r, color, t, all: t });
    }
    say(text, x, y, z, color) {
      this.words.push({ text, x, y, z, color, t: 0.9 });
    }
    jolt(n) {
      if (!this.calm) this.shake = Math.max(this.shake, n);
    }
    hear(name, d) {
      const g = this.game;
      if (!g) return;
      const rock = ['#b45cf0', '#6c27ae', '#f3b4ff'],
        fire = ['#ffe27a', '#ff9a2a', '#e84a1c'];
      const hue = d?.i !== undefined ? A.coats[d.i].light : '#ffffff';
      if (name === 'drop') this.puff(d.x, d.y, d.z - 4, 3, this.dust(d), { v: 26, up: 10, life: 0.45 });
      else if (name === 'blast') (this.puff(d.x, d.y, d.z + 4, 22, ['#ffffff', '#ff7a5c', '#e2403c', '#ffe27a'], { v: 120, up: 90, life: 0.5, size: 3 }), this.ring(d.x, d.y, d.z, 46, '#ffd0a8'), this.jolt(4));
      else if (name === 'chip') this.puff(d.x, d.y, d.z + 2, 7, ['#9a96ae', '#d8d4e4', '#5a566e'], { v: 50, up: 60 });
      else if (name === 'wave') (this.puff(d.x, d.y, d.z + 2, 5, [...rock, '#ffffff'], { v: 34, up: 95, life: 0.4 }), (d.flash = 0.16), this.jolt(1.6));
      else if (name === 'clang') this.puff(d.x, d.y, d.z + 6, 8, ['#fff6c0', '#ffd65a'], { v: 80, up: 60, life: 0.3 });
      else if (name === 'stomp') (this.ring(d.x, d.y, d.z, 26, hue, 0.3), this.puff(d.x, d.y, d.z, 8, ['#ffffff', hue], { v: 60, up: 40, life: 0.3 }), this.jolt(2.5));
      else if (name === 'jump') this.puff(d.x, d.y, d.z, 4, ['#ffffff88', '#ffffff55'], { v: 30, up: 10, life: 0.25 });
      else if (name === 'land') this.puff(d.x, d.y, d.z, 5, ['#ffffff99', '#ffffff55'], { v: 45, up: 12, life: 0.28 });
      else if (name === 'spring') this.ring(d.x, d.y, d.z, 24, '#ff9fd2');
      else if (name === 'toss' || name === 'bump') this.puff(d.x, d.y, d.z + 10, 6, ['#ffffff', '#ffe27a'], { v: 80, up: 40, life: 0.25 });
      else if (name === 'burn' || name === 'sunk' || name === 'lostkid' || name === 'ash') (this.puff(d.x, d.y, d.z + 4, name === 'ash' ? 8 : 20, fire, { v: 60, up: 150, life: 0.7, size: 3 }), name === 'burn' && this.jolt(4));
      else if (name === 'rescue' || name === 'board') this.ring(d.x, d.y, d.z, 22, '#bdf3ff', 0.6);
      else if (name === 'seed') (this.puff(d.x, d.y, d.z + 8, 10, fire, { v: 50, up: 90, life: 0.5 }), this.ring(d.x, d.y, d.z, 18, '#ffe27a'));
      else if (name === 'rain') (this.puff(d.x, d.y, d.z + 8, 30, A.hues, { v: 90, up: 130, life: 0.9, size: 3 }), this.ring(d.x, d.y, d.z, 40, '#ffffff', 0.7));
      else if (name === 'found' || name === 'saved') (this.puff(d.x, d.y, d.z + 10, 10, ['#ffe27a', '#ffffff', '#ffa83c'], { v: 40, up: 90, life: 0.6 }), this.ring(d.x, d.y, d.z, 20, '#ffe27a'));
      else if (name === 'lit') this.puff(d.x, d.y, d.z + 2, 4, ['#fff6c0', '#ffd65a'], { v: 24, up: 70, life: 0.4 });
      else if (name === 'sprout') this.puff(d.x, d.y, d.z, 4, ['#8fdc58', '#e2ff9a'], { v: 24, up: 40, life: 0.4 });
      else if (name === 'splash') (this.puff(d.x, d.y, d.z + 2, 14, fire, { v: 80, up: 80, life: 0.4, size: 3 }), this.ring(d.x, d.y, d.z, 22, '#ff9a2a'), this.jolt(2));
      else if (name === 'bossthud' || name === 'bossland') (this.puff(d.x, d.y, d.z, 26, ['#ffffff', '#d0cce0', '#9692ac'], { v: 130, up: 60, life: 0.5, size: 3 }), this.ring(d.x, d.y, d.z, 60, '#ffffff', 0.4), this.jolt(7));
      else if (name === 'bossfall') (this.jolt(6), this.puff(d.x, d.y, d.z, 24, rock, { v: 110, up: 90, life: 0.7, size: 3 }));
      else if (name === 'bossend') (this.jolt(9), this.puff(d.x, d.y, this.game.lava, 60, fire, { v: 150, up: 260, life: 1.2, size: 4 }));
      else if (name === 'bossrays' || name === 'bossgrow') this.ring(d.x, d.y, d.z, 50, name === 'bossgrow' ? '#8fdc58' : '#ff9a2a');
      else if (name === 'loose') (this.jolt(3), !g.versus && this.say('툭!', d.x, d.y, d.z + 12, '#ffe27a'));
      if (name === 'again') this.ring(d.x, d.y, d.z, 24, '#ffffff');
    }
    dust(t) {
      return t.type === 'i' ? ['#bdf3ff', '#7fd4f6'] : t.type === 'm' ? ['#6a4a86', '#5cb83c'] : t.type === 'c' ? ['#ffe27a', '#ffb93c'] : t.type === 'r' ? ['#77738c', '#5a566e'] : [['#b45cf0', '#6c27ae'], ['#7d86ee', '#4548aa'], ['#a765d8', '#613291'], ['#d3508e', '#82245f'], ['#9a4a78', '#56244c']][this.tone];
    }

    // ---------- one picture ----------
    draw(dt) {
      const g = this.game,
        c = this.c;
      if (!g) return;
      this.time += dt;
      const aim = this.aim();
      if (!this.cam) this.cam = { x: aim.x, y: aim.y };
      const k = 1 - Math.exp(-dt * 5);
      this.cam.x = lean(this.cam.x, aim.x, k);
      this.cam.y = lean(this.cam.y, aim.y, k * 0.8);
      this.shake = Math.max(0, this.shake - dt * 22);
      const j = () => (this.shake ? Math.round((Math.random() - 0.5) * this.shake) : 0);
      this.ox = Math.round(this.cam.x - this.w / 2) + j();
      this.oy = Math.round(this.cam.y - aim.off) + j();
      c.clearRect(0, 0, this.w, this.h);
      this.fire(g);
      // storeys above the people pale, those below darken
      const end = g.floorEnd();
      g.floors.forEach((f, i) => {
        const shade = i <= aim.f ? 0 : f.z < end ? 0.62 : Math.min(0.6, 0.22 + (i - aim.f) * 0.14);
        this.shades[i] = lean(this.shades[i], shade, k);
        this.fades[i] = lean(this.fades[i], i >= aim.high ? 1 : g.spec.start && i === aim.high - 1 ? 0.5 : 0.3, k);
      });
      for (let f = g.floors.length - 1; f >= 0; f--) this.storey(g, f, aim);
      this.loose(dt);
      this.tags(g);
      this.pointer(g, aim);
    }
    fire(g) {
      const c = this.c,
        sea = A.sea,
        t = this.calm ? 0 : this.time;
      const line = this.Y(-150, g.lava);
      const top = Math.max(0, line);
      if (top >= this.h) return;
      const wrap = (v, n) => ((v % n) + n) % n;
      const lay = (dx, dy) => {
        for (let y = line - wrap(dy, sea.height); y < this.h; y += sea.height) {
          if (y + sea.height < top) continue;
          for (let x = -wrap(this.ox + dx, sea.width); x < this.w; x += sea.width) c.drawImage(sea, Math.round(x), Math.round(y));
        }
      };
      c.save();
      c.beginPath();
      c.rect(0, top, this.w, this.h - top);
      c.clip();
      lay(t * 5, 0);
      c.globalAlpha = 0.5 + Math.sin(t * 1.3) * 0.12;
      c.globalCompositeOperation = 'lighten';
      lay(-t * 7 + 60, 40 + Math.sin(t * 0.5) * 6);
      c.restore();
      // far away it sinks into the haze; everywhere it stays darker than the tiles
      c.fillStyle = ['#1c062e', '#0c1636', '#141a2e', '#2a0620', '#2a0a14'][this.tone] + '6e';
      c.fillRect(0, top, this.w, this.h - top);
      const haze = c.createLinearGradient(0, line, 0, line + 74);
      haze.addColorStop(0, '#1a0830');
      haze.addColorStop(0.25, '#2a0c3cd0');
      haze.addColorStop(1, '#2a0c3c00');
      c.fillStyle = haze;
      c.fillRect(0, top, this.w, Math.max(0, line + 74 - top));
      if (line > -30) {
        const up = c.createLinearGradient(0, line - 34, 0, line + 1);
        up.addColorStop(0, '#1a083000');
        up.addColorStop(1, '#1a0830');
        c.fillStyle = up;
        c.fillRect(0, line - 34, this.w, 35);
      }
      for (const e of this.embers) {
        e.y -= this.calm ? 0 : e.v * 0.0016;
        if (e.y < 0) (e.y = 1), (e.x = Math.random());
        const y = lean(line - 40, this.h, e.y);
        c.fillStyle = e.v > 1 ? '#ffb03a' : '#f8741e';
        c.globalAlpha = Math.min(1, e.y * 2);
        c.fillRect(Math.round(e.x * this.w + Math.sin(this.time + e.s) * 6), Math.round(y), 1, e.v > 1.2 ? 2 : 1);
      }
      c.globalAlpha = 1;
    }
    kind(t) {
      return t.type === 'p' ? 'p' + this.tone : t.type === 'c' && t.lit ? 'lit' : t.type === '=' && t.lit ? 'lit' : t.type;
    }
    storey(g, f, aim) {
      const c = this.c,
        floor = g.floors[f],
        shade = Math.round(this.shades[f] * 12) / 12,
        pale = this.fades[f];
      if (pale < 0.02) return;
      const xray = aim.list.filter((a) => a.f > f).map((a) => [this.X(a.x), this.Y(a.y, a.z) - 10]);
      this.sorted ??= new WeakMap();
      if (!this.sorted.has(floor)) this.sorted.set(floor, [...floor.map.values()].sort((a, b) => a.y - b.y));
      const mine = new Map();
      if (g.goal.kind !== 'stroke' && g.status === 'play')
        for (const a of aim.list) if (a.human && a.f === f && !a.cool && !a.safe) for (const t of g.line(a, a.ground ? 4 : 7)) mine.set(t, a);
      const alarm = this.alarm(g, f);
      for (const t of this.sorted.get(floor)) {
        const x = this.X(t.x) - 16,
          gone = t.state === GONE;
        if (x < -34 || x > this.w) continue;
        if (gone && t.gone > 0.7) {
          if (t.type === 'c' || t.type === '=' || t.back) this.hollow(t);
          continue;
        }
        let y = this.Y(t.y, t.z) - 17,
          alpha = pale;
        if (gone) (y += t.gone * t.gone * 260), (alpha *= 1 - t.gone / 0.7);
        else if (t.shown < 1) (y += (1 - t.shown) * 12), (alpha *= t.shown);
        if (y > this.h || y < -40) continue;
        for (const [px, py] of xray) if (Math.hypot(x + 16 - px, y + 17 - py) < 36) alpha = Math.min(alpha, 0.16);
        const left = t.state === 1 ? t.t / t.all : 1;
        let dx = 0;
        if (t.state === 1) {
          y += Math.round((1 - left) * 3);
          if (left < 0.7 && !this.calm) dx = Math.round(Math.sin(this.time * 60 + t.c * 3 + t.r)) * (left < 0.35 ? 1 : 0.6);
        }
        c.globalAlpha = alpha;
        c.drawImage(A.tile(this.kind(t), (t.c * t.c + t.r * 5 + t.c * t.r) % 3, shade), Math.round(x + dx), Math.round(y));
        if (gone) continue;
        if (t.state === 1 || t.wear) c.drawImage(A.cracks[t.state === 1 ? clamp(Math.floor((1 - left) * 3.2), 0, 2) : 0], Math.round(x + dx), Math.round(y));
        if (t.loose && (this.time * 8) & 1) c.drawImage(A.marks.loose, Math.round(x + dx), Math.round(y));
        if (mine.has(t)) (c.globalAlpha = alpha * 0.42), c.drawImage(A.marks.aim, x, y);
        if (t.flash > 0) (c.globalAlpha = alpha * Math.min(1, t.flash * 6)), c.drawImage(A.marks.flash, x, y), (t.flash -= 1 / 60);
        if (alarm?.(t)) (c.globalAlpha = alpha * (0.34 + 0.2 * Math.sin(this.time * 18))), c.drawImage(A.marks.danger, x, y);
      }
      c.globalAlpha = 1;
      if (g.front > -1e8 && f === 0) this.sweep(g, floor);
      this.shadows(g, f);
      for (const r of this.rings) {
        if (Math.round(-r.z / H) !== f && !(f === g.floors.length - 1 && r.z < floor.z)) continue;
        const k = 1 - r.t / r.all;
        this.oval(r.x, r.y, r.z, r.r * (0.3 + k * 0.7), near(r.color, 1 - k), 2);
      }
      const list = [];
      const put = (o, go) => list.push({ y: o.y, go });
      for (const s of g.items) if (s.f === f) put(s, () => this.item(s));
      for (const e of g.foes) if (e.f === f) put(e, () => this.foe(e));
      for (const q of g.kids) if (q.f === f) put(q, () => this.kid(q));
      for (const a of g.runners) if (!a.out && a.f === f) put(a, () => this.runner(g, a));
      const b = g.boss;
      if (b && (b.state === 'fall' ? b.f + (b.z < -b.f * H - 20 ? 1 : 0) : b.f) === Math.min(f, g.floors.length)) put(b, () => this.big(g, b));
      else if (b && b.state === 'fall' && f === g.floors.length - 1 && b.f === f) put(b, () => this.big(g, b));
      for (const q of list.sort((a, b) => a.y - b.y)) (c.globalAlpha = Math.max(0.45, pale)), q.go();
      c.globalAlpha = 1;
      for (const q of g.balls) if (q.f === f) this.ball(q);
    }
    // Where a missing tile will come back or a drawing still wants a bridge
    hollow(t) {
      if (t.type === 'c' || (t.type === '=' && t.lit)) return;
      const c = this.c;
      c.globalAlpha = t.type === '=' ? 0.3 : 0.22;
      c.drawImage(A.marks.aim, this.X(t.x) - 16, this.Y(t.y, t.z) - 17);
      c.globalAlpha = 1;
    }
    // Tiles a boss is about to strike
    alarm(g, f) {
      const b = g.boss;
      if (!b || b.f !== f || (b.state !== 'warn' && b.state !== 'leap')) return null;
      if (b.act === 'slam') return (t) => Math.hypot(t.x - b.to.x, t.y - b.to.y) < 50;
      if (b.state !== 'warn') return null;
      if (b.act === 'charge')
        return (t) => {
          const x = t.x - b.x,
            y = t.y - b.y,
            u = x * Math.cos(b.face) + y * Math.sin(b.face),
            v = -x * Math.sin(b.face) + y * Math.cos(b.face);
          return u > 0 && u < 170 && Math.abs(v) < 20;
        };
      if (b.act === 'rays') {
        const o = b.step & 1;
        return (t) =>
          [o, o + 2, o + 4].some((d) => {
            const a = (d * Math.PI) / 3 - Math.PI / 2,
              x = t.x - b.x,
              y = t.y - b.y,
              u = x * Math.cos(a) + y * Math.sin(a);
            return u > 14 && u < 210 && Math.abs(-x * Math.sin(a) + y * Math.cos(a)) < 14;
          });
      }
      return null;
    }
    sweep(g, floor) {
      const c = this.c,
        x = this.X(g.front),
        y = this.Y(0, floor.z) - 60,
        h = this.deep + 110;
      if (x < -20) return;
      const s = c.createLinearGradient(x - 70, 0, x + 16, 0);
      s.addColorStop(0, '#ff5a1c00');
      s.addColorStop(0.75, '#ff7a2a78');
      s.addColorStop(1, '#ffe27a00');
      c.fillStyle = s;
      c.fillRect(x - 70, y, 86, h);
      for (let i = 0; i < 14; i++) {
        const k = (this.time * (1 + (i % 3) * 0.4) + i * 0.37) % 1;
        c.fillStyle = i % 2 ? '#ffe27a' : '#ff9a2a';
        c.fillRect(Math.round(x - 14 + ((i * 7) % 20) - k * 10), Math.round(y + h - ((i * 53) % h) - k * 40), 2, 2);
      }
    }
    oval(x, y, z, r, color, fill) {
      const c = this.c;
      c.beginPath();
      c.ellipse(this.X(x), this.Y(y, z), r, r * FLAT, 0, 0, TAU);
      if (fill) (c.lineWidth = fill), (c.strokeStyle = color), c.stroke();
      else (c.fillStyle = color), c.fill();
    }
    // A shadow falls on whatever would catch the body.
    shadows(g, f) {
      const cast = (a, r, tint) => {
        if (a.f > f || a.z < -f * H - 1) return;
        for (let k = a.f; k < f; k++) if (g.under(k, a.x, a.y)) return;
        const t = g.under(f, a.x, a.y),
          high = a.z + f * H;
        if (t) {
          this.oval(a.x, a.y, -f * H, Math.max(4, r - high * 0.03), '#12041ec0');
          if (tint && high > 3) this.oval(a.x, a.y, -f * H, r + 2, tint, 1);
        } else if (tint && f === a.f && !a.ground) {
          // nothing below: a broken ring at the level of the floor
          const c = this.c;
          c.setLineDash([3, 3]);
          this.oval(a.x, a.y, -f * H, r + 1, '#ff6a5a', 1);
          c.setLineDash([]);
        }
      };
      for (const a of g.runners) if (!a.out) cast(a, 8, a.human ? A.coats[a.i].light : '');
      for (const e of g.foes) cast(e, 10);
      for (const q of g.kids) cast(q, 5);
      for (const s of g.items) if (s.f === f && !s.vz) this.oval(s.x, s.y, -f * H, 5, '#12041e88');
      const b = g.boss;
      if (b && b.f === f && b.state !== 'fall') this.oval(b.x, b.y, -f * H, 24, '#12041ea0');
    }
    item(s) {
      const t = this.time * 3 + s.x,
        x = this.X(s.x),
        y = this.Y(s.y, s.z) - Math.round(4 + Math.sin(t) * 2);
      if (s.kind === 'seed') this.c.drawImage(A.seeds[Math.floor(this.time * 6 + s.y) & 1], x - 6, y - 11);
      else {
        this.c.drawImage(A.shards[Math.floor(this.time * 6) % 6], x - 6, y - 18);
        if (((this.time * 5) | 0) % 3 === 0) (this.c.fillStyle = '#ffffff'), this.c.fillRect(x + 6 - (((this.time * 5) | 0) % 4) * 4, y - 20 + (((this.time * 7) | 0) % 5) * 3, 2, 2);
      }
    }
    foe(e) {
      const pose = e.state === 'walk' ? (Math.floor(this.time * 7) & 1 ? 'a' : 'b') : e.state;
      const j = e.state === 'warn' && !this.calm ? Math.round(Math.sin(this.time * 70)) : 0;
      this.c.drawImage(A.foe(e.face, pose), this.X(e.x) - 15 + j, this.Y(e.y, e.z) - 22);
    }
    kid(q) {
      const x = this.X(q.x),
        y = this.Y(q.y, q.z);
      const hop = q.state === 'wait' ? Math.abs(Math.sin(this.time * 5 + q.x)) * 3 : 0;
      this.c.drawImage(A.kids[Math.floor(this.time * 8) & 1], x - 6, Math.round(y - 14 - hop));
      if (q.state === 'wait') {
        this.c.fillStyle = '#ffffff';
        this.c.fillRect(x - 1, y - 27, 2, 5);
        this.c.fillRect(x - 1, y - 21, 2, 2);
      }
    }
    runner(g, a) {
      const c = this.c,
        x = this.X(a.x),
        y = this.Y(a.y, a.z),
        v = Math.hypot(a.vx, a.vy);
      const w = (this.walk.get(a) || 0) + (a.ground ? v * 0.0022 : 0);
      this.walk.set(a, w);
      const pose = a.wind || a.slam ? 'wind' : a.stun > 0.05 && !a.ground ? 'dizzy' : !a.ground ? (a.vz > 0 ? 'jump' : 'fall') : v > 14 ? 'run' + (Math.floor(w * 6) % 4) : 'stand';
      if (a.safe > 0 && !a.hung && (this.time * 16) & 1) c.globalAlpha = 0.5;
      const ash = !!a.rival && g.goal.kind === 'duel';
      c.drawImage(A.runner(a.i, a.face, pose, ash), x - 17, y - 28);
      c.globalAlpha = 1;
      if (a.hung) {
        c.strokeStyle = '#d6f6ff';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x + 0.5, y - 13.5, 18, 0, TAU);
        c.stroke();
        c.fillStyle = '#bdf3ff30';
        c.fill();
        c.fillStyle = '#ffffff';
        c.fillRect(x - 10, y - 25, 4, 2);
        c.fillRect(x - 12, y - 23, 2, 4);
      }
      if (ash && Math.random() < 0.3) this.puff(a.x, a.y, a.z + 14, 1, ['#ff9a2a', '#5a4456'], { v: 10, up: 40, pull: -20 });
      if (a.cool && a.human) {
        // the stomp fills up again
        c.fillStyle = '#12041e';
        c.fillRect(x - 8, y + 6, 16, 3);
        c.fillStyle = A.coats[a.i].light;
        c.fillRect(x - 7, y + 7, Math.round(14 * (1 - a.cool / 1.5)), 1);
      }
    }
    big(g, b) {
      const pose = b.state === 'warn' ? 'warn' : b.state === 'charge' ? 'charge' : b.state === 'leap' ? 'leap' : b.state === 'rest' ? 'rest' : 'walk';
      const calm = this.calm,
        j = b.state === 'warn' && !calm ? Math.round(Math.sin(this.time * 60)) : 0,
        bob = b.state === 'walk' && !calm ? Math.round(Math.abs(Math.sin(this.time * 7)) * 2) : 0;
      const x = this.X(b.x),
        y = this.Y(b.y, b.z);
      this.c.drawImage(A.boss(b.kind, pose), x - 36 + j, y - 56 - bob);
      if (b.state === 'fall' || b.state === 'leap') return;
      // the ground still under it, tile by tile; at two it falls
      const n = g.feet(b);
      for (let i = 0; i < 7; i++) {
        this.c.fillStyle = '#12041e';
        this.c.fillRect(x - 21 + i * 6, y - 71, 6, 5);
        this.c.fillStyle = i < n ? (n < 5 ? '#ff6a5a' : i < 2 ? '#7a5a9a' : '#ffd65a') : '#3a2450';
        this.c.fillRect(x - 20 + i * 6, y - 70, 4, 3);
      }
      if (b.state === 'rest')
        for (let i = 0; i < 3; i++) {
          const t = this.time * 3 + (i * TAU) / 3;
          this.c.fillStyle = '#ffe27a';
          this.c.fillRect(Math.round(x + Math.cos(t) * 22), Math.round(y - 50 + Math.sin(t) * 5), 3, 3);
        }
    }
    ball(q) {
      const k = clamp(1 - q.t / q.all, 0, 1),
        c = this.c;
      this.oval(q.x, q.y, q.z, 18, near('#ff5a3a', 0.35 + 0.3 * Math.sin(this.time * 16)), 2);
      this.oval(q.x, q.y, q.z, 18 * k, near('#ff5a3a', 0.4));
      const x = this.X(lean(q.from.x, q.x, k)),
        y = this.Y(lean(q.from.y, q.y, k), lean(q.from.z, q.z, k) + Math.sin(k * Math.PI) * 70);
      c.drawImage(A.seeds[Math.floor(this.time * 14) & 1], x - 8, y - 14, 17, 17);
    }

    // ---------- on top of everything ----------
    loose(dt) {
      const c = this.c;
      for (const p of this.bits) {
        p.t -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vz -= p.pull * dt;
        p.z += p.vz * dt;
        c.globalAlpha = clamp((p.t / p.all) * 1.6, 0, 1);
        c.fillStyle = p.color;
        c.fillRect(this.X(p.x), this.Y(p.y, p.z), p.size, p.size);
      }
      c.globalAlpha = 1;
      this.bits = this.bits.filter((p) => p.t > 0);
      for (const r of this.rings) r.t -= dt;
      this.rings = this.rings.filter((r) => r.t > 0);
      c.font = '12px ArcadePixel, monospace';
      c.textAlign = 'center';
      for (const w of this.words) {
        w.t -= dt;
        const x = this.X(w.x),
          y = this.Y(w.y, w.z) - Math.round((0.9 - w.t) * 18);
        c.fillStyle = '#12041e';
        for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillText(w.text, x + i, y + j);
        c.fillStyle = w.color;
        c.fillText(w.text, x, y);
      }
      this.words = this.words.filter((w) => w.t > 0);
    }
    glyph(ch, x, y, color) {
      this.c.fillStyle = color;
      digits[ch].forEach((row, j) => [...row].forEach((q, i) => q === '#' && this.c.fillRect(x + i, y + j, 1, 1)));
    }
    // Who is who when several play
    tags(g) {
      if (!g.versus) return;
      for (const a of g.runners) {
        if (a.out) continue;
        const x = this.X(a.x),
          y = this.Y(a.y, a.z) - 38,
          color = A.coats[a.i].name;
        if (a.human && this.humans > 1) {
          this.c.fillStyle = '#12041e';
          this.c.fillRect(x - 5, y - 5, 10, 8);
          this.glyph(a.i + 1, x - 4, y - 4, color);
          this.glyph('P', x + 1, y - 4, color);
        } else if (a.human) {
          this.c.fillStyle = '#12041e';
          this.c.fillRect(x - 5, y - 3, 11, 4);
          this.c.fillStyle = color;
          for (let i = 0; i < 4; i++) this.c.fillRect(x - 4 + i, y - 2 + i, 9 - i * 2, 1);
        }
      }
    }
    // An arrow at the rim of the screen towards what is wanted next
    pointer(g, aim) {
      const me = g.runners[0],
        k = g.goal.kind;
      if (g.versus || g.status !== 'play' || me.out) return;
      const near = (list) => list.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
      let to = null;
      this.gate ??= new WeakMap();
      if (!this.gate.has(g)) this.gate.set(g, g.tiles.find((t) => t.type === 'E') || null);
      if (k === 'seeds') to = near(g.items.filter((s) => s.kind === 'seed'));
      else if (k === 'gate' || k === 'race') to = this.gate.get(g);
      else if (k === 'kids') to = near(g.kids.filter((q) => q.state === 'wait')) || this.gate.get(g);
      else if (k === 'drop') to = near([...g.foes]);
      if (!to) return;
      const x = this.X(to.x),
        y = this.Y(to.y, to.z) - 8,
        top = this.top / this.k + 6,
        low = this.h - this.low / this.k - 10;
      if (x > 4 && x < this.w - 4 && y > top - 10 && y < low + 8) return;
      const px = clamp(x, 14, this.w - 14),
        py = clamp(y, top + 8, low - 8),
        a = Math.atan2(y - py, x - px),
        c = this.c,
        n = Math.round(Math.abs(Math.sin(this.time * 5)) * 3);
      c.save();
      c.translate(px, py);
      c.rotate((Math.round(a / (Math.PI / 4)) * Math.PI) / 4);
      for (const [color, o] of [['#12041e', 2], ['#ffe27a', 0]]) {
        c.fillStyle = color;
        for (let i = 0; i < 8 + o; i++) c.fillRect(n - 6 + i, -8 + i - o, 1, (8 - i + o) * 2);
      }
      c.restore();
    }
  }
  window.TileView = View;
})();
