'use strict';
// Draws the board, the guardian beside it, and the light between them.
(() => {
  const art = window.CosmicArt;
  const { DIRS } = window.Cosmic;
  const ink = '#fff9ea';
  const marks = { freeze: '#9fe8ff', rock: '#ff9a3a', pit: '#c07aff', swap: '#ff8ad0' };
  const SLIDE = 0.085;
  const ease = (t) => 1 - (1 - t) ** 3;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  class View {
    constructor(canvas, sky, calm) {
      Object.assign(this, { canvas, c: canvas.getContext('2d'), sky, calm, time: 0, sink: () => null, sound: {} });
    }
    load(board, { sky = 'galaxy', foe = null, frame = '#ffc83c', bare = false } = {}) {
      Object.assign(this, { board, foe, frame, bare, line: [], bits: [], orbs: [], words: [], rings: [], beams: [], shake: 0, flash: 0, mood: 'calm', until: 0, hurt: 0, spin: 0, jump: 0, aim: null, chosen: null, cursor: -1, dying: 0, glow: 0 });
      this.sky.style.backgroundImage = `url(../assets/arcade/${sky}.webp)`;
      this.show(this.look());
      this.at = null;
      this.fit();
      this.stand = foe ? this.place(this.now.sides?.[0] ?? 0) : null;
      this.stand2 = foe?.pair ? this.place(this.now.sides[1]) : null;
    }
    look() {
      const b = this.board;
      return b.view ? b.view() : { cells: b.cells.map((t) => t && { ...t }), pits: b.pits.map((p) => p && p.t) };
    }
    // Every tile where it belongs, no movement.
    show(view) {
      const old = this.tiles || new Map();
      this.now = view;
      this.tiles = new Map();
      view.cells.forEach((t, i) => t && this.tiles.set(t.id, { ...t, x: i % this.board.w, y: Math.floor(i / this.board.w), pop: old.get(t.id)?.pop || 0, born: old.get(t.id)?.born ?? 1 }));
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight,
        tall = h > w;
      const k = Math.max(1, Math.round(tall ? (w * dpr) / 292 : (h * dpr) / 330));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      const { w: cols, h: rows } = this.board;
      const id = [W, H, cols, rows, !!this.foe].join();
      if (this.at?.id === id) return;
      if (this.W !== W || this.H !== H) (this.canvas.width = this.W = W), (this.canvas.height = this.H = H);
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
      this.scale = k / dpr;
      const side = this.foe ? (tall ? 33 : this.foe.boss ? 68 : 58) : tall ? 14 : 24,
        head = tall ? Math.round((this.foe ? 176 : 150) / this.scale) : side,
        foot = tall ? Math.round(112 / this.scale) : side;
      const T = Math.min(60, Math.floor((W - side * 2 - 8) / cols), Math.floor((H - head - foot - 8 - (tall && this.foe ? 80 : 0)) / rows));
      const x = Math.round((W - T * cols) / 2),
        y = Math.round(tall ? head + (H - head - foot - T * rows) / 2 : (H - T * rows) / 2);
      this.at = { id, tall, x, y, T, S: this.foe?.boss ? (tall ? 76 : 80) : 64 };
      if (this.foe) this.stand = this.place(this.now.sides[0]), this.foe.pair && (this.stand2 = this.place(this.now.sides[1]));
    }
    place(side) {
      const { x, y, T, S } = this.at || { x: 0, y: 0, T: 10, S: 64 },
        w = T * this.board.w,
        h = T * this.board.h;
      const out = (side % 2 ? this.beside : S) / 2 - 6;
      return [[x + w / 2, y - out], [x + w + out, y + h / 2], [x + w / 2, y + h + out], [x - out, y + h / 2]][side];
    }
    // On a tall screen the margins are narrow, so a guardian at the side is drawn smaller.
    get beside() {
      return this.at?.tall ? 44 : this.at?.S || 64;
    }
    girth(x) {
      const { x: left, T, S } = this.at,
        half = (T * this.board.w) / 2;
      return Math.round(S + (this.beside - S) * clamp(Math.abs(x - left - half) / half));
    }
    spot(i, dx = 0.5, dy = 0.5) {
      const { x, y, T } = this.at;
      return [x + ((i % this.board.w) + dx) * T, y + (Math.floor(i / this.board.w) + dy) * T];
    }
    // Which cell is under this point of the page? -1 for none.
    cell(px, py) {
      const { x, y, T } = this.at,
        a = Math.floor((px / this.scale - x) / T),
        b = Math.floor((py / this.scale - y) / T);
      return a < 0 || b < 0 || a >= this.board.w || b >= this.board.h ? -1 : a + b * this.board.w;
    }

    // ---------- things that happen one after another ----------
    after(t, run) {
      this.line.push({ at: this.time + t, run });
      this.line.sort((a, b) => a.at - b.at);
    }
    finish() {
      while (this.line.length) this.line.shift().run();
      this.hold = 0;
    }
    get busy() {
      return this.time < (this.hold || 0);
    }
    slide(steps, done) {
      this.move = { t: 0, list: steps.map((s) => ({ ...s })) };
      const w = this.board.w;
      for (const s of this.move.list) {
        const q = this.tiles.get(s.id);
        if (q) q.go = [s.from % w, Math.floor(s.from / w), s.to % w, Math.floor(s.to / w)];
      }
      this.after(SLIDE, () => {
        this.move = null;
        done();
      });
    }
    // The events of one move, told in order.
    play(events, then) {
      this.finish();
      let t = 0;
      for (const e of events) {
        if (e.type === 'slide') {
          this.slide(e.steps, () => {
            this.show(e.view);
            for (const m of e.merges) this.pop(m);
          });
          t = SLIDE;
        } else if (e.type === 'hit') this.after(t, () => this.hits(e, e.dir));
        else if (e.type === 'spawn') this.after(t + 0.02, () => (this.show(e.view), this.birth(e.id)));
        else if (e.type === 'time') this.after(t + 0.05, () => (this.show(e.view), e.melted.forEach((i) => this.burst(...this.spot(i), '#d8f8ff', 8)), e.back.forEach((i) => this.burst(...this.spot(i), '#c07aff', 10))));
        else if (e.type === 'act') {
          this.hold = Math.max(this.hold || 0, this.time + t + 0.55);
          this.after(t + 0.2, () => this.deed(e));
          t += 0.42;
        } else if (e.type === 'hushed') {
          this.hold = this.time + t + 0.3;
          this.after(t + 0.24, () => (this.show(e.view), this.say('포효를 끊었다!', '#ffe27a', true), this.wince(0.7), this.ring(...this.stand, 60, '#ffe27a'), this.sound.hushed?.()));
          t += 0.2;
        } else if (e.type === 'broke') {
          this.hold = this.time + t + 1;
          this.after(t + 0.3, () => {
            this.show(e.view);
            for (const i of e.gone) this.burst(...this.spot(i), '#ff6a7a', 9, 90);
            this.jolt(9, 0.5);
            this.say(e.saved ? '마지막 숨!' : '심장 하나가 부서졌다', e.saved ? '#aef4ff' : '#ff8a9a', true);
            this.sound.broke?.();
          });
          t += 0.8;
        } else if (e.type === 'tool') this.after(0, () => {
          this.show(e.view);
          for (const i of e.cells) this.burst(...this.spot(i), '#ffe27a', 12, 80), this.ring(...this.spot(i), this.at.T * 0.8, '#ffe27a');
          this.sound.tool?.(e.tool);
        });
        else if (e.type === 'won') {
          this.hold = this.time + t + 9;
          this.after(t + 0.25, () => this.fall(e.memory));
          t += 1.7;
        } else if (e.type === 'lost') {
          this.hold = this.time + t + 9;
          this.after(t + 0.3, () => (this.show(e.view), this.jolt(10, 0.6), (this.gray = 1), this.sound.lost?.()));
          t += 1.5;
        } else if (e.type === 'locked') this.jolt(3, 0), this.say('막힌 방향입니다', '#ffb0b0'), this.sound.locked?.();
      }
      this.after(t + 0.02, () => then?.());
    }
    pop(m) {
      const q = this.tiles.get(m.id);
      if (q) q.pop = 1;
      const p = this.spot(m.at);
      this.burst(...p, art.mix(art.tone(m.v), '#ffffff', 0.5), 5 + Math.min(16, Math.log2(m.v) * 2), 50 + Math.log2(m.v) * 9);
      if (m.v >= 64) this.ring(...p, this.at.T * (0.6 + Math.log2(m.v) * 0.09), art.mix(art.tone(m.v), '#ffffff', 0.5));
      this.sound.merge?.(m.v, m.n);
    }
    birth(id) {
      const q = this.tiles.get(id);
      if (q) q.born = 0;
    }
    hits(e, dir) {
      const [dx, dy] = DIRS[dir];
      e.list.forEach((h, n) => {
        const p = this.spot(h.at),
          big = Math.min(5, 1 + Math.log2(h.v) / 2);
        for (const el of h.els) this.ring(...p, this.at.T * 0.7, art.gems[el]);
        if (this.foe && (e.hit || h.d)) {
          const target = e.hit ? this.stands()[this.now.sides.indexOf(dir)] || this.stand : this.stand;
          this.orbs.push({ from: [p[0] + dx * 8, p[1] + dy * 8], to: target, t: -n * 0.05, time: 0.15, size: big, color: h.d ? art.mix(art.tone(h.v), '#ffffff', 0.45) : '#7a86a8', end: () => this.wound(h, target, n) });
          if (h.v >= 64 && e.hit) this.beams.push({ a: p, b: target, t: 0, w: big * 2, color: art.mix(art.tone(h.v), '#ffffff', 0.4) });
        }
        if (this.foe && !e.hit) {
          const to = this.sink();
          if (to) this.orbs.push({ from: p, to, t: -n * 0.05, time: 0.34, size: 2, bend: 26, color: '#ffe27a', end: () => this.sound.light?.() });
        }
      });
      for (const b of e.broken) this.burst(...this.spot(b.at), b.what === 'rock' ? '#b09aa0' : '#d8f8ff', 12, 80), this.sound[b.what === 'rock' ? 'crumble' : 'thaw']?.();
      for (const i of e.eaten) this.orbs.push({ from: this.spot(i), to: this.stand || this.spot(i), t: 0, time: 0.2, size: 3, color: '#b46cff', end() {} });
      if (e.crack) this.after(0.16, () => (this.say('방패가 깨졌다!', '#c8e4ff', true), this.burst(...this.stand, '#c8e4ff', 26, 130), this.sound.crack?.()));
      if (e.list.length > 1 && e.total) this.say(`${e.list.length}번 이어서!`, '#ffe27a');
      const cells = e.view.cells;
      this.show({ ...e.view, cells });
    }
    stands() {
      return this.stand2 ? [this.stand, this.stand2] : [this.stand];
    }
    wound(h, [x, y], n) {
      if (!h.d) {
        this.words.push({ text: '튕김', x, y: y - 10, t: 0, color: '#b8c8e8' });
        this.sound.block?.();
        return;
      }
      const big = clamp(Math.log2(h.d) / 9);
      this.words.push({ text: String(h.d), x: x + (n % 2 ? 14 : -4), y: y - 16 - n * 7, t: 0, color: h.d >= 100 ? '#ffe27a' : ink, big: h.d >= 60 });
      this.burst(x, y, '#ffe27a', 6 + big * 22, 60 + big * 90);
      this.wince(0.25 + big * 0.3);
      this.jolt(1 + big * 7, h.d >= 100 ? 0.25 : 0);
      this.sound.wound?.(h.d);
    }
    wince(t) {
      this.mood = 'hurt';
      this.until = this.time + t;
      this.hurt = 1;
    }
    deed(e) {
      this.jump = 1;
      this.sound.deed?.(e.kind);
      if (e.slide) {
        this.slide(e.slide.steps, () => {
          this.show(e.view);
          e.slide.merges.forEach((m) => this.pop(m));
          if (e.hits) this.hits({ ...e.hits, view: e.view }, e.dir);
        });
        return;
      }
      const color = marks[e.kind];
      for (const i of e.marks) {
        const p = this.spot(i);
        if (e.kind === 'rock') this.orbs.push({ from: [p[0] - 70, p[1] - 130], to: p, t: 0, time: 0.16, size: 6, color: '#ff9a3a', end: () => (this.show(this.look()), this.burst(...p, '#ff9a3a', 16, 110), this.jolt(5, 0)) });
        else this.burst(...p, color, 14, 80), this.ring(...p, this.at.T * 0.8, color);
      }
      if (e.kind === 'roar') {
        this.jolt(12, 0.55, '#ff2a4a');
        this.say('심장 하나를 빼앗겼다', '#ff8a9a', true);
        for (let i = 0; i < 3; i++) this.rings.push({ x: this.stand[0], y: this.stand[1], t: -i * 0.09, R: 240, color: '#ff5a6a' });
      }
      if (e.kind !== 'rock') this.show(e.view);
      if (e.sides) this.hop = { t: 0, from: this.stands().map((p) => [...p]), to: e.sides.map((s) => this.place(s)) };
      else if (['rock', 'freeze', 'pit', 'swap'].includes(e.kind) && !e.marks.length) this.say('빗나갔다', '#b8f0c8');
    }
    fall(memory) {
      this.dying = 0.001;
      this.kind = memory;
      if (memory) {
        this.mood = 'happy';
        this.until = this.time + 99;
        this.say('기억이 돌아왔다!', '#ffe27a', true);
      } else this.wince(99);
      for (let i = 0; i < 4; i++) this.rings.push({ x: this.stand[0], y: this.stand[1], t: -i * 0.14, R: 90 + i * 30, color: memory ? '#ffe27a' : '#ffffff' });
      this.jolt(memory ? 3 : 10, memory ? 0.2 : 0.5);
      this.sound.fall?.(memory);
    }
    jolt(n, flash = 0, tint = '#ffffff') {
      this.shake = Math.max(this.shake, this.calm ? n * 0.2 : n);
      this.flash = Math.max(this.flash, flash);
      this.tint = tint;
    }
    say(text, color = ink, big = false) {
      this.words = this.words.filter((w) => !w.line);
      const { x, y, T } = this.at;
      this.words.push({ text, x: x + (T * this.board.w) / 2, y: y + T * this.board.h * 0.5, t: 0, color, big, line: true });
    }
    ring(x, y, R, color) {
      this.rings.push({ x, y, R, color, t: 0 });
    }
    burst(x, y, color, n, power = 60) {
      if (this.calm) n = Math.ceil(n / 3);
      for (let i = 0; i < n && this.bits.length < 420; i++) {
        const a = Math.random() * 7,
          v = power * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.4, color, size: Math.random() < 0.4 ? 1 : 2 });
      }
    }

    // ---------- a frame ----------
    draw(dt) {
      this.fit();
      this.time += dt;
      while (this.line.length && this.line[0].at <= this.time) this.line.shift().run();
      const { c, W, H, now, board } = this,
        { x, y, T } = this.at,
        t = this.time;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, W, H);
      this.shake *= Math.exp(-dt * 9);
      this.flash *= Math.exp(-dt * 6);
      if (this.shake > 0.4) c.translate(Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake));
      this.stars(t);
      if (this.bare) return;
      if (this.foe) this.guardian(dt, t);
      // the board
      board.open.forEach((o, i) => o && this.floor(i, 3, '#0a0524'));
      board.open.forEach((o, i) => o && this.floor(i, 2, this.frame));
      board.open.forEach((o, i) => o && this.floor(i, 1, art.mix(this.frame, '#3a1040', 0.6)));
      board.open.forEach((o, i) => {
        if (!o) return;
        const [a, b] = this.spot(i, 0, 0);
        c.fillStyle = '#150c3a';
        c.fillRect(a, b, T, T);
        c.fillStyle = '#231858';
        c.fillRect(a + 1, b + 1, T - 2, T - 2);
        c.fillStyle = '#1b1248';
        c.fillRect(a + 3, b + 3, T - 4, T - 4);
      });
      if (this.foe) this.edges(t);
      now.pits.forEach((p, i) => p && this.pit(i, p, t));
      this.warn(t);
      if (this.move) this.move.t += dt / SLIDE;
      for (const q of this.tiles.values()) this.tile(q, dt, t);
      if (this.chosen !== null && this.chosen !== undefined) this.box(this.chosen, '#ffffff', 0);
      if (this.cursor >= 0) this.box(this.cursor, '#ffe27a', Math.sin(t * 9) > 0 ? 1 : 0);
      this.effects(dt);
      if (this.flash > 0.02) {
        c.globalAlpha = clamp(this.flash * (this.calm ? 0.3 : 0.8));
        c.fillStyle = this.tint || '#ffffff';
        c.fillRect(-20, -20, W + 40, H + 40);
        c.globalAlpha = 1;
      }
    }
    stars(t) {
      const { c, W, H } = this;
      for (let i = 0; i < 46; i++) {
        const v = 2 + (i % 5) * 1.6,
          x = (((i * 97.3 + (this.calm ? 0 : t * v)) % (W + 8)) + W + 8) % (W + 8),
          y = (i * 61.7) % H;
        c.fillStyle = i % 6 ? '#8a7ad8' : '#fff3c0';
        c.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.4 + i);
        c.fillRect(Math.round(x), Math.round(y), i % 9 ? 1 : 2, i % 9 ? 1 : 2);
      }
      c.globalAlpha = 1;
    }
    floor(i, m, color) {
      const [a, b] = this.spot(i, 0, 0);
      this.c.fillStyle = color;
      this.c.fillRect(a - m * 2, b - m * 2, this.at.T + m * 4, this.at.T + m * 4);
    }
    box(i, color, grow) {
      const [a, b] = this.spot(i, 0, 0),
        { T } = this.at,
        c = this.c;
      c.fillStyle = color;
      const p = a - grow,
        q = b - grow,
        n = T + grow * 2;
      c.fillRect(p, q, n, 2), c.fillRect(p, q + n - 2, n, 2), c.fillRect(p, q, 2, n), c.fillRect(p + n - 2, q, 2, n);
    }
    tile(q, dt, t) {
      const { c } = this,
        { x, y, T } = this.at;
      let a = q.x,
        b = q.y;
      if (this.move && q.go) {
        const k = ease(clamp(this.move.t));
        a = q.go[0] + (q.go[2] - q.go[0]) * k;
        b = q.go[1] + (q.go[3] - q.go[1]) * k;
      }
      q.pop = Math.max(0, q.pop - dt * 6);
      q.born = Math.min(1, q.born + dt * 8);
      const G = T - 4,
        img = q.rock ? art.rock(G) : art.tile(q.v, G, q.el, q.wild);
      const s = (0.3 + 0.7 * ease(q.born)) * (1 + Math.sin(q.pop * Math.PI) * 0.2),
        n = Math.round(G * s),
        px = Math.round(x + a * T + T / 2 - n / 2),
        py = Math.round(y + b * T + T / 2 - n / 2);
      if (this.gray) c.globalAlpha = 0.45;
      c.drawImage(img.canvas, px, py, n, n);
      if (q.pop > 0.4) {
        c.globalAlpha = (q.pop - 0.4) * 0.9;
        c.fillStyle = '#ffffff';
        c.fillRect(px + 3, py + 3, n - 6, n - 6);
      }
      c.globalAlpha = 1;
      if (q.ice) {
        c.drawImage(art.frost(G).canvas, px, py);
        if (q.ice < 9) this.word(String(q.ice), px + 7, py + G - 11, '#ffffff');
      }
      // big ones breathe light
      if (q.v >= 256 && !this.calm && Math.random() < dt * 5) this.bits.push({ x: px + Math.random() * n, y: py + Math.random() * n, vx: 0, vy: -16, life: 0.5, color: '#ffe27a', size: 1 });
    }
    // Which sides are worth striking at, and which is barred.
    edges(t) {
      const { c, now } = this,
        { x, y, T } = this.at,
        w = T * this.board.w,
        h = T * this.board.h;
      // along the outermost cell of every lane, so that it follows the shape of the board
      const strip = (side, color, n) => {
        c.fillStyle = color;
        for (const lane of this.board.lanes(side)) {
          const [a, b] = this.spot(lane.find((i) => this.board.open[i]), 0, 0);
          if (side === 0) c.fillRect(a, b - 4 - n, T, n + 2);
          if (side === 2) c.fillRect(a, b + T + 2, T, n + 2);
          if (side === 1) c.fillRect(a + T + 2, b, n + 2, T);
          if (side === 3) c.fillRect(a - 4 - n, b, n + 2, T);
        }
      };
      if (!this.dying) for (const s of now.sides) {
        strip(s, Math.sin(t * 5) > 0 ? '#ff5a6a' : '#ff8a5a', 2);
        // small arrows running towards the guardian
        const [dx, dy] = DIRS[s];
        for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) {
          const go = (t * 14 + j * 7) % 21,
            u = (k + 0.5) * 0.5;
          const px = dx ? (dx > 0 ? x + w - 24 + go : x + 24 - go) : x + w * u,
            py = dy ? (dy > 0 ? y + h - 24 + go : y + 24 - go) : y + h * u;
          c.globalAlpha = 0.32 * Math.sin((go / 21) * Math.PI);
          c.fillStyle = '#ff9a8a';
          for (let m = -3; m <= 3; m++) c.fillRect(Math.round(px + (dx ? -dx * Math.abs(m) : m * 2)), Math.round(py + (dy ? -dy * Math.abs(m) : m * 2)), 2, 2);
        }
        c.globalAlpha = 1;
      }
      const bar = (side, on) => {
        c.globalAlpha = on ? 1 : 0.4 + 0.3 * Math.sin(t * 7);
        strip(side, on ? '#c8cce0' : '#ffc83c', 3);
        const p = [[x + w / 2, y - 4], [x + w + 4, y + h / 2], [x + w / 2, y + h + 4], [x - 4, y + h / 2]][side];
        c.drawImage(art.icon('lock', 24).canvas, Math.round(p[0] - 12), Math.round(p[1] - 12));
        c.globalAlpha = 1;
      };
      if (now.lock) bar(now.lock.dir, true);
      else if (now.intent.kind === 'lock') bar(now.intent.dir, false);
    }
    pit(i, left, t) {
      const [a, b] = this.spot(i),
        { c } = this,
        R = this.at.T * 0.46;
      for (let r = R; r > 0; r -= 2) {
        c.fillStyle = r > R - 3 ? '#b46cff' : r > R * 0.6 ? '#4a1890' : '#0a0420';
        c.beginPath();
        c.arc(a, b, r, 0, 7);
        c.fill();
      }
      c.fillStyle = '#e8c8ff';
      for (let k = 0; k < 14; k++) {
        const q = k / 14,
          s = k * 0.8 - t * 3;
        c.fillRect(Math.round(a + Math.cos(s) * R * (1 - q)), Math.round(b + Math.sin(s) * R * (1 - q)), 2, 2);
      }
      this.word(String(left), a, b, '#ffffff');
    }
    // What is about to happen, drawn on the cells it will happen to.
    warn(t) {
      const i = this.now.intent;
      if (!i || this.dying) return;
      const { c } = this,
        { x, y, T } = this.at,
        soon = i.count <= 1;
      if (i.cells) {
        const color = marks[i.kind];
        for (const k of i.cells) {
          const [a, b] = this.spot(k, 0, 0),
            g = Math.round(2 + Math.sin(t * (soon ? 14 : 5)) * 1.5);
          c.globalAlpha = soon ? 0.4 : 0.2;
          c.fillStyle = color;
          c.fillRect(a, b, T, T);
          c.globalAlpha = 1;
          c.fillStyle = color;
          for (const [p, q, u, v] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) {
            const px = a + (p ? T - g : g),
              py = b + (q ? T - g : g);
            c.fillRect(px, py - (v < 0 ? 3 : 0), 11 * u, 3);
            c.fillRect(px - (u < 0 ? 3 : 0), py, 3, 11 * v);
          }
          if (!this.now.cells[k]) (c.globalAlpha = 0.75), c.drawImage(art.icon(i.kind, 24).canvas, a + ((T - 24) >> 1), b + ((T - 24) >> 1)), (c.globalAlpha = 1);
        }
      } else if (i.kind === 'pull') {
        const [dx, dy] = DIRS[i.dir],
          w = T * this.board.w,
          h = T * this.board.h;
        c.fillStyle = '#5ab8ff';
        c.save();
        c.beginPath();
        c.rect(x, y, w, h);
        c.clip();
        for (let k = 0; k < 20; k++) {
          const u = (k * 0.37) % 1,
            v = (t * (soon ? 1.4 : 0.7) + k * 0.23) % 1,
            f = dx + dy > 0 ? v : 1 - v;
          c.globalAlpha = 0.5;
          c.fillRect(Math.round(x + (dx ? f : u) * w), Math.round(y + (dy ? f : u) * h), dx ? 12 : 2, dy ? 12 : 2);
        }
        c.restore();
      }
    }
    guardian(dt, t) {
      const { c, foe, now } = this,
        i = now.intent;
      if (this.hop) {
        this.hop.t = Math.min(1, this.hop.t + dt * 3.4);
        const k = ease(this.hop.t),
          mid = [this.at.x + (this.at.T * this.board.w) / 2, this.at.y + (this.at.T * this.board.h) / 2];
        const way = (n) => {
          // around the board, not across it
          const [a, b] = [this.hop.from[n], this.hop.to[n]],
            p = a.map((v, j) => v + (b[j] - v) * k),
            far = Math.sin(k * Math.PI) * 46,
            d = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
          return [p[0] + ((p[0] - mid[0]) / d) * far, p[1] + ((p[1] - mid[1]) / d) * far];
        };
        this.stand = way(0);
        if (this.stand2) this.stand2 = way(1);
        if (this.hop.t === 1) this.hop = null;
      }
      this.jump = Math.max(0, this.jump - dt * 3);
      this.hurt = Math.max(0, this.hurt - dt * 5);
      if (this.time > this.until) this.mood = i.count <= 1 || i.kind === 'roar' ? 'angry' : 'calm';
      if (this.dying) this.dying += dt;
      const ghost = i.kind === 'walk' && !this.hop && !this.dying;
      const faces = foe.id === 'hares' ? ['hare', 'dusk'] : [foe.id];
      if (ghost) i.sides.forEach((s, n) => {
        const p = this.place(s),
          S = this.girth(p[0]);
        c.globalAlpha = 0.22 + 0.12 * Math.sin(t * 6);
        c.drawImage(art.portrait(faces[n] || faces[0], 'calm', S).canvas, Math.round(p[0] - S / 2), Math.round(p[1] - S / 2));
        c.globalAlpha = 0.9;
        c.drawImage(art.icon('walk', 24).canvas, Math.round(p[0] - 12), Math.round(p[1] - 12));
        c.globalAlpha = 1;
      });
      this.stands().forEach(([x, y], n) => {
        if (this.dying > 1.4 && !this.kind) return;
        const S = this.girth(x),
          img = art.portrait(faces[n] || faces[0], this.mood, this.hop ? this.at.S : S).canvas,
          roar = i.kind === 'roar' && !this.dying;
        const bob = Math.sin(t * 2.4 + n * 1.5) * 2 - Math.sin(this.jump * Math.PI) * 9,
          tremble = roar ? (Math.random() - 0.5) * 2 : 0;
        const px = Math.round(x - S / 2 + tremble + (this.hurt ? (Math.random() - 0.5) * 6 : 0)),
          py = Math.round(y - S / 2 + bob);
        const swell = roar ? 1.06 + 0.05 * Math.sin(t * 8) : 1,
          n2 = Math.round(S * swell * (this.dying && !this.kind ? Math.max(0.05, 1.2 - this.dying * 0.8) : 1)),
          off = Math.round((S - n2) / 2);
        if (this.dying && !this.kind) {
          c.globalAlpha = clamp(1.3 - this.dying);
          if (Math.random() < 0.6) this.burst(x + (Math.random() - 0.5) * S, y + (Math.random() - 0.5) * S, '#fff3c0', 2, 70);
        }
        c.drawImage(img, px + off, py + off, n2, n2);
        if (this.hurt > 0.45) {
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = 0.6 * this.hurt;
          c.drawImage(img, px + off, py + off, n2, n2);
          c.globalCompositeOperation = 'source-over';
        }
        c.globalAlpha = 1;
        if (now.shield && !this.dying) {
          c.strokeStyle = '#c8e4ff';
          c.lineWidth = 2;
          c.globalAlpha = 0.65 + 0.25 * Math.sin(t * 6);
          c.beginPath();
          for (let k = 0; k <= 6; k++) c.lineTo(x + Math.sin((k * Math.PI) / 3) * S * 0.58, y + Math.cos((k * Math.PI) / 3) * S * 0.58);
          c.stroke();
          c.globalAlpha = 1;
        }
      });
    }
    word(text, x, y, color, size = 11, line = '#12062e') {
      const c = this.c;
      c.font = `${size}px ArcadePixel, monospace`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = line;
      const r = size > 11 ? 2 : 1;
      for (const [a, b] of [[-r, 0], [r, 0], [0, -r], [0, r], [r, r], [-r, r], [r, -r], [-r, -r]]) c.fillText(text, Math.round(x) + a, Math.round(y) + b);
      c.fillStyle = color;
      c.fillText(text, Math.round(x), Math.round(y));
    }
    effects(dt) {
      const c = this.c;
      for (const b of this.beams) {
        b.t += dt * 4;
        const w = b.w * (1 - b.t);
        c.lineCap = 'butt';
        for (const [k, color] of [[1, b.color], [0.4, '#ffffff']]) {
          c.strokeStyle = color;
          c.lineWidth = Math.max(1, w * k * 1.6);
          c.globalAlpha = clamp(1 - b.t);
          c.beginPath();
          c.moveTo(...b.a);
          c.lineTo(...b.b);
          c.stroke();
        }
      }
      this.beams = this.beams.filter((b) => b.t < 1);
      c.globalAlpha = 1;
      for (const r of this.rings) {
        r.t += dt * (r.R > 120 ? 1.8 : 3.2);
        if (r.t <= 0) continue;
        c.strokeStyle = r.color;
        c.lineWidth = Math.max(1, 5 * (1 - r.t));
        c.globalAlpha = clamp(1 - r.t);
        c.beginPath();
        c.arc(r.x, r.y, r.R * ease(clamp(r.t)), 0, 7);
        c.stroke();
      }
      this.rings = this.rings.filter((r) => r.t < 1);
      c.globalAlpha = 1;
      for (const o of this.orbs) {
        o.t += dt;
        if (o.t < 0) continue;
        const k = clamp(o.t / o.time),
          bend = Math.sin(k * Math.PI) * (o.bend || 0),
          x = o.from[0] + (o.to[0] - o.from[0]) * k * k + bend,
          y = o.from[1] + (o.to[1] - o.from[1]) * k * k - bend;
        c.fillStyle = o.color;
        c.fillRect(Math.round(x - o.size), Math.round(y - o.size), o.size * 2, o.size * 2);
        c.fillStyle = '#ffffff';
        c.fillRect(Math.round(x - o.size / 2), Math.round(y - o.size / 2), o.size, o.size);
        this.bits.push({ x, y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.22, color: o.color, size: Math.max(1, o.size - 1) });
        if (k === 1 && !o.done) (o.done = true), o.end();
      }
      this.orbs = this.orbs.filter((o) => !o.done);
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 1 - dt * 3;
        b.vy *= 1 - dt * 3;
        c.globalAlpha = clamp(b.life * 4);
        c.fillStyle = b.color;
        c.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
      }
      c.globalAlpha = 1;
      this.bits = this.bits.filter((b) => b.life > 0);
      for (const w of this.words) {
        w.t += dt;
        const life = w.line ? 1.15 : 0.85;
        c.globalAlpha = clamp((life - w.t) * 4);
        this.word(w.text, clamp(w.x, 26, this.W - 26), w.y - (w.line ? 0 : w.t * 22), w.color, w.big ? 22 : 11);
      }
      this.words = this.words.filter((w) => w.t < (w.line ? 1.15 : 0.85));
      c.globalAlpha = 1;
    }
  }
  window.CosmicView = View;
})();
