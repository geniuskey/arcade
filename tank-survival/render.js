'use strict';
// Draws a battle on a small canvas: ground, vehicles, walls that hide what is behind them, fliers and fire.
(() => {
  const art = window.TankArt;
  const { TILE, FLOOR, RUBBLE, STEEL, SPAWN, bosses } = window.Tank;
  const TAU = Math.PI * 2;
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
      this.pointer = null;
      this.dome = this.honeycomb(23);
      this.bigDome = this.honeycomb(38, '#ff8ab0', '#ff3a5a');
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight;
      // Whole device pixels to one drawn pixel, so nothing shimmers.
      const k = Math.max(1, Math.round(Math.min(h / 240, w / 290) * dpr));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
      }
      this.zoom = k / dpr;
      this.canvas.style.width = W * this.zoom + 'px';
      this.canvas.style.height = H * this.zoom + 'px';
    }
    honeycomb(r, tone = '#8dffa0', fill = '#3fe07a') {
      const p = art.paper(r * 2 + 1, r * 2 + 1),
        s = 5;
      for (let y = 0; y <= r * 2; y++)
        for (let x = 0; x <= r * 2; x++) {
          const dx = x - r,
            dy = y - r,
            d = Math.hypot(dx, dy);
          if (d > r) continue;
          // the two nearest cell centres are equally far on an edge
          let a = 99,
            b = 99;
          for (let j = -7; j <= 7; j++)
            for (let i = -7; i <= 7; i++) {
              const q = Math.hypot(dx - (i + (j & 1) / 2) * s * 1.9, dy - j * s * 1.62);
              if (q < a) (b = a), (a = q);
              else if (q < b) b = q;
            }
          const line = d > r - 1.5 || (b - a < 1.3 && d > r * 0.3);
          p.dot(x, y, line ? tone : fill + (d > r * 0.7 ? '55' : '22'));
        }
      return p;
    }
    load(game, rig) {
      this.game = game;
      this.rig = rig;
      this.act = Math.min(2, game.act);
      Object.assign(this, { bits: [], rings: [], smoke: [], arcs: [], words: [], shake: 0, flash: 0, end: null });
      this.floor = art.ground(this.act, game.W, game.H, TILE, (i, j) => game.tiles[j * game.W + i]);
      game.tiles.forEach((k, n) => k === RUBBLE && art.rubble(this.floor.c, this.act, (n % game.W) * TILE, Math.floor(n / game.W) * TILE, 3));
      this.walls = art.paper(game.W * TILE, game.H * TILE + art.LIFT);
      this.shade = art.paper(this.walls.w, this.walls.h);
      this.raise();
      this.fit();
      this.cam = { x: game.me.x + 40, y: game.me.y };
      this.look(1);
    }
    // Walls stand a little above the ground; row by row, so lower ones cover upper ones.
    raise() {
      const { game: g, walls } = this;
      walls.c.clearRect(0, 0, walls.w, walls.h);
      const same = (i, j, k) => i < 0 || j < 0 || i >= g.W || j >= g.H || g.tiles[j * g.W + i] === k;
      for (let j = 0; j < g.H; j++)
        for (let i = 0; i < g.W; i++) {
          const k = g.tiles[j * g.W + i];
          if (k === FLOOR || k === RUBBLE) continue;
          const mask = (same(i, j - 1, k) ? 1 : 0) | (same(i + 1, j, k) ? 2 : 0) | (same(i, j + 1, k) ? 4 : 0) | (same(i - 1, j, k) ? 8 : 0);
          walls.c.drawImage(art.tile(this.act, k, k === 5 ? 0 : mask, Math.floor(hash(i * 3 + j * 71) * 4)).canvas, i * TILE, j * TILE - art.LIFT);
        }
      const s = this.shade;
      s.c.globalCompositeOperation = 'copy';
      s.c.drawImage(walls.canvas, 0, 0);
      s.c.globalCompositeOperation = 'source-in';
      s.dot(0, 0, '#10081a', s.w, s.h);
      this.stale = false;
    }
    look(follow) {
      const { game: g, W, H } = this,
        p = g.me;
      const reach = Math.min(44, W * 0.12);
      let x = p.x + Math.cos(p.gun) * reach,
        y = p.y + Math.sin(p.gun) * reach;
      const b = g.boss;
      if (b && b.hp > 0) (x += Math.max(-60, Math.min(60, (b.x - p.x) * 0.25))), (y += Math.max(-40, Math.min(40, (b.y - p.y) * 0.25)));
      const m = this.margin || 0;
      const lock = (v, view, world) => (world + m * 2 < view ? world / 2 : Math.max(view / 2 - m, Math.min(world + m - view / 2, v)));
      this.cam.x += (x - this.cam.x) * follow;
      this.cam.y += (y - this.cam.y) * follow;
      this.ox = Math.round(W / 2 - lock(this.cam.x, W, g.W * TILE));
      this.oy = Math.round(H / 2 - lock(this.cam.y, H, g.H * TILE));
    }
    // Where on the ground a place on the screen is.
    world(px, py) {
      return [px / this.zoom - this.ox, py / this.zoom - this.oy];
    }
    seen(x, y, r) {
      return x + this.ox > -r && y + this.oy > -r && x + this.ox < this.W + r && y + this.oy < this.H + r;
    }

    // ---------- effects ----------
    burst(x, y, color, n, power = 60, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7,
          v = power * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.45, color, size: Math.random() < 0.4 ? 1 : size });
      }
    }
    ring(x, y, color, size = 30) {
      this.rings.push({ x, y, color, size, t: 0 });
    }
    puff(x, y, size, color = 0) {
      this.smoke.push({ x, y, size, t: 0, color, vx: (Math.random() - 0.5) * 16, vy: -8 - Math.random() * 12 });
    }
    word(x, y, text, color) {
      this.words.push({ x, y, text, color, t: 0 });
    }
    scorch(x, y, r) {
      const c = this.floor.c;
      for (let i = 0; i < r * 5; i++) {
        const a = Math.random() * 7,
          d = Math.random() ** 0.7 * r;
        c.fillStyle = i % 3 ? '#1a0f1c55' : '#0c061066';
        c.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 3, 2);
      }
    }
    hear(name, d) {
      const g = this.game;
      if (name === 'fire' || name === 'foefire') {
        const a = d.gun ?? 0,
          far = (d.r || 11) + 8,
          x = d.x + Math.cos(a) * far,
          y = d.y + Math.sin(a) * far;
        this.burst(x, y, '#ffd86a', name === 'fire' ? 6 : 3, 90);
        if (name === 'fire') this.puff(x, y, 3), (this.shake = Math.max(this.shake, 1.2)), (d.kick = this.time);
      } else if (name === 'bounce') this.burst(d.x, d.y, '#c8fbff', 5, 90, 1), this.ring(d.x, d.y, '#9df0ff', 8);
      else if (name === 'chip') this.burst(d.x, d.y, '#ffce8a', 5, 70);
      else if (name === 'break') {
        const kind = d.kind,
          land = art.lands[this.act];
        for (let i = 0; i < 12; i++) this.burst(d.x + (Math.random() - 0.5) * 14, d.y + (Math.random() - 0.5) * 14, (kind === 2 ? land.brick : land.roof)[i % 3], 1, 80, 4);
        this.puff(d.x, d.y, 6, 1);
        if (kind !== 5) art.rubble(this.floor.c, this.act, Math.floor(d.x / TILE) * TILE, Math.floor(d.y / TILE) * TILE, kind);
        this.stale = true;
      } else if (name === 'boom') {
        const n = Math.round(d.r / 2);
        this.burst(d.x, d.y, '#ff9a3c', n, d.r * 4, 3);
        this.burst(d.x, d.y, '#ffe9a0', n >> 1, d.r * 3, 3);
        this.ring(d.x, d.y, '#fff3c0', d.r);
        for (let i = 0; i < n / 3; i++) this.puff(d.x + (Math.random() - 0.5) * d.r, d.y + (Math.random() - 0.5) * d.r, 4 + d.r / 9);
        this.scorch(d.x, d.y, d.r * 0.6);
        this.shake = Math.max(this.shake, Math.min(9, d.r / 7));
      } else if (name === 'hit') {
        this.burst(d.x, d.y, d.spot === 'front' ? '#e8f0ff' : '#ffb04a', d.spot === 'rear' ? 12 : 5, 110);
        d.t.flash = this.time;
        if (!d.t.team || d.t.type === 'core') return;
        if (d.spot === 'rear') this.word(d.x, d.y - 8, '약점!', '#ffd84f');
        else if (d.spot === 'front' && d.t.front < 0.3) this.word(d.x, d.y - 8, '막힘', '#b8c4e0');
      } else if (name === 'die') {
        const big = d.boss ? 4 : 1;
        for (let k = 0; k < big; k++) this.hear('boom', { x: d.x + (k ? (Math.random() - 0.5) * 50 : 0), y: d.y + (k ? (Math.random() - 0.5) * 40 : 0), r: d.r * 2 });
        this.burst(d.x, d.y, '#5c4c5e', 12, 130, 4);
        if (d.boss) (this.flash = 0.8), (this.shake = 16);
      } else if (name === 'reflect') {
        this.ring(g.me.x, g.me.y, '#ffffff', 34);
        this.burst(d.x, d.y, '#8dffa0', 14, 160);
        this.word(g.me.x, g.me.y - 24, '되받기!', '#8dffa0');
        this.shake = Math.max(this.shake, 3);
      } else if (name === 'block') this.burst(d.x, d.y, '#8dffa0', 6, 90), (this.blocked = this.time);
      else if (name === 'plate') this.ring(d.x, d.y, '#ff8ab0', d.r + 12);
      else if (name === 'crack') {
        this.ring(g.me.x, g.me.y, '#8dffa0', 40);
        for (let i = 0; i < 22; i++) this.burst(g.me.x, g.me.y, '#8dffa0', 1, 150, 3);
        this.word(g.me.x, g.me.y - 24, '방패가 깨졌다', '#ff8a7a');
      } else if (name === 'shock') this.ring(d.x, d.y, '#8dffa0', 85);
      else if (name === 'hurt') {
        if (d > 3) (this.shake = Math.max(this.shake, 5)), (this.sting = this.time);
      } else if (name === 'arc') this.arcs.push({ ax: d.a.x, ay: d.a.y, bx: d.b.x, by: d.b.y, t: 0, seed: Math.random() * 99 });
      else if (name === 'scrap' || name === 'kit') this.burst(d.x, d.y, name === 'kit' ? '#ff8a9a' : '#ffe27a', 4, 50, 1);
      else if (name === 'spawn') this.ring(d.x, d.y, '#ff7a5a', d.r * 2), this.burst(d.x, d.y, '#ffb08a', 8, 80);
      else if (name === 'stun') this.shake = 9;
      else if (name === 'ram') this.shake = Math.max(this.shake, 5), this.burst(d.x, d.y, '#ffe0a0', 10, 120);
      else if (name === 'over') (this.end = { t: 0 }), this.hear('boom', { x: g.me.x, y: g.me.y, r: 40 });
      else if (name === 'clear') this.flash = 0.35;
    }

    // ---------- the picture ----------
    spin(s, x, y, a, steps = 48) {
      const c = this.c;
      c.save();
      c.translate(Math.round(x + this.ox), Math.round(y + this.oy));
      c.rotate(Math.round((a / TAU) * steps) * (TAU / steps));
      c.drawImage(s.canvas, -(s.w >> 1), -(s.h >> 1));
      c.restore();
    }
    draw(dt) {
      this.fit();
      const { c, W, H, game: g } = this;
      this.time += dt;
      const t = this.time;
      if (this.end) this.end.t += dt;
      this.look(1 - Math.exp(-dt * 6));
      if (this.stale) this.raise();
      this.shake *= Math.exp(-dt * 8);
      this.flash *= Math.exp(-dt * 5);
      if (this.shake > 0.4 && !this.calm) {
        this.ox += Math.round((Math.random() - 0.5) * this.shake * 1.6);
        this.oy += Math.round((Math.random() - 0.5) * this.shake * 1.6);
      }
      const { ox, oy } = this;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.fillStyle = art.INK;
      c.fillRect(0, 0, W, H);
      c.drawImage(this.floor.canvas, ox, oy);
      c.globalAlpha = 0.4;
      c.drawImage(this.shade.canvas, ox + 5, oy + 7);
      c.globalAlpha = 1;
      this.marks(g, t);
      const low = g.tanks.filter((o) => !o.fly).sort((a, b) => a.y - b.y);
      for (const o of low) if (o !== g.me || !this.end) this.tank(o, t, dt);
      if (this.sightOn) this.sight(g);
      c.drawImage(this.walls.canvas, ox, oy);
      for (const o of g.tanks) if (o.fly) this.flier(o, t);
      this.guards(g, t);
      this.fire(g, t);
      this.effects(dt);
      this.bars(g);
      if (g.status === 'play') this.arrows(g, t), this.cross(g);
      const sting = 1 - (t - (this.sting ?? -9)) * 3;
      if (sting > 0) {
        c.globalAlpha = sting * 0.35;
        c.fillStyle = '#ff2a3a';
        for (const [x, y, w, h] of [[0, 0, W, 8], [0, H - 8, W, 8], [0, 0, 8, H], [W - 8, 0, 8, H]]) c.fillRect(x, y, w, h);
        c.globalAlpha = 1;
      }
      if (this.flash > 0.02) {
        c.fillStyle = `rgba(255,255,255,${(this.flash * (this.calm ? 0.12 : 0.55)).toFixed(3)})`;
        c.fillRect(0, 0, W, H);
      }
    }
    // Things flat on the ground: mines, scrap, places where bombs will land, where the convoy goes
    marks(g, t) {
      const { c, ox, oy } = this;
      if (g.goal && g.truck.hp > 0) {
        c.fillStyle = '#fff0a0';
        for (let x = g.truck.x + 26; x < g.goal.x; x += 26) {
          c.globalAlpha = 0.25 + 0.35 * Math.max(0, Math.sin(t * 4 - x * 0.05));
          for (let k = -4; k <= 4; k++) c.fillRect(Math.round(x - Math.abs(k) + ox), Math.round(g.goal.y + k + oy), 3, 1);
        }
        c.globalAlpha = 1;
      }
      for (const m of g.mines) {
        const s = art.mine[Math.floor(t * (m.team ? 5 : 2)) % 2];
        c.drawImage(s.canvas, Math.round(m.x - 4 + ox), Math.round(m.y - 4 + oy));
        if (!m.team) (c.fillStyle = '#8dffa0'), c.fillRect(Math.round(m.x - 1 + ox), Math.round(m.y - 1 + oy), 2, 2);
      }
      for (const l of g.lobs) {
        const k = l.t / l.time,
          x = l.tx + ox,
          y = l.ty + oy;
        c.globalAlpha = 0.16 + k * 0.22;
        c.fillStyle = '#ff3a2a';
        c.beginPath();
        c.arc(x, y, l.r, 0, 7);
        c.fill();
        c.globalAlpha = 0.9;
        c.strokeStyle = '#ffd0a0';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x, y, l.r, 0, 7);
        c.stroke();
        c.beginPath();
        c.arc(x, y, l.r * (1 - k), 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
      for (const b of g.beacons) {
        const k = b.t / SPAWN;
        c.strokeStyle = Math.floor(t * 12) % 2 ? '#ff6a4a' : '#ffd0a0';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(b.x + ox, b.y + oy, 22 * (1 - k) + 5, 0, 7);
        c.stroke();
        c.fillStyle = '#ff6a4a';
        c.fillRect(Math.round(b.x - 1 + ox), Math.round(b.y - 5 + oy), 3, 7);
        c.fillRect(Math.round(b.x - 1 + ox), Math.round(b.y + 4 + oy), 3, 3);
      }
      for (const b of g.bits) c.drawImage((b.kind === 'kit' ? art.kit : art.bolt).canvas, Math.round(b.x - 4 + ox), Math.round(b.y - 4 + oy + Math.sin(t * 6 + b.x) * 1.5));
    }
    tank(o, t, dt) {
      const { c } = this,
        mine = o === this.game.me;
      if (!this.seen(o.x, o.y, o.r + 30)) return;
      const u = mine ? this.rig : art.units[o.type];
      o.roll = (o.roll || 0) + Math.abs(o.v) * dt;
      if (Math.abs(o.v) > 20 && !this.calm && Math.random() < 0.2) this.puff(o.x - Math.cos(o.hull) * o.r * Math.sign(o.v), o.y - Math.sin(o.hull) * o.r * Math.sign(o.v), 2.5, 1);
      // tracks left in the dust
      if (Math.abs(o.v) > 12 && !o.still) {
        const f = this.floor.c;
        f.fillStyle = '#1a0f1c18';
        for (const s of [-1, 1]) f.fillRect(Math.round(o.x - Math.sin(o.hull) * o.r * 0.8 * s) - 1, Math.round(o.y + Math.cos(o.hull) * o.r * 0.8 * s) - 1, 3, 3);
      }
      if (o.type === 'core') {
        c.drawImage(art.core[Math.floor(t * 4) % 2].canvas, Math.round(o.x - 21 + this.ox), Math.round(o.y - 21 + this.oy));
        return;
      }
      c.globalAlpha = 0.38;
      c.fillStyle = '#10081a';
      c.beginPath();
      c.ellipse(o.x + this.ox + 3, o.y + this.oy + 4, o.r * 1.25, o.r * 1.1, 0, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      const white = t - (o.flash ?? -9) < 0.07;
      if (white) c.filter = 'brightness(2.4)';
      const shiver = o.state === 'warn' && !this.calm ? Math.sin(t * 70) * 1.4 : 0;
      if (o.elite) this.crown(o, t);
      if (u.hull) this.spin(u.hull[Math.floor(o.roll / 1.6) % 4], o.x + shiver, o.y, o.hull);
      if (u.gun) {
        const back = Math.max(0, 1 - (t - (o.kick ?? -9)) * 9) * 2.5;
        this.spin(u.gun, o.x + shiver - Math.cos(o.gun) * back, o.y - Math.sin(o.gun) * back, o.gun);
      }
      if (o.sides) for (const g of o.sides) if (g.hp > 0) this.spin(u.side, g.x, g.y, g.gun);
      c.filter = 'none';
      if (o.fire > 0 && Math.random() < 0.5) this.bits.push({ x: o.x + (Math.random() - 0.5) * o.r, y: o.y + (Math.random() - 0.5) * o.r, vx: 0, vy: -40, life: 0.35, color: Math.random() < 0.5 ? '#ff8a2a' : '#ffd84f', size: 3 });
      if (o.hp < o.max * 0.35 && Math.random() < 0.12) this.puff(o.x, o.y, 3, 2);
      if (o.stun > 0)
        for (let k = 0; k < 4; k++) {
          const a = t * 5 + k * 1.57;
          c.fillStyle = '#ffe14a';
          c.fillRect(Math.round(o.x + Math.cos(a) * 17 + this.ox) - 1, Math.round(o.y - 8 + Math.sin(a) * 7 + this.oy) - 1, 4, 4);
        }
    }
    crown(o, t) {
      const c = this.c;
      c.strokeStyle = { swift: '#6fe8ff', thorn: '#ff9a3c', plated: '#ff8ab0' }[o.elite];
      c.lineWidth = 1;
      c.setLineDash([4, 3]);
      c.lineDashOffset = -t * 14;
      c.beginPath();
      c.arc(o.x + this.ox, o.y + this.oy, o.r + 8, 0, 7);
      c.stroke();
      c.setLineDash([]);
    }
    flier(o, t) {
      if (!this.seen(o.x, o.y, 60)) return;
      const c = this.c,
        big = o.type === 'queen',
        s = (big ? art.queen : art.drone)[Math.floor(t * 14 + o.x) % 2],
        bob = Math.sin(t * 5 + o.side) * 1.5;
      c.globalAlpha = 0.32;
      c.fillStyle = '#10081a';
      c.beginPath();
      c.ellipse(o.x + this.ox + 7, o.y + this.oy + (big ? 26 : 15), o.r * 1.2, o.r * 0.7, 0, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      if (t - (o.flash ?? -9) < 0.07) c.filter = 'brightness(2.2)';
      if (o.elite) this.crown(o, t);
      this.spin(s, o.x, o.y + bob - 4, big && o.state !== 'dive' ? o.hull : big ? o.hull : o.gun);
      c.filter = 'none';
    }
    // Shields, wingmen and warnings before a shot
    guards(g, t) {
      const { c, ox, oy } = this,
        p = g.me,
        h = p.shield;
      for (const o of g.tanks) {
        if (o.plate > 0) {
          const a = o.hull,
            r = o.r + 9;
          c.strokeStyle = Math.floor(t * 10) % 2 ? '#ff8ab0' : '#ffc0d4';
          c.lineWidth = 3;
          c.beginPath();
          c.arc(o.x + ox, o.y + oy, r, a - 1.37, a + 1.37);
          c.stroke();
          if (o.type === 'heart') {
            c.save();
            c.beginPath();
            c.moveTo(o.x + ox, o.y + oy);
            c.arc(o.x + ox, o.y + oy, r, a - 1.37, a + 1.37);
            c.clip();
            c.globalAlpha = 0.55;
            c.drawImage(this.bigDome.canvas, Math.round(o.x - 38 + ox), Math.round(o.y - 38 + oy));
            c.restore();
          }
        }
        if (o.windup > 0 && o.type !== 'mortar') {
          if (o.type === 'sniper') {
            // a thin red line that turns white when it no longer follows
            const far = this.game.sees(o, p) ? Math.hypot(p.x - o.x, p.y - o.y) : 240;
            c.strokeStyle = o.windup < 0.28 ? '#ffffff' : '#ff4a5a';
            c.globalAlpha = 0.85;
            c.lineWidth = o.windup < 0.28 ? 2 : 1;
            c.beginPath();
            c.moveTo(o.x + ox + Math.cos(o.gun) * 16, o.y + oy + Math.sin(o.gun) * 16);
            c.lineTo(o.x + ox + Math.cos(o.gun) * far, o.y + oy + Math.sin(o.gun) * far);
            c.stroke();
            c.globalAlpha = 1;
          }
          const x = o.x + ox + Math.cos(o.gun) * (o.r + 7),
            y = o.y + oy + Math.sin(o.gun) * (o.r + 7);
          c.fillStyle = '#fff6c0';
          const s = 2 + Math.floor(t * 20) % 3;
          c.fillRect(Math.round(x - s), Math.round(y), s * 2 + 1, 1);
          c.fillRect(Math.round(x), Math.round(y - s), 1, s * 2 + 1);
        }
      }
      if (this.end) return;
      for (let k = 0; k < g.stats.drones; k++) {
        const a = g.t * 1.7 + (k * TAU) / g.stats.drones;
        c.drawImage(art.wing.canvas, Math.round(p.x + Math.cos(a) * 27 - 4 + ox), Math.round(p.y + Math.sin(a) * 27 - 7 + oy));
      }
      if (h.on) {
        const fresh = h.t < g.stats.window,
          k = Math.min(1, h.t * 14);
        const s = this.dome;
        c.globalAlpha = fresh ? 1 : 0.35 + 0.55 * (h.energy / g.stats.energy);
        const r = Math.round(23 * k);
        c.drawImage(s.canvas, Math.round(p.x - r + ox), Math.round(p.y - r + oy), r * 2 + 1, r * 2 + 1);
        if (fresh) {
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(p.x + ox + 0.5, p.y + oy + 0.5, r, 0, 7);
          c.stroke();
        }
        c.globalAlpha = 1;
      }
    }
    fire(g, t) {
      const { c, ox, oy } = this;
      for (const s of g.shells) {
        if (!this.seen(s.x, s.y, 20)) continue;
        const v = Math.hypot(s.vx, s.vy),
          ux = s.vx / v,
          uy = s.vy / v,
          x = s.x + ox,
          y = s.y + oy;
        const [edge, mid, tail] = s.back ? ['#1f7a44', '#c8ffd0', '#8dffa0'] : s.team ? ['#7a1230', '#ff9ab8', '#ff4a7a'] : s.hot ? ['#1f7a44', '#ffffff', '#8dffa0'] : ['#8a4a10', '#fff6c0', '#ffb83c'];
        const long = s.long ? 9 : s.small ? 3 : 5;
        c.fillStyle = tail;
        for (let k = 1; k <= long; k++) {
          c.globalAlpha = 0.75 * (1 - k / (long + 1));
          c.fillRect(Math.round(x - ux * k * 2.2) - 1, Math.round(y - uy * k * 2.2) - 1, 3, 3);
        }
        c.globalAlpha = 1;
        const r = Math.round(s.r);
        c.fillStyle = edge;
        c.fillRect(Math.round(x) - r, Math.round(y) - r + 1, r * 2 + 1, r * 2 - 1);
        c.fillRect(Math.round(x) - r + 1, Math.round(y) - r, r * 2 - 1, r * 2 + 1);
        c.fillStyle = mid;
        c.fillRect(Math.round(x) - r + 1, Math.round(y) - r + 1, r * 2 - 1, r * 2 - 1);
      }
      for (const l of g.lobs) {
        const k = l.t / l.time,
          high = Math.sin(k * Math.PI) * 60,
          x = l.x + (l.tx - l.x) * k,
          y = l.y + (l.ty - l.y) * k - high;
        c.fillStyle = art.INK;
        c.fillRect(Math.round(x - 3 + ox), Math.round(y - 3 + oy), 7, 7);
        c.fillStyle = '#ff7a3c';
        c.fillRect(Math.round(x - 2 + ox), Math.round(y - 2 + oy), 5, 5);
        c.fillStyle = '#ffe0a0';
        c.fillRect(Math.round(x - 1 + ox), Math.round(y - 2 + oy), 2, 2);
      }
      for (const a of this.arcs) {
        a.t += 1 / 60;
        for (const [w, color] of [[3, '#3f8fe0'], [1, '#ffffff']]) {
          c.strokeStyle = color;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(a.ax + ox, a.ay + oy);
          for (let k = 1; k < 5; k++) c.lineTo(a.ax + ((a.bx - a.ax) * k) / 5 + (hash(k + a.seed) - 0.5) * 16 + ox, a.ay + ((a.by - a.ay) * k) / 5 + (hash(k + a.seed + 9) - 0.5) * 16 + oy);
          c.lineTo(a.bx + ox, a.by + oy);
          c.stroke();
        }
      }
      this.arcs = this.arcs.filter((a) => a.t < 0.14);
    }
    effects(dt) {
      const { c, ox, oy } = this,
        drag = Math.exp(-dt * 4);
      for (const s of this.smoke) {
        s.t += dt * 1.5;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const r = s.size * (0.6 + s.t);
        c.globalAlpha = Math.max(0, 0.5 * (1 - s.t));
        c.fillStyle = [['#c8b0a8', '#8a7078'], [art.lands[this.act].dust, art.lands[this.act].dust], ['#3a2c3a', '#241a28']][s.color][s.t > 0.4 ? 1 : 0];
        const q = Math.round(r);
        c.fillRect(Math.round(s.x - q + ox), Math.round(s.y - q / 2 + oy), q * 2, q);
        c.fillRect(Math.round(s.x - q / 2 + ox), Math.round(s.y - q + oy), q, q * 2);
      }
      this.smoke = this.smoke.filter((s) => s.t < 1).slice(-120);
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= drag;
        b.vy *= drag;
        c.globalAlpha = Math.min(1, Math.max(0, b.life * 4));
        c.fillStyle = b.color;
        c.fillRect(Math.round(b.x + ox), Math.round(b.y + oy), b.size, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0).slice(-300);
      for (const r of this.rings) {
        r.t += dt * 3;
        c.globalAlpha = Math.max(0, 1 - r.t);
        c.strokeStyle = r.color;
        c.lineWidth = r.t < 0.4 ? 3 : 1;
        c.beginPath();
        c.arc(r.x + ox, r.y + oy, r.size * (1 - (1 - Math.min(1, r.t)) ** 3), 0, 7);
        c.stroke();
      }
      this.rings = this.rings.filter((r) => r.t < 1);
      c.font = '11px ArcadePixel, monospace';
      c.textAlign = 'center';
      for (const w of this.words) {
        w.t += dt * 1.4;
        c.globalAlpha = Math.min(1, 2 - w.t * 2);
        for (const [x, y, color] of [[1, 1, art.INK], [-1, 0, art.INK], [0, 0, w.color]]) (c.fillStyle = color), c.fillText(w.text, Math.round(w.x + ox + x), Math.round(w.y - w.t * 12 + oy + y));
      }
      this.words = this.words.filter((w) => w.t < 1).slice(-8);
      c.globalAlpha = 1;
    }
    bars(g) {
      const { c, ox, oy } = this;
      for (const o of g.tanks) {
        if (o === g.me || o.boss || (o.hp >= o.max && o.type !== 'truck' && o.type !== 'core')) continue;
        const w = Math.max(16, o.r * 2),
          x = Math.round(o.x - w / 2 + ox),
          y = Math.round(o.y - o.r - 10 + oy);
        c.fillStyle = art.INK;
        c.fillRect(x - 1, y - 1, w + 2, 5);
        c.fillStyle = o.team ? '#ff6a5a' : '#8dffa0';
        c.fillRect(x, y, Math.max(1, Math.round((w * o.hp) / o.max)), 3);
      }
      const b = g.boss;
      if (b?.sides && b.hp > 0) for (const s of b.sides) if (s.hp > 0) (c.fillStyle = art.INK), c.fillRect(Math.round(s.x - 9 + ox), Math.round(s.y - 13 + oy), 18, 4), (c.fillStyle = '#ffb04a'), c.fillRect(Math.round(s.x - 8 + ox), Math.round(s.y - 12 + oy), Math.round((16 * s.hp) / s.max), 2);
    }
    sight(g) {
      const { c, ox, oy } = this,
        list = g.sight(this.sightOn === 2 ? 420 : 300);
      c.fillStyle = '#ff6a5a';
      let left = 0;
      for (let i = 1; i < list.length; i++) {
        const [ax, ay] = list[i - 1],
          [bx, by] = list[i],
          d = Math.hypot(bx - ax, by - ay);
        for (; left < d; left += 7) {
          if (i === 1 && left < 20) continue;
          c.globalAlpha = i > 1 ? 0.95 : 0.6;
          c.fillRect(Math.round(ax + ((bx - ax) * left) / d + ox), Math.round(ay + ((by - ay) * left) / d + oy), 2, 2);
        }
        left -= d;
      }
      c.globalAlpha = 1;
    }
    // Arrows at the edge toward enemies out of sight, or toward the goal
    arrows(g, t) {
      const { c, W, H, ox, oy } = this;
      const list = g.tanks.filter((o) => o.team && !o.still).map((o) => [o, o.boss || o.elite ? '#ff9a3c' : '#ff5a6a']);
      if (g.core) list.push([g.core, '#ff8af2']);
      if (g.truck?.hp > 0) list.push([g.truck, '#8dffa0']);
      for (const [o, color] of list) {
        const x = o.x + ox,
          y = o.y + oy;
        if (x > 0 && y > 0 && x < W && y < H) continue;
        const dx = x - W / 2,
          dy = y - H / 2,
          k = Math.min((W / 2 - 9) / Math.abs(dx || 1), (H / 2 - 9) / Math.abs(dy || 1)),
          a = Math.atan2(dy, dx);
        for (const [grow, tone] of [[2, art.INK], [0, color]]) {
          c.fillStyle = tone;
          c.beginPath();
          for (const [r, b] of [[6, 0], [5, 2.5], [5, -2.5]]) c.lineTo(W / 2 + dx * k + Math.cos(a + b) * (r + grow), H / 2 + dy * k + Math.sin(a + b) * (r + grow));
          c.fill();
        }
      }
    }
    // The gunsight under the mouse; it closes when the gun is loaded.
    cross(g) {
      if (!this.pointer) return;
      const c = this.c,
        x = Math.round(this.pointer[0] / this.zoom),
        y = Math.round(this.pointer[1] / this.zoom),
        gap = 3 + Math.round((g.me.cool / g.stats.cool) * 7);
      for (const [o, color] of [[1, art.INK], [0, '#ffe9a0']]) {
        c.fillStyle = color;
        c.fillRect(x + o, y - gap - 4 + o, 1, 4);
        c.fillRect(x + o, y + gap + 1 + o, 1, 4);
        c.fillRect(x - gap - 4 + o, y + o, 4, 1);
        c.fillRect(x + gap + 1 + o, y + o, 4, 1);
        c.fillRect(x + o, y + o, 1, 1);
      }
    }
  }
  window.TankView = View;
})();
