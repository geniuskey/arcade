'use strict';
// Draws the battle. A wide screen has one pane; a tall one has the enemy above and our ship below.
(() => {
  const art = window.SeaArt;
  const { FLOOR, rooms, GRAVITY, POWER } = window.Seafight;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;
  const flames = ['#fff2a8', '#ffc83e', '#ff8a2e', '#e8432e'];

  class View {
    constructor(main, near, calm) {
      this.panes = [main, near].map((canvas) => ({ canvas, c: canvas.getContext('2d') }));
      this.calm = calm; // reduced motion
      this.touch = false;
      this.time = 0;
      this.bits = [];
    }
    load(game) {
      this.g = game;
      this.bits = [];
      this.shake = this.flash = this.freeze = this.lit = 0;
      this.ship = art.ship(game.fit);
      this.rig = art.rig(game.fit);
      this.barrel = art.barrels[game.fit.bore ? 1 : 0];
      for (const p of this.panes) p.sea = null;
      this.fit();
    }
    // Which part of the world each pane shows, in world pixels.
    fit() {
      const w = innerWidth,
        h = innerHeight,
        tall = h > w * 1.05;
      const lay = (p, x, y, wide, high, left, span, level) => {
        const s = wide / span,
          W = Math.ceil(span),
          H = Math.ceil(high / s);
        p.on = true;
        Object.assign(p, { left, level: Math.round(H - level), s, x, y });
        if (p.W !== W || p.H !== H || p.css !== wide) {
          p.canvas.width = p.W = W;
          p.canvas.height = p.H = H;
          p.css = wide;
          Object.assign(p.canvas.style, { left: x + 'px', top: y + 'px', width: W * s + 'px', height: H * s + 'px' });
          p.sea = null;
        }
      };
      const [main, near] = this.panes;
      near.canvas.hidden = !tall;
      near.on = tall;
      if (tall) {
        const safe = this.touch ? 216 : 96,
          top = 86,
          room = h - top - safe,
          far = Math.round(clamp(room * 0.42, 150, 330)),
          low = room - far;
        const span = clamp((w / low) * 118, 202, 300);
        lay(main, 0, 0, w, top + far, -16, 392, 34);
        lay(near, 0, top + far, w, low, -span / 2 + 2, span, 58);
      } else {
        // Thumbs need room beside the ship, not on it.
        const pad = this.touch ? 172 : 0;
        let span = Math.max(484, (w / h) * 218);
        if (pad) span = Math.max(span, 484 / (1 - pad / w));
        const s = w / span;
        lay(main, 0, 0, w, h, pad ? -110 - pad / s : -112 - (span - 484) * 0.4, span, Math.max(pad ? 84 : 66, (h / s) * 0.24));
      }
      document.documentElement.style.setProperty('--split', tall ? near.y + 'px' : '0px');
      document.body.classList.toggle('tall', tall);
    }
    // A point on the screen, in the world.
    point(x, y) {
      const p = this.panes[1].on && y > this.panes[1].y ? this.panes[1] : this.panes[0];
      return { x: (x - p.x) / p.s + p.left, y: (y - p.y) / p.s - p.level, main: p === this.panes[0] };
    }

    // ---------- effects ----------
    bit(x, y, vx, vy, life, color, size = 1, o) {
      if (this.bits.length < 700) this.bits.push({ x, y, vx, vy, t: 0, life, color, size, g: 90, ...o });
    }
    burst(x, y, n, speed, colors, life = 0.6, o = {}) {
      if (this.calm) n = Math.ceil(n / 2);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          v = speed * (0.3 + Math.random() * 0.7);
        this.bit(x, y, Math.cos(a) * v, Math.sin(a) * v - (o.up || 0), life * (0.5 + Math.random() * 0.7), colors[i % colors.length], 1 + (Math.random() < 0.45) + (o.big ? 1 : 0), o);
      }
    }
    smoke(x, y, n, tones = ['#e8e0e8', '#b8acc0', '#8a7e98'], speed = 14) {
      for (let i = 0; i < n; i++) this.bit(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 6, (Math.random() - 0.3) * speed, -4 - Math.random() * speed * 0.7, 0.7 + Math.random() * 0.8, tones[i % tones.length], 3 + Math.random() * 3, { g: -6, puff: true });
    }
    chips(x, y, n) {
      this.burst(x, y, n, 85, ['#d89850', '#8a4724', '#ffd890', '#5a2a1a'], 0.9, { up: 30 });
    }
    spray(x, n, high = 70) {
      const y = this.g.sea(x);
      for (let i = 0; i < n; i++) this.bit(x + (Math.random() - 0.5) * 8, y, (Math.random() - 0.5) * 34, -high * (0.4 + Math.random() * 0.8), 1.1, ['#ffffff', '#c8f4f0', '#7ad0d8'][i % 3], 1 + (i % 2), { g: 150 });
    }
    hear(name, d) {
      const g = this.g,
        jolt = (n) => (this.shake = Math.max(this.shake, n));
      const deck = (x, y) => g.out(g.ship, x, y);
      if (name === 'fire') {
        this.smoke(d.x + 5, d.y, 7);
        this.burst(d.x + 4, d.y, 10, 90, ['#fff2a8', '#ffc83e', '#ff8a2e'], 0.25, { g: 0 });
        jolt(2.2);
      } else if (name === 'shot') {
        this.smoke(d.x - 5, d.y, 6);
        this.burst(d.x - 4, d.y, 8, 70, ['#fff2a8', '#ff8a2e'], 0.22, { g: 0 });
      } else if (name === 'hit') {
        const heavy = d.what === 'weak' || d.what === 'port';
        this.chips(d.x, d.y, heavy ? 18 : 10);
        this.smoke(d.x, d.y, heavy ? 6 : 3, ['#6a5a70', '#4a3e54', '#8a7a8c']);
        if (heavy) this.burst(d.x, d.y, 14, 110, ['#fff2a8', '#ffc83e', '#ff8a2e'], 0.45, { g: 20 });
        jolt(heavy ? 3.4 : 1.8);
        if (heavy && !this.calm) this.freeze = 0.05;
      } else if (name === 'rip') this.burst(d.x, d.y, 9, 40, ['#f3dcb4', '#cdb8a4'], 0.9, { g: 40 });
      else if (name === 'clang') this.burst(d.x, d.y, 14, 120, ['#ffffff', '#ffe07a', '#9fb0c8'], 0.3, { g: 60 });
      else if (name === 'splash') this.spray(d.x, 12);
      else if (name === 'struck') {
        this.chips(d.x, d.y, 20);
        this.smoke(d.x, d.y, 5, ['#6a5a70', '#4a3e54']);
        jolt(5);
      } else if (name === 'fixed') {
        const p = deck(d.x, d.y);
        this.burst(p.x, p.y, 8, 50, ['#ffe07a', '#ffffff'], 0.4, { g: 0 });
      } else if (name === 'doused' || name === 'hiss') {
        const r = rooms[d],
          p = deck((r.x0 + r.x1) / 2, FLOOR[r.level] - 8);
        this.smoke(p.x, p.y, 8, ['#ffffff', '#d8e8f0']);
      } else if (name === 'blast') {
        this.burst(d.x, d.y, 60, 190, flames, 0.9, { big: true });
        this.smoke(d.x, d.y, 16, ['#4a3e54', '#2a2234', '#7a6a80'], 40);
        jolt(11);
        this.flash = 0.8;
      } else if (name === 'rammed') {
        this.chips(96, -10, 34);
        this.spray(100, 26, 110);
        jolt(10);
      } else if (name === 'burst') this.spray(d.x, 34, 130), this.burst(d.x, d.y, 16, 90, flames, 0.4), jolt(3);
      else if (name === 'swing') {
        const p = deck(d.x, FLOOR[d.level] - 9);
        this.burst(p.x, p.y, d.dead ? 16 : 6, 80, ['#ffffff', '#ffe07a'], 0.25, { g: 0 });
      } else if (name === 'crush') this.chips(...Object.values(deck(d.x, -28)), 18), jolt(6);
      else if (name === 'smash') this.chips(...Object.values(deck(d.x, FLOOR[d.level] - 5)), 14), jolt(3);
      else if (name === 'turn') this.spray(-90, 26, 90), this.spray(90, 20, 80);
      else if (name === 'sunk') {
        for (let i = 0; i < 4; i++) this.burst(d.x + (i - 1.5) * 22, d.y - 8, 18, 130, flames, 0.8, { big: true });
        this.smoke(d.x, d.y - 10, 22, ['#4a3e54', '#2a2234', '#7a6a80'], 44);
        jolt(9);
        this.flash = 0.6;
        if (!this.calm) this.freeze = 0.14;
      } else if (name === 'taken') this.burst(d.x, d.y - 50, 30, 80, ['#ffffff', '#ffe07a', '#f3dcb4'], 1.2, { g: 30 });
      else if (name === 'ink') this.burst(d.x - 30, d.y - 10, 40, 150, ['#1a0f26', '#33204a'], 0.9, { big: true });
      else if (name === 'saved') this.burst(100, -14, 26, 90, ['#7af0a0', '#ffffff', '#ffe07a'], 0.9, { up: 40 });
      else if (name === 'dart') this.spray(d.x + d.len / 2, 12, 60);
      else if (name === 'phase') this.burst(d === 2 ? g.foes[0].x : g.foes[0].x, g.foes[0].y - 8, 50, 160, ['#9fb0c8', '#565e78', '#ffc83e'], 1, { big: true, up: 40 }), jolt(8);
      else if (name === 'beacon') this.flash = 0.25;
    }

    // ---------- the frame ----------
    draw(dt) {
      const g = this.g;
      this.fit();
      this.time += dt;
      this.shake *= Math.exp(-dt * 7);
      this.flash *= Math.exp(-dt * 6);
      for (const b of this.bits) {
        b.t += dt;
        b.vy += b.g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      this.bits = this.bits.filter((b) => b.t < b.life && (b.puff || b.y < g.sea(b.x) + 6));
      this.trickle(dt);
      const quake = this.calm || this.shake < 0.4 ? 0 : this.shake;
      const jx = Math.round((Math.random() - 0.5) * quake * 2),
        jy = Math.round((Math.random() - 0.5) * quake * 2);
      for (const p of this.panes) if (p.on) this.pane(p, jx, jy);
    }
    // Smoke, flames and drips that go on by themselves.
    trickle(dt) {
      const g = this.g,
        often = (n) => Math.random() < dt * n;
      for (const f of g.foes) {
        if (f.gone && f.sinking > 5) continue;
        const hurt = 1 - f.hull / f.max,
          x = f.x + (Math.random() - 0.5) * f.len * 0.7;
        if (!f.beast && hurt > 0.4 && often(hurt * 9)) this.smoke(x, f.y - 20, 1, ['#4a3e54', '#6a5a70'], 20);
        if (f.burn > 0 && often(40)) this.bit(x, f.y - 20 - Math.random() * 40, 6, -18, 0.5, flames[Math.floor(Math.random() * 4)], 3, { g: -30 });
        if (f.state === 'charge' && often(50)) this.spray(f.x - f.len / 2 - 10, 2, 60);
      }
      g.fire.forEach((v, i) => {
        if (!v || !often(8 + v * 14)) return;
        const r = rooms[i],
          p = g.out(g.ship, r.x0 + 8 + Math.random() * (r.x1 - r.x0 - 16), FLOOR[r.level] - 4 - v * 10);
        this.bit(p.x, p.y, 4, -16, 0.45, flames[Math.floor(Math.random() * 4)], 2, { g: -20 });
      });
      for (const s of g.shots) if (s.kind === 'fire' && often(60)) this.bit(s.x, s.y, 0, 0, 0.4, flames[Math.floor(Math.random() * 3)], 2, { g: -20 });
      for (const s of g.shots) if (s.kind === 'torp' && often(40)) this.bit(s.x + 9, s.y - 2, 10, -8, 0.7, '#e8ffff', 1, { g: -30, puff: true });
      if (g.stop.sea === 'storm' && !this.calm) {
        this.lit = Math.max(0, this.lit - dt * 3);
        if (often(0.12)) this.lit = 0.5;
      }
    }
    pane(p, jx, jy) {
      const { c, W, H } = p,
        g = this.g,
        look = art.seas[g.stop.sea],
        t = this.time;
      if (!p.sea) {
        p.sea = art.sky(g.stop.sea, W, H, p.level);
        p.air = art.clouds(g.stop.sea, W + 60, Math.max(20, Math.round(p.level * 0.72)));
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.drawImage(p.sea.canvas, 0, 0);
      const drift = (t * 2.2) % p.air.w;
      c.globalAlpha = 0.85;
      for (const x of [-drift, p.air.w - drift]) c.drawImage(p.air.canvas, Math.round(x), 0);
      c.globalAlpha = 1;
      if (this.lit) (c.fillStyle = `rgba(220,225,255,${this.lit})`), c.fillRect(0, 0, W, p.level);
      c.setTransform(1, 0, 0, 1, -Math.round(p.left) + jx, p.level + jy);
      const x0 = Math.floor(p.left) - 2,
        x1 = x0 + W + 4,
        deep = H - p.level + 12;
      p.x0 = x0;
      p.x1 = x1;
      // far swell
      c.fillStyle = look.sea[0];
      for (let x = x0; x < x1; x++) c.fillRect(x, Math.round(-4 + 1.6 * Math.sin(x * 0.05 + t * 0.7) + g.sea(x + 90) * 0.4), 1, deep);
      c.fillStyle = look.foam;
      for (let x = x0; x < x1; x++) if (Math.sin(x * 0.21 + t) + Math.sin(x * 0.083 - t * 0.6) > 1.45) c.fillRect(x, Math.round(-3 + 1.6 * Math.sin(x * 0.05 + t * 0.7) + g.sea(x + 90) * 0.4), 1, 1);
      c.fillStyle = look.sea[1];
      for (let x = x0; x < x1; x++) c.fillRect(x, Math.round(g.sea(x) + 1), 1, deep);
      if (g.boat && g.boat.state !== 'wait') this.boat(c, g.boat);
      for (const f of g.foes) if (f.x - f.len < x1) this.foe(c, f);
      for (const s of g.shots) this.shot(c, s);
      if (x0 < 125) this.own(c);
      this.water(c, x0, x1, deep, look);
      this.particles(c);
      if (g.stop.sea === 'fog') this.fog(c, x0, x1);
      if (g.ink > 0) this.inkblot(c);
      this.aim(c);
      if (look.rain) this.rain(c, x0, x1, p.level);
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (this.flash > 0.03) (c.fillStyle = `rgba(255,246,220,${(this.flash * (this.calm ? 0.25 : 0.7)).toFixed(3)})`), c.fillRect(0, 0, W, H);
    }
    water(c, x0, x1, deep, look) {
      const g = this.g,
        t = this.time;
      // In front of the ships the sea is clear near the surface and dark below.
      const y = (x) => Math.round(g.sea(x) + 1.5 * Math.sin(x * 0.09 - t * 1.6));
      c.globalAlpha = 0.2;
      c.fillStyle = look.sea[1];
      for (let x = x0; x < x1; x++) c.fillRect(x, y(x), 1, deep);
      c.globalAlpha = 0.86;
      c.fillStyle = look.sea[2];
      for (let x = x0; x < x1; x++) c.fillRect(x, Math.round(38 + g.sea(x * 0.8 + 40) * 0.7 + 2 * Math.sin(x * 0.06 + t)), 1, deep);
      c.fillStyle = look.sea[3];
      for (let x = x0; x < x1; x++) c.fillRect(x, Math.round(50 + g.sea(x * 0.7 - 60) * 0.6 + 2 * Math.sin(x * 0.045 - t * 0.8)), 1, deep);
      c.globalAlpha = 1;
      c.fillStyle = look.foam;
      for (let x = x0; x < x1; x++) {
        const v = Math.sin(x * 0.17 + t * 1.3) + Math.sin(x * 0.071 - t * 0.9);
        const ours = Math.abs(Math.abs(x) - 95) < 9;
        if (v > 0.5 || ours) c.fillRect(x, y(x), 1, v > 1.3 || ours ? 2 : 1);
        if (Math.sin(x * 0.12 - t * 0.7) + Math.sin(x * 0.05 + t * 0.5) > 1.55) c.fillRect(x, Math.round(38 + g.sea(x * 0.8 + 40) * 0.7 + 2 * Math.sin(x * 0.06 + t)), 1, 1);
      }
    }
    put(c, p, x = 0, y = 0) {
      c.drawImage(p.canvas, Math.round(x - p.ox), Math.round(y - p.oy));
    }
    flame(c, x, y, v, n) {
      const t = this.time;
      for (let i = 0; i < n; i++) {
        const h = (5 + v * 11) * (0.65 + 0.35 * Math.sin(t * 11 + i * 2.1 + x)),
          q = x + (i - (n - 1) / 2) * 6;
        for (let k = 0; k < 4; k++) (c.fillStyle = flames[3 - k]), c.fillRect(Math.round(q - 3 + k), Math.round(y - h * (1 - k * 0.24)), 7 - k * 2, Math.ceil(h * (1 - k * 0.24)));
      }
    }
    person(c, p, id) {
      const set = art.people[id],
        t = this.time;
      let s = set.stand;
      if (p.climb) s = p.walk * 7 % 2 < 1 ? set.climb1 : set.climb2;
      else if (p.moving) s = p.walk * 8 % 2 < 1 ? set.walk1 : set.walk2;
      else if (p.swing > 0) s = set.work;
      else if (p.work && p.work !== 'load') s = t * 6 % 2 < 1 ? set.work : set.work2;
      c.save();
      c.translate(Math.round(p.x), Math.round(p.y));
      if (p.stun > 0) {
        c.rotate(-p.face * 1.35);
        c.translate(0, 3);
      } else if (p.face < 0) c.scale(-1, 1);
      c.drawImage(s.canvas, -6, -17);
      if (p.swing > 0) {
        // a cutlass
        c.rotate((0.2 - p.swing) * 9 - 1);
        c.fillStyle = '#1d1028';
        c.fillRect(5, -10, 13, 3);
        c.fillStyle = '#f4fbff';
        c.fillRect(6, -9, 11, 1);
      }
      c.restore();
      if (p.stun > 0) for (let i = 0; i < 3; i++) (c.fillStyle = '#ffe07a'), c.fillRect(Math.round(p.x + Math.cos(t * 6 + i * 2.1) * 8), Math.round(p.y - 14 + Math.sin(t * 6 + i * 2.1) * 2), 2, 2);
    }
    arm(c, a, front) {
      // Up out of the sea behind the ship, and down over the rail.
      const side = a.x < 0 ? -1 : 1,
        up = clamp(a.t / 0.7, 0, 1),
        t = this.time;
      const pts = [];
      for (let u = 0; u <= up; u += 0.025) {
        const v = 1 - u,
          x = v * v * v * (a.x + side * 34) + 3 * v * v * u * (a.x + side * 40) + 3 * v * u * u * (a.x + side * 6) + u * u * u * (a.x - side * 5),
          y = v * v * v * 44 + 3 * v * v * u * -60 + 3 * v * u * u * -92 + u * u * u * -33;
        pts.push([x + Math.sin(t * 3 + u * 7) * 2 * u, y, 7 - u * 4.6, u]);
      }
      for (const [x, y, r, u] of pts) if (front === u > 0.6) (c.fillStyle = '#2a0f34'), c.fillRect(Math.round(x - r - 1), Math.round(y - r - 1), Math.round(r * 2 + 2), Math.round(r * 2 + 2));
      for (const [x, y, r, u] of pts) if (front === u > 0.6) {
        c.fillStyle = a.hp < 3 ? '#e86a74' : '#a83a68';
        c.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
        c.fillStyle = '#dc6474';
        c.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r), 2);
        if (Math.round(u * 40) % 4 === 0) (c.fillStyle = '#ffc4a8'), c.fillRect(Math.round(x + side * -1), Math.round(y + r - 2), 2, 2);
      }
      if (front && a.t > a.crush - 1.4) this.sign(c, a.x, -72, t * 6 % 2 < 1);
    }
    sign(c, x, y, on = true) {
      c.fillStyle = '#1d1028';
      c.fillRect(Math.round(x - 4), Math.round(y), 8, 13);
      c.fillStyle = on ? '#ff5a3e' : '#ffe07a';
      c.fillRect(Math.round(x - 1), Math.round(y + 2), 3, 5);
      c.fillRect(Math.round(x - 1), Math.round(y + 9), 3, 2);
    }
    own(c) {
      const g = this.g,
        t = this.time,
        s = g.ship;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.a);
      for (const a of g.arms) this.arm(c, a, false);
      this.put(c, this.rig);
      // the flag of the cover, waving
      for (let i = 0; i < 26; i++) {
        const y = Math.round(-132 + Math.sin(i * 0.4 - t * 6) * (i / 26) * 3 + i * 0.12);
        c.fillStyle = '#4a0f1c';
        c.fillRect(17 + i, y - 1, 1, 9);
        c.fillStyle = Math.sin(i * 0.4 - t * 6) > 0 ? '#e23c3e' : '#b82434';
        c.fillRect(17 + i, y, 1, 7);
      }
      this.put(c, this.ship);
      if (g.plates && g.fit.plate) for (let i = 0; i < g.plates; i++) (c.fillStyle = '#d8f0ff'), c.fillRect(-80 + i * 5, -6 + 29, 3, 2);
      for (const h of g.holes) this.hole(c, h);
      for (const q of g.guns) this.gun(c, q);
      g.fire.forEach((v, i) => {
        if (!v) return;
        const r = rooms[i],
          n = 2 + Math.round(v * 4);
        this.flame(c, (r.x0 + r.x1) / 2, FLOOR[r.level], v, n);
        c.fillStyle = `rgba(255,110,40,${0.12 + 0.06 * Math.sin(t * 9)})`;
        if (i < 6) c.fillRect(r.x0 + 1, FLOOR[r.level] - 21, r.x1 - r.x0 - 2, 21);
      });
      if (g.boom > 0) this.sign(c, 0, -26, t * 8 % 2 < 1);
      g.mates.forEach((m) => this.person(c, m, art.crewOf[m.n]));
      for (const q of g.pirates) this.person(c, q, 'pirate');
      this.person(c, g.me, 'me');
      this.flood(c, s);
      for (const a of g.arms) this.arm(c, a, true);
      this.signs(c);
      c.restore();
    }
    hole(c, h) {
      const t = this.time,
        x = Math.round(h.x),
        y = Math.round(h.y);
      if (h.zone > 5) {
        // broken helm or gun
        c.fillStyle = '#1d1028';
        for (const [a, b, w, k] of [[-8, 2, 7, 3], [1, 4, 9, 3], [-3, -2, 3, 8]]) c.fillRect(x + a, y + b, w, k);
        c.fillStyle = '#d89850';
        for (const [a, b, w] of [[-7, 3, 5], [2, 5, 7], [-2, -1, 1]]) c.fillRect(x + a, y + b, w, 1);
        return void (t * 3 % 2 < 1 && this.sign(c, x, y - 18));
      }
      c.fillStyle = '#d89850';
      c.fillRect(x - 5, y - 3, 11, 8);
      c.fillRect(x - 3, y - 5, 7, 12);
      c.fillStyle = h.wet ? '#0b4a70' : '#1a0f1c';
      c.fillRect(x - 4, y - 2, 9, 6);
      c.fillRect(x - 2, y - 4, 5, 10);
      if (h.wet) {
        const w = this.g.water[h.zone],
          floor = FLOOR[rooms[h.zone].level] - w * 20;
        for (let i = 0; i < 12; i++) {
          const u = (i / 12 + t * 2.6) % 1,
            q = y + u * u * 16;
          if (q > floor) continue;
          c.fillStyle = i % 3 ? '#7ad8e8' : '#e8ffff';
          c.fillRect(Math.round(x + (i % 2 ? 1 : -1) * u * 7), Math.round(q), 2, 3);
        }
      }
      // planks already nailed on
      for (let i = 0; i < Math.floor(h.fix * 4); i++) (c.fillStyle = '#1d1028'), c.fillRect(x - 7, y - 5 + i * 3, 14, 3), (c.fillStyle = '#ffd08a'), c.fillRect(x - 6, y - 5 + i * 3, 12, 2);
    }
    gun(c, q) {
      const room = q.level === 1,
        x = room ? 68 : q.x + 1,
        y = FLOOR[q.level];
      const works = this.g.works(q);
      const back = Math.round(q.kick * 5);
      c.save();
      c.translate(x - back, y - 9);
      c.rotate(-clamp(q.aim, -0.2, 1.25));
      c.globalAlpha = 1;
      c.drawImage(this.barrel.canvas, -5, -Math.round(this.barrel.h / 2));
      if (q.load >= 1 && works) (c.fillStyle = this.time * 5 % 2 < 1 ? '#ffd75e' : '#ff8a2e'), c.fillRect(-3, -6, 2, 2);
      c.restore();
      c.drawImage(art.carriage.canvas, x - 8 - back, y - 6);
      if (q.load < 1) {
        c.fillStyle = '#1d1028';
        c.fillRect(x - 11, y - 20, 18, 4);
        c.fillStyle = works ? '#ffcf57' : '#7a6a80';
        c.fillRect(x - 10, y - 19, Math.round(16 * q.load), 2);
      }
    }
    flood(c, s) {
      const g = this.g,
        t = this.time;
      g.water.forEach((v, i) => {
        if (v < 0.01) return;
        const r = rooms[i],
          x0 = r.x0 + 1,
          x1 = r.x1 - 1,
          floor = FLOOR[r.level],
          h = v * 21;
        for (let x = x0; x < x1; x += 1) {
          // the surface stays level while the ship leans
          const y = clamp(floor - h + (x - (x0 + x1) / 2) * -Math.tan(s.a) + Math.sin(x * 0.3 + t * 4) * 0.7, floor - 21, floor);
          c.fillStyle = 'rgba(38,150,196,0.62)';
          c.fillRect(x, Math.round(y), 1, Math.ceil(floor - y));
          c.fillStyle = '#c4f8ff';
          if (floor - y > 1) c.fillRect(x, Math.round(y), 1, 1);
        }
      });
    }
    signs(c) {
      const g = this.g,
        t = this.time;
      // Where the next shots will land.
      const marks = [...g.foes.flatMap((f) => f.guns.map((q) => q.mark)), ...g.shots.filter((s) => s.side && !s.miss).map((s) => s.mark)].filter(Boolean);
      for (const m of marks) {
        const r = 13 - 5 * Math.min(1, m.t / 1.5) + Math.sin(t * 14);
        for (const [col, o] of [['#1d1028', 1], ['#ff4a3a', 0]]) {
          c.fillStyle = col;
          for (let a = 0; a < 4; a++) {
            const x = m.x + Math.cos(a * 1.571 + 0.785) * r,
              y = m.y + Math.sin(a * 1.571 + 0.785) * r;
            c.fillRect(Math.round(x - 3 - o), Math.round(y - 1 - o + (Math.sin(a * 1.571 + 0.785) > 0 ? 2 : -2)), 6 + o * 2, 2 + o * 2);
            c.fillRect(Math.round(x - 1 - o + (Math.cos(a * 1.571 + 0.785) > 0 ? 3 : -3)), Math.round(y - 3 - o), 2 + o * 2, 6 + o * 2);
          }
          c.fillRect(Math.round(m.x - 1 - o), Math.round(m.y - 1 - o), 3 + o * 2, 3 + o * 2);
        }
      }
      if (g.status !== 'play') return;
      // What the captain is about to do, over the hat.
      const k = g.context(),
        p = g.me;
      if (!k || k.type === 'swing') return;
      const y = Math.round(p.y - 34 + Math.sin(t * 4)),
        name = { fix: 'fix', douse: 'pump', pump: 'pump', helm: 'turn', rope: 'boat', gun: g.kind }[k.type];
      const x = Math.round(p.x - 6);
      c.fillStyle = '#1d1028';
      c.fillRect(x - 2, y - 2, 16, 16);
      c.fillStyle = '#fff0cc';
      c.fillRect(x - 1, y - 1, 14, 14);
      c.drawImage(art.icons[name].canvas, x, y);
      if (k.done !== null && k.type !== 'gun') {
        c.fillStyle = '#1d1028';
        c.fillRect(x - 3, y + 13, 18, 5);
        c.fillStyle = '#7af0a0';
        c.fillRect(x - 2, y + 14, Math.round(16 * clamp(k.done, 0, 1)), 3);
      }
    }
    foe(c, f) {
      const g = this.g,
        t = this.time,
        see = g.shown(f);
      if (f.gone && f.sinking > 7) return;
      c.save();
      c.translate(f.x, f.y);
      c.rotate(f.a);
      c.globalAlpha = f.fog ? clamp(see, 0.1, 1) : 1;
      if (f.low) this.put(c, art.sub);
      else if (f.beast) this.put(c, art.kraken[f.state === 'dizzy' || f.gone ? 1 : 0]);
      else {
        const e = art.enemies[f.id];
        this.put(c, e.masts);
        if (f.sail > 0) this.put(c, f.sail < f.d.sail * 0.5 ? e.rags : e.sails);
        // heads along the rail: as many as are left to fight
        const n = Math.ceil((f.crew / f.d.crew) * (f.id === 'flag' ? 8 : 5));
        for (let i = 0; i < n && !f.gone; i++) c.drawImage(art.people.pirate.stand.canvas, 0, 0, 12, 11, Math.round(-f.len * 0.36 + i * 11 + Math.sin(t * 3 + i * 2)), Math.round(-32 + Math.abs(Math.sin(t * 4 + i)) * -1.5), 12, 11);
        this.put(c, e.hull);
        if (f.plated) this.put(c, e.armour);
        for (const q of f.guns) {
          if (f.plated || q.gone || q.mark) c.drawImage(art.ports[q.gone ? 'gone' : q.open > 0.3 ? 'open' : 'shut'].canvas, Math.round(q.x - 8), Math.round(q.y - 6));
          else (c.fillStyle = '#0a0610'), c.fillRect(q.x - 6, q.y - 4, 11, 8), (c.fillStyle = '#6a7390'), c.fillRect(q.x - 10, q.y - 1, 9, 3);
        }
        // wounds
        const hurt = Math.floor((1 - Math.max(0, f.hull) / f.max) * 7);
        for (let i = 0; i < hurt; i++) {
          const x = Math.round(Math.sin(i * 5.3 + 1) * f.len * 0.38),
            y = -14 + ((i * 7) % 16);
          c.fillStyle = '#0a0610';
          c.fillRect(x - 3, y, 7, 5);
          c.fillRect(x - 1, y - 2, 4, 9);
          c.fillStyle = '#ff8a3a';
          if (i % 2) c.fillRect(x - 1, y + 1, 2, 2);
        }
        if (f.gone && f.taken) (c.fillStyle = '#fff'), c.fillRect(-8, -112 + Math.sin(t * 5), 18, 11);
      }
      if (f.flash > 0) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.6;
        if (f.low) this.put(c, art.sub);
        else if (f.beast) this.put(c, art.kraken[0]);
        else this.put(c, art.enemies[f.id].hull);
      }
      c.restore();
      if (f.burn > 0 && !f.gone) this.flame(c, f.x, f.y - 20, 0.7, Math.round(f.len / 14));
      if (f.state === 'warn' && !f.gone) this.sign(c, f.x - f.len / 2 - 4, f.y - 60, t * 7 % 2 < 1);
      if (f.state === 'dizzy') for (let i = 0; i < 4; i++) (c.fillStyle = '#ffe07a'), c.fillRect(Math.round(f.x + Math.cos(t * 4 + i * 1.57) * 34), Math.round(f.y - 52 + Math.sin(t * 4 + i * 1.57) * 5), 3, 3);
    }
    boat(c, b) {
      const g = this.g,
        t = this.time;
      if (b.state === 'done') {
        // hoisted up beside our bow
        const p = g.out(g.ship, 118, -14);
        return this.put(c, art.lifeboat, p.x, p.y);
      }
      if (b.x < -170) return;
      const y = g.sea(b.x);
      c.save();
      c.translate(Math.round(b.x), Math.round(y - 1));
      c.rotate(Math.sin(t * 1.4) * 0.07);
      this.put(c, art.lifeboat);
      c.restore();
      if (b.state === 'near' || b.state === 'come') {
        const e = Math.round(y - 40 + Math.sin(t * 5) * 2);
        c.fillStyle = '#1d1028';
        c.fillRect(Math.round(b.x) - 6, e - 1, 12, 7);
        c.fillStyle = '#7af0a0';
        for (let i = 0; i < 5; i++) c.fillRect(Math.round(b.x) - 5 + i, e + i, 10 - i * 2, 1);
      }
      if (b.pull > 0) {
        const p = g.out(g.ship, 84, -36);
        c.fillStyle = '#f3dcb4';
        for (let u = 0; u < 1; u += 0.04) c.fillRect(Math.round(p.x + (b.x - p.x) * u), Math.round(p.y + (y - 10 - p.y) * u + Math.sin(u * Math.PI) * 5 * (1 - b.pull)), 2, 1);
      }
    }
    shot(c, s) {
      const x = Math.round(s.x),
        y = Math.round(s.y),
        t = this.time;
      if (s.kind === 'torp') {
        c.fillStyle = '#101624';
        c.fillRect(x - 9, y - 3, 19, 7);
        c.fillStyle = '#b8d4d4';
        c.fillRect(x - 8, y - 2, 16, 2);
        c.fillStyle = '#ff5a4e';
        c.fillRect(x - 9, y - 2, 4, 5);
        return void (t * 6 % 2 < 1 && this.sign(c, x, y - 34));
      }
      if (s.kind === 'chain') {
        const a = s.t * 12;
        for (const k of [-1, 1]) (c.fillStyle = '#1d1028'), c.fillRect(Math.round(x + Math.cos(a) * 6 * k - 3), Math.round(y + Math.sin(a) * 6 * k - 3), 6, 6), (c.fillStyle = '#8c96b0'), c.fillRect(Math.round(x + Math.cos(a) * 6 * k - 2), Math.round(y + Math.sin(a) * 6 * k - 2), 3, 3);
        for (let k = -4; k < 5; k += 2) (c.fillStyle = '#e8eef8'), c.fillRect(Math.round(x + Math.cos(a) * k), Math.round(y + Math.sin(a) * k), 1, 1);
        return;
      }
      const r = s.kind === 'grape' ? 1 : 3;
      if (r > 1) {
        // a short trail, so that the arc can be read
        c.fillStyle = s.side ? 'rgba(255,120,90,0.55)' : 'rgba(255,244,214,0.6)';
        for (let k = 1; k < 7; k++) c.fillRect(Math.round(s.x - s.vx * k * 0.018), Math.round(s.y - (s.vy - GRAVITY * k * 0.009) * k * 0.018), k < 3 ? 3 : 2, k < 3 ? 3 : 2);
      }
      c.fillStyle = '#120e1c';
      c.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
      c.fillStyle = s.kind === 'fire' ? '#ff8a2e' : s.side ? '#c8504a' : '#7c88a4';
      c.fillRect(x - r + 1, y - r + 1, Math.max(1, r * 2 - 2), Math.max(1, r * 2 - 2));
      if (r > 1) (c.fillStyle = '#fff'), c.fillRect(x - 1, y - 2, 1, 1);
    }
    particles(c) {
      for (const b of this.bits) {
        const k = b.t / b.life;
        c.globalAlpha = b.puff ? (1 - k) * 0.75 : k > 0.7 ? (1 - k) / 0.3 : 1;
        c.fillStyle = b.color;
        const s = Math.max(1, Math.round(b.puff ? b.size * (0.6 + k) : b.size));
        c.fillRect(Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
      }
      c.globalAlpha = 1;
    }
    // The arc of the gun in hand, bent by the wind and shaken by the swell.
    aim(c) {
      const g = this.g,
        q = g.gunAt(g.me);
      if (!q || g.status !== 'play' || g.me.stun > 0) return;
      const m = g.out(g.ship, q.mx, q.my),
        e = q.aim - g.ship.a,
        ready = q.load >= 1 && g.works(q);
      const full = Math.max(1.2, (2 * Math.sin(e) * POWER) / GRAVITY + 0.4),
        far = (g.fit.lamp ? 1 : g.level.arc) * full;
      for (let i = 1; i < 60; i++) {
        const t = i * 0.075 - (ready ? (this.time * 0.9) % 0.075 : 0);
        if (t > far || t < 0) continue;
        const x = m.x + Math.cos(e) * POWER * t + (g.wind * t * t) / 2,
          y = m.y - Math.sin(e) * POWER * t + (GRAVITY * t * t) / 2;
        if (y > g.sea(x) + 2) break;
        const r = i % 2 ? 2 : 1;
        c.fillStyle = '#1d1028';
        c.fillRect(Math.round(x - 1), Math.round(y - 1), r + 2, r + 2);
        c.fillStyle = ready ? '#ffe9a0' : '#cdbfd8';
        c.fillRect(Math.round(x), Math.round(y), r, r);
      }
    }
    fog(c, x0, x1) {
      const t = this.time;
      for (let i = 0; i < 9; i++) {
        const y = -78 + i * 11,
          d = Math.sin(t * 0.3 + i * 1.7) * 26;
        c.fillStyle = `rgba(196,220,210,${this.g.fit.lamp ? 0.07 : 0.13})`;
        for (let x = Math.max(70, x0); x < x1; x += 4) {
          c.globalAlpha = clamp((x - 70) / 90, 0, 1); // thin round our own ship
          c.fillRect(x, Math.round(y + Math.sin((x + d) * 0.045 + i) * 6), 4, 15);
        }
      }
      c.globalAlpha = 1;
    }
    inkblot(c) {
      const k = Math.min(1, this.g.ink);
      c.fillStyle = `rgba(20,10,32,${0.9 * k})`;
      for (let i = 0; i < 16; i++) {
        const x = 130 + ((i * 53) % 210),
          y = -96 + ((i * 37) % 92),
          r = 12 + ((i * 7) % 16);
        for (let d = -r; d < r; d += 3) c.fillRect(Math.round(x - Math.sqrt(r * r - d * d)), y + d, Math.round(2 * Math.sqrt(r * r - d * d)), 3);
        c.fillRect(x, y, 4, r + 14 + Math.round((5 - this.g.ink) * 6));
      }
    }
    rain(c, x0, x1, high) {
      c.fillStyle = 'rgba(190,214,236,0.34)';
      const t = this.time;
      for (let i = 0; i < 90; i++) {
        const x = x0 + ((i * 47 + t * 60) % (x1 - x0)),
          y = -high + ((i * 83 + t * 330) % (high + 40));
        c.fillRect(Math.round(x), Math.round(y), 1, 7);
      }
    }
  }
  window.SeaView = View;
})();
