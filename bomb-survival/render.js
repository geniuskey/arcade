'use strict';
// Draws the brawl on a small canvas over the burning factory.
(() => {
  const art = window.BombArt;
  const { T, COLS, ROWS, kinds, flight, SWEET } = window.Bombs;
  const TAU = Math.PI * 2,
    WIDE = COLS * T,
    TALL = ROWS * T,
    LID = 24; // room above the floor for the readings
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm; // reduced motion
      this.time = 0;
      this.floor = art.paper(WIDE, TALL);
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight;
      // The whole floor if it fits; on a tall phone alone, a closer look that follows the player.
      const all = Math.min(w / WIDE, h / (TALL + LID)),
        close = this.follow ? Math.min(w / 215, h / 330) : 0;
      const near = Math.max(all, close) * dpr;
      const k = Math.max(1, this.follow ? Math.round(near) : Math.floor(near + 0.2)); // a hair of the outer wall may go under the edge
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
    }
    load(game, follow) {
      this.game = game;
      this.follow = follow;
      this.bits = [];
      this.rings = [];
      this.words = [];
      this.ruins = [];
      this.scorch = [];
      this.shake = this.flash = 0;
      this.old = '';
      this.fit();
      this.cam = this.aim();
    }
    aim() {
      const me = this.game.robots[0],
        lid = LID / 2;
      const along = (view, size, at) => (view >= size + 4 ? size / 2 : Math.max(view / 2 - 8, Math.min(size - view / 2 + 8, at)));
      return { x: along(this.W, WIDE, me.x), y: along(this.H, TALL + LID, me.y + lid) - lid - (this.H > this.W ? 14 : 0) };
    }
    sx(x) {
      return Math.round(this.W / 2 + x - this.cam.x);
    }
    sy(y) {
      return Math.round(this.H / 2 + y - this.cam.y);
    }

    // ---------- effects ----------
    burst(x, y, color, n, power = 60, size = 2, z = 0) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7,
          v = power * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, z: z + 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: power * (0.4 + Math.random() * 0.8), life: 0.4 + Math.random() * 0.5, color, size: Math.random() < 0.4 ? 1 : size });
      }
    }
    ring(x, y, color, size = 30) {
      this.rings.push({ x, y, color, size, t: 0 });
    }
    word(o, text, color) {
      this.words.push({ x: o.x, y: o.y - 24, text, color, t: 0 });
    }
    hear(name, o) {
      const tone = o?.i !== undefined ? art.paints[o.i].l : '#ffd86a';
      if (name === 'boom') {
        const big = o.kind === 'big';
        this.shake = Math.max(this.shake, big ? 13 : o.kind === 'mini' ? 3 : 7);
        this.flash = Math.max(this.flash, big ? 0.55 : 0.2);
        this.burst(o.x, o.y, o.kind === 'ice' ? '#c4ecff' : '#ffb03a', big ? 34 : 14, big ? 190 : 130, 3);
        this.ring(o.x, o.y, o.kind === 'ice' ? '#e0fbff' : '#fff0a0', kinds[o.kind].r * 1.25);
        if (o.kind !== 'ice') this.scorch.push({ x: o.x, y: o.y, r: kinds[o.kind].r * 0.55, t: 14 });
        if (this.scorch.length > 24) this.scorch.shift();
      } else if (name === 'thud') this.burst(o.x, o.y, '#c8b0b8', 5, 40, 2);
      else if (name === 'kick') this.ring(o.x, o.y, '#ffffff', 16), this.burst(o.x, o.y, '#ffd86a', 6, 70);
      else if (name === 'grab') this.ring(o.x, o.y - 6, '#ffffff', 14);
      else if (name === 'perfect') {
        this.ring(o.x, o.y - 8, '#fff3a8', 34);
        this.burst(o.x, o.y, '#fff3a8', 16, 90, 2, 14);
        this.word(o, '딱!', '#fff3a8');
      } else if (name === 'throw') this.burst(o.x, o.y, '#ffffff', 4, 40);
      else if (name === 'dash') this.burst(o.x, o.y, tone, 8, 60);
      else if (name === 'bonk') this.burst(o.x, o.y, '#ffffff', 8, 80, 2, 12), this.word(o, '텅', '#ffffff');
      else if (name === 'freeze') this.burst(o.x, o.y, '#c4ecff', 16, 90, 3, 8);
      else if (name === 'hurt') this.burst(o.x, o.y, '#ff4760', 16, 120, 3, 8), (this.shake = Math.max(this.shake, 6));
      else if (name === 'out') this.burst(o.x, o.y, tone, 40, 170, 4, 8), this.ring(o.x, o.y, '#ffffff', 60), this.ruins.push({ x: o.x, y: o.y });
      else if (name === 'crate') this.burst(o.x, o.y, '#d8925a', 14, 110, 4, 6);
      else if (name === 'clang' || name === 'alarm') this.burst(o.x, o.y + 6, '#ffd86a', 10, 110, 2, 12);
      else if (name === 'wreck') {
        this.burst(o.x, o.y, '#8a7a94', 40, 180, 5, 12);
        this.ring(o.x, o.y, '#ffffff', 70);
        this.shake = 12;
        this.ruins.push({ x: o.x, y: o.y + 6 });
      } else if (name === 'squash') this.burst(o.x, o.y, '#d8d0dc', 14, 120, 3, 4), this.ruins.push({ x: o.x, y: o.y, small: true });
      else if (name === 'press' || name === 'slam') this.burst(o.x, o.y + 12, '#c8b0b8', 14, 110, 3), (this.shake = Math.max(this.shake, name === 'slam' ? 10 : 4));
      else if (name === 'crumble') this.burst(o.x, o.y, '#5e4056', 8, 60, 5);
      else if (name === 'bosshit') this.burst(o.x, o.y, '#ffd86a', 24, 170, 4, 14), (this.shake = 10), (this.flash = 0.3);
      else if (name === 'gulp') this.ring(o.x, o.y, '#ff7a24', 60);
      else if (name === 'mend') this.burst(o.x, o.y, '#ff6a80', 14, 80, 2, 12);
      else if (name === 'clear') {
        this.flash = 0.6;
        const b = this.game.boss;
        if (b) for (let i = 0; i < 5; i++) this.burst(b.x + (Math.random() - 0.5) * 40, b.y + (Math.random() - 0.5) * 30, i % 2 ? '#ffd86a' : '#ff7a24', 26, 220, 5, 14);
      } else if (name === 'lost' && this.game.pit(o.x, o.y)) this.burst(o.x, o.y, '#ff9a3a', 8, 60);
    }

    // ---------- the picture ----------
    put(s, x, y) {
      this.c.drawImage(s.canvas, Math.round(x), Math.round(y));
    }
    draw(dt) {
      this.fit();
      const { c, W, H, game: g } = this;
      this.time += dt;
      const t = this.time,
        at = this.aim(),
        k = 1 - Math.exp(-dt * 6);
      this.cam.x += (at.x - this.cam.x) * k;
      this.cam.y += (at.y - this.cam.y) * k;
      this.shake *= Math.exp(-dt * 8);
      this.flash *= Math.exp(-dt * 7);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, W, H);
      if (this.shake > 0.3 && !this.calm) c.translate(Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake));
      this.ground(t);
      this.marks(t);
      this.standing(t);
      for (const b of g.blasts) {
        const r = kinds[b.kind].r,
          s = art.burst(r, Math.min(7, Math.floor(b.t * 16)), b.kind);
        this.put(s, this.sx(b.x) - s.w / 2, this.sy(b.y) - s.h / 2 - 4);
      }
      if (g.boss?.kind === 'crane') this.crane(g.boss, t);
      this.effects(dt);
      if (this.follow) this.pointers(t);
      if (this.flash > 0.02) {
        c.fillStyle = `rgba(255,244,220,${(this.flash * (this.calm ? 0.15 : 0.6)).toFixed(3)})`;
        c.fillRect(-20, -20, W + 40, H + 40);
      }
    }
    // The plates only change when something breaks, so they are kept on their own sheet.
    lay() {
      const g = this.game,
        f = this.floor;
      f.c.clearRect(0, 0, WIDE, TALL);
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const ch = g.grid[y][x];
          if (ch === ' ') continue;
          const s = ch === '*' ? art.ices[(x + y) % 2] : art.floors[Math.floor(hash(x * 7 + y * 31) * 4)];
          f.c.drawImage(s.canvas, x * T, y * T);
          // soft shade under walls
          if ('#x@'.includes(g.grid[y - 1]?.[x])) f.dot(x * T, y * T, '#0c061866', T, 4);
        }
      for (const p of g.presses) {
        f.c.strokeStyle = '#e89a2c';
        f.c.setLineDash([4, 3]);
        f.c.strokeRect(p.x - 15.5, p.y - 15.5, 31, 31);
      }
    }
    ground(t) {
      const { c, game: g } = this;
      const now = g.grid.map((r) => r.join('')).join('');
      if (now !== this.old) (this.old = now), this.lay();
      const x0 = this.sx(0),
        y0 = this.sy(0),
        f = Math.floor(t * 4) % 4;
      const lava = now.includes(' ');
      if (lava) {
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            if (g.grid[y][x] !== ' ') continue;
            c.drawImage(art.lavas[f].canvas, x0 + x * T, y0 + y * T);
            const up = g.grid[y - 1]?.[x];
            if (up && up !== ' ') {
              // the cut edge of the floor above
              c.fillStyle = '#2a1826';
              c.fillRect(x0 + x * T, y0 + y * T, T, 6);
              c.fillStyle = '#0c0614';
              c.fillRect(x0 + x * T, y0 + y * T + 6, T, 2);
            }
          }
      }
      c.drawImage(this.floor.canvas, x0, y0);
      if (!lava || g.grid[ROWS - 1][5] !== ' ') {
        c.fillStyle = '#1c1226';
        c.fillRect(x0, y0 + TALL, WIDE, 7);
        c.fillStyle = '#e89a2c';
        for (let x = 0; x < WIDE; x += 16) c.fillRect(x0 + x, y0 + TALL + 2, 8, 2);
      }
      const b = Math.floor(t * 20) % 4;
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const ch = g.grid[y][x],
            q = '>v<^'.indexOf(ch);
          if (q >= 0) {
            c.save();
            c.translate(x0 + x * T + 8, y0 + y * T + 8);
            c.rotate((q * Math.PI) / 2);
            c.drawImage(art.belts[b].canvas, -8, -8);
            c.restore();
          }
        }
      for (const s of this.scorch) {
        s.t -= 0.016;
        c.globalAlpha = Math.max(0, Math.min(0.4, s.t * 0.08));
        c.fillStyle = '#0c0614';
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4,
            d = Math.sqrt(i / 26) * s.r,
            x = s.x + Math.cos(a) * d,
            y = s.y + Math.sin(a) * d * 0.8;
          if (!g.pit(x, y)) c.fillRect(this.sx(x) - 2, this.sy(y) - 2, 5, 4);
        }
      }
      for (const [key, left] of g.slick) {
        c.globalAlpha = Math.min(0.7, left);
        c.drawImage(art.ices[key % 2].canvas, x0 + (key % COLS) * T, y0 + Math.floor(key / COLS) * T);
      }
      for (const [key, left] of g.warned) {
        c.globalAlpha = left < 0.8 && Math.floor(t * 12) % 2 ? 1 : 0.65;
        c.drawImage(art.cracked.canvas, x0 + (key % COLS) * T, y0 + Math.floor(key / COLS) * T);
      }
      c.globalAlpha = 1;
      for (const r of this.ruins) {
        c.globalAlpha = r.small ? 0.6 : 1;
        if (!g.pit(r.x, r.y)) this.put(art.rubble, this.sx(r.x) - 8, this.sy(r.y) - 3);
      }
      c.globalAlpha = 1;
    }
    circle(x, y, r, color, dots, turn = 0) {
      const c = this.c;
      c.fillStyle = color;
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * TAU + turn;
        c.fillRect(this.sx(x + Math.cos(a) * r), this.sy(y + Math.sin(a) * r), 2, 2);
      }
    }
    shadow(x, y, w, alpha = 0.4) {
      const c = this.c;
      c.globalAlpha = alpha;
      c.fillStyle = '#0c0614';
      c.beginPath();
      c.ellipse(this.sx(x), this.sy(y), w, w * 0.5, 0, 0, 7);
      c.fill();
      c.globalAlpha = 1;
    }
    // Everything painted on the floor to warn or to help
    marks(t) {
      const { c, game: g } = this;
      for (const b of g.bombs) {
        if (b.state === 'fall') {
          const k = 1 - b.z / 150;
          this.shadow(b.x, b.y, 3 + k * 7, 0.25 + k * 0.3);
          this.circle(b.x, b.y, 16 - k * 6, b.z <= SWEET + 6 ? '#fff3a8' : '#ffffff', 10, t);
          continue;
        }
        if (b.state !== 'held') this.shadow(b.x, b.y + 3, art.bombs[b.kind].r);
        if (b.fuse < 1.15 || b.on) {
          c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 26);
          this.circle(b.x, b.y, kinds[b.kind].r, b.kind === 'ice' ? '#a4e8ff' : '#ff5a4a', 26, t * 0.6);
          c.globalAlpha = 1;
        }
        if (b.kind === 'magnet' && b.fuse < 1.3) this.circle(b.x, b.y, 80 * ((b.fuse * 2) % 1), '#ff96ec', 30, -t * 3);
      }
      for (const r of g.robots) {
        if (!r.human || !r.carry || r.aim < 0) continue;
        const to = g.target(r, r.aim),
          time = flight(r.aim).time,
          color = art.paints[r.i].l;
        const vz = (210 * time * time - 19) / time;
        for (let i = 1; i < 9; i++) {
          const s = (i / 9) * time,
            z = 19 + vz * s - 210 * s * s;
          c.fillStyle = '#170e24';
          c.fillRect(this.sx(r.x + ((to.x - r.x) * i) / 9) - 1, this.sy(r.y + ((to.y - r.y) * i) / 9 - z) - 1, 4, 4);
          c.fillStyle = color;
          c.fillRect(this.sx(r.x + ((to.x - r.x) * i) / 9), this.sy(r.y + ((to.y - r.y) * i) / 9 - z), 2, 2);
        }
        this.circle(to.x, to.y, 7, color, 10, t * 3);
        this.circle(to.x, to.y, kinds[r.carry.kind].r, '#ffffff', 18, -t * 0.5);
      }
      for (const f of g.fires) {
        const x = this.sx(f.x),
          y = this.sy(32);
        if (f.t < 1) {
          c.globalAlpha = 0.25 + 0.2 * Math.sin(t * 24);
          c.fillStyle = '#ff5a3a';
          c.fillRect(x - 13, y, 26, TALL - 48);
          c.globalAlpha = 1;
        }
      }
      for (const w of g.waves) {
        if (w.r < 0) continue;
        const n = Math.max(12, Math.round(w.r * 0.9));
        for (const [d, color] of [[0, '#ffffff'], [-3, '#ffc23c'], [-6, '#ff7a24']]) this.circle(w.x, w.y, w.r + d, color, n);
      }
    }
    // Everything with a height, from the back to the front
    standing(t) {
      const { game: g, c } = this,
        list = [];
      const add = (y, draw) => list.push([y, draw]);
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const ch = g.grid[y][x];
          if (ch === '#') add(y * T + T - 1, () => this.put(art.wall[hash(x * 3 + y * 17) < 0.3 ? 1 : 0], this.sx(x * T), this.sy(y * T - 12)));
          else if (ch === 'x') add(y * T + T - 1, () => this.put(art.crate, this.sx(x * T), this.sy(y * T - 10)));
        }
      for (const m of g.machines) if (m.hp > 0) add(m.y + 15, () => this.machine(m, t));
      for (const r of g.robots) if (!r.out) add(r.y + 6, () => this.robot(r, t));
      for (const f of g.foes)
        add(f.y + 5, () => {
          this.shadow(f.x, f.y + 4, 8);
          if (f.ice > 0) c.globalAlpha = 0.75;
          this.put(art.crab[f.ice > 0 ? 0 : Math.floor(t * 8 + f.x * 0.1) % 2], this.sx(f.x) - 8, this.sy(f.y) - 6);
          c.globalAlpha = 1;
          if (f.ice > 0) this.frost(f, 7);
        });
      for (const b of g.bombs) add(b.state === 'held' ? b.by.y + 7 : b.y + 4 + (b.on ? 20 : 0), () => this.bomb(b, t));
      for (const i of g.items) add(i.y, () => this.put(art.heart, this.sx(i.x) - 4, this.sy(i.y) - 6 + Math.round(Math.sin(t * 4) * 2)));
      for (const p of g.presses) add(p.y + 16, () => this.press(p, t));
      const o = g.boss;
      if (o?.kind === 'furnace') add(33, () => this.furnace(o, t));
      if (o?.kind === 'chief' && o.hp > 0) add(o.y + 10, () => this.chief(o, t));
      for (const f of g.fires) if (f.t >= 1) add(400, () => this.flame(f, t));
      list.sort((a, b) => a[0] - b[0]);
      for (const [, draw] of list) draw();
    }
    frost(o, r) {
      const c = this.c;
      c.globalAlpha = 0.55;
      c.fillStyle = '#a4e8ff';
      c.fillRect(this.sx(o.x) - r - 2, this.sy(o.y) - r - 6, r * 2 + 4, r * 2 + 10);
      c.globalAlpha = 1;
      c.fillStyle = '#ffffff';
      c.fillRect(this.sx(o.x) - r, this.sy(o.y) - r - 4, 2, r + 4);
      c.fillRect(this.sx(o.x) + r - 3, this.sy(o.y) + 2, 2, 5);
    }
    machine(m, t) {
      const x = this.sx(m.x) - 16 + (m.hit > 0 && !this.calm ? Math.round(Math.sin(t * 70) * 2) : 0),
        y = this.sy(m.y) - 28;
      this.put(art.machines[m.kind], x, y + (m.kind === 'T' && m.load < 0.5 ? 1 : 0));
      const c = this.c;
      if (m.hit > 0) {
        c.globalAlpha = m.hit * 2;
        c.fillStyle = '#ffffff';
        c.fillRect(x + 1, y + 7, 30, 36);
        c.globalAlpha = 1;
      }
      // how much it still takes
      const n = m.full,
        w = 30;
      c.fillStyle = '#170e24';
      c.fillRect(x + 1, y - 6, w, 5);
      c.fillStyle = m.kind === 'G' ? '#3cc8f0' : '#ff7a4a';
      if (n > 6) c.fillRect(x + 2, y - 5, Math.round(((w - 2) * m.hp) / n), 3);
      else for (let i = 0; i < m.hp; i++) c.fillRect(x + 2 + i * Math.floor((w - 2) / n), y - 5, Math.floor((w - 2) / n) - 1, 3);
      if (m.hp < m.full * 0.6 && Math.random() < 0.14) this.bits.push({ x: m.x + (Math.random() - 0.5) * 20, y: m.y, z: 28, vx: 0, vy: 0, vz: 50, life: 0.7, color: '#5a4a5c', size: 4 });
    }
    robot(r, t) {
      const c = this.c,
        set = art.robots[r.i];
      let y = this.sy(r.y) - 12,
        x = this.sx(r.x) - 8;
      const side = Math.abs(r.dx) >= Math.abs(r.dy) * 0.9;
      const way = side ? 'side' : r.dy < 0 ? 'up' : 'down';
      const f = r.walk > 0 && r.ice <= 0 ? (Math.floor(t * 9) % 2) + 1 : 0;
      if (r.fall > 0) {
        const k = r.fall / 0.7;
        c.save();
        c.translate(this.sx(r.x), this.sy(r.y) + (1 - k) * 8);
        c.rotate((1 - k) * 5);
        c.scale(k, k);
        c.drawImage(set.down0.canvas, -8, -10);
        c.restore();
        return;
      }
      this.shadow(r.x, r.y + 5, 7);
      // a coloured ring tells the players apart
      if (r.human) this.circle(r.x, r.y + 4, 11, art.paints[r.i].l, 12, t);
      if (r.dash > 0) {
        c.globalAlpha = 0.35;
        for (const k of [1, 2]) this.sprite(set.white[way + f], x - (r.vx * k) / 28, y - (r.vy * k) / 28, side && r.dx < 0);
        c.globalAlpha = 1;
      }
      if (r.stun > 0 && !this.calm) x += Math.round(Math.sin(t * 60));
      if (r.safe > 0 && Math.floor(t * 16) % 2) c.globalAlpha = 0.4;
      const key = way + f + (r.carry ? 'h' : '');
      this.sprite(r.hit > 0 ? set.white[key] : set[key], x, y - (f === 1 ? 1 : 0), side && r.dx < 0);
      c.globalAlpha = 1;
      if (r.ice > 0) this.frost(r, 6);
      if (r.stun > 0.05 && r.ice <= 0)
        for (let i = 0; i < 3; i++) {
          c.fillStyle = '#ffe27a';
          c.fillRect(x + 7 + Math.round(Math.cos(t * 7 + i * 2.1) * 8), y - 3 + Math.round(Math.sin(t * 7 + i * 2.1) * 2), 2, 2);
        }
      if (r.cool > 0 && r.human) {
        c.fillStyle = '#170e24';
        c.fillRect(x, y + 20, 16, 3);
        c.fillStyle = art.paints[r.i].l;
        c.fillRect(x + 1, y + 21, Math.round(14 * (1 - r.cool / 0.85)), 1);
      }
    }
    sprite(s, x, y, flip) {
      const c = this.c;
      if (!flip) return this.put(s, x, y);
      c.save();
      c.translate(Math.round(x) + s.w, Math.round(y));
      c.scale(-1, 1);
      c.drawImage(s.canvas, 0, 0);
      c.restore();
    }
    bomb(b, t) {
      const c = this.c,
        s = art.bombs[b.kind],
        p = b.hot ? s.hot : s.plain;
      const soon = b.state !== 'fall' && b.fuse < 1.15;
      const x = this.sx(b.x),
        y = this.sy(b.y - b.z) - (b.state === 'held' ? s.r - 3 : s.r - 2);
      const swell = soon && Math.floor(t * (b.fuse < 0.5 ? 24 : 14)) % 2;
      this.put(p, x - s.r - 4, y - s.r - 4);
      if (swell) {
        c.globalAlpha = 0.6;
        c.fillStyle = b.kind === 'ice' ? '#ffffff' : '#ff4a3a';
        c.beginPath();
        c.arc(x + 0.5, y + 0.5, s.r, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      }
      // the burning end
      if (b.state !== 'fall') {
        const n = 2 + Math.floor(Math.random() * 3);
        c.fillStyle = '#ffd86a';
        c.fillRect(x - 1, y - s.r - 6, 3, 3);
        c.fillStyle = '#ffffff';
        c.fillRect(x, y - s.r - 5, 1, 1);
        c.fillStyle = '#ff9a3a';
        for (let i = 0; i < n; i++) c.fillRect(x + Math.round((Math.random() - 0.5) * 8), y - s.r - 6 + Math.round((Math.random() - 0.5) * 8), 1, 1);
        // time left, as a small bar over a held bomb
        if (b.state === 'held' && b.by.human) {
          c.fillStyle = '#170e24';
          c.fillRect(x - 9, y - s.r - 13, 19, 4);
          c.fillStyle = b.fuse < 1.2 ? '#ff4a3a' : '#ffd86a';
          c.fillRect(x - 8, y - s.r - 12, Math.round(17 * Math.min(1, b.fuse / kinds[b.kind].fuse)), 2);
        }
      }
    }
    press(p, t) {
      const c = this.c;
      // up, a tremble, down with a bang, slowly up again
      const h = p.t < 0.5 ? 54 : p.t < 2.35 ? 54 : p.t < 2.9 ? 46 + (this.calm ? 0 : Math.sin(t * 60)) : p.t < 3.15 ? 0 : ((p.t - 3.15) / 0.25) * 54;
      const x = this.sx(p.x) - 17,
        y = this.sy(p.y) - 28 - h;
      this.shadow(p.x, p.y + 4, 18 - h * 0.12, p.t > 2.3 ? 0.55 : 0.28);
      if (p.t > 2.2 && p.t < 2.9) {
        c.strokeStyle = Math.floor(t * 12) % 2 ? '#ff4a3a' : '#ffc23c';
        c.lineWidth = 2;
        c.strokeRect(x + 1, this.sy(p.y) - 16, 32, 32);
      }
      c.globalAlpha = h > 30 ? 0.42 : 1;
      this.put(art.press, x, y);
      c.globalAlpha = 1;
    }
    crane(o, t) {
      const c = this.c,
        x = this.sx(o.x),
        y = this.sy(o.y) - 30 - o.z;
      this.shadow(o.x, o.y + 6, 24 - o.z * 0.1, 0.5);
      if (o.state === 'aim') {
        c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 30);
        this.circle(o.x, o.y, 23, '#ff4a3a', 26, t * 2);
        c.globalAlpha = 1;
      }
      c.fillStyle = '#170e24';
      c.fillRect(x - 3, -10, 7, y + 10);
      c.fillStyle = '#8a7a94';
      for (let k = y - 6; k > -10; k -= 8) c.fillRect(x - 1, k, 3, 5);
      const jolt = o.hit > 0 && !this.calm ? Math.round(Math.sin(t * 70) * 3) : 0;
      if (o.hp > 0 || Math.floor(t * 16) % 2) this.put(art.claw[o.state === 'down' ? 1 : 0], x - 23 + jolt, y);
      if (o.state === 'down') this.arrow(x, y - 8, t);
    }
    // Close up, what to hit may be out of sight: point at it from the edge.
    pointers(t) {
      const { c, W, H, game: g } = this;
      const aims = [...g.machines.filter((m) => m.hp > 0), ...g.foes, ...g.robots.filter((r) => r.team && !r.out), ...(g.boss?.hp > 0 ? [g.boss] : [])];
      for (const o of aims) {
        const x = this.sx(o.x),
          y = this.sy(o.y);
        if (x > -4 && x < W + 4) continue;
        const s = x < 0 ? 1 : -1,
          at = (x < 0 ? 4 : W - 4) + s * Math.round(Math.sin(t * 6)),
          yy = Math.max(40, Math.min(H - 60, y));
        for (const [g, color] of [[1, '#170e24'], [0, o.kind === 'G' ? '#3cc8f0' : '#ff7a4a']]) {
          c.fillStyle = color;
          for (let k = 0; k < 7; k++) c.fillRect(at + s * k - g, yy - k - g, 1 + g * 2, k * 2 + 1 + g * 2);
        }
      }
    }
    // Hit here.
    arrow(x, y, t) {
      const c = this.c;
      y += Math.round(Math.sin(t * 8) * 2);
      for (const [g, color] of [[1, '#170e24'], [0, '#fff3a8']]) {
        c.fillStyle = color;
        for (let k = 0; k < 6; k++) c.fillRect(x - 5 + k - g, y - 6 + k - g, 11 - k * 2 + g * 2, 1 + g * 2);
      }
    }
    furnace(o, t) {
      const x = this.sx(o.x) - 42 + (o.hit > 0 && !this.calm ? Math.round(Math.sin(t * 70) * 2) : 0),
        y = this.sy(-14);
      this.put(art.mouths[o.hit > 0 ? 'hurt' : o.state === 'open' ? 'open' : 'shut'], x, y);
      if (o.state !== 'open') return;
      const c = this.c;
      c.globalAlpha = 0.16 + Math.sin(t * 9) * 0.04;
      c.fillStyle = '#ff7a24';
      c.beginPath();
      c.moveTo(x + 20, y + 47);
      c.lineTo(x + 64, y + 47);
      c.lineTo(x + 100, y + 110);
      c.lineTo(x - 16, y + 110);
      c.fill();
      c.globalAlpha = 0.8;
      c.fillStyle = '#ffd86a';
      for (let i = 0; i < 16; i++) {
        // sparks drawn in
        const u = (hash(i) + t * 0.9) % 1,
          a = 0.5 + hash(i + 40) * 2.1,
          d = 110 * (1 - u);
        c.fillRect(this.sx(o.x + Math.cos(a) * d), this.sy(o.y + Math.sin(a) * d), 2, 2);
      }
      c.globalAlpha = 1;
      this.arrow(x + 42, y + 72, t);
    }
    chief(o, t) {
      const c = this.c,
        s = art.chief[o.ice > 0 || o.state === 'daze' || o.state === 'throw' ? 0 : (Math.floor(t * 6) % 2) + 1];
      const x = this.sx(o.x) - 13 + (o.hit > 0 && !this.calm ? Math.round(Math.sin(t * 70) * 2) : 0),
        lift = o.state === 'lift' ? 6 + Math.round((0.6 - o.clock) * 20) : 0,
        y = this.sy(o.y) - 18 - lift;
      this.shadow(o.x, o.y + 8, 14, 0.5);
      if (o.state === 'aim' || o.state === 'lift') {
        c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 26);
        this.circle(o.x, o.y + 4, 22, '#ff4a3a', 24, t * 3);
        c.globalAlpha = 1;
      }
      this.put(s, x, y);
      if (o.hit > 0 && Math.floor(t * 24) % 2) {
        c.globalAlpha = 0.6;
        c.fillStyle = '#ffffff';
        c.fillRect(x + 4, y + 2, 18, 22);
        c.globalAlpha = 1;
      }
      if (o.ice > 0) this.frost({ x: o.x, y: o.y }, 13);
      if (o.state === 'daze') {
        for (let i = 0; i < 4; i++) {
          c.fillStyle = '#ffe27a';
          c.fillRect(x + 12 + Math.round(Math.cos(t * 6 + i * 1.57) * 14), y - 4 + Math.round(Math.sin(t * 6 + i * 1.57) * 4), 3, 3);
        }
        this.arrow(x + 13, y - 12, t);
      }
    }
    flame(f, t) {
      const c = this.c,
        x = this.sx(f.x),
        fade = Math.min(1, (1.7 - f.t) * 6);
      for (let y = 32; y < TALL - 14; y += 4) {
        const w = (11 + Math.sin(y * 0.2 - t * 22) * 4) * fade;
        for (const [k, color] of [[1, '#c8341e'], [0.72, '#ff7a24'], [0.42, '#ffd86a']]) {
          c.fillStyle = color;
          c.fillRect(Math.round(x - w * k), this.sy(y), Math.round(w * k * 2), 4);
        }
      }
    }
    effects(dt) {
      const c = this.c;
      for (const r of this.rings) {
        r.t += dt * 2.8;
        const k = 1 - (1 - Math.min(1, r.t)) ** 3;
        c.globalAlpha = Math.max(0, 1 - r.t);
        c.strokeStyle = r.color;
        c.lineWidth = r.t < 0.35 ? 3 : 1;
        c.beginPath();
        c.arc(this.sx(r.x), this.sy(r.y), r.size * k, 0, 7);
        c.stroke();
      }
      this.rings = this.rings.filter((r) => r.t < 1);
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vz -= 330 * dt;
        b.z += b.vz * dt;
        if (b.z < 0) (b.z = 0), (b.vz *= -0.4), (b.vx *= 0.6), (b.vy *= 0.6);
        c.globalAlpha = Math.min(1, Math.max(0, b.life * 4));
        c.fillStyle = b.color;
        c.fillRect(this.sx(b.x), this.sy(b.y - b.z), b.size, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0).slice(-320);
      c.textAlign = 'center';
      c.font = '11px ArcadePixel, monospace';
      for (const w of this.words) {
        w.t += dt;
        c.globalAlpha = Math.max(0, 1 - w.t * 1.6);
        const x = this.sx(w.x),
          y = this.sy(w.y - w.t * 22);
        c.fillStyle = '#170e24';
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillText(w.text, x + a, y + b);
        c.fillStyle = w.color;
        c.fillText(w.text, x, y);
      }
      this.words = this.words.filter((w) => w.t < 0.7);
      c.globalAlpha = 1;
    }
  }
  window.BombView = View;
})();
