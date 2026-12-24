'use strict';
// A small software raycaster: textured walls, floors and sliding doors, a baked
// light map for the building and a flashlight cone, dithered down to pixel art.
(() => {
  const { walls, away } = window.Rio;
  const art = window.RioArt;
  const HIGH = 1.2, // ceiling height in cells
    EYE = 0.6,
    FINE = 8; // light map samples per cell
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 3;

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
      this.depth = new Float32Array(w);
      this.top = new Int16Array(w);
      this.bottom = new Int16Array(w);
      this.focal = Math.min(h * 1.15, w * 0.72);
      this.ctx.imageSmoothingEnabled = false;
    }

    // Decorate and light a floor once, when it is entered.
    load(game) {
      this.game = game;
      const { w, h } = game;
      this.lw = w * FINE;
      const size = this.lw * h * FINE * 3;
      this.steady = new Float32Array(size);
      this.flick = new Float32Array(size);
      this.exit = new Float32Array(size);
      this.light = new Float32Array(size);
      this.lamps = new Map(game.floor.lamps.map(([x, y, type]) => [y * w + x, type]));
      for (const [x, y, type] of game.floor.lamps)
        this.bake(type === 'cold' ? this.steady : this.flick, x + 0.5, y + 0.5, 4.8, [0.2, 0.28, 0.4]);
      const out = game.beforeExit();
      this.bake(this.exit, (out.x + game.exit.x) / 2, (out.y + game.exit.y) / 2, 7, [1, 1, 1]);
      this.desks = [];
      this.faces = new Map();
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const c = game.cells[y][x];
          if (c === 'd') this.desks.push({ x: x + 0.5, y: y + 0.5 });
          if (c !== '#') continue;
          near.forEach(([a, b], side) => {
            const next = game.cells[y + b]?.[x + a];
            if (!next || walls.includes(next)) return;
            this.faces.set((y * w + x) * 4 + side, this.decorate(x, y, a, next));
          });
        }
      for (const [key, name] of this.faces)
        if (name === 'window') {
          const [a, b] = near[key % 4],
            cell = key >> 2;
          this.bake(this.steady, (cell % w) + 0.5 + a * 0.8, Math.floor(cell / w) + 0.5 + b * 0.8, 3, [0.06, 0.17, 0.4]);
        }
    }
    decorate(x, y, across, next) {
      const { w, h } = this.game,
        edge = !x || !y || x === w - 1 || y === h - 1,
        n = hash(x, y);
      if (next === ',' || next === 'd') {
        if (edge) return (x + y) % 2 ? 'window' : 'plain';
        return across && n % 4 ? 'board' : n % 5 ? 'plain' : 'crack';
      }
      if (edge && n % 3 === 0) return 'window';
      return ['lockers', 'lockers', 'plain', 'notice', 'plain', 'crack', 'portrait', 'lockers', 'alarm'][n % 9];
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
    // Moving lights: ghosts smoulder red, the ball glows green.
    glow(at, radius, color, power) {
      const { game, light, lw } = this;
      const x0 = Math.max(0, Math.floor((at.x - radius) * FINE)),
        x1 = Math.min(lw, (at.x + radius) * FINE),
        y1 = Math.min(game.h * FINE, (at.y + radius) * FINE);
      for (let j = Math.max(0, Math.floor((at.y - radius) * FINE)); j < y1; j++)
        for (let i = x0; i < x1; i++) {
          const d = Math.hypot((i + 0.5) / FINE - at.x, (j + 0.5) / FINE - at.y) / radius;
          if (d >= 1) continue;
          const v = (1 - d) * (1 - d) * power,
            k = (j * lw + i) * 3;
          light[k] += color[0] * v;
          light[k + 1] += color[1] * v;
          light[k + 2] += color[2] * v;
        }
    }
    relight(t, flicker) {
      const { steady, flick, exit, light, game } = this;
      const open = game.got === 3,
        beat = 0.8 + 0.2 * Math.sin(t * 3);
      const e = open ? [0.15 * beat, 0.85 * beat, 0.45 * beat] : [0.95 * beat, 0.06, 0.12];
      // In the finale every lamp in the building turns red.
      const alarm = 0.65 + 0.35 * Math.sin(t * 4.2);
      const r = game.finale ? 3 * alarm : 1,
        g = game.finale ? 0.16 : 1,
        b = game.finale ? 0.24 : 1;
      for (let i = 0; i < light.length; i += 3) {
        light[i] = (steady[i] + flick[i] * flicker) * r + exit[i] * e[0] + 0.02;
        light[i + 1] = (steady[i + 1] + flick[i + 1] * flicker) * g + exit[i + 1] * e[1] + 0.024;
        light[i + 2] = (steady[i + 2] + flick[i + 2] * flicker) * b + exit[i + 2] * e[2] + 0.045;
      }
      for (const ghost of game.ghosts)
        if (ghost.kind === 'child') this.glow(ghost, 2, [0.75, 0.5, 0.16], 0.5);
        else this.glow(ghost, game.finale ? 4.5 : 3, [0.95, 0.04, 0.1], ghost.kind === 'yuri' ? 0.7 : 0.35);
      if (game.ball) this.glow(game.ball, 3.4, [0.3, 1, 0.55], Math.min(1, game.ball.life));
    }

    draw(t, fx) {
      const { w, h, out, depth, top, bottom, focal, light, lw, game } = this;
      const p = game.player,
        dx = Math.cos(p.a),
        dy = Math.sin(p.a);
      const horizon = Math.round(h / 2 + fx.pitch + fx.bob);
      // Flickering tubes: mostly on, with irregular dropouts.
      const flicker = fx.calm ? 0.7 : Math.sin(t * 7.3) + Math.sin(t * 3.1) + Math.sin(t * 23) > -0.9 ? 1 : 0.12;
      this.relight(t, flicker);
      const torch = p.light && !game.blackout ? fx.torch : 0;
      const cx = w / 2 + fx.sway,
        cy = h / 2 + 6 + fx.bob,
        spread = 1 / (Math.min(w, h * 1.3) * 0.47) ** 2;
      const cone = new Float32Array(66);
      for (let i = 0; i < 65; i++) {
        const r = Math.sqrt(i / 64);
        cone[i] = r < 0.5 ? 1.15 - r * 0.3 : Math.max(0, 1 - (r - 0.5) / 0.5) ** 1.4;
      }
      const beam = (x, y) => {
        const r = ((x - cx) ** 2 + (y - cy) ** 2) * spread;
        return r >= 1 ? 0.035 : cone[(r * 64) | 0] + 0.035;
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

      // 1. Cast one ray per column.
      const columns = [];
      for (let x = 0; x < w; x++) {
        const k = (x + 0.5 - w / 2) / focal;
        const hit = this.cast(p, dx - dy * k, dy + dx * k);
        depth[x] = hit.d;
        top[x] = Math.max(0, Math.ceil(horizon - ((HIGH - EYE) * focal) / hit.d));
        bottom[x] = Math.min(h, Math.ceil(horizon + (EYE * focal) / hit.d));
        columns.push(hit);
      }

      // 2. Floor and ceiling rows around the walls.
      for (let y = 0; y < h; y++) {
        const below = y >= horizon;
        const d = ((below ? EYE : HIGH - EYE) * focal) / (below ? y - horizon + 0.5 : horizon - y - 0.5 || 0.5);
        const fall = (torch * 1.5) / (1 + 0.075 * d * d);
        const sx = (d * -dy) / focal,
          sy = (d * dx) / focal;
        let fx0 = p.x + d * dx + sx * (0.5 - w / 2),
          fy0 = p.y + d * dy + sy * (0.5 - w / 2);
        for (let x = 0; x < w; x++, fx0 += sx, fy0 += sy) {
          if (below ? y < bottom[x] : y >= top[x]) continue;
          const mx = fx0 | 0,
            my = fy0 | 0,
            at = y * w + x;
          if (fx0 < 0 || fy0 < 0 || mx >= game.w || my >= game.h) {
            out[at] = 0xff000000;
            continue;
          }
          const u = ((fx0 - mx) * 64) | 0,
            v = ((fy0 - my) * 64) | 0;
          let tex;
          if (below) {
            const c = game.cells[my][mx];
            tex = c === ',' || c === 'd' || c === 'K' ? art.wood : art.tiles;
          } else {
            const lamp = this.lamps.get(my * game.w + mx);
            tex = !lamp ? art.ceiling : !game.finale && (lamp === 'cold' || flicker > 0.5) ? art.lampOn : art.lampOff;
          }
          const i = v * 64 + u;
          if (tex.glow[i]) {
            out[at] = tex.pixels[i];
            continue;
          }
          const l = (((fy0 * FINE) | 0) * lw + ((fx0 * FINE) | 0)) * 3,
            f = fall && fall * beam(x, y);
          put(at, x, y, tex.pixels[i], light[l] + f, light[l + 1] + f * 0.88, light[l + 2] + f * 0.66);
        }
      }

      // 3. Walls.
      for (let x = 0; x < w; x++) {
        const hit = columns[x],
          tex = hit.tex,
          u = Math.min(63, (hit.u * 64) | 0);
        const start = horizon - ((HIGH - EYE) * focal) / hit.d,
          step = 64 / ((HIGH * focal) / hit.d);
        const l = (((hit.ly * FINE) | 0) * lw + ((hit.lx * FINE) | 0)) * 3,
          shade = hit.side ? 0.82 : 1;
        const fall = (torch * 1.6 * shade) / (1 + 0.075 * hit.d * hit.d);
        const r = light[l] * shade,
          g = light[l + 1] * shade,
          b = light[l + 2] * shade;
        for (let y = top[x]; y < bottom[x]; y++) {
          const i = Math.min(63, Math.max(0, ((y - start) * step) | 0)) * 64 + u,
            at = y * w + x;
          if (tex.glow[i]) {
            out[at] = tex.pixels[i];
            continue;
          }
          const f = fall && fall * beam(x, y);
          put(at, x, y, tex.pixels[i], r + f, g + f * 0.88, b + f * 0.66);
        }
      }

      // 4. Sprites, far to near.
      const sprites = [];
      const add = (at, tex, height, z = 0) => {
        const rx = at.x - p.x,
          ry = at.y - p.y,
          front = rx * dx + ry * dy;
        if (front > 0.15) sprites.push({ at, tex, height, z, front, side: ry * dx - rx * dy });
      };
      for (const d of this.desks) add(d, art.desk, 0.62);
      const float = 0.32 + Math.sin(t * 2.4) * 0.04;
      for (const i of game.items) if (!i.taken) add(i, art.props[game.floor.item.id], 0.26, float);
      if (!game.diary.taken) add(game.diary, art.props.diary, 0.26, float);
      if (game.ball) add(game.ball, art.props.ball, 0.12, game.ball.z - 0.05);
      for (const g of game.ghosts) {
        const frame = g.kind === 'yuri' ? g.pose : (t * (g.mode === 'hunt' ? 5 : 2.4)) & 1;
        const bob = g.kind === 'yuri' ? 0 : g.moved ? Math.abs(Math.sin(t * 8)) * 0.02 : 0;
        add(g, art.ghosts[g.kind][frame], g.kind === 'child' ? 0.72 : 1.04, bob);
      }
      sprites.sort((a, b) => b.front - a.front);
      for (const s of sprites) {
        const { tex, front } = s,
          scale = focal / front,
          high = s.height * scale,
          wide = (high * tex.w) / tex.h;
        const left = w / 2 + s.side * scale - wide / 2,
          up = horizon + (EYE - s.z) * scale - high;
        const l = (((s.at.y * FINE) | 0) * lw + ((s.at.x * FINE) | 0)) * 3;
        const fall = (torch * 1.6) / (1 + 0.075 * front * front);
        const x1 = Math.min(w, Math.ceil(left + wide)),
          y1 = Math.min(h, Math.ceil(up + high));
        for (let x = Math.max(0, Math.ceil(left)); x < x1; x++) {
          if (depth[x] < front) continue;
          const u = Math.min(tex.w - 1, (((x - left) / wide) * tex.w) | 0);
          for (let y = Math.max(0, Math.ceil(up)); y < y1; y++) {
            const i = Math.min(tex.h - 1, (((y - up) / high) * tex.h) | 0) * tex.w + u,
              color = tex.pixels[i];
            if (color >>> 24 < 128) continue;
            if (tex.glow[i]) {
              out[y * w + x] = color;
              continue;
            }
            const f = fall && fall * beam(x, y);
            put(y * w + x, x, y, color, light[l] + f, light[l + 1] + f * 0.88, light[l + 2] + f * 0.66);
          }
        }
      }

      // 5. The picture tears when something is close.
      if (fx.glitch > 0.05 && !fx.calm)
        for (let i = 0; i < fx.glitch * 9; i++) {
          const y = (Math.random() * (h - 6)) | 0,
            n = 1 + ((Math.random() * 5) | 0),
            shift = ((Math.random() - 0.5) * 26 * fx.glitch) | 0;
          for (let j = y; j < y + n; j++) {
            const row = out.slice(j * w, j * w + w);
            for (let x = 0; x < w; x++) out[j * w + x] = row[Math.min(w - 1, Math.max(0, x + shift))];
          }
        }
      this.ctx.putImageData(this.image, 0, 0);
      if (!p.hidden)
        this.ctx.drawImage(
          art.hand.canvas,
          Math.round(Math.min(w * 0.58 + 34, w - 72) + fx.sway * 0.7),
          Math.round(h - 62 + Math.abs(fx.bob) * 1.6 + (p.light ? 0 : 26)),
        );
    }

    cast(p, rx, ry) {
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
      for (let n = 0; n < 80; n++) {
        const c = game.cells[y]?.[x] ?? '#';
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
        } else if (n && walls.includes(c)) {
          const hx = p.x + rx * d,
            hy = p.y + ry * d;
          let u = side ? hx - x : hy - y;
          if (side ? ry < 0 : rx > 0) u = 1 - u;
          u = 1 - Math.min(0.999, Math.max(0.001, u));
          const from = side ? (sy > 0 ? 3 : 2) : sx > 0 ? 1 : 0;
          const name =
            c === 'K' ? 'shelf'
            : c === 'P' ? 'pillar'
            : c === 'H' ? 'cabinet'
            : c === 'X' ? (game.got === 3 ? 'open' : 'locked')
            : this.faces.get((y * game.w + x) * 4 + from) || 'plain';
          return {
            d: Math.max(d, 0.05),
            u,
            tex: art.walls[name],
            side,
            lx: Math.min(game.w - 0.01, Math.max(0, hx - (side ? 0 : sx * 0.07))),
            ly: Math.min(game.h - 0.01, Math.max(0, hy - (side ? sy * 0.07 : 0))),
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
      return { d: 40, u: 0, tex: art.walls.plain, side: 0, lx: p.x, ly: p.y };
    }

    // The face that ends a run.
    scare(kind, k, calm) {
      const { ctx, w, h } = this,
        face = art.faces[kind].canvas;
      const size = h * (0.75 + Math.min(1, k * 5) * 0.7),
        jolt = calm ? 0 : (1 - k) * 9;
      ctx.fillStyle = '#12020a';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(
        face,
        Math.round((w - size) / 2 + (Math.random() - 0.5) * jolt),
        Math.round((h - size) / 2 + (Math.random() - 0.5) * jolt),
        Math.round(size),
        Math.round(size),
      );
      ctx.fillStyle = `rgba(150,0,24,${0.32 * (1 - k)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(3,3,12,${Math.max(0, k - 0.65) / 0.35})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
  window.RioView = View;
})();
