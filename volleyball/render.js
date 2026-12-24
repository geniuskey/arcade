'use strict';
// Draws a match on a small canvas: painted sea, sand, crowd, net and players.
(() => {
  const art = window.VolleyArt,
    { NET, HALF, FULL, clamp } = window.Volley;
  const TAU = Math.PI * 2;
  // How each beach looks: colour laid over the painted bay (multiply), sand, light on the people
  const scenes = {
    day: { wash: ['#6fc4ff', '#ffffff'], sand: ['#f4d898', '#e2b56a'], sky: ['#3a9cf0', '#9fdcff'], blue: 0.75 },
    wind: { wash: ['#8fd8e8', '#f0fff4'], sand: ['#f0dca4', '#d4b070'], sky: ['#4cb0d8', '#c8f0ec'], blue: 0.6 },
    rain: { wash: ['#5a6c94', '#8c9cb4'], sand: ['#b09a80', '#8c745c'], sky: ['#46587c', '#93a5bd'] },
    dusk: { wash: ['#ffd0b0', '#ffe8d0'], sand: ['#eab878', '#c88850'], sky: ['#5a62b8', '#ffae7c'] },
    fair: { wash: ['#ffc8f0', '#fff4e8'], sand: ['#f8d8a0', '#e4ac70'], sky: ['#7a5cc8', '#ff9cc4'] },
    moon: { wash: ['#28306c', '#4c5ca4'], sand: ['#8c86b4', '#5e5a90'], sky: ['#141a48', '#4a5ca8'] },
    stadium: { wash: ['#78b4ff', '#ffffff'], sand: ['#f4d08c', '#dca860'], sky: ['#2f6fd8', '#8fd0ff'], blue: 0.6 },
    sunset: { wash: ['#ff9c78', '#ffc890'], sand: ['#e8a070', '#b8685c'], sky: ['#7a3a78', '#ff9a5c'] },
  };

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm;
      this.time = 0;
      this.bay = new Image();
      this.bay.src = '../assets/arcade/beach.webp';
      this.bay.onload = () => (this.back = null);
      this.cam = { x: 0, y: 0 };
      this.bits = [];
      this.rings = [];
      this.trail = [];
    }
    // The court is 440 wide. Tall screens show a part of it, larger, and follow the ball.
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth * dpr,
        h = innerHeight * dpr,
        tall = h > w;
      const thumbs = document.body.classList.contains('touch'),
        rivals = this.game?.teams.every((q) => q.players.some((p) => p.human));
      // thumbs get the strips beside the court
      const k = tall ? w / (rivals ? 430 : 256) : thumbs ? h / 250 : Math.max(h / 250, Math.min(h / 205, w / 440)),
        W = Math.ceil(w / k),
        H = Math.ceil(h / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
        this.canvas.style.width = (W * k) / dpr + 'px';
        this.canvas.style.height = (H * k) / dpr + 'px';
        this.back = null;
      }
      this.scale = k / dpr;
      this.floor = H - Math.round(tall ? (thumbs ? 190 : 120) / this.scale : thumbs ? 40 : 30);
    }
    load(game, scene, colors) {
      this.game = game;
      this.scene = scenes[scene];
      this.name = scene;
      this.back = null;
      this.kits = game.players.map((p) => art.dress(p, colors[p.team.i]));
      this.show = game.players.map((p) => ({ pose: art.poses.idle, step: Math.random() * 6, tail: { x: -0.6, y: 0.8, t: 0 }, blink: Math.random() * 4 }));
      this.colors = colors;
      this.bits = [];
      this.rings = [];
      this.trail = [];
      this.shake = this.flash = this.joy = 0;
      this.cam = { x: 0, y: 0 };
      this.fit();
    }

    // ---------- the painted part, made once for each size ----------
    paint() {
      const { W, H, scene } = this,
        wide = W + 40,
        shore = this.floor - 22;
      const p = art.paper(wide, H),
        c = p.c;
      const g = c.createLinearGradient(0, 0, 0, shore);
      scene.sky.forEach((k, i) => g.addColorStop(i, k));
      c.fillStyle = g;
      c.fillRect(0, 0, wide, H);
      if (this.bay.naturalWidth) {
        // the painting without its own strip of sand
        const cut = this.bay.height * 0.93,
          z = Math.max(wide / this.bay.width, Math.min(shore, wide) / cut),
          bw = this.bay.width * z,
          bh = this.bay.height * z;
        c.imageSmoothingQuality = 'high';
        c.globalAlpha = 1;
        c.drawImage(this.bay, (wide - bw) / 2, shore - cut * z, bw, bh);
        const top = shore - cut * z;
        if (top > 0) {
          // more sky above it on tall screens
          const s = c.createLinearGradient(0, 0, 0, top + 40);
          s.addColorStop(0, '#0f4fae');
          s.addColorStop((top + 2) / (top + 40), '#1f74d0'); // solid down to the painting's edge
          s.addColorStop(1, '#1f74d000');
          c.fillStyle = s;
          c.fillRect(0, 0, wide, top + 40);
        }
        if (scene.blue) {
          // clear daylight instead of the painted evening
          c.globalCompositeOperation = 'color';
          c.globalAlpha = scene.blue;
          const d = c.createLinearGradient(0, 0, 0, shore);
          d.addColorStop(0, scene.sky[0]);
          d.addColorStop(0.6, scene.sky[1]);
          d.addColorStop(0.72, '#2a9cc8');
          d.addColorStop(1, '#4cc8c8');
          c.fillStyle = d;
          c.fillRect(0, 0, wide, shore);
          c.globalAlpha = 0.22;
          c.globalCompositeOperation = 'screen';
          c.fillRect(0, 0, wide, shore);
          c.globalAlpha = 1;
        }
        c.globalCompositeOperation = 'multiply';
        const m = c.createLinearGradient(0, 0, 0, shore);
        scene.wash.forEach((k, i) => m.addColorStop(i, k));
        c.fillStyle = m;
        c.fillRect(0, 0, wide, shore);
        c.globalCompositeOperation = 'source-over';
      }
      if (this.name === 'moon') this.night(p, wide, shore);
      if (this.name === 'stadium') this.stands(p, wide, shore);
      // sand
      const s = c.createLinearGradient(0, shore, 0, H);
      s.addColorStop(0, scene.sand[0]);
      s.addColorStop(1, scene.sand[1]);
      c.fillStyle = s;
      c.fillRect(0, shore, wide, H - shore);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const lo = art.dark(scene.sand[1], 0.2),
        hi = art.light(scene.sand[0], 0.45);
      for (let i = 0; i < wide * 2.4; i++) {
        const y = shore + 1 + rnd() ** 1.4 * (H - shore);
        p.dot(Math.floor(rnd() * wide), Math.floor(y), rnd() < 0.55 ? lo : hi, rnd() < 0.3 ? 3 : 1, 1);
      }
      // ripples in the sand, wider towards the viewer
      for (let i = 0; i < 26; i++) {
        const y = Math.floor(this.floor + 14 + rnd() * Math.max(6, H - this.floor - 16)),
          x = rnd() * wide,
          n = 14 + rnd() * 34;
        for (let k = 0; k < n; k += 2) p.dot(Math.round(x + k), y + Math.round(Math.sin(k / 6) * 1.2), lo, 2, 1);
      }
      this.back = p;
    }
    night(p, wide, shore) {
      let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 90; i++) p.dot(Math.floor(rnd() * wide), Math.floor(rnd() * shore * 0.55), rnd() < 0.3 ? '#ffe8a8' : '#c8d4ff', rnd() < 0.12 ? 2 : 1, 1);
      const x = Math.round(wide * 0.62),
        y = Math.max(46, Math.round(shore * 0.32));
      p.c.globalAlpha = 0.14;
      art.disc(p, x, y, 48, 48, '#fff6d8');
      art.disc(p, x, y, 40, 40, '#fff6d8');
      p.c.globalAlpha = 1;
      art.disc(p, x, y, 31, 31, '#fff2c4');
      for (const [dx, dy, r] of [[-10, -8, 7], [9, 4, 9], [-6, 13, 5], [14, -14, 4], [-19, 6, 4]]) art.disc(p, x + dx, y + dy, r, r * 0.9, '#ecd9a4');
      p.c.globalAlpha = 0.5;
      for (let i = 0; i < 16; i++) p.dot(Math.round(x - 14 + rnd() * 28 - i * 0.4), Math.round(shore * 0.66 + i * ((shore * 0.32) / 16)), '#fff2c4', Math.round(4 + rnd() * 12), 1);
      p.c.globalAlpha = 1;
    }
    stands(p, wide, shore) {
      const c = p.c;
      for (const [x, w] of [[0, wide * 0.3], [wide * 0.7, wide * 0.3]]) {
        for (let r = 0; r < 4; r++) p.dot(x, shore - 14 - r * 11, ['#24408c', '#2c4ca0', '#3458b4', '#3c64c8'][r], w, 12);
        p.dot(x, shore - 60, '#ffffff', w, 2);
      }
      c.fillStyle = '#1a2c60';
      for (const x of [wide * 0.3 - 3, wide * 0.7]) c.fillRect(x, shore - 104, 3, 100);
      for (const x of [wide * 0.3 - 13, wide * 0.7 - 10]) {
        p.dot(x, shore - 114, '#1a2c60', 24, 12);
        for (let i = 0; i < 3; i++) p.dot(x + 3 + i * 7, shore - 111, '#fffbe0', 5, 6);
      }
    }

    // ---------- frame ----------
    draw(dt) {
      this.fit();
      if (!this.back) this.paint();
      const { c, W, H, game: g, cam, floor } = this,
        b = g.ball;
      this.time += dt;
      const t = this.time;
      this.shake = (this.shake || 0) * Math.exp(-dt * 8);
      this.flash = (this.flash || 0) * Math.exp(-dt * 22);
      this.joy = Math.max(0, (this.joy || 0) - dt);
      // The camera leans towards the ball, and rises with a high one.
      const me = g.players.find((p) => p.human),
        span = Math.max(0, 250 - W / 2),
        eye = clamp(b.x * 0.72 + (me && g.status !== 'point' ? me.x * 0.28 : 0), -span, span),
        lift = Math.max(0, b.y + 26 - (floor - 26));
      cam.x += (eye - cam.x) * Math.min(1, dt * 5);
      cam.y += (lift - cam.y) * Math.min(1, dt * (lift > cam.y ? 9 : 4));
      const quake = this.calm ? 0 : this.shake;
      const ox = Math.round(W / 2 - cam.x + (Math.random() - 0.5) * quake * 2),
        oy = Math.round(floor + cam.y + (Math.random() - 0.5) * quake * 2);
      this.ox = ox;
      this.oy = oy;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      const dy = oy - floor;
      c.fillStyle = this.scene.sky[0];
      c.fillRect(0, 0, W, H);
      c.drawImage(this.back.canvas, Math.round(-20 - clamp(cam.x * 0.09, -19, 19)), Math.round(dy * 0.55));
      if (dy) {
        c.fillStyle = this.scene.sand[1];
        c.drawImage(this.back.canvas, 0, floor - 22, W, H - floor + 22, 0, oy - 22, W, H - floor + 22);
      }
      this.sea(t, oy - 22);
      c.translate(ox, oy);
      this.crowd(t);
      this.court(g, t);
      for (const k of g.crabs) this.crab(k, t);
      this.shadows(g);
      this.netFar(g, t);
      const line = [...g.players.keys()].sort((a, z) => g.players[z].n - g.players[a].n);
      for (const i of line) this.player(g.players[i], i, dt, t);
      this.marks(g, t);
      this.ball(g, dt, t);
      this.netNear();
      this.water(g, t);
      this.effects(dt);
      c.setTransform(1, 0, 0, 1, 0, 0);
      this.sky(g, t, dt);
      if (this.flash > 0.03) {
        c.fillStyle = `rgba(255,250,220,${(this.flash * (this.calm ? 0.15 : 0.6)).toFixed(3)})`;
        c.fillRect(0, 0, W, H);
      }
    }
    // Moving glints and the last wave on the beach
    sea(t, y) {
      const c = this.c,
        W = this.W;
      c.fillStyle = this.name === 'moon' ? '#8c9ce0' : '#ffffff';
      for (let i = 0; i < 22; i++) {
        const k = (i * 0.618) % 1,
          x = (((i * 97 + t * (4 + k * 6)) % (W + 40)) + W + 40) % (W + 40) - 20;
        c.globalAlpha = 0.25 + 0.3 * Math.sin(t * 2 + i);
        if (c.globalAlpha > 0.05) c.fillRect(Math.round(x), Math.round(y - 5 - k * 44), Math.round(3 + (1 - k) * 8), 1);
      }
      c.globalAlpha = 0.85;
      const reach = 3 + Math.sin(t * 0.8) * 2.4;
      for (let x = 0; x < W; x += 4) c.fillRect(x, Math.round(y - 3 + reach + Math.sin(x * 0.05 + t) * 1.6), 4, 2);
      c.globalAlpha = 0.3;
      c.fillStyle = this.name === 'moon' ? '#28306c' : '#4cc0d0';
      for (let x = 0; x < W; x += 4) c.fillRect(x, y - 3, 4, Math.max(1, Math.round(reach + Math.sin(x * 0.05 + t) * 1.6)));
      c.globalAlpha = 1;
    }
    // Onlookers behind the court. They jump when a point is made.
    crowd(t) {
      const c = this.c,
        full = this.name === 'stadium' ? 30 : this.name === 'fair' ? 22 : this.name === 'moon' ? 9 : 13;
      const tones = ['#ff6a5a', '#ffd23c', '#3aa8d8', '#7ad06a', '#c87ae0', '#ffffff', '#ff9c4a'],
        skins = ['#f4c49c', '#c98a5c', '#ffd7b0', '#a86a44'],
        hats = ['#4a2e20', '#1c1a2a', '#c8843a', '#e8e0d0', '#8a3b24'];
      const dim = this.name === 'moon' ? 0.45 : this.name === 'rain' ? 0.25 : 0;
      for (let i = 0; i < full; i++) {
        const x = Math.round(-236 + ((i * 0.618 + 0.13) % 1) * 472);
        if (Math.abs(x) < 16 || (x > 176 && x < 222)) continue;
        const hop = this.joy > 0 ? Math.abs(Math.sin(t * 9 + i * 1.7)) * 5 : Math.max(0, Math.sin(t * 1.3 + i * 2.1)) * 0.8,
          y = -27 - Math.round(hop) + (i % 3);
        const tint = (k) => art.mix(k, '#1c2050', dim);
        c.fillStyle = tint(art.INK);
        const long = i % 3 === 1;
        c.fillRect(x - 5, y - 3, 11, 9);
        c.fillRect(x - 4, y - 13, 9, 10);
        c.fillRect(x - 3, y - 14, 7, 1);
        c.fillRect(x - 3, y + 6, 7, 8);
        c.fillStyle = tint(skins[(i * 3) % 4]);
        c.fillRect(x - 4, y - 1, 9, 5);
        c.fillRect(x - 3, y - 11, 7, 8);
        c.fillRect(x - 2, y + 7, 2, 6);
        c.fillRect(x + 1, y + 7, 2, 6);
        c.fillStyle = tint(tones[i % 7]);
        c.fillRect(x - 3, y - 2, 7, 8);
        c.fillStyle = tint(art.dark(tones[i % 7], 0.25));
        c.fillRect(x - 3, y + 4, 7, 3);
        c.fillStyle = tint(hats[(i * 2) % 5]);
        c.fillRect(x - 3, y - 13, 7, 3);
        c.fillRect(x - 4, y - 12, 2, long ? 11 : 4);
        c.fillRect(x + 3, y - 12, 2, long ? 11 : 4);
        c.fillStyle = tint(art.INK);
        c.fillRect(x - 1, y - 8, 1, 2);
        c.fillRect(x + 2, y - 8, 1, 2);
        if (this.joy > 0) {
          c.fillStyle = tint(skins[(i * 3) % 4]);
          c.fillRect(x - 7, y - 9 - (i % 2), 2, 9);
          c.fillRect(x + 6, y - 10 + (i % 2), 2, 9);
        }
      }
      // The shaved-ice cart is on every beach.
      if (this.name !== 'sunset') c.drawImage(art.cart.canvas, 184, -43);
      else c.drawImage(art.cart.canvas, -52, -44);
      if (this.name === 'fair') {
        for (let x = -240; x < 240; x += 12) {
          c.fillStyle = tones[(((x / 12) | 0) + 40) % 5];
          const y = -62 + Math.round(Math.sin((x / 80) * Math.PI) ** 2 * 9 + Math.sin(t * 2 + x) * 0.8);
          c.fillRect(x, y, 6, 3);
          c.fillRect(x + 1, y + 3, 4, 2);
          c.fillRect(x + 2, y + 5, 2, 2);
        }
      }
    }
    court(g, t) {
      const c = this.c,
        L = g.half,
        blue = this.name === 'day' || this.name === 'wind' ? '#2c62c8' : '#f4f0ff';
      for (const q of g.puddles) {
        const p = { c };
        c.globalAlpha = 0.55;
        art.disc(p, q.x, 0, q.w, 7, '#4a6488');
        art.disc(p, q.x - 3, -1, q.w - 7, 5, '#7f9cc0');
        c.globalAlpha = 1;
        c.fillStyle = '#dcecff';
        for (let i = 0; i < 4; i++) {
          const k = (t * 1.3 + i * 0.27) % 1;
          c.globalAlpha = 1 - k;
          c.fillRect(Math.round(q.x - q.w * 0.6 + i * q.w * 0.4 - k * 4), (i % 2) * 4 - 2, Math.round(2 + k * 8), 1);
        }
        c.globalAlpha = 1;
      }
      c.fillStyle = blue;
      c.fillRect(-L, -13, L * 2, 1);
      c.fillRect(-L - 6, 11, L * 2 + 12, 2);
      for (const s of [-1, 1]) for (let y = -13; y < 12; y++) c.fillRect(Math.round(s * (L + ((y + 13) / 24) * 6)) - 1, y, 2, 1);
      if (L !== HALF) {
        c.globalAlpha = 0.25;
        for (const s of [-1, 1]) c.fillRect(s * HALF, -12, 1, 24);
        c.globalAlpha = 1;
      }
    }
    // The tide lies over whatever is beyond the back lines.
    water(g, t) {
      if (g.now !== 'tide') return;
      const c = this.c;
      this.edge = (this.edge ?? HALF + 60) + (g.half + 9 - (this.edge ?? HALF + 60)) * 0.02;
      for (const s of [-1, 1])
        for (let y = -20; y < this.H - this.oy; y += 2) {
          const x = this.edge + (y + 13) * 0.25 + Math.sin(y * 0.25 + t * 1.6) * 3;
          c.globalAlpha = 0.5;
          c.fillStyle = '#2f9cc8';
          c.fillRect(s < 0 ? -420 : Math.round(x), y, Math.round(420 - x), 2);
          c.globalAlpha = 0.9;
          c.fillStyle = '#f0ffff';
          c.fillRect(Math.round(s * x) - (s < 0 ? 0 : 3), y, 3, 2);
        }
      c.globalAlpha = 1;
    }
    crab(k, t) {
      if (k.hide) {
        this.c.fillStyle = art.dark(this.scene.sand[1], 0.2);
        this.c.fillRect(Math.round(k.x) - 4, 1, 8, 2);
        if (k.hide > 1) return;
      }
      const s = art.crabs[Math.floor(t * 6 + k.x) & 1];
      this.c.drawImage(s.canvas, Math.round(k.x - s.w / 2), -5 + (k.hide ? 5 : 0), s.w, k.hide ? 5 : s.h);
    }
    depth(p) {
      return p.n ? -5 : 4;
    }
    shadows(g) {
      const p = { c: this.c };
      this.c.globalAlpha = 0.26;
      for (const q of g.players) art.disc(p, q.x, this.depth(q), clamp(11 - q.y * 0.07, 4, 11) * (q.state === 'dive' || q.state === 'lie' ? 1.7 : 1), 2.4, '#4a2440');
      const b = g.ball;
      if (g.status !== 'serve') art.disc(p, b.x, 0, clamp(7 - b.y * 0.02, 3, 7), 2, '#4a2440');
      this.c.globalAlpha = 1;
    }

    // ---------- net ----------
    netFar(g, t) {
      const c = this.c;
      c.fillStyle = art.INK;
      c.fillRect(3, -NET - 17, 4, NET + 5);
      c.fillStyle = '#c8343c';
      c.fillRect(4, -NET - 16, 2, NET + 3);
      // a flag that shows the wind, turning before it comes
      const wind = g.gust.told ? g.gust.next : g.wind;
      c.fillStyle = art.INK;
      c.fillRect(4, -NET - 30, 1, 14);
      const s = Math.sign(wind) || 1,
        n = 5 + Math.min(11, Math.abs(wind) * 0.16);
      for (let i = 0; i < n; i++) {
        const y = -NET - 30 + Math.sin(t * (3 + Math.abs(wind) * 0.12) - i * 0.7) * (Math.abs(wind) > 8 ? 1.4 : 0.3) + (Math.abs(wind) > 8 ? 0 : i * 0.5);
        c.fillStyle = i % 4 < 2 ? '#ffd23c' : '#ff5a3c';
        c.fillRect(Math.round(5 + s * i - (s < 0 ? 2 : 0)), Math.round(y), 1, 5);
      }
      // mesh, seen almost from its edge
      for (let i = 0; i <= 10; i++) {
        const x = 5 - i,
          y = -NET - 13 + i * 2.2;
        c.fillStyle = i % 2 ? '#ffffffb0' : '#24204080';
        c.fillRect(x, Math.round(y), 1, 34);
      }
      c.fillStyle = '#242040';
      for (let k = 0; k < 6; k++) for (let i = 0; i <= 10; i++) c.fillRect(5 - i, Math.round(-NET - 9 + i * 2.2 + k * 5.6), 1, 1);
      c.fillStyle = '#ffffff';
      for (let i = 0; i <= 10; i++) c.fillRect(5 - i, Math.round(-NET - 14 + i * 2.2), 1, 3);
    }
    netNear() {
      const c = this.c;
      c.fillStyle = art.INK;
      c.fillRect(-8, -NET + 6, 5, NET + 6);
      c.fillStyle = '#e0444c';
      c.fillRect(-7, -NET + 7, 3, NET + 4);
      c.fillStyle = '#ff9c94';
      c.fillRect(-7, -NET + 7, 1, NET + 4);
      c.fillStyle = '#ffffff';
      c.fillRect(-7, -NET + 20, 3, 5);
    }

    // ---------- people ----------
    poseOf(p, s, dt) {
      const g = this.game,
        P = art.poses,
        b = g.ball,
        done = g.status === 'point' || g.status === 'over';
      if (p.state === 'dive') return P.dive;
      if (p.state === 'lie') return p.clock > 0.28 ? P.sad : P.lie;
      if (done && p.state === 'run') return g.scorer === p.team ? (Math.abs(p.vx) < 30 ? P.cheer : null) : g.clock > 0.5 ? P.sad : P.ready;
      if (g.status === 'serve' && g.server === p && Math.abs(p.vx) < 12) return P.hold;
      if (g.status === 'toss' && g.server === p) return p.state === 'jump' ? (p.hit ? P.hit : P.wind) : g.clock < 0.35 ? P.throw : P.wind;
      if (p.hit) return p.hit > 0.1 ? P.hit : P.after;
      if (p.state === 'jump') {
        const foe = p.team.side * b.x < 0 || (p.team.touches === 0 && Math.abs(p.x) < 34);
        return foe ? P.wall : P.wind;
      }
      if (p.since < 0.24) return { dig: P.bumped, set: P.pushed, over: P.pushed, dive: P.lie }[p.act] || null;
      if (Math.abs(p.vx) > 14) return null; // running
      if (g.status === 'rally') {
        // hands go out as the ball comes down
        const near = Math.abs(b.x - p.x) < 34 && b.vy < 0 && g.canTouch(p);
        if (near && b.y < 120) return p.team.touches > 0 && Math.hypot(b.vx, b.vy) < 330 ? P.set : P.dig;
        return P.ready;
      }
      return P.idle;
    }
    player(p, i, dt, t) {
      const s = this.show[i],
        kit = this.kits[i],
        g = this.game;
      let want = this.poseOf(p, s, dt);
      if (!want) {
        s.step += Math.abs(p.vx) * dt * 0.115;
        want = art.runAt(s.step);
      }
      const quick = p.hit || p.since < 0.1 || p.state === 'dive' ? 34 : want === art.poses.cheer ? 14 : 19;
      s.pose = art.blend(s.pose, want, 1 - Math.exp(-dt * quick));
      const air = p.vy * 0.012;
      s.tail.x += (clamp((-p.vx * p.face) / 130 - 0.25, -1.5, 0.6) - s.tail.x) * Math.min(1, dt * 7);
      s.tail.y += (clamp(0.95 - Math.abs(p.vx) / 200 - air * 0.42, -1.3, 1.6) - s.tail.y) * Math.min(1, dt * 8);
      s.tail.t = t;
      s.blink -= dt;
      if (s.blink < -0.12) s.blink = 2 + Math.random() * 3;
      let hop = 0;
      if (want === art.poses.cheer) hop = Math.abs(Math.sin(t * 7 + i)) * 7;
      else if (want === art.poses.idle || want === art.poses.ready) hop = Math.max(0, Math.sin(t * 5 + i)) * 0.9;
      const mood = p.hit || want === art.poses.cheer || p.state === 'dive' ? 'shout' : s.blink < 0 || want === art.poses.sad ? 'shut' : '';
      const full = p.team.rhythm >= FULL || (g.ball.combo && g.hitter?.team === p.team);
      const glow = full && !this.calm ? (Math.sin(t * 14) > 0 ? '#ffe25a' : '#ff8a3c') : full ? '#ffe25a' : '';
      const x = p.x,
        y = this.depth(p) - p.y - hop;
      art.figure(this.c, x, y, s.pose, kit, p.face, { mood, tail: s.tail, glow });
      if (p.human) {
        // who is who
        const top = Math.round(y - 58 - (kit.look.item === 'ears' ? 6 : 0) + Math.sin(t * 5) * 1.2),
          two = g.players.filter((q) => q.human).indexOf(p) > 0;
        const c = this.c;
        for (const [k, o] of [[art.INK, 1], [two ? '#7fe0ff' : '#ffe25a', 0]]) {
          c.fillStyle = k;
          for (let r = 0; r < 4 + o; r++) c.fillRect(Math.round(x) - 4 + r - o, top + r, 7 - r * 2 + o * 2 > 0 ? 7 - r * 2 + o * 2 : 1, 1 + o);
        }
      }
      if (Math.abs(p.vx) > 90 && p.state === 'run' && Math.random() < dt * 14) this.puff(p.x - p.face * 6, this.depth(p), 1, 0.4);
    }

    // ---------- where the ball will be ----------
    marks(g, t) {
      if (g.status !== 'rally' && g.status !== 'toss') return;
      const c = this.c,
        b = g.ball;
      const mine = g.players.filter((p) => p.human && (g.status === 'toss' ? g.server === p : g.canTouch(p)));
      const land = g.drop(b.r + 1);
      if (land && g.status === 'rally') {
        const human = g.teams.some((k) => k.side * land.x > 0 && k.players.some((p) => p.human)),
          r = 9 + Math.min(20, land.t * 16);
        c.fillStyle = human ? '#fff6c0' : '#ffffff';
        c.globalAlpha = human ? 0.95 : 0.4;
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU;
          c.fillRect(Math.round(land.x + Math.cos(a) * 9), Math.round(Math.sin(a) * 3), 2, 1);
          if (human && i % 2) c.fillRect(Math.round(land.x + Math.cos(a) * r), Math.round((Math.sin(a) * r) / 3), 1, 1);
        }
        c.globalAlpha = 1;
      }
      // A ring that closes on the ball: press when it touches.
      for (const p of mine) {
        let wait = null;
        if (p.state === 'jump') wait = Math.max(0, (Math.hypot(b.x - (p.x - p.team.side * 7), b.y - p.y - 57) - 8) / 130);
        else if (p.state === 'run') {
          const soft = Math.hypot(b.vx, b.vy) < 330 || b.vy > 0,
            c1 = g.drop(g.status === 'toss' || (p.team.touches > 0 && soft) ? 54 : 30);
          if (c1 && Math.abs(c1.x - p.x) < 60) wait = c1.t;
        }
        if (wait === null || wait > 0.75) continue;
        const r = b.r + 3 + wait * 46,
          hot = wait < 0.1;
        c.fillStyle = hot ? '#ffe25a' : '#ffffff';
        c.globalAlpha = hot ? 1 : 0.85 - wait * 0.7;
        const n = Math.round(r * 3.4);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          c.fillRect(Math.round(b.x + Math.cos(a) * r), Math.round(-b.y + Math.sin(a) * r), hot ? 2 : 1, hot ? 2 : 1);
        }
        c.globalAlpha = 1;
      }
    }
    ball(g, dt, t) {
      const c = this.c,
        b = g.ball,
        v = Math.hypot(b.vx, b.vy);
      const hot = g.shot === 'combo' && g.status === 'rally';
      if (g.status !== 'serve') this.trail.push({ x: b.x, y: b.y, v, hot });
      while (this.trail.length > (hot ? 20 : 11)) this.trail.shift();
      this.trail.forEach((q, i) => {
        const k = i / this.trail.length;
        if (q.v < 250 && !q.hot) return;
        c.globalAlpha = k * (q.hot ? 0.8 : 0.42);
        art.disc({ c }, q.x, -q.y, b.r * k, b.r * k, q.hot ? ['#ff5a3c', '#ffd23c', '#fff6c0'][i % 3] : '#ffffff');
      });
      c.globalAlpha = 1;
      const f = art.balls[b.kind],
        s = f[(((Math.round((b.turn || 0) * 2.55) % 16) + 16) % 16) | 0];
      c.drawImage(s.canvas, Math.round(b.x - s.w / 2), Math.round(-b.y - s.h / 2));
      // an arrow for a ball above the screen
      const top = -this.oy + 8;
      if (-b.y < top - 4) {
        c.fillStyle = '#ffffff';
        for (let i = 0; i < 4; i++) c.fillRect(Math.round(b.x) - i, top + 14 + i, i * 2 + 1, 1);
      }
    }

    // ---------- weather in front ----------
    sky(g, t) {
      const c = this.c,
        { W, H } = this;
      const wind = g.wind;
      if (g.now === 'wet' || this.name === 'rain') {
        c.fillStyle = '#c8dcf4';
        c.globalAlpha = 0.5;
        for (let i = 0; i < 70; i++) {
          const k = (i * 0.618) % 1,
            y = ((k * 997 + t * (330 + k * 160)) % (H + 20)) - 10,
            x = (((i * 71 - y * 0.18) % W) + W) % W;
          c.fillRect(Math.round(x), Math.round(y), 1, 6);
        }
        c.globalAlpha = 1;
      }
      if (Math.abs(wind) > 12) {
        c.fillStyle = '#ffffff';
        this.drift = (this.drift || 0) + wind * 0.05;
        for (let i = 0; i < 16; i++) {
          const k = (i * 0.618) % 1,
            x = (((i * 83 + this.drift * (1 + k)) % (W + 60)) + W + 60) % (W + 60) - 30;
          c.globalAlpha = Math.min(0.5, Math.abs(wind) / 110);
          c.fillRect(Math.round(x), Math.round(20 + k * (this.floor - 30) + Math.sin(t * 2 + i) * 4), Math.round(8 + Math.abs(wind) * 0.25), 1);
        }
        c.globalAlpha = 1;
      }
      if (this.name === 'moon')
        for (let i = 0; i < 12; i++) {
          c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.9);
          if (c.globalAlpha < 0.1) continue;
          c.fillStyle = '#fff2a8';
          c.fillRect(Math.round((i * 0.618 % 1) * W + Math.sin(t * 0.7 + i) * 14), Math.round(this.floor - 14 - (i * 0.37 % 1) * 70 + Math.cos(t * 0.9 + i) * 8), 2, 2);
        }
      c.globalAlpha = 1;
    }

    // ---------- bits and rings ----------
    puff(x, y, n, force = 1) {
      const tones = [this.scene.sand[0], this.scene.sand[1], art.light(this.scene.sand[0], 0.4)];
      for (let i = 0; i < n; i++) this.bits.push({ x: x + (Math.random() - 0.5) * 8, y, vx: (Math.random() - 0.5) * 150 * force, vy: -(30 + Math.random() * 110) * force, g: 330, t: 0, life: 0.25 + Math.random() * 0.35, r: Math.random() < 0.4 ? 3 : 2, tone: tones[i % 3] });
    }
    spark(x, y, n, tones, force = 1) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          v = (50 + Math.random() * 130) * force;
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 90, t: 0, life: 0.2 + Math.random() * 0.4, r: 2, tone: tones[i % tones.length] });
      }
    }
    ring(x, y, tone, r = 26, life = 0.32) {
      this.rings.push({ x, y, tone, r, t: 0, life });
    }
    effects(dt) {
      const c = this.c;
      for (const q of this.rings) {
        q.t += dt;
        const k = Math.min(1, q.t / q.life),
          r = 5 + (q.r - 5) * (1 - (1 - k) ** 2),
          n = Math.round(r * 3.2);
        c.globalAlpha = 1 - k;
        c.fillStyle = q.tone;
        for (let i = 0; i < n; i++) c.fillRect(Math.round(q.x + Math.cos((i / n) * TAU) * r), Math.round(q.y + Math.sin((i / n) * TAU) * r), 2, 2);
      }
      this.rings = this.rings.filter((q) => q.t < q.life);
      for (const q of this.bits) {
        q.t += dt;
        q.vy += q.g * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        c.globalAlpha = Math.min(1, (1 - q.t / q.life) * 2);
        if (q.t < q.life) (c.fillStyle = q.tone), c.fillRect(Math.round(q.x), Math.round(q.y), q.r, q.r);
      }
      this.bits = this.bits.filter((q) => q.t < q.life);
      c.globalAlpha = 1;
    }
    // Court position to a place on the page, for the words that pop up
    place(x, y) {
      return [clamp((this.ox + x) * this.scale, 60, innerWidth - 60), clamp((this.oy - y) * this.scale, 90, innerHeight - 40)];
    }
    hear(name, d) {
      const g = this.game,
        b = g.ball,
        gold = ['#ffe25a', '#fff6c0', '#ff9c3c'];
      if (name === 'touch') {
        this.ring(b.x, -b.y, d.q === 1 ? '#ffe25a' : '#ffffff', d.q === 1 ? 26 : 16);
        if (d.q === 1) this.spark(b.x, -b.y, 9, gold);
      } else if (name === 'spike') {
        this.shake = 2.5;
        this.spark(b.x, -b.y, 8, ['#ffffff', '#ffe25a']);
      } else if (name === 'signature') {
        this.shake = 7;
        this.flash = 0.5;
        this.ring(b.x, -b.y, '#ffe25a', 60, 0.45);
        this.ring(b.x, -b.y, '#ff6a3c', 40, 0.4);
        this.spark(b.x, -b.y, 34, gold, 1.8);
      } else if (name === 'stuff') {
        this.shake = 4;
        this.ring(b.x, -b.y, '#7fe0ff', 34);
        this.spark(b.x, -b.y, 16, ['#ffffff', '#7fe0ff']);
      } else if (name === 'graze') this.ring(b.x, -b.y, '#ffffff', 20);
      else if (name === 'land') {
        this.shake = Math.min(6, d.v / 90);
        this.puff(d.x, 0, Math.min(46, 12 + d.v / 12), 0.7 + d.v / 500);
      } else if (name === 'dive' || name === 'slide') this.puff(d.x + d.face * 12, this.depth(d), 12, 0.8);
      else if (name === 'jump') this.puff(d.x, this.depth(d), 6, 0.6);
      else if (name === 'step') this.puff(d.x, this.depth(d), 4, 0.5);
      else if (name === 'point') this.joy = d.won ? 4 : 1.7;
      else if (name === 'ready') for (const p of d.players) this.ring(p.x, -p.y - 26, '#ffe25a', 40, 0.5);
      else if (name === 'crab') this.puff(d.x, 0, 12), this.spark(d.x, -6, 8, ['#ff6a3c', '#ffffff']);
      else if (name === 'serve') this.trail = [];
    }
  }
  window.VolleyView = View;
})();
