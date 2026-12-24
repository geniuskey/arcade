'use strict';
// Draws a room on a small canvas: painted sky, neon floor, rocks, everything alive, then the dark.
(() => {
  const art = window.SerpentArt;
  const { GAP, HEAD, inside, edge, area, far } = window.Serpent;
  const TAU = Math.PI * 2;
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const glow = { '': '#7dff4a', spark: '#ff9a3a', shield: '#5ac8ff', thorn: '#ff5a7c', wing: '#dfe6ff', bell: '#ffe04a' };
  const rocks = [
    ['#0c1a3c', '#1d3a6c', '#2f5c98', '#5a94cc'],
    ['#1c1044', '#3a2478', '#5c40ac', '#9478e0'],
    ['#24161a', '#4c2e2c', '#7a4a38', '#b87c50'],
    ['#260a1c', '#54182e', '#8a2c40', '#c85a5c'],
    ['#04141c', '#0c2e3a', '#165058', '#2f8c84'],
    ['#160a30', '#38186c', '#6430a8', '#a868e8'],
  ];
  const back = new Image();
  back.src = '../assets/arcade/galaxy.webp';

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm; // reduced motion
      this.time = 0;
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight;
      const k = Math.max(1, Math.floor(Math.min(h / 300, w / 250) * dpr + 0.35));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
        this.night = art.paper(W, H);
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
      this.zoom = k / dpr; // css pixels to one unit
    }
    load(game) {
      this.game = game;
      this.bits = [];
      this.rings = [];
      this.loops = [];
      this.words = [];
      this.shake = this.flash = this.freeze = this.gulp = 0;
      this.end = this.figure = null;
      this.shade = game.dark ? 1 : 0;
      this.fit();
      this.paint();
      this.cam = this.aim();
    }
    // The floor and the rocks never change, so they are painted once.
    paint() {
      const g = this.game,
        m = 26,
        p = (this.floor = art.paper(g.w + m * 2, g.h + m * 2)),
        c = p.c;
      const [dark, bright] = g.sky.floor;
      this.edge = m;
      c.translate(m, m);
      c.globalAlpha = 0.8;
      c.fillStyle = dark;
      c.fillRect(0, 0, g.w, g.h);
      c.globalAlpha = 1;
      for (const [a, w] of [[0.1, 3], [0.36, 1]]) {
        c.globalAlpha = a;
        c.fillStyle = bright;
        for (let x = 40; x < g.w; x += 40) c.fillRect(x - (w >> 1), 0, w, g.h);
        for (let y = 40; y < g.h; y += 40) c.fillRect(0, y - (w >> 1), g.w, w);
      }
      for (let x = 40; x < g.w; x += 40) for (let y = 40; y < g.h; y += 40) (c.globalAlpha = 0.6), c.fillRect(x - 1, y, 3, 1), c.fillRect(x, y - 1, 1, 3);
      for (const [o, a] of [[5, 0.12], [3, 0.25], [1, 1]]) {
        c.globalAlpha = a;
        c.strokeStyle = bright;
        c.lineWidth = o === 1 ? 2 : o * 2;
        c.strokeRect(-1, -1, g.w + 2, g.h + 2);
      }
      c.globalAlpha = 1;
      const tone = rocks[g.endless ? 0 : g.region];
      g.walls.forEach((w, n) => {
        const l = Math.hypot(w[2] - w[0], w[3] - w[1]),
          steps = Math.max(1, Math.round(l / (w[4] * 1.15)));
        for (const pass of [0, 1])
          for (let i = 0; i <= steps; i++) {
            // a little unevenness, so that it looks like a heap and not like a spine
            const off = steps > 1 ? w[4] * 0.32 : 0,
              x = w[0] + ((w[2] - w[0]) * i) / steps + (hash(n * 9 + i) - 0.5) * off,
              y = w[1] + ((w[3] - w[1]) * i) / steps + (hash(n * 7 + i + 40) - 0.5) * off,
              r = w[4] * (steps > 1 ? 0.95 + hash(n + i * 3) * 0.22 : 1);
            if (!pass) {
              c.fillStyle = '#02061266';
              c.beginPath();
              c.arc(x + 3, y + 5, r + 1, 0, TAU);
              c.fill();
            } else art.rock(c, x, y, r + 1, n * 97 + i * 31 + 7, tone);
          }
      });
      // rocks that reach over the rim are cut off
      c.globalCompositeOperation = 'destination-in';
      c.fillRect(-9, -9, g.w + 18, g.h + 18);
    }
    aim() {
      const g = this.game,
        h = g.head,
        lead = Math.min(this.W, this.H) * 0.13;
      const axis = (p, size, view, a, b) => (size + a + b <= view ? (size + b - a) / 2 : Math.max(view / 2 - a, Math.min(size + b - view / 2, p)));
      const top = 58 / this.zoom,
        low = (document.body.classList.contains('touch') && this.H > this.W ? 130 : 30) / this.zoom;
      return { x: axis(h.x + Math.cos(h.a) * lead, g.w, this.W, 14, 14), y: axis(h.y + Math.sin(h.a) * lead, g.h, this.H, top, low) };
    }
    sx(x) {
      return Math.round(this.W / 2 + x - this.cam.x);
    }
    sy(y) {
      return Math.round(this.H / 2 + y - this.cam.y);
    }
    // From a point on the page to the room.
    room(x, y) {
      return { x: x / this.zoom - this.W / 2 + this.cam.x, y: y / this.zoom - this.H / 2 + this.cam.y };
    }
    seen(p, r = 20) {
      const x = this.sx(p.x),
        y = this.sy(p.y);
      return x > -r && y > -r && x < this.W + r && y < this.H + r;
    }
    put(img, x, y) {
      this.c.drawImage(img, this.sx(x) - (img.width >> 1), this.sy(y) - (img.height >> 1));
    }
    light(x, y, r, color, a = 1) {
      this.c.globalAlpha = a;
      this.put(art.light(r, color), x, y);
      this.c.globalAlpha = 1;
    }

    // ---------- what the game tells ----------
    burst(p, color, n, power = 70, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          v = power * (0.3 + Math.random());
        this.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.35 + Math.random() * 0.4, color, size });
      }
      if (this.bits.length > 500) this.bits.splice(0, this.bits.length - 500);
    }
    ring(p, color, r, speed = 130) {
      this.rings.push({ x: p.x, y: p.y, color, r: 4, to: r, speed });
    }
    word(p, text, color) {
      this.words.push({ x: p.x, y: p.y - 12, text, color, t: 0 });
    }
    kick(n) {
      if (!this.calm) this.shake = Math.max(this.shake, n);
    }
    hear(name, d) {
      const g = this.game,
        h = g.head;
      if (name === 'loop') {
        this.loops.push({ poly: d.poly, t: 0, n: d.n, all: d.poly.length });
        if (d.n) {
          this.freeze = Math.min(0.16, 0.035 + d.n * 0.025);
          this.kick(1.5 + d.n * 1.4);
          const m = d.poly.reduce((a, p) => ({ x: a.x + p.x / d.poly.length, y: a.y + p.y / d.poly.length }), { x: 0, y: 0 });
          this.ring(m, '#c8ff4a', 60 + d.n * 24);
          if (d.n > 1) this.word(m, d.n + '개!', '#fff3a0');
        }
      } else if (name === 'star') this.burst(d, '#ffd23c', 22, 90), this.ring(d, '#fff3a0', 70);
      else if (name === 'faint') this.burst(d, '#c8a0ff', 20, 80), this.ring(d, '#e8d0ff', 60);
      else if (name === 'secret') this.flash = 0.6;
      else if (name === 'catch') this.burst(d, glow[d.bead] || '#d88aff', 14, 80);
      else if (name === 'slay' || name === 'crack') this.burst(d, name === 'crack' ? '#8ad8ff' : '#ffb27a', 14, 100);
      else if (name === 'shake') this.burst(d, '#d88aff', 6, 60);
      else if (name === 'bonk') this.burst(d, '#fff3a0', 12, 90), this.kick(2);
      else if (name === 'seal') this.burst(d, '#7dffe0', 26, 100, 3), this.ring(d, '#7dffe0', 80), this.kick(4);
      else if (name === 'shut') this.burst(d, '#c25bff', 26, 90), this.ring(d, '#c25bff', 60);
      else if (name === 'bite') this.burst(d, '#ff5a6a', 9, 60), (this.gulp = 1);
      else if (name === 'sip') this.burst(d, glow[d.kind], 7, 50), (this.gulp = 1);
      else if (name === 'awake') this.ring(h, glow[d.kind], 110, 190), this.burst(h, glow[d.kind], 26, 110), (this.flash = 0.25);
      else if (name === 'block') this.ring(h, '#6fd4ff', 50), this.burst(h, '#d6fbff', 16, 110);
      else if (name === 'prick') this.burst(d, '#ff5a7c', 18, 110);
      else if (name === 'hurt') this.burst(h, '#c8ff4a', 24, 130), this.kick(8), (this.flash = 0.45), (this.freeze = 0.09), (this.red = 1);
      else if (name === 'cut') this.burst(d, '#c8ff4a', 16, 110), this.kick(5), this.word(d, '-' + d.lost, '#ff8a9a'), (this.red = 0.7);
      else if (name === 'dash') this.burst(d, '#ffa03a', 12, 70), this.kick(1.5);
      else if (name === 'warp') this.ring(d, '#c25bff', 40), this.ring(d.to, '#54deff', 40);
      else if (name === 'pop') this.burst(d, '#9af0d0', 4, 40);
      else if (name === 'spit') this.burst(d, '#ffd23c', 5, 50);
      else if (name === 'thud') this.burst(d, '#d8a070', 20, 120, 3), this.kick(6);
      else if (name === 'clink') this.ring(d, '#a8b4ec', 46);
      else if (name === 'ringed') this.loops.push({ poly: d.poly, t: 0, n: 1, all: d.poly.length, red: true });
      else if (name === 'bosshit') this.burst(d, '#fff3a0', 46, 150, 3), this.ring(d, '#ffffff', 150, 260), this.kick(11), (this.flash = 0.7), (this.freeze = 0.16);
      else if (name === 'bossdead') this.burst(d, '#ffffff', 60, 190, 3), this.ring(d, '#ffd23c', 260, 200);
      else if (name === 'wrap' || name === 'dim' || name === 'free') this.burst(d, '#fff3a0', 22, 100), this.kick(3);
      else if (name === 'ripple') this.ring(d, '#c25bff', 90, 160);
      else if (name === 'bare') this.burst(d, '#c25bff', 60, 160, 3), this.kick(8), (this.flash = 0.4);
      else if (name === 'hug' || name === 'calm') this.ring(d, '#ffe9a0', 260, 120), this.burst(d, '#ffe9a0', 50, 100), (this.flash = 0.5);
      else if (name === 'figure') (this.figure = 0), (this.flash = 0.5), g.stars.forEach((s) => this.burst(s, '#ffd23c', 16, 90));
      else if (name === 'over') {
        this.end = 'over';
        this.kick(12);
        this.flash = 0.6;
        [h, ...g.body].forEach((p) => this.burst(p, '#8aff4a', 7, 110));
      } else if (name === 'clear') (this.end = 'clear'), this.ring(h, '#fff3a0', 260, 260), (this.flash = 0.5);
    }

    // ---------- a frame ----------
    draw(dt) {
      this.fit();
      const { c, W, H, game: g } = this;
      this.time += dt;
      const t = this.time;
      for (const [k, rate] of [['shake', 7], ['flash', 5]]) this[k] *= Math.exp(-dt * rate);
      this.gulp = Math.max(0, this.gulp - dt * 2.4);
      this.red = Math.max(0, (this.red || 0) - dt * 1.6);
      const to = this.aim(),
        ease = 1 - Math.exp(-dt * 4.5);
      if (far(to, this.cam) > 260) this.cam = to; // through a wormhole
      this.cam.x += (to.x - this.cam.x) * ease;
      this.cam.y += (to.y - this.cam.y) * ease;
      const cam = this.cam;
      if (this.shake > 0.4) this.cam = { x: cam.x + (Math.random() - 0.5) * this.shake, y: cam.y + (Math.random() - 0.5) * this.shake };

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.fillStyle = '#040820';
      c.fillRect(0, 0, W, H);
      if (back.naturalWidth) {
        const k = Math.max((W + 60) / back.width, (H + 60) / back.height),
          bw = Math.ceil(back.width * k),
          bh = Math.ceil(back.height * k);
        c.globalAlpha = 0.7;
        c.drawImage(back, Math.round((W - bw) / 2 - (cam.x - g.w / 2) * 0.06), Math.round((H - bh) / 2 - (cam.y - g.h / 2) * 0.06), bw, bh);
        c.globalAlpha = 1;
      }
      c.drawImage(this.floor.canvas, this.sx(0) - this.edge, this.sy(0) - this.edge);
      this.gates(g, t);
      this.figures(g, t);
      for (const o of g.holes) this.hole(o, t);
      for (const p of g.portals) this.portal(p, t);
      if (g.exit?.open) this.exit(g.exit, t);
      const hint = this.end ? null : this.wish(g);
      this.areas(dt, hint);
      this.things(g, t, hint);
      if (g.boss) this.boss(g, g.boss, t);
      for (const f of g.foes) this.foe(g, f, t, hint);
      if (this.end !== 'over') this.serpent(g, t);
      if (g.boss?.kind === 'hollow') this.crown(g.boss, t);
      this.shots(g, t);
      this.effects(dt);
      this.dark(g, dt, t);
      this.pointers(g, t);
      this.cam = cam;
      if (this.red > 0 || g.len < 9) {
        c.fillStyle = `rgba(255,40,80,${Math.max(this.red * 0.22, g.len < 9 && !this.end ? 0.06 + Math.sin(t * 7) * 0.03 : 0).toFixed(3)})`;
        c.fillRect(0, 0, W, H);
      }
      if (this.flash > 0.02) {
        c.fillStyle = `rgba(255,255,255,${(this.flash * (this.calm ? 0.12 : 0.5)).toFixed(3)})`;
        c.fillRect(0, 0, W, H);
      }
    }
    // The loop that would close if the head went on, and what it would hold.
    wish(g) {
      if (g.rest > 0) return null;
      const k = g.meet(46);
      if (k < 0) return null;
      const b = g.body[k],
        h = g.head;
      if (Math.cos(Math.atan2(b.y - h.y, b.x - h.x) - h.a) < -0.2) return null;
      const poly = g.ring(k);
      return area(poly) < 700 ? null : { poly, to: b, has: (p) => inside(poly, p), near: 1 - far(b, h) / 46 };
    }
    trace(poly) {
      const c = this.c;
      c.beginPath();
      for (const p of poly) c.lineTo(this.sx(p.x), this.sy(p.y));
      c.closePath();
    }
    areas(dt, hint) {
      const c = this.c;
      if (hint) {
        c.globalAlpha = 0.07 + hint.near * 0.12;
        c.fillStyle = '#c8ff4a';
        this.trace(hint.poly);
        c.fill();
        c.globalAlpha = 1;
        const h = this.game.head;
        for (let s = 8; s < far(h, hint.to) - 4; s += 5) {
          const q = s / far(h, hint.to);
          c.fillRect(this.sx(h.x + (hint.to.x - h.x) * q) - 1, this.sy(h.y + (hint.to.y - h.y) * q) - 1, 2, 2);
        }
      }
      this.loops = this.loops.filter((l) => (l.t += dt) < 0.55);
      for (const l of this.loops) {
        const f = 1 - l.t / 0.55;
        c.globalAlpha = f * (l.n ? 0.75 : 0.3);
        c.fillStyle = l.red ? '#ff4a5a' : l.n ? '#eaffb0' : '#7dff4a';
        this.trace(l.poly);
        c.fill();
        c.globalAlpha = f;
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    gates(g, t) {
      const c = this.c;
      for (const w of g.gates) {
        const n = Math.max(1, Math.round(Math.hypot(w[2] - w[0], w[3] - w[1]) / 7));
        for (let i = 0; i <= n; i++) {
          const x = this.sx(w[0] + ((w[2] - w[0]) * i) / n),
            y = this.sy(w[1] + ((w[3] - w[1]) * i) / n),
            up = Math.sin(t * 6 + i * 0.9) > 0;
          c.fillStyle = up ? '#7dffe0' : '#2f9c94';
          c.fillRect(x - 3, y - 3, 6, 6);
          c.fillStyle = '#e0fff8';
          c.fillRect(x - 1, y - 1, 2, 2);
        }
      }
      for (const s of g.seals) {
        if (s.broken) continue;
        this.light(s.x, s.y, 26, '#7dffe0', 0.4 + Math.sin(t * 3) * 0.1);
        this.put(art.seal, s.x, s.y);
        this.dashes(s, 20, '#7dffe0', t);
      }
    }
    // A dotted circle says: go round this.
    dashes(p, r, color, t) {
      const c = this.c;
      c.fillStyle = color;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + t * 0.7;
        c.fillRect(this.sx(p.x + Math.cos(a) * r), this.sy(p.y + Math.sin(a) * r), 1, 1);
      }
    }
    figures(g, t) {
      const c = this.c;
      if (!g.stars.length) return;
      if (this.figure !== null) this.figure += 1 / 60;
      for (const [a, b] of g.room.links) {
        const p = g.stars[a],
          q = g.stars[b],
          on = p.lit && q.lit,
          n = Math.round(far(p, q) / (on ? 3 : 9));
        for (let i = 1; i < n; i++) {
          const x = this.sx(p.x + ((q.x - p.x) * i) / n),
            y = this.sy(p.y + ((q.y - p.y) * i) / n);
          if (on) {
            const wave = this.figure !== null && Math.sin(i * 0.25 - t * 7) > 0.6;
            c.fillStyle = wave ? '#ffffff' : '#ffd86a';
            c.globalAlpha = wave ? 1 : 0.7;
            c.fillRect(x - 1, y - 1, wave ? 3 : 2, wave ? 3 : 2);
          } else (c.globalAlpha = 0.4), (c.fillStyle = '#8fa8e8'), c.fillRect(x, y, 1, 1);
        }
      }
      c.globalAlpha = 1;
      g.stars.forEach((s, i) => {
        if (!this.seen(s, 40)) return;
        if (s.lit) this.light(s.x, s.y, 30, '#ffd23c', 0.55 + Math.sin(t * 3 + i) * 0.12);
        else this.dashes(s, 19, '#b8c8ff', t + i);
        this.put(art.star[s.lit ? 1 : 0], s.x, s.y + (s.lit ? Math.sin(t * 2 + i) : 0));
      });
      g.faint.forEach((s, i) => {
        const on = Math.sin(t * 1.7 + i * 2.1),
          x = this.sx(s.x),
          y = this.sy(s.y),
          r = s.found ? 5 : on > 0.82 ? 4 : on > 0.3 ? 2 : 1;
        c.fillStyle = s.found ? '#f0d8ff' : '#b890f0';
        if (s.found) this.light(s.x, s.y, 24, '#c8a0ff', 0.6), (c.fillStyle = '#f0d8ff');
        c.fillRect(x - r, y, r * 2 + 1, 1);
        c.fillRect(x, y - r, 1, r * 2 + 1);
      });
    }
    exit(e, t) {
      const c = this.c;
      this.light(e.x, e.y, 46, '#ffe9a0', 0.7);
      for (let i = 0; i < 3; i++) {
        const r = 8 + ((t * 14 + i * 8) % 24);
        c.globalAlpha = 1 - (r - 8) / 24;
        c.strokeStyle = '#fff3a0';
        c.lineWidth = 2;
        c.strokeRect(this.sx(e.x - r / 2) + 0.5, this.sy(e.y - r / 2) + 0.5, r, r);
      }
      c.globalAlpha = 1;
      this.put(art.star[1], e.x, e.y + Math.sin(t * 4) * 2);
    }
    hole(o, t) {
      const c = this.c;
      if (o.shut || !this.seen(o, 110)) return;
      this.light(o.x, o.y, 60, '#8c48d8', 0.55);
      for (let i = 0; i < 44; i++) {
        const q = (hash(i) + t * 0.22) % 1,
          r = 88 * (1 - q) + 8,
          a = i * 2.4 + t * 1.1 + q * 4;
        c.globalAlpha = q;
        c.fillStyle = i % 3 ? '#c25bff' : '#ffd0ff';
        c.fillRect(this.sx(o.x + Math.cos(a) * r), this.sy(o.y + Math.sin(a) * r), 2, 2);
      }
      c.globalAlpha = 1;
      for (const [r, col] of [[14, '#e08aff'], [12, '#6a2fb0'], [10, '#02000a']]) this.disc(o.x, o.y, r, col);
      this.dashes(o, 26, '#ffd0ff', -t);
    }
    disc(x, y, r, color) {
      const c = this.c;
      c.fillStyle = color;
      c.beginPath();
      c.arc(this.sx(x), this.sy(y), r, 0, TAU);
      c.fill();
    }
    portal(p, t) {
      const c = this.c,
        n = this.game.portals.indexOf(p) >> 1,
        tone = [['#54deff', '#1f6fb4'], ['#ff9af0', '#8a2fc0'], ['#ffe04a', '#a8701c']][n % 3];
      if (!this.seen(p, 30)) return;
      this.light(p.x, p.y, 30, tone[0], 0.5);
      for (let i = 0; i < 3; i++) {
        const r = 14 - i * 4,
          a = t * (3 + i) + i;
        c.strokeStyle = i % 2 ? '#ffffff' : tone[0];
        c.lineWidth = 2;
        c.beginPath();
        c.arc(this.sx(p.x), this.sy(p.y), r, a, a + 4.6);
        c.stroke();
      }
      this.disc(p.x, p.y, 4, tone[1]);
    }
    things(g, t, hint) {
      const c = this.c;
      for (const a of g.apples) {
        if (!this.seen(a)) continue;
        const pop = Math.min(1, a.t * 4);
        if (hint?.has(a)) this.light(a.x, a.y, 16, '#ff7a8a', 0.8);
        c.fillStyle = '#02061255';
        c.fillRect(this.sx(a.x) - 4, this.sy(a.y) + 7, 9, 2);
        if (pop < 1) c.globalAlpha = pop;
        this.put(art.apple, a.x, a.y - Math.abs(Math.sin(t * 2.4 + a.x)) * 2);
        c.globalAlpha = 1;
      }
      for (const b of g.beads) {
        if (!this.seen(b) || (b.life < 2.5 && Math.sin(t * 22) > 0.3)) continue;
        if (b.life && !b.kind) this.put(art.tail[''][1][art.turn(b.x)], b.x, b.y);
        else {
          this.light(b.x, b.y, 15, glow[b.kind], hint?.has(b) ? 0.9 : 0.5);
          this.put(art.bead[b.kind], b.x, b.y + Math.sin(t * 3 + b.x) * 1.5);
        }
      }
    }

    // ---------- the living ----------
    foe(g, f, t, hint) {
      if (!this.seen(f, 40)) return;
      const c = this.c,
        a = art.turn(f.a),
        step = Math.floor(t * 9 + f.x) & 1;
      if (f.born < 1) {
        c.globalAlpha = f.born * 0.7;
        this.dashes(f, 18 * (1.4 - f.born), '#ff8a9a', t * 4);
      }
      if (hint?.has(f)) this.light(f.x, f.y, 18, '#eaffb0', 0.9);
      if (f.type === 'adder') {
        for (let i = f.body.length - 1; i >= 0; i--) this.put(i > 4 ? art.tail.red[1][art.turn(f.body[i].a)] : art.adder.body[art.turn(f.body[i].a)], f.body[i].x, f.body[i].y);
        this.put(art.adder.head[a], f.x, f.y);
      } else if (f.type === 'mite') this.put(art.mite[f.daze > 0 ? 0 : step][a], f.x, f.y);
      else if (f.type === 'moth') this.shadow(f, 5), this.put(art.moth[Math.floor(t * 14 + f.y) & 1][a], f.x, f.y - 5);
      else if (f.type === 'roller') this.put(art.roller[art.turn(f.t * 5)], f.x, f.y);
      else if (f.type === 'beetle') this.put(art.beetle[f.shell ? 0 : 1][a], f.x, f.y);
      else if (f.type === 'spitter') this.put(art.spitter[f.warn > 0 && Math.sin(t * 30) > -0.4 ? 1 : 0], f.x, f.y + (f.warn > 0 ? 1 : 0));
      else this.put(art.lurker[a], f.x, f.y);
      if (f.bead && f.type !== 'lurker') this.put(art.bead[f.bead], f.x, f.y - (f.type === 'moth' ? 6 : 1));
      if (f.daze > 0) this.stars(f, 9, t);
      if (f.on !== undefined) {
        // how long until it has gnawed through
        const q = f.gnaw / g.foeKinds.types[f.type].clings;
        c.fillStyle = '#1a0a2c';
        c.fillRect(this.sx(f.x) - 7, this.sy(f.y) - 14, 14, 4);
        c.fillStyle = q < 0.4 && Math.sin(t * 26) > 0 ? '#ffffff' : '#ff4a6a';
        c.fillRect(this.sx(f.x) - 6, this.sy(f.y) - 13, Math.ceil(12 * q), 2);
      }
      c.globalAlpha = 1;
    }
    shadow(p, r) {
      this.c.fillStyle = '#02061266';
      this.c.fillRect(this.sx(p.x) - r, this.sy(p.y) + 7, r * 2, 3);
    }
    stars(p, r, t) {
      const c = this.c;
      c.fillStyle = '#fff3a0';
      for (let i = 0; i < 4; i++) {
        const a = t * 5 + (i * TAU) / 4;
        c.fillRect(this.sx(p.x + Math.cos(a) * r) - 1, this.sy(p.y - r + Math.sin(a) * 3) - 1, 2, 2);
      }
    }
    serpent(g, t) {
      const c = this.c,
        h = g.head,
        n = g.body.length;
      const blink = g.safe > 0 && !this.end && Math.sin(t * 34) > 0.25 && g.t > 1.5;
      c.fillStyle = '#02061255';
      for (const b of g.body) c.fillRect(this.sx(b.x) - 3, this.sy(b.y) + 4, 9, 5);
      // awake beads shine
      for (let i = 0; i < n; i++) if (g.awake[i] && i % 3 === 1) this.light(g.body[i].x, g.body[i].y, 17, glow[g.kinds[i]], 0.5 + Math.sin(t * 5 + i) * 0.15);
      const cling = new Set(g.foes.filter((f) => f.on !== undefined).map((f) => f.on));
      for (let i = n - 1; i >= 0; i--) {
        const b = g.body[i],
          a = art.turn(b.a),
          kind = g.kinds[i] || '',
          end = n - 1 - i;
        if (cling.has(i) && Math.sin(t * 30) > 0) continue;
        const wave = this.gulp && Math.abs(i - (1 - this.gulp) * n) < 1.5; // the bite travels down the body
        if (blink) c.globalAlpha = 0.45;
        this.put(!kind && end < 3 ? art.tail[''][end === 0 ? 2 : end === 1 ? 1 : 0][a] : art.scale[kind][a], b.x, b.y - (wave ? 1 : 0));
        if (wave) this.put(art.scale[kind][a], b.x, b.y + 1);
        if (g.awake[i] && Math.floor(t * 8) % 12 === i % 12) (c.globalAlpha = 0.6), (c.fillStyle = '#ffffff'), c.fillRect(this.sx(b.x) - 3, this.sy(b.y) - 3, 6, 6);
        c.globalAlpha = 1;
      }
      const near = g.apples.some((q) => far(q, h) < 46),
        a = art.turn(h.a);
      if (near || Math.sin(t * 2.3) > 0.75) this.put(art.tongue[a], h.x + Math.cos(h.a) * 14, h.y + Math.sin(h.a) * 14);
      if (g.dash > 0) {
        this.light(h.x, h.y, 26, '#ffa03a', 0.9);
        this.burst({ x: h.x - Math.cos(h.a) * 8, y: h.y - Math.sin(h.a) * 8 }, '#ffca5c', 2, 30);
      }
      if (blink) c.globalAlpha = 0.5;
      this.put((g.safe > 1 && g.t > 1.5 ? art.hurt : art.head)[a], h.x, h.y);
      c.globalAlpha = 1;
      if (g.power.shield && g.shield <= 0) {
        c.strokeStyle = '#a8ecff';
        c.lineWidth = 1;
        c.globalAlpha = 0.55 + Math.sin(t * 4) * 0.2;
        c.beginPath();
        for (let i = 0; i < 7; i++) c.lineTo(this.sx(h.x) + Math.cos((i / 6) * TAU + t) * 15, this.sy(h.y) + Math.sin((i / 6) * TAU + t) * 15);
        c.stroke();
        c.globalAlpha = 1;
      }
      if (g.power.wing) for (const s of [-1, 1]) this.put(art.bead.wing, h.x - Math.cos(h.a) * 4 - Math.sin(h.a) * s * (10 + Math.sin(t * 12) * 2), h.y - Math.sin(h.a) * 4 + Math.cos(h.a) * s * (10 + Math.sin(t * 12) * 2));
    }
    boss(g, b, t) {
      const c = this.c,
        a = art.turn(b.a);
      if (b.dead && b.kind !== 'hollow') {
        if (Math.random() < 0.5) this.burst({ x: b.x + (Math.random() - 0.5) * 50, y: b.y + (Math.random() - 0.5) * 50 }, '#ffd86a', 7, 90, 3);
        if (Math.sin(t * 40) > 0) return;
      } else if (b.safe > 0 && Math.sin(t * 38) > 0.2) return;
      const open = (p, r) => this.dashes(p, r, '#eaffb0', t * 2);
      if (b.kind === 'snail') {
        const roll = b.state === 'roll' || b.state === 'tuck';
        this.put(art.snail[roll ? 1 : 0][roll ? art.turn(b.t * (b.state === 'roll' ? 13 : 30)) : a], b.x + (b.state === 'tuck' ? Math.sin(t * 60) * 2 : 0), b.y);
        if (b.state === 'dizzy') this.stars(b, 20, t);
        if (b.open) open(b, 34);
      } else if (b.kind === 'moths') {
        for (const m of b.two) {
          if (m.wrap > 0) {
            this.put(art.cocoon, m.x + (m.wrap < 2 ? Math.sin(t * 50) * 1.5 : 0), m.y);
            continue;
          }
          const sit = m.sit > 0;
          this.shadow({ x: m.x, y: m.y + (sit ? 0 : 6) }, 11);
          this.put(art.moths[m.k][sit ? 1 : Math.floor(t * 12 + m.k) & 1][art.turn(m.a)], m.x, m.y - (sit ? 0 : 7));
          if (sit) open(m, 27);
        }
      } else if (b.kind === 'crab') {
        const look = art.turn(b.look ?? b.a),
          jig = b.state === 'aim' ? Math.sin(t * 60) * 2 : 0;
        if (b.state === 'aim') {
          c.fillStyle = Math.sin(t * 24) > 0 ? '#ff5a4a' : '#ffb27a';
          for (let s = 30; s < 400; s += 12) {
            const q = { x: b.x + Math.cos(b.look) * s, y: b.y + Math.sin(b.look) * s };
            if (!g.clear(q.x, q.y, 2)) break;
            c.fillRect(this.sx(q.x) - 2, this.sy(q.y) - 2, 4, 4);
          }
        }
        this.put(art.crab[b.open ? 1 : 0][look], b.x + jig, b.y);
        if (b.open) this.stars(b, 22, t), open(b, 36);
      } else if (b.kind === 'rival') {
        for (let i = b.body.length - 1; i >= 0; i--) this.put(art.big.red[art.turn(b.body[i].a)], b.body[i].x, b.body[i].y);
        this.put(art.rival[a], b.x, b.y);
        if (b.state === 'stun') this.stars(b, 14, t), open(b, 26);
      } else if (b.kind === 'angler') this.put(art.angler[b.state === 'gape' || b.state === 'snap' ? 1 : 0][a], b.x + (b.state === 'gape' ? Math.sin(t * 50) * 2 : 0), b.y), b.open && (this.stars(b, 24, t), open(b, 40));
    }
    // The last boss: core, ring, and the stolen stars.
    crown(b, t) {
      const c = this.c,
        calm = b.state === 'calm';
      if (b.dead && !b.hugged && Math.sin(t * 40) > 0) return;
      for (const s of b.held)
        if (!s.free && !calm && !b.dead) {
          this.light(s.x, s.y, 20, '#ffd23c', 0.6);
          this.put(art.star[1], s.x, s.y);
          this.dashes(s, 19, '#fff3a0', t);
          c.fillStyle = '#c25bff';
          for (let q = 0.12; q < 0.9; q += 0.08) c.fillRect(this.sx(b.x + (s.x - b.x) * q), this.sy(b.y + (s.y - b.y) * q), 1, 1);
        }
      const whole = b.state === 'whole',
        n = 30;
      if (!b.dead && !calm && (whole || (b.state === 'mend' && Math.sin(t * 16) > 0)))
        for (let i = 0; i < n; i++) {
          const a = -b.t * 0.7 + (i / n) * TAU;
          if (!whole) c.globalAlpha = 0.5;
          this.put(art.big.void[art.turn(a - Math.PI / 2)], b.x + Math.cos(a) * b.ring, b.y + Math.sin(a) * b.ring);
          c.globalAlpha = 1;
        }
      this.light(b.x, b.y, calm ? 60 : 38, calm ? '#ffe9a0' : '#c25bff', 0.6 + Math.sin(t * 4) * 0.15);
      if (!(b.safe > 0 && Math.sin(t * 38) > 0.2)) this.put(art.core[calm || b.hugged ? 1 : 0], b.x, b.y + (calm ? Math.sin(t * 2) * 2 : 0));
      if (b.open && !b.dead) this.dashes(b, 28, '#eaffb0', t * 2);
    }
    shots(g, t) {
      const c = this.c;
      for (const s of g.shots) {
        const col = s.dark ? '#c25bff' : s.rock ? '#d8925a' : s.dust ? '#ffd27a' : '#54e0b0';
        this.light(s.x, s.y, 9, col, 0.7);
        c.fillStyle = '#ffffff';
        c.fillRect(this.sx(s.x) - 2, this.sy(s.y) - 2, 4, 4);
        c.fillStyle = col;
        c.fillRect(this.sx(s.x) - 1, this.sy(s.y) - 1, 2, 2);
      }
      for (const s of g.sparks) this.light(s.x, s.y, 12, '#ffa03a'), this.disc(s.x, s.y, 2.5, '#fff6c0');
    }
    effects(dt) {
      const c = this.c;
      this.rings = this.rings.filter((r) => (r.r += r.speed * dt) < r.to);
      for (const r of this.rings) {
        c.globalAlpha = 1 - r.r / r.to;
        c.strokeStyle = r.color;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(this.sx(r.x), this.sy(r.y), r.r, 0, TAU);
        c.stroke();
      }
      c.globalAlpha = 1;
      this.bits = this.bits.filter((b) => {
        b.t -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 1 - dt * 3;
        b.vy *= 1 - dt * 3;
        c.fillStyle = b.color;
        const s = b.t < 0.2 ? 1 : b.size;
        c.fillRect(this.sx(b.x), this.sy(b.y), s, s);
        return b.t > 0;
      });
      c.font = '15px ArcadePixel, monospace';
      c.textAlign = 'center';
      this.words = this.words.filter((w) => (w.t += dt) < 0.9);
      for (const w of this.words) {
        const x = this.sx(w.x),
          y = this.sy(w.y - w.t * 22);
        c.fillStyle = '#0a0520';
        for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 2]]) c.fillText(w.text, x + i, y + j);
        c.fillStyle = w.color;
        c.fillText(w.text, x, y);
      }
    }
    // Only what glows can be seen in the sea without light.
    dark(g, dt, t) {
      const lit = g.boss?.state === 'blind' || this.end;
      this.shade += ((g.dark && !lit ? 1 : 0) - this.shade) * Math.min(1, dt * 3);
      if (this.shade < 0.02) return;
      const { c, night } = this,
        n = night.c;
      n.globalCompositeOperation = 'source-over';
      n.clearRect(0, 0, this.W, this.H);
      n.fillStyle = `rgba(2,7,16,${(0.95 * this.shade).toFixed(3)})`;
      n.fillRect(0, 0, this.W, this.H);
      n.globalCompositeOperation = 'destination-out';
      const cut = (p, r) => this.seen(p, r) && n.drawImage(art.light(r, '#ffffff'), this.sx(p.x) - r, this.sy(p.y) - r);
      cut({ x: g.head.x + Math.cos(g.head.a) * 22, y: g.head.y + Math.sin(g.head.a) * 22 }, 92);
      g.body.forEach((b, i) => i % 3 === 0 && cut(b, g.awake[i] ? 34 : 24));
      for (const s of g.stars) cut(s, s.lit ? 96 : 24);
      for (const s of g.faint) if (s.found) cut(s, 30);
      for (const p of g.portals) cut(p, 30);
      for (const a of g.apples) cut(a, 13);
      for (const b of g.beads) cut(b, 15);
      for (const s of g.shots) cut(s, 12);
      if (g.exit?.open) cut(g.exit, 60);
      for (const l of this.loops) cut(l.poly[0], 80);
      c.drawImage(night.canvas, 0, 0);
      for (const f of g.foes) {
        if (f.type !== 'lurker' || f.born < 1 || (f.warn <= 0 && Math.sin(f.t * 1.4) > 0.96)) continue;
        const hot = f.warn > 0 || f.leap > 0;
        c.fillStyle = hot && Math.sin(t * 30) > 0 ? '#ffffff' : '#ff5a5a';
        for (const s of [-1, 1]) {
          const x = this.sx(f.x + Math.cos(f.a) * 4 - Math.sin(f.a) * s * 3),
            y = this.sy(f.y + Math.sin(f.a) * 4 + Math.cos(f.a) * s * 3);
          c.fillRect(x - 1, y - 1, hot ? 3 : 2, 2);
        }
      }
      const b = g.boss;
      if (b?.lamp && !b.open && !b.dead) {
        this.light(b.lamp.x, b.lamp.y, 40, '#ffe07a', 0.8);
        c.fillStyle = '#2f8c94';
        for (let q = 0; q < 1; q += 0.1) c.fillRect(this.sx(b.x + Math.cos(b.a) * 16 + (b.lamp.x - b.x - Math.cos(b.a) * 16) * q), this.sy(b.y + Math.sin(b.a) * 16 + (b.lamp.y - b.y - Math.sin(b.a) * 16) * q - Math.sin(q * Math.PI) * 9), 2, 2);
        this.put(art.apple, b.lamp.x, b.lamp.y);
        this.dashes(b.lamp, 20, '#fff3a0', t * 2);
        if (b.state === 'gape') (c.fillStyle = '#ff4a5a'), [-1, 1].forEach((s) => c.fillRect(this.sx(b.x + Math.cos(b.a) * 8 - Math.sin(b.a) * s * 14) - 2, this.sy(b.y + Math.sin(b.a) * 8 + Math.cos(b.a) * s * 14) - 2, 5, 5));
      }
    }
    // An arrow at the rim for what lies outside the picture.
    pointers(g, t) {
      if (this.end) return;
      const list = g.exit?.open ? [g.exit] : g.boss ? g.bosses.targets(g.boss).slice(0, 2) : [...g.stars.filter((s) => !s.lit), ...g.seals.filter((s) => !s.broken)].sort((a, b) => far(a, g.head) - far(b, g.head)).slice(0, 1);
      if (!g.exit?.open && !g.boss && list[0] && [...g.stars, ...g.seals].some((s) => !s.lit && !s.broken && this.seen(s, -10))) return;
      const c = this.c;
      for (const p of list) {
        if (this.seen(p, -8)) continue;
        const a = Math.atan2(p.y - this.cam.y, p.x - this.cam.x),
          x = Math.max(16, Math.min(this.W - 16, this.W / 2 + Math.cos(a) * this.W)),
          y = Math.max(40, Math.min(this.H - 20, this.sy(p.y))),
          r = 7 + Math.sin(t * 6) * 1.5;
        const X = Math.abs(this.sx(p.x) - this.W / 2) < this.W / 2 - 16 ? this.sx(p.x) : x;
        c.fillStyle = '#1a0b2e';
        c.beginPath();
        for (const [k, q] of [[0, r + 3], [2.5, r + 1], [-2.5, r + 1]]) c.lineTo(X + Math.cos(a + k) * q, y + Math.sin(a + k) * q);
        c.fill();
        c.fillStyle = '#ffd23c';
        c.beginPath();
        for (const [k, q] of [[0, r], [2.5, r - 2], [-2.5, r - 2]]) c.lineTo(X + Math.cos(a + k) * q, y + Math.sin(a + k) * q);
        c.fill();
      }
    }
  }
  window.SerpentView = View;
})();
