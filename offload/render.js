'use strict';
// The road from behind the wheel: every piece is projected, then filled row by row on a small canvas.
(() => {
  const art = window.OffroadArt;
  const { SEG, tracks, clamp, mod } = window.Offroad;
  const FAR = 110, // pieces of road in sight
    BACK = 8, // camera behind the car
    UP = 3;
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const flames = ['#ffffff', '#9ff4ff', '#4ac8ff', '#4a7cff'];

  class View {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.calm = calm; // reduced motion
      this.time = 0;
    }
    fit() {
      const dpr = devicePixelRatio || 1,
        w = innerWidth,
        h = innerHeight;
      // Whole device pixels to one drawn pixel, so nothing shimmers.
      const k = Math.max(1, Math.round(Math.min(h / 300, w / 210) * dpr));
      const W = Math.ceil((w * dpr) / k),
        H = Math.ceil((h * dpr) / k);
      if (this.W !== W || this.H !== H) {
        this.canvas.width = this.W = W;
        this.canvas.height = this.H = H;
      }
      this.canvas.style.width = (W * k) / dpr + 'px';
      this.canvas.style.height = (H * k) / dpr + 'px';
    }
    load(race, ghost) {
      this.race = race;
      this.ghost = ghost;
      this.land = art.lands[tracks[race.track].id];
      this.bits = [];
      this.eyes = race.players.map((car) => ({ car, y: race.road.at(car.s).y, slope: 0, x: car.x, turn: 0, shake: 0, flash: 0, dirt: [] }));
      this.dress(race);
      this.fit();
    }
    // What stands beside each piece of road. The same every time.
    dress(race) {
      const R = race.road,
        N = R.segs.length;
      const id = race.track;
      this.props = Array.from({ length: N }, () => []);
      const put = (i, name, x, k = 1) => this.props[mod(i, N)].push({ s: art.things[name], x, k, name });
      const { props, wall } = this.land;
      for (let i = 0; i < N; i++) {
        const g = R.segs[i];
        if (g.gap) continue;
        for (const side of [-1, 1]) {
          const a = hash(i * 2 + side + id * 999);
          if (a < 0.34) {
            const name = props[Math.floor(hash(i * 3 + side * 7 + id) * props.length)];
            put(i, name, side * (g.w + 4 + hash(i * 5 + side) ** 1.5 * 32), 0.8 + hash(i + side * 9) * 0.7);
          }
          // boards on the outside of a hard bend
          if (Math.abs(g.curve) > 1 / 155 && i % 5 === 0 && g.curve * side < 0) put(i, g.curve > 0 ? 'right' : 'left', side * (g.w + 2), 1.15);
        }
        if (g.fork && i % 2 === 0) put(i, wall, 0, 0.75 + hash(i) * 0.35);
        const later = R.segs[(i + 12) % N];
        if (later.fork && !R.segs[(i + 11) % N].fork) for (const side of [-1, 1]) put(i, later.fork > 0 ? 'cutright' : 'cutleft', side * (g.w + 1.8), 1.2);
        if (R.segs[(i + 13) % N].ramp && !R.segs[(i + 12) % N].ramp) for (const side of [-1, 1]) put(i, 'jump', side * (g.w + 1.8), 1.2);
      }
      put(1, 'gate', 0, (2 * (R.segs[1].w + 1.5)) / 17.5);
      for (let i = -5; i < 12; i += 4) for (const side of [-1, 1]) put(i, 'crowd', side * (R.segs[0].w + 6), 1.1);
    }

    // ---------- effects ----------
    puff(car, n, { size = 0.5, color = this.land.dust, up = 1.4, spread = 1.6, life = 0.8, back = 0.35, high = 0.2 } = {}) {
      for (let i = 0; i < n; i++)
        this.bits.push({
          s: car.s - 1.6 + Math.random(), x: car.x + (Math.random() - 0.5) * 2.4, y: car.y + high, vs: car.v * back, vx: (Math.random() - 0.5) * spread, vy: Math.random() * up,
          t: 0, life: life * (0.6 + Math.random() * 0.8), size: size * (0.6 + Math.random() * 0.8), color,
        });
    }
    hear(name, car) {
      if (!this.race) return;
      const eye = this.eyes.find((e) => e.car === car);
      if (name === 'perfect') this.puff(car, 14, { color: '#8dffb8', up: 5, spread: 7, size: 0.22, life: 0.5, back: 0.9 }), this.puff(car, 10, { spread: 6 });
      else if (name === 'land') this.puff(car, 10, { spread: 5 });
      else if (name === 'rough') this.puff(car, 18, { spread: 8, size: 0.8, up: 3 });
      else if (name === 'crash' || name === 'fall') this.puff(car, 26, { spread: 9, size: 1, up: 5 }), this.puff(car, 10, { color: '#5a5462', size: 0.25, up: 8, spread: 9 });
      else if (name === 'burn') this.puff(car, 22, { color: '#ffb03c', size: 0.35, up: 8, spread: 7 });
      else if (name === 'bump') this.puff(car, 5, { color: '#fff3b0', size: 0.14, up: 4, spread: 7, high: 0.8, back: 0.9, life: 0.35 });
      if (eye) {
        eye.shake = Math.max(eye.shake, { land: 2, rough: 6, crash: 9, fall: 9, burn: 7, bump: 3 }[name] || 0);
        if (name === 'perfect') eye.flash = 0.35;
      }
    }
    trails(dt) {
      const R = this.race.road;
      for (const c of this.race.cars) {
        if (c.air || c.v < 9) continue;
        const wet = c.on === 'water',
          loose = c.drift || c.on === 'off' || c.on === 'sand' || c.on === 'mud';
        c.smoke = (c.smoke || 0) + dt * (loose || wet ? 34 : 13) * Math.min(1, c.v / 40);
        while (c.smoke > 1) {
          c.smoke--;
          if (wet) this.puff(c, 1, { color: '#d8f4ff', up: 6, spread: 6, size: 0.3, life: 0.5 });
          else if (c.on === 'mud') this.puff(c, 1, { color: '#5c3a2c', up: 5, spread: 4, size: 0.24, life: 0.5 });
          else this.puff(c, 1, { size: loose ? 0.75 : 0.5, life: loose ? 1 : 0.75 });
        }
        if (c.burn) this.puff(c, 2, { color: flames[Math.floor(Math.random() * 4)], size: 0.2, up: 0.6, spread: 0.8, life: 0.18, back: 0.86, high: 0.6 });
        else if (c.boost) this.puff(c, 1, { color: '#ffd86a', size: 0.18, up: 0.6, life: 0.16, back: 0.9, high: 0.6 });
      }
      for (const b of this.bits) {
        b.t += dt;
        b.s += b.vs * dt;
        b.x += b.vx * dt;
        b.y = Math.max(R.at(b.s).y, b.y + b.vy * dt);
        b.vy -= (b.color === this.land.dust ? -0.4 : 14) * dt;
      }
      this.bits = this.bits.filter((b) => b.t < b.life).slice(-420);
    }

    // ---------- the picture ----------
    draw(dt) {
      this.fit();
      this.time += dt;
      const { c, W, H, eyes } = this;
      this.trails(dt);
      c.imageSmoothingEnabled = false;
      const n = eyes.length,
        tall = Math.floor(H / n);
      eyes.forEach((eye, i) => {
        c.save();
        c.beginPath();
        c.rect(0, i * tall, W, tall);
        c.clip();
        c.translate(0, i * tall);
        this.port(eye, W, tall, dt);
        c.restore();
      });
      if (n > 1) (c.fillStyle = '#0c0818'), c.fillRect(0, tall - 1, W, 3);
    }
    port(eye, W, H, dt) {
      const { c, race, land } = this,
        R = race.road,
        N = R.segs.length,
        me = eye.car;
      const t = this.time;
      // the camera
      const here = R.at(me.s),
        smooth = 1 - Math.exp(-dt * 7);
      eye.slope += (clamp(here.slope, -0.4, 0.4) - eye.slope) * (1 - Math.exp(-dt * 4));
      eye.y += (here.y * 0.45 + me.y * 0.55 - eye.y) * (1 - Math.exp(-dt * 11));
      eye.x += (me.x * 0.86 - eye.x) * smooth;
      eye.turn += R.seg(me.s).curve * me.v * dt;
      eye.shake *= Math.exp(-dt * 6);
      eye.flash *= Math.exp(-dt * 5);
      const wide = Math.min(H * 0.92, W * 0.86);
      eye.zoom = (eye.zoom || 1) + ((me.burn || me.boost ? 0.86 : 1) - (eye.zoom || 1)) * smooth;
      const f = wide * eye.zoom,
        camS = me.s - BACK,
        camY = eye.y + UP,
        camX = eye.x;
      const horizon = Math.round(H * 0.42 + eye.slope * f * 0.72);
      if (eye.shake > 0.4 && !this.calm) c.translate(Math.round((Math.random() - 0.5) * eye.shake), Math.round((Math.random() - 0.5) * eye.shake));
      this.sky(eye, W, H, horizon);

      // Project the edges of every piece.
      const first = Math.floor(camS / SEG);
      const pts = [];
      let x = 0,
        dx = 0;
      const part = camS / SEG - first;
      for (let n = 0; n <= FAR; n++) {
        const i = mod(first + n, N),
          z = Math.max(0.6, (n - part) * SEG);
        const k = f / z;
        pts.push({ i, z, k, x: W / 2 + (x - camX) * k, y: horizon - (R.h[i] - camY) * k, w: R.segs[i].w * k, bend: x });
        dx += R.segs[i].curve * SEG;
        x += dx * SEG - (n ? 0 : dx * SEG * part);
      }
      // Near to far, only what shows above the pieces already drawn.
      let clip = H;
      c.fillStyle = land.verge[0];
      for (let n = 0; n < FAR; n++) {
        const a = pts[n],
          b = pts[n + 1];
        a.clip = clip;
        if (b.y >= clip) continue;
        this.piece(a, b, clip, W, t);
        clip = Math.max(0, Math.min(clip, Math.ceil(b.y)));
      }
      pts[FAR].clip = clip;

      // Everything that stands, from far to near
      const spot = (s, sx, sy) => {
        const z = s - camS,
          u = z / SEG + part,
          n = Math.floor(u);
        if (n < 0 || n >= FAR || z < 1.2) return null;
        const a = pts[n],
          b = pts[n + 1],
          k = f / z;
        const bend = a.bend + (b.bend - a.bend) * (u - n);
        return { x: W / 2 + (bend + sx - camX) * k, y: horizon - (sy - camY) * k, k, z, clip: a.clip, n };
      };
      const list = [];
      for (let n = FAR - 1; n > 0; n--)
        for (const p of this.props[pts[n].i]) {
          const a = pts[n];
          list.push({ z: a.z, prop: p, x: a.x + p.x * a.k, y: a.y, k: a.k, clip: a.clip, n });
        }
      const lap = R.length;
      const near = (s) => me.s + mod(s - me.s + BACK + 4, lap) - BACK - 4; // same place on the lap, closest ahead
      for (const car of race.cars) {
        const s = car === me ? me.s : near(car.s),
          p = spot(s, car.x, car.y);
        if (p) list.push({ ...p, car, floor: spot(s, car.x, R.at(car.s).y) });
      }
      if (this.ghost?.now) {
        const g = this.ghost.now,
          p = spot(near(g.s), g.x, g.y);
        if (p && p.z > 5) list.push({ ...p, car: { ...g, color: 'blue', v: 40, vx: 0, steer: 0, drift: 0 }, ghost: true, floor: p });
      }
      for (const b of this.bits) {
        const p = spot(near(b.s), b.x, b.y);
        if (p) list.push({ ...p, bit: b });
      }
      list.sort((a, b) => b.z - a.z);
      for (const o of list) o.prop ? this.prop(o, W) : o.car ? this.car(o, me, eye, W) : this.speck(o);
      c.globalAlpha = 1;
      this.weather(eye, W, H, t, me);
      if (land.dark) this.lights(eye, W, H, horizon);
      if (me.air && me.flown > 0.08 && !me.done) this.level(me, W, H, spot(me.s, me.x, me.y));
      if ((me.burn || me.boost) && !this.calm) this.rush(W, H, horizon, t);
      if (eye.flash > 0.02) {
        c.fillStyle = `rgba(141,255,184,${eye.flash * 0.6})`;
        c.fillRect(-9, -9, W + 18, H + 18);
      }
    }
    sky(eye, W, H, horizon) {
      const { c, land } = this,
        tones = land.sky;
      const tall = Math.max(40, H * 0.5),
        top = horizon - tall;
      c.fillStyle = tones[0];
      c.fillRect(-9, -9, W + 18, H + 18);
      for (let y = Math.max(-9, Math.floor(top)); y < horizon + 2; y++) {
        const u = clamp((y - top) / tall, 0, 0.999) * 3,
          i = Math.floor(u),
          part = u - i;
        c.fillStyle = art.mix(tones[i], tones[Math.min(3, i + 1)], Math.floor(part * 6) / 6);
        c.fillRect(-9, y, W + 18, 1);
      }
      const drift = eye.turn * 190;
      if (land.stars)
        for (let i = 0; i < 90; i++) {
          c.fillStyle = i % 4 ? '#ffffff' : '#a8b8ff';
          c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(this.time * (0.5 + hash(i)) + i));
          c.fillRect(Math.round(mod(hash(i) * 700 - drift * 0.4, 700)), Math.round(horizon - 20 - hash(i + 300) * H * 0.6), i % 7 ? 1 : 2, i % 7 ? 1 : 2);
        }
      c.globalAlpha = 1;
      if (land.sun) {
        const [color, at, low] = land.sun,
          x = mod(at - drift * 0.5 + 100, 900) - 100,
          y = horizon - tall * (1 - low),
          r = Math.round(H * (land.dark ? 0.06 : 0.075));
        for (const [grow, a] of [[1.7, 0.16], [1.3, 0.25], [1, 1]]) {
          c.globalAlpha = a;
          c.fillStyle = color;
          for (let k = -r * grow; k < r * grow; k++) {
            const w = Math.sqrt((r * grow) ** 2 - k * k);
            c.fillRect(Math.round(x - w), Math.round(y + k), Math.round(w * 2), 1);
          }
        }
        c.globalAlpha = 1;
      }
      // Clouds, in rows of soft blocks
      if (!land.stars && !land.embers)
        for (let i = 0; i < 7; i++) {
          const x = mod(hash(i + 60) * 900 - drift * 0.6 + this.time * 1.5, 900) - 120,
            y = Math.round(horizon - tall * (0.5 + hash(i + 70) * 0.7));
          c.fillStyle = art.mix(tones[3], '#ffffff', 0.5);
          c.globalAlpha = 0.75;
          for (let k = 0; k < 6; k++) c.fillRect(Math.round(x + k * 11 + hash(i * 9 + k) * 4), Math.round(y - 3 - hash(i * 5 + k) * 8 * Math.sin(((k + 0.6) / 6) * Math.PI)), 20, 9);
          c.globalAlpha = 1;
        }
      const big = Math.max(1, Math.round(H / 210));
      land.layers.forEach((s, i) => {
        const w = s.w * big;
        for (let x = -mod(Math.round(drift * (i ? 1.5 : 0.9)), w); x < W + 9; x += w) c.drawImage(s.canvas, x, horizon + 3 + (i ? 3 : 0) - s.h * big, w, s.h * big);
      });
      c.fillStyle = land.fog;
      c.fillRect(-9, horizon + 1, W + 18, H);
    }
    piece(a, b, clip, W, t) {
      const { c, land, race } = this,
        g = race.road.segs[a.i];
      const fog = Math.floor(Math.min(16, land.dark ? Math.max(0, (a.z - 28) / 4.4) : (a.z / (FAR * SEG)) ** 1.4 * 17));
      const band = Math.floor(a.i / 3) % 2;
      const tone = (color) => land.through(color, fog);
      const from = Math.max(-9, Math.floor(b.y)),
        to = Math.min(clip, Math.ceil(a.y) + (a.z < 1 ? 999 : 0));
      if (to <= from) return;
      if (g.gap) {
        c.fillStyle = land.embers && !band ? '#ffb03c' : tone(land.hole);
        return c.fillRect(-9, from, W + 18, to - from);
      }
      c.fillStyle = tone(land.verge[band]);
      c.fillRect(-9, from, W + 18, to - from);
      const road = g.ramp ? (a.i % 2 ? '#ffc21a' : '#2c2430') : a.i % race.road.segs.length < 1 ? '#f4f1f8' : land.road[band];
      const high = a.y - b.y || 1;
      const cols = [tone(land.edge[band]), tone(road), tone(land.rut), tone(land.verge[1 - band])];
      const zones = g.zones.map(([kind, l, r]) => [tone(kind === 'lava' || kind === 'water' ? art.zones[kind][Math.floor(a.i + t * 3) % 2] : art.zones[kind][band]), l, r]);
      for (let y = from; y < to; y++) {
        const u = clamp((a.y - y) / high, 0, 1);
        // Straight lines on screen: both x and width run evenly with the rows.
        const x = a.x + (b.x - a.x) * u,
          w = a.w + (b.w - a.w) * u;
        const m = w / g.w; // pixels to a metre here
        const bar = (l, r, color) => {
          const x0 = Math.round(x + l * w);
          c.fillStyle = color;
          c.fillRect(x0, y, Math.max(1, Math.round(x + r * w) - x0), 1);
        };
        if (!g.ramp) bar(-1 - 0.75 / g.w, 1 + 0.75 / g.w, cols[0]);
        bar(-1, 1, cols[1]);
        if (!g.ramp && m > 1.6) {
          const base = g.fork ? 0.56 : 0;
          for (const mid of g.fork ? [-base, base] : [0]) for (const s of [-1, 1]) bar(mid + (s * 1.25 - 0.32) / g.w, mid + (s * 1.25 + 0.32) / g.w, cols[2]);
        }
        for (const [color, l, r] of zones) {
          const n = Math.sin(a.i * 1.7 + u) * 0.03;
          bar(l + (l > -1 ? n : 0), r + (r < 1 ? n : 0), color);
        }
        if (g.fork) bar(-1.3 / g.w, 1.3 / g.w, cols[3]);
      }
    }
    prop(o, W) {
      const { s, k } = o.prop,
        scale = (o.k / s.unit) * k,
        w = s.w * scale,
        h = s.h * scale;
      const x = o.x - w / 2,
        y = o.y - h;
      if (x > W || x + w < 0 || y > o.clip || h < 1.5) return;
      const cut = Math.max(0, o.y - o.clip) / scale; // hidden behind a hill
      if (cut >= s.h) return;
      const c = this.c;
      const night = this.land.dark && !['lamp', 'gate'].includes(o.prop.name) ? clamp((o.z - 34) / 60, 0, 1) : 0;
      const shiny = night && s.w < 36 && ['left', 'right', 'jump', 'cutleft', 'cutright'].includes(o.prop.name);
      c.globalAlpha = o.n > FAR - 12 ? (FAR - o.n) / 12 : night && !shiny ? 1 - night * 0.86 : 1;
      if (o.z < 9) c.globalAlpha *= clamp((o.z - 3) / 6, 0, 1);
      c.drawImage(s.canvas, 0, 0, s.w, s.h - cut, Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h - cut * scale));
      if (o.prop.name === 'lamp') {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = '#ffd86a';
        c.globalAlpha = 0.16;
        for (const r of [7, 4]) c.fillRect(Math.round(x + w * 0.8 - r * scale), Math.round(y + 11 * scale - r * scale), Math.ceil(r * 2 * scale), Math.ceil(r * 2 * scale));
        c.globalCompositeOperation = 'source-over';
      }
      c.globalAlpha = 1;
    }
    car(o, me, eye, W) {
      const c = this.c,
        car = o.car,
        mine = car === me;
      const view = mine ? 0 : clamp((car.x - eye.x) / o.z, -0.5, 0.5);
      let yaw = clamp((car.vx || 0) * 0.014, -0.3, 0.3) + (car.drift || 0) * 0.34 + (car.steer || 0) * 0.1 - view;
      if (car.stun > 0.4) yaw += Math.sin(this.time * 22) * 0.4;
      const pitch = (car.pitch - eye.slope * 0.75) * 1.25;
      const s = art.buggy(car.color, yaw, pitch, car.v > 2 ? Math.floor(this.time * 16) % 2 : 0);
      const scale = o.k / s.unit,
        w = s.w * scale;
      if (o.x + w < 0 || o.x - w > W) return;
      if (o.floor && !o.ghost) {
        const q = o.floor,
          high = Math.max(0, q.y - o.y),
          r = o.k * (1.35 - Math.min(0.6, high * 0.006));
        if (q.y < q.clip + 2) {
          c.globalAlpha = 0.38;
          c.fillStyle = '#12081c';
          for (let k = -2; k <= 2; k++) c.fillRect(Math.round(q.x - r * (1 - Math.abs(k) * 0.16)), Math.round(q.y + k * r * 0.09), Math.round(r * 2 * (1 - Math.abs(k) * 0.16)), Math.ceil(r * 0.09));
        }
      }
      const jolt = !car.air && car.v > 8 && !this.calm ? Math.round((Math.random() - 0.5) * (car.on === 'dirt' ? 1 : 3) * scale) : 0;
      const top = o.y - s.foot * scale + jolt,
        cut = clamp((top + s.h * scale - o.clip) / scale, 0, s.h);
      if (cut >= s.h - 4 || (!mine && o.z < 4)) return;
      c.globalAlpha = o.ghost ? 0.45 : this.land.dark && !mine ? 1 - clamp((o.z - 40) / 70, 0, 0.75) : 1;
      if (!mine && o.z < BACK - 1) c.globalAlpha *= clamp((o.z - 4) / 3, 0, 1); // out of the way when behind
      c.drawImage(s.canvas, 0, 0, s.w, s.h - cut, Math.round(o.x - w / 2), Math.round(top), Math.ceil(w), Math.ceil((s.h - cut) * scale));
      // tail lamps show through the night
      if (this.land.dark && !mine && !o.ghost && o.z > 25 && cut < 40) {
        c.globalAlpha = 1;
        c.fillStyle = '#ff4a3a';
        for (const d of [-0.5, 0.42]) c.fillRect(Math.round(o.x + d * o.k), Math.round(o.y - 0.95 * o.k), Math.max(1, Math.round(o.k * 0.16)), Math.max(1, Math.round(o.k * 0.14)));
      }
      c.globalAlpha = 1;
    }
    speck(o) {
      const { c } = this,
        b = o.bit,
        u = b.t / b.life,
        dusty = b.color === this.land.dust;
      if (o.y > o.clip + 4) return;
      const r = Math.min(70, o.k * b.size * (dusty ? 0.6 + u * 1.7 : 1 - u * 0.5));
      if (r < 0.7) return;
      c.globalAlpha = (dusty ? 0.42 : 0.95) * (1 - u) * (o.z < 6 ? clamp((o.z - 1.5) / 4.5, 0, 1) : 1) * (this.land.dark ? clamp(1.5 - o.z / 60, 0.1, 1) : 1);
      c.fillStyle = b.color;
      const x = Math.round(o.x),
        y = Math.round(o.y - r * 0.6),
        q = Math.max(1, Math.round(r));
      if (q < 3) return c.fillRect(x, y, q, q);
      const step = Math.max(1, Math.round(q / 7));
      for (let k = -q; k < q; k += step) {
        const w = Math.round(Math.sqrt(q * q - k * k) / step) * step;
        c.fillRect(x - w, y + k, w * 2, step);
      }
    }
    weather(eye, W, H, t, me) {
      const { c, land } = this,
        id = tracks[this.race.track].id;
      if (id === 'snow' || land.embers) {
        const n = 70;
        for (let i = 0; i < n; i++) {
          const deep = 0.4 + hash(i + 40),
            out = (t * (0.3 + me.v * 0.022) * deep + hash(i)) % 1; // flies outward from the middle
          const a = hash(i + 80) * 7,
            r = out ** 1.7 * Math.max(W, H) * 0.75;
          const x = W / 2 + Math.cos(a) * r + Math.sin(t + i) * 4,
            y = H * 0.4 + Math.sin(a) * r;
          c.globalAlpha = Math.min(1, out * 2.4) * 0.85;
          c.fillStyle = land.embers ? ['#ffb03c', '#ff6a24', '#ffe08a'][i % 3] : '#ffffff';
          const s = 1 + Math.floor(out * 2.6 * deep);
          c.fillRect(Math.round(x), Math.round(y), s, s);
        }
        c.globalAlpha = 1;
      }
      // Splashes stick to the lens for a while.
      if ((me.on === 'mud' || me.on === 'water') && !me.air && me.v > 14 && Math.random() < 0.3) eye.dirt.push({ x: Math.random() * W, y: Math.random() * H * 0.8, r: 2 + Math.random() * 6, t: 0, color: me.on === 'mud' ? '#4c3024' : '#c8ecff' });
      for (const d of eye.dirt) {
        d.t += 0.016;
        c.globalAlpha = 0.7 * (1 - d.t / 1.3);
        c.fillStyle = d.color;
        c.fillRect(Math.round(d.x - d.r), Math.round(d.y - d.r / 2 + d.t * 12), Math.round(d.r * 2), Math.round(d.r));
        c.fillRect(Math.round(d.x - d.r / 2), Math.round(d.y - d.r + d.t * 12), Math.round(d.r), Math.round(d.r * 2 + d.t * 9));
      }
      eye.dirt = eye.dirt.filter((d) => d.t < 1.25).slice(-14);
      c.globalAlpha = 1;
    }
    // Beams of the headlamps on the road, and dark corners
    lights(eye, W, H, horizon) {
      const c = this.c;
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = '#ffe9a0';
      const y0 = H * 0.8;
      for (let y = Math.max(horizon + 6, 0); y < y0; y += 2) {
        const u = (y0 - y) / (y0 - horizon);
        c.globalAlpha = 0.13 * (1 - Math.abs(u - 0.5) * 1.6);
        if (c.globalAlpha <= 0) continue;
        const w = W * (0.17 + 0.05 * u);
        c.fillRect(Math.round(W / 2 - w), Math.round(y), Math.round(w * 2), 2);
      }
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    // How the nose stands against the ground it will meet
    level(me, W, H, p) {
      const { c, race } = this;
      if (!p) return;
      const ground = Math.atan(race.touchdown(me).slope),
        off = me.pitch - ground,
        soft = 1 + me.up.springs * 0.14;
      const good = Math.abs(off) < 0.11 * soft,
        fair = Math.abs(off) < 0.2 * soft;
      const color = good ? '#8dffb8' : fair ? '#ffe08a' : '#ff6a5a';
      const x = Math.round(Math.min(W - 40, p.x + p.k * 1.5 + 38)),
        y = Math.round(clamp(p.y - 34, 50, H - 40));
      c.fillStyle = '#0c0818d0';
      c.fillRect(x - 34, y - 30, 68, 54);
      c.fillStyle = color;
      for (const [a, b, w, h] of [[-34, -30, 68, 2], [-34, 22, 68, 2], [-34, -30, 2, 54], [32, -30, 2, 54]]) c.fillRect(x + a, y + b, w, h);
      const K = 1.5; // tilt is drawn larger than life
      for (let k = -29; k <= 29; k++) c.fillRect(x + k, Math.round(y + 13 - Math.tan(ground * K) * k), 1, 3);
      const s = art.side(me.color);
      c.save();
      c.translate(x, y + 3);
      c.rotate(-me.pitch * K);
      c.drawImage(s.canvas, -s.w / 2, -s.foot + 8);
      c.restore();
      if (!good) {
        // which way to turn it
        c.fillStyle = color;
        const d = off > 0 ? 1 : -1;
        for (let k = 0; k < 5; k++) c.fillRect(x + 25 - k, y - 14 * d - d * k * 1 + (d > 0 ? -4 : 4), k * 2 + 1, 1);
      }
    }
    rush(W, H, horizon, t) {
      const c = this.c;
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 26; i++) {
        const u = (t * (1.6 + hash(i)) + hash(i + 5)) % 1,
          a = hash(i + 20 + Math.floor(t * (1.6 + hash(i)) + hash(i + 5))) * 7;
        const r0 = (0.42 + u * 0.5) * W * 0.6;
        c.globalAlpha = u * 0.5;
        for (let k = 0; k < 9; k++) c.fillRect(Math.round(W / 2 + Math.cos(a) * (r0 + k * 3)), Math.round(horizon + Math.sin(a) * (r0 + k * 3) * 0.8), 2, 1);
      }
      c.globalAlpha = 1;
    }
  }
  window.OffroadView = View;
})();
