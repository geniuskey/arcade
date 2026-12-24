'use strict';
// Draws the voyage on a small canvas over the arcade's painted skies.
(() => {
  const art = window.GalaxyArt;
  const { BODY, turn } = window.Galaxy;
  const TAU = Math.PI * 2;
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const ease = (t) => 1 - (1 - t) ** 3;
  const tones = ['#7dffe0', '#ff9a4a', '#ffca5c', '#d8f2ff', '#ff96ec', '#ff7a9a'];

  class View {
    constructor(canvas, sky, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.sky = sky;
      this.calm = calm; // reduced motion
      this.time = 0;
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight;
      // Whole device pixels to one drawn pixel, so nothing shimmers.
      const k = Math.max(1, Math.round(Math.min(h / 320, w / 250) * dpr));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
    }
    load(game) {
      this.game = game;
      this.look = game.stage.boss ? 4 : game.endless ? 0 : game.index;
      this.bits = [];
      this.rings = [];
      this.puffs = [];
      this.shake = this.flash = 0;
      this.end = null;
      this.tilt = game.hero.up;
      this.fit();
      const at = this.aim();
      this.cam = { ...at };
      this.start = { ...at };
      this.sky.style.backgroundImage = `url(../assets/arcade/${game.stage.sky}.webp)`;
      this.sky.dataset.sky = game.stage.sky;
      // Trees and rocks keep clear of lava, foes and the launch star.
      for (const p of game.planets) this.plant(p);
    }
    plant(p) {
      const kind = p.boss ? 5 : (p.look ?? this.look);
      p.kind = kind;
      p.plants = [];
      if (p.boss || p.crumble) return;
      const set = art.decor[kind],
        n = Math.round(p.r / 11);
      for (let i = 0; i < n; i++) {
        const seed = p.bx * 3 + p.by + i * 7.3,
          a = turn(((i + hash(seed) * 0.8) / n) * TAU);
        if (p.lava.some((l) => Math.abs(turn(a - l.a)) < l.w + 0.25)) continue;
        p.plants.push({ s: set[Math.floor(hash(seed + 1) * set.length)], a });
      }
    }
    aim() {
      const h = this.game.hero,
        p = h.near;
      if (this.game.endless) return { x: h.x * 0.8, y: h.y - this.H * 0.12 };
      if (h.free > 0) return { x: h.x + h.vx * 0.25, y: h.y + h.vy * 0.25 };
      const pull = p.boss ? 0.55 : 0.3;
      return { x: h.x + (p.x - h.x) * pull, y: h.y + (p.y - h.y) * pull };
    }
    sx(x) {
      return Math.round(this.W / 2 + x - this.cam.x);
    }
    sy(y) {
      return Math.round(this.H / 2 + y - this.cam.y);
    }
    seen(x, y, r) {
      const a = this.sx(x),
        b = this.sy(y);
      return a > -r && b > -r && a < this.W + r && b < this.H + r;
    }

    // ---------- effects ----------
    burst(x, y, color, n, power = 60, size = 2) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7,
          v = power * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, color, size: Math.random() < 0.4 ? 1 : size });
      }
    }
    ring(x, y, color, size = 40) {
      this.rings.push({ x, y, color, size, t: 0 });
    }
    hear(name, data) {
      const g = this.game,
        h = g.hero,
        ux = Math.cos(h.up),
        uy = Math.sin(h.up);
      const mx = h.x + ux * BODY,
        my = h.y + uy * BODY;
      if (name === 'jump') this.dust(h, 5);
      else if (name === 'jet') {
        this.ring(h.x, h.y, '#54deff', 22);
        for (let i = 0; i < 12; i++) this.bits.push({ x: h.x, y: h.y, vx: -ux * (60 + Math.random() * 90) + (Math.random() - 0.5) * 60, vy: -uy * (60 + Math.random() * 90) + (Math.random() - 0.5) * 60, life: 0.3 + Math.random() * 0.25, color: i % 2 ? '#54deff' : '#ffffff', size: 2 });
      } else if (name === 'land') {
        this.squash = this.time;
        this.dust(h, 7, tones[data.kind]);
      } else if (name === 'dust') this.burst(data.x, data.y, '#fff3a8', 4, 45, 1);
      else if (name === 'star' || name === 'gem') {
        const tone = name === 'star' ? '#ffd84f' : '#ff8af2';
        this.burst(data.x, data.y, tone, 34, 150, 3);
        this.ring(data.x, data.y, '#ffffff', 50);
        this.ring(data.x, data.y, tone, 85);
        this.flash = 0.35;
      } else if (name === 'heart') this.burst(mx, my, '#ff6a80', 16, 90);
      else if (name === 'awake') {
        this.ring(data.x, data.y, '#ffe27a', 160);
        this.burst(data.x, data.y, '#ffd84f', 40, 190, 3);
      } else if (name === 'stomp') {
        this.burst(data.x, data.y, '#ff8fb0', 18, 110, 3);
        this.ring(data.x, data.y, '#ffffff', 28);
        this.shake = 3;
      } else if (name === 'hurt') {
        this.burst(mx, my, '#ff4760', 20, 120);
        this.shake = 7;
        this.flash = 0.2;
      } else if (name === 'back') this.ring(mx, my, '#ffffff', 60);
      else if (name === 'ring') {
        this.ring(data.x, data.y, '#54deff', 60);
        this.shake = 4;
      } else if (name === 'crumble') {
        const look = art.looks[data.kind].rock;
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * 7,
            d = Math.random() * data.r;
          this.burst(data.x + Math.cos(a) * d, data.y + Math.sin(a) * d, look[i % 3], 1, 70, 5);
        }
        this.shake = 5;
      } else if (name === 'slam') this.shake = 6;
      else if (name === 'bosshit') {
        this.shake = 14;
        this.flash = 0.7;
        const p = g.boss.p;
        this.burst(p.x + Math.cos(data.a) * p.r, p.y + Math.sin(data.a) * p.r, '#ff7a2a', 50, 220, 3);
        this.ring(p.x, p.y, '#ffffff', 200);
      } else if (name === 'spike') this.shake = Math.max(this.shake, 3);
      else if (name === 'over') this.end = { kind: 'over', t: 0, x: h.x, y: h.y };
      else if (name === 'clear') {
        this.end = { kind: g.boss ? 'boss' : 'clear', t: 0, x: h.x, y: h.y };
        this.flash = 0.6;
        this.ring(mx, my, '#ffe27a', 130);
      }
    }
    dust(h, n, color = '#ffffff') {
      const ux = Math.cos(h.up),
        uy = Math.sin(h.up);
      for (let i = 0; i < n; i++) {
        const s = (Math.random() - 0.5) * 90,
          v = 10 + Math.random() * 30;
        this.bits.push({ x: h.x, y: h.y, vx: -uy * s + ux * v, vy: ux * s + uy * v, life: 0.2 + Math.random() * 0.25, color, size: 2 });
      }
    }

    // ---------- the picture ----------
    put(s, x, y) {
      this.c.drawImage(s.canvas, Math.round(x - s.w / 2), Math.round(y - s.h / 2));
    }
    // Stands a sprite on a planet: feet at height h, head away from the middle.
    stand(s, p, a, h = 0, flip = 1, sink = 1, lean = 0) {
      this.upright(s, p.x + Math.cos(a) * (p.r + h), p.y + Math.sin(a) * (p.r + h), a, flip, sink, lean);
    }
    upright(s, x, y, a, flip = 1, sink = 1, lean = 0) {
      const c = this.c;
      c.save();
      c.translate(this.sx(x), this.sy(y));
      c.rotate(Math.round(((a + Math.PI / 2 + lean) / TAU) * 48) * (TAU / 48));
      c.scale(flip, 1);
      c.drawImage(s.canvas, -Math.floor(s.w / 2), -s.h + sink);
      c.restore();
    }
    draw(dt) {
      this.fit();
      const { c, W, H, game: g } = this;
      this.time += dt;
      const t = this.time;
      if (this.end) this.end.t += dt;
      else {
        const at = this.aim(),
          k = 1 - Math.exp(-dt * (g.hero.free > 0 ? 9 : 4.5));
        this.cam.x += (at.x - this.cam.x) * k;
        this.cam.y += (at.y - this.cam.y) * k;
      }
      this.shake *= Math.exp(-dt * 7);
      this.flash *= Math.exp(-dt * 5);
      const wide = (v, m) => Math.max(-m, Math.min(m, v));
      const down = g.endless ? wide(-g.hero.y * 0.012, 34) : wide((this.start.y - this.cam.y) * 0.03, 34);
      this.sky.style.transform = `translate(${wide((this.start.x - this.cam.x) * 0.03, 40).toFixed(1)}px, ${down.toFixed(1)}px)`;

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, W, H);
      if (this.shake > 0.3 && !this.calm) c.translate(Math.round((Math.random() - 0.5) * this.shake * 2), Math.round((Math.random() - 0.5) * this.shake * 2));
      this.stars(t);
      for (const o of g.holes) if (this.seen(o.x, o.y, o.reach)) this.hole(o, t);
      for (const p of g.planets) this.planet(p, t);
      for (const r of g.rings) this.hoop(r, t);
      if (g.goal) this.goal(g.goal, t);
      for (const i of g.items) if (this.seen(i.x, i.y, 20)) this.item(i, t);
      for (const f of g.foes) if (this.seen(f.x, f.y, 20)) this.foe(f, t);
      if (g.boss) this.boss(g.boss, t);
      if (g.hero.on && g.status === 'play') this.path(g, t);
      this.waves(dt);
      this.hero(dt, t);
      this.effects(dt);
      if (g.nova !== null) this.nova(g, t);
      if (g.status === 'play') this.compass(g, t);
      if (this.flash > 0.02) {
        c.fillStyle = `rgba(255,255,255,${(this.flash * (this.calm ? 0.12 : 0.55)).toFixed(3)})`;
        c.fillRect(-20, -20, W + 40, H + 40);
      }
    }
    stars(t) {
      const { c, W, H, cam } = this;
      for (let i = 0; i < 70; i++) {
        const deep = 0.08 + hash(i + 400) * 0.3;
        const x = (((hash(i) * W - cam.x * deep) % W) + W) % W,
          y = (((hash(i + 200) * H - cam.y * deep) % H) + H) % H;
        c.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * (0.6 + hash(i)) + i));
        c.fillStyle = i % 5 ? '#ffffff' : tones[this.look];
        const s = deep > 0.3 ? 2 : 1;
        c.fillRect(Math.round(x), Math.round(y), s, s);
      }
      c.globalAlpha = 1;
    }
    planet(p, t) {
      const { c, game: g } = this;
      if (!p.plants) this.plant(p);
      if (p.gone) {
        if (p.gone < 0.8 && Math.floor(t * 14) % 2) {
          c.globalAlpha = 0.4;
          this.put(art.planet(p.kind, p.r, true), this.sx(p.x), this.sy(p.y));
          c.globalAlpha = 1;
        }
        return;
      }
      if (!this.seen(p.x, p.y, p.r + 40)) return;
      let x = this.sx(p.x),
        y = this.sy(p.y);
      if (p.wear && !this.calm) x += Math.round(Math.sin(t * 60) * Math.min(1.5, p.wear)); // about to go
      // the reach of its pull
      c.globalAlpha = g.hero.near === p ? 0.2 : 0.09;
      c.fillStyle = tones[p.kind];
      const R = p.r + 26,
        dots = Math.round(R / 3.2);
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * TAU + t * 0.12;
        c.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R), 2, 2);
      }
      if (p.orbit || p.slide) {
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU,
            ox = p.orbit ? Math.cos(a) * p.orbit[0] : p.slide[0] * Math.sin(a),
            oy = p.orbit ? Math.sin(a) * p.orbit[0] : p.slide[1] * Math.sin(a);
          c.globalAlpha = 0.5;
          c.fillRect(this.sx(p.bx + ox), this.sy(p.by + oy), 1, 1);
        }
      }
      c.globalAlpha = 1;
      const angle = (p.spin || 0) * g.t;
      for (const q of p.plants) this.stand(q.s, p, q.a + angle);
      const body = art.planet(p.kind, p.r, !!p.crumble);
      if (angle) {
        c.save();
        c.translate(x, y);
        c.rotate(Math.round(angle * 60) / 60);
        c.drawImage(body.canvas, -p.r - art.PAD, -p.r - art.PAD);
        c.restore();
      } else c.drawImage(body.canvas, x - p.r - art.PAD, y - p.r - art.PAD);
      c.drawImage(art.shade(p.r).canvas, x - p.r - art.PAD, y - p.r - art.PAD);
      if (p.wear > 1) {
        c.globalAlpha = 0.3 + 0.3 * Math.sin(t * 24);
        c.fillStyle = '#ff5a4a';
        c.beginPath();
        c.arc(x, y, p.r, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      }
      for (const l of p.lava) this.lava(p, l, x, y, t);
    }
    lava(p, l, x, y, t) {
      const { c, game: g } = this;
      const phase = g.t % 3,
        hot = g.hot(l),
        soon = l.pulse && !hot && phase > 0.9;
      const steps = Math.ceil(l.w * 2 * p.r);
      for (let i = 0; i <= steps; i++) {
        const a = l.a - l.w + (i / steps) * l.w * 2,
          ca = Math.cos(a),
          sa = Math.sin(a);
        const swell = hot ? 2.6 + Math.sin(t * 5 + i * 0.5) * 1.6 : soon ? Math.sin(t * 20 + i) * 0.6 : -1;
        const deep = 7 + Math.sin(i * 0.9) * 2.5;
        for (let k = -deep; k < swell; k += 0.8) {
          const u = (swell - k) / (deep + swell);
          c.fillStyle = hot ? (u < 0.16 ? '#fff6b0' : u < 0.36 ? '#ffc23c' : u < 0.7 ? '#ff7a24' : '#d8381e') : soon ? (u < 0.4 ? '#c04a2a' : '#7a2a2a') : '#3a1a26';
          c.fillRect(Math.round(x + ca * (p.r + k)), Math.round(y + sa * (p.r + k)), 1, 1);
        }
        if (hot && i % 9 === 0) {
          const u = (t * 1.1 + hash(i + p.id)) % 1;
          c.globalAlpha = 1 - u;
          c.fillStyle = '#ffd86a';
          c.fillRect(Math.round(x + ca * (p.r + 3 + u * 18)), Math.round(y + sa * (p.r + 3 + u * 18)), 2, 2);
          c.globalAlpha = 1;
        }
      }
    }
    hole(o, t) {
      const c = this.c,
        x = this.sx(o.x),
        y = this.sy(o.y);
      // what it swallows
      for (let i = 0; i < 46; i++) {
        const u = (hash(i) + t * (0.22 + hash(i + 9) * 0.2)) % 1,
          d = o.reach * (1 - u) + 8,
          a = hash(i + 50) * 7 + t * 0.6 + u * u * 5;
        c.globalAlpha = 0.2 + u * 0.7;
        c.fillStyle = i % 3 ? '#c78cff' : '#ffe0fb';
        c.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), u > 0.5 ? 2 : 1, u > 0.5 ? 2 : 1);
      }
      c.globalAlpha = 1;
      art.hole(c, x, y, 25 + Math.sin(t * 4) * 1.5, t);
    }
    hoop(r, t) {
      const c = this.c;
      if (!this.seen(r.x, r.y, 60)) return;
      // chevrons run the way it throws
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.9 + i / 4) % 1,
          d = 16 + u * 44;
        c.globalAlpha = Math.sin(u * Math.PI) * 0.9;
        c.fillStyle = '#54deff';
        for (let k = -4; k <= 4; k++) {
          const s = d - Math.abs(k);
          c.fillRect(this.sx(r.x + Math.cos(r.a) * s - Math.sin(r.a) * k), this.sy(r.y + Math.sin(r.a) * s + Math.cos(r.a) * k), 2, 2);
        }
      }
      c.globalAlpha = 1;
      const s = 2 + Math.sin(t * 5) * 0.12;
      c.save();
      c.translate(this.sx(r.x), this.sy(r.y));
      c.rotate(r.a);
      c.scale(s * 0.62, s);
      c.drawImage(art.ring.canvas, -6, -6);
      c.restore();
    }
    goal(o, t) {
      const c = this.c;
      if (!this.seen(o.x, o.y, 50)) return;
      const x = this.sx(o.x),
        y = this.sy(o.y);
      if (o.lit) {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = '#ffb63c';
        for (const r of [38, 27, 17]) {
          c.globalAlpha = 0.14;
          c.beginPath();
          c.arc(x, y, r + Math.sin(t * 5) * 2, 0, 7);
          c.fill();
        }
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
      }
      const s = art.launch[o.lit ? 1 : 0];
      c.save();
      c.translate(x, y);
      c.rotate(o.lit ? Math.round(t * 20) / 12 : Math.sin(t) * 0.12);
      c.drawImage(s.canvas, -22, -23);
      c.restore();
    }
    item(i, t) {
      const c = this.c,
        x = this.sx(i.x),
        y = this.sy(i.y) + (i.kind === 'dust' ? 0 : Math.round(Math.sin(t * 3 + i.x) * 2));
      if (i.kind === 'dust') {
        const k = Math.floor(t * 6 + i.x * 0.1) % 4;
        c.fillStyle = '#fff6c0';
        c.fillRect(x - 1, y - 1, 3, 3);
        c.fillStyle = '#ffc23c';
        if (k < 2) c.fillRect(x - 3, y, 7, 1), c.fillRect(x, y - 3, 1, 7);
        c.fillStyle = '#ffffff';
        c.fillRect(x, y, 1, 1);
        return;
      }
      if (i.kind !== 'heart') {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = i.kind === 'gem' ? '#c84fe0' : '#ffb63c';
        for (const r of [17, 11]) {
          c.globalAlpha = 0.17;
          c.beginPath();
          c.arc(x, y, r + Math.sin(t * 5) * 1.5, 0, 7);
          c.fill();
        }
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
      }
      this.put(i.kind === 'star' ? art.spin[Math.floor(t * 7 + i.x) % 4] : art[i.kind], x, y);
    }
    foe(f, t) {
      if (f.kind === 'slug') this.stand(art.slug[Math.floor(t * 5 + f.a) % 2], f.p, f.a, 0, f.dir);
      else {
        const c = this.c;
        c.save();
        c.translate(this.sx(f.x), this.sy(f.y));
        c.rotate(Math.round(f.dir * t * 5) / 2.5);
        c.drawImage(art.urchin.canvas, -7, -7);
        c.restore();
      }
    }
    boss(b, t) {
      const { c } = this,
        p = b.p,
        x = this.sx(p.x),
        y = this.sy(p.y);
      const at = (a, h) => [this.sx(p.x + Math.cos(a) * (p.r + h)), this.sy(p.y + Math.sin(a) * (p.r + h))];
      // the maw
      const gape = 0.55 + Math.sin(t * 1.7) * 0.12 + (b.hit ? 0.35 : 0);
      c.save();
      c.translate(x, y);
      c.fillStyle = '#1a0618';
      c.beginPath();
      c.ellipse(0, 6, 46, 46 * gape, 0, 0, 7);
      c.fill();
      c.fillStyle = '#ff7a2a';
      c.globalAlpha = 0.35 + Math.sin(t * 3) * 0.1;
      c.beginPath();
      c.ellipse(0, 10, 24, 22 * gape, 0, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU,
          ex = Math.cos(a) * 46,
          ey = 6 + Math.sin(a) * 46 * gape;
        for (let k = 0; k < 9; k++) {
          c.fillStyle = k < 3 ? '#d8b890' : '#fff6d8';
          const w = Math.max(1, 6 - Math.floor(k * 0.7));
          c.fillRect(Math.round(ex - Math.cos(a) * k * 1.3 - w / 2), Math.round(ey - Math.sin(a) * k * 1.2 - w / 2), w, w);
        }
      }
      c.restore();
      for (const e of b.eyes) {
        if (e.dead) this.stand(art.scar, p, e.a);
        else {
          this.stand(art.eye[e.open > 0.5 ? 'open' : 'shut'], p, e.a, e.open * 7 - 6, 1);
          if (e.open > 0.5 && !b.hit) {
            const [ax, ay] = at(e.a, 34 + Math.sin(t * 7) * 3);
            c.fillStyle = '#fff3a8';
            for (let k = 0; k < 5; k++) {
              const ca = Math.cos(e.a),
                sa = Math.sin(e.a);
              for (const s of [-1, 1]) c.fillRect(Math.round(ax + ca * k - sa * k * s), Math.round(ay + sa * k + ca * k * s), 2, 2);
            }
          }
        }
      }
      for (const w of b.waves)
        for (let k = 0; k < 13; k++) {
          const a = w.a - (w.d * k * 1.5) / p.r,
            tall = 12 * (1 - k / 13) * Math.min(1, w.life * 3);
          for (let h = 0; h < tall; h += 2) {
            const [wx, wy] = at(a, h);
            c.fillStyle = h > tall - 4 ? '#ffffff' : '#ff96b0';
            c.fillRect(wx, wy, 2, 2);
          }
        }
      for (const s of b.spikes) {
        const up = s.t < 1 ? 0 : Math.min(1, (s.t - 1) * 12) * Math.min(1, (1.9 - s.t) * 6);
        for (const off of [-9, 0, 9]) {
          const a = s.a + off / p.r,
            tall = up * (off ? 17 : 25);
          if (!up) {
            const [wx, wy] = at(a, 1);
            c.fillStyle = Math.floor(t * 12) % 2 ? '#ffd23c' : '#ff4a3a';
            c.fillRect(wx - 2, wy - 2, 5, 5);
          }
          for (let h = 0; h < tall; h++) {
            const wide = Math.max(1, Math.round((1 - h / tall) * 6)),
              [wx, wy] = at(a, h);
            c.fillStyle = h > tall - 5 ? '#ffffff' : '#ffb0a0';
            c.fillRect(wx - (wide >> 1), wy - (wide >> 1), wide, wide);
          }
        }
      }
    }
    // Dots along the jump the hero would make now.
    path(g, t) {
      const c = this.c,
        list = g.path();
      if (g.want || !list.length) return;
      for (let i = 4; i < list.length; i += 4) {
        const x = this.sx(list[i][0]),
          y = this.sy(list[i][1]);
        c.globalAlpha = list.to ? 1 : 0.8 * (1 - (i / list.length) * 0.6);
        c.fillStyle = '#120828';
        c.fillRect(x - 1, y - 1, 5, 5);
        c.fillStyle = list.to ? '#8dff9c' : '#ffffff';
        c.fillRect(x, y, 3, 3);
      }
      if (list.to) {
        const [x, y] = list[list.length - 1];
        c.strokeStyle = '#8dff9c';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(this.sx(x), this.sy(y), 5 + Math.sin(t * 8), 0, 7);
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    hero(dt, t) {
      const { game: g, c, end } = this,
        h = g.hero;
      let { x, y } = h,
        fade = 1,
        lean = 0;
      this.tilt += turn(h.up - this.tilt) * (1 - Math.exp(-dt * 13));
      let pose = 'stand';
      if (h.on) {
        if (Math.abs(h.v) > 12) pose = Math.floor(t * 9) % 2 ? 'run1' : 'run2';
      } else if (h.free > 0) {
        pose = 'air';
        this.tilt = h.up = Math.atan2(h.vy, h.vx);
      } else pose = h.vx * Math.cos(h.up) + h.vy * Math.sin(h.up) > 0 ? 'air' : 'fall';
      if (end?.kind === 'over') {
        const k = Math.max(0, end.t - 0.1);
        x += Math.cos(h.up) * k * 60;
        y += Math.sin(h.up) * k * 60;
        lean = k * 6;
        pose = 'fall';
        fade = 1 - Math.max(0, k - 0.6) / 0.5;
      } else if (end?.kind === 'clear') {
        // The star gathers itself, then throws.
        const k = Math.max(0, end.t - 0.55),
          to = g.goal;
        if (!k) {
          x = to.x - Math.cos(h.up) * BODY;
          y = to.y - Math.sin(h.up) * BODY;
          lean = end.t * 22;
        } else {
          x = to.x + k * k * 700;
          y = to.y - k * 260 - k * k * 700;
          this.tilt = -Math.PI / 4;
          this.burst(x, y, '#ffe27a', 3, 40, 3);
        }
        pose = 'air';
      }
      if (h.free > 0) this.bits.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, vx: 0, vy: 0, life: 0.4, color: Math.random() < 0.5 ? '#54deff' : '#ffffff', size: 3 });
      // shadow under the feet while in the air
      const p = h.near;
      if (!h.on && !end && h.free <= 0) {
        const a = h.up,
          high = Math.hypot(h.x - p.x, h.y - p.y) - p.r,
          w = Math.max(2, 7 - high / 14);
        c.fillStyle = '#120828';
        c.globalAlpha = 0.45;
        for (let k = -w; k <= w; k++) c.fillRect(this.sx(p.x + Math.cos(a + k / p.r) * p.r) - 1, this.sy(p.y + Math.sin(a + k / p.r) * p.r) - 1, 2, 2);
      }
      c.globalAlpha = Math.max(0, fade) * (g.safe > 0 && !end && Math.floor(t * 16) % 2 ? 0.4 : 1);
      const s = art.hero[pose];
      const flat = Math.max(0, 1 - (t - (this.squash ?? -9)) * 8);
      c.save();
      c.translate(this.sx(x), this.sy(y));
      const a = this.tilt + Math.PI / 2;
      c.rotate(Math.round((a / TAU) * 64) * (TAU / 64));
      if (lean) c.translate(0, -BODY), c.rotate(lean), c.translate(0, BODY);
      c.scale(h.face * (1 + flat * 0.14), 1 - flat * 0.16);
      c.drawImage(s.canvas, -9, -s.h + 1);
      c.restore();
      c.globalAlpha = 1;
    }
    waves(dt) {
      const c = this.c;
      for (const r of this.rings) {
        r.t += dt * 2.2;
        const k = ease(Math.min(1, r.t));
        c.globalAlpha = Math.max(0, 1 - r.t);
        c.strokeStyle = r.color;
        c.lineWidth = r.t < 0.4 ? 2 : 1;
        c.beginPath();
        c.arc(this.sx(r.x), this.sy(r.y), r.size * k, 0, 7);
        c.stroke();
      }
      this.rings = this.rings.filter((r) => r.t < 1);
      c.globalAlpha = 1;
    }
    effects(dt) {
      const c = this.c;
      const drag = Math.exp(-dt * 2.4);
      for (const b of this.bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= drag;
        b.vy *= drag;
        c.globalAlpha = Math.min(1, Math.max(0, b.life * 3));
        c.fillStyle = b.color;
        c.fillRect(this.sx(b.x), this.sy(b.y), b.size, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0).slice(-260);
      c.globalAlpha = 1;
    }
    // Arrows at the edge of the screen toward the stars still missing
    compass(g, t) {
      const { c, W, H } = this;
      const to = g.goal?.lit ? [[g.goal, '#ffffff']] : this.closest(g).map((i) => [i, '#ffd23c']);
      if (g.boss?.now) to.push([{ x: g.boss.p.x + Math.cos(g.boss.now.a) * g.boss.p.r, y: g.boss.p.y + Math.sin(g.boss.now.a) * g.boss.p.r }, '#ff7a2a']);
      for (const [o, color] of to) {
        const x = this.sx(o.x),
          y = this.sy(o.y);
        if (x > 4 && y > 4 && x < W - 4 && y < H - 4) continue;
        const dx = x - W / 2,
          dy = y - H / 2,
          k = Math.min((W / 2 - 14) / Math.abs(dx || 1), (H / 2 - 14) / Math.abs(dy || 1)),
          a = Math.atan2(dy, dx),
          ax = W / 2 + dx * k,
          ay = H / 2 + dy * k + Math.sin(t * 5);
        for (const [grow, tone] of [[2, '#1a0f38'], [0, color]]) {
          c.fillStyle = tone;
          c.beginPath();
          for (const [r, b] of [[7, 0], [6, 2.5], [6, -2.5]]) c.lineTo(ax + Math.cos(a + b) * (r + grow), ay + Math.sin(a + b) * (r + grow));
          c.fill();
        }
      }
    }
    // Two are enough to choose a way.
    closest(g) {
      const far = (i) => Math.hypot(i.x - g.hero.x, i.y - g.hero.y);
      return g.items.filter((i) => i.kind === 'star').sort((a, b) => far(a) - far(b)).slice(0, 2);
    }
    // The exploding star, rising
    nova(g, t) {
      const { c, W, H } = this,
        y = this.sy(g.nova);
      if (y > H + 40) return;
      for (let x = 0; x < W; x += 3) {
        const u = x + this.cam.x;
        const wave = Math.sin(u * 0.045 + t * 2.4) * 7 + Math.sin(u * 0.11 - t * 3.7) * 4 + Math.sin(u * 0.021 + t) * 6;
        [['#8a1f4acc', -24], ['#d8381e', -12], ['#ff7a24', -3], ['#ffc23c', 9], ['#fff6c0', 26]].forEach(([color, off]) => {
          c.fillStyle = color;
          c.fillRect(x, Math.round(y + off + wave * (1 - off / 60)), 3, H);
        });
      }
      c.fillStyle = '#ffd86a';
      for (let i = 0; i < 26; i++) {
        const u = (hash(i) + t * (0.4 + hash(i + 5) * 0.5)) % 1;
        c.globalAlpha = 1 - u;
        c.fillRect(Math.round(hash(i + 30) * W + Math.sin(t * 2 + i) * 6), Math.round(y - 20 - u * 90), 2, 2);
      }
      c.globalAlpha = 1;
    }
  }
  window.GalaxyView = View;
})();
