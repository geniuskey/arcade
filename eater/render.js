'use strict';
// Draws the scale around the hole on a small canvas. The camera backs off as the hole grows.
(() => {
  const art = window.EaterArt;
  const { EDGE } = window.Eater;
  const TAU = Math.PI * 2;
  const tones = { ice: ['#e6fcff', '#86cdf6', '#3f8ad6'], iron: ['#efeaff', '#aca4c8', '#736a98'], fire: ['#ffe48c', '#ff963c', '#d44a30'], light: ['#fbffdc', '#b8ee86', '#52bc78'] };
  const jet = ['#7a2a9c', '#ff7a3c', '#ffd86a', '#ffffff'];
  const veil = { earth: 0.5, galaxy: 0.3 };

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d', { willReadFrequently: true });
      this.calm = calm; // reduced motion
      this.time = 0;
      this.skies = {};
      this.cam = { x: 0, y: 0 };
      this.stars = Array.from({ length: 110 }, (_, i) => ({ x: art.hash(i, 1), y: art.hash(i, 2), z: 0.05 + (i % 3) * 0.07, c: ['#6a5cae', '#a99ce0', '#ffffff'][i % 3] }));
    }
    fit() {
      const dpr = devicePixelRatio || 1, w = innerWidth, h = innerHeight,
        k = Math.max(1, Math.floor((Math.min(w, h) * dpr) / 235)),
        W = Math.ceil((w * dpr) / k), H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
        this.c.imageSmoothingEnabled = false;
        this.skies = {};
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
      this.scale = k / dpr; // css pixels to one drawn pixel
      this.cx = Math.round(W / 2);
      this.cy = Math.round(H * (h > w * 1.2 ? 0.46 : 0.5));
    }
    load(game) {
      this.game = game;
      this.bits = [];
      this.rings = [];
      this.words = [];
      this.trail = [];
      this.shake = this.flash = 0;
      this.disk = 0;
      this.rush = this.calm ? 1 : 7; // how much closer than usual: the camera falls back from the last scale
      this.cam = { x: game.me.x, y: game.me.y };
      this.zoom = 0;
      this.ramps = new Map();
      this.fit();
    }
    get aimZoom() {
      const g = this.game, b = g.boss && g.status === 'play';
      return ((1.5 * Math.min(1.25, Math.max(0.95, Math.min(this.W, this.H) / 250))) / g.pace) * (b ? 0.7 : 1);
    }
    toWorld(x, y) {
      return { x: (x / this.scale - this.cx) / this.zoom + this.cam.x, y: (y / this.scale - this.cy) / this.zoom + this.cam.y };
    }
    at(x, y) {
      return [this.cx + (x - this.cam.x) * this.zoom + this.jx, this.cy + (y - this.cam.y) * this.zoom + this.jy];
    }

    // ---------- effects ----------
    burst(x, y, colors, n, power = 60, size = 2) {
      power /= this.zoom || 1;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7, v = power * (0.25 + Math.random() * 0.75);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + Math.random() * 0.5, color: colors[i % colors.length], size: Math.random() < 0.5 ? 1 : size });
      }
      if (this.bits.length > 360) this.bits.splice(0, this.bits.length - 360);
    }
    ring(x, y, color, r, last = 0.45, wide = 2) {
      this.rings.push({ x, y, color, r, last, wide, t: 0 });
    }
    word(x, y, text, color, last = 1) {
      this.words.push({ x, y, text, color, t: 0, last });
      if (this.words.length > 8) this.words.shift();
    }
    jolt(n) {
      this.shake = Math.max(this.shake, n);
    }
    hear(name, e) {
      const g = this.game, m = g.me;
      if (name === 'eat') {
        const t = tones[e.el], big = e.r > m.R * 0.45;
        this.burst(e.x, e.y, t, big ? 12 : 3, big ? 60 : 30, big ? 2 : 1);
        if (big) this.ring(m.x, m.y, t[1], m.R * 2.4, 0.3), this.jolt(2);
      } else if (name === 'cut') this.burst(e.x, e.y, ['#ffffff', ...tones[e.el]], 34, 110, 3), this.jolt(4), this.ring(e.x, e.y, '#ffffff', e.r * 1.5, 0.25);
      else if (name === 'silence') this.burst(e.x, e.y, ['#b8ee86', '#6cc8f4', '#ffd24a'], 40, 70, 2), this.jolt(5);
      else if (name === 'hurt') {
        this.burst(m.x, m.y, ['#ffffff', '#ff7a6a', '#d8384e'], 30, 120, 3);
        this.ring(m.x, m.y, '#ff5a6a', m.R * 4, 0.4, 3);
        this.flash = 0.3;
        this.jolt(8);
      } else if (name === 'lamp') this.ring(m.x, m.y, '#ffe48c', m.R * 5, 0.5, 3), this.burst(m.x, m.y, ['#ffe48c', '#ffffff'], 24, 100), this.jolt(3);
      else if (name === 'mend') this.ring(m.x, m.y, '#b8ee86', m.R * 3, 0.5), this.word(m.x, m.y - m.R * 2.4, '회복', '#b8ee86');
      else if (name === 'down' || name === 'gulp') this.burst(e.x, e.y, ['#ffffff', '#ffd24a', '#ff7a3c'], 16, 90), this.jolt(2);
      else if (name === 'blast') {
        const t = { nova: ['#ffffff', '#ffd86a', '#b8ee86'], steam: ['#ffffff', '#86cdf6', '#ffb07a'], mine: ['#ffffff', '#ffd24a', '#ff6a3c'] }[e.kind];
        for (let i = 0; i < 3; i++) this.ring(e.x, e.y, t[i], e.r * (1 - i * 0.18), 0.35 + i * 0.1, 3);
        this.burst(e.x, e.y, t, 30, 130, 3);
        this.jolt(5);
      } else if (name === 'spark') this.burst(e.x, e.y, ['#ffffff', '#ff963c'], 4, 40, 1);
      else if (name === 'caught') this.ring(e.x, e.y, '#efeaff', m.R * 0.8, 0.3);
      else if (name === 'bump') this.burst(e.x, e.y, ['#aca4c8', '#ffffff'], 6, 40, 1), this.jolt(1.5);
      else if (name === 'part') this.burst(e.x, e.y, ['#ffffff', '#ffd24a', '#ff6a3c', '#8a86b4'], 40, 130, 3), this.ring(e.x, e.y, '#ffd24a', e.r * 3, 0.4, 3), this.jolt(7);
      else if (name === 'lap') {
        this.ring(e.x, e.y, '#ffd86a', e.R * 3, 0.6, 4);
        this.ring(m.x, m.y, '#ffffff', m.R * 3, 0.4, 2);
        this.burst(e.x, e.y, ['#ffd86a', '#ff7a3c', '#c8346c'], 46, 150, 3);
        this.word(m.x, m.y - m.R * 2.6, '한 겹 빼앗음!', '#ffd86a', 1.4);
        this.flash = 0.2;
        this.jolt(7);
      } else if (name === 'merge' || name === 'beaten') {
        for (let i = 0; i < 4; i++) this.ring(e.x, e.y, ['#ffffff', '#ffd86a', '#ff7a3c', '#c8346c'][i], 260 * g.pace * (0.5 + i * 0.2), 0.7 + i * 0.2, 4);
        this.burst(e.x, e.y, ['#ffffff', '#ffd86a', '#ff7a3c'], 80, 190, 3);
        this.flash = 0.6;
        this.jolt(14);
      } else if (name === 'shell') this.jolt(6), (this.flash = 0.2);
      else if (name === 'pierce') this.word(m.x, m.y - m.R * 2.6, '꿰뚫음!', '#ffd86a'), this.jolt(3);
      else if (name === 'sheltered') this.word(m.x, m.y - m.R * 2.6, '숨었다', '#86cdf6');
      else if (name === 'boss' || name === 'dash' || name === 'gush') this.jolt(6);
      else if (name === 'spew') this.jolt(3), this.ring(e.x, e.y, '#d4f8ff', e.r * 2.4, 0.3);
    }

    // ---------- the picture ----------
    sky([name, hue]) {
      const id = name + hue, s = this.skies[id];
      if (s) return s;
      const made = (this.skies[id] = { ready: false }), img = new Image();
      img.src = `../assets/arcade/${name}.webp`;
      img.onload = () => {
        const k = Math.max(this.W / img.width, this.H / img.height) * 1.25, p = art.paper(Math.ceil(img.width * k), Math.ceil(img.height * k));
        p.c.imageSmoothingEnabled = true;
        p.c.filter = `hue-rotate(${hue}deg)`;
        p.c.drawImage(img, 0, 0, p.w, p.h);
        p.c.filter = 'none';
        p.c.fillStyle = `rgba(10,5,34,${veil[name] ?? 0.5})`;
        p.c.fillRect(0, 0, p.w, p.h);
        Object.assign(made, { ready: true, p });
      };
      return made;
    }
    draw(dt) {
      this.fit();
      art.begin();
      const { c, W, H, game: g } = this, m = g.me, t = (this.time += dt);
      this.shake *= Math.exp(-dt * 7);
      this.flash *= Math.exp(-dt * 6);
      this.rush += (1 - this.rush) * Math.min(1, dt * 2.1);
      const want = this.aimZoom * this.rush;
      this.zoom = this.zoom && this.rush < 1.02 ? this.zoom + (want - this.zoom) * Math.min(1, dt * 2.5) : want;
      const lead = this.calm ? 0 : 0.2;
      let tx = m.x + m.vx * lead, ty = m.y + m.vy * lead;
      if (g.boss && g.status === 'play') {
        // Keep both fighters in the picture.
        const wide = (0.3 * W) / this.zoom, high = (0.3 * this.cy) / this.zoom;
        tx = m.x + Math.max(-wide, Math.min(wide, (g.boss.x - m.x) * 0.45));
        ty = m.y + Math.max(-high, Math.min(high, (g.boss.y - m.y) * 0.45));
      }
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 5);
      this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 5);
      const q = this.calm || this.shake < 0.4 ? 0 : this.shake;
      this.jx = Math.round((Math.random() - 0.5) * q);
      this.jy = Math.round((Math.random() - 0.5) * q);
      this.disk += (g.disk / 100 - this.disk) * Math.min(1, dt * 5);
      c.setTransform(1, 0, 0, 1, 0, 0);
      this.back(g, t);
      for (const o of g.things) this.thing(o, t);
      this.pulses(g, t);
      for (const w of g.waves) this.wave(w, t);
      if (g.boss?.parts) this.fort(g.boss, t);
      if (g.boss?.kind === 'keeper' && g.status === 'play') this.put('keeper', '', g.boss, g.boss.r, t, g.t - (g.boss.hit || -1) < 0.06);
      this.effects(dt, false);
      for (const h of g.holes) this.other(h, t);
      if (g.boss?.kind === 'white' && g.status === 'play') this.pale(g.boss, t);
      this.me(g, dt, t);
      this.foes(g, t);
      for (const s of g.shots) this.shot(s, t);
      this.effects(dt, true);
      this.pointers(g, t);
      if (this.flash > 0.02) (c.fillStyle = `rgba(255,240,220,${(this.flash * (this.calm ? 0.2 : 0.75)).toFixed(3)})`), c.fillRect(0, 0, W, H);
    }
    back(g, t) {
      const { c, W, H } = this, s = this.sky(g.scale.sky);
      c.fillStyle = '#0a0522';
      c.fillRect(0, 0, W, H);
      if (s.ready) {
        const slack = [s.p.w - W, s.p.h - H];
        c.drawImage(s.p.canvas, -Math.round(slack[0] * (0.5 + (this.cam.x / EDGE) * 0.42)), -Math.round(slack[1] * (0.5 + (this.cam.y / EDGE) * 0.42)));
      }
      for (const p of this.stars) {
        // Stars come closer together while the camera falls back.
        const k = this.zoom ** 0.35, x = (((p.x * W * 1.3 - this.cam.x * this.zoom * p.z - this.cx) * k) % W) + this.cx, y = (((p.y * H * 1.3 - this.cam.y * this.zoom * p.z - this.cy) * k) % H) + this.cy;
        c.fillStyle = p.c;
        c.fillRect(Math.round((x + W) % W), Math.round((y + H) % H), 1, 1);
      }
      // A net of points: near a hole it bends, and it thins out as you grow.
      const step = 44 * 2 ** Math.round(Math.log2(1 / this.zoom)), x0 = Math.floor((this.cam.x - this.cx / this.zoom) / step), y0 = Math.floor((this.cam.y - this.cy / this.zoom) / step);
      c.fillStyle = '#5a4aa0';
      for (let i = x0; i <= x0 + W / this.zoom / step + 1; i++)
        for (let j = y0; j <= y0 + H / this.zoom / step + 1; j++) {
          const [x, y] = this.at(i * step, j * step);
          c.fillRect(Math.round(x), Math.round(y), i & 1 || j & 1 ? 1 : 2, 1);
        }
      // The rim of this scale
      const far = Math.hypot(this.cam.x, this.cam.y) + (W + H) / 2 / this.zoom;
      if (far > EDGE) {
        const a0 = Math.atan2(this.cam.y, this.cam.x), span = Math.min(3.1, (W + H) / this.zoom / EDGE), n = Math.ceil((span * EDGE * this.zoom) / 5);
        for (let i = -n; i <= n; i++) {
          const a = a0 + (i / n) * span, w = art.noise(i * 0.13, t * 0.5) * 16;
          for (let k = 0; k < 3; k++) {
            const [x, y] = this.at(Math.cos(a) * (EDGE + (k * 9 + w) / this.zoom), Math.sin(a) * (EDGE + (k * 9 + w) / this.zoom));
            c.fillStyle = ['#c06aff', '#7a3ac0', '#3e1f80'][k];
            c.fillRect(Math.round(x), Math.round(y), 4 - k, 2);
          }
        }
      }
    }
    // One picture, bigger ones scaled up from the largest size there is
    put(kind, el, o, r, t, white = false, a = o.a || 0) {
      const [x, y] = this.at(o.x, o.y), R = r * this.zoom;
      if (x < -R - 4 || y < -R - 4 || x > this.W + R + 4 || y > this.H + R + 4) return;
      if (kind === 'dust' && R > 2.4) kind = el === 'ice' ? 'chip' : 'rock';
      const p = art.sprite(kind, el, Math.max(1, R), o.seed || 0, a, t, white), k = R > 90 || Math.abs(p.r - R) > Math.max(2, R * 0.2) ? R / p.r : 1;
      this.c.drawImage(p.canvas, Math.round(x - (p.w * k) / 2), Math.round(y - (p.h * k) / 2), Math.round(p.w * k), Math.round(p.h * k));
    }
    thing(o, t) {
      const m = this.game.me, R = o.r * this.zoom, d = Math.hypot(o.x - m.x, o.y - m.y);
      let r = o.r;
      if (o.r < m.R && d < m.R * 3 && !o.home) {
        // Close to the hole things are drawn out into a thread.
        const [x, y] = this.at(o.x, o.y), k = 1 - d / (m.R * 3), n = 3 + Math.round(R * 0.9);
        const v = Math.hypot(o.vx, o.vy) || 1;
        this.c.fillStyle = tones[o.el][1];
        for (let i = 1; i < n; i++) this.c.fillRect(Math.round(x - (o.vx / v) * i * (1 + k * 1.4)), Math.round(y - (o.vy / v) * i * (1 + k * 1.4)), i < n / 2 ? 2 : 1, i < n / 2 ? 2 : 1);
        r *= 1 - k * 0.45;
      }
      if (o.kind === 'star' || o.kind === 'sun') this.corona(o, R, t, o.r < m.R * 0.95);
      this.put(o.kind, o.el, o, r, t, this.game.t - (o.hit || -1) < 0.05 && (this.time * 20) & 1);
      if (o.home) this.people(o, d, t);
      else if (R > 13 && o.r > m.R * 0.95 && o.hp < o.r * 0.78 && Number.isFinite(o.hp)) this.bar(o, o.hp / (o.r * 0.8));
    }
    bar(o, v) {
      const [x, y] = this.at(o.x, o.y), w = 18, c = this.c;
      c.fillStyle = '#120828';
      c.fillRect(Math.round(x - w / 2) - 1, Math.round(y) - 2, w + 2, 4);
      c.fillStyle = '#ffd86a';
      c.fillRect(Math.round(x - w / 2), Math.round(y) - 1, Math.round(w * v), 2);
    }
    corona(o, R, t, safe) {
      if (R < 5) return;
      const [x, y] = this.at(o.x, o.y), c = this.c, n = Math.round(R * 1.4);
      if (x < -R * 2 || y < -R * 2 || x > this.W + R * 2 || y > this.H + R * 2) return;
      for (let i = 0; i < n; i++) {
        const a = art.hash(i, o.seed || 0) * TAU, k = (art.hash(i, 7) + t * 0.5) % 1;
        c.fillStyle = safe ? tones[o.el][k > 0.5 ? 2 : 1] : k > 0.5 ? '#d8384e' : '#ff963c';
        c.fillRect(Math.round(x + Math.cos(a) * R * (0.95 + k * 0.6)), Math.round(y + Math.sin(a) * R * (0.95 + k * 0.6)), k < 0.4 ? 2 : 1, k < 0.4 ? 2 : 1);
      }
    }
    // Lights and a small flag, so that nobody eats them by mistake
    people(o, d, t) {
      const c = this.c, [x, y] = this.at(o.x, o.y), R = Math.max(8, o.r * this.zoom) + 5, near = d < this.game.me.R * 7;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + t * 0.4;
        c.fillStyle = near && (t * 6) & 1 ? '#ff9a8a' : i & 1 ? '#b8ee86' : '#fbffdc';
        c.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R), 2, 2);
      }
    }
    pulses(g, t) {
      const list = [...g.things.filter((o) => o.kind === 'pulsar'), ...(g.boss?.kind === 'keeper' && g.status === 'play' ? [g.boss] : [])];
      if (!list.length) return;
      const c = this.c, b = g.beat, k = Math.min(1, b.t / (b.of || 1));
      for (const o of list)
        for (let i = 0; i < (o.arms || 2); i++) {
          const [x, y] = this.at(o.x, o.y), long = g.flash(o) * this.zoom;
          if (b.on) {
            const a = g.arm(o, b.n, i), w = 2 + Math.round((b.on / 0.26) * 5);
            for (const [col, q] of [['#2a86d8', w + 4], ['#6cc8f4', w + 1], ['#ffffff', Math.max(1, w - 3)]]) this.ray(x, y, a, o.r * this.zoom, long, q, col);
          }
          // Dots grow along the next line until the beat falls.
          const a = g.arm(o, b.n + 1, i);
          c.fillStyle = k > 0.65 ? '#ffb0c4' : '#6cc8f4';
          for (let s = o.r * this.zoom; s < long * Math.min(1, k * 1.5); s += 7) c.fillRect(Math.round(x + Math.cos(a) * s), Math.round(y + Math.sin(a) * s), k > 0.65 ? 2 : 1, k > 0.65 ? 2 : 1);
        }
    }
    ray(x, y, a, from, to, w, color, wild = 0) {
      const c = this.c, cos = Math.cos(a), sin = Math.sin(a), s = Math.max(1, w * 0.4);
      c.fillStyle = color;
      for (let i = from; i < to; i += s) {
        const q = Math.max(1, Math.round(w * (1 - (i / to) ** 3 * 0.7) + (wild ? (Math.random() - 0.5) * wild : 0)));
        c.fillRect(Math.round(x + cos * i - q / 2), Math.round(y + sin * i - q / 2), q, q);
      }
    }
    circle(x, y, r, wide, color, gap = 0) {
      const c = this.c, n = Math.ceil((r * TAU) / Math.max(1, wide * 0.8));
      if (n > 4000) return;
      c.fillStyle = color;
      for (let i = 0; i < n; i++) {
        if (gap && i % gap === 0) continue;
        const px = x + Math.cos((i / n) * TAU) * r, py = y + Math.sin((i / n) * TAU) * r;
        if (px > -4 && py > -4 && px < this.W + 4 && py < this.H + 4) c.fillRect(Math.round(px - wide / 2), Math.round(py - wide / 2), wide, wide);
      }
    }
    wave(w, t) {
      const [x, y] = this.at(w.x, w.y), r = w.r * this.zoom;
      ['#7a1a2a', '#d8384e', '#ff963c', '#ffe48c'].forEach((col, i) => this.circle(x, y, r - 9 + i * 3 + Math.sin(t * 20 + i), 3, col, i < 2 ? 3 : 0));
    }
    fort(b, t) {
      const g = this.game;
      if (g.status !== 'play') return;
      if (b.sweep > 0) {
        const [x, y] = this.at(b.x, b.y), long = 560 * g.pace * this.zoom;
        if (b.sweep > 1.1) for (let s = 0; s < long; s += 6) (this.c.fillStyle = (t * 12) & 1 ? '#ff7a6a' : '#ffffff'), this.c.fillRect(Math.round(x + Math.cos(b.ray) * s), Math.round(y + Math.sin(b.ray) * s), 2, 2);
        else for (const [col, w] of [['#8a1c44', 17], ['#ff7a6a', 12], ['#fff2b0', 6]]) this.ray(x, y, b.ray, b.r * this.zoom * 0.5, long, w, col, 3);
      }
      const hit = g.t - (b.hit || -1) < 0.06;
      this.put(b.name, '', b, b.r, t, hit, b.name === 'fort' ? 0 : b.a);
      for (const q of b.parts) this.put('pod', '', q, q.r, t, g.t - (q.hit || -1) < 0.06 && (t * 25) & 1), q.hp < q.max && this.bar(q, Math.max(0, q.hp / q.max));
    }
    // ---------- holes ----------
    other(h, t) {
      const g = this.game, [x, y] = this.at(h.x, h.y), R = h.R * this.zoom;
      if (h.near && h.laps && !h.asleep) {
        // How much of the circle round it is done
        const r = (h.R * 2.2 + g.me.R * 1.3) * this.zoom, n = 44, done = Math.abs(h.sweep) / TAU;
        for (let i = 0; i < n; i++) {
          const on = i / n < done, a = h.last - Math.sign(h.sweep || 1) * (i / n) * TAU;
          this.c.fillStyle = on ? '#ffe48c' : '#8a7ac8';
          this.c.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r) - 1, on ? 3 : 2, on ? 3 : 2);
        }
      }
      const angry = h.state === 'charge' && !h.dash && (t * 14) & 1;
      if (h.state === 'beams' && !h.asleep)
        for (const s of [0, Math.PI]) {
          const long = 520 * g.pace * this.zoom;
          if (h.warm > 0) for (let i = R; i < long; i += 6) (this.c.fillStyle = (t * 12) & 1 ? '#ff7a6a' : '#ffffff'), this.c.fillRect(Math.round(x + Math.cos(h.a + s) * i), Math.round(y + Math.sin(h.a + s) * i), 2, 2);
          else for (const [col, w] of [['#4a0c4e', 0.62], ['#dc4a5a', 0.42], ['#fff0b0', 0.18]]) this.ray(x, y, h.a + s, R, long, Math.max(2, h.R * this.zoom * w), col, 3);
        }
      if (h.state === 'inhale') for (let i = 0; i < 3; i++) this.circle(x, y, R * (1 + ((3 - ((t * 2.4 + i) % 3)) * 1.5)), 2, '#c8346c', 2);
      if (x < -R * 4 || y < -R * 4 || x > this.W + R * 4 || y > this.H + R * 4) return;
      art.hole(this.c, this.W, this.H, x, y, R, { ramp: art.glow[angry ? 'white' : h.who === 'first' ? 'first' : h.who === 'grump' ? 'iron' : 'rage'], disk: 0.25 + 0.6 * (h.laps / h.of), tilt: h.who === 'first' ? 0.3 : 0.5, t, speed: h.state === 'inhale' ? 3 : 1.2, lens: R > 34 ? 2.8 : 3.6 });
    }
    pale(b, t) {
      const [x, y] = this.at(b.x, b.y), R = b.r * this.zoom, hit = this.game.t - (b.hit || -1) < 0.06;
      for (let i = 0; i < (b.gush ? 5 : 2); i++) this.circle(x, y, R * (1 + ((t * (b.gush ? 3 : 1) + i) % 5)), 2, b.gush ? '#d4f8ff' : '#3a7ac0', 2);
      art.hole(this.c, this.W, this.H, x, y, R, { ramp: art.glow[hit ? 'rage' : 'white'], disk: 0.5 + (b.gush ? 0.5 : 0), tilt: 0.25, t: -t, speed: 1.4, lens: 3, white: true });
    }
    me(g, dt, t) {
      const m = g.me, over = g.status === 'over', [x, y] = this.at(m.x, m.y),
        R = Math.max(2, m.R * this.zoom * (over ? Math.max(0.1, 1 - (this.gone = (this.gone || 0) + dt) * 1.2) : 1));
      if (!over) this.gone = 0;
      const blink = g.safe && g.t > 2.2 && (t * 14) & 1;
      art.hole(this.c, this.W, this.H, x, y, R, { ramp: g.netted ? art.glow.iron : blink ? art.glow.white : art.blend(g.mix), disk: 0.12 + this.disk * 0.88, tilt: -0.35 + m.vx / 900 / g.pace, t, speed: 1 + this.disk + (g.jetting ? 2 : 0), lens: R > 30 ? 3 : 4.2 });
      if (g.jetting) {
        const b = g.beam, w = b.wide * 2 * this.zoom;
        for (const [a, long] of [[g.aim, b.long], [g.aim + Math.PI, b.long * b.tail]]) jet.forEach((col, i) => this.ray(x, y, a, R * 0.95, long * this.zoom * (1 - i * 0.05), Math.max(1, w * [1, 0.72, 0.45, 0.2][i]), col, 2.5));
      } else if (g.disk > 15) {
        // Where the jet would go
        this.c.fillStyle = '#ffd86a';
        for (let i = 0; i < 3; i++) this.c.fillRect(Math.round(x + Math.cos(g.aim) * (R * 3 + i * 4)), Math.round(y + Math.sin(g.aim) * (R * 3 + i * 4)), 2 - (i > 1), 2 - (i > 1));
      }
      if (g.netted) for (let i = 0; i < 3; i++) this.circle(x, y, R * (1.3 + i * 0.6), 1, '#ffd24a', 3);
      if (g.has('moons')) for (const s of g.moons) this.put('moon', 'ice', { ...s, seed: 3 }, m.R * 0.34, t);
      for (let i = 0; i < g.lit; i++) {
        const a = t * 1.3 + (i * TAU) / g.lit, q = R * 3.1 + 3;
        this.c.fillStyle = '#ff963c';
        this.c.fillRect(Math.round(x + Math.cos(a) * q) - 2, Math.round(y + Math.sin(a) * q * 0.7) - 2, 4, 4);
        this.c.fillStyle = '#fff6cc';
        this.c.fillRect(Math.round(x + Math.cos(a) * q) - 1, Math.round(y + Math.sin(a) * q * 0.7) - 1, 2, 2);
      }
    }
    foes(g, t) {
      for (const f of g.foes) {
        if (f.lock) {
          const [x, y] = this.at(f.x, f.y);
          this.c.fillStyle = '#ff7a6a';
          for (let s = 6; s < 260; s += 6) this.c.fillRect(Math.round(x + Math.cos(f.lock) * s), Math.round(y + Math.sin(f.lock) * s), 1, 1);
        }
        this.put(f.kind, '', f, f.r * 1.25, t, g.t - (f.hit || -1) < 0.06 && (t * 25) & 1);
      }
    }
    shot(s, t) {
      const c = this.c, [x, y] = this.at(s.x, s.y), r = Math.max(2, s.r * this.zoom);
      if (x < -20 || y < -20 || x > this.W + 20 || y > this.H + 20) return;
      if (s.kind === 'bolt') {
        const a = Math.atan2(s.vy, s.vx);
        this.ray(x, y, a + Math.PI, 0, 11, 3, '#d8384e');
        c.fillStyle = '#ffffff';
        c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      } else if (s.kind === 'ball') {
        for (const [col, k] of [['#120828', 1.5], ['#d8384e', 1.15], ['#ffb07a', 0.75], ['#ffffff', 0.35]]) this.blob(x, y, r * k, col);
      } else if (s.kind === 'net') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + t * 3;
          c.fillStyle = i & 1 ? '#ffd24a' : '#fff2b0';
          c.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r) - 1, 2, 2);
          for (let k = 2; k < r - 1; k += 3) c.fillRect(Math.round(x + Math.cos(a) * k), Math.round(y + Math.sin(a) * k), 1, 1);
        }
      } else {
        const soon = s.t > 9.5 || Math.hypot(s.x - this.game.me.x, s.y - this.game.me.y) < this.game.me.R * 4;
        this.blob(x, y, r + 1, '#120828');
        this.blob(x, y, r, '#4a4478');
        for (let i = 0; i < 4; i++) (c.fillStyle = '#ffd24a'), c.fillRect(Math.round(x + Math.cos(i * 1.57 + t) * (r + 1)) - 1, Math.round(y + Math.sin(i * 1.57 + t) * (r + 1)) - 1, 2, 2);
        c.fillStyle = (t * (soon ? 12 : 3)) & 1 ? '#ff5a6a' : '#ffd0c0';
        c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      }
    }
    blob(x, y, r, color) {
      this.c.fillStyle = color;
      r = Math.max(0.6, r);
      for (let j = -Math.ceil(r); j <= r; j++) {
        const w = Math.sqrt(Math.max(0, r * r - j * j));
        if (w > 0.3) this.c.fillRect(Math.round(x - w), Math.round(y + j), Math.max(1, Math.round(w * 2)), 1);
      }
    }
    effects(dt, over) {
      const c = this.c;
      if (!over) {
        for (const b of this.bits) {
          b.life -= dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const [x, y] = this.at(b.x, b.y);
          c.fillStyle = b.color;
          c.fillRect(Math.round(x), Math.round(y), b.size, b.size);
        }
        this.bits = this.bits.filter((b) => b.life > 0);
        return;
      }
      for (const r of this.rings) {
        r.t += dt;
        const k = Math.min(1, r.t / r.last), [x, y] = this.at(r.x, r.y);
        this.circle(x, y, r.r * this.zoom * (1 - (1 - k) ** 3), Math.max(1, Math.round(r.wide * (1 - k))), r.color, k > 0.6 ? 2 : 0);
      }
      this.rings = this.rings.filter((r) => r.t < r.last);
      c.font = '10px ArcadePixel, monospace';
      c.textAlign = 'center';
      for (const w of this.words) {
        w.t += dt;
        const [x, y] = this.at(w.x, w.y);
        c.fillStyle = '#120828';
        c.fillText(w.text, Math.round(x) + 1, Math.round(y - w.t * 14) + 1);
        c.fillStyle = w.color;
        c.fillText(w.text, Math.round(x), Math.round(y - w.t * 14));
      }
      this.words = this.words.filter((w) => w.t < w.last);
    }
    // Small arrows at the edge for what is out of sight
    pointers(g, t) {
      if (g.status !== 'play') return;
      const list = g.foes.filter((f) => f.lock).map((f) => [f, '#ff7a6a']);
      for (const o of g.things) if (o.home && Math.hypot(o.x - g.me.x, o.y - g.me.y) < 460 * g.pace) list.push([o, '#b8ee86']);
      if (g.boss) list.push([g.boss, '#ff5a6a']);
      for (const h of g.holes) if (h.who !== 'grump' || h.near) list.push([h, '#ff5a6a']);
      const c = this.c, top = 40;
      for (const [o, col] of list) {
        const [x, y] = this.at(o.x, o.y);
        if (x > 4 && y > 4 && x < this.W - 4 && y < this.H - 4) continue;
        const a = Math.atan2(y - this.cy, x - this.cx), k = Math.min((this.W / 2 - 12) / Math.abs(Math.cos(a)), (Math.sin(a) < 0 ? this.cy - top : this.H - this.cy - 12) / Math.abs(Math.sin(a) || 1e-6)),
          px = this.cx + Math.cos(a) * k, py = this.cy + Math.sin(a) * k;
        c.fillStyle = col;
        for (let i = 0; i < 5; i++) for (const s of [-1, 1]) c.fillRect(Math.round(px - Math.cos(a) * i * 1.5 - Math.sin(a) * s * i), Math.round(py - Math.sin(a) * i * 1.5 + Math.cos(a) * s * i), 2, 2);
      }
    }
  }
  window.EaterView = View;
})();
