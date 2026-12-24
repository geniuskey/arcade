'use strict';
// Draws the flight on a small canvas: painted sky, far cliffs, canyon, everything that flies.
(() => {
  const art = window.NebulaArt;
  const { HIGH, SPARK } = window.Nebula;
  const TAU = Math.PI * 2;
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const tones = ['#e8a0ff', '#ffd0a0', '#ffb05a', '#d8f4ff', '#ff90a0', '#ffd86a'];
  const veil = { observatory: 0.46, galaxy: 0.2, factory: 0.58, sky: 0.5, crater: 0.6 };

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm; // reduced motion
      this.time = 0;
      this.skies = {};
      this.ships = {};
      this.isles = new Map();
    }
    // The field is 216 high. Tall screens keep it at the top and leave the thumb the rest.
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight,
        tall = h > w;
      // Whole pixels look best, unless they would leave wide empty bars.
      const most = Math.min((h * dpr) / HIGH, (w * dpr) / (tall ? 235 : 320)),
        whole = Math.floor(most),
        k = whole / most > (tall ? 0.96 : 0.84) ? whole : most;
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
        this.canvas.style.width = (W * k) / dpr + 'px';
        this.canvas.style.height = (H * k) / dpr + 'px';
      }
      this.wide = Math.min(W, 510);
      this.ox = Math.floor((W - this.wide) / 2);
      this.oy = tall ? Math.min(Math.round((96 * dpr) / k), H - HIGH) : Math.max(0, Math.floor((H - HIGH) / 2));
      this.scale = k / dpr; // css pixels to one drawn pixel
      if (this.game) this.game.wide = this.wide;
      const root = document.documentElement.style;
      root.setProperty('--field-top', this.oy * this.scale + 'px');
      root.setProperty('--field-end', (this.oy + HIGH) * this.scale + 'px');
    }
    sky(name) {
      if (this.skies[name]) return this.skies[name];
      const img = new Image(),
        s = (this.skies[name] = { ready: false });
      img.src = `../assets/arcade/${name}.webp`;
      img.onload = () => {
        const w = Math.round((img.width / img.height) * 236);
        // The picture and its mirror image, so that it can roll on for ever.
        const p = art.paper(w * 2, 236);
        p.c.drawImage(img, 0, 0, w, 236);
        p.c.translate(w * 2, 0);
        p.c.scale(-1, 1);
        p.c.drawImage(img, 0, 0, w, 236);
        p.c.setTransform(1, 0, 0, 1, 0, 0);
        p.c.fillStyle = `rgba(10,5,32,${veil[name]})`;
        p.c.fillRect(0, 0, w * 2, 236);
        Object.assign(s, { ready: true, p });
      };
      return s;
    }
    load(game) {
      this.game = game;
      this.look = game.mode === 'rush' ? Math.min(4, game.index >> 1) : Math.min(4, game.index);
      this.bits = [];
      this.rings = [];
      this.trail = [];
      this.shake = this.flash = this.freeze = 0;
      this.end = null;
      this.isles.clear();
      this.fit();
      this.sky(game.stage.sky);
    }
    burst(x, y, color, n, power = 60, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          v = power * (0.25 + Math.random() * 0.75);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.4, color: Array.isArray(color) ? color[i % color.length] : color, size: Math.random() < 0.4 ? 1 : size });
      }
    }
    ring(x, y, color, size = 30) {
      this.rings.push({ x, y, color, size, t: 0 });
    }
    blast(x, y, r) {
      this.burst(x, y, ['#ffffff', '#ffe48a', '#ff9a3c', '#ff4a5a'], 10 + r, 50 + r * 5, r > 10 ? 4 : 3);
      this.ring(x, y, '#ffe48a', r * 2.4);
    }
    hear(name, data) {
      const g = this.game,
        p = g.ship;
      if (name === 'graze') {
        for (let i = 0; i < 3; i++) this.bits.push({ x: data.x, y: data.y, vx: (p.x - data.x) * 4 + (Math.random() - 0.5) * 40, vy: (p.y - data.y) * 4 + (Math.random() - 0.5) * 40, life: 0.25, color: '#8dfff0', size: 2 });
      } else if (name === 'kill') this.blast(data.x, data.y, data.r);
      else if (name === 'eat') this.burst(data.x, data.y, ['#ffffff', '#ffd45c'], 3, 60);
      else if (name === 'block') this.burst(data.x, data.y, '#c8e8ff', 2, 50, 1);
      else if (name === 'chipwall') this.burst(data.x, data.y, tones[this.look], 2, 36, 1);
      else if (name === 'part') this.blast(data.x, data.y, 26), (this.shake = 7);
      else if (name === 'fall') (this.shake = 9), (this.flash = 0.5);
      else if (name === 'burn') this.ring(p.x, p.y, '#ffffff', 60), this.ring(p.x, p.y, '#ff9a3c', 100), (this.flash = 0.22), (this.shake = 4);
      else if (name === 'burnt') this.ring(p.x, p.y, '#ff9a3c', 30);
      else if (name === 'hurt') this.blast(p.x, p.y, 14), this.ring(p.x, p.y, '#ff4760', 90), (this.shake = 9), (this.flash = 0.3);
      else if (name === 'bolt') (this.flash = 0.35), (this.shake = Math.max(4, this.shake));
      else if (name === 'beam') this.shake = Math.max(3, this.shake);
      else if (name === 'open') this.blast(data.x, data.y, 20);
      else if (name === 'core') this.burst(p.x, p.y, ['#ffffff', '#ffd23c'], 40, 150, 3), this.ring(p.x, p.y, '#ffd23c', 110), (this.flash = 0.4);
      else if (name === 'full') this.ring(p.x, p.y, '#8dfff0', 40);
      else if (name === 'over') (this.end = 'over'), this.blast(p.x, p.y, 30);
      else if (name === 'clear' || name === 'supply') this.end = 'away';
    }

    put(s, x, y) {
      this.c.drawImage(s.canvas, Math.round(x - s.w / 2), Math.round(y - s.h / 2));
    }
    draw(dt) {
      this.fit();
      const { c, W, H, game: g } = this;
      this.time += dt;
      const t = this.time;
      this.shake *= Math.exp(-dt * 7);
      this.flash *= Math.exp(-dt * 6);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.fillStyle = '#080418';
      c.fillRect(0, 0, W, H);
      if (H > HIGH * 1.4) this.around(g);
      c.save();
      c.beginPath();
      c.rect(this.ox, this.oy, this.wide, HIGH);
      c.clip();
      const quake = this.calm || this.shake < 0.4 ? 0 : this.shake;
      c.translate(this.ox + Math.round((Math.random() - 0.5) * quake * 2), this.oy + Math.round((Math.random() - 0.5) * quake * 2));
      this.back(g, t);
      this.land(g, t);
      if (g.seal) this.seal(g, t);
      if (g.boss) this.boss(g.boss, t);
      for (const f of g.foes) this.foe(f, t);
      this.lines(g, t);
      this.waves(dt);
      this.guns(g);
      this.ship(g, dt, t);
      this.effects(dt);
      this.fire(g, t);
      if (g.gem) this.put(art.core, g.gem.x, g.gem.y + Math.sin(t * 6) * 2);
      if (this.flash > 0.02) {
        c.fillStyle = `rgba(255,255,255,${(this.flash * (this.calm ? 0.15 : 0.7)).toFixed(3)})`;
        c.fillRect(-20, -20, this.wide + 40, HIGH + 40);
      }
      c.restore();
      if (H > HIGH + 2) {
        c.fillStyle = '#3a2a68';
        c.fillRect(this.ox, this.oy - 1, this.wide, 1);
        c.fillRect(this.ox, this.oy + HIGH, this.wide, 1);
      }
    }
    // Tall screens: the same sky, large and dim, behind the readouts and the thumb.
    around(g) {
      const c = this.c,
        s = this.sky(g.stage.sky);
      if (!s.ready) return;
      const k = this.H / s.p.h;
      c.drawImage(s.p.canvas, -((g.fly * 0.03) % (s.p.w * k - this.W)), 0, s.p.w * k, this.H);
      c.fillStyle = 'rgba(8,4,24,0.66)';
      c.fillRect(0, 0, this.W, this.H);
    }
    back(g, t) {
      const c = this.c,
        s = this.sky(g.stage.sky),
        fly = g.fly;
      if (s.ready) {
        const x = (fly * 0.06) % s.p.w;
        for (let k = -x; k < this.wide; k += s.p.w) c.drawImage(s.p.canvas, Math.round(k), -10);
      }
      // stars or snow rushing by, longer while the burner is lit
      for (let i = 0; i < 60; i++) {
        const deep = 0.25 + hash(i + 40) * 0.9,
          x = this.wide - ((hash(i) * this.wide + fly * deep) % (this.wide + 40)),
          long = Math.max(1, Math.round(deep * (g.burn ? 22 : 3)));
        c.globalAlpha = 0.2 + deep * 0.4;
        c.fillStyle = i % 4 ? '#ffffff' : tones[this.look];
        c.fillRect(Math.round(x), Math.round(hash(i + 90) * HIGH + g.wind * deep * 0.1), long, 1);
      }
      c.globalAlpha = 1;
      if (g.wind) {
        c.fillStyle = '#e8f8ff';
        for (let i = 0; i < 26; i++) {
          const y = (((hash(i + 7) * 260 + t * g.wind * (3 + hash(i) * 2)) % 260) + 260) % 260;
          c.globalAlpha = Math.min(0.5, Math.abs(g.wind) / 70);
          c.fillRect(Math.round(this.wide - ((hash(i + 3) * this.wide + fly * 1.3) % this.wide)), Math.round(y - 20), 1, 5 + Math.round(Math.abs(g.wind) / 5));
        }
        c.globalAlpha = 1;
      }
      // far cliffs
      const l = art.lands[this.look];
      if (g.stage.end)
        for (const [speed, tone, low, alpha] of [[0.25, l.deep[2], 26, 0.5], [0.5, l.deep[3], 14, 0.72]]) {
          c.fillStyle = tone;
          c.globalAlpha = alpha;
          for (let x = 0; x < this.wide; x += 2) {
            const u = x + g.s * speed;
            const h = low + (Math.sin(u * 0.021) + Math.sin(u * 0.052 + 2) * 0.7 + Math.abs(Math.sin(u * 0.09)) * 0.9 + 1.2) * 11;
            c.fillRect(x, 0, 2, Math.round(h * 0.8));
            c.fillRect(x, Math.round(HIGH - h), 2, HIGH);
          }
        }
      c.globalAlpha = 1;
    }
    land(g, t) {
      const { c, wide } = this,
        l = art.lands[this.look],
        s = g.s,
        S = Math.round(s);
      if (!g.stage.end) return;
      const heights = [];
      for (let x = -1; x <= wide + 1; x += 2) heights.push(g.land(x));
      // sprouts first, so that their feet are inside the rock
      if (l.spikes.length)
        for (let i = Math.floor((s - 20) / 11); i * 11 < s + wide + 20; i++) {
          const x = i * 11 + hash(i) * 6 - s,
            [a, b] = g.land(x),
            q = l.spikes[Math.floor(hash(i + 5) * 6)];
          if (hash(i + 77) > 0.7) continue;
          if (hash(i + 9) < 0.5) c.drawImage(q.canvas, Math.round(x - q.w / 2), Math.round(b - q.h + 5));
          else {
            c.save();
            c.translate(Math.round(x), Math.round(a - 5));
            c.scale(1, -1);
            c.drawImage(q.canvas, -(q.w >> 1), -q.h);
            c.restore();
          }
        }
      heights.forEach(([a, b], i) => {
        const x = i * 2 - 1,
          u = (((S + x) % 256) + 256) % 256;
        a = Math.round(a);
        b = Math.round(b);
        if (a > 0) {
          c.drawImage(l.tile.canvas, u, 0, 2, a, x, 0, 2, a);
          c.fillStyle = l.edge[2];
          c.fillRect(x, a - 5, 2, 3);
          c.fillStyle = l.edge[1];
          c.fillRect(x, a - 2, 2, 2);
        }
        if (b < HIGH) {
          c.drawImage(l.tile.canvas, u, 20, 2, HIGH - b, x, b, 2, HIGH - b);
          c.fillStyle = l.edge[0];
          c.fillRect(x, b, 2, 1);
          c.fillStyle = l.edge[1];
          c.fillRect(x, b + 1, 2, 2);
          c.fillStyle = l.edge[2];
          c.fillRect(x, b + 3, 2, 3);
        }
      });
      for (const o of g.isles) {
        const x = o.x - s;
        if (x < -80 || x > wide + 80) continue;
        if (!this.isles.has(o)) this.isles.set(o, art.isle(o, this.look));
        this.put(this.isles.get(o), x, o.y);
      }
      for (const p of g.press) {
        const x = Math.round(p.x - s);
        if (x < -40 || x > wide + 40) continue;
        const [a, b] = g.land(x),
          len = Math.round(p.reach * p.out),
          left = x - (p.w >> 1);
        const y = p.side < 0 ? Math.round(a) : Math.round(b) - len;
        if (p.kind === 'press') {
          c.drawImage(art.lands[2].tile.canvas, 0, 0, p.w, len, left, y, p.w, len);
          c.fillStyle = '#6a5a64';
          c.fillRect(left, y, 2, len);
          c.fillStyle = '#19141e';
          c.fillRect(left + p.w - 2, y, 2, len);
          const tip = p.side < 0 ? y + len - 7 : y;
          for (let i = 0; i < p.w; i += 4) {
            c.fillStyle = (i / 4) % 2 ? '#2a222e' : '#ffc23c';
            c.fillRect(left + i, tip, 4, 7);
          }
          if (p.warn && Math.floor(t * 12) % 2) {
            c.fillStyle = '#ff4a3a';
            c.fillRect(left, tip + (p.side < 0 ? 7 : -2), p.w, 2);
          }
        } else {
          for (let i = 0; i < len; i += 3) {
            const w = p.w * (0.55 + 0.45 * Math.sin((i / len) * 2.6 + 0.4)) + Math.sin(t * 30 + i) * 2,
              yy = p.side < 0 ? y + i : y + len - i;
            [['#d8381e', 1], ['#ff8a2c', 0.72], ['#ffe48a', 0.4]].forEach(([color, k]) => {
              c.fillStyle = color;
              c.fillRect(Math.round(x - (w * k) / 2), yy, Math.round(w * k), 3);
            });
          }
          c.fillStyle = '#8a7a84';
          c.fillRect(left - 3, p.side < 0 ? y - 2 : y + len - 4, p.w + 6, 6);
          if (p.warn) {
            c.fillStyle = Math.floor(t * 14) % 2 ? '#ffd23c' : '#ff5a2a';
            c.fillRect(left, p.side < 0 ? y + 3 : y + len - 6, p.w, 3);
          }
        }
      }
    }
    seal(g, t) {
      const c = this.c,
        x = g.seal.x - g.s,
        y = g.seal.y;
      if (x > this.wide + 30) return;
      c.globalAlpha = 0.3 + 0.2 * Math.sin(t * 4);
      c.fillStyle = '#ffd23c';
      c.beginPath();
      c.arc(x, y, 19, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      if (g.seal.y < 100) {
        c.save();
        c.translate(Math.round(x), Math.round(y));
        c.scale(1, -1);
        c.drawImage(art.seal.canvas, -16, -16);
        c.restore();
      } else this.put(art.seal, x, y);
    }
    foe(f, t) {
      const c = this.c,
        set = art.sets[this.look];
      let s = f.kind === 'rock' ? set.rock[Math.floor(f.seed) % 2] : set[f.kind];
      if (f.hurt) s = s.lit;
      if (f.kind === 'snake') for (const [x, y] of this.game.coils(f).reverse()) this.put(set.coil, x, y);
      const spin = { rock: 0.7, chip: 2, spin: 2.4, mine: 0.9 }[f.kind];
      if (spin || (f.kind === 'turret' && f.side < 0)) {
        c.save();
        c.translate(Math.round(f.x), Math.round(f.y));
        if (spin) c.rotate(Math.round((f.t * spin + f.seed) * 8) / 8);
        else c.scale(1, -1);
        c.drawImage(s.canvas, -(s.w >> 1), -(s.h >> 1));
        c.restore();
      } else this.put(s, f.x, f.y);
      if (f.warn && Math.floor(t * 16) % 2) {
        c.fillStyle = '#ff5a5a';
        for (let x = f.x - 22; x > 0; x -= 9) c.fillRect(Math.round(x), Math.round(f.y), 5, 1);
      }
    }
    boss(b, t) {
      const c = this.c,
        set = art.boss[b.kind],
        g = this.game;
      if (b.dying && Math.random() < 0.5) this.blast(b.x + (Math.random() - 0.5) * 90, b.y + (Math.random() - 0.5) * 90, 8 + Math.random() * 14);
      const jolt = b.dying ? Math.round(Math.sin(t * 70) * 2) : 0;
      if (b.body) [...b.body].reverse().forEach((s) => this.put(set.body, s.x + jolt, s.y));
      if (set.hull) c.drawImage(set.hull.canvas, Math.round(b.x - set.at[0]) + jolt, Math.round(b.y - set.at[1]));
      const guarded = (p) => p.shut || p.after.some((n) => b.parts.some((q) => q.name === n && !q.dead));
      if (b.kind === 'whale') this.put(set.mouth, b.x - 30, b.y + 8);
      if (b.pull) {
        c.fillStyle = '#c8e8ff';
        for (let i = 0; i < 24; i++) {
          const u = (hash(i) + t * 1.4) % 1,
            x = b.x - 40 - (1 - u) * 190,
            y = b.y + 8 + (hash(i + 8) - 0.5) * 190 * (1 - u);
          c.globalAlpha = u * 0.8;
          c.fillRect(Math.round(x), Math.round(y), 6, 1);
        }
        c.globalAlpha = 1;
      }
      for (const p of b.parts) {
        let s = set[p.name];
        if (p.dead && (b.kind === 'heart' || b.kind === 'whale' || b.kind === 'dragon') && p.name !== 'core') continue;
        if (p.shut && b.kind === 'whale') {
          c.fillStyle = '#2e3064';
          c.fillRect(Math.round(p.x - 18), Math.round(p.y - 3), 34, 6);
          c.fillStyle = '#ffffff';
          for (let i = 0; i < 8; i++) c.fillRect(Math.round(p.x - 17 + i * 4), Math.round(p.y - 2 + (i % 2) * 2), 3, 2);
          continue;
        }
        if (p.dead) s = s.dead;
        else if (p.hurt) s = s.lit;
        else if (guarded(p)) s = s.shut;
        this.put(s, p.x + jolt, p.y + (p.name === 'core' && b.beat ? (b.beat - 1) * -30 : 0));
        // The part that can be hurt wears a turning mark.
        if (!p.dead && !guarded(p) && !b.dying) {
          c.fillStyle = '#ffffff';
          for (let i = 0; i < 4; i++) {
            const a = t * 1.8 + (i * TAU) / 4;
            c.fillRect(Math.round(p.x + Math.cos(a) * (p.r + 5)), Math.round(p.y + Math.sin(a) * (p.r + 5)), 2, 2);
          }
        }
      }
      if (b.kind === 'rival') {
        const hot = b.fire;
        for (let i = 0; i < (hot ? 26 : 9); i++) {
          c.fillStyle = ['#ffffff', '#ff8af2', '#c040e0'][i % 3];
          c.fillRect(Math.round(b.x + 20 + Math.random() * (hot ? 46 : 14)), Math.round(b.y + (Math.random() - 0.5) * (hot ? 14 : 5)), 4, 2);
        }
        if (hot) this.lance(b.x, b.y, 13, -1, t, ['#ffffff', '#ff8af2', '#c040e0']);
      }
    }
    lines(g, t) {
      const c = this.c;
      for (const b of g.beams) {
        const y = Math.round(b.y),
          x = Math.round(b.x);
        if (b.t < b.warn) {
          c.fillStyle = Math.floor(t * 18) % 2 ? '#ff5a7a' : '#ffd0d8';
          c.globalAlpha = 0.4 + (b.t / b.warn) * 0.5;
          for (let k = x; k > 0; k -= 8) c.fillRect(k - 5, y, 5, 1);
          const r = (1 - b.t / b.warn) * 16 + 3;
          c.strokeStyle = '#ffffff';
          c.beginPath();
          c.arc(x, y, r, 0, 7);
          c.stroke();
          c.globalAlpha = 1;
        } else {
          const k = Math.max(0, Math.min(1, (b.warn + b.hold + 0.12 - b.t) * 8, (b.t - b.warn) * 20 + 0.3));
          for (const [color, h] of [['#ff3a7a', 1.35], ['#ff9ac0', 1], ['#ffffff', 0.6]]) {
            const q = Math.max(1, Math.round(b.h * h * k + Math.sin(t * 50)));
            c.fillStyle = color;
            c.fillRect(0, y - (q >> 1), x, q);
          }
        }
      }
      for (const b of g.strikes) {
        const x = Math.round(b.x);
        if (b.t < 1.05) {
          c.fillStyle = '#fff0a0';
          c.globalAlpha = 0.14 + b.t * 0.3;
          const w = Math.round(18 * (1 - b.t * 0.6));
          c.fillRect(x - (w >> 1), 0, w, HIGH);
          c.globalAlpha = Math.floor(t * 16) % 2 ? 0.9 : 0.4;
          c.fillRect(x, 0, 1, HIGH);
          c.globalAlpha = 1;
        } else {
          let px = x;
          for (let y = 0; y < HIGH; y += 7) {
            const nx = x + Math.round((hash(y + Math.floor(b.t * 24)) - 0.5) * 16);
            for (const [color, w] of [['#5cb8ff', 9], ['#ffffff', 4]]) {
              c.fillStyle = color;
              c.fillRect(Math.min(px, nx) - (w >> 1), y, Math.abs(px - nx) + w, 7);
            }
            px = nx;
          }
        }
      }
    }
    guns(g) {
      const c = this.c;
      for (const b of g.bolts) {
        const x = Math.round(b.x),
          y = Math.round(b.y);
        c.fillStyle = b.side ? '#ffc23c' : '#38b8f0';
        c.fillRect(x - 6, y - 1, 9, 3);
        c.fillStyle = '#ffffff';
        c.fillRect(x - 3, y, 6, 1);
      }
      for (const m of g.missiles) {
        c.save();
        c.translate(Math.round(m.x), Math.round(m.y));
        c.rotate(Math.atan2(m.vy, m.vx));
        c.drawImage(art.missile.canvas, -6, -3);
        c.restore();
        if (Math.random() < 0.6) this.bits.push({ x: m.x - m.vx * 0.02, y: m.y - m.vy * 0.02, vx: 0, vy: 0, life: 0.2, color: '#ff9a3c', size: 2 });
      }
      for (const r of g.rays) {
        const h = Math.max(1, Math.round(r.h * (1 - r.t / 0.16) * 1.6));
        c.fillStyle = '#54deff';
        c.fillRect(Math.round(r.x), Math.round(r.y - h), this.wide, h * 2);
        c.fillStyle = '#ffffff';
        c.fillRect(Math.round(r.x), Math.round(r.y - h / 2), this.wide, h);
      }
    }
    lance(x, y, R, dir, t, colors) {
      const c = this.c;
      c.globalCompositeOperation = 'lighter';
      colors.slice().reverse().forEach((color, i) => {
        const k = [1, 0.72, 0.42][i],
          long = 48 * (0.75 + k * 0.4);
        c.globalAlpha = 0.5;
        c.fillStyle = color;
        for (let d = -34; d < long; d += 2) {
          const u = d < 0 ? 1 + d / 46 : 1 - (d / long) ** 1.7;
          const h = R * k * u + Math.sin(t * 40 + d * 0.4) * 1.6;
          if (h > 0.5) c.fillRect(Math.round(x + d * dir), Math.round(y - h), 2, Math.round(h * 2));
        }
      });
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    ship(g, dt, t) {
      const c = this.c,
        p = g.ship;
      if (this.end === 'over') return;
      const bank = p.tilt < -0.35 ? -1 : p.tilt > 0.35 ? 1 : 0;
      const id = bank + JSON.stringify(g.mods);
      const s = (this.ships[id] ??= art.ship(bank, undefined, undefined, undefined, g.mods));
      const x = p.x,
        y = p.y;
      if (g.burn) {
        this.trail.unshift([x, y]);
        this.trail.length = Math.min(8, this.trail.length);
        this.trail.forEach(([a, b], i) => {
          if (!i) return;
          c.globalAlpha = 0.3 * (1 - i / 8);
          this.put(s, a - i * 7, b);
        });
        c.globalAlpha = 1;
        this.lance(x + 8, y, g.flame, 1, t, ['#ffffff', '#ffc23c', '#ff5a2a']);
        for (let i = 0; i < 4; i++) this.bits.push({ x: x - 20, y: y + (Math.random() - 0.5) * 18, vx: -160 - Math.random() * 120, vy: (Math.random() - 0.5) * 50, life: 0.35, color: ['#ffffff', '#ffd45c', '#ff7a2a'][i % 3], size: 3 });
      } else {
        this.trail.length = 0;
        const long = 7 + g.lv('burner') * 2 + Math.max(0, p.vx / 24) + Math.random() * 5;
        for (const k of [-3, 3]) {
          c.fillStyle = '#ff6a2a';
          c.fillRect(Math.round(x - 21 - long), Math.round(y + k), Math.round(long), 3);
          c.fillStyle = '#ffe48a';
          c.fillRect(Math.round(x - 21 - long * 0.6), Math.round(y + k + 1), Math.round(long * 0.6), 1);
        }
      }
      if (!(g.safe > 0 && !g.burn && !g.ending && Math.floor(t * 16) % 2)) this.put(s, x, y);
      for (let i = 0; i < g.lv('drone'); i++) this.put(art.drone, ...g.drone(i));
      if (g.burn) return;
      if (g.skim) {
        c.strokeStyle = '#8dfff0';
        c.globalAlpha = 0.4 + Math.random() * 0.4;
        c.beginPath();
        c.arc(Math.round(x), Math.round(y), 14, 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
      if (g.focus) {
        c.strokeStyle = '#8dfff0';
        c.globalAlpha = 0.5;
        c.beginPath();
        c.arc(Math.round(x), Math.round(y), g.reach, 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
      // the only spot that can be hit
      c.fillStyle = '#ff2a5a';
      c.fillRect(Math.round(x) - 2, Math.round(y) - 1, 4, 4);
      c.fillStyle = '#ffffff';
      c.fillRect(Math.round(x) - 1, Math.round(y), 2, 2);
      // flow, close to the eye
      const w = 26,
        full = g.flow >= 100,
        bx = Math.round(x) - 14,
        by = Math.round(Math.min(HIGH - 5, y + 19));
      c.fillStyle = '#0c0620';
      c.fillRect(bx - 1, by - 1, w + 2, 4);
      c.fillStyle = full ? (Math.floor(t * 10) % 2 ? '#ffffff' : '#ffc23c') : g.flow >= SPARK ? '#54f0dc' : '#6a74a8';
      c.fillRect(bx, by, Math.round((w * g.flow) / 100), 2);
    }
    fire(g, t) {
      const c = this.c;
      for (const b of g.shots) {
        const s = art.shots[b.kind];
        c.drawImage(s.canvas, Math.round(b.x - s.w / 2), Math.round(b.y - s.h / 2));
        if (b.near && Math.floor(t * 20) % 2) {
          c.fillStyle = '#8dfff0';
          c.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
        }
      }
    }
    waves(dt) {
      const c = this.c;
      for (const r of this.rings) {
        r.t += dt * 2.6;
        const k = 1 - (1 - Math.min(1, r.t)) ** 3;
        c.globalAlpha = Math.max(0, 1 - r.t);
        c.strokeStyle = r.color;
        c.lineWidth = r.t < 0.4 ? 2 : 1;
        c.beginPath();
        c.arc(Math.round(r.x), Math.round(r.y), r.size * k, 0, 7);
        c.stroke();
      }
      this.rings = this.rings.filter((r) => r.t < 1);
      c.globalAlpha = 1;
      c.lineWidth = 1;
    }
    effects(dt) {
      const c = this.c,
        drag = Math.exp(-dt * 3);
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= drag;
        b.vy *= drag;
        c.globalAlpha = Math.min(1, Math.max(0, b.life * 4));
        c.fillStyle = b.color;
        c.fillRect(Math.round(b.x - b.size / 2), Math.round(b.y - b.size / 2), b.size, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0).slice(-320);
      c.globalAlpha = 1;
    }
  }
  window.NebulaView = View;
})();
