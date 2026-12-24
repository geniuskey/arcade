'use strict';
// Draws the climb on a small canvas over the arcade's painted skies.
(() => {
  const art = window.StairsArt;
  const { SLIDE } = window.Stairs;
  const COL = 24, // pixels from one column to the next
    ROW = 21; // and from one row to the next
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const ease = (t) => 1 - (1 - t) ** 3;
  const skies = ['stairway', 'sky', 'stairway', 'observatory', 'galaxy'];
  const sparks = ['#ffe9a8', '#ffd0ec', '#a8e6ff', '#ffe08a', '#c8b8ff'];
  const night = '#0d0720';

  class View {
    constructor(canvas, sky, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.sky = sky;
      this.calm = calm; // reduced motion
      this.time = 0;
      this.darkClouds = art.clouds[4].map((s, i) => {
        const p = art.paper(s.w, s.h);
        p.c.drawImage(s.canvas, 0, 0);
        p.c.globalCompositeOperation = 'source-atop';
        p.c.globalAlpha = 0.86 - i * 0.04;
        p.dot(0, 0, night, s.w, s.h);
        return p;
      });
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight;
      // Whole device pixels to one drawn pixel, so nothing shimmers.
      const k = Math.max(1, Math.round(Math.min(h / 300, w / 230) * dpr));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
    }
    load(game) {
      this.game = game;
      this.cam = { x: 0, row: 0 };
      this.bits = [];
      this.rings = [];
      this.trail = [];
      this.shake = this.flash = 0;
      this.scarf = null;
      this.end = null;
      this.strike = null;
      this.fit();
      this.paint(game.theme(0), true);
    }
    paint(theme, now) {
      if (this.theme === theme && !now) return;
      this.theme = theme;
      const [a, b] = this.sky.children;
      const next = a.classList.contains('on') ? b : a;
      next.style.backgroundImage = `url(../assets/arcade/${skies[theme]}.webp)`;
      next.dataset.theme = theme;
      a.classList.toggle('on', next === a);
      b.classList.toggle('on', next === b);
    }

    // World pixels: x to the right, y upwards from the first stone
    sx(x) {
      return Math.round(this.W / 2 + x - this.cam.x);
    }
    sy(y) {
      return Math.round(this.H * (this.W > this.H ? 0.7 : 0.64) - y + this.cam.row * ROW);
    }
    columnNow(s) {
      if (s.type !== 'slide' || s.held !== undefined) return s.held ?? s.x;
      const x = this.game.slideX(s),
        p = ((this.game.t + s.phase) / SLIDE) % 1;
      const k = p > 0.84 ? ((p - 0.84) / 0.16) ** 2 : 0;
      return x + (s.base * 2 - x - x) * k;
    }
    climber() {
      const g = this.game,
        m = g.move,
        t = m.t;
      let x = g.at * COL,
        y = g.row * ROW,
        up = 0;
      if (m.kind === 'step' || m.kind === 'leap') {
        const k = ease(t);
        x = (m.x + (g.at - m.x) * k) * COL;
        y = (m.row + (g.row - m.row) * k) * ROW;
        up = Math.sin(t * Math.PI) * (m.kind === 'leap' ? 26 : 7);
      } else if (m.kind === 'hop') up = Math.sin(t * Math.PI) * 15;
      else if (m.kind === 'slip' && t < 1) {
        const k = Math.sin(t * Math.PI);
        x += m.dir * k * 17;
        up = k * 5 - Math.max(0, k - 0.6) * 24;
      }
      return { x, y, up };
    }

    // ---------- effects ----------
    burst(x, y, color, n, power = 60, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7,
          v = power * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 + power * 0.4, life: 0.35 + Math.random() * 0.4, color, size: Math.random() < 0.4 ? 1 : size, g: 170 });
      }
    }
    ring(x, y, color, size = 40) {
      this.rings.push({ x, y, color, size, t: 0 });
    }
    hear(name, data) {
      const g = this.game,
        x = g.at * COL,
        y = g.row * ROW,
        tone = sparks[this.theme];
      if (name === 'step') {
        data.stone.press = this.time;
        this.burst(x, y - 2, tone, data.kind === 'leap' ? 10 : 3, data.kind === 'leap' ? 70 : 40);
        if (data.kind === 'leap') this.ring(x, y, tone, 26);
        if (g.wind) this.ring(x, y, '#ffe27a', 30);
      } else if (name === 'star') {
        this.burst(x, y + 16, '#ffd84f', 12, 95);
        this.ring(x, y + 12, '#ffe27a', 24);
      } else if (name === 'heart') this.burst(x, y + 16, '#ff6a80', 18, 90);
      else if (name === 'shard') {
        this.burst(x, y + 18, '#ffd84f', 40, 150, 3);
        this.ring(x, y + 12, '#ffffff', 60);
        this.ring(x, y + 12, '#ffc23c', 95);
        this.flash = 0.5;
      } else if (name === 'wind') {
        this.ring(x, y + 12, '#ffffff', 80);
        this.ring(x, y + 12, '#ffe27a', 130);
        this.flash = 0.35;
      } else if (name === 'calm') this.ring(x, y + 8, '#9dffd8', 90);
      else if (name === 'hurt') {
        this.burst(x, y + 14, '#ff4760', 14, 100);
        this.shake = 6;
      } else if (name === 'bolt') {
        const at = { x: this.columnNow(data) * COL, y: data.row * ROW };
        this.strike = { ...at, t: 0, seed: Math.random() * 99 };
        this.flash = 0.8;
        this.shake = Math.max(this.shake, 4);
        this.burst(at.x, at.y, '#a8e6ff', 16, 110);
        this.ring(at.x, at.y, '#ffffff', 46);
      } else if (name === 'over') this.end = { kind: 'over', t: 0 };
      else if (name === 'clear') {
        this.end = { kind: 'clear', t: 0 };
        this.burst(x, y + 20, '#ffffff', 26, 120);
      }
    }

    // ---------- the picture ----------
    put(s, x, y) {
      this.c.drawImage(s.canvas, Math.round(x), Math.round(y));
    }
    draw(dt) {
      const { c, W, H, game: g } = this;
      this.fit();
      this.time += dt;
      const t = this.time;
      const p = this.climber();
      if (this.end) this.end.t += dt;
      const follow = 1 - Math.exp(-dt * 8);
      const ahead = this.game.rows[Math.min(g.row + 4, g.rows.length - 1)]?.stones[0];
      this.cam.x += (p.x * 0.75 + (ahead ? ahead.x * COL * 0.25 : p.x * 0.25) - this.cam.x) * follow * 0.6;
      this.cam.row += (p.y / ROW - this.cam.row) * follow;
      this.paint(g.theme(g.row));
      this.shake *= Math.exp(-dt * 7);
      this.flash *= Math.exp(-dt * 5);
      const drift = Math.min(1, g.endless ? (g.row % 70) / 70 : g.row / g.top);
      this.sky.style.transform = `translate(${(-this.cam.x * 0.03).toFixed(1)}px, ${(drift * 7 - 3.5).toFixed(2)}%)`;

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, W, H);
      if (this.shake > 0.3 && !this.calm) c.translate(Math.round((Math.random() - 0.5) * this.shake * 2), Math.round((Math.random() - 0.5) * this.shake * 2));
      this.distance(t);
      this.stairs(t);
      this.weather(t);
      if (this.strike) this.lightning(dt);
      this.waves(dt);
      this.hero(p, dt, t);
      this.effects(dt);
      this.dark(t);
      if (this.flash > 0.02) {
        c.fillStyle = `rgba(255,255,255,${(this.flash * (this.calm ? 0.12 : 0.5)).toFixed(3)})`;
        c.fillRect(-9, -9, W + 18, H + 18);
      }
    }
    // Ruins, gears and clouds that slide by more slowly than the stairs
    distance(t) {
      const { W, H, theme, cam } = this,
        c = this.c;
      const lane = (speed, gap, draw) => {
        const scroll = cam.row * ROW * speed;
        for (let i = Math.floor((scroll - 130) / gap); i * gap < scroll + H + 130; i++) draw(i, H - (i * gap - scroll) - 60);
      };
      const wide = W > H;
      if (theme === 3)
        lane(0.12, 170, (i, y) => {
          const big = art.gears[Math.abs(i) % 2],
            side = i % 2 ? 0.12 : 0.88;
          this.gear(big, W * side - cam.x * 0.1, y, (t * (i % 2 ? 0.25 : -0.4)) / (big.w / 90));
          this.gear(art.gears[2], W * side + (i % 2 ? 62 : -62) - cam.x * 0.1, y + 34, t * (i % 2 ? -0.7 : 0.8));
        });
      else
        lane(0.22, 150, (i, y) => {
          const x = i % 2 ? 0.02 + hash(i) * 0.16 : 0.68 + hash(i) * 0.18;
          c.globalAlpha = wide ? 0.95 : 0.7;
          this.put(art.ruins[theme], x * W - (wide ? 0 : 30) - cam.x * 0.14, y - 60 + Math.sin(t * 0.7 + i) * 3);
          c.globalAlpha = 1;
        });
      lane(0.34, 96, (i, y) => {
        const s = art.clouds[theme][Math.floor(hash(i * 3) * 3)];
        const x = ((hash(i) * (W + 260) + t * (3 + hash(i + 9) * 5) * (theme === 2 ? 4 : 1)) % (W + 260)) - 230;
        c.globalAlpha = theme === 4 ? 0.4 : 0.85;
        this.put(s, x - cam.x * 0.2, y);
      });
      c.globalAlpha = 1;
    }
    gear(s, x, y, a) {
      const c = this.c;
      c.save();
      c.globalAlpha = 0.8;
      c.translate(Math.round(x), Math.round(y));
      c.rotate(Math.round(a * 24) / 24);
      this.c.drawImage(s.canvas, -s.w / 2, -s.h / 2);
      c.restore();
    }

    stairs(t) {
      const { game: g, c } = this;
      const far = Math.min(g.rows.length - 1, g.row + (this.W > this.H ? 13 : 19));
      for (let i = far; i >= Math.max(g.first, g.row - 12); i--)
        for (const s of g.rows[i].stones) this.stone(s, g.rows[i].theme, i, t);
      c.globalAlpha = 1;
    }
    stone(s, theme, i, t) {
      const { game: g, c, H } = this;
      const set = art.stones[theme];
      const column = this.columnNow(s);
      let x = this.sx(column * COL),
        y = this.sy(i * ROW);
      const rel = i - this.cam.row,
        limit = this.W > this.H ? 9 : 14;
      let alpha = 1;
      if (rel > limit) {
        // Stones gather out of the sky further up.
        y += (rel - limit) ** 2 * 3;
        alpha = Math.max(0, 1 - (rel - limit) / 3.5);
      }
      const near = i - g.fall;
      if (g.started && near <= 0) {
        if (s.gone === undefined) {
          s.gone = t;
          this.burst(column * COL, i * ROW - 10, set === art.stones[4] ? '#a690f0' : '#8c6ba4', 5, 50, 3);
        }
        y += (t - s.gone) ** 2 * 420;
        alpha *= Math.max(0, 1 - (t - s.gone) * 1.1);
      } else if (g.started && near < 1.6 && !this.calm) x += Math.round(Math.sin(t * 60 + i)); // about to go
      if (alpha <= 0 || y > H + 80) return;
      y += Math.round(3 * Math.exp(-(t - (s.press ?? -9)) * 11));
      c.globalAlpha = alpha;

      if (s.type === 'altar') return this.put(set.base, x - 72, y - 12);
      if (s.type === 'gate') {
        this.put(set.base, x - 72, y - 60);
        this.put(art.gates[theme], x - 52, y - 140);
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 10; k++) {
          const u = (t * 0.45 + hash(k)) % 1;
          c.globalAlpha = 1 - u;
          c.fillStyle = theme === 4 ? '#ffd45c' : '#74dcf5';
          c.fillRect(Math.round(x + (hash(k + 5) - 0.5) * 50), Math.round(y - 30 - u * 90), 2, 2);
        }
        c.globalCompositeOperation = 'source-over';
        return;
      }
      let look = set.plain[s.look];
      if (s.type === 'faint') {
        s.glow = (s.glow ?? 1) + ((g.lit(s) ? 1 : 0.035) - (s.glow ?? 1)) * 0.2;
        c.globalAlpha = alpha * s.glow * 0.86;
        look = art.glass;
      } else if (s.type === 'slide') {
        look = art.slide;
        if (s.held === undefined) {
          c.fillStyle = '#ffe6a8';
          const from = this.sx((s.base - 1) * COL),
            to = this.sx((s.base + 1) * COL);
          for (let k = from; k <= to; k += 6) c.fillRect(k, y + 2, 2, 1);
        }
      } else if (s.type === 'thorn') look = set.thorn[s.look];
      else if (s.burnt !== undefined) look = set.burnt[s.look];
      // In the storm the way ahead is only a shape until lightning shows it.
      const dim = theme === 2 && g.theme(g.row) === 2 && rel > 4.6 && this.flash < 0.12;
      if (dim) look = set.dark[s.look];
      if (g.wind && i > g.row && i < g.row + 7) look = i % 2 === Math.floor(t * 8) % 2 ? set.lit[s.look] : look;
      const warned = g.bolt?.stone === s;
      if (warned && Math.floor(t * 12) % 2) look = set.lit[s.look];
      this.put(look, x - 24, y - 12);

      if (s.type === 'thorn') {
        const up = g.thorns(s);
        if (up) this.put(art.thorn[up === 1 ? 1 : 0], x - 24, y - 21);
      }
      if (warned) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.16 + 0.3 * (1 - g.bolt.t);
        c.fillStyle = '#7fd8ff';
        const w = Math.round(3 + 15 * g.bolt.t);
        c.fillRect(x - w, 0, w * 2, y);
        c.globalAlpha = 0.8;
        c.fillRect(x - 1, 0, 2, y);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
      }
      if (s.item) this.item(s.item, x, y - 13 + Math.round(Math.sin(t * 4 + i) * 2), t + i * 0.12);
    }
    item(kind, x, y, t) {
      const c = this.c;
      const s = kind === 'star' ? art.spin[Math.floor(t * 7) % 4] : art[kind];
      if (kind === 'shard') {
        c.globalCompositeOperation = 'lighter';
        for (const r of [20, 13, 8]) {
          c.globalAlpha = 0.16;
          c.fillStyle = '#ffb63c';
          c.beginPath();
          c.arc(x, y - 6, r + Math.sin(t * 5) * 2, 0, 7);
          c.fill();
        }
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
      }
      this.put(s, x - s.w / 2, y - s.h / 2 - (kind === 'shard' ? 5 : 0));
    }

    hero(p, dt, t) {
      const { game: g, c, end } = this,
        m = g.move;
      let { x, y } = p,
        up = p.up,
        spin = 0,
        fade = 1;
      let pose = 'stand';
      if (m.t < 1 && m.kind === 'step') pose = m.t < 0.55 ? 'reach' : 'pass';
      else if (m.t < 1 && (m.kind === 'leap' || m.kind === 'hop')) pose = 'air';
      else if (m.t < 1 && m.kind === 'slip') pose = 'air';
      else if (g.wind) pose = Math.floor(t * 12) % 2 ? 'reach' : 'pass';
      if (end?.kind === 'over') {
        const k = Math.max(0, end.t - 0.12);
        up += k * 90 - k * k * 420;
        spin = g.facing * k * 4;
        pose = 'air';
      } else if (end?.kind === 'clear') {
        // Up to the light and through it
        const k = Math.min(1, Math.max(0, end.t - 0.25) / 0.75);
        y += k * 26;
        up += Math.abs(Math.sin(k * 14)) * 2;
        pose = k < 1 ? (Math.floor(t * 9) % 2 ? 'reach' : 'pass') : 'stand';
        fade = 1 - Math.max(0, k - 0.6) / 0.4;
      }
      const sx = this.sx(x),
        sy = this.sy(y + up);
      if (g.wind) {
        this.trail.unshift({ x, y: y + up, pose, face: g.facing });
        this.trail.length = Math.min(this.trail.length, 14);
        c.globalCompositeOperation = 'lighter';
        this.trail.forEach((s, i) => {
          if (i % 3 !== 2) return;
          c.globalAlpha = 0.4 * (1 - i / 14);
          this.figure(s.pose, this.sx(s.x), this.sy(s.y), s.face);
        });
        c.globalCompositeOperation = 'source-over';
      } else this.trail.length = 0;
      // shadow
      if (end?.kind !== 'over') {
        c.globalAlpha = 0.32 * fade;
        c.fillStyle = '#1b0d2c';
        const w = Math.max(5, 9 - up / 6);
        c.beginPath();
        c.ellipse(sx, this.sy(y) + 1, w, w / 2.4, 0, 0, 7);
        c.fill();
      }
      c.globalAlpha = fade * (g.safe > 0 && !end && Math.floor(t * 16) % 2 ? 0.45 : 1);
      this.cloth(x - g.facing * 4, y + up + 17, dt, t, spin);
      this.figure(pose, sx, sy, g.facing, spin);
      c.globalAlpha = 1;
    }
    figure(pose, x, y, face, spin = 0) {
      const c = this.c;
      c.save();
      c.translate(x, y - 13);
      c.scale(face, 1);
      c.rotate(spin * face);
      c.drawImage(art.hero[pose].canvas, -10, -15);
      c.restore();
    }
    // The scarf is a chain of points that trails behind the neck.
    cloth(x, y, dt, t, spin) {
      const n = 8,
        g = this.game;
      if (!this.scarf) this.scarf = Array.from({ length: n }, (_, i) => ({ x: x - g.facing * i * 3, y, px: x - g.facing * i * 3, py: y }));
      const s = this.scarf,
        step = Math.min(dt, 0.03);
      s[0].x = x;
      s[0].y = y;
      for (let i = 1; i < n; i++) {
        const q = s[i],
          vx = (q.x - q.px) * 0.9,
          vy = (q.y - q.py) * 0.9;
        q.px = q.x;
        q.py = q.y;
        q.x += vx - g.facing * (g.wind ? 900 : 420) * step * step;
        q.y += vy + (Math.sin(t * 7 - i * 0.9) * 340 - 60) * step * step;
      }
      for (let pass = 0; pass < 3; pass++)
        for (let i = 1; i < n; i++) {
          const a = s[i - 1],
            b = s[i],
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy) || 1;
          b.x = a.x + (dx / d) * 3;
          b.y = a.y + (dy / d) * 3;
        }
      if (spin) s[0].y += 2;
      const c = this.c;
      for (const [grow, color, off] of [[2, '#4a0d22', 0], [0, '#e02a35', 0], [0, '#9d1730', 2]])
        for (let i = n - 1; i > 0; i--) {
          const w = (i < 5 ? 4 : 3) + grow - (off ? 2 : 0);
          c.fillStyle = color;
          for (const k of [0, 0.5]) c.fillRect(this.sx(s[i].x + (s[i - 1].x - s[i].x) * k) - (w >> 1), this.sy(s[i].y + (s[i - 1].y - s[i].y) * k) - (w >> 1) + off, w, w);
        }
    }

    lightning(dt) {
      const { c, strike: s } = this;
      s.t += dt;
      if (s.t > 0.28) return (this.strike = null);
      const x = this.sx(s.x),
        y = this.sy(s.y);
      for (const [w, color] of [[7, '#3f8fe0'], [3, '#ffffff']]) {
        c.strokeStyle = color;
        c.globalAlpha = 1 - s.t / 0.3;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 1; k * 18 < y + 20; k++) c.lineTo(x + Math.round((hash(k + s.seed + Math.floor(s.t * 16)) - 0.5) * 34), y - k * 18);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    weather(t) {
      const { c, W, H, theme, cam, game: g } = this;
      const n = theme === 2 ? 90 : 46;
      c.fillStyle = sparks[theme];
      for (let i = 0; i < n; i++) {
        const a = hash(i),
          b = hash(i + 200),
          deep = 0.5 + hash(i + 400);
        const fall = [-9, 16, 330, 7, 0][theme] * deep,
          side = [6, 20, -90, 4, 0][theme] * deep;
        const x = (((a * W + t * side + Math.sin(t + i) * (theme < 2 ? 6 : 0) - cam.x * deep * 0.6) % W) + W) % W,
          y = (((b * H + t * fall + cam.row * ROW * deep * 0.6) % H) + H) % H;
        if (theme === 2) {
          c.globalAlpha = 0.3 * deep;
          c.fillRect(Math.round(x), Math.round(y), 1, Math.round(9 * deep));
        } else {
          c.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * (0.8 + a) + i));
          c.fillRect(Math.round(x), Math.round(y), theme === 1 && i % 2 ? 3 : deep > 1.1 ? 2 : 1, deep > 1.1 ? 2 : 1);
        }
      }
      if (g.wind) {
        c.fillStyle = '#ffffff';
        for (let i = 0; i < 36; i++) {
          const y = (hash(i) * H + t * (420 + hash(i + 50) * 380)) % (H + 80) - 60;
          c.globalAlpha = 0.14 + hash(i + 7) * 0.24;
          c.fillRect(Math.round(hash(i + 90) * W), Math.round(y), 1, 22 + Math.round(hash(i + 3) * 34));
        }
      }
      c.globalAlpha = 1;
    }
    waves(dt) {
      const c = this.c;
      for (const r of this.rings) {
        r.t += dt * 2.6;
        const k = ease(Math.min(1, r.t));
        c.globalAlpha = Math.max(0, 1 - r.t);
        c.strokeStyle = r.color;
        c.lineWidth = r.t < 0.4 ? 2 : 1;
        c.beginPath();
        c.ellipse(this.sx(r.x), this.sy(r.y), r.size * k, r.size * k * 0.5, 0, 0, 7);
        c.stroke();
      }
      this.rings = this.rings.filter((r) => r.t < 1);
      c.globalAlpha = 1;
    }
    effects(dt) {
      const c = this.c;
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy -= b.g * dt;
        c.globalAlpha = Math.min(1, Math.max(0, b.life * 3));
        c.fillStyle = b.color;
        c.fillRect(this.sx(b.x), this.sy(b.y), b.size, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0).slice(-240);
      c.globalAlpha = 1;
    }
    // The dark that eats the stairs from below
    dark(t) {
      const { c, W, H, game: g, cam } = this;
      const y = this.sy(g.fall * ROW) + 16;
      if (y > H + 50) return;
      const w = W + 90;
      for (const [layer, up, color] of [[1, 14, '#2a1144'], [0, 0, night]]) {
        for (let i = 0; i < W / 40 + 4; i++) {
          const s = this.darkClouds[(i + layer) % 2];
          const x = ((((i * 47 + t * (layer ? 14 : -20) - cam.x) % w) + w) % w) - 130;
          this.put(s, x, y - up - s.h * 0.45 + Math.sin(t * 2.2 + i * 1.7) * 5);
        }
        c.fillStyle = color;
        c.globalAlpha = layer ? 0.7 : 0.96;
        c.fillRect(0, y - up + 26, W, H);
        c.globalAlpha = 1;
      }
      // eyes in it, when it is close
      if (g.danger > 0.25 && !this.calm)
        for (let i = 0; i < 5; i++) {
          const x = Math.round(W * (0.14 + i * 0.18) + Math.sin(t + i) * 5),
            open = Math.sin(t * 1.3 + i * 2) > -0.5;
          c.fillStyle = '#ff5d7c';
          for (const k of [0, 6]) c.fillRect(x + k, y + 22 + (i % 2) * 6, 3, open ? 2 : 1);
        }
    }
  }
  window.StairsView = View;
})();
