'use strict';
// Draws a siege in small pixels, back to front. Knows the rules only by reading them.
(() => {
  const A = window.IslandArt, { TW, TH } = A, { towers, ships, N } = window.Island;
  const seas = {
    day: ['#0b4a8c', '#0f5a9d', '#176fae', '#4fb0d0'],
    coral: ['#0c5a92', '#1170a4', '#1c8ab6', '#74d0dc'],
    mist: ['#3d6580', '#4a748d', '#5b879d', '#8fb4c0'],
    dusk: ['#3a2f66', '#4d3a74', '#6f4a7c', '#e08a62'],
    night: ['#0f2b60', '#143670', '#1d4684', '#7aa8da'],
    storm: ['#16324e', '#1d3e5b', '#27506d', '#6a93a8'],
  };
  const moods = {
    day: [],
    coral: [],
    mist: ['#b9c9cf', 'multiply'],
    dusk: ['#ffc09a', 'multiply'],
    night: ['#a3b2e4', 'multiply'],
    storm: ['#93a4bc', 'multiply'],
  };
  const skies = ['day', 'day', 'mist', 'day', 'coral', 'day', 'dusk', 'night'];
  const glyph = { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 3, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], '+': [0, 2, 7, 2, 0], '-': [0, 0, 7, 0, 0] };
  const PI2 = 6.28318;
  const rand = (a, b) => a + Math.random() * (b - a);

  class IslandView {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.calm = calm;
      this.c = canvas.getContext('2d');
      this.cam = { x: 0, y: 0 };
      this.zoom = 0;
      this.t = 0;
      this.pointer = null; // where the player aims, in tiles
      this.picked = null;
      this.ring = null; // { x, y, r, min, color }
      addEventListener('resize', () => this.resize());
    }
    load(game) {
      this.game = game;
      this.land = A.land(game.grid);
      this.sky = game.endless ? 'storm' : skies[game.index];
      this.sea = (IslandView.seas ??= {})[this.sky] ??= A.sea(seas[this.sky]);
      this.bits = [];
      this.words = [];
      this.fx = [];
      this.kick = new WeakMap();
      this.lift = new WeakMap(); // how high each walker stands
      this.shake = this.flash = this.rain = 0;
      this.shown = game.water;
      this.routes = null;
      this.plants = [];
      let sy = 0, n = 0, wide = [99, -99], tall = [99, -99];
      game.grid.forEach((row, y) => [...row].forEach((c, x) => {
        const q = A.hash(x, y, 3);
        if (c === 'y') this.plants.push({ x, y, palm: A.palms[Math.floor(q * 4)], s: q * 9 });
        else if (c === 'g' && q < 0.34) this.plants.push({ x: x + q - 0.2, y: y + A.hash(x, y, 4) * 0.4 - 0.2, bush: A.bushes[Math.floor(q * 14)] });
        else if (c === '.' && q < 0.1) this.plants.push({ x, y, palm: A.palms[Math.floor(q * 40)], s: q * 9 });
        if (!'-wWr,'.includes(c)) {
          (sy += x + y), n++;
          wide = [Math.min(wide[0], x - y), Math.max(wide[1], x - y)], (tall = [Math.min(tall[0], x + y), Math.max(tall[1], x + y)]);
        }
      }));
      this.focus = { x: this.land.ox + ((wide[0] + wide[1]) / 2) * TW, y: this.land.oy + (sy / n) * TH };
      this.span = [(wide[1] - wide[0] + 2) * TW, (tall[1] - tall[0]) * TH + 170];
      this.zoom = 0;
      this.resize(true);
    }
    resize(center) {
      if (!this.land) return;
      const d = devicePixelRatio || 1, w = innerWidth * d, h = innerHeight * d;
      const mid = center || !this.w ? this.focus : { x: this.cam.x + this.w / 2, y: this.cam.y + this.h / 2 };
      // Whole pixels where they fit; a small window on a coarse screen gets one and a half.
      const fit = Math.max(Math.min(w / 390, h / 330), Math.min(w / (this.span[0] * 0.88), h / this.span[1]));
      this.base = Math.floor(fit + 0.25) || 1;
      if (this.base === 1 && fit > 1.3) this.base = 1.5;
      this.k = Math.max(1, this.base + this.zoom);
      this.w = Math.ceil(w / this.k);
      this.h = Math.ceil(h / this.k);
      this.canvas.width = this.w;
      this.canvas.height = this.h;
      this.canvas.style.width = (this.w * this.k) / d + 'px';
      this.canvas.style.height = (this.h * this.k) / d + 'px';
      this.css = this.k / d;
      this.cam = { x: mid.x - this.w / 2, y: mid.y - this.h / 2 - (center ? 6 : 0) };
      this.clamp();
    }
    clamp() {
      const fit = (v, size, view, a, b) => (size - a - b <= view ? (a + size - b - view) / 2 : Math.min(Math.max(v, a), size - b - view));
      this.cam.x = Math.round(fit(this.cam.x, this.land.W, this.w, 20, 20));
      this.cam.y = Math.round(fit(this.cam.y, this.land.H, this.h, -30, -40));
    }
    pan(dx, dy) {
      this.cam.x -= dx / this.css;
      this.cam.y -= dy / this.css;
      this.clamp();
    }
    get wide() {
      return this.land.W - 40 > this.w || this.land.H + 70 > this.h;
    }
    // A finer or coarser look; keeps the middle where it is.
    look(step) {
      const least = -Math.max(0, this.base - Math.max(1, Math.floor((innerWidth * devicePixelRatio) / 600)));
      const z = Math.min(2, Math.max(least, this.zoom + step));
      if (z === this.zoom) return false;
      this.zoom = z;
      this.resize();
      return true;
    }
    at(x, y, z = 0) {
      return [Math.round(this.land.ox + (x - y) * TW - this.cam.x), Math.round(this.land.oy + (x + y) * TH - z - this.cam.y)];
    }
    // Screen position in css pixels, for menus.
    place(x, y, z = 0) {
      return this.at(x, y, z).map((v) => v * this.css);
    }
    ground(x, y) {
      return this.land.height(x, y);
    }
    // The spot of land or sea under a css point.
    pick(px, py) {
      const sx = px / this.css + this.cam.x - this.land.ox, sy = py / this.css + this.cam.y - this.land.oy;
      for (let z = 28; z >= 0; z--) {
        const a = sx / TW, b = (sy + z) / TH, x = (a + b) / 2, y = (b - a) / 2;
        if (!z || this.ground(x, y) >= z) return { x, y };
      }
    }
    spot(px, py) {
      let best = null, least = Math.max(15, 22 / this.css);
      for (const s of this.game.spots) {
        const [x, y] = this.at(s.x, s.y, this.ground(s.x, s.y)), dx = px / this.css - x, dy = py / this.css - y;
        // A tower may be touched anywhere up its height.
        const up = s.tower ? Math.max(0, Math.min(-dy, A.towers[s.tower.kind][s.tower.step].top)) : 0;
        const d = Math.hypot(dx, (dy + up) * 1.4);
        if (d < least) (least = d), (best = s);
      }
      return best;
    }

    // ---------- events ----------
    puff(x, y, z, n, o = {}) {
      const px = this.land.ox + (x - y) * TW, py = this.land.oy + (x + y) * TH - z;
      if (this.calm) n = Math.ceil(n / 2);
      for (let i = 0; i < n && this.bits.length < 500; i++) {
        const a = rand(0, PI2), v = rand(0.2, 1) * (o.speed ?? 30);
        this.bits.push({ x: px + rand(-1, 1) * (o.wide ?? 2), y: py + rand(-1, 1) * (o.wide ?? 2) * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - (o.up ?? 20) * rand(0.4, 1), g: o.g ?? 90, t: rand(0.5, 1) * (o.t ?? 0.6), life: o.t ?? 0.6, c: o.c[Math.floor(Math.random() * o.c.length)], s: o.s ?? 1, grow: o.grow ?? 0 });
      }
    }
    say(x, y, z, text, c = '#ffe27a') {
      this.words.push({ x: this.land.ox + (x - y) * TW, y: this.land.oy + (x + y) * TH - z, text: String(text), c, t: 0 });
    }
    jolt(n) {
      if (!this.calm) this.shake = Math.max(this.shake, n);
    }
    hear(name, d) {
      const g = this.game, white = ['#ffffff', '#c9f6f2', '#7fd8e0'], smoke = ['#d9d2cc', '#b4aca8', '#8d8688'], fire = ['#fff3a6', '#ffc13e', '#ff8a2e', '#e4472a'];
      if (name === 'sink') {
        this.puff(d.x, d.y, 4, d.boss ? 70 : 22, { c: white, speed: d.boss ? 90 : 46, up: 46, t: 0.9, wide: 8 });
        this.puff(d.x, d.y, 10, d.boss ? 60 : 14, { c: ['#8f5a34', '#6f4128', '#cf2f33', '#b07a45'], speed: 60, up: 60, t: 1, s: 2 });
        this.fx.push({ kind: 'wreck', ship: d.kind, x: d.x, y: d.y, dir: d.dir, t: 0, last: d.boss ? 3 : 1.5 });
        this.say(d.x, d.y, 26, '+' + d.pay);
        this.jolt(d.boss ? 9 : 1.5);
        if (d.boss) this.flash = 0.5;
      } else if (name === 'fall') {
        const z = this.ground(d.x, d.y);
        if (d.drowned) this.puff(d.x, d.y, 0, 14, { c: white, speed: 26, up: 40, t: 0.7 });
        else this.puff(d.x, d.y, z + 5, 7, { c: ['#f3ead2', '#d4353a', '#8d8688'], speed: 24, up: 26, t: 0.4 });
        if (d.pay > 4) this.say(d.x, d.y, z + 14, '+' + d.pay);
        else this.puff(d.x, d.y, z + 9, 2, { c: ['#ffd84f'], speed: 6, up: 44, t: 0.5, s: 2 });
      } else if (name === 'burst') {
        const wet = this.ground(d.tx, d.ty) < 1 && g.wet(Math.round(d.tx), Math.round(d.ty)), z = this.ground(d.tx, d.ty), n = d.big ? 26 : 12;
        this.puff(d.tx, d.ty, z, n, wet ? { c: white, speed: d.big ? 44 : 26, up: d.big ? 80 : 54, t: 0.7, g: 150 } : { c: fire, speed: d.big ? 60 : 38, up: 30, t: 0.4 });
        this.puff(d.tx, d.ty, z + 3, n / 2, { c: smoke, speed: 16, up: 16, g: -12, t: 0.9, s: 2 });
        this.fx.push({ kind: 'ring', x: d.tx, y: d.ty, z, r: d.blast, t: 0, last: 0.22 });
        if (d.big) this.jolt(1.5);
      } else if (name === 'boom' || name === 'herofire') {
        const hero = name === 'herofire', at = hero ? this.muzzle() : { x: d.x, y: d.y, z: this.ground(d.x, d.y) + A.towers.cannon[d.step].top, a: d.aim };
        this.kick.set(hero ? this : d, this.t);
        const x = at.x + Math.cos(at.a) * 0.4, y = at.y + Math.sin(at.a) * 0.4;
        this.puff(x, y, at.z, 6, { c: smoke, speed: 18, up: 8, g: -14, t: 0.6, s: 2 });
        this.puff(x, y, at.z, 4, { c: fire, speed: 26, up: 4, g: 0, t: 0.16 });
      } else if (name === 'bolt' || name === 'pour') this.kick.set(d, this.t);
      else if (name === 'hit') this.puff(d.x, d.y, (d.ship ? 9 : this.ground(d.x, d.y) + 6), 4, { c: ['#ffffff', '#ffe27a'], speed: 30, up: 6, t: 0.2 });
      else if (name === 'strand') this.puff(d.x, d.y, 1, 14, { c: ['#cfae74', '#a98757', '#ffffff'], speed: 34, up: 24, wide: 9 }), this.jolt(1);
      else if (name === 'landing') this.puff(d.x, d.y, 1, 10, { c: white, speed: 26, up: 22, wide: 7 });
      else if (name === 'build' || name === 'upgrade' || name === 'sell') {
        const z = this.ground(d.x, d.y);
        this.puff(d.x, d.y, z + 4, name === 'sell' ? 14 : 20, { c: name === 'upgrade' ? ['#ffe27a', '#ffffff', '#f2c14a'] : smoke, speed: 34, up: 24, t: 0.6, g: 20, s: 2, wide: 9 });
        this.kick.set(d.tower || d, this.t);
      } else if (name === 'blast') {
        this.puff(d.x, d.y, 8, 40, { c: fire, speed: 70, up: 50, t: 0.7, s: 2 });
        this.fx.push({ kind: 'ring', x: d.x, y: d.y, z: 4, r: 2.1, t: 0, last: 0.35 });
        this.jolt(5);
      } else if (name === 'wound') {
        this.puff(g.keep.x + 1.2, g.keep.y + 1.2, 26, 10, { c: ['#a39a9c', '#8b8288', '#ffb08a'], speed: 40, up: 30 });
        this.hurt = 0.35;
        this.jolt(3);
      } else if (name === 'storm') {
        this.rain = 2.6;
        this.flash = 0.7;
        this.jolt(5);
        for (const f of d.near.slice(0, 7)) this.fx.push({ kind: 'bolt', x: f.x, y: f.y, t: -Math.random() * 0.35, last: 0.3, s: Math.random() * 99 });
        if (!d.near.length) this.fx.push({ kind: 'bolt', x: d.x, y: d.y, t: 0, last: 0.3, s: 7 });
      } else if (name === 'moon') this.moonlit = 1.6;
      else if (name === 'tide') this.routes = null;
      else if (name === 'tentacle') {
        d.to.tower.grip = true;
        this.puff(d.to.x, d.to.y, this.ground(d.to.x, d.to.y), 10, { c: ['#6d3a8c', '#ffffff', '#7fd8e0'], speed: 30, up: 40 });
      } else if (name === 'broadside') {
        d.to.tower.grip = false;
        this.puff(d.from.x, d.from.y, 10, 9, { c: smoke, speed: 26, up: 8, g: -10, t: 0.8, s: 2 });
        this.puff(d.to.x, d.to.y, this.ground(d.to.x, d.to.y) + 14, 14, { c: fire, speed: 40, up: 30 });
      } else if (name === 'gulp') this.puff(d.t.x, d.t.y, 2, 40, { c: white, speed: 60, up: 70, t: 0.9 });
      else if (name === 'freeze') for (const f of d.list) f.iced = 1.7;
      else if (name === 'toll') this.fx.push({ kind: 'ring', x: d.x, y: d.y, z: this.ground(d.x, d.y), r: g.stats(d).range, t: 0, last: 0.7, c: '#ffe27a' });
      else if (name === 'tax') this.say(d.x, d.y, 50, '+' + g.stats(d).tax);
      else if (name === 'haunt') this.puff(d.x, d.y, 14, 40, { c: ['#9fe8dc', '#5fb7b4', '#eafffb'], speed: 40, up: 20, g: -10, t: 1.2, s: 2, wide: 18 });
      else if (name === 'fire') this.puff(d.tx, d.ty, this.ground(d.tx, d.ty), 12, { c: fire, speed: 30, up: 30 });
      else if (name === 'early' || name === 'wage') this.say(g.keep.x, g.keep.y, 84, '+' + d);
    }
    muzzle() {
      const { keep } = this.game, p = this.pointer || { x: keep.x + 3, y: keep.y + 3 };
      return { x: keep.x - 0.28, y: keep.y - 0.28, z: 71, a: Math.atan2(p.y - keep.y, p.x - keep.x) };
    }

    // ---------- small pens ----------
    dot(x, y, c, w = 1, h = w) {
      this.c.fillStyle = c;
      this.c.fillRect(Math.round(x), Math.round(y), w, h);
    }
    line(x0, y0, x1, y1, c, w = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      this.c.fillStyle = c;
      for (let i = 0; i <= n; i++) this.c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - (w >> 1)), Math.round(y0 + ((y1 - y0) * i) / n - (w >> 1)), w, w);
    }
    circle(x, y, r, z, c, { gap = 0, spin = 0, w = 1 } = {}) {
      const [px, py] = this.at(x, y, z), rx = r * TW * 1.414, ry = rx / 2, n = Math.ceil(rx * 5);
      this.c.fillStyle = c;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI2;
        if (gap && ((a + spin) * r * 5) % 2 > 1) continue;
        this.c.fillRect(Math.round(px + Math.cos(a) * rx), Math.round(py + Math.sin(a) * ry), w, w);
      }
    }
    text(s, x, y, c) {
      x -= s.length * 2;
      for (const pass of [0, 1]) {
        this.c.fillStyle = pass ? c : '#1a1424';
        [...s].forEach((ch, i) => glyph[ch]?.forEach((bits, r) => {
          for (let b = 0; b < 3; b++) if (bits & (4 >> b)) this.c.fillRect(Math.round(x + i * 4 + b) + (pass ? 0 : -1), Math.round(y + r) + (pass ? 0 : -1), pass ? 1 : 3, pass ? 1 : 3);
        }));
      }
    }
    pic(s, x, y, alpha = 1, white) {
      if (alpha < 1) this.c.globalAlpha = alpha;
      this.c.drawImage(white ? A.white(s.img) : s.img, Math.round(x - s.ox), Math.round(y - s.oy));
      if (alpha < 1) this.c.globalAlpha = 1;
    }

    // ---------- the frame ----------
    draw(dt) {
      const g = this.game, c = this.c, L = this.land;
      this.t += dt;
      const t = this.t, still = { ...this.cam };
      if (this.shake > 0.1) {
        this.cam.x += rand(-1, 1) * this.shake;
        this.cam.y += rand(-1, 1) * this.shake;
        this.shake *= Math.exp(-dt * 9);
      }
      const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
      this.cam = { x: cx, y: cy };
      // sea
      const S = A.SEA, tile = this.sea[Math.floor(t * 5) % 8], ox = -((((cx + Math.floor(t * 3)) % S) + S) % S), oy = -(((cy % S) + S) % S);
      for (let y = oy; y < this.h; y += S) for (let x = ox; x < this.w; x += S) c.drawImage(tile, x, y);
      this.shown += (g.water - this.shown) * Math.min(1, dt * 4);
      const level = Math.min(L.LEVELS, Math.max(0, this.shown * L.LEVELS + (g.water % 1 ? 0 : Math.sin(t * 1.3) * 0.35)));
      c.drawImage(L.shores[Math.round(level)], -cx, -cy);
      this.currents(t);
      for (const s of g.spots) if (s.sea) this.swirl(s, t);

      // everything that stands, by rows from the back
      const rows = [];
      const put = (x, y, draw) => {
        const d = Math.max(0, Math.min(N * 2, Math.round(x + y)));
        (rows[d] ??= []).push([x + y, draw]);
      };
      put(g.keep.x, g.keep.y, () => this.fort(t));
      for (const p of this.plants) put(p.x, p.y, () => {
        const [x, y] = this.at(p.x, p.y, this.ground(p.x, p.y)), s = p.bush || p.palm[this.rain > 0 ? 2 : Math.round(Math.sin(t * 1.4 + p.s) * 0.7 + 1)];
        this.pic(s, x, y);
      });
      for (const s of g.spots) put(s.x, s.y, () => this.stand(s, t));
      for (const p of g.pools) put(p.x, p.y - 0.4, () => this.pool(p, t));
      for (const f of g.foes) put(f.x, f.y, () => (f.ship ? this.vessel(f, t, dt) : this.walker(f, f.kind, t, dt)));
      for (const m of g.men) put(m.x, m.y, () => this.walker(m, m.knight ? 'knight' : m.bow ? 'hunter' : 'militia', t, dt));
      for (const f of this.fx) if (f.kind === 'wreck') put(f.x, f.y, () => {
        const [x, y] = this.at(f.x, f.y), s = A.ship(f.ship, f.dir + f.t * 0.5), k = f.t / f.last, cut = Math.max(0, Math.round(s.oy + 6 - k * s.h));
        if (cut > 1) c.globalAlpha = 1 - k * 0.7, c.drawImage(s.img, 0, 0, s.img.width, cut, x - s.ox, y - cut + 6, s.img.width, cut), (c.globalAlpha = 1);
        if (Math.random() < 0.4) this.puff(f.x, f.y, 0, 1, { c: ['#ffffff', '#c9f6f2'], speed: 20, up: 14, wide: 12 });
      });
      for (let d = 0; d <= N * 2; d++) {
        const s = L.strips[d];
        if (s) c.drawImage(s.img, s.x - cx, s.y - cy);
        if (rows[d]) for (const [, draw] of rows[d].sort((a, b) => a[0] - b[0])) draw();
      }

      this.shots(t);
      this.effects(dt);
      // weather and light
      const [tint, how] = moods[this.sky];
      if (tint) {
        c.globalCompositeOperation = how;
        c.fillStyle = tint;
        c.fillRect(0, 0, this.w, this.h);
        c.globalCompositeOperation = 'source-over';
      }
      this.lights(t);
      this.weather(dt, t);
      this.marks(t);
      this.cam = still;
    }

    currents(t) {
      const g = this.game;
      if (!this.routes) this.routes = g.lanes.map((l, i) => {
        const r = g.route(i), [x, y] = l.from, out = [x === 0 ? -5 : x === N - 1 ? 5 : 0, y === 0 ? -5 : y === N - 1 ? 5 : 0];
        const path = [[x + out[0], y + out[1]], ...r.sea], pts = [];
        for (let i = 1; i < path.length; i++) {
          const [a, b] = path[i - 1], [u, v] = path[i], n = Math.max(1, Math.round(Math.hypot(u - a, v - b) * 4));
          for (let k = 0; k < n; k++) pts.push([a + ((u - a) * k) / n, b + ((v - b) * k) / n, Math.atan2((u - a + v - b) / 2, u - a - v + b)]);
        }
        return { pts, land: r.land };
      });
      const next = new Set([...g.plan(g.wave).map((p) => p.lane), ...g.queue.map((q) => q.lane)]);
      const c = this.c;
      this.routes.forEach((r, i) => {
        const busy = next.has(i);
        c.globalAlpha = busy ? 0.85 : 0.3;
        const phase = Math.floor(t * 8) % 5;
        r.pts.forEach(([x, y, a], k) => {
          if (k % 5 !== phase) return;
          const [px, py] = this.at(x, y), ca = Math.cos(a), sa = Math.sin(a);
          for (const s of [-1, 1]) for (let j = 0; j < (busy ? 6 : 4); j++) this.dot(px - ca * j - s * sa * j, py - (sa * j + s * -ca * j) * 0.8, j > 2 ? '#a8f0ee' : '#ffffff', busy ? 2 : 1);
        });
        const end = r.land[0];
        if (busy && end) {
          const [px, py] = this.at(...end, this.ground(...end)), b = 3 + (Math.floor(t * 3) % 2);
          for (const s of [-1, 1]) this.line(px - b * 2, py - b * s, px + b * 2, py + b * s, '#ff5a4a', 2);
        }
        c.globalAlpha = busy ? 0.5 : 0.2;
        r.land.forEach(([x, y], k) => {
          if (k && (k + Math.floor(t * 2)) % 3 === 0) {
            const [px, py] = this.at(x, y, this.ground(x, y));
            this.dot(px - 1, py, '#5a3a24', 3, 2);
          }
        });
      });
      c.globalAlpha = 1;
    }
    swirl(s, t) {
      if (!s.tower) return;
      const g = this.game, k = g.stats(s.tower), dryness = s.tower.dry, [x, y] = this.at(s.x, s.y), ice = s.tower.step === 3, c = this.c;
      if (dryness) return;
      c.globalAlpha = 0.85;
      for (let arm = 0; arm < 4; arm++) for (let i = 0; i < 26; i++) {
        const r = (i / 26) * k.range * 0.75, a = arm * 1.57 + i * 0.17 - t * (3.2 - i * 0.05), rx = r * TW * 1.414;
        this.dot(x + Math.cos(a) * rx, y + Math.sin(a) * rx * 0.5, i < 5 ? (s.tower.step === 2 ? '#1a1030' : '#083a6a') : ice ? (i % 3 ? '#cdf3ff' : '#ffffff') : i % 4 ? '#8fe6ea' : '#ffffff', i > 6 ? 3 : 1, 1);
      }
      c.globalAlpha = 1;
    }
    fort(t) {
      const g = this.game, [x, y] = this.at(g.keep.x, g.keep.y, 17);
      if (this.hurt > 0) this.hurt -= 1 / 60;
      this.pic(A.castle, x, y, 1, this.hurt > 0.28);
      // the player's own gun
      const m = this.muzzle(), [gx, gy] = this.at(m.x, m.y, m.z - 3), back = Math.max(0, 1 - (t - (this.kick.get(this) ?? -9)) * 6) * 3;
      const dx = Math.cos(m.a) - Math.sin(m.a), dy = (Math.cos(m.a) + Math.sin(m.a)) / 2, n = Math.hypot(dx, dy);
      const bx = gx - (dx / n) * back, by = gy - (dy / n) * back;
      this.dot(gx - 4, gy, '#6f4128', 9, 3);
      this.line(bx - (dx / n) * 4, by - (dy / n) * 4 - 1, bx + (dx / n) * 10, by + (dy / n) * 10 - 2, '#1a1424', 5);
      this.line(bx - (dx / n) * 4, by - (dy / n) * 4 - 1, bx + (dx / n) * 10, by + (dy / n) * 10 - 2, '#59606f', 3);
      this.line(bx - (dx / n) * 3, by - (dy / n) * 3 - 2, bx + (dx / n) * 9, by + (dy / n) * 9 - 3, '#aab4c4', 1);
      // flags
      for (const [u, v, z, w] of [[-0.62, -0.62, 68, 13], [-1.2, 1.2, 55, 9], [1.2, -1.2, 55, 9]]) {
        const [fx, fy] = this.at(g.keep.x + u, g.keep.y + v, z);
        this.line(fx, fy, fx, fy - 13, '#d8c9b0');
        this.dot(fx, fy - 14, '#f2c14a');
        for (let i = 1; i < w; i++) this.dot(fx + i, fy - 13 + Math.round(Math.sin(t * 6 - i * 0.6 + u) * i * 0.13), i % 5 === 2 && w > 10 ? '#8fa6ff' : '#2f57e0', 1, 6 - Math.floor(i / 5));
      }
      const low = 1 - g.castle / g.max;
      if (low > 0.4 && Math.random() < low * 0.3) this.puff(g.keep.x + rand(-1, 1), g.keep.y + rand(-1, 1), 45, 1, { c: ['#6d6470', '#4a4450', '#ff8a2e'], speed: 6, up: 26, g: -8, t: 1.4, s: 3 });
    }
    stand(s, t) {
      const g = this.game, z = this.ground(s.x, s.y), [x, y] = this.at(s.x, s.y, s.kind === 'r' ? Math.max(z, 8) : s.sea ? 0 : z), on = this.picked === s;
      if (!s.tower) {
        // An open plot: planks on a reef, buoys at sea, a stake on land.
        const pulse = on ? '#ffffff' : Math.sin(t * 3 + s.x) > 0 ? '#ffe27a' : '#e8b94a';
        if (s.sea) for (let i = 0; i < 4; i++) {
          const a = i * 1.57 + 0.78, b = Math.sin(t * 2 + i) > 0 ? 1 : 0;
          this.dot(x + Math.cos(a) * 13 - 1, y + Math.sin(a) * 7 - 2 + b, '#cf2f33', 3, 3);
          this.dot(x + Math.cos(a) * 13 - 1, y + Math.sin(a) * 7 - 3 + b, '#fff', 3, 1);
        }
        if (s.kind === 'r') this.deck(x, y);
        for (let i = 0; i < 4; i++) {
          const ex = [0, 1, 0, -1][i], ey = [-1, 0, 1, 0][i], qx = x + ex * 12, qy = y + ey * 6;
          for (let k = 0; k < 4; k++) this.dot(qx - ex * k + (ex ? 0 : k * 2), qy + (ex ? k : -ey * k), pulse, 2, 1), this.dot(qx - ex * k - (ex ? 0 : k * 2), qy - (ex ? k : ey * k), pulse, 2, 1);
        }
        return;
      }
      if (s.kind === 'r') this.deck(x, y);
      const w = s.tower, art = A.towers[w.kind][w.step], fresh = t - (this.kick.get(w) ?? -9), wake = w.stun > 0;
      this.pic(art, x, y + (s.sea ? 2 : 0), w.dry ? 0.6 : 1);
      this.gear(w, x, y - art.top, t, fresh);
      if (w.step && !s.sea) for (let i = 0; i < Math.min(2, w.step); i++) this.dot(x - 3 + i * 4, y + 9, w.step > 1 ? '#ffe27a' : '#ffffff', 3, 2);
      if (wake) {
        if (w.grip) for (let i = 0; i < 3; i++) {
          let px = x - 10 + i * 10, py = y + 6;
          for (let k = 0; k < 14; k++) {
            const nx = x - 10 + i * 10 + Math.sin(k * 0.4 + t * 3 + i * 2) * 5, ny = y + 6 - k * 2;
            this.line(px, py, nx, ny, k % 3 ? '#8d4fb0' : '#d79be8', k < 6 ? 4 : k < 10 ? 3 : 2);
            (px = nx), (py = ny);
          }
        }
        for (let i = 0; i < 3; i++) this.dot(x + Math.cos(t * 5 + i * 2.1) * 9, y - art.top - 6 + Math.sin(t * 5 + i * 2.1) * 3, '#ffe27a', 2);
      }
    }
    // Planks on posts, over a reef.
    deck(x, y) {
      for (const px of [-11, 0, 10]) this.dot(x + px, y + 1, '#4a2c1c', 2, px ? 7 : 11);
      for (let j = -6; j <= 6; j++) {
        const w = (7 - Math.abs(j)) * 2;
        this.dot(x - w, y + j, j % 2 ? '#8f5a34' : '#a87343', w * 2, 1);
        if (j >= 0) this.dot(x - w, y + j + 1, '#54301e', 2, 2), this.dot(x + w - 2, y + j + 1, '#54301e', 2, 2);
      }
    }
    // The moving part on top.
    gear(w, x, y, t, fresh) {
      const dx = Math.cos(w.aim) - Math.sin(w.aim), dy = (Math.cos(w.aim) + Math.sin(w.aim)) / 2, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
      if (w.kind === 'ballista') {
        const pull = Math.min(1, fresh * 1.6), big = w.step === 2 ? 1.35 : 1;
        const list = w.step === 3 ? [-3, 0, 3] : [0];
        this.line(x - ux * 6 * big, y - uy * 6 * big, x + ux * 8 * big, y + uy * 8 * big, '#54301e', 3);
        for (const o of list) {
          const px = x + ux * 5 * big - uy * o, py = y + uy * 5 * big + ux * o * 0.5 - (w.step === 3 ? 1 : 0);
          const ax = -uy * 8 * big, ay = ux * 5 * big;
          this.line(px, py, px + ax - ux * 3, py + ay - uy * 3, w.step === 2 ? '#aab4c4' : '#b07a45', 2);
          this.line(px, py, px - ax - ux * 3, py - ay - uy * 3, w.step === 2 ? '#aab4c4' : '#8f5a34', 2);
          const sx = x - ux * 5 * pull, sy = y - uy * 5 * pull;
          this.line(px + ax - ux * 3, py + ay - uy * 3, sx, sy, '#f3ead2');
          this.line(px - ax - ux * 3, py - ay - uy * 3, sx, sy, '#f3ead2');
          if (pull > 0.6) this.line(sx, sy, px + ux * 5, py + uy * 5, '#ffffff');
        }
      } else if (w.kind === 'cannon') {
        const back = Math.max(0, 1 - fresh * 6) * 3, list = w.step === 3 ? [-3, 3] : [0], up = w.step === 2 ? 9 : 1, reach = w.step === 2 ? 6 : 10, fat = w.step === 2 ? 7 : w.step === 1 ? 5 : 4;
        for (const o of list) {
          const px = x - ux * back - uy * o, py = y + 1 - uy * back + ux * o * 0.5;
          this.line(px - ux * 3, py - uy * 3, px + ux * reach, py + uy * reach - up, '#1a1424', fat + 2);
          this.line(px - ux * 3, py - uy * 3, px + ux * reach, py + uy * reach - up, w.step ? '#3c4150' : '#59606f', fat);
          this.line(px - ux * 2, py - uy * 2 - 1, px + ux * (reach - 1), py + uy * (reach - 1) - up - 1, '#8d96a8', 1);
        }
      } else if (w.kind === 'oil' && Math.random() < 0.12) this.puff(w.x, w.y, this.ground(w.x, w.y) + A.towers.oil[w.step].top - 8, 1, { c: ['#ffc13e', '#ff8a2e', '#6d6470'], speed: 5, up: 22, g: -10, t: 0.8, s: 2 });
      else if (w.kind === 'tavern' && Math.random() < 0.03) this.puff(w.x, w.y, this.ground(w.x, w.y) + A.towers.tavern[w.step].top, 1, { c: ['#d9d2cc', '#b4aca8'], speed: 3, up: 12, g: -6, t: 1.6, s: 2 });
    }
    pool(p, t) {
      const [x, y] = this.at(p.x, p.y + 0.4, this.ground(p.x, p.y)), k = Math.min(1, p.t * 2), rx = p.r * TW * 1.414 * k;
      this.c.fillStyle = p.mire ? '#2a1c14' : '#3a1c10';
      this.c.globalAlpha = 0.5;
      for (let j = -rx / 2; j < rx / 2; j++) {
        const w = Math.sqrt(Math.max(0, 1 - (j / (rx / 2)) ** 2)) * rx;
        this.c.fillRect(Math.round(x - w), Math.round(y + j), Math.round(w * 2), 1);
      }
      this.c.globalAlpha = 1;
      for (let i = 0; i < rx * 0.9; i++) {
        const a = A.hash(i, p.x * 99) * PI2, d = Math.sqrt(A.hash(i, 7)) * rx, h = 2 + ((A.hash(i, 9) * 6 + t * 9) % 6);
        const fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d * 0.5;
        this.dot(fx, fy - h, '#e4472a', 2, h), this.dot(fx, fy - h * 0.6, '#ffb03a', 2, h * 0.6), h > 5 && this.dot(fx, fy - 2, '#fff3a6', 1, 2);
      }
    }
    vessel(f, t, dt) {
      const g = this.game, bob = f.stuck ? 2 : f.landed ? 1 : Math.sin(t * 2.2 + f.off * 20) * 1.2, [x, y] = this.at(f.x, f.y), s = A.ship(f.kind, f.stuck ? f.dir + 0.35 : f.dir), seen = g.visible(f);
      if (!f.stuck && !f.landed && f.held <= 0 && Math.random() < dt * 14) this.puff(f.x - Math.cos(f.dir) * A.yards[f.kind].len * 0.45, f.y - Math.sin(f.dir) * A.yards[f.kind].len * 0.45, 0, 1, { c: ['#ffffff', '#c9f6f2', '#8fe6ea'], speed: 5, up: 0, g: 0, t: 1.1, s: 2, wide: 4 });
      // foam at the waterline
      if (!f.stuck) for (let i = 0; i < 12; i++) {
        const a = (i / 12) * PI2, l = A.yards[f.kind].len * 0.5, w = A.yards[f.kind].wide * 1.25, u = Math.cos(a) * l, v = Math.sin(a) * w;
        const [fx, fy] = this.at(f.x + u * Math.cos(f.dir) - v * Math.sin(f.dir), f.y + u * Math.sin(f.dir) + v * Math.cos(f.dir));
        this.dot(fx - 1, fy + (Math.sin(t * 5 + i) > 0 ? 1 : 0), i % 3 ? '#a8f0ee' : '#ffffff', 3, 1);
      }
      f.flash = Math.max(0, (f.flash || 0) - dt);
      this.pic(s, x, y + bob, seen ? 1 : 0.22, f.flash > 0.05);
      if (!seen || f.kind === 'f' || f.haunt) this.mist(x, y - 6, seen ? 0.25 : 0.75, t, f.boss ? 2 : 1, f.off * 50);
      if (f.fire) for (let i = 0; i < 5; i++) {
        const h = 4 + ((A.hash(i, 3) * 9 + t * 14) % 9);
        this.dot(x - 8 + i * 4, y - 8 - h + bob, '#ff8a2e', 2, h), this.dot(x - 8 + i * 4, y - 8 - h * 0.6 + bob, '#fff3a6', 1, h * 0.5);
      }
      if (f.arms) for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI2 + 0.4, [bx, by] = this.at(f.x + Math.cos(a) * 1.15, f.y + Math.sin(a) * 1.15);
        let px = bx, py = by + 2;
        for (let k = 1; k < 13; k++) {
          const nx = bx + Math.sin(k * 0.45 + t * 2.4 + i * 1.7) * k * 0.6, ny = by + 2 - k * 2;
          this.line(px, py, nx, ny, k % 3 ? '#7d43a0' : '#d79be8', k < 5 ? 4 : k < 9 ? 3 : 2);
          (px = nx), (py = ny);
        }
      }
      if (f.iced > 0) (f.iced -= dt), this.c.globalAlpha = 0.6, this.c.drawImage(A.white(s.img), Math.round(x - s.ox), Math.round(y + bob - s.oy)), (this.c.globalAlpha = 1);
      if (f.kind === 'I' && Math.random() < 0.3) this.puff(f.x - Math.cos(f.dir) * 0.65, f.y - Math.sin(f.dir) * 0.65, 38, 1, { c: ['#4a4450', '#6d6470', '#2a2230'], speed: 5, up: 20, g: -8, t: 1.6, s: 3 });
    }
    mist(x, y, alpha, t, k, s) {
      const c = this.c;
      c.fillStyle = '#dcebee';
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + s, r = (6 + (i % 3) * 3) * k, px = x + Math.cos(a) * 13 * k + Math.sin(t * 0.9 + i) * 3, py = y + Math.sin(a) * 6 * k + 4;
        c.globalAlpha = alpha * 0.4;
        for (let j = -r / 2; j < r / 2; j++) {
          const w = Math.sqrt(1 - (j / (r / 2)) ** 2) * r;
          c.fillRect(Math.round(px - w), Math.round(py + j), Math.round(w * 2), 1);
        }
      }
      c.globalAlpha = 1;
    }
    walker(f, kind, t, dt) {
      const want = this.ground(f.x, f.y), z = this.lift.has(f) ? this.lift.get(f) + (want - this.lift.get(f)) * Math.min(1, dt * 9) : want;
      this.lift.set(f, z);
      const [x, y] = this.at(f.x, f.y, z), move = f.home ? f.moving : f.held <= 0 && !f.foe;
      const left = f.home ? f.face < 0 : f.foe ? f.foe.x - f.foe.y < f.x - f.y : Math.cos(f.dir) - Math.sin(f.dir) < 0;
      const img = A.crowd[kind][move ? Math.floor(t * 7 * (f.speed || 1) + (f.off || 0) * 9) & 1 : 0][left ? 1 : 0], hop = f.foe && f.wait > 0.6 ? 2 : 0;
      f.flash = Math.max(0, (f.flash || 0) - dt);
      this.c.globalAlpha = 0.3;
      this.dot(x - 4, y - 1, '#0a0614', 8, 2);
      this.c.globalAlpha = 1;
      this.c.drawImage(f.flash > 0.05 ? A.white(img) : img, x - (img.width >> 1) + (left ? -hop : hop), y - img.height + 1);
      if (f.burning > 0) this.dot(x - 3 + ((t * 20) % 5), y - 9, '#ff8a2e', 2, 4), this.dot(x - 1, y - 6, '#fff3a6', 1, 3);
      if (f.home && f.hp < f.max) this.bar(x, y - 16, 10, f.hp / f.max, '#7be06a');
    }
    bar(x, y, w, k, c) {
      this.dot(x - w / 2 - 1, y - 1, '#1a1424', w + 2, 4);
      this.dot(x - w / 2, y, c, Math.max(1, Math.round(w * k)), 2);
    }
    shots(t) {
      const g = this.game, m = this.muzzle();
      for (const s of g.shots) {
        if (s.bolt) {
          const f = s.to, z = (f.ship ? 10 : this.ground(f.x, f.y) + 6), d = Math.hypot(f.x - s.x, f.y - s.y);
          s.z ??= s.from ?? this.ground(s.x, s.y) + 18;
          s.z += (z - s.z) * Math.min(1, 0.16 / Math.max(0.1, d));
          const [x, y] = this.at(s.x, s.y, s.z), dx = Math.cos(s.dir ?? 0) - Math.sin(s.dir ?? 0), dy = (Math.cos(s.dir ?? 0) + Math.sin(s.dir ?? 0)) / 2;
          this.line(x - dx * 5, y - dy * 5, x + dx * 3, y + dy * 3, s.big ? '#cdd6e2' : '#f3ead2', s.big ? 2 : 1);
          this.dot(x + dx * 4, y + dy * 4, '#ffffff', 2);
          continue;
        }
        const u = Math.min(1, s.t / s.last), z0 = s.hero ? m.z : this.ground(s.fx, s.fy) + 16, z1 = this.ground(s.tx, s.ty), far = Math.hypot(s.tx - s.fx, s.ty - s.fy);
        const z = z0 + (z1 - z0) * u + Math.sin(u * 3.1416) * (6 + far * (s.big ? 11 : 4)), [x, y] = this.at(s.x, s.y, z), [gx, gy] = this.at(s.x, s.y, this.ground(s.x, s.y));
        this.c.globalAlpha = 0.35;
        this.dot(gx - 2, gy, '#0a0614', 4, 2);
        this.c.globalAlpha = 1;
        const r = s.big ? 6 : s.hero ? 5 : 4;
        this.dot(x - r / 2, y - r / 2, s.oil ? '#ff8a2e' : '#1a1424', r), this.dot(x - r / 2 + 1, y - r / 2 + 1, s.oil ? '#fff3a6' : '#6d7588', r - 3 || 1);
        if (Math.random() < 0.5) this.bits.push({ x: x + this.cam.x, y: y + this.cam.y, vx: 0, vy: -6, g: 0, t: 0.35, life: 0.35, c: s.oil ? '#ffb03a' : '#d9d2cc', s: 2, grow: 0 });
        if (s.hero) {
          const [tx, ty] = this.at(s.tx, s.ty, z1);
          for (const [a, b] of [[-5, 0], [4, 0], [0, -3], [0, 2]]) this.dot(tx + a, ty + b, '#ff8a6a', 2, 1);
        }
      }
    }
    effects(dt) {
      this.bits = this.bits.filter((b) => {
        if ((b.t -= dt) <= 0) return false;
        b.vy += b.g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const s = b.s > 1 && b.t < b.life * 0.35 ? 1 : b.s;
        this.dot(b.x - this.cam.x, b.y - this.cam.y, b.c, s);
        return true;
      });
      this.fx = this.fx.filter((f) => {
        f.t += dt;
        if (f.t < 0) return true;
        if (f.kind === 'ring') this.circle(f.x, f.y, f.r * Math.min(1, 0.3 + f.t / f.last), f.z, f.c || '#fff3c4');
        else if (f.kind === 'bolt') {
          const [x, y] = this.at(f.x, f.y, 6);
          let px = x, py = y;
          for (let i = 1; py > -10; i++) {
            const nx = x + (A.hash(i, f.s) - 0.5) * 26, ny = y - i * 18;
            this.line(px, py, nx, ny, '#bfe6ff', 3), this.line(px, py, nx, ny, '#ffffff', 1);
            (px = nx), (py = ny);
          }
        }
        return f.t < f.last;
      });
    }
    lights(t) {
      const c = this.c, g = this.game;
      for (const s of g.spots) if (s.tower?.kind === 'light' && !s.tower.stun) {
        const w = s.tower, k = g.stats(w), top = this.ground(s.x, s.y) + A.towers.light[w.step].top - 8, [x, y] = this.at(s.x, s.y, top), [gx, gy] = this.at(s.x, s.y, 0), rx = k.range * TW * 1.414;
        c.globalCompositeOperation = 'lighter';
        const a = t * 0.9 + s.x, spread = 0.32, p = (b) => [gx + Math.cos(b) * rx, gy + Math.sin(b) * rx * 0.5];
        c.fillStyle = w.step === 3 ? 'rgba(150,220,255,.17)' : 'rgba(255,236,150,.16)';
        for (const turn of w.step === 3 ? [0, 3.1416] : [0]) {
          c.beginPath(), c.moveTo(x, y);
          for (let i = 0; i <= 6; i++) c.lineTo(...p(a + turn - spread + (i / 6) * spread * 2));
          c.fill();
        }
        if (w.lit && w.lit.hp > 0 && k.ray) {
          const [ex, ey] = this.at(w.lit.x, w.lit.y, w.lit.ship ? 8 : this.ground(w.lit.x, w.lit.y) + 5);
          this.line(x, y, ex, ey, 'rgba(255,150,60,.6)', 1 + Math.round(w.heat * 1.5)), this.line(x, y, ex, ey, '#fff3a6', 1);
        }
        c.globalCompositeOperation = 'source-over';
      }
      if (this.moonlit > 0) {
        this.moonlit -= 1 / 60;
        c.fillStyle = `rgba(150,190,255,${Math.min(0.16, this.moonlit * 0.2)})`;
        c.fillRect(0, 0, this.w, this.h);
        const r = 17, x = this.w / 2, y = this.h * 0.24;
        for (let j = -r; j <= r; j++) {
          const w = Math.sqrt(r * r - j * j);
          this.dot(x - w, y + j, '#f6f2d8', Math.round(w * 2), 1);
        }
        for (const [a, b, s] of [[-7, -5, 5], [4, 3, 6], [-3, 8, 3]]) this.dot(x + a, y + b, '#d8d2b4', s);
      }
    }
    weather(dt, t) {
      const c = this.c, pour = this.sky === 'storm' ? 1 : 0;
      this.rain = Math.max(0, this.rain - dt);
      if (this.rain || pour) {
        c.fillStyle = this.rain ? 'rgba(200,228,255,.6)' : 'rgba(200,228,255,.3)';
        const n = this.calm ? 30 : this.rain ? 150 : 70;
        for (let i = 0; i < n; i++) {
          const y = (A.hash(i, 1) * this.h + t * (420 + i)) % this.h, x = (A.hash(i, 2) * this.w - t * 110 + this.w * 99) % this.w;
          c.fillRect(x | 0, y | 0, 1, 6);
        }
      }
      if (this.sky === 'mist') {
        c.fillStyle = 'rgba(226,238,240,.09)';
        for (let i = 0; i < 7; i++) {
          const y = (i * 61 + 20) % this.h, x = ((i * 173 + t * (6 + i)) % (this.w + 300)) - 300;
          for (let j = -11; j < 11; j++) c.fillRect((x + Math.abs(j) * 6) | 0, y + j, 290 - Math.abs(j) * 12, 1);
        }
      }
      if (this.sky === 'dusk' && Math.random() < 0.3) this.bits.push({ x: this.cam.x + rand(0, this.w), y: this.cam.y + this.h, vx: rand(-8, 8), vy: -rand(20, 40), g: 0, t: 4, life: 4, c: '#ff9a4a', s: 1, grow: 0 });
      this.flash = Math.max(0, this.flash - dt * 2.4);
      if (this.flash > 0 && !this.calm) (c.fillStyle = `rgba(230,245,255,${this.flash * 0.5})`), c.fillRect(0, 0, this.w, this.h);
    }
    // What the player must read stays above weather and light.
    marks(t) {
      const g = this.game;
      for (const f of g.foes) if (f.hp < f.max && !f.boss && g.visible(f)) {
        const [x, y] = this.at(f.x, f.y, f.ship ? A.ship(f.kind, f.dir).h : (this.lift.get(f) || 0) + 13);
        this.bar(x, y, f.ship ? 16 : 9, f.hp / f.max, f.stuck ? '#ffb03a' : '#ff6a5a');
      }
      const r = this.ring;
      if (r) {
        this.circle(r.x, r.y, r.r, r.z ?? this.ground(r.x, r.y), r.c || '#ffffff', { gap: 1, spin: t * 0.3 });
        if (r.min) this.circle(r.x, r.y, r.min, this.ground(r.x, r.y), '#ff8a6a', { gap: 1 });
      }
      if (this.picked) {
        const s = this.picked, [x, y] = this.at(s.x, s.y, s.sea ? 0 : this.ground(s.x, s.y)), b = Math.floor(t * 4) % 2;
        const top = y - (s.tower ? A.towers[s.tower.kind][s.tower.step].top + 12 : 14) - b;
        for (let i = 0; i < 4; i++) this.dot(x - 4 + i, top + i, '#1a1424', 9 - i * 2, 2), this.dot(x - 3 + i, top + i, '#ffe27a', 7 - i * 2, 1);
      }
      if (this.aiming && this.pointer) {
        const p = this.pointer;
        this.circle(p.x, p.y, 2.3, this.ground(p.x, p.y), '#bfe6ff', { gap: 1, spin: -t });
      } else if (this.cross && this.pointer) {
        const p = this.pointer, [x, y] = this.at(p.x, p.y, this.ground(p.x, p.y)), k = g.reload > 0 ? '#c9b8a0' : '#ffffff', o = 5 + Math.ceil(g.reload * 6);
        for (const [a, b, w, h] of [[-o - 3, 0, 4, 1], [o, 0, 4, 1], [0, -o * 0.6 - 3, 1, 3], [0, o * 0.6 + 1, 1, 3]]) this.dot(x + a - 1, y + b - 1, '#1a1424', w + 2, h + 2), this.dot(x + a, y + b, k, w, h);
      }
      this.words = this.words.filter((w) => {
        w.t += 1 / 60;
        this.text(w.text, w.x - this.cam.x, w.y - this.cam.y - w.t * 16, w.c);
        return w.t < 0.9;
      });
    }
  }
  window.IslandView = IslandView;
})();
