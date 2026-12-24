'use strict';
// Draws the islands, the green light and the pulse on a small canvas.
(() => {
  const art = window.SafeArt;
  const { T, SWEEP, WARN, REACH, FUEL, GRAVITY, clamp } = window.Safe;
  const TAU = Math.PI * 2,
    GREEN = '#7ff75e';
  const { hash } = art;
  const tints = ['#1c0838', '#1a1048', '#081028', '#1c0418'];

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm; // reduced motion
      this.time = 0;
      this.layer = art.paper(1, 1); // for things that light cuts holes into
      this.haze = art.paper(1, 1);
    }
    // close: follow the first robot   head, foot: page pixels taken up by readings and buttons
    load(game, { close = false, head = 44, foot = 0, rest = 1, pads = 0 } = {}) {
      Object.assign(this, { game, close, head, foot, rest, pads, bits: [], waves: [], words: [], ghosts: [], shake: 0, flash: 0, stop: 0, lean: 0 });
      this.ground = art.ground(game);
      this.fit();
      this.cam = this.aim();
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight,
        g = this.game,
        tall = h > w;
      let near;
      if (this.close) near = tall ? w / 196 : Math.min(w / (g.boss ? 400 : 340), h / 226);
      else near = Math.min(w / (g.wide - 10), (h - this.foot) / (Math.min(g.tall, 240) + 8));
      const k = Math.max(1, this.close ? Math.round(near * dpr) : Math.floor(near * dpr + 0.12));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      this.unit = k / dpr; // page pixels to one of ours
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
        for (const p of [this.layer, this.haze]) (p.canvas.width = W), (p.canvas.height = H);
      }
      this.canvas.style.width = W * this.unit + 'px';
      this.canvas.style.height = H * this.unit + 'px';
    }
    // The corner of the world at the top left of the screen
    aim() {
      const { game: g, W, H } = this,
        me = g.robots[0],
        foot = this.foot / this.unit,
        head = this.head / this.unit,
        room = H - foot;
      const x = W >= g.wide ? (g.wide - W) / 2 : clamp(me.x + this.lean - W / 2, 0, g.wide - W);
      const y = room >= g.tall ? (g.tall - room) * (foot ? this.rest : 0.6) : clamp((g.boss ? Math.min(me.y, g.tall / 2 + 6) : me.y - 12) - (room + head) / 2, -head, g.tall - room);
      return { x, y };
    }

    // ---------- effects ----------
    burst(x, y, color, n, power = 60, fall = 160) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          v = power * (0.25 + Math.random() * 0.75);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.3, fall, life: 0.35 + Math.random() * 0.45, color, size: Math.random() < 0.5 ? 1 : 2 });
      }
      if (this.bits.length > 500) this.bits.splice(0, this.bits.length - 500);
    }
    wave(x, y, color, size = 24) {
      this.waves.push({ x, y, color, size, t: 0 });
    }
    word(o, text, color = '#ffffff') {
      this.words.push({ x: o.x, y: o.y - 30, text, color, t: 0 });
    }
    hear(name, o, why) {
      const tone = o?.i !== undefined ? art.paints[o.i].l : GREEN,
        hit = (s, f = 0) => ((this.shake = Math.max(this.shake, s)), (this.flash = Math.max(this.flash, f)));
      if (name === 'jump') this.burst(o.x, o.y, '#c8b8e0', 4, 30);
      else if (name === 'land') this.burst(o.x, o.y, '#c8b8e0', 5, 36);
      else if (name === 'pulse') hit(4, 0.12);
      else if (name === 'kept') {
        this.burst(o.x, o.y - 8, GREEN, 9, 70, -30);
        this.wave(o.x, o.y - 8, '#e0ffd0', 18);
        if (o.human && this.game.t - (o.since ?? -9) < 0.45) this.word(o, '아슬아슬!', '#e0ffd0');
      } else if (name === 'hurt') {
        this.burst(o.x, o.y - 8, why === 'pulse' ? '#ff7af0' : '#ff5a50', 20, 130);
        hit(7);
        if (o.human) this.stop = 0.07;
      } else if (name === 'out') this.burst(o.x, o.y - 8, tone, 40, 170), this.wave(o.x, o.y - 8, '#ffffff', 46);
      else if (name === 'shove') this.burst(o.x, o.y - 8, '#ffffff', 8, 100), this.wave(o.x, o.y - 8, '#ffffff', 14), hit(3), (this.stop = 0.03);
      else if (name === 'swat') this.burst(o.x, o.y - 5, '#ffffff', 8, 90);
      else if (name === 'caught') this.wave(o.x, o.y - (o.h || 0) / 2, '#e8f4ff', 14);
      else if (name === 'take') this.wave(o.x, o.y - 16, tone, 12);
      else if (name === 'plant') this.wave(o.x, o.y - 6, GREEN, 30), this.burst(o.x, o.y - 4, GREEN, 8, 60, -20);
      else if (name === 'charge') this.burst(o.x, o.y - 6, GREEN, 14, 70, -60), this.wave(o.x, o.y - 6, GREEN, 20);
      else if (name === 'empty') this.burst(o.x, o.y - 8, '#6a6484', 8, 40);
      else if (name === 'awake') this.wave(o.x, o.y, GREEN, o.r * 1.4), this.burst(o.x, o.y, GREEN, 14, 80, -20);
      else if (name === 'hop' || name === 'split') {
        for (const l of this.game.rings) if (l.on) this.wave(l.x, l.y, GREEN, l.r * 1.3);
      } else if (name === 'found' || name === 'join') this.burst(o.x, o.y - 6, '#fff0a0', 8, 60), name === 'found' && this.word(o, '찾았다!', '#fff0a0');
      else if (name === 'woke') this.burst(o.x, o.y - 6, GREEN, 10, 60, -30);
      else if (name === 'fade') this.burst(o.x, o.y - 6, '#ff7af0', 12, 80);
      else if (name === 'sank') this.burst(o.x, o.y - 6, '#fff0a0', 8, 50);
      else if (name === 'beaten') this.burst(o.x, o.y - 5, '#c68af0', 18, 120);
      else if (name === 'mend') this.burst(o.x, o.y - 8, '#ff6a80', 12, 70, -40);
      else if (name === 'shatter') this.burst(o.x, o.y + 12, '#c8f4ff', 14, 100);
      else if (name === 'spout') hit(2);
      else if (name === 'slam') this.burst(o.x, o.y, '#c8a0c0', 18, 120), hit(8);
      else if (name === 'pop') this.wave(o.x, o.y, GREEN, 40), this.word(o, '빛을 떨어뜨렸다!', GREEN);
      else if (name === 'tug') this.burst(o.x, o.y, GREEN, 10, 90), hit(2);
      else if (name === 'clank') this.burst(o.x, o.y - 6, '#ffffff', 8, 90);
      else if (name === 'gulp') this.wave(o.x, o.y - 26, '#ffb04a', 70);
      else if (name === 'dig' || name === 'rise') this.burst(o.x, o.y, '#a8e4ff', 16, 90);
      else if (name === 'bosshit') {
        for (let i = 0; i < 4; i++) this.burst(o.x + (Math.random() - 0.5) * 30, o.y - o.h / 2, ['#ff7af0', '#ffffff', '#ffd25a', '#ff7af0'][i], 12, 170);
        hit(11, 0.35);
        this.stop = 0.12;
      } else if (name === 'clear') {
        hit(this.game.boss ? 12 : 0, 0.45);
        const b = this.game.boss || this.game.gate;
        for (let i = 0; i < 6; i++) this.burst(b.x + (Math.random() - 0.5) * 50, b.y - 10 - Math.random() * 20, i % 2 ? GREEN : '#ffffff', 14, 150, 40);
      }
    }

    // ---------- pieces ----------
    put(s, x, y, flip = false, c = this.c) {
      x = Math.round(x);
      y = Math.round(y);
      if (!flip) return c.drawImage(s.canvas, x - (s.w >> 1), y - s.h);
      c.save();
      c.translate(x, y);
      c.scale(-1, 1);
      c.drawImage(s.canvas, -(s.w >> 1), -s.h);
      c.restore();
    }
    // Pixel ellipse, or half of one
    loop(x, y, rx, ry, color, from = 0, to = TAU, gap = 0) {
      const c = this.c,
        n = Math.ceil(rx * 5);
      c.fillStyle = color;
      for (let i = 0; i <= n; i++) {
        const a = from + ((to - from) * i) / n;
        if (gap && Math.floor(a * gap + this.time * 2) % 2) continue;
        c.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 1, 1);
      }
    }
    // The dome shows exactly what is safe; the ring on the ground is its footprint.
    light(l, front) {
      const g = this.game,
        c = this.c,
        x = l.x,
        y = g.heart(l),
        r = g.reach(l),
        asleep = !l.on && l.kind === 'C';
      if (r < 5) return;
      const color = l.kind === 'E' ? '#d8ffb8' : GREEN,
        flat = Math.max(3, r * 0.2);
      if (front) {
        this.loop(x, y + 8, r, flat, asleep ? '#4a6a6a' : color, 0, Math.PI, asleep ? 5 : 0);
        if (!asleep) this.loop(x, y + 8, r - 3, flat - 1, '#e8ffd8', 0.2, Math.PI - 0.2, 6);
        return;
      }
      if (!asleep) {
        const beat = this.warn > 0 ? 0.42 + 0.12 * Math.sin(this.time * 14) : 0.32,
          glow = c.createLinearGradient(0, y - r, 0, y + r);
        glow.addColorStop(0, 'rgba(60,220,60,.12)');
        glow.addColorStop(Math.min(1, 0.5 + 4 / r), 'rgba(80,255,60,1)');
        glow.addColorStop(Math.min(1, 0.52 + 6 / r), 'rgba(40,160,40,.35)');
        glow.addColorStop(1, 'rgba(20,120,30,.1)');
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = beat;
        c.fillStyle = glow;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        this.loop(x, y, r, r, this.warn > 0 ? '#e8ffd8' : color + 'b0', 0, TAU, this.warn > 0 ? 0 : 3);
        // sparks rise in the light
        for (let i = 0; i < r / 5; i++) {
          const u = (this.time * (0.5 + hash(i, 3) * 0.6) + hash(i, 1)) % 1,
            sx = x + (hash(i, 2) - 0.5) * r * 1.6;
          const sy = y + 8 - u * r * 1.3;
          if (Math.hypot(sx - x, sy - y) < r) c.fillStyle = u > 0.6 ? color + '80' : color, c.fillRect(Math.round(sx), Math.round(sy), 1, 3);
        }
      } else if (l.power > 0) this.loop(x, y, r, r, GREEN, -Math.PI / 2, -Math.PI / 2 + TAU * l.power);
      this.loop(x, y + 8, r, flat, asleep ? '#4a6a6a' : color, Math.PI, TAU, asleep ? 5 : 0);
      if (l.cap && g.versus) for (let i = 0; i < l.cap; i++) (c.fillStyle = '#ffffff'), c.fillRect(Math.round(x - l.cap * 3 + i * 6 + 1), Math.round(y - r - 7), 4, 4);
      if (l.kind === 'E') {
        // the gate: two posts and a door of light
        c.fillStyle = '#170a22';
        c.fillRect(x - 17, y - 25, 5, 33);
        c.fillRect(x + 12, y - 25, 5, 33);
        c.fillRect(x - 17, y - 29, 34, 5);
        c.fillStyle = '#b592d8';
        c.fillRect(x - 16, y - 28, 32, 2);
        c.fillStyle = '#ffc23c';
        c.fillRect(x - 15, y - 22, 1, 28);
        c.fillRect(x + 14, y - 22, 1, 28);
        c.globalAlpha = 0.3 + 0.12 * Math.sin(this.time * 4);
        c.fillStyle = '#e8ffd8';
        c.fillRect(x - 12, y - 24, 24, 32);
        c.globalAlpha = 1;
      }
    }
    robot(r) {
      if (r.out) return;
      if (r.kept && !r.lately) r.since = this.game.t; // when the light last took it in
      r.lately = r.kept;
      const c = this.c,
        set = art.robots[r.i],
        moving = Math.abs(r.vx) > 14,
        step = Math.floor(this.time * 11 + r.i) % 4,
        run = ['run0', 'run1', 'run2', 'run1'][step].slice(3);
      let pose = 'stand';
      if (r.stun > 0) pose = 'hurt';
      else if (r.hand) pose = !r.ground ? 'holdair' : moving ? 'hold' + run : 'hold';
      else if (r.swing > 0.2) pose = 'push';
      else if (!r.ground) pose = 'air';
      else if (moving) pose = 'run' + run;
      else if (Math.sin(this.time * 1.7 + r.i * 2) > 0.985) pose = 'blink';
      const flip = r.dir < 0,
        flash = r.safe > 0 && Math.floor(this.time * 16) % 2;
      const x = r.x,
        y = r.y + 1;
      if (r.burn) {
        for (const d of [-3, 3]) {
          const n = 5 + Math.floor(Math.random() * 5);
          c.fillStyle = '#48d8ff';
          c.fillRect(Math.round(x + d - 1), Math.round(y), 3, n);
          c.fillStyle = '#f0ffff';
          c.fillRect(Math.round(x + d), Math.round(y), 1, n - 2);
        }
        if (Math.random() < 0.5) this.bits.push({ x: x + (Math.random() - 0.5) * 8, y: y + 6, vx: 0, vy: 50, fall: 0, life: 0.3, color: '#48d8ff', size: 1 });
      }
      this.put((flash ? set.white : set)[pose], x, y, flip);
      // The lamp on the ear tells whether the light covers this robot.
      if (this.warn > 0 && !flash) {
        c.fillStyle = r.kept ? GREEN : '#ff4ad8';
        const lx = Math.round(x + (flip ? 6 : -7));
        c.fillRect(lx, Math.round(y - 14), 2, 3);
      }
      if (r.swing > 0.25) {
        c.fillStyle = '#ffffffc0';
        for (let i = -1; i < 2; i++) c.fillRect(Math.round(x + r.dir * (15 + (0.42 - r.swing) * 60)), Math.round(y - 9 + i * 4), 4, 1);
      }
      // fuel left, only in the air
      if (r.human && !r.ground && r.fuel < FUEL) {
        c.fillStyle = '#170a22';
        c.fillRect(Math.round(x) - 7, Math.round(y) + 4, 14, 3);
        c.fillStyle = r.fuel > 0.15 ? '#48d8ff' : '#ff7a5a';
        c.fillRect(Math.round(x) - 6, Math.round(y) + 5, Math.round((12 * Math.max(0, r.fuel)) / FUEL), 1);
      }
      if (this.game.versus) this.tab(r);
    }
    // Who is who, over the head
    tab(r) {
      const c = this.c,
        x = Math.round(r.x),
        y = Math.round(r.y - (r.hand ? 36 : 25));
      c.fillStyle = art.paints[r.i].r;
      for (let i = 0; i < 3; i++) c.fillRect(x - 2 + i, y + i, 5 - i * 2, 1);
      for (let i = 0; i < r.hp; i++) c.fillRect(x - r.hp * 2 + i * 4 + 1, y - 4, 2, 2);
    }
    // The way a thing in hand would fly
    arc(r) {
      if (!r.hand || !r.human || r.wind < 0.14) return;
      const v = this.game.aim(r),
        c = this.c;
      let x = r.x,
        y = r.y - r.h - 4,
        vx = v.vx + r.vx * 0.3,
        vy = v.vy;
      for (let i = 0; i < 46; i++) {
        x += vx / 45;
        y += vy / 45;
        vy += GRAVITY / 45;
        if (this.game.rock(x, y)) break;
        if (i % 2) (c.fillStyle = v.k >= 1 ? '#fff0a0' : '#ffffff'), c.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    }
    line(r) {
      const h = r.hook;
      if (!h && !r.zip) return;
      const c = this.c,
        a = h || r.zip,
        from = { x: r.x + r.dir * 5, y: r.y - 8 },
        n = Math.ceil(Math.hypot(a.x - from.x, a.y - from.y) / 3);
      for (let i = 0; i < n; i++) {
        c.fillStyle = i % 2 ? '#8a98b8' : '#e8f4ff';
        c.fillRect(Math.round(from.x + ((a.x - from.x) * i) / n), Math.round(from.y + ((a.y - from.y) * i) / n), 1, 1);
      }
      c.drawImage(art.hook.canvas, Math.round(a.x) - 2, Math.round(a.y) - 2);
    }
    gem(b) {
      const c = this.c,
        boss = this.game.boss;
      const s = b.still || b === boss?.stone ? (boss.kind === 'turtle' ? art.crystal : art.orb) : b.cells ? art.beacon : art.spent;
      this.put(s, b.x, b.y + 1);
      if (b.still || b === boss?.stone || this.game.versus) return;
      for (let i = 0; i < 3; i++) (c.fillStyle = i < b.cells ? GREEN : '#3f3a58'), c.fillRect(Math.round(b.x) - 5 + i * 4, Math.round(b.y) - 13, 3, 2);
    }
    kid(k) {
      const set = art.kids[k.name % art.kids.length];
      const s = k.state === 'sleep' ? set.sleep : k.state === 'off' ? set.off : k.state === 'follow' && k.moving && Math.floor(this.time * 10 + k.name) % 2 ? set.walk1 : set.walk0;
      const bob = k.state === 'follow' && !k.moving && Math.sin(this.time * 6 + k.name * 2) > 0.7 ? 1 : 0;
      this.put(s, k.x, k.y + 1 - bob, k.dir < 0);
      const c = this.c;
      if (k.state === 'sleep') {
        const u = (this.time * 0.6 + k.name * 0.3) % 1;
        c.fillStyle = '#ffffff';
        const x = Math.round(k.x + 5 + u * 4),
          y = Math.round(k.y - 11 - u * 8);
        for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]) c.fillRect(x + dx, y + dy, 1, 1);
      } else if (k.state === 'off' && k.wake > 0) this.loop(k.x, k.y - 5, 9, 9, GREEN, -Math.PI / 2, -Math.PI / 2 + (TAU * k.wake) / 1.2);
      else if (this.warn > 0 && this.warn < 2.2 && k.state !== 'off' && !this.game.lit(k, 3)) (c.fillStyle = '#ff4ad8'), c.fillRect(Math.round(k.x), Math.round(k.y - 18), 2, 4), c.fillRect(Math.round(k.x), Math.round(k.y - 13), 2, 2);
    }
    foe(f) {
      const two = (list, v) => list[Math.floor(this.time * v) % 2];
      if (f.kind === 'beetle') this.put(two(art.beetle, f.stun > 0 ? 16 : 6), f.x, f.y + 1, f.dir > 0);
      else if (f.kind === 'thief') this.put(two(art.thief, 18), f.x, f.y + 3 + Math.sin(this.time * 4), f.dir > 0);
      else this.put(two(art.moth, f.on ? 5 : 11), f.x, f.y + 4);
    }
    guardian(b, back) {
      const c = this.c,
        hurt = b.ache > 0 && Math.floor(this.time * 20) % 2,
        big = (s, x, y, flip) => this.put(hurt ? (s.pale ||= art.white(s, '#ffd8f8')) : s, x, y, flip);
      if (b.kind === 'turtle') {
        if (back) return;
        const walk = b.state === 'walk' ? Math.floor(this.time * 5) % 3 : b.state === 'charge' ? 1 + (Math.floor(this.time * 18) % 2) : 0,
          jolt = b.state === 'huff' ? Math.round(Math.sin(this.time * 60)) : 0;
        if (!b.stone) this.put(art.crystal, b.x + jolt, b.y - 27);
        big(art.turtle[walk], b.x + jolt, b.y + 1, b.dir > 0);
        if (b.state === 'daze') for (let i = 0; i < 3; i++) (c.fillStyle = '#ffe07a'), c.fillRect(Math.round(b.x + b.dir * 20 + Math.cos(this.time * 6 + i * 2.1) * 9), Math.round(b.y - 26 + Math.sin(this.time * 6 + i * 2.1) * 3), 2, 2);
        if (b.state === 'huff') this.alarm(b.x + b.dir * 22, b.y - 34);
      } else if (b.kind === 'hawk') {
        if (back) return;
        if (!b.stone) {
          c.fillStyle = '#c8d4e8';
          for (let i = 0; i < 5; i++) c.fillRect(Math.round(b.x + ((b.orb.x - b.x) * i) / 5), Math.round(b.y + 1 + i * 3), 1, 2);
          this.put(art.orb, b.orb.x, b.orb.y + 7);
          // how many more pulls it takes
          for (let i = 0; i < b.grip; i++) (c.fillStyle = '#ffffff'), c.fillRect(Math.round(b.orb.x) - 4 + i * 5, Math.round(b.orb.y) + 10, 3, 2);
        }
        const flap = b.state === 'dive' ? 0 : Math.floor(this.time * 9) % 4;
        big(art.hawk[[0, 1, 2, 1][flap]], b.x, b.y + 6, b.dir < 0);
        if (b.state === 'mark' && b.goal) {
          this.alarm(b.x, b.y - 24);
          this.loop(b.goal.x, b.goal.y + 8, 15, 5, '#ff5a6a', 0, TAU, 3);
        }
      } else if (b.kind === 'worm') {
        if (back || b.up <= 0) return;
        const s = art.worm[b.load < 0.4 && b.state === 'up' ? 1 : 0],
          high = Math.round(s.h * b.up);
        c.save();
        c.beginPath();
        c.rect(b.x - 30, b.y - 60, 60, 61);
        c.clip();
        big(s, b.x + 4 * -b.dir, b.y + 1 + s.h - high, b.dir > 0);
        c.restore();
      } else if (back) {
        const beat = 1 + Math.sin(this.time * 5) * 0.5;
        this.loop(b.x, b.y - 26, 42 + beat * 2, 42 + beat * 2, '#ff6a2a80', 0, TAU, 4);
        big(art.core[Math.round(b.open * 4)], b.x, b.y + 12);
      } else
        for (const h of b.hands) {
          const jolt = h.state === 'hold' ? Math.round(Math.sin(this.time * 70)) : 0;
          if (h.state === 'hunt' || h.state === 'hold') {
            // its shadow falls where the blow will land
            let y = h.y;
            while (y < this.game.lava && !this.game.at(Math.floor(h.x / T), Math.floor(y / T))) y += T;
            this.loop(h.x, Math.floor(y / T) * T, 15, 3, '#ff5a6a', 0, TAU, 3);
          }
          this.put(art.fist, h.x + jolt, h.y + 14, h.side > 0);
        }
    }
    alarm(x, y) {
      this.c.fillStyle = Math.floor(this.time * 12) % 2 ? '#ffffff' : '#ff5a6a';
      this.c.fillRect(Math.round(x), Math.round(y), 3, 7);
      this.c.fillRect(Math.round(x), Math.round(y) + 9, 3, 3);
    }

    // ---------- the picture ----------
    draw(dt) {
      this.fit();
      const { c, W, H, game: g } = this,
        area = g.spec.area,
        p = g.pulse,
        me = g.robots[0];
      this.time += dt;
      const t = this.time;
      this.lean += ((this.close ? me.dir * 22 : 0) - this.lean) * Math.min(1, dt * 1.6);
      const at = this.aim(),
        k = 1 - Math.exp(-dt * 8);
      this.cam.x += (at.x - this.cam.x) * k;
      this.cam.y += (at.y - this.cam.y) * k;
      this.shake *= Math.exp(-dt * 8);
      this.flash *= Math.exp(-dt * 6);
      // seconds until the wave starts, while it is worth worrying about
      this.warn = p.front === null && !p.off && p.t < WARN && g.status === 'play' ? p.t : p.front !== null ? 0.01 : 0;
      const jx = this.calm ? 0 : Math.round((Math.random() - 0.5) * this.shake),
        jy = this.calm ? 0 : Math.round((Math.random() - 0.5) * this.shake);
      const X = Math.round(this.cam.x) + jx,
        Y = Math.round(this.cam.y) + jy;
      c.setTransform(1, 0, 0, 1, 0, 0);
      this.backdrop(area, X, Y);
      c.setTransform(1, 0, 0, 1, -X, -Y);
      const seen = (o, m = 60) => o.x > X - m && o.x < X + W + m;

      for (const s of g.spouts) if (seen(s)) this.spout(s, area);
      if (g.boss) this.guardian(g.boss, true);
      c.drawImage(this.ground.canvas, 0, 0);
      for (const s of g.spikes) if (s.state !== 'gone') c.drawImage(art.icicle.canvas, Math.round(s.x) - 6 + (s.state === 'shake' ? Math.round(Math.sin(t * 70)) : 0), Math.round(s.y));
      this.sea(area, X, Y);
      // Where a hopping ring goes next
      for (const l of g.rings) {
        if (l.kind !== 'H' || !l.spots) continue;
        const n = l.spots[(l.i + 1) % l.spots.length];
        this.loop(n.x, n.y + 8, l.r, l.r * 0.2, '#7ff75e90', 0, TAU, 4);
      }
      const lamps = [...g.rings.filter((l) => l.on || l.kind === 'C'), ...g.beacons.filter((b) => b.state === 'set' && b.cells > 0)].filter((l) => seen(l, 90));
      for (const l of lamps) this.light(l, false);
      for (const it of g.items) this.put(it.kind === 'h' ? art.heart : art.battery, it.x, it.y - 4 + Math.sin(t * 3 + it.x) * 2);
      for (const k2 of g.kids) if (seen(k2)) this.kid(k2);
      for (const f of g.foes) if (seen(f)) this.foe(f);
      if (g.boss) this.guardian(g.boss, false);
      for (const b of g.beacons) this.gem(b);
      for (const r of g.robots) this.line(r);
      for (const r of [...g.robots].reverse()) this.robot(r);
      for (const s of g.shots) {
        c.save();
        c.translate(Math.round(s.x), Math.round(s.y));
        c.rotate(Math.atan2(s.vy, s.vx));
        const pic = s.kind === 'plume' ? art.plume : art.shard;
        c.drawImage(pic.canvas, -(pic.w >> 1), -(pic.h >> 1));
        c.restore();
      }
      for (const l of lamps) this.light(l, true);
      for (const r of g.robots) this.arc(r);
      this.dust(dt, area, X, Y);
      this.dark(X, Y, lamps);
      this.beam(X, Y, lamps);
      this.floaters(dt);
      // the count, over every person's head
      if (this.warn > 0 && p.front === null)
        for (const r of g.robots) {
          if (!r.human || r.out) continue;
          const n = Math.ceil(p.t),
            u = n - p.t;
          if (art.digits[n]) c.drawImage(art.digits[n].canvas, Math.round(r.x) - 7, Math.round(r.y - (r.hand ? 52 : g.versus ? 46 : 40) - Math.max(0, 0.15 - u) * 40));
        }
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (this.close) this.signs(X, Y);
      if (this.flash > 0.02 && !this.calm) (c.fillStyle = `rgba(255,235,255,${this.flash})`), c.fillRect(0, 0, W, H);
    }
    backdrop(area, X, Y) {
      const { c, W, H, game: g } = this,
        img = art.walls[area],
        w = img.naturalWidth || img.w || 0,
        h = img.naturalHeight || img.h || 0;
      c.fillStyle = tints[area];
      c.fillRect(0, 0, W, H);
      if (!w) return;
      const k = Math.max((W * 1.12) / w, (H * 1.06) / h),
        fx = g.wide > W ? clamp(X / (g.wide - W), 0, 1) : 0.5,
        fy = g.tall > H ? clamp(Y / (g.tall - H), 0, 1) : 0.6;
      c.imageSmoothingEnabled = area < 2;
      c.drawImage(img.canvas || img, Math.round((W - w * k) * fx), Math.round((H - h * k) * fy), Math.ceil(w * k), Math.ceil(h * k));
      c.imageSmoothingEnabled = false;
      // pushed back, so that the islands stand out
      c.fillStyle = tints[area] + (area === 1 ? 'a6' : area ? '60' : '8c');
      c.fillRect(0, 0, W, H);
      if (area === 1 && !this.calm && Math.sin(this.time * 0.9) * Math.sin(this.time * 7.3) > 0.93) (c.fillStyle = '#c8c0ff30'), c.fillRect(0, 0, W, H);
    }
    // What lies below: lava, storm cloud or black water
    sea(area, X, Y) {
      const { c, W, H, game: g } = this,
        [a, b, d, e] = art.lands[area].sea,
        top = g.lava,
        t = this.time;
      if (Y + H < top - 6) return;
      const from = Math.floor(X / 2) * 2;
      for (let x = from; x < X + W; x += 2) {
        const h = Math.round(Math.sin(x * 0.045 + t * 1.3) * 2 + Math.sin(x * 0.11 - t * 2.1) * 1.3);
        c.fillStyle = b;
        c.fillRect(x, top + h, 2, 5);
        c.fillStyle = a;
        c.fillRect(x, top + h, 2, 1);
        c.fillStyle = d;
        c.fillRect(x, top + h + 5, 2, 14);
        c.fillStyle = e;
        c.fillRect(x, top + h + 19, 2, Y + H - top);
      }
      for (let i = 0; i < 40; i++) {
        const x = X + ((hash(i, 5) * W * 1.3 + t * (4 + hash(i, 6) * 6) - X * 0.2) % W + W) % W,
          y = top + 8 + hash(i, 7) ** 1.6 * 110;
        c.fillStyle = y < top + 22 ? a : b;
        c.globalAlpha = 0.25 + 0.35 * Math.sin(t * 1.5 + i);
        if (c.globalAlpha > 0) c.fillRect(Math.round(x), Math.round(y), 5 + hash(i, 8) * 16, 1);
      }
      c.globalAlpha = 1;
    }
    spout(s, area) {
      const c = this.c,
        [a, b, d] = art.lands[area].sea,
        x = Math.round(s.x);
      if (s.t > 2.8 && s.t < 3.6) for (let i = 0; i < 4; i++) (c.fillStyle = i % 2 ? a : b), c.fillRect(x - 8 + hash(i, Math.floor(this.time * 14)) * 16, Math.round(s.y - 3 - hash(i + 9, Math.floor(this.time * 14)) * 13), 2, 2);
      if (!(s.high > 3)) return;
      const top = Math.round(s.y - s.high);
      for (const [color, w] of [[d, 20], [b, 14], [a, 6]]) (c.fillStyle = color), c.fillRect(x - w / 2 + Math.round(Math.sin(this.time * 30 + w)), top + (20 - w) / 3, w, s.high + 8);
      if (Math.random() < 0.6) this.bits.push({ x, y: top, vx: (Math.random() - 0.5) * 90, vy: -50, fall: 260, life: 0.6, color: b, size: 2 });
    }
    // Before the pulse everything dims but the light.
    dark(X, Y, lamps) {
      if (!this.warn) return;
      const { W, H, game: g } = this,
        q = this.haze.c,
        deep = g.pulse.front === null ? (1 - this.warn / WARN) * 0.55 : 0.55;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'source-over';
      q.clearRect(0, 0, W, H);
      q.fillStyle = `rgba(22,4,40,${deep})`;
      q.fillRect(0, 0, W, H);
      q.globalCompositeOperation = 'destination-out';
      q.fillStyle = '#000';
      const hole = (x, y, r) => {
        const f = q.createRadialGradient(x - X, y - Y, r * 0.68, x - X, y - Y, r);
        f.addColorStop(0, '#000');
        f.addColorStop(1, '#0000');
        q.fillStyle = f;
        q.fillRect(x - X - r, y - Y - r, r * 2, r * 2);
      };
      for (const l of lamps) if (l.on || l.beacon) hole(l.x, g.heart(l), g.reach(l) * 1.5);
      for (const r of g.robots) if (!r.out) hole(r.x, r.y - 9, 26);
      this.c.drawImage(this.haze.canvas, X, Y);
    }
    // The pulse itself: a wall of light, parted by the domes. Before it comes, arrows show the side.
    beam(X, Y, lamps) {
      const { W, H, game: g } = this,
        p = g.pulse,
        o = this.layer,
        q = o.c;
      if (!this.warn) return;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'source-over';
      q.clearRect(0, 0, W, H);
      const t = this.time,
        h = g.spec.heart,
        cx = h ? h[0] * T - X : 0,
        cy = h ? h[1] * T - Y : 0;
      if (p.front === null) {
        const u = 1 - this.warn / WARN,
          flash = Math.floor(t * (4 + u * 8)) % 2;
        if (p.dir === 'O') {
          for (let i = 0; i < 3; i++) {
            const r = 14 + ((t * 50 + i * 16) % 48);
            this.c.globalAlpha = 0.8 - r / 80;
            this.loop(h[0] * T, h[1] * T, r, r, '#ff7af0');
          }
          this.c.globalAlpha = 1;
          return;
        }
        // a glowing edge with chevrons
        const side = p.dir === 'R' || p.dir === 'L',
          deep = 5 + u * 9;
        q.fillStyle = flash ? '#ff9af4' : '#e040c8';
        const s = { R: [0, 0, deep, H], L: [W - deep, 0, deep, H], U: [0, H - deep - this.foot / this.unit, W, deep], D: [0, 0, W, deep] }[p.dir];
        q.globalAlpha = 0.35 + u * 0.4;
        q.fillRect(...s);
        q.globalAlpha = 1;
        const dir = p.dir === 'R' || p.dir === 'D' ? 1 : -1,
          run = (t * 40) % 12;
        for (let a = side ? 26 : 18; a < (side ? H : W); a += 30)
          for (let i = 0; i < 5; i++) {
            const d = deep + 3 + run + (4 - Math.abs(i - 2) * 1.5);
            if (side) q.fillRect(dir > 0 ? d : W - d, a + i * 2, 3, 2);
            else q.fillRect(a + i * 2, dir > 0 ? d : H - d - this.foot / this.unit, 2, 3);
          }
        this.c.drawImage(o.canvas, X, Y);
        return;
      }
      const f = p.front,
        tail = 80;
      if (p.dir === 'O') {
        const put = (r, w, color) => ((q.strokeStyle = color), (q.lineWidth = w), q.beginPath(), q.arc(cx, cy, Math.max(1, r), 0, TAU), q.stroke());
        for (let i = 0; i < 8; i++) if (f > i * 9) put(f - i * 9, 9, `rgba(226,64,214,${0.5 - i * 0.06})`);
        put(f, 5, '#ffb8f8');
        put(f, 2, '#ffffff');
      } else {
        const line = { R: f - X, L: g.wide - f - X, U: g.tall - f - Y, D: f - 20 - Y }[p.dir],
          side = p.dir === 'R' || p.dir === 'L',
          back = p.dir === 'R' || p.dir === 'D' ? -1 : 1;
        const s = side ? q.createLinearGradient(line, 0, line + back * tail, 0) : q.createLinearGradient(0, line, 0, line + back * tail);
        s.addColorStop(0, 'rgba(240,90,230,.85)');
        s.addColorStop(1, 'rgba(150,40,200,0)');
        q.fillStyle = s;
        if (side) q.fillRect(back < 0 ? line - tail : line, 0, tail, H);
        else q.fillRect(0, back < 0 ? line - tail : line, W, tail);
        for (let a = 0; a < (side ? H : W); a += 3) {
          const j = Math.round(Math.sin(a * 0.3 + t * 40) * 2 + hash(a, Math.floor(t * 30)) * 4);
          q.fillStyle = '#ffb8f8';
          side ? q.fillRect(line - 3 + j, a, 7, 3) : q.fillRect(a, line - 3 + j, 3, 7);
          q.fillStyle = '#ffffff';
          side ? q.fillRect(line - 1 + j, a, 3, 3) : q.fillRect(a, line - 1 + j, 3, 3);
        }
      }
      q.globalCompositeOperation = 'destination-out';
      q.fillStyle = '#000';
      for (const l of lamps) if (l.on || l.beacon) q.beginPath(), q.arc(l.x - X, g.heart(l) - Y, g.reach(l), 0, TAU), q.fill();
      this.c.drawImage(o.canvas, X, Y);
    }
    dust(dt, area, X, Y) {
      const { c, W, H, game: g } = this,
        t = this.time;
      for (const b of this.bits) {
        b.life -= dt;
        b.vy += b.fall * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        c.fillStyle = b.color;
        c.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
      }
      this.bits = this.bits.filter((b) => b.life > 0);
      // the air of each place: embers, rain and wind, snow
      const n = this.calm ? 12 : 34;
      for (let i = 0; i < n; i++) {
        const v = 0.5 + hash(i, 11);
        let x = hash(i, 12) * W * 1.2,
          y = hash(i, 13) * H * 1.2,
          w = 1,
          h = 1;
        if (area === 1) (x += t * 26 * v + (this.blow = (this.blow || 0) + (g.gust * dt) / n) * v * 1.6), (y += t * 130 * v), (w = 1 + Math.abs(g.gust) / 22), (h = g.gust ? 1 : 5), (c.fillStyle = '#a8a4e090');
        else if (area === 2) (x += Math.sin(t * v + i) * 12), (y += t * 16 * v), (c.fillStyle = '#d8f8ffa0');
        else (x += Math.sin(t * v + i) * 9), (y -= t * 20 * v), (c.fillStyle = i % 3 ? '#ff8a2ab0' : '#ffe07ac0');
        x = (((x - X * v * 0.6) % W) + W) % W;
        y = (((y - Y * v * 0.6) % H) + H) % H;
        c.fillRect(Math.round(X + x), Math.round(Y + y), w, h);
      }
    }
    floaters(dt) {
      const c = this.c;
      for (const w of this.waves) {
        w.t += dt * 2.6;
        c.globalAlpha = Math.max(0, 1 - w.t);
        this.loop(w.x, w.y, Math.max(1, w.size * w.t ** 0.6), Math.max(1, w.size * w.t ** 0.6), w.color);
      }
      this.waves = this.waves.filter((w) => w.t < 1);
      c.globalAlpha = 1;
      c.textAlign = 'center';
      c.font = '10px ArcadePixel, monospace';
      for (const w of this.words) {
        w.t += dt;
        const y = Math.round(w.y - Math.min(1, w.t * 3) * 8);
        c.fillStyle = '#170a22';
        for (const [x, d] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillText(w.text, Math.round(w.x) + x, y + d);
        c.fillStyle = w.color;
        c.fillText(w.text, Math.round(w.x), y);
      }
      this.words = this.words.filter((w) => w.t < 1.1);
    }
    // Arrows at the edge of the screen to what matters out of sight
    signs(X, Y) {
      const { c, W, H, game: g } = this,
        me = g.robots[0],
        low = H - Math.max(this.foot, this.pads) / this.unit,
        high = this.head / this.unit;
      const list = [];
      const eta = g.pulse.front === null ? g.pulse.t : 0;
      const rings = g.rings.filter((l) => l !== g.gate && l.kind !== 'T' && (l.on || l.kind === 'C')).map((l) => ({ l, d: Math.hypot(l.x - me.x, l.y - me.y) }));
      if (eta < 6 || g.versus) for (const r of rings.sort((a, b) => a.d - b.d).slice(0, 2)) list.push([r.l, GREEN]);
      for (const b of g.beacons) if (b.state !== 'held' || g.foes.some((f) => f.load === b)) list.push([b, '#ffc23c']);
      if (g.gate) list.push([g.gate, '#ffffff']);
      if (g.boss) list.push([g.boss, '#ff5a6a']);
      const lost = g.kids.filter((k) => ['sleep', 'stay', 'off', 'taken'].includes(k.state)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
      if (lost) list.push([lost, '#a8e4f0', lost]);
      const used = [];
      for (const [o, color, kid] of list) {
        const x = o.x - X,
          y = o.y - 8 - Y;
        if (x > -4 && x < W + 4 && y > 0 && y < H - this.foot / this.unit) continue;
        const ax = clamp(x, 12, W - 12);
        let ay = clamp(y, high + 10, low - 14);
        while (used.some((u) => Math.abs(u.x - ax) < 16 && Math.abs(u.y - ay) < 16)) ay += 17;
        used.push({ x: ax, y: ay });
        const a = Math.atan2(y - ay, x - ax),
          px = Math.round(ax),
          py = Math.round(ay);
        c.fillStyle = '#170a22d0';
        c.fillRect(px - 7, py - 7, 14, 14);
        c.fillStyle = color;
        for (let i = 0; i < 4; i++) for (let j = -i; j <= i; j++) c.fillRect(Math.round(px + Math.cos(a) * (11 - i) - Math.sin(a) * j), Math.round(py + Math.sin(a) * (11 - i) + Math.cos(a) * j), 1, 1);
        if (kid) c.drawImage(art.kids[kid.name % 5].walk0.canvas, 0, 2, 11, 7, px - 5, py - 3, 11, 7);
        else if (o.beacon) c.drawImage((o.cells ? art.beacon : art.spent).canvas, px - 5, py - 5);
        else if (o === g.boss) c.fillRect(px - 1, py - 4, 3, 5), c.fillRect(px - 1, py + 2, 3, 2);
        else if (o === g.gate) c.strokeStyle = color, c.lineWidth = 1, c.strokeRect(px - 3.5, py - 4.5, 7, 9);
        else this.loop(px, py, 4, 3, color);
      }
    }
  }
  window.SafeView = View;
})();
