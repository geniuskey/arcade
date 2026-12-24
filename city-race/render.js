'use strict';
// Draws the city from above at an angle. Heights lean away from a point below the screen centre,
// so that every facade towards us can be seen.
(() => {
  const city = window.CityMap,
    art = window.CityArt,
    { light, ahead, speed, clamp } = window.CityRace;
  const { box, glow, SIDE } = art;
  const EYE = 460, // how high we float
    TALL = 0.86; // buildings are drawn a little lower than they are
  const rise = (z) => EYE / (EYE - z * TALL);

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d', { alpha: false });
      this.calm = calm;
      this.cam = { x: 0, y: 0 };
      this.t = 0;
      this.tiles = new Map();
      this.fade = new Map();
      this.bits = [];
      this.rings = [];
      this.skids = [];
      this.texts = [];
      this.shake = 0;
      this.dawn = 0;
      this.rain = Array.from({ length: 110 }, (_, i) => [art.hash(i, 1), art.hash(i, 2), 0.7 + art.hash(i, 3) * 0.6]);
      this.resize();
    }
    resize() {
      const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1;
      const s = Math.min(Math.min(w, h) / 330, Math.max(w, h) / 560);
      const step = dpr > 1.5 ? 6 : 1;
      this.scale = Math.max(0.9, Math.floor(s * step + 0.01) / step || 1);
      this.w = this.canvas.width = Math.ceil(w / this.scale);
      this.h = this.canvas.height = Math.ceil(h / this.scale);
      this.canvas.style.width = this.w * this.scale + 'px';
      this.canvas.style.height = this.h * this.scale + 'px';
      this.c.imageSmoothingEnabled = false;
      const v = (this.veil = art.sheet(this.w, this.h, (c, W, H) => {
        const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.56);
        g.addColorStop(0, '#05061600');
        g.addColorStop(1, '#050616b8');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      }));
      return v;
    }
    load(game) {
      this.game = game;
      this.cam = { x: game.me.x, y: game.me.y };
      this.bits = [];
      this.skids = [];
      this.texts = [];
      this.fade.clear();
      this.dawn = 0;
      this.tilesNear(9e9);
    }
    say(text, color = '#fff', big) {
      this.texts = this.texts.filter((t) => t.t > 0.25);
      for (const t of this.texts) t.up += 15;
      this.texts.push({ text, color, t: 1.5, up: 0, big });
    }
    burst(x, y, n, colors, force) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.3, v = force * (0.3 + Math.random() * 0.7);
        this.bits.push({ x, y, z: 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 30 + Math.random() * 90, t: 0.3 + Math.random() * 0.4, color: colors[i % colors.length], s: 1 + (i % 2) });
      }
    }
    hit(power, x, y) {
      this.shake = Math.min(1, power / 200);
      this.burst(x, y, Math.min(26, 6 + power / 10), ['#fff0b0', '#ffb040', '#ff6a3a'], 90 + power * 0.6);
    }

    // World to screen, z above the ground
    at(x, y, z = 0) {
      const k = z ? rise(z) : 1;
      return [this.vx + (x - this.ox - this.vx) * k, this.vy + (y - this.oy - this.vy) * k, k];
    }
    tile(i, j) {
      const key = i * 1000 + j;
      let c = this.tiles.get(key);
      if (!c) this.tiles.set(key, (c = art.ground(i, j)));
      else if (this.tiles.size > 60) this.tiles.delete(key), this.tiles.set(key, c); // newest last
      return c;
    }
    tilesNear(budget) {
      const { cam, w, h } = this, pad = 150;
      for (let i = Math.floor((cam.x - w / 2 - pad) / SIDE); i <= Math.floor((cam.x + w / 2 + pad) / SIDE); i++)
        for (let j = Math.floor((cam.y - h / 2 - pad) / SIDE); j <= Math.floor((cam.y + h / 2 + pad) / SIDE); j++)
          if (!this.tiles.has(i * 1000 + j) && budget-- > 0) this.tile(i, j);
      while (this.tiles.size > 90) this.tiles.delete(this.tiles.keys().next().value);
    }

    draw(dt, game = this.game) {
      const { c, w, h } = this, me = game.me;
      this.t += dt;
      // Look where the car is going.
      const lead = 0.46, tx = me.x + clamp(me.vx * lead, -w * 0.24, w * 0.24), ty = me.y + clamp(me.vy * lead, -h * 0.22, h * 0.22);
      const ease = 1 - Math.exp(-4.5 * dt);
      this.cam.x += (tx - this.cam.x) * ease;
      this.cam.y += (ty - this.cam.y) * ease;
      this.shake = Math.max(0, this.shake - dt * 3);
      const wob = this.calm ? 0 : this.shake * 7;
      this.ox = Math.round(this.cam.x - w / 2 + (Math.random() - 0.5) * wob);
      this.oy = Math.round(this.cam.y - h / 2 + (Math.random() - 0.5) * wob);
      this.vx = w / 2;
      this.vy = h / 2 + 150 + h * 0.2;
      const { ox, oy } = this;
      this.tilesNear(1);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      for (let i = Math.floor(ox / SIDE); i <= Math.floor((ox + w) / SIDE); i++) for (let j = Math.floor(oy / SIDE); j <= Math.floor((oy + h) / SIDE); j++) c.drawImage(this.tile(i, j), i * SIDE - ox, j * SIDE - oy);
      const cars = game.all.filter((o) => o.x > ox - 60 && o.x < ox + w + 60 && o.y > oy - 60 && o.y < oy + h + 60).sort((a, b) => a.y - b.y);
      this.marks(cars, dt);
      this.drizzle(dt);
      this.guide(game);
      this.traps(game);
      this.lights(cars, game);
      for (const o of cars) this.car(o, game);
      this.roofs(game);
      this.dust(dt);
      this.town(game, dt);
      this.shine(cars, game);
      this.sky(dt, game);
    }

    // ---------- on the ground ----------
    marks(cars, dt) {
      const { c, ox, oy } = this;
      for (const o of cars) {
        const slip = Math.abs(o.slide) > 46, v = speed(o);
        const cos = Math.cos(o.a), sin = Math.sin(o.a), back = -o.model.l * 0.32, half = o.model.w * 0.36;
        for (const s of [-1, 1]) {
          const x = o.x + cos * back - sin * half * s, y = o.y + sin * back + cos * half * s, key = s < 0 ? 'left' : 'right';
          if (slip && o[key]) this.skids.push([o[key][0], o[key][1], x, y, 5]);
          o[key] = slip ? [x, y] : null;
          // Water thrown up behind the wheels
          if (dt && v > 110 && Math.random() < (slip ? 0.7 : 0.25)) this.bits.push({ x, y, z: 1, vx: -o.vx * 0.1 + (Math.random() - 0.5) * 50, vy: -o.vy * 0.1 + (Math.random() - 0.5) * 50, vz: 20 + Math.random() * 40, t: 0.22 + Math.random() * 0.25, color: o === this.game.me && this.game.heat > 60 ? '#ff9ad0' : '#9fc4ff', s: 1 + (Math.random() < 0.4), soft: true });
        }
      }
      if (this.skids.length > 420) this.skids.splice(0, this.skids.length - 420);
      c.lineWidth = 2;
      for (const s of this.skids) {
        s[4] -= dt;
        if (s[4] <= 0 || s[0] < ox - 20 || s[0] > ox + this.w + 20 || s[1] < oy - 20 || s[1] > oy + this.h + 20) continue;
        c.globalAlpha = Math.min(0.7, s[4] / 4);
        c.strokeStyle = '#070816';
        c.beginPath();
        c.moveTo(s[0] - ox, s[1] - oy);
        c.lineTo(s[2] - ox, s[3] - oy);
        c.stroke();
      }
      this.skids = this.skids.filter((s) => s[4] > 0);
      c.globalAlpha = 1;
    }
    // Rings where drops land
    drizzle(dt) {
      const { c, ox, oy, w, h } = this;
      if (this.dawn < 0.7) for (let i = 0; i < 2; i++) this.rings.push([ox + Math.random() * w, oy + Math.random() * h, 0]);
      c.strokeStyle = '#8fb4ff';
      c.lineWidth = 1;
      this.rings = this.rings.filter((r) => {
        r[2] += dt * 2.6;
        c.globalAlpha = 0.34 * (1 - r[2]);
        const q = 1 + r[2] * 5;
        if (r[2] < 1) c.beginPath(), c.ellipse(Math.round(r[0] - ox), Math.round(r[1] - oy), q, q * 0.6, 0, 0, 7), c.stroke();
        return r[2] < 1;
      });
      c.globalAlpha = 1;
    }
    guide(game) {
      const { c, ox, oy, w, h, t } = this, g = game.goal;
      const tone = !g ? '' : g.gate ? '#3ae4ff' : g.van ? '#c88cff' : '#ffc65a';
      if (game.way?.length > 1) {
        // Arrows on the road, running towards the goal
        c.fillStyle = tone;
        let carry = 26 - ((t * 60) % 44);
        for (let i = 1; i < game.way.length; i++) {
          const a = game.way[i - 1], b = game.way[i], d = Math.hypot(b.x - a.x, b.y - a.y);
          const ux = (b.x - a.x) / (d || 1), uy = (b.y - a.y) / (d || 1);
          for (; carry < d; carry += 44) {
            const x = a.x + ux * carry - ox, y = a.y + uy * carry - oy;
            if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue;
            c.globalAlpha = 0.75 * clamp((Math.hypot(x + ox - game.me.x, y + oy - game.me.y) - 24) / 60, 0, 1);
            c.beginPath();
            c.moveTo(x + ux * 6, y + uy * 6);
            c.lineTo(x - ux * 4 - uy * 9, y - uy * 4 + ux * 9);
            c.lineTo(x - ux * 9 - uy * 9, y - uy * 9 + ux * 9);
            c.lineTo(x + ux * 1, y + uy * 1);
            c.lineTo(x - ux * 9 + uy * 9, y - uy * 9 - ux * 9);
            c.lineTo(x - ux * 4 + uy * 9, y - uy * 4 - ux * 9);
            c.fill();
          }
          carry -= d;
        }
        c.globalAlpha = 1;
      }
      const ring = (x, y, r, color) => {
        const beat = (t * 0.9) % 1;
        c.strokeStyle = color;
        for (const [q, a, l] of [[r, 0.95, 3], [r * (0.4 + beat * 0.6), 0.6 * (1 - beat), 2]]) {
          c.globalAlpha = a;
          c.lineWidth = l;
          c.beginPath();
          c.arc(Math.round(x - ox), Math.round(y - oy), q, 0, 7);
          c.stroke();
        }
        c.globalAlpha = 0.16;
        c.fillStyle = color;
        c.beginPath();
        c.arc(Math.round(x - ox), Math.round(y - oy), r, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      };
      if (game.mode === 'free') ring(city.places.garage.x, city.places.garage.y, 42, '#ff7063');
      if (g && !g.van) ring(g.x, g.y, g.gate ? 72 : 42, tone);
      if (g?.van) {
        // Stay between the two circles.
        for (const [r, on, color] of [[88, game.notice > 0.02, '#ff4a5e'], [430, game.lost > 0.02, '#ffc65a']]) {
          c.globalAlpha = on ? 0.9 : 0.35;
          c.setLineDash([8, 7]);
          c.lineWidth = 2;
          c.strokeStyle = color;
          c.beginPath();
          c.arc(g.x - ox, g.y - oy, r, 0, 7);
          c.stroke();
        }
        c.setLineDash([]);
        c.globalAlpha = 1;
      }
    }
    traps(game) {
      const { c, ox, oy } = this;
      for (const s of game.spikes) {
        const wide = s.w > s.h, n = Math.floor((wide ? s.w : s.h) / 6);
        box(c, '#0a0b16', s.x - s.w / 2 - ox, s.y - s.h / 2 - oy, s.w, s.h);
        for (let i = 0; i < n; i++) box(c, (i + Math.floor(this.t * 6)) % 3 ? '#c8d0ec' : '#ff3a4e', (wide ? s.x - s.w / 2 + i * 6 + 1 : s.x - 2) - ox, (wide ? s.y - 2 : s.y - s.h / 2 + i * 6 + 1) - oy, 4, 4);
      }
      // Letters lie about, each under a thread of light.
      city.letters.forEach(([x, y], i) => {
        if (game.save.letters.includes(i) || Math.abs(x - this.cam.x) > this.w || Math.abs(y - this.cam.y) > this.h) return;
        const X = Math.round(x - ox), Y = Math.round(y - oy + Math.sin(this.t * 3 + i) * 2);
        c.globalCompositeOperation = 'lighter';
        c.drawImage(glow('#ffe9b0', 30), X - 30, Y - 30);
        c.globalCompositeOperation = 'source-over';
        box(c, '#1a1430', X - 8, Y - 6, 17, 13);
        box(c, '#fff4dc', X - 7, Y - 5, 15, 11);
        box(c, '#c8a888', X - 6, Y - 4, 2, 1);
        for (let k = 0; k < 7; k++) box(c, '#c8a888', X - 7 + k, Y - 5 + k * 0.8, 1, 1), box(c, '#c8a888', X + 7 - k, Y - 5 + k * 0.8, 1, 1);
        box(c, '#ff5a6e', X - 1, Y - 1, 3, 3);
      });
    }

    // ---------- cars ----------
    lights(cars, game) {
      const { c, ox, oy } = this;
      for (const o of cars) {
        c.globalAlpha = 0.5;
        c.fillStyle = '#04040c';
        c.beginPath();
        c.ellipse(Math.round(o.x - ox), Math.round(o.y - oy + 2), o.model.l * 0.56, o.model.w * 0.62, o.a, 0, 7);
        c.fill();
      }
      c.globalCompositeOperation = 'lighter';
      for (const o of cars) {
        const cos = Math.cos(o.a), sin = Math.sin(o.a), x = o.x - ox, y = o.y - oy, l = o.model.l / 2;
        const mine = o === game.me;
        c.globalAlpha = mine ? 1 : 0.5;
        c.setTransform(cos, sin, -sin, cos, x + cos * l, y + sin * l);
        c.drawImage(art.beam, 0, -45);
        c.setTransform(1, 0, 0, 1, 0, 0);
        // Tail lights smear down the wet road.
        const stop = (o.brake || speed(o) < 12) ? 1 : 0.5;
        c.globalAlpha = 0.55 * stop + 0.12;
        const g = glow('#ff2438', 20);
        c.drawImage(g, x - cos * l - 16, y - sin * l - 9, 32, 48);
        if (mine && game.heat > 20) (c.globalAlpha = (game.heat / 100) * 0.8), c.drawImage(glow(game.heat > 70 ? '#ff3d9a' : '#ff9a4a', 44), x - 44, y - 38);
        if (o.kind === 'police' && o.role !== 'traffic' && !o.idle) {
          const red = Math.floor(this.t * 5) % 2;
          c.globalAlpha = this.calm ? 0.45 : 0.8;
          c.drawImage(glow(red ? '#ff2b46' : '#2f7bff', 70), x - 70, y - 70);
        }
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    car(o, game) {
      const { c, ox, oy } = this;
      const paint = o === game.me ? game.save.paint[o.car] : o.kind === 'sedan' ? art.street[o.paint] : o.kind === 'van' ? ['cream', 'teal', 'slate'][o.paint % 3] : o.kind === 'truck' ? ['slate', 'teal', 'wine'][o.paint % 3] : '';
      const s = art.carAt(o === game.me ? o.car : o.kind, o.model, paint, o.a);
      c.drawImage(s.c, Math.round(o.x - ox - s.x), Math.round(o.y - oy - s.y));
      if (o.flat > 0 && Math.random() < 0.4) this.bits.push({ x: o.x, y: o.y, z: 2, vx: 0, vy: 0, vz: 40, t: 0.3, color: '#ffd070', s: 1 });
    }
    // Over the road: the glass tube under the river and the covered street
    roofs(game) {
      const { c, ox, oy, w, h } = this, inside = city.covered(game.me.x, game.me.y);
      for (const t of city.tunnels) {
        if (t.x > ox + w || t.x + t.w < ox || t.y > oy + h || t.y + t.h < oy) continue;
        const x = t.x - ox, y = t.y - oy;
        t.dim = (t.dim ?? 1) + ((inside === t ? 0 : 1) - (t.dim ?? 1)) * 0.12;
        c.globalAlpha = 0.18 + t.dim * 0.5;
        box(c, t.glass ? '#0e2458' : '#1c2040', x, y, t.w, t.h);
        c.globalAlpha = 0.5 + t.dim * 0.4;
        const long = t.w > t.h;
        for (let i = 0; i <= (long ? t.w : t.h); i += 40) box(c, t.glass ? '#4a7cd0' : '#4a5088', long ? x + i : x, long ? y : y + i, long ? 3 : t.w, long ? t.h : 3);
        box(c, '#7fa8ff', x, y, long ? t.w : 3, long ? 3 : t.h);
        box(c, '#7fa8ff', long ? x : x + t.w - 3, long ? y + t.h - 3 : y, long ? t.w : 3, long ? 3 : t.h);
        c.globalAlpha = 1;
      }
    }
    dust(dt) {
      const { c, ox, oy } = this;
      this.bits = this.bits.filter((b) => {
        b.t -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z = Math.max(0, b.z + b.vz * dt);
        b.vz -= 260 * dt;
        c.globalAlpha = b.soft ? Math.min(0.55, b.t * 2.4) : Math.min(1, b.t * 5);
        box(c, b.color, b.x - ox, b.y - b.z - oy, b.s, b.s);
        return b.t > 0;
      });
      if (this.bits.length > 500) this.bits.splice(0, this.bits.length - 500);
      c.globalAlpha = 1;
    }

    // ---------- what stands up ----------
    town(game, dt) {
      const { ox, oy, w, h, vx, vy } = this, me = game.me;
      const list = [];
      for (const s of city.near(ox + w / 2, oy + h / 2, Math.max(w, h) / 2 + 110)) {
        if (s.z < 5) continue;
        const x1 = s.x - ox, y1 = s.y - oy, x2 = x1 + s.w, y2 = y1 + s.h;
        const dx = Math.max(x1 - vx, 0, vx - x2), dy = Math.max(y1 - vy, 0, vy - y2);
        const k = rise(s.z + 30);
        const X1 = vx + (x1 - vx) * k, X2 = vx + (x2 - vx) * k, Y1 = vy + (y1 - vy) * k;
        if (Math.max(x2, X2) < 0 || Math.min(x1, X1) > w || Y1 > h || y2 < 0 && vy + (y2 - vy) * k < 0) continue;
        list.push({ d: dx * dx + dy * dy, s, x1, y1, x2, y2 });
      }
      for (const [x, y, r] of city.trees) if (x > ox - 30 && x < ox + w + 30 && y > oy - 30 && y < oy + h + 40) list.push({ d: (x - ox - vx) ** 2 + (y - oy - vy) ** 2, tree: true, x, y, r });
      const add = (x, y, draw) => x > ox - 50 && x < ox + w + 50 && y > oy - 40 && y < oy + h + 60 && list.push({ d: (x - ox - vx) ** 2 + (y - oy - vy) ** 2, draw });
      for (const l of art.lamps) add(l.x, l.y, () => this.lamp(l));
      for (const n of city.nodes) {
        if (!n.light || Math.abs(n.x - ox - w / 2) > w / 2 + 90 || Math.abs(n.y - oy - h / 2) > h / 2 + 90) continue;
        for (const e of n.arms) {
          const sign = e.a === n ? 1 : -1, flat = e.dir === 'h';
          // On the right of whoever waits at the line
          add(n.x + (flat ? sign * (n.hx + 22) : -sign * (n.hx + 6)), n.y + (flat ? sign * -(n.hy + 6) : sign * (n.hy + 22)), () => this.signal(n, e, sign, flat, light(n, e.dir, game.t)));
        }
      }
      list.sort((a, b) => b.d - a.d);
      const px = me.x - ox, py = me.y - oy;
      for (const o of list) o.draw ? o.draw() : o.tree ? this.tree(o) : this.house(o, px, py, dt);
    }
    signal(n, e, sign, flat, now) {
      const { c, ox, oy } = this, color = { g: '#3dffa0', a: '#ffc93a', r: '#ff3448' }[now];
      const x = n.x + (flat ? sign * (n.hx + 22) : -sign * (n.hx + 6)), y = n.y + (flat ? sign * -(n.hy + 6) : sign * (n.hy + 22));
      const [X, Y] = this.at(x, y, 26);
      box(c, '#3a4070', x - ox - 1, Math.min(Y, y - oy), 2, Math.abs(Y - y + oy));
      box(c, '#0a0b18', X - 5, Y - 5, 10, 10);
      box(c, color, X - 3, Y - 3, 6, 6);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.7;
      c.drawImage(glow(color, 16), X - 16, Y - 16);
      c.globalAlpha = 0.5;
      c.drawImage(glow(color, 26), n.x + (flat ? sign * (n.hx + 24) : -sign * n.hx * 0.5) - ox - 26, n.y + (flat ? -sign * n.hy * 0.5 : sign * (n.hy + 24)) - oy - 26);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    lamp(l) {
      const { c, ox, oy } = this, [X, Y] = this.at(l.x, l.y, 40), [x, y] = this.at(l.x + l.dx * 13, l.y + l.dy * 13, 42);
      c.strokeStyle = '#4a5088';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(l.x - ox, l.y - oy);
      c.lineTo(X, Y);
      c.lineTo(x, y);
      c.stroke();
      box(c, '#fff4e0', x - 2, y - 1, 5, 3);
      c.globalCompositeOperation = 'lighter';
      c.drawImage(glow(l.color, 22), Math.round(x - 22), Math.round(y - 22));
      c.globalCompositeOperation = 'source-over';
    }
    tree({ x, y, r }) {
      const { c, ox, oy } = this, s = art.tree(Math.round(r), art.hash(x | 0, y | 0) < 0.3 ? 1 : 0), [X, Y, k] = this.at(x, y, 20);
      box(c, '#2a1c2c', x - ox - 1, Math.min(y - oy, Y), 3, Math.abs(y - oy - Y) + 2);
      c.drawImage(s, Math.round(X - (s.width * k) / 2), Math.round(Y - (s.height * k) / 2), s.width * k, s.height * k);
    }
    house({ s, x1, y1, x2, y2 }, px, py, dt) {
      const { c, vx, vy, w, h } = this, k = rise(s.z);
      const X1 = Math.round(vx + (x1 - vx) * k), X2 = Math.round(vx + (x2 - vx) * k), Y1 = Math.round(vy + (y1 - vy) * k), Y2 = Math.round(vy + (y2 - vy) * k);
      x1 = Math.round(x1), x2 = Math.round(x2), y1 = Math.round(y1), y2 = Math.round(y2);
      // A house that hides our car turns to glass.
      const over = px > Math.min(x1, X1) - 6 && px < Math.max(x2, X2) + 6 && py > Math.min(y1, Y1) - 8 && py < Math.max(y2, Y2) + 4 && !(px > x1 && px < x2 && py > y1 && py < y2);
      let a = this.fade.get(s.id) ?? 1;
      a += ((over ? 0.28 : 1) - a) * Math.min(1, dt * 9);
      if (a > 0.99) this.fade.delete(s.id);
      else this.fade.set(s.id, a);
      c.globalAlpha = a;
      // Sides
      if (x1 > vx || x2 < vx) {
        const near = x1 > vx ? x1 : x2, farX = x1 > vx ? X1 : X2, n = Math.abs(farX - near), tex = art.wall(s.id, 'e');
        for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n, X = x1 > vx ? near + i : near - i - 1;
          if (X < 0 || X >= w) continue;
          const a1 = y1 + (Y1 - y1) * f, a2 = y2 + (Y2 - y2) * f;
          // The texture lies on its side here: one row of the wall for each column.
          this.column(tex, Math.floor((1 - f) * (tex.height - 1)), X, a1, a2 - a1);
        }
      }
      if (y2 < vy) {
        const tex = art.wall(s.id, 's'), n = y2 - Y2;
        for (let j = 0; j < n; j++) {
          const Y = Y2 + j;
          if (Y < 0 || Y >= h) continue;
          const f = (j + 0.5) / n, a1 = X1 + (x1 - X1) * f, a2 = X2 + (x2 - X2) * f;
          c.drawImage(tex, 0, Math.floor(f * (tex.height - 1)), tex.width, 1, a1, Y, a2 - a1, 1);
        }
      } else if (y1 > vy) box(c, '#14162e', Math.min(x1, X1), y1, x2 - x1, Y1 - y1);
      c.drawImage(art.roof(s.id), X1, Y1, X2 - X1, Y2 - Y1);
      const crown = Y2 > -40 && y2 < vy && art.crown(s.id);
      if (crown) {
        const q = rise(s.z + 30), mid = (X1 + X2) / 2, high = Math.max(24, Y2 - (vy + (y2 - vy) * q)), wide = crown.width * q;
        const flick = this.calm || (this.t * 7 + s.seed) % 41 > 1.2 ? 1 : 0.45;
        c.globalAlpha = a * flick;
        c.drawImage(crown, Math.round(mid - wide / 2), Math.round(Y2 - high), Math.round(wide), Math.round(high));
      }
      c.globalAlpha = 1;
    }
    // Walls to the side are turned once and kept, so that a column is a cheap copy.
    column(tex, row, X, y, h) {
      tex.turned ||= art.sheet(tex.height, tex.width, (c) => {
        c.rotate(Math.PI / 2);
        c.drawImage(tex, 0, -tex.height);
      });
      const t = tex.turned;
      this.c.drawImage(t, tex.height - 1 - row, 0, 1, t.height, X, y, 1, h);
    }

    // ---------- light over everything ----------
    shine(cars, game) {
      const { c, ox, oy } = this;
      // Police lights show through walls, so that nobody appears from nowhere.
      c.globalCompositeOperation = 'lighter';
      for (const o of cars)
        if (o.kind === 'police') {
          const red = Math.floor(this.t * 5) % 2, on = o.role !== 'traffic' && !o.idle;
          c.globalAlpha = on ? 0.9 : 0.25;
          const cos = Math.cos(o.a), sin = Math.sin(o.a), s = red ? -4 : 4;
          c.drawImage(glow(red ? '#ff2b46' : '#2f7bff', 14), Math.round(o.x - ox - sin * s - 14), Math.round(o.y - oy + cos * s - 24));
        }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    sky(dt, game) {
      const { c, w, h, t } = this;
      const g = game.goal, me = game.me;
      if (game.job?.last && game.mode === 'job') this.dawn = Math.min(1, this.dawn + (((game.k + 0.4) / game.job.steps.length) * 0.9 - this.dawn) * dt * 0.2);
      if (this.dawn > 0.02) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = this.dawn;
        const q = c.createLinearGradient(0, 0, w, h);
        q.addColorStop(0, '#6a2c4c');
        q.addColorStop(1, '#2c2450');
        c.fillStyle = q;
        c.fillRect(0, 0, w, h);
        c.globalCompositeOperation = 'source-over';
      }
      // Rain
      c.fillStyle = '#a8c4ff';
      for (const [a, b, s] of this.rain) {
        const y = ((b + t * 1.5 * s) % 1) * (h + 40) - 20, x = ((a + t * 0.12 * s) % 1) * (w + 30) - 15;
        c.globalAlpha = 0.2 * s * (1 - this.dawn);
        c.fillRect(Math.round(x), Math.round(y), 1, 9 * s);
        c.fillRect(Math.round(x + 1), Math.round(y + 9 * s), 1, 6 * s);
      }
      c.globalAlpha = 1;
      c.drawImage(this.veil, 0, 0);
      if (game.stars && game.seen && !this.calm) {
        const red = Math.floor(t * 3) % 2;
        c.globalAlpha = 0.2;
        c.fillStyle = red ? '#ff2b46' : '#2f7bff';
        c.fillRect(red ? 0 : w - 5, 0, 5, h);
        c.globalAlpha = 0.1;
        c.fillRect(red ? 5 : w - 14, 0, 9, h);
        c.globalAlpha = 1;
      }
      // An arrow at the rim for a goal that is out of view
      if (g) {
        const x = g.x - this.ox, y = g.y - this.oy, pad = 34;
        if (x < 0 || y < 0 || x > w || y > h) {
          const mx = me.x - this.ox, my = me.y - this.oy, a = Math.atan2(y - my, x - mx);
          const X = clamp(mx + Math.cos(a) * 92, pad, w - pad), Y = clamp(my + Math.sin(a) * 92, pad, h - pad);
          c.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), X, Y);
          c.fillStyle = '#0a0b18';
          c.beginPath(), c.moveTo(13, 0), c.lineTo(-8, 10), c.lineTo(-3, 0), c.lineTo(-8, -10), c.fill();
          c.fillStyle = g.gate ? '#3ae4ff' : g.van ? '#c88cff' : '#ffc65a';
          c.beginPath(), c.moveTo(10, 0), c.lineTo(-6, 7), c.lineTo(-2, 0), c.lineTo(-6, -7), c.fill();
          c.setTransform(1, 0, 0, 1, 0, 0);
        }
      }
      const sx = Math.round(clamp(me.x - this.ox, 70, w - 70)), sy = Math.round(me.y - this.oy - 34);
      c.textAlign = 'center';
      this.texts = this.texts.filter((q) => {
        q.t -= dt;
        q.up += dt * 14;
        c.font = (q.big ? 22 : 15) + 'px ArcadePixel, monospace';
        c.globalAlpha = Math.min(1, q.t * 3);
        c.fillStyle = '#0a0b18';
        for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 2]]) c.fillText(q.text, sx + i, sy - Math.round(q.up) + j);
        c.fillStyle = q.color;
        c.fillText(q.text, sx, sy - Math.round(q.up));
        return q.t > 0;
      });
      c.globalAlpha = 1;
    }
    // The map in the corner, centred on the car
    radar(c, game, W, H, scale) {
      const { me } = game, m = art.mini(), q = scale / art.MINI;
      const X = (x) => Math.round(W / 2 + (x - me.x) * scale), Y = (y) => Math.round(H / 2 + (y - me.y) * scale);
      c.imageSmoothingEnabled = false;
      box(c, '#0b0e24', 0, 0, W, H);
      c.drawImage(m, X(0), Y(0), m.width * q, m.height * q);
      if (game.way?.length > 1) {
        c.strokeStyle = game.goal?.gate ? '#3ae4ff' : '#ffc65a';
        c.lineWidth = 2;
        c.beginPath();
        game.way.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(me.x), Y(me.y))));
        c.stroke();
      }
      const dot = (x, y, color, s = 5, keep) => {
        let px = X(x), py = Y(y);
        if (keep) (px = clamp(px, 4, W - 4)), (py = clamp(py, 4, H - 4));
        box(c, '#0b0e24', px - s / 2 - 1, py - s / 2 - 1, s + 2, s + 2);
        box(c, color, px - s / 2, py - s / 2, s, s);
      };
      if (game.mode === 'free') dot(city.places.garage.x, city.places.garage.y, '#ff7063', 6, true);
      city.letters.forEach(([x, y], i) => !game.save.letters.includes(i) && Math.hypot(x - me.x, y - me.y) < 420 && dot(x, y, '#fff4dc', 4));
      for (const s of game.spikes) dot(s.x, s.y, '#fff', 3);
      for (const o of game.cars) {
        if (o.kind === 'police' && !o.idle) dot(o.x, o.y, o.role === 'traffic' ? '#6a8ad8' : Math.floor(this.t * 5) % 2 ? '#ff2b46' : '#4f93ff', o.role === 'traffic' ? 4 : 5);
        if (o.role === 'rival') dot(o.x, o.y, { yuri: '#fff', hammer: '#ff9a2e', zero: '#ff3d9a' }[o.kind], 5, true);
        if (o.role === 'van') dot(o.x, o.y, '#c88cff', 5, true);
      }
      if (game.goal && !game.goal.van) dot(game.goal.x, game.goal.y, game.goal.gate ? '#3ae4ff' : '#ffc65a', 7, true);
      c.setTransform(Math.cos(me.a), Math.sin(me.a), -Math.sin(me.a), Math.cos(me.a), W / 2, H / 2);
      for (const [color, k] of [['#0b0e24', 1.5], ['#fff', 1]]) {
        c.fillStyle = color;
        c.beginPath(), c.moveTo(6 * k, 0), c.lineTo(-4 * k, 4 * k), c.lineTo(-4 * k, -4 * k), c.fill();
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
  }
  window.CityView = View;
})();
