'use strict';
// A small software raycaster: solid walls, see-through bars, crates you can look
// over, an open sky, and a light map in which every guard's torch is a real cone.
(() => {
  const { walls, bars, low, wrap, away, toward } = window.Prison;
  const art = window.PrisonArt;
  const HIGH = 1.2, // ceiling height in cells
    LOW = 0.48, // crates, tables and bunks
    FINE = 8; // light map samples per cell
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 3;
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  class View {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.resize(16 / 9);
    }
    resize(aspect) {
      const h = 216,
        w = Math.round(Math.min(480, Math.max(170, h * aspect)) / 2) * 2;
      if (this.w === w) return;
      this.w = this.canvas.width = w;
      this.h = this.canvas.height = h;
      this.image = this.ctx.createImageData(w, h);
      this.out = new Uint32Array(this.image.data.buffer);
      this.deep = new Float32Array(w * h);
      this.top = new Int16Array(w);
      this.bottom = new Int16Array(w);
      this.focal = Math.min(h * 1.15, w * 0.72);
      this.ctx.imageSmoothingEnabled = false;
    }

    // Decorate and light a block once, when it is entered.
    load(game) {
      this.game = game;
      const { w, h } = game;
      this.lw = w * FINE;
      const size = this.lw * h * FINE * 3;
      this.base = new Float32Array(size);
      this.light = new Float32Array(size);
      this.exit = new Float32Array(size);
      this.lampAt = new Map(game.lamps.map((l) => [Math.floor(l.y) * w + Math.floor(l.x), l]));
      const out = game.beside(game.exit);
      this.bake(this.exit, (out.x + game.exit.x) / 2, (out.y + game.exit.y) / 2, 5, [1, 1, 1]);
      this.faces = new Map();
      this.planes = new Map();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const c = game.cells[y][x];
          if (bars.includes(c)) this.planes.set(y * w + x, this.join(x, y, c));
          if (c !== '#') continue;
          near.forEach(([a, b], side) => {
            const next = game.cells[y + b]?.[x + a];
            if (next && !walls.includes(next)) this.faces.set((y * w + x) * 4 + side, this.decorate(x, y, next));
          });
        }
      this.wire();
    }
    // Which way bars run through their cell, and how far.
    join(x, y, c) {
      const cells = this.game.cells,
        on = (a, b) => (walls + c).includes(cells[y + b]?.[x + a] ?? '#');
      const span = (from, to) => (!from && !to ? null : [from ? 0 : 0.5, to ? 1 : 0.5]);
      let flat = span(on(-1, 0), on(1, 0)),
        tall = span(on(0, -1), on(0, 1));
      // The end of a run fills its whole cell, as it does for whoever walks into it.
      if (flat && !tall) flat = [0, 1];
      if (tall && !flat) tall = [0, 1];
      return { flat, tall, tex: c === '=' ? art.bars : art.mesh };
    }
    decorate(x, y, next) {
      const { w, h, block } = this.game,
        edge = !x || !y || x === w - 1 || y === h - 1,
        n = hash(x, y);
      if (block.outdoor && next !== ',') return n % 5 ? 'outer' : 'outerPipes';
      if (edge && n % 3 === 0 && !block.outdoor) return 'window';
      return ['plain', 'pipes', 'plain', 'poster', 'crack', 'plain', 'tally', 'plain'][n % 8];
    }
    bake(map, x, y, radius, color) {
      const game = this.game;
      for (let j = Math.max(0, Math.floor((y - radius) * FINE)); j < Math.min(game.h * FINE, (y + radius) * FINE); j++)
        for (let i = Math.max(0, Math.floor((x - radius) * FINE)); i < Math.min(this.lw, (x + radius) * FINE); i++) {
          const p = { x: (i + 0.5) / FINE, y: (j + 0.5) / FINE },
            d = away(p, { x, y }) / radius;
          if (d >= 1 || !game.clear({ x, y }, p)) continue;
          const v = (1 - d) * (1 - d) * 1.4,
            k = (j * this.lw + i) * 3;
          for (let c = 0; c < 3; c++) map[k + c] += color[c] * v;
        }
    }
    // Rebuilt when a circuit goes down.
    wire() {
      const { game, base } = this;
      const sky = game.block.outdoor;
      for (let j = 0, k = 0; j < game.h * FINE; j++)
        for (let i = 0; i < this.lw; i++, k += 3) {
          const open = sky && game.cells[(j / FINE) | 0][(i / FINE) | 0] !== ',';
          base[k] = open ? 0.13 : 0.075;
          base[k + 1] = open ? 0.19 : 0.095;
          base[k + 2] = open ? 0.36 : 0.17;
        }
      this.live = game.lamps.filter((l) => l.on).length;
      for (const l of game.lamps) if (l.on) this.bake(base, l.x, l.y, 4.6, [1.05, 0.68, 0.3]);
    }
    // Moving lights: a pool around a point, or a cone when it has an angle.
    glow(at, radius, color, power, half = 0) {
      const { game, light, lw } = this;
      const x0 = Math.max(0, Math.floor((at.x - radius) * FINE)),
        x1 = Math.min(lw, (at.x + radius) * FINE),
        y1 = Math.min(game.h * FINE, (at.y + radius) * FINE);
      const rays = [],
        N = 40;
      if (half) for (let i = 0; i <= N; i++) rays.push(game.reach(at, at.a - half + (i / N) * half * 2, radius));
      for (let j = Math.max(0, Math.floor((at.y - radius) * FINE)); j < y1; j++)
        for (let i = x0; i < x1; i++) {
          const x = (i + 0.5) / FINE - at.x,
            y = (j + 0.5) / FINE - at.y,
            far = Math.hypot(x, y),
            d = far / radius;
          if (d >= 1) continue;
          let v = power;
          if (half) {
            const off = wrap(Math.atan2(y, x) - at.a) / half;
            if (Math.abs(off) >= 1 || far > rays[Math.round(((off + 1) / 2) * N)]) continue;
            v *= Math.min(1, (1 - Math.abs(off)) * 4) * (1 - d * 0.75) * Math.min(1, far * 1.6);
          } else v *= (1 - d) * (1 - d);
          const k = (j * lw + i) * 3;
          light[k] += color[0] * v;
          light[k + 1] += color[1] * v;
          light[k + 2] += color[2] * v;
        }
    }
    relight(t) {
      const { base, exit, light, game } = this;
      if (this.live !== game.lamps.filter((l) => l.on).length) this.wire();
      const beat = 0.75 + 0.25 * Math.sin(t * 3);
      const e = game.open ? [0.15 * beat, 0.8 * beat, 0.45 * beat] : [0.7 * beat, 0.05, 0.08];
      // During a chase the whole block pulses red.
      const red = game.chased ? 0.16 + 0.14 * Math.sin(t * 7) : 0;
      for (let i = 0; i < light.length; i += 3) {
        light[i] = base[i] + exit[i] * e[0] + red;
        light[i + 1] = base[i + 1] + exit[i + 1] * e[1];
        light[i + 2] = base[i + 2] + exit[i + 2] * e[2];
      }
      for (const g of game.guards) {
        const hot = g.mode === 'chase';
        if (g.kind === 'guard') {
          this.glow(g, 5.4, hot ? [1.2, 0.5, 0.35] : [1.15, 1.02, 0.66], 1.05, 0.58);
          this.glow(g, 1.3, [0.5, 0.45, 0.35], 0.7);
        } else this.glow(g, 1.8, [0.7, 0.4, 0.12], hot ? 1 : 0.5);
      }
      for (const c of game.cameras) if (c.on) this.glow(c, 5.5, [1, 0.1, 0.12], 0.8 + c.alert * 0.5, 0.36);
      for (const l of game.lights) this.glow(l, 2, l.alert > 0.05 ? [2.2, 1.2, 0.8] : [2, 1.9, 1.5], 1.5);
      if (game.coin) this.glow(game.coin, 2, [0.9, 0.65, 0.2], Math.min(0.8, game.coin.life));
    }

    draw(t, fx) {
      const { w, h, out, deep, top, bottom, focal, light, lw, game } = this;
      const p = game.player,
        EYE = fx.eye,
        dx = Math.cos(p.a),
        dy = Math.sin(p.a);
      const horizon = Math.round(h / 2 + fx.pitch + fx.bob);
      this.relight(t);
      const outdoor = game.block.outdoor;
      // Eyes used to the dark: a little blue light that falls off with distance.
      const cx = w / 2,
        cy = h / 2 + 10,
        spread = 1 / (w * w * 0.36);
      const own = (x, y, d) => {
        const v = 1 - ((x - cx) ** 2 + (y - cy) ** 2) * spread;
        return v > 0 ? (0.34 * v) / (1 + 0.12 * d * d) : 0;
      };
      const put = (at, x, y, color, r, g, b) => {
        // Quantise the light, not the colour: bands with a dithered edge.
        const d = BAYER[(y & 3) * 4 + (x & 3)];
        r = ((r * 14 + d) | 0) / 14;
        g = ((g * 14 + d) | 0) / 14;
        b = ((b * 14 + d) | 0) / 14;
        r *= color & 255;
        g *= (color >> 8) & 255;
        b *= (color >> 16) & 255;
        out[at] = 0xff000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
      };
      const shine = (at, x, y, tex, i, l, d, shade = 1) => {
        if (tex.glow[i]) {
          out[at] = tex.pixels[i];
          return;
        }
        const f = own(x, y, d);
        put(at, x, y, tex.pixels[i], (light[l] + f * 0.72) * shade, (light[l + 1] + f * 0.86) * shade, (light[l + 2] + f * 1.15) * shade);
      };
      const sample = (x, y) =>
        (((Math.min(game.h - 0.01, Math.max(0, y)) * FINE) | 0) * lw + ((Math.min(game.w - 0.01, Math.max(0, x)) * FINE) | 0)) * 3;

      // 1. Cast one ray per column.
      const columns = [],
        blocks = [],
        grilles = [];
      deep.fill(1e9);
      for (let x = 0; x < w; x++) {
        const k = (x + 0.5 - w / 2) / focal;
        const hit = this.cast(p, dx - dy * k, dy + dx * k, x, blocks, grilles);
        top[x] = Math.max(0, Math.ceil(horizon - ((HIGH - EYE) * focal) / hit.d));
        bottom[x] = Math.min(h, Math.ceil(horizon + (EYE * focal) / hit.d));
        columns.push(hit);
      }

      // 2. Floor, ceiling and sky around the walls.
      const { sky } = art;
      const across = new Int16Array(w);
      if (outdoor)
        for (let x = 0; x < w; x++) {
          const a = p.a + Math.atan((x + 0.5 - w / 2) / focal);
          across[x] = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * sky.w;
        }
      for (let y = 0; y < h; y++) {
        const below = y >= horizon;
        const d = ((below ? EYE : HIGH - EYE) * focal) / (below ? y - horizon + 0.5 : horizon - y - 0.5 || 0.5);
        const sx = (d * -dy) / focal,
          sy = (d * dx) / focal;
        let fx0 = p.x + d * dx + sx * (0.5 - w / 2),
          fy0 = p.y + d * dy + sy * (0.5 - w / 2);
        for (let x = 0; x < w; x++, fx0 += sx, fy0 += sy) {
          if (below ? y < bottom[x] : y >= top[x]) continue;
          const mx = fx0 | 0,
            my = fy0 | 0,
            at = y * w + x,
            inside = fx0 >= 0 && fy0 >= 0 && mx < game.w && my < game.h;
          if (outdoor && !below && !(inside && ',K'.includes(game.cells[my][mx]) && d < 40)) {
            const v = Math.max(0, Math.min(sky.h - 1, sky.h - 1 - ((horizon - y) * 0.85) | 0));
            out[at] = sky.pixels[v * sky.w + across[x]];
            continue;
          }
          if (!inside) {
            out[at] = 0xff000000;
            continue;
          }
          const u = ((fx0 - mx) * 64) | 0,
            v = ((fy0 - my) * 64) | 0;
          let tex;
          if (below) tex = outdoor && !',KD'.includes(game.cells[my][mx]) ? art.ground : art.floor;
          else {
            const lamp = this.lampAt.get(my * game.w + mx);
            tex = !lamp ? art.ceiling : lamp.on ? art.lampOn : art.lampOff;
          }
          shine(at, x, y, tex, v * 64 + u, (((fy0 * FINE) | 0) * lw + ((fx0 * FINE) | 0)) * 3, d);
        }
      }

      // 3. Walls.
      const upright = (x, y0, y1, zTop, zLow, d, tex, u, l, shade) => {
        // A vertical strip of texture between two heights, hidden by whatever is nearer.
        const a = horizon - ((zTop - EYE) * focal) / d,
          b = horizon - ((zLow - EYE) * focal) / d,
          step = tex.h / (b - a),
          col = Math.min(tex.w - 1, (u * tex.w) | 0);
        for (let y = Math.max(y0, Math.ceil(a)); y < Math.min(y1, Math.ceil(b)); y++) {
          const at = y * w + x;
          if (deep[at] < d) continue;
          const i = Math.min(tex.h - 1, Math.max(0, ((y - a) * step) | 0)) * tex.w + col;
          // Far away the wire mesh is finer than a pixel: draw it as a plain weave.
          if (tex === art.mesh && d > 4 && (i / 64) % 61 > 3 ? (x + y) & 3 : tex.pixels[i] >>> 24 < 128) continue;
          deep[at] = d;
          shine(at, x, y, tex, tex === art.mesh && d > 4 ? 0 : i, l, d, shade);
        }
      };
      for (let x = 0; x < w; x++) {
        const hit = columns[x];
        upright(x, 0, h, HIGH, 0, hit.d, hit.tex, hit.u, sample(hit.lx, hit.ly), hit.side ? 0.82 : 1);
      }
      // 4. Crates: a front, and a top if you are tall enough to see it.
      for (const b of blocks) {
        const l = sample(b.lx, b.ly);
        upright(b.x, 0, h, LOW, 0, b.d0, art.side[b.c], b.u, l, b.side ? 0.82 : 1);
        if (EYE <= LOW) continue;
        const tex = art.top[b.c],
          rise = (EYE - LOW) * focal;
        for (let y = Math.max(0, Math.ceil(horizon + rise / b.d1)); y < Math.min(h, Math.ceil(horizon + rise / b.d0)); y++) {
          const d = rise / Math.max(0.5, y - horizon),
            at = y * w + b.x;
          if (deep[at] < d) continue;
          deep[at] = d;
          const x = p.x + b.rx * d,
            z = p.y + b.ry * d;
          shine(at, b.x, y, tex, (((z % 1) * 64) | 0) * 64 + (((x % 1) * 64) | 0), sample(x, z), d, 1.1);
        }
      }
      for (const g of grilles) upright(g.x, 0, h, HIGH, 0, g.d, g.tex, g.u, sample(g.lx, g.ly), 1);

      // 5. Sprites. The depth buffer sorts them.
      const project = (at) => {
        const rx = at.x - p.x,
          ry = at.y - p.y;
        return { front: rx * dx + ry * dy, side: ry * dx - rx * dy };
      };
      const add = (at, tex, height, z = 0, flip = false, lit = 0) => {
        const { front, side } = project(at);
        if (front < 0.15) return;
        const scale = focal / front,
          high = height * scale,
          wide = (high * tex.w) / tex.h;
        const left = w / 2 + side * scale - wide / 2,
          up = horizon + (EYE - z) * scale - high,
          l = sample(at.x, at.y);
        const x1 = Math.min(w, Math.ceil(left + wide)),
          y1 = Math.min(h, Math.ceil(up + high));
        for (let x = Math.max(0, Math.ceil(left)); x < x1; x++) {
          let u = Math.min(tex.w - 1, (((x - left) / wide) * tex.w) | 0);
          if (flip) u = tex.w - 1 - u;
          for (let y = Math.max(0, Math.ceil(up)); y < y1; y++) {
            const a = y * w + x;
            if (deep[a] < front) continue;
            const i = Math.min(tex.h - 1, (((y - up) / high) * tex.h) | 0) * tex.w + u;
            if (tex.pixels[i] >>> 24 < 128) continue;
            deep[a] = front;
            if (lit) put(a, x, y, tex.pixels[i], lit, lit, lit);
            else shine(a, x, y, tex, i, l, front);
          }
        }
      };
      const towers = (game.block.towers || []).map(([x, y]) => ({ x, y }));
      for (const o of towers) add(o, art.tower, 4.2, 0, false, 0.9);
      const float = 0.3 + Math.sin(t * 2.4) * 0.04;
      for (const i of game.items) if (!i.taken) add(i, art.props[game.block.item.id], 0.26, float);
      if (!game.evidence.taken) add(game.evidence, art.props.evidence, 0.26, float);
      if (game.coin) add(game.coin, art.props.coin, 0.09, game.coin.z - 0.02);
      for (const c of game.cameras) add(c, c.on ? art.props.camera : art.props.cameraOff, 0.2, 0.96);
      for (const g of game.guards) {
        const set = art.people[g.kind === 'dog' ? 'dog' : g.key ? 'keyed' : 'guard'];
        const rel = wrap(g.a - toward(g, p)),
          turn = Math.abs(rel);
        const view = turn < 0.75 ? 'front' : turn > 2.3 ? 'back' : 'side';
        const frame = g.moved ? (t * (g.mode === 'chase' ? 7 : 3.4)) & 1 : 0;
        const tall = g.kind === 'dog' ? 0.56 : 1.06;
        // Positive: he is turning clockwise away from you, so he faces your left.
        add(g, set[view][frame], tall, g.moved ? Math.abs(Math.sin(t * 9)) * 0.015 : 0, view === 'side' && rel > 0);
        const mark = g.mode === 'chase' ? 'alarm' : g.mode === 'check' || g.alert > 0.25 ? 'doubt' : '';
        if (mark) add({ x: g.x - dx * 0.05, y: g.y - dy * 0.05 }, art.props[mark], 0.15, tall + 0.02 - (tall > 1 ? 0.04 : 0));
      }
      this.ctx.putImageData(this.image, 0, 0);

      // 6. Light in the air: tower beams, and a torch shining in your face.
      const { ctx } = this;
      ctx.globalCompositeOperation = 'lighter';
      const spot = (at, z) => {
        const { front, side } = project(at);
        return front > 0.4 && { x: w / 2 + (side * focal) / front, y: horizon + ((EYE - z) * focal) / front, k: focal / front };
      };
      game.lights.forEach((l, i) => {
        const a = spot(towers[i], 2.95),
          b = spot(l, 0);
        if (!a || !b) return;
        const beam = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        beam.addColorStop(0, l.alert > 0.05 ? '#ff7a5266' : '#fff2c058');
        beam.addColorStop(1, '#fff2c00c');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(a.x - 2, a.y);
        ctx.lineTo(b.x - b.k * 1.5, b.y);
        ctx.lineTo(b.x + b.k * 1.5, b.y);
        ctx.lineTo(a.x + 2, a.y);
        ctx.fill();
      });
      for (const g of game.guards) {
        if (g.kind !== 'guard' || Math.abs(wrap(g.a - toward(g, p))) > 0.6 || !game.clear(p, g, p.crouch)) continue;
        const s = spot(g, 0.54);
        if (!s) continue;
        const r = Math.min(150, 26 + s.k * 0.32),
          x = s.x + s.k * 0.06;
        const flare = ctx.createRadialGradient(x, s.y, 1, x, s.y, r);
        const near = Math.max(0.25, 1 - away(g, p) / 9);
        flare.addColorStop(0, `rgba(255,244,205,${0.75 * near})`);
        flare.addColorStop(0.25, `rgba(255,214,130,${0.26 * near})`);
        flare.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = flare;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = 'source-over';
      if (!p.hidden)
        ctx.drawImage(
          (game.coins ? art.hand : art.empty).canvas,
          Math.round(Math.min(w * 0.6 + 40, w - 76) + fx.sway),
          Math.round(h - 60 + Math.abs(fx.bob) * 1.6 + (0.6 - EYE) * 40 + fx.reach * 30),
        );
    }

    cast(p, rx, ry, column, blocks, grilles) {
      const game = this.game;
      let x = Math.floor(p.x),
        y = Math.floor(p.y),
        side = 0;
      const ax = Math.abs(1 / rx),
        ay = Math.abs(1 / ry),
        sx = rx < 0 ? -1 : 1,
        sy = ry < 0 ? -1 : 1;
      let tx = (rx < 0 ? p.x - x : x + 1 - p.x) * ax,
        ty = (ry < 0 ? p.y - y : y + 1 - p.y) * ay,
        d = 0;
      for (let n = 0; n < 90; n++) {
        const c = game.cells[y]?.[x] ?? '#';
        const edge = () => {
          let u = side ? p.x + rx * d - x : p.y + ry * d - y;
          if (side ? ry < 0 : rx > 0) u = 1 - u;
          return 1 - Math.min(0.999, Math.max(0.001, u));
        };
        if (c === 'D') {
          // Doors sit in the middle of their cell and slide sideways.
          const door = game.doors.get(y * game.w + x);
          const t = door.flat ? (y + 0.5 - p.y) / ry : (x + 0.5 - p.x) / rx;
          const u = door.flat ? p.x + rx * t - x : p.y + ry * t - y;
          if (t > 0.02 && u >= 0 && u < 1 && u >= door.open * 0.92)
            return {
              d: t,
              u: u - door.open * 0.92,
              tex: art.walls.door,
              side: door.flat ? 1 : 0,
              lx: door.flat ? x + u : x + 0.5 - sx * 0.6,
              ly: door.flat ? y + 0.5 - sy * 0.6 : y + u,
            };
        } else if (n && bars.includes(c)) {
          const { flat, tall, tex } = this.planes.get(y * game.w + x);
          for (const [on, span] of [[1, flat], [0, tall]]) {
            if (!span) continue;
            const t = on ? (y + 0.5 - p.y) / ry : (x + 0.5 - p.x) / rx;
            const u = on ? p.x + rx * t - x : p.y + ry * t - y;
            if (t > 0.05 && u >= span[0] && u < span[1])
              grilles.push({ x: column, d: t, u, tex, lx: on ? x + u : x + 0.5 - sx * 0.1, ly: on ? y + 0.5 - sy * 0.1 : y + u });
          }
        } else if (n && low.includes(c)) {
          const d0 = Math.max(0.05, d);
          blocks.push({
            x: column,
            c,
            d0,
            d1: Math.min(tx, ty),
            u: edge(),
            side,
            rx,
            ry,
            lx: p.x + rx * (d0 - 0.05),
            ly: p.y + ry * (d0 - 0.05),
          });
        } else if (n && walls.includes(c)) {
          const hx = p.x + rx * d,
            hy = p.y + ry * d;
          const from = side ? (sy > 0 ? 3 : 2) : sx > 0 ? 1 : 0;
          return {
            d: Math.max(d, 0.05),
            u: edge(),
            tex: art.walls[this.skin(c, x, y, from)],
            side,
            lx: hx - (side ? 0 : sx * 0.07),
            ly: hy - (side ? sy * 0.07 : 0),
          };
        }
        if (tx < ty) {
          d = tx;
          tx += ax;
          x += sx;
          side = 0;
        } else {
          d = ty;
          ty += ay;
          y += sy;
          side = 1;
        }
      }
      return { d: 60, u: 0, tex: art.walls.plain, side: 0, lx: p.x, ly: p.y };
    }
    skin(c, x, y, from) {
      const { game } = this,
        out = game.block.outdoor;
      if (c === 'K') return 'shelf';
      if (c === 'P') return 'pillar';
      if (c === 'H') return 'locker';
      if (c === 'X') return out ? (game.cut === 1 ? 'fenceCut' : game.open ? 'fenceDead' : 'fence') : game.open ? 'open' : 'locked';
      if (c === 'T') {
        const s = game.switches.find((s) => Math.floor(s.x) === x && Math.floor(s.y) === y);
        return (out ? 'engine' : 'switch') + (s.done ? 'Off' : 'On');
      }
      return this.faces.get((y * game.w + x) * 4 + from) || 'plain';
    }

    // Caught: a torch in the eyes, and the face behind it.
    caught(kind, k, calm) {
      const { ctx, w, h } = this;
      const size = h * (0.8 + Math.min(1, k * 5) * 0.45),
        jolt = calm ? 0 : (1 - k) * 7;
      ctx.fillStyle = '#0a1024';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(
        art.faces[kind].canvas,
        Math.round((w - size) / 2 + (Math.random() - 0.5) * jolt),
        Math.round((h - size) / 2 + (Math.random() - 0.5) * jolt),
        Math.round(size),
        Math.round(size),
      );
      const x = w * 0.72,
        y = h * 0.78,
        flare = ctx.createRadialGradient(x, y, 4, x, y, w * 0.6);
      flare.addColorStop(0, '#fffbe6');
      flare.addColorStop(0.14, '#ffe9a8cc');
      flare.addColorStop(1, '#ff9a3c00');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(3,5,14,${Math.max(0, k - 0.65) / 0.35})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
  window.PrisonView = View;
})();
