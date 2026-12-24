'use strict';
// Draws the arena on a small canvas. The game lies along x; a tall screen turns it so that side 0 plays from below.
(() => {
  const A = window.HockeyArt;
  const { L, W, PUCK, MOUTH, shots, COST } = window.Hockey;
  const TAU = Math.PI * 2,
    RAIL = 11,
    BLUE = '#2f9cff',
    PINK = '#ff3d9a';

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm; // reduced motion
      this.time = 0;
      this.cheer = 0;
      this.shake = 0;
      this.sparks = [];
      this.rings = [];
      this.words = [];
      this.flash = [0, 0];
    }
    load(game, tones) {
      this.game = game;
      this.tones = tones; // rail and mallet colours of both sides
      this.board = null;
      this.sparks.length = this.rings.length = this.words.length = 0;
      this.flash = [0, 0];
      this.shake = this.cheer = 0;
      this.dim = game.table.dark ? 1 : 0;
      this.trails = new Map();
      this.fit();
    }
    // room: css pixels to keep free on each edge
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight,
        tall = h > w,
        room = this.room || { top: 64, bottom: 12, side: 0 };
      const tw = (tall ? W : L) + RAIL * 2,
        th = (tall ? L : W) + RAIL * 2 + 4;
      const most = Math.min(((w - room.side * 2) * dpr) / tw, ((h - room.top - room.bottom) * dpr) / th),
        whole = Math.floor(most),
        k = whole && whole / most > 0.94 ? whole : most;
      const cw = Math.ceil((w * dpr) / k),
        ch = Math.ceil((h * dpr) / k);
      if (this.cw !== cw || this.ch !== ch || this.tall !== tall || this.top !== room.top) {
        this.canvas.width = this.cw = cw;
        this.canvas.height = this.ch = ch;
        this.canvas.style.width = (cw * k) / dpr + 'px';
        this.canvas.style.height = (ch * k) / dpr + 'px';
        this.tall = tall;
        this.top = room.top;
        this.board = null;
      }
      this.scale = k / dpr;
      this.ox = Math.round((cw - tw) / 2) + RAIL;
      const top = (room.top * dpr) / k,
        free = ch - top - (room.bottom * dpr) / k - th;
      this.oy = Math.round(top + free / 2) + RAIL;
    }
    // table to canvas, and back from the screen
    at(x, y) {
      return this.tall ? [this.ox + y, this.oy + L - x] : [this.ox + x, this.oy + y];
    }
    turn(vx, vy) {
      return this.tall ? [vy, -vx] : [vx, vy];
    }
    from(px, py) {
      const x = px / this.scale - this.ox,
        y = py / this.scale - this.oy;
      return this.tall ? { x: L - y, y: x } : { x, y };
    }
    box(c, x, y, w, h, color) {
      const [a, b] = this.tall ? [this.ox + y, this.oy + L - x - w] : [this.ox + x, this.oy + y];
      c.fillStyle = color;
      c.fillRect(Math.round(a), Math.round(b), Math.round(this.tall ? h : w), Math.round(this.tall ? w : h));
    }
    ring(c, x, y, r, color, t = 1) {
      c.fillStyle = color;
      const n = Math.max(12, Math.ceil(r * 7));
      for (let i = 0; i < n; i++) c.fillRect(Math.round(x + Math.cos((i / n) * TAU) * r), Math.round(y + Math.sin((i / n) * TAU) * r), t, t);
    }
    light(c, x, y, r, color, a = 1) {
      const g = A.glow(Math.round(r), color);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.max(0, Math.min(1, a));
      c.drawImage(g.canvas, Math.round(x - g.w / 2), Math.round(y - g.h / 2));
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }

    // ---------- the hall and the table, painted once ----------
    build() {
      const p = A.paper(this.cw, this.ch),
        c = p.c,
        T = this.game.table,
        [t0, t1] = this.tones;
      this.board = p;
      this.boardOf = T;
      for (let y = 0; y < this.ch; y += 2) p.dot(0, y, A.mix('#08062a', '#0e0a3c', y / this.ch), this.cw, 2);
      // tubes in the roof
      for (let i = 0; i < 9; i++) {
        const x = ((i * 83 + 20) % this.cw) - 12,
          y = 3 + ((i * 37) % 26);
        if (y > this.oy - RAIL - 6) continue;
        p.dot(x, y, i % 3 ? '#2a86e8' : '#e0348c', 26, 3);
        p.dot(x + 1, y + 1, i % 3 ? '#a8e4ff' : '#ffc0e0', 24, 1);
      }
      // seats
      this.seats = [];
      const [x0, y0] = [this.ox - RAIL - 7, this.oy - RAIL - 7],
        x1 = this.ox + (this.tall ? W : L) + RAIL + 7,
        y1 = this.oy + (this.tall ? L : W) + RAIL + 9;
      let n = 0;
      for (let y = -6; y < this.ch + 4; y += 11)
        for (let x = ((y / 11) & 1) * 6 - 6; x < this.cw + 6; x += 12) {
          n++;
          if (x + 11 > x0 && x < x1 && y + 14 > y0 && y < y1) continue;
          const far = Math.max(x0 - x - 11, x - x1, y0 - y - 14, y - y1, 0);
          if (y < 16 && !this.tall) continue;
          this.seats.push({ x, y, kind: (n * 7 + ((n * n) >> 2)) & 7, a: Math.max(0.22, 0.95 - far / 90), n });
        }
      this.seats.sort((a, b) => a.y - b.y);

      // table: legs' shadow, body, felt of light
      this.box(c, -RAIL - 3, -RAIL - 3, L + RAIL * 2 + 6, W + RAIL * 2 + 6, '#040218');
      this.box(c, -RAIL, -RAIL, L + RAIL * 2, W + RAIL * 2, '#141a56');
      for (let x = 0; x < L; x += 4)
        for (let y = 0; y < W; y += 4) {
          const u = x / L,
            edge = Math.min(y, W - y) / (W / 2),
            base = A.mix(A.mix('#0c2a86', t0, 0.1), A.mix('#1c1470', t1, 0.16), Math.min(1, Math.max(0, u * 1.3 - 0.15 + (((x + y) / 4) % 2) * 0.05)));
          this.box(c, x, y, 4, 4, A.mix(base, '#050526', 0.2 + edge * 0.34));
        }
      for (let x = 8; x < L; x += 12) for (let y = 8; y < W; y += 12) this.box(c, x, y, 1, 1, x < L / 2 ? '#4fb4ff' : A.mix(t1, '#ffffff', 0.25));
      // slanted reflections of the roof lights
      c.globalAlpha = 0.07;
      for (const [x, w] of [[40, 16], [66, 5], [214, 24], [250, 6], [330, 10]]) for (let y = 0; y < W; y += 2) this.box(c, x + (W - y) * 0.35, y, Math.min(w, Math.max(0, L - x - (W - y) * 0.35)), 2, '#ffffff');
      c.globalAlpha = 1;
      // zones
      for (const z of T.zones || []) {
        const ice = z.kind === 'ice';
        c.globalAlpha = ice ? 0.3 : 0.42;
        this.box(c, z.x, z.y, z.w, z.h, ice ? '#a8f0ff' : '#5a9a2a');
        c.globalAlpha = 1;
        for (let i = 0; i < (z.w * z.h) / 130; i++) {
          const x = z.x + 3 + (Math.abs(Math.sin(i * 12.9) * 4375.5) % 1) * (z.w - 11),
            y = z.y + 3 + (Math.abs(Math.sin(i * 78.2) * 2371.3) % 1) * (z.h - 8);
          if (ice) this.box(c, x, y, 5 + (i % 4), 1, i % 3 ? '#c8f6ff' : '#ffffff'), this.box(c, x + 2, y + 2, 3, 1, '#8fd8ff');
          else this.box(c, x, y, 3, 3, i % 2 ? '#8fd84a' : '#3f7a1c'), this.box(c, x, y, 1, 1, '#e0ff9a');
        }
        for (const [x, y, w, h] of [[z.x, z.y, z.w, 1], [z.x, z.y + z.h - 1, z.w, 1], [z.x, z.y, 1, z.h], [z.x + z.w - 1, z.y, 1, z.h]]) this.box(c, x, y, w, h, ice ? '#d8faff' : '#a5e65a');
      }
      // lines
      const [cx, cy] = this.at(L / 2, W / 2);
      for (const [r, a] of [[35, 0.5], [34, 1], [33, 0.5]]) (c.globalAlpha = a), this.ring(c, cx, cy, r, a === 1 ? '#8fe8ff' : '#2a8ae0');
      c.globalAlpha = 1;
      this.box(c, L / 2 - 1.5, 0, 3, W, '#e0348c');
      this.box(c, L / 2 - 0.5, 0, 1, W, '#ffc0e0');
      for (const side of [0, 1]) {
        const [gx, gy] = this.at(side ? L : 0, W / 2),
          color = A.mix(this.tones[side], '#ffffff', 0.15);
        c.save();
        c.beginPath();
        c.rect(this.ox, this.oy, this.tall ? W : L, this.tall ? L : W);
        c.clip();
        c.globalAlpha = 0.8;
        this.ring(c, gx, gy, 58, color);
        c.globalAlpha = 1;
        c.restore();
      }
      for (const b of T.wells || []) {
        const [x, y] = this.at(b.x, b.y);
        for (let r = b.r; r > 4; r -= 7) (c.globalAlpha = 0.14 + (1 - r / b.r) * 0.3), this.ring(c, x, y, r, '#ffe9a0');
        c.globalAlpha = 1;
      }
      // rails: a neon tube along each side
      const tube = (x, y, w, h, color, along) => {
        this.box(c, x, y, w, h, '#0a0a34');
        this.box(c, x, y, w, h, A.mix(color, '#0a0a34', 0.55));
        if (along) {
          this.box(c, x, y + 3, w, h - 6, color);
          this.box(c, x, y + h / 2 - 1, w, 1.4, '#ffffff');
        } else {
          this.box(c, x + 3, y, w - 6, h, color);
          this.box(c, x + w / 2 - 1, y, 1.4, h, '#ffffff');
        }
      };
      for (const y of [-RAIL + 1, W + 1]) {
        tube(-RAIL, y, L / 2 + RAIL, RAIL - 2, t0, true);
        tube(L / 2, y, L / 2 + RAIL, RAIL - 2, t1, true);
      }
      tube(-RAIL + 1, 0, RAIL - 2, W, t0, false);
      tube(L + 1, 0, RAIL - 2, W, t1, false);
      // light spilling from the tubes
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        c.globalAlpha = 0.16 * (1 - i / 14) ** 2;
        for (const [x, color] of [[0, t0], [L / 2, t1]]) this.box(c, x, i, L / 2, 1, color), this.box(c, x, W - 1 - i, L / 2, 1, color);
        this.box(c, i, 0, 1, W, t0);
        this.box(c, L - 1 - i, 0, 1, W, t1);
        for (const [x, color] of [[-RAIL, t0], [L / 2, t1]]) this.box(c, x, -RAIL - 1 - i, L / 2 + RAIL, 1, color), this.box(c, x, W + RAIL + i, L / 2 + RAIL, 1, color);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }

    // ---------- each frame ----------
    draw(dt, real = dt) {
      this.fit();
      const c = this.c,
        g = this.game;
      if (!g) return;
      if (!this.board || this.boardOf !== g.table) this.build();
      this.time += real;
      const t = this.time;
      this.shake *= Math.exp(-real * 9);
      const mood = Math.min(1, g.rally / 14);
      this.cheer += ((g.over !== null ? 1 : mood * 0.6) - this.cheer) * Math.min(1, real * 1.2);
      this.dim += ((g.table.dark ? 1 : 0) - this.dim) * Math.min(1, real * 2);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      const quake = this.calm || this.shake < 0.4 ? 0 : this.shake;
      c.drawImage(this.board.canvas, 0, 0);
      // the stands
      for (const s of this.seats) {
        const wild = this.cheer > ((s.n * 37) % 100) / 100,
          hop = this.calm ? 0 : wild ? Math.abs(Math.sin(t * 7 + s.n)) * 3 : Math.sin(t * 2 + s.n * 1.7) > 0.6 ? 1 : 0;
        c.globalAlpha = s.a;
        c.drawImage(A.fan(s.kind, wild ? 1 : 0).canvas, s.x, Math.round(s.y - hop));
      }
      c.globalAlpha = 1;
      if (this.cheer > 0.35 && !this.calm) this.beams(c, t);
      c.save();
      if (quake) c.translate(Math.round((Math.random() - 0.5) * quake * 2), Math.round((Math.random() - 0.5) * quake * 2));
      if (quake) c.drawImage(this.board.canvas, this.ox - RAIL, this.oy - RAIL, (this.tall ? W : L) + RAIL * 2, (this.tall ? L : W) + RAIL * 2, this.ox - RAIL, this.oy - RAIL, (this.tall ? W : L) + RAIL * 2, (this.tall ? L : W) + RAIL * 2);
      this.goals(c, g, t);
      if (g.paintScore) this.scores(c, g);
      this.things(c, g, t);
      for (const s of g.sides) if (s.grip) this.sight(c, g, s);
      const live = new Set();
      for (const q of g.pucks) {
        live.add(q);
        this.puck(c, g, q, dt, t);
      }
      for (const q of this.trails.keys()) if (!live.has(q)) this.trails.delete(q);
      for (const s of g.sides) this.mallet(c, g, s, t);
      if (this.dim > 0.02) this.night(c, g);
      this.effects(c, dt);
      c.restore();
    }
    beams(c, t) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = (this.cw * (i + 0.5)) / 4,
          a = Math.sin(t * 1.3 + i * 2) * 0.5,
          far = this.ch * 1.1;
        c.globalAlpha = 0.07 * this.cheer;
        c.fillStyle = this.tones[i & 1];
        c.beginPath();
        c.moveTo(x, -4);
        c.lineTo(x + Math.sin(a - 0.09) * far, far);
        c.lineTo(x + Math.sin(a + 0.09) * far, far);
        c.fill();
      }
      c.restore();
    }
    goals(c, g, t) {
      for (const side of [0, 1]) {
        const gy = g.mouth(side),
          x = side ? L : -RAIL,
          tone = this.tones[side],
          f = (this.flash[side] = Math.max(0, this.flash[side] - 0.016));
        this.box(c, x, gy - MOUTH / 2, RAIL, MOUTH, '#03010f');
        this.box(c, side ? L : -2, gy - MOUTH / 2, 2, MOUTH, A.mix(tone, '#03010f', 0.45));
        for (const e of [-1, 1]) {
          this.box(c, x, gy + (e * MOUTH) / 2 - 2, RAIL, 4, tone);
          this.box(c, side ? L : -3, gy + (e * MOUTH) / 2 - 2, 3, 4, '#ffffff');
        }
        const [a, b] = this.at(side ? L + 4 : -4, gy);
        this.light(c, a, b, 44, tone, 0.24 + Math.sin(t * 3 + side) * 0.05 + f);
        if (f) this.light(c, a, b, 110, tone, f);
      }
    }
    // Two people facing each other over a phone: each reads the score from the own side.
    scores(c, g) {
      c.textAlign = 'center';
      c.font = '36px ArcadePixel, monospace';
      for (const side of [0, 1]) {
        const [x, y] = this.at(side ? L * 0.62 : L * 0.38, W / 2);
        c.save();
        c.translate(x, y);
        if (side) c.rotate(Math.PI);
        c.globalAlpha = 0.45;
        c.fillStyle = this.tones[side];
        c.fillText(g.score[side], -26, 14);
        c.fillStyle = this.tones[1 - side];
        c.fillText(g.score[1 - side], 26, 14);
        c.fillStyle = '#ffffff';
        c.fillText(':', 0, 12);
        c.restore();
      }
      c.globalAlpha = 1;
    }
    things(c, g, t) {
      const T = g.table;
      for (const b of T.bumpers || []) {
        const [x, y] = this.at(b.x, b.y),
          hot = Math.max(0, 1 - (t - (b.lit ?? -9)) * 4);
        A.flat({ dot: (X, Y, k, w, h) => ((c.fillStyle = k), c.fillRect(X, Y, w, h)) }, x, y + 2, b.r + 1, b.r + 1, '#05021c');
        const p = { dot: (X, Y, k, w, h) => ((c.fillStyle = k), c.fillRect(X, Y, w, h)) };
        A.flat(p, x, y, b.r, b.r, hot > 0.3 ? '#ffffff' : '#ffb03a');
        A.flat(p, x, y - 1, b.r - 2, b.r - 2, '#7a2a6a');
        A.flat(p, x, y - 1, b.r - 4, b.r - 4, hot > 0.3 ? '#ffe9a0' : '#ff5fa8');
        A.flat(p, x - 1, y - 3, 2.4, 2, '#ffe0f0');
        this.light(c, x, y, b.r * 2 + 6, '#ffb03a', 0.25 + hot * 0.7);
      }
      for (const b of g.bricks) {
        if (!b.up && !(b.pop > 0)) continue;
        if (!b.up && Math.floor(b.pop * 30) % 2) continue;
        this.box(c, b.x, b.y, b.w, b.h, '#2f5a1c');
        this.box(c, b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#a5e65a');
        this.box(c, b.x + 1, b.y + 1, 2, b.h - 2, '#e4ffb0');
        this.box(c, b.x + b.w - 3, b.y + 1, 2, b.h - 2, '#6aa834');
      }
      (T.gates || []).forEach((pair, i) => {
        const color = i ? '#5fe8ff' : '#ffb03a';
        for (const o of pair) {
          const [x, y] = this.at(o.x, o.y);
          this.light(c, x, y, 26, color, 0.5);
          for (let k = 0; k < 3; k++) this.ring(c, x, y, 12 - k * 3 + Math.sin(t * 4 + k) * 0.8, k ? A.mix(color, '#10063a', 0.3 * k) : '#ffffff');
          const a = t * 4;
          c.fillStyle = '#ffffff';
          for (let k = 0; k < 3; k++) c.fillRect(Math.round(x + Math.cos(a + k * 2.1) * 7), Math.round(y + Math.sin(a + k * 2.1) * 7), 2, 2);
        }
      });
      for (const w of T.wells || []) {
        const [x, y] = this.at(w.x, w.y);
        this.light(c, x, y, 40, '#ffb84a', 0.6 + Math.sin(t * 2) * 0.1);
        c.fillStyle = '#fff4c8';
        for (let k = 0; k < 14; k++) {
          const u = (k / 14 + t * 0.35) % 1,
            r = w.r * (1 - u),
            a = k * 2.4 + u * 5;
          c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), u > 0.6 ? 2 : 1, u > 0.6 ? 2 : 1);
        }
        const p = { dot: (X, Y, k, ww, h) => ((c.fillStyle = k), c.fillRect(X, Y, ww, h)) };
        A.flat(p, x, y, 5, 5, '#ffcf5a');
        A.flat(p, x, y, 3, 3, '#ffffff');
      }
    }
    // dotted line showing where the held puck would go
    sight(c, g, s) {
      const plan = g.plan(s);
      const color = plan.kind ? shots[plan.kind].color : '#9fb4ff';
      if (g.hide?.[s.i]) return; // the rival's line is not shown
      const list = g.path(plan, plan.kind ? 0.62 : 0.5, 0.024);
      list.forEach((p, i) => {
        if (i < 1) return;
        const [x, y] = this.at(p.x, p.y);
        c.globalAlpha = 1 - i / list.length;
        c.fillStyle = color;
        c.fillRect(Math.round(x) - 1, Math.round(y) - 1, i % 2 ? 2 : 3, i % 2 ? 2 : 3);
      });
      c.globalAlpha = 1;
    }
    puck(c, g, q, dt, t) {
      if (q.wait > 0) {
        this.trails.delete(q);
        if (q.wait > 0.75) return;
        // it comes down from above
        const [x, y] = this.at(q.x, q.y),
          k = q.wait / 0.75;
        c.globalAlpha = 1 - k * 0.7;
        this.ring(c, x, y, PUCK + k * 26, PINK, 2);
        const p = A.puck(PINK);
        c.drawImage(p.canvas, Math.round(x - p.ax), Math.round(y - p.ay - k * k * 40));
        c.globalAlpha = 1;
        return;
      }
      const color = q.load ? shots[q.load.kind].color : g.heat > 0.55 ? '#ff6a4a' : PINK;
      // A ghost shot fades out beyond the middle and comes back in front of the goal.
      let seen = 1;
      if (q.load?.kind === 'ghost') {
        const past = q.load.by ? L / 2 - q.x : q.x - L / 2;
        seen = past < 0 ? 1 : past > L / 2 - 62 ? 1 : Math.max(0, 1 - past / 22);
      }
      let trail = this.trails.get(q);
      if (!trail) this.trails.set(q, (trail = []));
      if (q.jumped) (trail.length = 0), (q.jumped = false);
      if (dt > 0) trail.unshift({ x: q.x, y: q.y, seen, color });
      if (trail.length > 18) trail.pop();
      const v = Math.hypot(q.vx, q.vy),
        n = q.held ? 0 : Math.min(trail.length, Math.round(v / 30));
      c.globalCompositeOperation = 'lighter';
      for (let i = n - 1; i > 0; i--) {
        const o = trail[i],
          [x, y] = this.at(o.x, o.y),
          k = 1 - i / n;
        c.globalAlpha = k * 0.4 * o.seen;
        c.fillStyle = o.color;
        const r = PUCK * (0.35 + k * 0.6);
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      const [x, y] = this.at(q.x, q.y);
      if (seen < 0.05) return;
      this.light(c, x, y, q.load ? 34 : 24, color, seen * (q.load ? 0.8 : 0.45));
      const p = A.puck(color);
      c.globalAlpha = seen;
      c.drawImage(p.canvas, Math.round(x - p.ax), Math.round(y - p.ay));
      if (Math.abs(q.spin) > 0.25 && !q.held) {
        // spin marks
        const a = t * q.spin * 14;
        c.fillStyle = '#ffffff';
        for (let k = 0; k < 2; k++) c.fillRect(Math.round(x + Math.cos(a + k * Math.PI) * 7) - 1, Math.round(y - 1 + Math.sin(a + k * Math.PI) * 7) - 1, 2, 2);
      }
      c.globalAlpha = 1;
    }
    mallet(c, g, s, t) {
      const [x, y] = this.at(s.x, s.y),
        tone = s.i ? this.tones[1] : BLUE,
        shot = shots[s.shot].color,
        full = s.energy >= COST * s.kind.cost;
      this.light(c, x, y, s.r * 2 + 8, tone, 0.42);
      if (g.open[s.i] && !s.grip) this.ring(c, x, y, s.r + 5 + ((g.t - s.press) / 0.6) * 6, '#ffffff', 2);
      const p = A.mallet(s.r, tone);
      const jig = s.stun > 0 && !this.calm ? Math.round(Math.sin(t * 70)) : 0;
      c.drawImage(p.canvas, Math.round(x - p.ax) + jig, Math.round(y - p.ay));
      if (s.grip) {
        // the load, as an arc around the mallet
        const n = 40;
        c.fillStyle = s.charge >= 1 ? (Math.floor(t * 16) % 2 ? '#ffffff' : shot) : shot;
        for (let i = 0; i < n * s.charge; i++) c.fillRect(Math.round(x + Math.cos((i / n) * TAU - Math.PI / 2) * (s.r + 5)) - 1, Math.round(y + Math.sin((i / n) * TAU - Math.PI / 2) * (s.r + 5)) - 1, 2, 2);
        if (s.charge >= 1) this.light(c, x, y, s.r * 2 + 16, shot, 0.5);
      } else if (full) {
        // enough energy: a small lamp on the knob
        c.fillStyle = shot;
        c.fillRect(Math.round(x) - 2, Math.round(y) - 12, 4, 3);
      }
    }
    night(c, g) {
      this.veil ??= A.paper(1, 1);
      const v = this.veil,
        w = (this.tall ? W : L) + RAIL * 2,
        h = (this.tall ? L : W) + RAIL * 2;
      if (v.canvas.width !== w || v.canvas.height !== h) (v.canvas.width = w), (v.canvas.height = h);
      const d = v.c,
        ox = this.ox - RAIL,
        oy = this.oy - RAIL;
      d.globalCompositeOperation = 'source-over';
      d.clearRect(0, 0, w, h);
      d.fillStyle = `rgba(3,1,18,${0.93 * this.dim})`;
      d.fillRect(0, 0, w, h);
      d.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a = 1) => {
        const p = A.glow(r, '#ffffff'),
          [px, py] = this.at(x, y);
        d.globalAlpha = a;
        d.drawImage(p.canvas, Math.round(px - ox - r), Math.round(py - oy - r));
        d.drawImage(p.canvas, Math.round(px - ox - r), Math.round(py - oy - r));
        d.globalAlpha = 1;
      };
      for (const s of g.sides) hole(s.x, s.y, 58);
      for (const q of g.pucks) if (!(q.wait > 0.75) && !(q.load?.kind === 'ghost' && (q.load.by ? q.x < L / 2 && q.x > 62 : q.x > L / 2 && q.x < L - 62))) hole(q.x, q.y, q.load ? 62 : 50);
      for (const side of [0, 1]) hole(side ? L : 0, g.mouth(side), 44, 0.75);
      for (const r of this.rings) hole(r.x, r.y, Math.max(8, Math.round(60 * (1 - r.t / r.life))), 0.8);
      for (const pair of g.table.gates || []) for (const o of pair) hole(o.x, o.y, 26, 0.8);
      c.drawImage(v.canvas, ox, oy);
    }
    effects(c, dt) {
      for (const r of this.rings) {
        r.t += dt;
        const k = r.t / r.life,
          [x, y] = this.at(r.x, r.y);
        c.globalAlpha = Math.max(0, 1 - k);
        this.ring(c, x, y, r.r * (0.3 + 0.7 * Math.sqrt(Math.min(1, k))), r.color, r.w || 2);
      }
      this.rings = this.rings.filter((r) => r.t < r.life);
      for (const s of this.sparks) {
        s.t += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 1 - dt * 3;
        s.vy *= 1 - dt * 3;
        const [x, y] = this.at(s.x, s.y),
          k = 1 - s.t / s.life;
        c.globalAlpha = Math.max(0, k);
        c.fillStyle = k > 0.6 ? '#ffffff' : s.color;
        const [ux, uy] = this.turn(s.vx, s.vy);
        for (let i = 0; i < 3; i++) c.fillRect(Math.round(x - ux * 0.008 * i), Math.round(y - uy * 0.008 * i), s.w, s.w);
      }
      this.sparks = this.sparks.filter((s) => s.t < s.life);
      c.globalAlpha = 1;
      c.textAlign = 'center';
      c.font = '12px ArcadePixel, monospace';
      for (const w of this.words) {
        w.t += dt;
        const [x, y] = this.at(w.x, w.y),
          a = Math.min(1, (w.life - w.t) * 4),
          X = Math.round(Math.max(28, Math.min(this.cw - 28, x))),
          Y = Math.round(y - 22 - Math.min(1, w.t * 6) * 8);
        c.globalAlpha = Math.max(0, a);
        c.fillStyle = '#0a0326';
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 2]]) c.fillText(w.text, X + dx, Y + dy);
        c.fillStyle = w.color;
        c.fillText(w.text, X, Y);
      }
      this.words = this.words.filter((w) => w.t < w.life);
      c.globalAlpha = 1;
    }
    burst(x, y, color, n, v, vx = 0, vy = 0, life = 0.45) {
      if (this.calm) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          s = v * (0.3 + Math.random());
        this.sparks.push({ x, y, vx: Math.cos(a) * s + vx, vy: Math.sin(a) * s + vy, t: 0, life: life * (0.5 + Math.random()), color, w: Math.random() < 0.3 ? 2 : 1 });
      }
    }
    say(x, y, text, color, life = 0.9) {
      this.words.push({ x, y, text, color, t: 0, life });
    }

    // ---------- what happened ----------
    hear(name, d) {
      if (name === 'hit') {
        const k = Math.min(1, d.v / 700);
        this.burst(d.x, d.y, this.tones[d.s.i], 4 + k * 16, 60 + k * 190, d.q.vx * 0.25, d.q.vy * 0.25);
        if (k > 0.75) this.rings.push({ x: d.x, y: d.y, r: 30, t: 0, life: 0.25, color: '#ffffff' }), (this.shake = Math.max(this.shake, 3 * k));
      } else if (name === 'rail') {
        const k = Math.min(1, d.v / 700);
        if (k > 0.25) this.burst(d.x, d.y, PINK, 3 + k * 6, 90 * k);
        if (this.dim > 0.3) this.rings.push({ x: d.x, y: d.y, r: 34, t: 0, life: 0.45, color: '#c79bff', w: 1 });
      } else if (name === 'bump') {
        d.b.lit = this.time;
        this.burst(d.x, d.y, '#ffb03a', 12, 150);
        this.shake = Math.max(this.shake, 2);
      } else if (name === 'catch') this.rings.push({ x: d.x, y: d.y, r: d.r + 14, t: 0, life: 0.25, color: '#ffffff', w: 1 });
      else if (name === 'ready') this.burst(d.x, d.y, shots[d.shot].color, 14, 130);
      else if (name === 'shoot') {
        const color = shots[d.kind].color;
        this.rings.push({ x: d.s.x, y: d.s.y, r: 46, t: 0, life: 0.35, color });
        this.burst(d.q.x, d.q.y, color, 22, 200, d.q.vx * 0.3, d.q.vy * 0.3);
        this.shake = Math.max(this.shake, d.kind === 'heavy' ? 6 : 3.5);
      } else if (name === 'steal') {
        this.rings.push({ x: d.q.x, y: d.q.y, r: 60, t: 0, life: 0.45, color: '#ffffff' }, { x: d.q.x, y: d.q.y, r: 40, t: 0, life: 0.35, color: this.tones[d.s.i] });
        this.burst(d.q.x, d.q.y, '#ffffff', 30, 260);
        this.say(d.s.x, d.s.y, d.swaps > 1 ? `뺏기 ×${d.swaps}` : '뺏었다!', '#ffe14a');
        this.shake = Math.max(this.shake, 6);
        this.cheer = Math.max(this.cheer, 0.8);
      } else if (name === 'block') {
        this.burst(d.q.x, d.q.y, shots[d.kind].color, 14, 170);
        if (d.kind === 'heavy') this.shake = Math.max(this.shake, 7);
      } else if (name === 'decoy') this.burst(d.x, d.y, shots.split.color, 12, 110), this.rings.push({ x: d.x, y: d.y, r: 16, t: 0, life: 0.25, color: shots.split.color, w: 1 });
      else if (name === 'brick') this.burst(d.x + d.w / 2, d.y + d.h / 2, '#a5e65a', 16, 140);
      else if (name === 'warp') for (const o of [d.from, d.to]) this.rings.push({ x: o.x, y: o.y, r: 26, t: 0, life: 0.3, color: '#ffffff', w: 1 });
      else if (name === 'puff') this.rings.push({ x: d.x, y: d.y, r: 24, t: 0, life: 0.4, color: '#9fb4ff', w: 1 });
      else if (name === 'goal') {
        const x = d.by ? 0 : L,
          tone = this.tones[d.by];
        this.flash[1 - d.by] = this.calm ? 0.3 : 1;
        this.burst(x, d.y, tone, 60, 330, d.by ? 160 : -160, 0, 0.9);
        this.burst(x, d.y, '#ffe14a', 30, 260, d.by ? 120 : -120, 0, 0.9);
        for (const r of [50, 90, 140]) this.rings.push({ x, y: d.y, r, t: 0, life: 0.4 + r / 250, color: tone });
        this.shake = 11;
        this.cheer = 1;
      }
    }
  }
  window.HockeyView = View;
})();
