'use strict';
// Draws the wells, the duellists and everything that flies between them.
(() => {
  const art = window.NovaArt;
  const { shapes, COLS, ROWS, HIDE, FULL, TELL } = window.Nova;
  const names = { fog: '안개', rain: '별똥비', iron: '무쇠 줄', ice: '얼음 기둥', steal: '별 도둑', tilt: '출렁임', mirror: '거울 별' };
  const novas = { clean: '별빛 정화', fill: '별똥비', fog: '안개 장막', hammer: '무쇠 망치', freeze: '얼음 숨', return: '되돌리기', calm: '무중력', twin: '쌍둥이 별' };
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const ink = '#fff9ea',
    dim = '#b9c4e4',
    night = '#0b0628';

  class View {
    constructor(canvas, sky, calm) {
      Object.assign(this, { canvas, c: canvas.getContext('2d'), sky, calm, time: 0 });
    }
    load(game, { rival, sky, best = '', touch = false, bare = false }) {
      Object.assign(this, { game, rival, best, touch, bare, bits: [], orbs: [], words: [], rows: [], shake: 0, flash: 0, mood: { me: 'calm', foe: 'calm' }, until: { me: 0, foe: 0 }, bump: { me: 0, foe: 0 }, end: 0 });
      this.sky.style.backgroundImage = `url(../assets/arcade/${sky}.webp)`;
      this.fit();
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight,
        tall = h > w;
      const k = Math.max(1, Math.round(tall ? (w * dpr) / 224 : (Math.min(h, w * 0.72) * dpr) / 372));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
      this.scale = k / dpr; // css pixels to one drawn pixel
      const pad = this.touch ? Math.ceil(96 / this.scale) : 6;
      const duel = !!this.rival;
      if (tall) {
        const T = Math.min(Math.floor((W - 58) / COLS), Math.floor((H - 62 - pad) / 20)),
          x = Math.max(4, Math.round((W - T * COLS - 54) / 2)),
          y = 56;
        const side = x + T * COLS + 8,
          S = Math.max(7, Math.floor(T * 0.56));
        this.at = { tall, me: { x, y, T }, next: { x: side, y, S, n: 4 }, hold: { x: side, y: y + S * 12 + 22, S }, foe: { x: side + 2, y: y + S * 12 + 82, T: 4 }, face: { x: 2, y: 4, k: 1 }, tell: { x: 54, y: 24, w: W - 54 - Math.ceil(56 / this.scale) }, nova: { x: side, y: y + T * 20 - 58, w: 46 }, stats: { x: side, y: y + S * 12 + 84 } };
      } else {
        const T = Math.floor((H - 26) / 20),
          S = Math.floor(T * 0.62),
          col = S * 4 + 14,
          T2 = Math.floor(T * 0.55);
        const wide = col + T * COLS + col + (duel ? 26 + Math.max(T2 * COLS, 104) : 60);
        const x = Math.round((W - wide) / 2) + col,
          y = Math.round((H - T * 20) / 2) + 4;
        const right = x + T * COLS + 10,
          fx = right + col + 14;
        this.at = { tall, me: { x, y, T }, next: { x: right, y, S, n: 5 }, hold: { x: x - col, y, S }, foe: { x: fx, y: y + T * 20 - T2 * 20, T: T2 }, face: { x: fx, y: y - 2, k: 2 }, tell: { x: fx, y: y + 98, w: Math.max(T2 * COLS, 104) }, nova: { x: x - col, y: y + T * 20 - 62, w: col - 10 }, stats: { x: fx - 4, y }, self: { x: x - col - 1, y: y + S * 5 + 30 } };
      }
    }

    // ---------- what just happened ----------
    who(side) {
      return side === 'foe' ? this.at.foe : this.at.me;
    }
    spot(side, x, y) {
      const b = this.who(side);
      return [b.x + (x + 0.5) * b.T, b.y + (y - HIDE + 0.5) * b.T];
    }
    burst(x, y, color, n, power = 60, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7,
          v = power * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.3, life: 0.35 + Math.random() * 0.45, color, size: Math.random() < 0.4 ? 1 : size });
      }
    }
    say(text, side = 'me', color = ink, big = false) {
      const b = this.who(side);
      this.words = this.words.filter((w) => w.side !== side || w.t > 0.35);
      const row = this.words.filter((w) => w.side === side).length;
      this.words.push({ text, side, color, big: big && side === 'me', x: b.x + (b.T * COLS) / 2, y: b.y + b.T * 7 + row * 18, t: 0 });
    }
    feel(side, mood, time = 1.4) {
      this.mood[side] = mood;
      this.until[side] = this.time + time;
    }
    hear(name, data, side) {
      const g = this.game;
      if (!g || !this.at) return;
      const b = this.who(side),
        T = b.T,
        other = side === 'me' ? 'foe' : 'me';
      if (name === 'drop') {
        this.bump[side] = Math.min(4, 1 + data.fell * 0.2);
        const low = {};
        for (const [x, y] of data.cells) low[x] = Math.max(low[x] ?? 0, y);
        if (side === 'me')
          for (const x in low) {
            const [px, py] = this.spot(side, +x, low[x]);
            this.rows.push({ kind: 'trail', x: px, y: py, h: data.fell * T, t: 0, T });
            this.burst(px, py + T / 2, '#ffffff', 2, 40, 1);
          }
      } else if (name === 'lock') this.rows.push({ kind: 'lock', side, cells: data.cells, t: 0 });
      else if (name === 'clear') {
        for (const [y, row] of data.gone) {
          this.rows.push({ kind: 'row', side, y, t: 0 });
          row.forEach((k, x) => {
            const [px, py] = this.spot(side, x, y);
            this.burst(px, py, art.tones[k], side === 'me' ? 4 : 1, 90, side === 'me' ? 3 : 1);
          });
        }
        if (side === 'me') {
          const what = data.spin ? `T 스핀${data.n > 1 ? ` ${data.n}줄` : ''}` : ['', '', '두 줄', '세 줄!', '노바!'][data.n];
          if (what) this.say(what, side, data.n === 4 || data.spin ? '#ffd83c' : '#8af0ff', data.n === 4 || data.spin > 0);
          if (data.chain) this.say('연속 강타', side, '#ff9ad8');
          if (data.combo > 1) this.say(`${data.combo}콤보`, side, '#a9ffd9');
          if (data.perfect) this.say('완벽한 하늘!', side, '#ffd83c', true);
          this.shake = Math.max(this.shake, [0, 1, 2, 3, 7][data.n]);
          if (data.n === 4 || data.perfect) this.flash = 0.35;
        }
        if (data.attack > 1) this.feel(side, 'happy');
      } else if (name === 'send') {
        const from = this.who(side),
          to = this.who(other);
        for (let i = 0; i < Math.min(9, data + 1); i++) this.orbs.push({ x: from.x + from.T * (2 + Math.random() * 6), y: from.y + from.T * (12 + Math.random() * 6), tx: to.x + (side === 'me' ? 0 : -4), ty: to.y + to.T * 19, t: -i * 0.05, side });
        this.feel(other, 'hurt', 1.2);
      } else if (name === 'rise') {
        this.bump[side] = -3;
        this.feel(side, 'hurt');
        if (side === 'me') this.shake = Math.max(this.shake, Math.min(6, 1 + data));
      } else if (name === 'dent' || name === 'crack') {
        const x = name === 'dent' ? 5 : data.x,
          y = name === 'dent' ? data : ROWS - 4;
        this.burst(...this.spot(side, x, y), name === 'dent' ? '#e0e8f0' : '#d8f8ff', 16, 100);
        this.shake = Math.max(this.shake, 2);
      } else if (name === 'thaw') this.say('얼음이 깨졌다', side, '#d8f8ff');
      else if (name === 'returned') this.say('되찾았다!', side, '#ffd83c');
      else if (name === 'shower') for (const [x, y] of data) this.rows.push({ kind: 'fall', x: this.spot(side, x, y)[0], y: this.spot(side, x, y)[1], t: 0, T });
      else if (name === 'swept') for (const [y, row] of data) this.rows.push({ kind: 'row', side, y, t: 0 }), row.forEach((k, x) => k && this.burst(...this.spot(side, x, y), art.tones[k], 4, 110, 3));
      else if (name === 'smash') {
        for (const [x] of data.cells) for (let y = HIDE + 4; y < ROWS; y += 2) this.burst(...this.spot(side, x, y), '#b9c4d8', 3, 120, 3);
        this.shake = 9;
        this.say('쾅!', side, '#ffd83c', true);
      } else if (name === 'tell') this.feel('foe', 'angry', TELL);
      else if (name === 'broken') {
        this.feel('foe', 'hurt', 2.5);
        this.say('기술을 끊었다!', 'me', '#ffd83c', true);
        const f = this.at.face;
        this.burst(f.x + 24 * f.k, f.y + 24 * f.k, '#ffd83c', 40, 150, 3);
        this.shake = 5;
      } else if (name === 'trick') {
        this.feel('foe', 'happy', 2);
        this.feel('me', 'hurt', 1.5);
        this.say(names[data] + '!', 'me', '#ff9ad8', true);
        this.shake = 5;
      } else if (name === 'nova') {
        this.flash = 0.6;
        this.feel('me', 'happy', 2);
        this.say(novas[data], 'me', '#8af0ff', true);
        this.shake = 6;
      } else if (name === 'revive') {
        this.flash = 1;
        this.shake = 14;
        this.feel('foe', 'angry', 3);
      } else if (name === 'won' || name === 'lost') {
        this.end = 0.001;
        this.ended = name;
        this.feel('me', name === 'won' ? 'happy' : 'hurt', 99);
        this.feel('foe', name === 'won' ? 'hurt' : 'happy', 99);
        this.shake = 8;
      }
    }

    // ---------- the picture ----------
    text(s, x, y, color = ink, size = 12, align = 'left') {
      const c = this.c;
      c.font = `${size}px ArcadePixel, monospace`;
      c.textAlign = align;
      c.textBaseline = 'alphabetic';
      y += Math.round(size * 0.9);
      c.fillStyle = '#140a34';
      c.fillText(s, Math.round(x) + 1, Math.round(y) + 1);
      c.fillStyle = color;
      c.fillText(s, Math.round(x), Math.round(y));
    }
    box(x, y, w, h, edge = '#61779e', fill = '#0b0628d9') {
      const c = this.c;
      c.fillStyle = edge;
      c.fillRect(x - 2, y - 2, w + 4, h + 4);
      c.clearRect(x, y, w, h);
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    piece(k, x, y, S, w = S * 4) {
      const cells = shapes[k][0],
        xs = cells.map((q) => q[0]),
        ys = cells.map((q) => q[1]);
      const pw = (Math.max(...xs) + 1 - Math.min(...xs)) * S,
        ph = (Math.max(...ys) + 1 - Math.min(...ys)) * S;
      const ox = x + Math.round((w - pw) / 2) - Math.min(...xs) * S,
        oy = y + Math.round((S * 2 - ph) / 2) - Math.min(...ys) * S;
      for (const [cx, cy] of cells) this.c.drawImage(art.block(k, S).canvas, ox + cx * S, oy + cy * S);
    }
    draw(dt) {
      this.fit();
      const { c, W, H, game: g, at } = this;
      this.time += dt;
      const t = this.time;
      if (this.end) this.end += dt;
      this.shake *= Math.exp(-dt * 8);
      this.flash *= Math.exp(-dt * 5);
      for (const s of ['me', 'foe']) {
        this.bump[s] *= Math.exp(-dt * 16);
        if (t > this.until[s]) this.mood[s] = s === 'foe' && g.tell ? 'angry' : 'calm';
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, W, H);
      this.dust(t);
      if (this.bare) return;
      if (this.shake > 0.4 && !this.calm) c.translate(Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake));
      this.well(g.me, at.me, 'me', t);
      this.side(g.me, t);
      if (this.rival) {
        this.well(g.foe, at.foe, 'foe', t);
        this.duellist(t);
      } else this.stats(t);
      this.effects(dt);
      if (this.flash > 0.02) {
        c.fillStyle = `rgba(255,255,255,${(this.flash * (this.calm ? 0.15 : 0.6)).toFixed(3)})`;
        c.fillRect(-20, -20, W + 40, H + 40);
      }
    }
    dust(t) {
      const { c, W, H } = this;
      for (let i = 0; i < 50; i++) {
        c.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(t * (0.5 + hash(i)) + i));
        c.fillStyle = i % 4 ? '#ffffff' : '#ff9ad8';
        c.fillRect(Math.round(hash(i + 60) * W), Math.round((hash(i + 160) * H + t * (3 + hash(i + 9) * 8)) % H), i % 9 ? 1 : 2, i % 9 ? 1 : 2);
      }
      c.globalAlpha = 1;
    }
    well(w, { x, y, T }, side, t) {
      const c = this.c,
        bw = T * COLS,
        bh = T * 20,
        big = T > 8;
      c.save();
      c.translate(0, Math.round(this.bump[side]));
      const lean = w.fx.tilt;
      if (lean) {
        const a = 0.045 * lean.dir * Math.min(1, lean.t * 2);
        c.translate(x + bw / 2, y + bh);
        c.rotate(this.calm ? a * 0.4 : a + Math.sin(t * 3) * 0.008);
        c.translate(-x - bw / 2, -y - bh);
      }
      const top = Math.max(0, ...w.heights());
      const danger = w.alive && top > 15;
      const rim = w.fx.frozen ? '#7ac8ff' : w.fx.twin ? '#ffd83c' : w.fx.mirror ? '#ff7ac0' : danger && Math.floor(t * 5) % 2 ? '#ff4760' : side === 'me' ? '#8fb4e8' : '#61779e';
      c.fillStyle = rim;
      c.fillRect(x - 2, y - 2, bw + 4, bh + 4);
      c.fillStyle = night;
      c.fillRect(x, y, bw, bh);
      if (big) {
        c.fillStyle = '#1a1248';
        for (let i = 1; i < COLS; i++) c.fillRect(x + i * T, y, 1, bh);
        for (let i = 1; i < 20; i++) c.fillRect(x, y + i * T, bw, 1);
      }
      c.beginPath();
      c.rect(x, y, bw, bh);
      c.save();
      c.clip();
      // What is going on, behind the pieces
      if (side === 'me') {
        const note = w.fx.mirror ? ['좌우가 바뀌었다', '#ff9ad8'] : lean ? [lean.dir > 0 ? '← 눌러 버티기' : '→ 눌러 버티기', '#7ff5e0'] : w.hammer ? ['내리꽂아 부수기', '#e0e8f0'] : w.fx.calm ? ['무중력', '#7ff5e0'] : w.fx.twin ? ['공격 두 배', '#ffd83c'] : null;
        if (note) this.text(note[0], x + bw / 2, y + T * 3, note[1], 12, 'center');
      }
      const put = (k, cx, cy, look) => cy >= HIDE && c.drawImage(art.block(k, T, look).canvas, x + cx * T, y + (cy - HIDE) * T);
      const fade = !w.alive ? Math.floor(this.end * 26) : 0; // the pile turns to stone
      for (let cy = HIDE; cy < ROWS; cy++) for (let cx = 0; cx < COLS; cx++) if (w.rows[cy][cx]) put(ROWS - cy <= fade ? 8 : w.rows[cy][cx], cx, cy);
      if (w.alive) {
        const cells = w.cells();
        if (side === 'me') {
          const d = w.ghost();
          if (d) for (const [cx, cy] of cells) put(w.hammer ? 9 : w.cur.k, cx, cy + d, 'ghost');
        }
        for (const [cx, cy] of cells) put(w.hammer ? 9 : w.cur.k, cx, cy);
        if (w.lockT && side === 'me') {
          c.globalAlpha = 0.35 * Math.abs(Math.sin(t * 12));
          c.fillStyle = '#ffffff';
          for (const [cx, cy] of cells) if (cy >= HIDE) c.fillRect(x + cx * T, y + (cy - HIDE) * T, T, T);
          c.globalAlpha = 1;
        }
      }
      const ice = w.fx.ice;
      if (ice) {
        const ix = x + ice.x * T;
        c.globalAlpha = 0.62;
        c.fillStyle = '#8fd4ff';
        c.fillRect(ix, y, T, bh);
        c.globalAlpha = 0.95;
        c.fillStyle = '#e8fbff';
        c.fillRect(ix, y, 2, bh);
        for (let i = 0; i < 20; i += 3) c.fillRect(ix + 4, y + i * T + 3, 1 + (T >> 2), 4);
        // each blow leaves its cracks
        c.fillStyle = '#1b3a78';
        for (let n = 0; n < ice.hits; n++) for (let i = 0; i < bh; i += 2) c.fillRect(Math.round(ix + T * (0.35 + n * 0.3) + Math.sin(i * 0.4 + n * 2) * T * 0.2), y + i, 1, 2);
        c.globalAlpha = 1;
      }
      if (w.fx.fog) {
        const deep = Math.min(1, w.fx.fog * 1.5) * bh * 0.46,
          s = art.cloud,
          k = big ? 2 : 0.8;
        c.globalAlpha = 0.68; // layers add up: only a hint of the pile shows
        for (let row = 0; row < 7; row++)
          for (let i = -1; i < 5; i++) {
            const px = x + i * s.w * k * 0.62 + Math.sin(t * 0.7 + row * 2) * 8 + (row % 2) * 12,
              py = y + bh - deep + row * deep * 0.18 - 8 * k + Math.sin(t * 1.6 + i + row) * 2;
            c.drawImage(s.canvas, Math.round(px), Math.round(py), s.w * k, s.h * k);
          }
      }
      c.globalAlpha = 1;
      if (w.fx.calm) {
        c.fillStyle = '#7ff5e0';
        for (let i = 0; i < 18; i++) c.fillRect(x + Math.round(hash(i) * bw), y + Math.round(bh - ((t * 30 + hash(i + 5) * bh) % bh)), 2, 2);
      }
      if (w.fx.frozen) {
        c.globalAlpha = 0.4;
        c.fillStyle = '#8fd4ff';
        c.fillRect(x, y, bw, bh);
        c.globalAlpha = 1;
      }
      c.restore();
      // rubble on its way
      const n = Math.min(20, w.threat);
      if (n) {
        const now = w.pending.some((p) => p.t <= 0);
        c.fillStyle = now ? (Math.floor(t * 10) % 2 ? '#ff4760' : '#ffd0d0') : '#ffb23c';
        for (let i = 0; i < n; i++) c.fillRect(x - (big ? 7 : 4), y + bh - (i + 1) * T + 1, big ? 5 : 2, T - 2);
      }
      c.restore();
    }
    // Next, hold and the nova gauge
    side(w, t) {
      const { c, at } = this;
      const { x, y, S, n } = at.next;
      this.box(x, y, S * 4 + 6, S * 3 * n + 6);
      for (let i = 0; i < n; i++) this.piece(w.queue[i], x + 3, y + 5 + i * S * 3, S);
      const h = at.hold;
      this.box(h.x, h.y, h.S * 4 + 6, h.S * 2 + 22);
      this.text(w.fx.stolen ? `${w.fx.stolen.lines}줄` : '보관', h.x + h.S * 2 + 3, h.y + 2, w.fx.stolen ? '#ff9ad8' : dim, 12, 'center');
      if (w.hold) {
        c.globalAlpha = w.used ? 0.4 : 1;
        this.piece(w.hold, h.x + 3, h.y + 18, h.S);
        c.globalAlpha = 1;
      } else if (w.fx.stolen) {
        c.globalAlpha = 0.25;
        this.piece(w.fx.stolen.k, h.x + 3, h.y + 18, h.S);
        c.globalAlpha = 1;
      }
      if (!this.rival) return;
      if (at.self) {
        const m = art.portrait('nova', this.mood.me);
        c.drawImage(m.canvas, at.self.x, at.self.y + Math.round(Math.sin(t * 2.2)));
      }
      const o = at.nova,
        full = w.charge >= FULL;
      this.box(o.x, o.y, o.w, 58, full ? (Math.floor(t * 6) % 2 ? '#ffffff' : '#43ddff') : '#61779e');
      const up = Math.round((w.charge / FULL) * 58);
      c.fillStyle = full ? '#1c6aa8' : '#1b3a78';
      c.fillRect(o.x, o.y + 58 - up, o.w, up);
      c.fillStyle = '#43ddff';
      if (up) c.fillRect(o.x, o.y + 58 - up, o.w, 2);
      c.drawImage(art.icon(this.game.skill).canvas, Math.round(o.x + o.w / 2 - 12), o.y + 6, 24, 24);
      this.text(full ? (this.touch ? '노바!' : 'E 키') : '노바', o.x + o.w / 2, o.y + 40, full ? '#ffffff' : dim, 12, 'center');
    }
    duellist(t) {
      const { c, at, game: g, rival: r } = this,
        f = at.face;
      const m = art.portrait(r.id, this.mood.foe),
        bob = this.mood.foe === 'angry' && !this.calm ? Math.round(Math.sin(t * 30)) : Math.round(Math.sin(t * 2) * 1.5);
      if (this.mood.foe === 'angry' && g.tell) {
        c.fillStyle = '#ff5a7a';
        for (let i = 0; i < 16; i++) {
          const a = i * 0.39 + t,
            d = (46 - ((t * 40 + hash(i) * 40) % 40)) * f.k * 0.8 + 6;
          c.fillRect(Math.round(f.x + 24 * f.k + Math.cos(a) * d), Math.round(f.y + 24 * f.k + Math.sin(a) * d), 2, 2);
        }
      }
      c.drawImage(m.canvas, f.x, f.y + bob, 48 * f.k, 48 * f.k);
      const q = at.tell;
      if (at.tall) this.text(r.name, 54, 6, '#ffd83c');
      if (g.lives > 1) for (let i = 0; i < g.lives; i++) c.fillStyle = '#ff4a7a', c.fillRect((at.tall ? 90 : f.x + 98) + i * 9, at.tall ? 9 : f.y + 10, 6, 6);
      if (g.tell) {
        this.box(q.x, q.y, q.w, 30, Math.floor(t * 8) % 2 ? '#ff4760' : '#ffd0d0', '#3a0a2ae6');
        c.drawImage(art.icon(g.tell.trick).canvas, q.x + 2, q.y + 3);
        this.text(names[g.tell.trick], q.x + 21, q.y + 1, '#ffd0d0');
        this.text('2줄로 끊기', q.x + 21, q.y + 13, '#ffd83c');
        c.fillStyle = '#ff4760';
        c.fillRect(q.x, q.y + 28, Math.round((q.w * g.tell.t) / TELL), 2);
      } else if (!at.tall) this.text(r.name, q.x + q.w / 2, q.y + 6, '#ffd83c', 12, 'center');
      else if (g.foe.fx.frozen) this.text('멈칫했다!', q.x, q.y, '#8af0ff');
    }
    stats(t) {
      const { x, y } = this.at.stats,
        g = this.game,
        w = g.me;
      const s = Math.floor(g.t % 60),
        clock = `${Math.floor(g.t / 60)}:${String(s).padStart(2, '0')}`;
      const list = g.mode === 'sprint' ? [['남은 줄', g.left], ['시간', clock], ['최고', this.best || '-']] : [['점수', w.score], ['줄', w.lines], ['단계', w.level], ['최고', this.best || '-']];
      list.forEach(([k, v], i) => {
        this.text(k, x, y + i * (this.at.tall ? 30 : 48), dim);
        this.text(v, x, y + 13 + i * (this.at.tall ? 30 : 48), i ? ink : '#ffd83c', this.at.tall ? 12 : 24);
      });
    }
    effects(dt) {
      const c = this.c;
      for (const r of this.rows) {
        r.t += dt;
        if (r.kind === 'trail') {
          c.globalAlpha = Math.max(0, 0.32 - r.t * 1.7);
          c.fillStyle = '#c8f4ff';
          c.fillRect(Math.round(r.x - r.T / 2), Math.round(r.y - r.h - r.T / 2), r.T, Math.round(r.h));
        } else if (r.kind === 'lock') {
          c.globalAlpha = Math.max(0, 0.6 - r.t * 4);
          c.fillStyle = '#ffffff';
          const { x, y, T } = this.who(r.side);
          for (const [cx, cy] of r.cells) if (cy >= HIDE) c.fillRect(x + cx * T, y + (cy - HIDE) * T, T, T);
        } else if (r.kind === 'row') {
          const { x, y, T } = this.who(r.side),
            k = Math.min(1, r.t * 4);
          c.globalAlpha = 1 - k;
          c.fillStyle = '#ffffff';
          const h = Math.max(1, Math.round(T * (1 - k)));
          c.fillRect(x - Math.round(k * 10), y + (r.y - HIDE) * T + ((T - h) >> 1), T * COLS + Math.round(k * 20), h);
        } else if (r.kind === 'fall') {
          c.globalAlpha = Math.max(0, 1 - r.t * 2.5);
          c.fillStyle = '#fff3b0';
          const len = Math.max(0, 90 * (1 - r.t * 2.5));
          c.fillRect(Math.round(r.x - 2), Math.round(r.y - len), 4, Math.round(len));
        }
      }
      this.rows = this.rows.filter((r) => r.t < 0.5);
      for (const o of this.orbs) {
        if ((o.t += dt * 2.2) < 0) continue;
        const k = Math.min(1, o.t),
          e = k * k * (3 - 2 * k);
        const x = o.x + (o.tx - o.x) * e,
          y = o.y + (o.ty - o.y) * e - Math.sin(k * Math.PI) * 60;
        c.globalAlpha = 1;
        for (const [s, col] of [[8, o.side === 'me' ? '#2a8fd8' : '#c8308a'], [5, o.side === 'me' ? '#8af0ff' : '#ff9ad8'], [2, '#ffffff']]) {
          c.fillStyle = col;
          c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
        }
        if (Math.random() < 0.5) this.bits.push({ x, y, vx: 0, vy: 10, life: 0.3, color: o.side === 'me' ? '#8af0ff' : '#ff9ad8', size: 2 });
        if (k === 1) this.burst(o.tx, o.ty, '#ffffff', 5, 60);
      }
      this.orbs = this.orbs.filter((o) => o.t < 1);
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 180 * dt;
        c.globalAlpha = Math.min(1, Math.max(0, b.life * 3));
        c.fillStyle = b.color;
        c.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0).slice(-320);
      for (const w of this.words) {
        w.t += dt;
        c.globalAlpha = Math.max(0, Math.min(1, (1.25 - w.t) * 3));
        this.text(w.text, w.x, w.y - w.t * 14, w.color, w.big ? 24 : 12, 'center');
      }
      this.words = this.words.filter((w) => w.t < 1.25);
      c.globalAlpha = 1;
    }
  }
  window.NovaView = View;
  window.NovaNames = { tricks: names, novas };
})();
