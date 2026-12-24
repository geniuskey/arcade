'use strict';
// Draws the watch on a small canvas; one drawn pixel is one unit of the rules.
(() => {
  const art = window.MeteorArt;
  const { PLANET, SHIELD, ORBIT, ROPE, PANELS, CITIES, turn } = window.Meteor;
  const TAU = Math.PI * 2;
  const glow = { rock: ['#ff9a4a', '#c4502e', '#6a2338'], magma: ['#fff2a8', '#ff8a2e', '#c4302e'], ice: ['#ffffff', '#83c6f2', '#2f66b4'], metal: ['#f2f8ff', '#8a97b8', '#3a4064'], crystal: ['#ffe4ff', '#dc68e6', '#7a1f98'], leech: ['#e8ffb0', '#6fcf3a', '#357a22'] };
  const own = ['#ffffff', '#8ff0ff', '#2f7cff'];
  const tone = { steam: ['#ffffff', '#ffd9a0', '#ff8a5a'], flare: ['#ffffff', '#ff9ae8', '#ff5a2e'], frost: ['#ffffff', '#bfeaff', '#4f95d8'], prism: ['#ffffff', '#ffb0fa', '#ae3cc4'], shards: ['#ffffff', '#bcc8de', '#5d678c'], well: ['#e6ccff', '#a45aff', '#3a1a8a'] };

  class View {
    constructor(canvas, sky, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.sky = sky;
      this.calm = calm; // reduced motion
      this.time = 0;
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth, h = innerHeight;
      // The raiders' orbit always fits across the short side.
      const k = Math.max(1, Math.floor((2 * Math.min(w, h) * dpr) / 375) / 2);
      const W = Math.ceil((w * dpr) / k), H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
      this.scale = k / dpr;
      this.cx = Math.round(W / 2);
      this.cy = Math.round(H * (h > w * 1.2 ? 0.49 : 0.5));
    }
    load(game) {
      this.game = game;
      this.bits = [];
      this.rings = [];
      this.puffs = [];
      this.words = [];
      this.trails = new Map();
      this.shake = this.flash = 0;
      this.kick = { x: 0, y: 0 };
      this.hits = Array(PANELS).fill(0);
      this.fires = Array(CITIES).fill(0);
      this.sky.dataset.sky = game.sky;
      this.fit();
    }
    toWorld(x, y) {
      return { x: x / this.scale - this.cx, y: y / this.scale - this.cy };
    }

    // ---------- effects ----------
    burst(x, y, colors, n, power = 70, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7, v = power * (0.25 + Math.random() * 0.75);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + Math.random() * 0.45, color: colors[i % colors.length], size: Math.random() < 0.4 ? 1 : size });
      }
      if (this.bits.length > 420) this.bits.splice(0, this.bits.length - 420);
    }
    ring(x, y, color, size, last = 0.45, wide = 2) {
      this.rings.push({ x, y, color, size, last, wide, t: 0 });
    }
    // A cloud of round lumps that swell, cool down and vanish
    puff(x, y, r, colors) {
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4, d = r * 0.62 * Math.sqrt(i / 12);
        this.puffs.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: r * (0.42 - i * 0.012), colors, t: -i * 0.022 });
      }
    }
    word(x, y, text, color) {
      this.words.push({ x, y, text, color, t: 0 });
      if (this.words.length > 14) this.words.shift();
    }
    push(x, y, n) {
      if (this.calm) return;
      const d = Math.hypot(x, y) || 1;
      this.kick.x += (x / d) * n;
      this.kick.y += (y / d) * n;
    }
    hear(name, e) {
      const g = this.game;
      if (name === 'grab') {
        this.ring(e.x, e.y, '#8ff0ff', e.r + 9, 0.25);
      } else if (name === 'throw') {
        this.ring(g.sat.x, g.sat.y, '#ffffff', 22, 0.25);
        this.push(-e.vx, -e.vy, 3 + e.power * 4);
        this.burst(e.x, e.y, own, 8, 90);
      } else if (name === 'knock') {
        this.burst(e.x, e.y, ['#ffffff', '#ffe27a', glow[e.el][1]], 12, 130);
        this.ring(e.x, e.y, '#ffffff', 16, 0.2);
        this.shake = Math.max(this.shake, 2);
      } else if (name === 'clang') this.burst(e.x, e.y, ['#ffffff', '#bcc8de'], 7, 110, 1);
      else if (name === 'break') {
        this.burst(e.x, e.y, [art.stuff[e.el]?.[3] || '#6fcf3a', art.stuff[e.el]?.[4] || '#e8ffb0', '#ffffff'], 6 + e.size * 6, 80 + e.size * 20, 1 + e.size);
        this.shake = Math.max(this.shake, e.size);
      } else if (name === 'fade') this.burst(e.x, e.y, own, 4, 30, 1);
      else if (name === 'reaction') {
        const t = tone[e.kind];
        this.puff(e.x, e.y, e.r, t);
        this.burst(e.x, e.y, t, 40, 210, 3);
        for (let i = 0; i < 3; i++) this.ring(e.x, e.y, t[i], e.r * (1 - i * 0.2), 0.4 + i * 0.12, 3);
        this.flash = 0.22;
        this.shake = Math.max(this.shake, 6);
        this.push(e.x, e.y, 5);
      } else if (name === 'blast') this.puff(e.x, e.y, e.r * 0.8, ['#fff2a8', '#ff8a2e', '#c4302e']), this.ring(e.x, e.y, '#ffd84f', e.r, 0.3, 3), this.burst(e.x, e.y, ['#fff2a8', '#ff8a2e', '#c4302e'], 14, e.r * 3);
      else if (name === 'volley') this.burst(e.x, e.y, tone.prism, 10, 120);
      else if (name === 'hit') this.burst(e.x, e.y, ['#ffffff', '#ffd84f'], 9, 120), (this.shake = Math.max(this.shake, e.boss ? 4 : 2));
      else if (name === 'down') {
        this.burst(e.x, e.y, ['#ffffff', '#ffd84f', '#ff7a2e', '#d23a48'], e.boss ? 90 : 26, e.boss ? 230 : 140, 3);
        this.ring(e.x, e.y, '#ffffff', e.r * 2.4, 0.4, 3);
        if (e.boss) this.ring(e.x, e.y, '#ffd84f', 170, 0.9, 4), (this.flash = 0.5), (this.shake = 12);
        else this.shake = Math.max(this.shake, 4);
      } else if (name === 'city') {
        const a = g.cityAngle(e), x = Math.cos(a) * 52, y = Math.sin(a) * 52;
        this.burst(x, y, ['#ffffff', '#ffd84f', '#ff5a2e', '#574b76'], 50, 130, 3);
        this.ring(x, y, '#ff5a7a', 60, 0.6, 3);
        this.shake = 11;
        this.flash = 0.3;
        this.fires[e] = 1;
      } else if (name === 'crater') this.burst(e.x, e.y, ['#ff8a2e', '#6e4a52'], 18, 80), (this.shake = 4);
      else if (name === 'dent' || name === 'panel') {
        this.hits[e.i] = 1;
        this.burst(e.x, e.y, name === 'panel' ? ['#ffffff', '#8ff0ff', '#36b8ff'] : ['#ffffff', '#5ef0d0'], name === 'panel' ? 26 : 12, 110);
        this.shake = Math.max(this.shake, name === 'panel' ? 5 : 2);
        this.push(-e.x, -e.y, 3);
      } else if (name === 'warp') for (const o of [e.from, e.to]) this.ring(o.x, o.y, '#c06aff', 30, 0.35), this.burst(o.x, o.y, ['#c06aff', '#7ff0ff'], 12, 90);
      else if (name === 'pulse') {
        for (let i = 0; i < 3; i++) this.ring(0, 0, own[i], 210 - i * 26, 0.6 + i * 0.1, 4);
        this.flash = 0.25;
        this.shake = 6;
      } else if (name === 'bank') this.burst(e.x, e.y, ['#ffffff', '#c9c3e0'], 10, 90), this.word(e.x, e.y - 12, '달 튕기기!', '#ffffff');
      else if (name === 'comet') this.shake = Math.max(this.shake, 3);
      else if (name === 'coat') this.burst(e.x, e.y, ['#ffffff', '#83c6f2'], 6, 50, 1);
      else if (name === 'mend') this.hits[e] = 1;
      else if (name === 'launch' || name === 'shot') this.burst(e.x, e.y, ['#ffd84f', '#ff7a2e'], 5, 50);
      else if (name === 'drain') this.burst(e.x, e.y, ['#ff5a7a'], 8, 50);
      else if (name === 'ore' && e.n > 1) this.word(e.x, e.y, '+' + Math.round(e.n * (1 + g.up('trade') * 0.5)), '#ffd84f');
      else if (name === 'boss') this.shake = 8;
    }

    // ---------- pieces ----------
    put(s, x, y) {
      this.c.drawImage(s.canvas, Math.round(this.ox + x - s.w / 2), Math.round(this.oy + y - s.h / 2));
    }
    spin(s, x, y, a, k = 1) {
      const c = this.c;
      c.save();
      c.translate(Math.round(this.ox + x), Math.round(this.oy + y));
      c.rotate(a);
      if (k !== 1) c.scale(k, k);
      c.drawImage(s.canvas, -Math.floor(s.w / 2), -Math.floor(s.h / 2));
      c.restore();
    }
    dot(x, y, color, s = 1) {
      this.c.fillStyle = color;
      this.c.fillRect(Math.round(this.ox + x - s / 2), Math.round(this.oy + y - s / 2), s, s);
    }
    circle(x, y, r, color, s = 1, gap = 0, turned = 0) {
      const n = Math.max(8, Math.round((r * TAU) / (gap || Math.max(1, s * 0.8))));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + turned;
        this.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, color, s);
      }
    }
    line(x0, y0, x1, y1, color, s = 1, gap = 1, from = 0) {
      const d = Math.hypot(x1 - x0, y1 - y0) || 1;
      for (let i = from; i < d; i += gap) this.dot(x0 + ((x1 - x0) * i) / d, y0 + ((y1 - y0) * i) / d, color, s);
    }
    trail(b, colors, n) {
      const v = Math.hypot(b.vx, b.vy) || 1,
        ux = -b.vx / v, uy = -b.vy / v;
      for (let i = 0; i < n; i++) {
        // From the tip of the tail up to the stone, so that the hot end lies on top
        const f = 1 - i / n,
          w = (1 - f) * b.r,
          d = b.r * 0.4 + f * n * 2.6,
          s = Math.max(1, Math.round((1 - f * 0.9) * b.r * 0.6));
        this.c.globalAlpha = 1 - f * 0.7;
        for (let k = -1; k < 2; k++) {
          const o = k * w * 0.62 + Math.sin(this.time * 19 + i * 2.7 + k * 2 + b.turn * 5) * (1 + w * 0.22),
            back = k ? b.r * 0.35 : 0;
          this.dot(b.x + ux * (d - back) - uy * o, b.y + uy * (d - back) + ux * o, colors[f < (k ? 0.12 : 0.36) ? 0 : f < 0.66 ? 1 : 2], s);
        }
      }
      this.c.globalAlpha = 1;
    }

    draw(dt) {
      const g = this.game, c = this.c;
      this.fit();
      this.time += dt;
      const t = this.time;
      this.shake = Math.max(0, this.shake - dt * 22);
      this.flash = Math.max(0, this.flash - dt);
      this.kick.x *= Math.max(0, 1 - dt * 9);
      this.kick.y *= Math.max(0, 1 - dt * 9);
      const q = this.calm ? 0 : this.shake;
      this.ox = this.cx + this.kick.x + (Math.random() - 0.5) * q;
      this.oy = this.cy + this.kick.y + (Math.random() - 0.5) * q;
      this.sky.style.transform = `translate(${this.kick.x * 1.5}px,${this.kick.y * 1.5}px)`;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, this.W, this.H);

      this.heavens(g, t);
      this.home(g, t, dt);
      for (const w of g.wells) {
        for (let i = 0; i < 5; i++) this.circle(w.x, w.y, ((i * 22 - t * 90) % w.r + w.r) % w.r, i % 2 ? '#a45aff' : '#5a2fd8', 2, 7, t * 2 + i);
        this.circle(w.x, w.y, 5, '#ffffff', 3);
      }
      this.hands(g, t);
      for (const b of g.rocks) this.rock(b, g, t);
      for (const s of [...g.ships].sort((a, b) => (a.boss ? 1 : 0) - (b.boss ? 1 : 0))) this.ship(s, g, t);
      for (const b of g.shots) this.dot(b.x, b.y, '#ff5a7a', 5), this.dot(b.x, b.y, '#ffffff', 3);
      for (const b of g.bolts) {
        for (let i = 1; i < 6; i++) this.dot(b.x - Math.cos(b.a) * i * 3, b.y - Math.sin(b.a) * i * 3, i < 3 ? '#ffb0fa' : '#ae3cc4', 3 - (i >> 1));
        this.dot(b.x, b.y, '#ffffff', 4);
      }
      this.sparks(dt);
      this.edges(g, t);
      if (this.flash && !this.calm) {
        c.globalAlpha = Math.min(0.5, this.flash);
        c.fillStyle = '#e6f6ff';
        c.fillRect(0, 0, this.W, this.H);
        c.globalAlpha = 1;
      }
    }
    heavens(g, t) {
      for (let i = 0; i < 46; i++) {
        const x = art.hash(i, 1) * this.W, y = art.hash(i, 2) * this.H, tw = Math.sin(t * (1 + art.hash(i, 3) * 2) + i);
        this.c.fillStyle = tw > 0.7 ? '#ffffff' : '#7f86d8';
        if (tw > -0.4) this.c.fillRect(x | 0, y | 0, 1, 1);
      }
      if (g.sky === 'ring')
        for (let i = 0; i < 260; i++) {
          const a = art.hash(i, 5) * TAU + t * 0.05, r = 128 + art.hash(i, 6) * 15;
          this.dot(Math.cos(a) * r, Math.sin(a) * r, ['#4f95d8', '#2f66b4', '#83c6f2'][i % 3], i % 7 ? 1 : 2);
        }
      if (g.gates.length) {
        this.circle(0, 0, 146, '#6a2fd8', 1, 9, t * 0.1);
        g.gates.forEach((p, i) => this.put(art.gate[Math.floor(t * 9 + i * 4) % 8], p.x, p.y));
      }
      if (g.moon) {
        this.circle(0, 0, 152, '#5b5794', 1, 11);
        this.put(art.moon, g.moon.x, g.moon.y);
      }
      if (g.comet) {
        // Where the comet is about to pass
        const o = g.comet, v = Math.hypot(o.vx, o.vy);
        for (let i = 0; i < 660; i += 14) {
          const f = (i + t * 160) % 660;
          this.dot(o.x + (o.vx / v) * f, o.y + (o.vy / v) * f, glow[o.el][1], 3);
        }
      }
    }
    home(g, t, dt) {
      this.put(art.home, 0, 0);
      this.c.globalAlpha = 0.85;
      this.spin(art.clouds, 0, 0, t * 0.03);
      this.c.globalAlpha = 1;
      for (let i = 0; i < CITIES; i++) {
        const a = g.cityAngle(i), x = Math.cos(a) * (PLANET + 6), y = Math.sin(a) * (PLANET + 6);
        this.spin(g.cities[i] ? art.cities[i] : art.ruin, x, y, a + Math.PI / 2);
        if (!g.cities[i] && Math.random() < dt * 9) this.bits.push({ x, y, vx: Math.cos(a) * 16 + (Math.random() - 0.5) * 8, vy: Math.sin(a) * 16 + (Math.random() - 0.5) * 8, life: 0.9, color: Math.random() < 0.3 ? '#ff7a2e' : '#574b76', size: 2 });
      }
      this.put(art.tower, 0, -4);
      if (Math.sin(t * 3) > 0) this.dot(0, -6, '#ffffff', 7);
      // The shield: brighter where it was just struck
      for (let i = 0; i < PANELS; i++) {
        const n = Math.min(3, g.panels[i]);
        this.hits[i] = Math.max(0, this.hits[i] - dt * 3);
        this.c.globalAlpha = n ? 0.86 + Math.sin(t * 2 + i) * 0.1 : 0.5 + Math.sin(t * 9) * 0.4;
        this.put(art.panel[n][i], 0, 0);
        if (this.hits[i] > 0) {
          this.c.globalCompositeOperation = 'lighter';
          this.c.globalAlpha = this.hits[i];
          this.put(art.panel[n][i], 0, 0);
          this.put(art.panel[n][i], 0, 0);
          this.c.globalCompositeOperation = 'source-over';
        }
        this.c.globalAlpha = 1;
      }
    }
    hands(g, t) {
      const s = g.sat;
      this.circle(0, 0, ORBIT, '#4a6ac0', 1, 7);
      if (g.holding && !g.held.length) this.circle(s.x, s.y, g.reach, '#54deff', 1, 6, t * 2);
      if (g.held.length) {
        const a = g.direction(), power = g.held[0].power;
        // The longer the swing, the longer and brighter the line of the throw
        const far = 70 + power * 170;
        for (let i = 30; i < far; i += 8) {
          const f = i + ((t * 60) % 8);
          this.dot(s.x + Math.cos(a) * f, s.y + Math.sin(a) * f, power >= 1 ? '#ffe27a' : '#8ff0ff', i > far - 26 ? 3 : 2);
        }
        for (const b of g.held) {
          for (let i = 0; i <= 12; i++) {
            const f = i / 12, w = Math.sin(f * 9 - t * 24) * 2.4 * Math.sin(f * Math.PI), dx = b.x - s.x, dy = b.y - s.y, d = Math.hypot(dx, dy) || 1;
            this.dot(s.x + dx * f - (dy / d) * w, s.y + dy * f + (dx / d) * w, i % 2 ? '#8ff0ff' : '#ffffff', 2);
          }
        }
        this.circle(s.x, s.y, ROPE + 8, power >= 1 ? '#ffe27a' : '#2f7cff', 1, 5, t * 5);
      }
      if (g.keys && g.target && g.status === 'play') {
        const o = g.target, r = o.r + 7 + Math.sin(t * 8) * 1.5;
        for (let i = 0; i < 4; i++) {
          const a = t * 1.6 + (i * TAU) / 4;
          for (let k = -2; k <= 2; k++) this.dot(o.x + Math.cos(a + k * 0.1) * r, o.y + Math.sin(a + k * 0.1) * r, '#ffe27a', 2);
        }
      }
      this.spin(art.satellite, s.x, s.y, s.a + Math.PI / 2);
    }
    rock(b, g, t) {
      b.show = (b.show ?? b.turn) + (b.held ? 0.12 : b.cold > 0 ? 0 : b.mine ? 0.09 : 0.018);
      if (b.latched === undefined && !b.idle && !b.held && !(b.cold > 0)) this.trail(b, b.mine ? own : glow[b.el], b.comet ? 34 : b.mine ? 10 + b.size * 3 : 6 + b.size * 5);
      if (b.idle) return this.put(art.rock(b.el, b.size, b.show), b.x, b.y);
      if (b.el === 'leech') {
        const wiggle = b.latched !== undefined ? Math.sin(t * 20) * 0.2 : 0;
        this.spin(art.rock('leech', 1, t * 8), b.x, b.y, Math.atan2(b.y, b.x) + Math.PI / 2 + wiggle);
      } else this.put(art.rock(b.el, b.size, b.show), b.x, b.y);
      if (b.cold > 0) this.circle(b.x, b.y, b.r + 2, '#bfeaff', 2, 5);
      else if (b.mine || b.held) this.circle(b.x, b.y, b.r + 2, b.mine && b.life < 0.5 ? '#2f7cff' : '#8ff0ff', 1, 3, t * 4);
      // A cracked big one
      else if (b.hp < b.size) this.line(b.x - b.r * 0.5, b.y - b.r * 0.4, b.x + b.r * 0.3, b.y + b.r * 0.5, '#fff2a8', 1);
    }
    ship(s, g, t) {
      const id = s.kind === 'part' ? (s.look === 'tail' ? 'tail' + (13 - (s.tail - 1)) : s.look) : s.kind === 'twins' ? (s === g.boss ? 'twinA' : 'twinB') : s.kind;
      if (s.kind === 'twins') s.face = s.face || id;
      const pic = art.ship(s.face || id, s.hurt > 0.06);
      const h = s.host,
        a = h ? Math.atan2(h.y - s.y, h.x - s.x) : s.way ? Math.atan2(s.way.y, s.way.x) : Math.atan2(-s.y, -s.x);
      const bob = h ? 0 : Math.sin(t * 3 + s.plate) * 1.5;
      // Bosses with a face stay upright, so that they can be read; the drill points at the planet.
      if (s.boss && s.kind !== 'mole') this.put(pic, s.x, s.y + bob);
      else this.spin(pic, s.x, s.y + bob, a + (h && s.look !== 'tail' ? Math.PI / 2 : -Math.PI / 2));
      if (s.kind === 'guard') for (let i = -7; i <= 7; i++) this.dot(s.x + Math.cos(s.plate + i * 0.2) * 17, s.y + Math.sin(s.plate + i * 0.2) * 17, Math.abs(i) < 6 ? '#ffe27a' : '#e0a23c', 3);
      if (s.cold > 0) this.circle(s.x, s.y, s.r + 5, '#bfeaff', 2, 5);
      if (!s.boss && !h && s.hp < s.max) {
        for (let i = 0; i < s.max; i++) this.dot(s.x - s.max * 2.5 + i * 5 + 2, s.y - s.r - 9, i < s.hp ? '#ff5a7a' : '#3a2050', 4);
      }
    }
    sparks(dt) {
      const c = this.c;
      for (const p of this.puffs) {
        p.t += dt * 2.6;
        if (p.t < 0 || p.t > 1) continue;
        const r = p.r * Math.min(1, 0.4 + p.t * 2.4) * (1 - Math.max(0, p.t - 0.5) * 1.5);
        c.fillStyle = p.colors[Math.min(2, Math.floor(p.t * 3.4))];
        c.globalAlpha = 0.85 - p.t * 0.45;
        // Rows of pixels rather than an arc, to keep a hard edge
        for (let y = -Math.floor(r); y <= r; y += 2) {
          const w = Math.round(Math.sqrt(Math.max(0, r * r - y * y)));
          c.fillRect(Math.round(this.ox + p.x - w), Math.round(this.oy + p.y + y), w * 2, 2);
        }
      }
      this.puffs = this.puffs.filter((p) => p.t < 1);
      c.globalAlpha = 1;
      for (const r of this.rings) {
        r.t += dt / r.last;
        if (r.t < 1) (c.globalAlpha = Math.min(1, 1.6 - r.t * 1.6)), this.circle(r.x, r.y, r.size * (1 - (1 - r.t) ** 3), r.color, r.wide);
      }
      this.rings = this.rings.filter((r) => r.t < 1);
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 1 - dt * 2;
        b.vy *= 1 - dt * 2;
        c.globalAlpha = Math.max(0, Math.min(1, b.life * 4));
        this.dot(b.x, b.y, b.color, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0);
      c.font = '10px ArcadePixel, monospace';
      c.textAlign = 'center';
      for (const w of this.words) {
        w.t += dt;
        c.globalAlpha = Math.max(0, Math.min(1, 3 - w.t * 3));
        const x = Math.round(this.ox + w.x), y = Math.round(this.oy + w.y - w.t * 22);
        c.fillStyle = '#150a30';
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.fillText(w.text, x + dx, y + dy);
        c.fillStyle = w.color;
        c.fillText(w.text, x, y);
      }
      this.words = this.words.filter((w) => w.t < 1);
      c.globalAlpha = 1;
    }
    // Arrows on the rim for what cannot be seen yet
    edges(g, t) {
      const inset = 9;
      const mark = (o, color, s) => {
        const x = this.ox + o.x, y = this.oy + o.y;
        if (x > -o.r && y > -o.r && x < this.W + o.r && y < this.H + o.r) return;
        const k = Math.min((this.W / 2 - inset) / Math.abs(o.x || 1), (this.cy - inset) / Math.abs(o.y || 1)),
          a = Math.atan2(o.y, o.x);
        for (let i = 0; i < 5; i++) for (let j = -i; j <= i; j++) this.dot(o.x * k - Math.cos(a) * i * s - Math.sin(a) * j * s, o.y * k - Math.sin(a) * i * s + Math.cos(a) * j * s, color, s + 1);
      };
      for (const b of g.rocks) if (!b.mine && !b.held && !b.idle) mark(b, glow[b.el][1], b.size > 2 ? 2 : 1);
      if (Math.sin(t * 12) > -0.3) for (const s of g.ships) if (s.kind !== 'part') mark(s, '#ff5a7a', 2);
    }
  }
  window.MeteorView = View;
})();
