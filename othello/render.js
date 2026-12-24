'use strict';
// Paints the moonlit sea, the slanted board and every disc on it.
(() => {
  const { paper, mix, rgb, disc, mark, icon, ship } = window.OthelloArt;
  const { WALL, EMPTY, ICE, ANCHOR } = window.Othello;
  const TAU = Math.PI * 2;
  const FAR = 0.86; // how much smaller the far edge looks
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hash = (n) => {
    const v = Math.sin(n * 91.7 + 3.1) * 43758.5453;
    return v - Math.floor(v);
  };
  const skies = {
    night: { top: '#040a22', low: '#0c3a5c', sea: '#0a3550', deep: '#040c26', glint: '#6af0dc', cloud: '#123a5c' },
    ice: { top: '#050d2a', low: '#2a6a8c', sea: '#1a5270', deep: '#061630', glint: '#c8f8ff', cloud: '#2a5a7c' },
    warm: { top: '#0a0a2a', low: '#4a3a60', sea: '#1c3458', deep: '#060c28', glint: '#ffd88a', cloud: '#3a3260' },
    ghost: { top: '#02100f', low: '#0c5048', sea: '#083c3c', deep: '#02120f', glint: '#7affc0', cloud: '#0e4440' },
    moon: { top: '#050824', low: '#2a4a8c', sea: '#143a6c', deep: '#050a2a', glint: '#d8fff4', cloud: '#264a84' },
    dawn: { top: '#2a2a68', low: '#ff9a78', sea: '#a85a80', deep: '#28306c', glint: '#ffe8a0', cloud: '#e87a88' },
  };
  const tint = { seal: 'ice', keeper: 'warm', ghost: 'ghost', moon: 'moon', dawn: 'dawn' };

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm;
      this.t = 0;
      this.discs = new Map();
      this.bits = [];
      this.rings = [];
      this.cues = [];
      this.shake = 0;
      this.who = 'crab';
      this.mode = 'sea';
      this.hover = 0;
      this.marks = [];
      this.moon = 1; // 1 high and full, 0 setting
    }
    fit(area) {
      const dpr = window.devicePixelRatio || 1,
        w = innerWidth * dpr,
        h = innerHeight * dpr,
        k = Math.max(1, Math.floor(Math.min(w / 215, h / 232))),
        W = Math.ceil(w / k),
        H = Math.ceil(h / k);
      const key = [W, H, k, area.left, area.top, area.width, area.height, this.who, this.mode, this.moon, this.board?.id, this.board?.squares.length].join();
      if (key === this.key) return;
      this.key = key;
      this.k = k / dpr; // css pixels in one drawn pixel
      if (this.canvas.width !== W || this.canvas.height !== H) {
        this.canvas.width = W;
        this.canvas.height = H;
        this.canvas.style.width = W * this.k + 'px';
        this.canvas.style.height = H * this.k + 'px';
      }
      this.W = W;
      this.H = H;
      this.area = { x: area.left / this.k, y: area.top / this.k, w: area.width / this.k, h: area.height / this.k };
      this.paint();
    }
    // ---------- what stands still ----------
    paint() {
      const { W, H } = this,
        p = (this.back = paper(W, H));
      const tall = H > W,
        S = (this.sky = skies[this.mode === 'dawn' ? 'dawn' : tint[this.who] || 'night']);
      const hz = (this.hz = Math.round(H * (this.mode === 'chart' ? 0.15 : this.mode === 'dawn' ? 0.5 : tall ? 0.22 : 0.3)));
      const img = p.c.createImageData(W, H);
      const [a, b, c, d] = [S.top, S.low, S.sea, S.deep].map(rgb);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const up = y < hz;
          let t = up ? (y / hz) ** 1.7 : Math.min(1, ((y - hz) / (H - hz)) ** 0.6);
          t = clamp(Math.round(t * 14 + ((x + y) % 2) * 0.5 - 0.25) / 14, 0, 1); // bands with a little dither
          const [m, n] = up ? [a, b] : [c, d];
          img.data.set([m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t, m[2] + (n[2] - m[2]) * t, 255], (y * W + x) * 4);
        }
      p.c.putImageData(img, 0, 0);
      this.stars = [];
      const n = this.mode === 'dawn' ? 14 : (W * hz) / 260;
      for (let i = 0; i < n; i++) this.stars.push([hash(i) * W, hash(i + 500) * hz * 0.85, hash(i + 900)]);
      // the moon, or the sun
      const r = Math.round(clamp(Math.min(W, H) * 0.12, 16, 34)),
        mx = (this.mx = Math.round(W * (tall ? 0.8 : this.mode === 'chart' ? 0.7 : 0.88))),
        my = this.mode === 'dawn' ? hz - 4 : Math.round(clamp(hz * 0.44, r * 0.8, hz) + (1 - this.moon) * (hz * 0.5));
      p.c.save();
      p.c.beginPath();
      p.c.rect(0, 0, W, hz);
      p.c.clip();
      const sun = this.mode === 'dawn';
      for (const [q, al] of [[2.3, 0.05], [1.7, 0.08], [1.3, 0.12]]) {
        p.c.fillStyle = sun ? `rgba(255,220,140,${al * 2})` : `rgba(130,250,230,${al})`;
        p.c.beginPath();
        p.c.arc(mx, my, r * q, 0, TAU);
        p.c.fill();
      }
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const q = Math.hypot(x, y) / r;
          if (q > 1) continue;
          let g = (x * 0.5 + y * 0.6) / r + ((x + y) % 2) * 0.12;
          for (const [cx, cy, cr] of [[-0.35, -0.3, 0.25], [0.35, -0.1, 0.3], [-0.1, 0.45, 0.22], [0.1, -0.6, 0.15], [-0.6, 0.2, 0.14]]) if (Math.hypot(x / r - cx, y / r - cy) < cr) g += 0.42;
          if (this.moon < 0.5 && Math.hypot(x / r - 0.45, y / r + 0.1) < 0.95) continue; // on the wane
          p.dot(mx + x, my + y, sun ? (g < 0 ? '#fffbe0' : g < 0.5 ? '#ffe690' : '#ffc060') : g < -0.35 ? '#e4fff4' : g < 0.1 ? '#a0f0e0' : g < 0.55 ? '#64ccc8' : '#3a98ac');
        }
      p.c.restore();
      // clouds and what stands on the horizon
      for (let i = 0; i < 9; i++) {
        const x = hash(i + 40) * W,
          y = hz * (0.2 + hash(i + 60) * 0.66),
          w = 16 + hash(i + 80) * 46;
        for (let j = 0; j < 4; j++) p.dot(x - w / 2 + j * w * 0.12, y - j * 2, mix(S.cloud, S.low, j * 0.16), w * (1 - j * 0.24), 2);
      }
      if (this.mode !== 'dawn') {
        const m = mark(this.who),
          spots = this.mode === 'chart' ? [] : tall ? [W * 0.36] : [W * 0.13, this.who === 'keeper' || this.who === 'whale' || this.who === 'ghost' ? -200 : W * 0.66];
        for (const x of spots) p.c.drawImage(m.canvas, Math.round(x - 45), hz - 45);
        this.lamp = this.who === 'keeper' && spots.length ? [spots[0], hz - 39] : null;
      } else this.lamp = null;
      p.dot(0, hz, mix(S.low, S.glint, 0.3), W, 1);
      if (this.board && this.mode === 'sea') this.slab(p);
    }
    slab(p) {
      const { board: b, area: A } = this;
      const deep = (b.h / b.w) * 0.85;
      this.wide = Math.floor(Math.min(A.w - 8, (A.h - 16) / deep));
      this.high = Math.round(this.wide * deep);
      this.cx = Math.round(A.x + A.w / 2);
      this.y0 = Math.round(A.y + (A.h - this.high - 6) / 2);
      const x0 = Math.max(0, this.cx - (this.wide >> 1) - 6),
        w = this.wide + 12,
        h = this.high + 20,
        y0 = this.y0 - 4;
      const id = new Int16Array(w * h).fill(-1);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) id[y * w + x] = this.pick(x0 + x + 0.5, y0 + y + 0.5);
      const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : id[y * w + x]);
      // light on the water around the board
      const g = p.c;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const s = at(x, y),
            X = x0 + x,
            Y = y0 + y;
          if (!s) {
            let near = 9;
            for (let r = 1; r < 5; r++) if (at(x - r, y) || at(x + r, y) || at(x, y + r) || at(x, y - r)) {
              near = r;
              break;
            }
            // the side of the board
            let up = 0;
            for (let r = 1; r <= 7; r++) if (at(x, y - r)) {
              up = r;
              break;
            }
            if (up) p.dot(X, Y, up < 2 ? '#1c8a4c' : up < 6 ? ((X * 3 + Y) % 11 ? '#083020' : '#0c4028') : '#04160f');
            else if (near < 5) (g.fillStyle = `rgba(60,255,130,${0.34 - near * 0.07})`), g.fillRect(X, Y, 1, 1);
            continue;
          }
          const edge = s !== at(x + 1, y) || s !== at(x, y + 1),
            rim = !at(x + 1, y) || !at(x - 1, y) || !at(x, y - 1) || !at(x, y + 1);
          const soft = s !== at(x - 1, y) || s !== at(x, y - 1) || s !== at(x + 2, y) || s !== at(x, y + 2);
          const [cx, cy] = b.xy(s);
          let base = mix('#0f5232', '#07301f', clamp(y / h + ((X + Y) % 2) * 0.07 + ((cx + cy) % 2) * 0.12, 0, 1));
          if (b.ice[s]) base = mix(base, '#7ad0f0', 0.42 + ((X * 7 + Y * 3) % 13 === 0 ? 0.4 : 0));
          if (b.worth[s] > 1) base = mix(base, '#ffb830', 0.3 + ((X + Y) % 2) * 0.06);
          if (b.tide.includes(s)) base = mix(base, '#1a78b8', 0.5);
          p.dot(X, Y, rim ? '#7affa8' : edge ? '#2fd870' : soft ? mix(base, '#1c9a54', 0.45) : base);
        }
    }
    // Perspective: v runs from 0 at the far edge to 1 at the near one.
    size(v) {
      return 1 / (1 / FAR + (1 - 1 / FAR) * v);
    }
    spot(s) {
      const b = this.board,
        [x, y] = b.xy(s);
      return this.point(x + 0.5, y + 0.5);
    }
    point(u, w) {
      const b = this.board,
        f = this.size(w / b.h);
      return { x: this.cx + (u - b.w / 2) * (this.wide / b.w) * f, y: this.y0 + ((f - FAR) / (1 - FAR)) * this.high, cell: (this.wide / b.w) * f };
    }
    // The square under a drawn pixel, or 0
    pick(x, y) {
      const b = this.board,
        f = FAR + ((y - this.y0) / this.high) * (1 - FAR);
      if (y < this.y0 || y >= this.y0 + this.high) return 0;
      const v = ((1 / f - 1 / FAR) / (1 - 1 / FAR)) * b.h,
        u = (x - this.cx) / ((this.wide / b.w) * f) + b.w / 2;
      if (u < 0 || v < 0 || u >= b.w || v >= b.h) return 0;
      const s = b.at(Math.floor(u), Math.floor(v));
      return b.cells[s] === WALL ? 0 : s;
    }

    // ---------- the discs ----------
    load(board, who) {
      this.board = board;
      this.who = who;
      this.mode = 'sea';
      this.key = '';
      this.bits = [];
      this.rings = [];
      this.sync(board);
    }
    // Shows a position at once
    sync(board) {
      this.board = board;
      this.cues = [];
      this.discs.clear();
      for (const s of board.squares) if (board.cells[s]) this.discs.set(s, { c: board.cells[s], armor: board.armor[s] });
    }
    get busy() {
      return this.cues.length > 0 || [...this.discs.values()].some((d) => d.turn !== undefined || d.fall > 0);
    }
    at(wait, run) {
      this.cues.push({ t: this.t + wait, run });
    }
    // The whole show of one move; `hear` is called for each sound.
    show(move, board, hear) {
      const pace = this.calm ? 0.5 : 1,
        S = move.s;
      this.discs.set(S, { c: move.who, armor: board.ice[S] ? ICE : 0, fall: 1 });
      this.at(0.2 * pace, () => {
        hear('place', move);
        this.ring(S, move.corner ? '#ffe28a' : '#7affa8');
        if (move.corner) this.burst(S, 26, '#ffe28a');
        this.shake = Math.max(this.shake, Math.min(5, move.took / 2.4));
      });
      let end = 0.3;
      const [sx, sy] = this.board.xy(S);
      const step = move.took > 12 ? 0.055 : 0.08;
      move.lines.forEach((line, l) =>
        line.forEach((q, i) => {
          const [x, y] = this.board.xy(q),
            dx = Math.sign(x - sx),
            dy = Math.sign(y - sy);
          // turns about the line that crosses its path
          const way = dy === 0 ? 0 : dx === 0 ? 2 : dx === dy ? 1 : 3;
          const wait = (0.26 + (i + 1) * step + l * 0.03) * pace;
          end = Math.max(end, wait / pace);
          this.at(wait, () => {
            const d = this.discs.get(q);
            if (!d) return;
            if (move.cracked.includes(q)) {
              d.armor = 0;
              hear('crack', { i });
              this.burst(q, 12, '#c8f8ff');
            } else {
              Object.assign(d, { turn: 0, way: move.who === 1 || way !== 2 ? way : 2 });
              hear('flip', { i, l, n: move.took });
            }
          });
        }),
      );
      if (move.tide.length)
        this.at((end + 0.55) * pace, () => {
          hear('tide');
          for (const q of move.tide) {
            const d = this.discs.get(q);
            if (d) Object.assign(d, { turn: 0, way: 2 });
          }
          for (const q of this.board.tide) this.burst(q, 9, '#8ae8ff');
          this.shake = 3;
        });
      this.at((end + (move.tide.length ? 1 : 0.42)) * pace, () => {});
    }
    ring(s, color) {
      const p = this.spot(s);
      this.rings.push({ ...p, t: 0, color });
    }
    burst(s, n, color) {
      if (this.calm) n >>= 1;
      const p = this.spot(s);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          v = 14 + Math.random() * 46;
        this.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 26, t: 0.4 + Math.random() * 0.5, color });
      }
    }
    draw(dt, area) {
      this.fit(area);
      this.t += dt;
      const { c, W, H, t } = this;
      while (this.cues.some((q) => q.t <= t)) {
        const i = this.cues.reduce((b, q, j) => (q.t < this.cues[b].t ? j : b), 0);
        this.cues.splice(i, 1)[0].run();
      }
      this.shake *= Math.exp(-dt * 8);
      const q = this.calm || this.shake < 0.3 ? 0 : this.shake;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.drawImage(this.back.canvas, 0, 0);
      this.water(t);
      if (this.mode === 'chart') return this.chart(t);
      if (this.mode !== 'sea' || !this.board) return;
      // the board hides the water, so it is laid down again on top
      c.setTransform(1, 0, 0, 1, Math.round((Math.random() - 0.5) * q), Math.round((Math.random() - 0.5) * q));
      this.signs(t);
      this.hints(t);
      this.pieces(dt, t);
      this.sparks(dt);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    inBoard(x, y) {
      return this.mode === 'sea' && this.board && y > this.y0 - 3 && y < this.y0 + this.high + 12 && Math.abs(x - this.cx) < this.wide / 2 + 4;
    }
    water(t) {
      const { c, W, H, hz, sky: S } = this;
      for (const [x, y, n] of this.stars) {
        if (this.inBoard(x, y)) continue;
        const a = 0.35 + 0.5 * Math.abs(Math.sin(t * (0.4 + n) + n * 40));
        c.globalAlpha = a;
        c.fillStyle = n > 0.8 ? '#bff' : '#fff';
        c.fillRect(x | 0, y | 0, n > 0.92 ? 2 : 1, 1);
      }
      c.fillStyle = S.glint;
      for (let i = 0; i < 90; i++) {
        const deep = hash(i + 7) ** 1.6,
          y = hz + 2 + deep * (H - hz),
          path = i % 3 !== 0,
          sway = Math.sin(t * (0.5 + hash(i)) + i * 2) * (2 + deep * 7),
          x = path ? this.mx + (hash(i + 33) - 0.5) * (8 + deep * 70) + sway : hash(i + 71) * W + sway,
          w = 2 + deep * 12 * hash(i + 5);
        if (this.inBoard(x + w / 2, y)) continue;
        c.globalAlpha = (path ? 0.6 : 0.2) * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.2 + i * 1.7)));
        c.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w), 1);
      }
      if (this.lamp) {
        // the lighthouse sweeps the sky
        const [x, y] = this.lamp,
          a = t * 0.5,
          far = Math.cos(a) * 170;
        c.globalAlpha = 0.13;
        c.fillStyle = '#fff4a0';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + far, y - 20 + Math.sin(a) * 7);
        c.lineTo(x + far, y + 9 + Math.sin(a) * 7);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    signs(t) {
      const { c, board: b } = this;
      const soon = b.every && b.wait === 1;
      for (const s of b.tide) {
        const p = this.spot(s);
        c.fillStyle = soon && Math.sin(t * 9) > 0 ? '#ffffff' : '#7ad8ff';
        for (let i = -1; i <= 1; i++)
          for (let x = -8; x <= 8; x++) if ((x + i * 3 + 60) % 9 < 6) c.fillRect(Math.round((p.x + (x * p.cell) / 22)), Math.round(p.y + i * p.cell * 0.26 + Math.sin(x * 0.7 + t * (soon ? 7 : 2.5) + i) * 1.4), 1, 1);
      }
      for (const s of b.squares) if (b.worth[s] > 1 && !this.discs.has(s)) {
        const p = this.spot(s);
        c.globalAlpha = 0.16 + 0.1 * Math.sin(t * 2 + s);
        c.fillStyle = '#ffe28a';
        c.beginPath();
        c.ellipse(p.x, p.y, p.cell * 0.46, p.cell * 0.38, 0, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
        const m = icon('lamp').canvas,
          z = Math.min(24, Math.round(p.cell * 0.86));
        c.drawImage(m, Math.round(p.x - z / 2), Math.round(p.y - z * 0.62), z, z);
      }
    }
    hints(t) {
      const { c, board: b } = this;
      for (const h of this.marks) {
        const p = this.spot(h.s),
          r = p.cell * (h.big ? 0.4 : 0.15);
        c.globalAlpha = h.big ? 0.85 + 0.15 * Math.sin(t * 6) : 0.75;
        c.fillStyle = h.color;
        if (h.big) {
          const grow = 1 + 0.06 * Math.sin(t * 5);
          for (let i = 0; i < 64; i++) if (i % 16 < 12) c.fillRect(Math.round(p.x + Math.cos((i / 64) * TAU + t * 0.8) * r * grow) - 1, Math.round(p.y + Math.sin((i / 64) * TAU + t * 0.8) * r * 0.82 * grow) - 1, 2, 2);
        } else {
          c.beginPath();
          c.ellipse(p.x, p.y, r, r * 0.8, 0, 0, TAU);
          c.fill();
        }
      }
      c.globalAlpha = 1;
      if (this.hover) {
        // a frame on the square under the pointer
        const [x, y] = b.xy(this.hover);
        c.fillStyle = this.aim ? '#ffffff' : '#ff9a7a';
        for (const [u, v, dx, dy] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) {
          const p = this.point(x + u + dx * 0.06, y + v + dy * 0.06),
            n = Math.max(3, Math.round(p.cell * 0.24));
          c.fillRect(Math.round(p.x) - (dx < 0 ? n : 0), Math.round(p.y), n, 1);
          c.fillRect(Math.round(p.x) - (dx < 0 ? 1 : 0), Math.round(p.y) - (dy < 0 ? n - 1 : 0), 1, n);
        }
      }
    }
    pieces(dt, t) {
      const { c, board: b } = this;
      const list = [...this.discs.entries()].sort((x, y) => x[0] - y[0]);
      const row = {};
      for (const [s, d] of list) {
        const p = this.spot(s),
          y = b.xy(s)[1];
        const kit = (row[y] ??= {
          R: Math.round(p.cell * 0.42 * 2) / 2,
          slant: Math.round(clamp((this.point(0, y + 1).y - this.point(0, y).y) / p.cell, 0.6, 0.94) * 25) / 25,
        });
        let lift = 0,
          turn = 0,
          top = d.c;
        if (d.fall > 0) {
          d.fall = Math.max(0, d.fall - dt * (this.calm ? 9 : 5));
          lift = d.fall * d.fall * 60;
        }
        if (d.turn !== undefined) {
          d.turn += dt * (this.calm ? 6 : 3.1);
          if (d.turn >= 1) (d.c = 3 - d.c), (top = d.c), delete d.turn;
          else (turn = Math.round(d.turn * 12) / 12), (lift = Math.sin(d.turn * Math.PI) * p.cell * 0.5);
        }
        const im = disc(kit.R, kit.slant, top, d.way || 0, turn);
        c.globalAlpha = 0.4;
        c.fillStyle = '#01100a';
        c.beginPath();
        c.ellipse(Math.round(p.x) + 1 + lift * 0.1, Math.round(p.y) + 2 + kit.R * 0.12, kit.R * 1.02, kit.R * kit.slant * 1.02, 0, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
        const X = Math.round(p.x - im.w / 2),
          Y = Math.round(p.y - im.h / 2 - lift - 1);
        if (this.glow?.has(s) && !turn) {
          c.globalAlpha = 0.65 + 0.3 * Math.sin(t * 8);
          c.fillStyle = '#5affa0';
          c.beginPath();
          c.ellipse(p.x, p.y, kit.R + 2, kit.R * kit.slant + 2, 0, 0, TAU);
          c.fill();
          c.globalAlpha = 1;
        }
        c.drawImage(im.canvas, X, Y);
        if (turn) continue;
        const cy = Math.round(p.y - lift - 1);
        if (d.armor === ICE) {
          c.globalAlpha = 0.5;
          c.fillStyle = '#a0ecff';
          c.beginPath();
          c.ellipse(p.x, cy, kit.R, kit.R * kit.slant, 0, 0, TAU);
          c.fill();
          c.globalAlpha = 1;
          c.fillStyle = '#ffffff';
          for (let k = 0; k < 6; k++) for (let r = 2; r < kit.R * 0.75; r++) c.fillRect(Math.round(p.x + Math.cos((k * TAU) / 6) * r), Math.round(cy + Math.sin((k * TAU) / 6) * r * kit.slant), 1, 1);
        }
        if (d.armor === ANCHOR) c.drawImage(icon('anchor').canvas, Math.round(p.x - 8), cy - 9, 16, 16);
        if (b.worth[s] > 1) {
          // a disc on a lighthouse square wears a ring of light
          c.fillStyle = '#ffc83c';
          for (let k = 0; k < 26; k++) c.fillRect(Math.round(p.x + Math.cos((k / 26) * TAU) * kit.R * 0.6), Math.round(cy + Math.sin((k / 26) * TAU) * kit.R * 0.6 * kit.slant), 1, 1);
        }
        if (s === this.last && !d.fall) {
          c.fillStyle = '#ff5a50';
          c.fillRect(Math.round(p.x) - 1, cy - 1, 3, 2);
        }
      }
      if (this.ghost && this.hover && !this.discs.has(this.hover)) {
        const p = this.spot(this.hover),
          im = disc(Math.round(p.cell * 0.84) / 2, 0.84, this.ghost);
        c.globalAlpha = 0.55;
        c.drawImage(im.canvas, Math.round(p.x - im.w / 2), Math.round(p.y - im.h / 2 - 2 - Math.sin(t * 5)));
        c.globalAlpha = 1;
      }
    }
    sparks(dt) {
      const c = this.c;
      this.rings = this.rings.filter((r) => (r.t += dt * 2.6) < 1);
      for (const r of this.rings) {
        c.globalAlpha = 1 - r.t;
        c.strokeStyle = r.color;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(r.x, r.y, r.cell * (0.4 + r.t), r.cell * (0.4 + r.t) * 0.8, 0, 0, TAU);
        c.stroke();
      }
      this.bits = this.bits.filter((b) => (b.t -= dt) > 0);
      for (const b of this.bits) {
        b.vy += 120 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        c.globalAlpha = Math.min(1, b.t * 3);
        c.fillStyle = b.color;
        c.fillRect(b.x | 0, b.y | 0, 2, 2);
      }
      c.globalAlpha = 1;
    }
    // ---------- the voyage ----------
    // stops: [x, y] in drawn pixels; ship: index of the next one
    chart(t) {
      const { c } = this,
        stops = this.stops || [];
      const drawShip = () => {
        const at = stops[Math.min(this.next, stops.length - 1)];
        if (at) c.drawImage(ship().canvas, Math.round(at[0] + (at[0] > this.W * 0.8 ? -52 : 20)), Math.round(at[1] - 9 + Math.sin(t * 1.6) * 1.6));
      };
      stops.forEach(([x, y], i) => {
        const [nx, ny] = stops[i + 1] || [];
        c.fillStyle = '#0a2a3c';
        c.beginPath();
        c.ellipse(x, y + 13, 22, 9, 0, 0, TAU);
        c.fill();
        c.fillStyle = i <= this.next ? '#1c6a58' : '#123c48';
        c.beginPath();
        c.ellipse(x, y + 11, 20, 8, 0, 0, TAU);
        c.fill();
        c.fillStyle = i <= this.next ? '#6af0dc' : '#2c6478';
        for (let k = 0; k < 14; k++) c.fillRect(Math.round(x + Math.cos((k / 14) * TAU + t * 0.2) * 25), Math.round(y + 12 + Math.sin((k / 14) * TAU + t * 0.2) * 11), 2, 1);
        if (nx === undefined) return;
        const d = Math.hypot(nx - x, ny - y);
        for (let k = 26; k < d - 22; k += 6) {
          const u = k / d,
            bow = Math.sin(u * Math.PI) * 10 * (i % 2 ? 1 : -1);
          c.fillStyle = i < this.next ? '#ffe28a' : '#3a7488';
          c.fillRect(Math.round(x + (nx - x) * u + ((ny - y) / d) * bow), Math.round(y + 8 + (ny - y) * u - ((nx - x) / d) * bow), 2, 2);
        }
      });
      drawShip();
    }
  }
  window.OthelloView = View;
})();
