'use strict';
// The night city, the building and its machines, drawn pixel by pixel at the size the page asks for.
// Every length here is in art pixels; the page shows one of them as two or three screen pixels.
(() => {
  const TAU = Math.PI * 2;
  const INK = '#0a0920';
  const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const p = rgb(a), q = rgb(b);
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const light = (c, t) => mix(c, '#ffffff', t), dark = (c, t) => mix(c, INK, t);
  const hash = (x, y = 0) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + 7.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const pick = (list, v) => list[Math.floor(v * list.length) % list.length];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

  // A canvas of w by h art pixels and a pen that only knows whole ones.
  function sheet(canvas, w, h) {
    canvas.width = w = Math.max(1, Math.round(w));
    canvas.height = h = Math.max(1, Math.round(h));
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    const dot = (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(Math.round(x), Math.round(y), Math.round(dx), Math.round(dy)));
    // Rows that blend from one colour of the ramp to the next through dots.
    const blend = (x, y, dx, dy, ramp, bend = 1) => {
      x = Math.round(x), y = Math.round(y), dx = Math.round(dx), dy = Math.round(dy);
      if (dx < 1 || dy < 1) return;
      const img = c.createImageData(dx, dy), tones = ramp.map(rgb);
      for (let j = 0, i = 0; j < dy; j++) {
        const v = (j / dy) ** bend * (tones.length - 1);
        for (let k = 0; k < dx; k++, i += 4) {
          const t = tones[Math.min(tones.length - 1, Math.floor(v + dither(x + k, y + j)))];
          img.data[i] = t[0], img.data[i + 1] = t[1], img.data[i + 2] = t[2], img.data[i + 3] = 255;
        }
      }
      c.putImageData(img, x, y);
    };
    // Half-lit dots: how light and shadow are laid over a finished wall.
    const veil = (x, y, dx, dy, color, at) => {
      c.fillStyle = color;
      for (let j = 0; j < dy; j++) for (let k = 0; k < dx; k++) if (at((k + 0.5) / dx, (j + 0.5) / dy) > dither(Math.round(x) + k, Math.round(y) + j)) c.fillRect(Math.round(x) + k, Math.round(y) + j, 1, 1);
    };
    const line = (x0, y0, x1, y1, color, t = 1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, color, t, t);
    };
    const disc = (cx, cy, r, color, ry = r) => {
      for (let y = -Math.ceil(ry); y <= ry; y++) {
        const half = r * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2));
        if (half > 0) dot(cx - half, cy + y, color, half * 2, 1);
      }
    };
    const rows = (x, y, art, colors) => art.forEach((row, j) => [...row].forEach((k, i) => colors[k] && dot(x + i, y + j, colors[k])));
    return { canvas, c, w, h, dot, blend, veil, line, disc, rows };
  }

  // ---------- the characters ----------
  // Real sprites of the games, gathered on one sheet: x, y, width, height, frames.
  const CAST = {
    warden: [0, 0, 45, 101, 2], buggy: [90, 0, 113, 87, 1], child: [203, 0, 38, 70, 2], zero: [279, 0, 58, 64, 1], spiker: [0, 101, 50, 58, 4],
    cloudB: [200, 101, 188, 58, 1], shield: [388, 101, 49, 55, 1], pirates: [437, 101, 27, 54, 1], nova: [0, 159, 44, 48, 2],
    octo: [88, 159, 48, 46, 2], cloudA: [184, 159, 132, 38, 1], serpent: [0, 207, 99, 34, 4], hole: [0, 241, 63, 34, 4],
    climber: [252, 241, 21, 30, 4], gemB: [336, 241, 24, 30, 1], gemA: [360, 241, 24, 29, 1], tower: [384, 241, 20, 29, 1],
    cloudC: [404, 241, 72, 28, 1], yolk: [0, 275, 24, 28, 3], blue: [72, 275, 24, 28, 3], t512: [144, 275, 26, 26, 1], ship: [170, 275, 55, 24, 3],
    astro: [335, 275, 18, 23, 4], t64: [407, 275, 22, 22, 1], t8: [429, 275, 22, 22, 1], red: [0, 303, 16, 19, 4], sat: [64, 303, 27, 19, 1],
    cyan: [91, 303, 16, 18, 4], captain: [155, 303, 12, 17, 4], mateB: [203, 303, 12, 17, 4], bomb: [251, 303, 13, 17, 2],
    apple: [277, 303, 16, 16, 1], knight: [293, 303, 11, 13, 2], guardA: [315, 303, 9, 12, 2], crab: [333, 303, 16, 9, 2],
  };
  const stage = new Image();
  const put = (p, name, x, y, frame = 0) => {
    const [sx, sy, w, h] = CAST[name];
    if (stage.complete && stage.naturalWidth) p.c.drawImage(stage, sx + frame * w, sy, w, h, Math.round(x), Math.round(y - h), w, h);
  };

  // ---------- the night, the town and the ground ----------
  const DUSK = ['#050a24', '#070d30', '#0b123f', '#11184f', '#1a1d5f', '#28246e', '#3b2a7b', '#553184', '#743a88', '#964688', '#ba5681', '#da6d76', '#ef8b69', '#f9ac66'];
  function town(canvas, { w, h, roof, street }) {
    const p = sheet(canvas, w, h);
    // The horizon lies level with the roof; below it there is only the town.
    p.dot(0, 0, '#1b1a55', w, street), p.blend(0, 0, w, roof + 10, DUSK, 1.35);
    for (let i = 0; i < (w * roof) / 230; i++) {
      const y = hash(i, 2) ** 1.7 * roof * 0.72, x = hash(i, 1) * w, big = hash(i, 3);
      p.dot(x, y, pick(['#ffffff', '#cfe0ff', '#8fa0e0', '#7a76c4', '#ffd9c0'], hash(i, 4)));
      if (big > 0.975) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.dot(Math.round(x) + a, Math.round(y) + b, '#8fa0e0');
    }
    // The moon, over the right end of the roof
    const mx = Math.round(w * 0.91), my = w > 420 ? 30 : 22, R = w > 420 ? 21 : 15;
    for (let y = -R - 16; y <= R + 16; y++)
      for (let x = -R - 16; x <= R + 16; x++) {
        const d = Math.hypot(x, y);
        if (d > R) {
          if ((1 - (d - R) / 16) * 0.42 > dither(mx + x, my + y)) p.dot(mx + x, my + y, '#ffffff14');
          continue;
        }
        let v = (x * 0.62 + y * 0.72) / R + (hash(x >> 1, y >> 1) - 0.5) * 0.12;
        for (const [a, b, r] of [[-0.36, -0.3, 0.23], [0.24, -0.08, 0.17], [-0.12, 0.4, 0.27], [0.46, 0.4, 0.13], [0.2, -0.58, 0.12], [-0.68, 0.16, 0.13]]) if (Math.hypot(x / R - a, y / R - b) < r) v += 0.34;
        p.dot(mx + x, my + y, ['#fffdf0', '#fbf1d6', '#e8dac4', '#c6b7bb', '#9a8cab'][Math.max(0, Math.min(4, Math.floor(v * 2.1 + 1.5 + (dither(x + 64, y + 64) - 0.5) * 0.8)))]);
      }
    // Two rows of towers: far ones lean out behind the sign, near ones fill the sides
    const row = (step, top, spread, wall, edge, panes, seed) => {
      for (let x = -10, i = 0; x < w; i++) {
        const wide = Math.round(step * (0.7 + hash(i, seed) * 0.8)), y = Math.round(top + (hash(i, seed + 1) - 0.5) * spread);
        p.dot(x, y, wall, wide, street - y);
        p.dot(x, y, edge, wide, 1), p.dot(x, y, edge, 1, street - y);
        const kind = hash(i, seed + 2);
        if (kind > 0.72) p.dot(x + wide / 2, y - 9, edge, 1, 9), p.dot(x + wide / 2, y - 10, '#ff5a5a');
        else if (kind > 0.45) p.dot(x + 3, y - 5, wall, wide * 0.4, 5), p.dot(x + 3, y - 5, edge, wide * 0.4, 1);
        for (let b = y + 4; b < street - 4; b += 5)
          for (let a = x + 2; a < x + wide - 3; a += 4) {
            const lit = hash(a * 1.3 + seed, b * 0.7);
            if (lit > 0.7) p.dot(a, b, pick(panes, hash(a, b)), 2, 2);
          }
        x += wide + Math.floor(hash(i, seed + 3) * 5);
      }
    };
    row(24, roof - 18, 62, '#10164a', '#1d256a', ['#2b3380', '#3b3f8c', '#8a6a5c', '#4a4c98'], 11);
    row(34, roof + (street - roof) * 0.3, 260, '#0b0f38', '#1a2060', ['#e8a550', '#ffc978', '#7fd0f0', '#23296c', '#23296c', '#2b3380'], 23);
    // The street, and everything under it
    const deep = h - street;
    p.dot(0, street, '#c9c6da', w, 1), p.dot(0, street + 1, '#8d8cab', w, 4), p.dot(0, street + 5, '#4c4a69', w, 1);
    for (let x = 6; x < w; x += 16) p.dot(x, street + 1, '#6c6a8c', 1, 4);
    p.blend(0, street + 6, w, deep - 6, ['#4a2c3c', '#3d2436', '#301d30', '#251729', '#1b1122', '#130c1b']);
    for (let i = 0; i < (w * deep) / 90; i++) {
      const x = hash(i, 41) * w, y = street + 9 + hash(i, 42) * (deep - 12), k = hash(i, 43);
      p.dot(x, y, k > 0.5 ? '#5a3848' : '#150d1d', 1 + k * 3, 1 + (k > 0.8));
    }
    for (let i = 0; i < w / 26; i++) {
      const x = i * 26 + hash(i, 51) * 14, y = street + 14 + hash(i, 52) * (deep - 30), r = 2 + hash(i, 53) * 4;
      p.disc(x, y + 1, r + 1, '#180e20', (r + 1) * 0.7), p.disc(x, y, r, '#6e566a', r * 0.66), p.disc(x - 1, y - 1, r * 0.5, '#8d7488', r * 0.3);
    }
    return p;
  }
  // What somebody buried down there: a fossil and a heap of old cartridges
  function relics(p, x, y) {
    const bone = '#d8c8b0', shade = '#9c8a86';
    p.rows(x, y, ['...bbbbbbb......', '..bbbbbbbbbb....', '.bbkkbbbbbbbbb..', '.bbkkbbbbkbbbbbb', '.bbbbbbbbbbbbbbb', '..bbbbbbbbbbbbb.', '....sbbsbsbsbs..', '....bsbsbsbsb...', '...bbbbbbbbbb...'], { b: bone, k: '#1b1122', s: shade });
    for (let i = 0; i < 9; i++) {
      const a = x - 7 - i * 5, d = y + 5 + Math.sin(i * 0.5) * 2;
      p.dot(a, d, bone, 4, 3), p.dot(a, d + 2, shade, 4, 1);
      if (i > 0 && i < 7) p.dot(a + 1, d + 3, bone, 1, 8 - Math.abs(3 - i)), p.dot(a + 2, d + 5, shade, 1, 5 - Math.abs(3 - i));
    }
  }
  const TAPES = ['#c8404a', '#3f78c8', '#d89a34', '#4f9a62', '#8a5ac0'];
  function tapes(p, x, y) {
    for (let i = 0; i < 5; i++) {
      const a = x + i * 11 + hash(i, 61) * 4, b = y + hash(i, 62) * 7, t = TAPES[i];
      p.dot(a, b, INK, 12, 12), p.dot(a + 1, b + 1, '#5c5a74', 10, 10), p.dot(a + 1, b + 1, '#7f7d98', 10, 1), p.dot(a + 2, b + 3, t, 8, 6), p.dot(a + 2, b + 3, light(t, 0.4), 8, 1), p.dot(a + 3, b + 6, '#ffffff', 4, 1);
    }
  }

  // ---------- the roof ----------
  // `sign` is the box of the big letters; everything else stands around it.
  function roof(canvas, { w, h, shaft, sign, winter, yard, tree }) {
    const p = sheet(canvas, w, h), floor = h - 9;
    // painted green, as roofs here are
    p.dot(0, floor, '#58b985', w, 1), p.dot(0, floor + 1, '#2f8763', w, 3), p.dot(0, floor + 4, '#1f5f4c', w, 1);
    for (let x = 5; x < w; x += 23) p.dot(x, floor + 1, '#3f9c74', 11, 1);
    // cornice
    p.dot(0, h - 4, '#f2dcb8', w, 1), p.dot(0, h - 3, '#c9a582', w, 2), p.dot(0, h - 1, '#6d4a58', w, 1);
    // scaffold that carries the letters
    const steel = '#2a3474', far = '#1b2459', top = sign.y + Math.round(sign.h * 0.35);
    for (const b of [top, sign.y + sign.h + 3, floor - 3]) p.dot(sign.x - 4, b, far, sign.w + 8, 1);
    for (let i = 0, n = Math.round(sign.w / 44); i <= n; i++) {
      const x = sign.x - 2 + ((sign.w + 2) * i) / n, next = sign.x - 2 + ((sign.w + 2) * (i + 1)) / n;
      if (i < n) p.line(x, sign.y + sign.h + 3, next, floor - 3, far), p.line(next, sign.y + sign.h + 3, x, floor - 3, far);
      p.dot(x, top, steel, 2, floor - top), p.dot(x, top, '#414d96', 1, floor - top), p.dot(x - 2, floor - 1, steel, 6, 1);
    }
    if (shaft) hut(p, 2, floor, shaft - 4);
    const lamps = yard ? yardful(p, yard, floor, winter, tree) : [];
    if (winter) {
      p.dot(0, floor - 1, '#ffffff', w, 2);
      for (let x = 0; x < w; x++) p.dot(x, floor + 1, x % 7 && hash(x, 71) > 0.3 ? '#e4eeff' : '#a9c4ea', 1, 1 + (hash(x >> 1, 72) > 0.62));
    }
    return lamps;
  }
  // What stands about on a roof in Seoul, as far as there is room: a yellow water tank, jars of soy sauce, and in December a tree
  function yardful(p, [from, to], floor, winter, tree) {
    const lamps = [];
    const items = [
      tree && [31, (x) => {
        p.dot(x + 13, floor - 6, '#5a3426', 5, 6), p.dot(x + 13, floor - 6, '#8a5638', 2, 6);
        for (let k = 0; k < 4; k++) for (let j = 0; j < 14; j++) {
          const y = floor - 47 + k * 9 + j, half = 1.5 + k * 2.6 + j * 0.62, tip = j > 11;
          for (let i = -Math.round(half); i <= half; i++) p.dot(x + 15 + i, y, tip && winter && hash(i, k) > 0.35 ? '#eaf3ff' : i < -half * 0.3 ? '#3f9c68' : i < half * 0.4 ? '#2a7a50' : '#1a5a40');
          p.dot(x + 14 - Math.round(half), y, INK), p.dot(x + 16 + Math.round(half), y, INK);
        }
        for (let i = 0; i < 15; i++) { const k = i / 15, y = floor - 40 + k * 31, half = 2 + k * 11; lamps.push([Math.round(x + 15 + Math.sin(i * 2.4) * half), Math.round(y), ['#ff5a6a', '#ffd053', '#54deff', '#ffffff'][i % 4]]); }
        p.rows(x + 12, floor - 53, ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.'], { '#': '#ffd84a' }), p.dot(x + 15, floor - 52, '#ffffff', 1, 3);
      }],
      [29, (x) => {
        const y = floor - 34;
        for (const i of [3, 13, 23]) p.dot(x + i, floor - 7, '#3a4274', 3, 7), p.dot(x + i, floor - 7, '#6d76ac', 1, 7);
        p.dot(x + 1, floor - 8, INK, 27, 2), p.dot(x + 2, floor - 8, '#7280c4', 25, 1);
        for (let i = 0; i < 27; i++) { const v = i / 26, c = v < 0.12 ? '#c98a24' : v < 0.34 ? '#ffe27a' : v < 0.62 ? '#ffc93f' : v < 0.84 ? '#e0a02c' : '#a86c1e'; p.dot(x + 1 + i, y + 3, c, 1, 23); }
        for (const j of [8, 15, 22]) p.dot(x + 1, y + j, '#a8701e', 27, 1), p.dot(x + 1, y + j + 1, '#ffe99a', 18, 1);
        p.dot(x, y + 3, INK, 1, 23), p.dot(x + 28, y + 3, INK, 1, 23);
        p.dot(x + 3, y, INK, 23, 1), p.dot(x + 1, y + 1, INK, 27, 2), p.dot(x + 4, y + 1, '#ffe99a', 21, 1), p.dot(x + 2, y + 2, '#d8982a', 25, 1), p.dot(x + 11, y - 2, INK, 8, 3), p.dot(x + 12, y - 1, '#7a86c0', 6, 1);
        p.dot(x + 23, y + 12, '#5c6494', 1, 18), p.dot(x + 23, y + 12, '#5c6494', 7, 1);
        if (winter) p.dot(x + 3, y, '#ffffff', 23, 1), p.dot(x + 2, y + 1, '#e4eeff', 25, 1), p.dot(x + 11, y - 3, '#ffffff', 8, 1);
      }],
      [37, (x) => {
        for (const [a, r, t] of [[1, 7, 17], [24, 6, 14], [13, 8, 21]]) {
          const y = floor - t;
          for (let j = 0; j < t; j++) { const v = j / t, half = r * (v < 0.12 ? 0.62 : 0.66 + 0.36 * Math.sin(Math.min(1, (v - 0.05) * 1.25) * Math.PI * 0.78)); p.dot(x + a + r - half - 1, y + j, INK, half * 2 + 2, 1), p.dot(x + a + r - half, y + j, '#5a2c2a', half * 2, 1), p.dot(x + a + r - half, y + j, '#8a4a38', half * 1.25, 1), p.dot(x + a + r - half * 0.7, y + j, '#b8704e', Math.max(1, half * 0.3), 1); }
          p.dot(x + a + 1, y - 2, INK, r * 2 - 2, 3), p.dot(x + a + 2, y - 2, winter ? '#ffffff' : '#a8654a', r * 2 - 4, 1), p.dot(x + a + 2, y - 1, '#6e3a30', r * 2 - 4, 1);
        }
      }],
    ].filter(Boolean);
    let x = to;
    for (const [w, draw] of items) if (x - w - 6 >= from) (x -= w + 6), draw(Math.round(x));
    return lamps;
  }
  // The lift's engine room, with its lamp on
  function hut(p, x, floor, w) {
    const h = 40, y = floor - h;
    p.dot(x, y, INK, w, h), p.dot(x + 1, y + 3, '#5d4a78', w - 2, h - 3);
    for (let j = 0; j < h - 4; j += 4) for (let i = (j % 8) / 2; i < w - 4; i += 9) p.dot(x + 1 + i, y + 4 + j, '#6e5a8a', 7, 1);
    p.veil(x + 1, y + 3, w - 2, h - 3, '#3f3160', (a) => (a - 0.45) * 1.2);
    p.dot(x - 2, y, INK, w + 4, 4), p.dot(x - 1, y + 1, '#8a76a8', w + 2, 1), p.dot(x - 1, y + 2, '#54426e', w + 2, 1);
    const win = x + 7;
    p.dot(win, y + 10, INK, 13, 11), p.dot(win + 1, y + 11, '#ffd98a', 11, 9), p.dot(win + 1, y + 11, '#fff3c4', 11, 2), p.dot(win + 6, y + 11, INK, 1, 9), p.dot(win + 1, y + 15, INK, 11, 1);
    p.dot(x + w - 17, y + 16, INK, 11, h - 16), p.dot(x + w - 16, y + 17, '#2f7f8c', 9, h - 17), p.dot(x + w - 16, y + 17, '#5cb8bc', 9, 1), p.dot(x + w - 9, y + 27, '#ffd98a', 1, 2);
    p.dot(x + w - 14, y - 14, '#7280c4', 1, 14);
    for (const j of [0, 4, 8]) p.dot(x + w - 18 + j / 4, y - 13 + j, '#7280c4', 9 - j / 2, 1);
  }

  // ---------- the big letters ----------
  // Strokes inside a unit box; eleven bulbs sit along them, so the word holds one bulb for each star of the arcade.
  const GLYPHS = {
    A: { path: [[0, 1], [0, 0.36], [0.3, 0], [0.7, 0], [1, 0.36], [1, 1]], bar: [[0, 0.66], [1, 0.66]] },
    R: { path: [[0, 1], [0, 0], [0.7, 0], [1, 0.18], [1, 0.38], [0.7, 0.56], [0, 0.56]], bar: [[0.45, 0.56], [1, 1]], leg: true },
    C: { path: [[1, 0.2], [0.74, 0], [0.26, 0], [0, 0.22], [0, 0.78], [0.26, 1], [0.74, 1], [1, 0.8]] },
    D: { path: [[0, 0], [0.6, 0], [1, 0.28], [1, 0.72], [0.6, 1], [0, 1], [0, 0]] },
    E: { path: [[1, 0], [0, 0], [0, 1], [1, 1]], bar: [[0, 0.5], [0.8, 0.5]] },
  };
  const near = (x, y, [ax, ay], [bx, by]) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), u = Math.abs(x - ax - dx * t), v = Math.abs(y - ay - dy * t);
    return dx && dy ? Math.hypot(u, v) : Math.max(u, v); // straight strokes end square
  };
  function along(points, n, closed) {
    const part = points.slice(1).map((b, i) => Math.hypot(b[0] - points[i][0], b[1] - points[i][1])), whole = part.reduce((a, b) => a + b, 0);
    return Array.from({ length: n }, (_, i) => {
      let d = (whole * i) / (closed ? n : n - 1), k = 0;
      while (k < part.length - 1 && d > part[k]) d -= part[k++];
      const t = d / part[k];
      return [points[k][0] + (points[k + 1][0] - points[k][0]) * t, points[k][1] + (points[k + 1][1] - points[k][1]) * t];
    });
  }
  function letters(canvas, { w, h, word }) {
    const p = sheet(canvas, w, h), PAD = 7, gap = Math.max(3, Math.round(w / 52));
    const wide = Math.floor((w - PAD * 2 - gap * (word.length - 1)) / word.length), tall = h - PAD * 2 - 2, r = Math.max(4, Math.round(wide / 6));
    const x0 = Math.round((w - wide * word.length - gap * (word.length - 1)) / 2), bulbs = [], strokes = [];
    [...word].forEach((name, n) => {
      const g = GLYPHS[name], ox = x0 + n * (wide + gap) + r, oy = PAD + r, sx = wide - r * 2 - 1, sy = tall - r * 2 - 1;
      const at = (list) => list.map(([a, b]) => [ox + a * sx, oy + b * sy]), path = at(g.path), bar = g.bar && at(g.bar);
      for (const list of bar ? [path, bar] : [path]) list.slice(1).forEach((b, i) => strokes.push([list[i], b, n]));
      const spots = !bar ? along(path, 11, name === 'D') : [...(g.leg ? along(path, 10).slice(0, 9) : along(path, 9)), ...(g.leg ? along(bar, 3).slice(1) : along(bar, 4).slice(1, 3))];
      spots.forEach(([a, b]) => bulbs.push([Math.round(a), Math.round(b), n]));
    });
    const d = new Float32Array(w * h).fill(99);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [a, b] of strokes) if (Math.abs(x - a[0]) < wide * 1.2) d[y * w + x] = Math.min(d[y * w + x], near(x, y, a, b));
    const far = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 99 : d[y * w + x]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = far(x, y);
        if (v <= r - 1.4) p.dot(x, y, y < h * 0.36 + dither(x, y) * 6 ? '#e8354f' : y < h * 0.68 + dither(x, y) * 6 ? '#c9264a' : '#9c1b45');
        else if (v <= r) p.dot(x, y, y < h * 0.4 ? '#fff4ea' : '#ffd3cf'); // the neon tube round the edge
        else if (v <= r + 1) p.dot(x, y, '#ff5c78');
        else if (far(x - 1, y - 2) <= r + 1 || far(x, y - 1) <= r + 1) p.dot(x, y, '#3a0c30');
        else if ((1 - (v - r) / 7) * 0.62 > dither(x, y)) p.dot(x, y, '#ff3d6a30');
      }
    return { p, bulbs, big: r > 5 };
  }
  // Redrawn a few times a second: `lit` bulbs burn, the rest stay dull glass.
  function bulbs({ p, bulbs: list, big }, lit, time) {
    list.forEach(([x, y], i) => {
      // a lit bulb twinkles; now and then a spark runs along the dark ones
      const on = i < lit, hot = on ? (i * 7 + time) % 9 === 0 : (i - time * 2) % 88 === 0 || (i + 1 - time * 2) % 88 === 0;
      const ring = on ? '#ffab2e' : hot ? '#ff7a5a' : '#6a1236', glass = hot ? '#ffffff' : on ? '#ffe88a' : '#a03a58';
      if (big) p.dot(x - 1, y - 2, ring, 3, 5), p.dot(x - 2, y - 1, ring, 5, 3), p.dot(x - 1, y - 1, glass, 3, 3);
      else p.dot(x - 1, y - 1, ring, 3, 3), p.dot(x - 1, y, glass, 3, 1), p.dot(x, y - 1, glass, 1, 3);
      p.dot(x - 1, y - 1, on ? '#ffffff' : '#d88a9a');
    });
  }

  // ---------- rooms ----------
  const SLAB = 8, STAGE = 11; // the concrete under a room, and the depth of its floor
  const view = (p, img, x, y, w, h, fy = 0.5, dim = 0) => {
    p.dot(x, y, '#141a48', w, h);
    if (img?.naturalWidth) {
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k;
      p.c.imageSmoothingEnabled = true, (p.c.imageSmoothingQuality = 'high');
      p.c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * fy, sw, sh, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      p.c.imageSmoothingEnabled = false;
    }
    if (dim) (p.c.globalAlpha = dim), p.dot(x, y, INK, w, h), (p.c.globalAlpha = 1);
  };
  const bricks = (p, x, y, w, h, [base, up, down], bw = 12, bh = 6) => {
    p.dot(x, y, base, w, h);
    for (let j = 0; j < h; j += bh)
      for (let i = -(((j / bh) % 2) * bw) / 2; i < w; i += bw) {
        const a = Math.max(0, i), b = Math.min(w, i + bw - 1), v = hash(i + x, j + 3);
        if (v > 0.86) p.dot(x + a, y + j, up, b - a, Math.min(bh - 1, h - j));
        p.dot(x + a, y + j, up, b - a, 1);
        if (i + bw - 1 < w) p.dot(x + i + bw - 1, y + j, down, 1, Math.min(bh, h - j));
        if (j + bh - 1 < h) p.dot(x + a, y + j + bh - 1, down, b - a + 1, 1);
      }
  };
  const planks = (p, y, h, w, [a, b, c]) => {
    for (let j = 0; j < h; j++) p.dot(0, y + j, mix(b, a, j / h), w, 1);
    for (let x = -30, i = 0; x < w + 30; x += 17, i++) for (let j = 0; j < h; j++) p.dot(x + (x - w / 2) * 0.05 * j, y + j, c);
    p.dot(0, y, c, w, 1);
  };
  const hang = (p, x, y, n, colors, step = 9, drop = 5) => {
    for (let i = 0; i < n; i++) {
      const a = x + i * step, b = y + Math.sin(((i + 0.5) / n) * Math.PI) * drop, c = colors[i % colors.length];
      p.dot(a, b, '#e8e2f0', step, 1);
      for (let k = 0; k < 6; k++) p.dot(a + 1 + k / 2, b + 1 + k, k ? c : light(c, 0.4), step - 2 - k, 1);
    }
  };
  const rooms = {
    // 7F: an observation deck above the clouds
    space(p, w, F, H, img) {
      p.dot(0, 0, '#0d1236', w, F);
      view(p, img, 0, 8, w, F - 24, 0.3, 0.12);
      for (let x = 38; x < w - 10; x += 74) p.dot(x, 8, '#22306e', 4, F - 24), p.dot(x, 8, '#6f8ae4', 1, F - 24), p.dot(x + 4, 8, INK, 1, F - 24);
      p.dot(0, 0, '#1b2356', w, 7), p.dot(0, 7, '#6f8ae4', w, 1), p.dot(0, 5, '#0f1540', w, 1);
      for (let x = 14; x < w; x += 24) p.dot(x, 3, '#aef2ff', 8, 1), p.dot(x, 4, '#48b8e8', 8, 1);
      const y = F - 17;
      p.dot(0, y, '#6f8ae4', w, 1), p.dot(0, y + 1, '#2a3676', w, 2), p.dot(0, y + 3, '#1a2356', w, 14);
      for (let x = 4; x < w - 4; x += 5) if (hash(x, 5) > 0.45) p.dot(x, y + 6 + Math.floor(hash(x, 6) * 3) * 3, pick(['#ff6a5a', '#ffd053', '#5effc0', '#54deff', '#2c3a80'], hash(x, 7)), 2, 1);
      for (let j = F; j < H; j++) p.dot(0, j, mix('#141c4e', '#26327a', (j - F) / STAGE), w, 1);
      for (let x = -20; x < w + 20; x += 22) for (let j = 0; j < STAGE; j++) p.dot(x + (x - w / 2) * 0.05 * j, F + j, '#0f1540');
      p.dot(0, H - 1, '#54deff', w, 1), p.dot(0, H - 2, '#2a7ab4', w, 1);
    },
    // 6F: a garden terrace with the sky for a wall
    sky(p, w, F, H, img) {
      view(p, img, 0, 0, w, F, 0.35, 0.06);
      for (let x = 0; x < w; x += 28) p.dot(x, 0, '#8a5638', 9, 5), p.dot(x, 5, '#4a2a2c', 9, 1), p.dot(x, 0, '#b87a4c', 9, 1);
      p.dot(0, 4, '#6e4230', w, 3), p.dot(0, 7, '#3a2028', w, 1);
      for (let x = 0; x < w; x++) {
        const n = Math.floor((Math.sin(x / 7) + Math.sin(x / 17 + 2) + 1.3) * 4.4 * hash(x >> 1, 81));
        if (n > 0) p.dot(x, 7, pick(['#2f8a4c', '#4fb45a', '#247044'], hash(x, 82)), 1, n);
      }
      for (let x = 3; x < w; x += 25) p.dot(x, F - 21, '#f4fbff', 2, 21), p.dot(x + 2, F - 21, '#7fa8d4', 1, 21);
      for (const y of [F - 22, F - 12]) p.dot(0, y, '#ffffff', w, 1), p.dot(0, y + 1, '#b8d4f0', w, 1);
      for (let j = F; j < H; j++) p.dot(0, j, mix('#2f8f52', '#5cc25c', (j - F) / STAGE), w, 1);
      for (let x = 0; x < w; x++) p.dot(x, F - 1 - Math.floor(hash(x, 83) * 3), hash(x, 84) > 0.5 ? '#6fd267' : '#3fa455', 1, 3);
      for (let i = 0; i < w / 9; i++) p.dot(hash(i, 85) * w, F + 2 + hash(i, 86) * 7, pick(['#ffffff', '#ffe27a', '#ff9cc0', '#2f8f52', '#8be07a'], hash(i, 87)), 1 + (hash(i, 88) > 0.6), 1);
    },
    // 5F: a reading room for the puzzles
    puzzle(p, w, F, H) {
      p.dot(0, 0, '#2a1622', w, F);
      const covers = ['#a8403c', '#d08c38', '#3f7c62', '#365a96', '#70448a', '#c4ab7c', '#8c3a5c', '#4c8c9c'];
      for (let y = 9; y < F - 6; y += 21) {
        for (let x = 5; x < w - 5; ) {
          const bw = 2 + Math.floor(hash(x, y) * 4), bh = 11 + Math.floor(hash(x, y + 1) * 6), c = dark(pick(covers, hash(x, y + 2)), 0.18);
          if (hash(x, y + 3) > 0.1) p.dot(x, y + 17 - bh, c, bw, bh), p.dot(x, y + 17 - bh, light(c, 0.28), 1, bh), bw > 3 && p.dot(x + 1, y + 20 - bh, '#f2cf7a', bw - 2, 1);
          x += bw + (hash(x, y + 4) > 0.9 ? 6 : 0);
        }
        p.dot(0, y + 17, '#b06c3a', w, 1), p.dot(0, y + 18, '#7c4628', w, 2), p.dot(0, y + 20, '#1c0e18', w, 1);
      }
      for (let x = 60; x < w - 20; x += 86) p.dot(x, 6, '#7c4628', 4, F - 6), p.dot(x, 6, '#b06c3a', 1, F - 6), p.dot(x + 4, 6, '#1c0e18', 1, F - 6);
      p.dot(0, 0, '#5c3222', w, 5), p.dot(0, 5, '#b06c3a', w, 1), p.dot(0, 6, '#1c0e18', w, 1);
      for (let x = 34; x < w; x += 86) {
        p.dot(x + 5, 6, '#d8a850', 1, 5), p.dot(x + 1, 11, '#2f8a5c', 9, 3), p.dot(x, 13, '#1f6448', 11, 2), p.dot(x + 1, 15, '#fff3c0', 9, 1);
        p.veil(x - 24, 16, 59, 52, '#ffdf9a2e', (a, b) => (Math.abs(a - 0.5) < 0.08 + b * 0.42 ? 0.95 - b : 0));
      }
      for (let j = F; j < H; j++) p.dot(0, j, mix('#5c1c34', '#8a2c44', (j - F) / STAGE), w, 1);
      for (let x = 0; x < w; x += 12) p.dot(x + 5, F + 3, '#e0a850', 2, 1), p.dot(x + 4, F + 5, '#e0a850', 4, 1), p.dot(x + 5, F + 7, '#e0a850', 2, 1);
      p.dot(0, F, '#30101f', w, 1), p.dot(0, H - 1, '#e0a850', w, 1);
    },
    // 4F: a ring over the furnace
    brawl(p, w, F, H, img) {
      view(p, img, 0, 0, w, F, 0.62, 0.22);
      p.dot(0, 0, '#2a1a34', w, 8), p.dot(0, 8, INK, w, 1), p.dot(0, 0, '#5c3c5c', w, 1);
      for (let x = -8; x < w; x += 16) for (let j = 0; j < 4; j++) p.dot(x + j, 3 + j, '#ffc23c', 8, 1);
      for (let x = 30; x < w; x += 97) for (let y = 9; y < 40; y += 5) p.dot(x, y, '#8a7a94', 2, 3), p.dot(x + 1, y + 3, '#4c4058', 1, 2);
      [['#f0413c', '#8c1c34'], ['#f4eef8', '#9a90b4'], ['#3f8cf4', '#1f4490']].forEach(([a, b], i) => {
        const y = F - 37 + i * 11;
        for (let x = 0; x < w; x++) p.dot(x, y + Math.sin((x / w) * Math.PI) * 2, a, 1, 2), p.dot(x, y + 2 + Math.sin((x / w) * Math.PI) * 2, b);
      });
      for (const x of [0, w - 8]) p.dot(x, F - 43, INK, 8, 43), p.dot(x + 1, F - 42, x ? '#3f8cf4' : '#f0413c', 6, 41), p.dot(x + 1, F - 42, x ? '#8cc0ff' : '#ff8a7a', 2, 41);
      for (let j = F; j < H - 4; j++) p.dot(0, j, mix('#39406e', '#56609a', (j - F) / 7), w, 1);
      p.dot(0, F, '#23284c', w, 1), p.dot(0, H - 4, INK, w, 4);
      for (let x = -4; x < w; x += 12) for (let j = 0; j < 3; j++) p.dot(x + 2 - j, H - 3 + j, '#ffc23c', 6, 1);
    },
    // 3F: the beach came inside
    sport(p, w, F, H, img) {
      view(p, img, 0, 0, w, F + 2, 0.78);
      p.dot(0, 0, '#ffffff', w, 2), p.dot(0, 2, '#ff8a5c', w, 2), p.dot(0, 4, '#7a3450', w, 1);
      for (let x = 0; x < w; x += 104) hang(p, x, 5, 12, ['#ff5a5a', '#ffd23c', '#3cc4e8', '#ffffff', '#7adf7a'], 9, 7);
      for (let j = F; j < H; j++) p.dot(0, j, mix('#e8b872', '#ffe2a4', (j - F) / STAGE), w, 1);
      for (let x = 0; x < w; x++) p.dot(x, F + Math.round(Math.sin(x / 9) * 1.2), '#fff3cc');
      for (let i = 0; i < w / 5; i++) p.dot(hash(i, 91) * w, F + 3 + hash(i, 92) * 7, hash(i, 93) > 0.4 ? '#d8a462' : '#fff6da', 1 + (hash(i, 94) > 0.7) * 2, 1);
      for (const [x, c] of [[w * 0.08, '#ff9cb0'], [w * 0.62, '#ffffff'], [w * 0.93, '#ffb45c']]) p.dot(x, F + 5, c, 3, 2), p.dot(x + 1, F + 4, light(c, 0.5), 1, 1);
    },
    // 2F: a sea fort at dusk
    cannon(p, w, F, H) {
      bricks(p, 0, 0, w, F, ['#434a78', '#5a6296', '#2c3058'], 15, 7);
      const n = Math.max(2, Math.round(w / 96)), aw = 52;
      for (let i = 0; i < n; i++) {
        const x = Math.round((w * (i + 0.5)) / n - aw / 2), y = 12, h = F - 40;
        for (let j = -3; j < h + 3; j++) {
          const inset = j < 14 ? Math.round(26 - Math.sqrt(Math.max(0, 26 * 26 - (26 - (j + 3) * 1.5) ** 2))) * (j < 14) : 0;
          p.dot(x - 3 + Math.max(0, inset), y + j, '#8a90c0', aw + 6 - Math.max(0, inset) * 2, 1);
        }
        for (let j = 0; j < h; j++) {
          const inset = Math.max(0, Math.round(26 - Math.sqrt(Math.max(0, 26 * 26 - (26 - j * 1.6) ** 2)))) * (j < 17), sea = h * 0.62;
          for (let k = inset; k < aw - inset; k++) {
            const t = j < sea ? (j / sea) * 5 : 0, c = j < sea ? ['#2a2470', '#5a3488', '#9a4888', '#dc6a74', '#ff9a5c', '#ffd27a'][Math.min(5, Math.floor(t + dither(x + k, j)))] : ['#ffb86a', '#4a6cb0', '#2a5a98', '#1d4680', '#163668'][Math.min(4, Math.floor(((j - sea) / (h - sea)) * 4 + dither(x + k, j)))];
            p.dot(x + k, y + j, c);
          }
          if (j > sea && hash(j, i) > 0.35) p.dot(x + 8 + hash(j, i + 3) * 30, y + j, '#ffd9a0', 3 + hash(j, 4) * 5, 1);
        }
        put(p, 'pirates', x + 6 + ((i * 11) % 17), y + h * 0.62 + 27);
        p.dot(x - 5, y + h, '#8a90c0', aw + 10, 3), p.dot(x - 5, y + h + 3, '#2c3058', aw + 10, 1);
      }
      for (let i = 0; i <= n; i++) {
        const x = Math.max(3, Math.min(w - 13, Math.round((w * i) / n - 5))), c = i % 2 ? '#d43a48' : '#2f63d8';
        p.dot(x - 1, 9, '#e8b850', 12, 2);
        for (let j = 0; j < 26; j++) j < 21 ? p.dot(x, 11 + j, j % 21 < 1 ? light(c, 0.4) : c, 10, 1) : (p.dot(x, 11 + j, c, 26 - j, 1), p.dot(x + 10 - (26 - j), 11 + j, c, 26 - j, 1));
        p.dot(x + 3, 17, '#ffd86a', 4, 4), p.dot(x + 4, 16, '#ffd86a', 2, 6);
      }
      p.dot(0, 0, '#2c3058', w, 5), p.dot(0, 5, '#8a90c0', w, 1), p.dot(0, 6, '#1d2044', w, 1);
      planks(p, F, STAGE, w, ['#a86c40', '#6e4030', '#4a2824']);
      p.dot(0, H - 1, '#d89a5c', w, 1);
    },
    // 1F: a garage with its shutter up
    garage(p, w, F, H) {
      p.dot(0, 0, '#39405e', w, F);
      for (let x = 0; x < w; x += 46) p.dot(x, 0, '#2c3250', 1, F);
      const a = 16, b = w - 16, y = 17;
      p.blend(a, y, b - a, F - y - 10, ['#0c1040', '#1a1658', '#3a1c70', '#74287c']);
      for (let x = a, i = 0; x < b; i++) {
        const bw = Math.min(b - x, 14 + Math.floor(hash(i, 101) * 18)), top = y + 6 + Math.floor(hash(i, 102) * 34);
        p.dot(x, top, '#0e1138', bw, F - 10 - top), p.dot(x, top, '#242a6c', bw, 1);
        for (let d = top + 4; d < F - 16; d += 5) for (let k = x + 2; k < x + bw - 2; k += 4) if (hash(k, d) > 0.55) p.dot(k, d, pick(['#ffcf7a', '#6fe0ff', '#ff8ac8', '#3a3f8c'], hash(d, k)), 2, 2);
        if (hash(i, 103) > 0.5) {
          const c = pick(['#ff4fa0', '#3fe0ff', '#ffb84a', '#8dff7a'], hash(i, 104)), sx = x + bw / 2 - 2, sy = top + 6;
          p.dot(sx - 1, sy - 1, INK, 7, 23), p.dot(sx, sy, c, 5, 21);
          for (let d = 0; d < 4; d++) p.dot(sx + 1, sy + 2 + d * 5, '#ffffff', 3, 3), p.dot(sx + 2, sy + 3 + d * 5, c);
        }
        x += bw;
      }
      p.blend(a, F - 10, b - a, 10, ['#4a2468', '#1c1c4c', '#12143c']);
      for (let i = 0; i < w / 7; i++) p.dot(a + hash(i, 105) * (b - a - 6), F - 9 + hash(i, 106) * 8, pick(['#ff4fa0', '#3fe0ff', '#ffcf7a'], hash(i, 107)), 2 + hash(i, 108) * 5, 1);
      for (let i = 0; i < w / 5; i++) { const x = a + hash(i, 109) * (b - a - 3), d = y + hash(i, 110) * (F - y - 16); p.dot(x, d, '#9ab4ff50', 1, 5); }
      p.dot(a - 4, y - 2, INK, b - a + 8, 1);
      for (let j = 8; j < y - 1; j++) p.dot(a - 4, j, ['#8c96bc', '#6a7399', '#525a80'][j % 3], b - a + 8, 1);
      for (const x of [a - 5, b]) for (let j = 8; j < F; j++) p.dot(x, j, (x + j) % 12 < 6 ? '#ffc23c' : '#1c1a34', 5, 1);
      p.dot(0, 0, '#525a80', w, 5), p.dot(0, 5, INK, w, 1);
      for (let x = 30; x < w; x += 60) p.dot(x, 5, '#20243c', 26, 2), p.dot(x + 1, 7, '#ffffff', 24, 1);
      for (let j = 0; j < STAGE; j++) for (let x = 0; x < w; x++) { const s = 1 + j * 0.05, u = Math.floor(((x - w / 2) / s + 4000) / 12), v = j < 3 ? 0 : j < 6 ? 1 : 2; p.dot(x, F + j, (u + v) % 2 ? mix('#b8c0dc', '#e8ecfa', j / STAGE) : mix('#1c1f3a', '#30365c', j / STAGE)); }
      p.dot(0, F, INK, w, 1);
    },
    // B1: a cell behind the first machine, a mine behind the second, a school corridor behind the third
    escape(p, w, F, H, img, cabs) {
      bricks(p, 0, 0, w, F, ['#2b2949', '#3b3963', '#1a182f'], 13, 6);
      const [jail, mine, school] = cabs, wide = school.y - jail.y < 9, left = wide ? 0 : jail.y + 6, span = (c) => (wide ? [c.x - 6, c.w + 12] : [c.x - 3, c.w + 6]);
      // cell
      const cw = wide ? jail.x + jail.w + 14 : w, ch = wide ? F : jail.y;
      p.dot(4, 10, '#0c0c22', cw - 4, ch - 10);
      p.dot(cw - 38, 20, '#1a2a6c', 26, 18), p.dot(cw - 23, 24, '#fff6d0', 7, 7), p.dot(cw - 38, 20, '#5a5e84', 26, 1), p.dot(cw - 38, 38, '#5a5e84', 26, 1);
      p.veil(cw - 60, 38, 70, ch - 44, '#8fa8ff30', (a, b) => (Math.abs(a - 0.62 + b * 0.25) < 0.17 + b * 0.18 ? 0.8 : 0));
      for (let x = 6; x < cw; x += 9) p.dot(x, 10, '#7c82a8', 2, ch - 10), p.dot(x, 10, '#b4bade', 1, ch - 10), p.dot(x + 2, 10, INK, 1, ch - 10);
      for (const y of [34, ch - 38]) p.dot(4, y, '#9298bc', cw - 4, 2), p.dot(4, y + 2, INK, cw - 4, 1);
      p.dot(cw, 8, '#1a182f', 3, ch - 8), p.dot(cw, 8, '#5a5e84', 1, ch - 8);
      // gallery held up by timber
      const [mx, mw] = span(mine);
      for (let y = left + 8; y < F; y++) for (let x = Math.max(4, mx); x < mx + mw; x++) { const v = hash(x >> 2, y >> 2) * 0.6 + hash(x >> 1, y >> 1) * 0.4 + ((x - mx) / mw - 0.5) ** 2 * 1.4; p.dot(x, y, v > 0.82 ? '#5a4258' : v > 0.55 ? '#40304a' : v > 0.3 ? '#2a2038' : '#170f24'); }
      for (const x of [mx, mx + mw - 7]) p.dot(x, left + 10, '#8a5434', 7, F - left - 10), p.dot(x, left + 10, '#c07c48', 2, F - left - 10), p.dot(x + 7, left + 10, '#1a1020', 1, F - left - 10);
      p.dot(mx - 3, left + 9, '#a86840', mw + 6, 7), p.dot(mx - 3, left + 9, '#d09058', mw + 6, 1), p.dot(mx - 3, left + 16, '#1a1020', mw + 6, 1);
      p.dot(mx + mw / 2, left + 16, '#8a90b8', 1, 6), p.dot(mx + mw / 2 - 3, left + 22, '#ffd98a', 7, 5), p.dot(mx + mw / 2 - 2, left + 23, '#fff6d0', 5, 3), p.veil(mx + mw / 2 - 26, left + 16, 53, 40, '#ffcf7a30', (a, b) => 0.8 - Math.hypot(a - 0.5, b - 0.25) * 1.7);
      // lockers
      const [sx, sw] = span(school);
      for (let x = sx; x < Math.min(w - 6, sx + sw); x += 17) p.dot(x, left + 14, INK, 17, F - left - 14), p.dot(x + 1, left + 15, '#2a4a78', 15, F - left - 15), p.dot(x + 1, left + 15, '#4f7cb0', 1, F - left - 15), p.dot(x + 1, left + 15, '#3b629a', 15, 1), [0, 3, 6].forEach((k) => p.dot(x + 5, left + 21 + k, '#16294c', 7, 1)), p.dot(x + 12, F - 50, '#c0c8e0', 1, 5);
      p.dot(0, 0, '#171528', w, 6), p.dot(0, 3, '#5a5e84', w, 3), p.dot(0, 3, '#8a90b8', w, 1), p.dot(0, 6, INK, w, 1);
      for (let x = 24; x < w; x += 70) p.dot(x, 2, '#747aa0', 4, 5), p.dot(x, 2, '#b4bade', 1, 5);
      for (let j = F; j < H; j++) p.dot(0, j, mix('#1a1830', '#343156', (j - F) / STAGE), w, 1);
      for (let i = 0; i < w / 40; i++) { const x = hash(i, 121) * w, r = 8 + hash(i, 122) * 9; p.disc(x, F + 6, r, '#223a6a', 2.4), p.dot(x - r * 0.5, F + 5, '#7fa8e8', r * 0.7, 1); }
      p.dot(0, F, INK, w, 1);
    },
  };
  const LEDGE = { space: ['#141c4e', '#26327a', '#54deff'], sky: ['#2f8f52', '#5cc25c', '#b87a4c'], puzzle: ['#5c1c34', '#8a2c44', '#e0a850'], brawl: ['#39406e', '#56609a', '#ffc23c'], sport: ['#e8b872', '#ffe2a4', '#c88a50'], cannon: ['#6e4030', '#a86c40', '#d89a5c'], garage: ['#30365c', '#5a628c', '#ffc23c'], escape: ['#1a1830', '#343156', '#7c82a8'] };
  // `cabs`: where the machines stand and what colour they throw on the floor. Some stand on a ledge half way up.
  function room(canvas, kind, { w, h, img, cabs, ground = 0 }) {
    const p = sheet(canvas, w, h), H = h - SLAB, F = H - STAGE, low = Math.max(...cabs.map((c) => c.y));
    rooms[kind](p, w, F, H, img, cabs);
    for (const y of new Set(cabs.map((c) => c.y).filter((y) => y < low - 9))) {
      const [a, b, lip] = LEDGE[kind];
      for (let j = 0; j < 10; j++) p.dot(0, y - 6 + j, mix(a, b, j / 10), w, 1);
      p.dot(0, y - 7, INK, w, 1), p.dot(0, y + 4, lip, w, 1), p.dot(0, y + 5, dark(lip, 0.45), w, 2), p.dot(0, y + 7, INK, w, 1);
      p.veil(0, y + 8, w, 10, '#06051a90', (u, v) => (1 - v) * 0.9);
    }
    for (const { x, y, w: cw, a } of cabs) {
      p.veil(x - 3, y - 8, cw + 8, STAGE - 2, '#05041699', (u, v) => 1.1 - Math.abs(u - 0.5) * 1.1 - v * 0.5);
      p.veil(x + 3, y - 2, cw - 6, 6, a + '66', (u, v) => 0.95 - Math.abs(u - 0.5) * 1.5 - v * 0.25);
    }
    // corners fall into shade
    p.veil(0, 0, w, 26, '#06051a70', (u, v) => (1 - v) * 0.7 - 0.06);
    for (const [x, turn] of [[0, 0], [w - 14, 1]]) p.veil(x, 0, 14, F, '#06051a80', (u) => (turn ? u : 1 - u) * 0.8 - 0.1);
    // cut through walls and slab, as in a doll's house
    p.dot(0, H, '#ffeccb', w, 1), p.dot(0, H + 1, '#d9b48e', w, 3), p.dot(0, H + 4, '#a67c6c', w, 3), p.dot(0, h - 1, '#3d2440', w, 1);
    for (let x = 9; x < w; x += 31) p.dot(x, H + 2, '#c29a7c', 9, 1), p.dot(x + 14, H + 5, '#8c6460', 6, 1);
    for (const x of [0, w - 4]) p.dot(x, 0, '#a67c6c', 4, H), p.dot(x, 0, '#ffeccb', 1, H), p.dot(x + 1, 0, '#d9b48e', 2, H), p.dot(x + 3, 0, '#3d2440', 1, H);
    if (ground) p.dot(0, 0, '#3d2440', w, 1);
    return p;
  }

  // ---------- the lift shaft ----------
  const DIGITS = { 1: ['.##.', '###.', '.##.', '.##.', '.##.', '.##.', '####'], 2: ['###.', '..##', '..##', '.##.', '##..', '##..', '####'], 3: ['###.', '..##', '..##', '.##.', '..##', '..##', '###.'], 4: ['..##', '.###', '####', '#.##', '####', '..##', '..##'], 5: ['####', '##..', '###.', '..##', '..##', '..##', '###.'], 6: ['.###', '##..', '##..', '###.', '##.#', '##.#', '.##.'], 7: ['####', '..##', '..##', '.##.', '.##.', '##..', '##..'], F: ['####', '##..', '##..', '###.', '##..', '##..', '##..'], B: ['###.', '##.#', '##.#', '###.', '##.#', '##.#', '###.'] };
  function shaft(canvas, { w, h, stops, names }) {
    const p = sheet(canvas, w, h);
    for (let x = 0; x < w; x++) p.dot(x, 0, mix('#1c1a3c', '#2a2850', 1 - Math.abs(x / w - 0.5) * 2), 1, h);
    for (let y = 0; y < h; y += 19) p.dot(4, y, '#15132e', w - 8, 1);
    for (let i = 0; i < h / 9; i++) p.dot(5 + hash(i, 131) * (w - 12), hash(i, 132) * h, hash(i, 133) > 0.5 ? '#35325e' : '#15132e', 2 + hash(i, 134) * 3, 1);
    for (const x of [6, w - 8]) p.dot(x, 0, '#6d76ac', 2, h), p.dot(x, 0, '#a4aede', 1, h);
    for (let y = 6; y < h; y += 12) for (const x of [5, w - 9]) p.dot(x, y, '#3f4678', 4, 1);
    for (const x of [w / 2 - 3, w / 2 + 2]) p.dot(x, 0, '#0d0c22', 1, h), p.dot(x - 1, 0, '#565c8c', 1, h);
    for (const y of stops) p.dot(4, y - SLAB, '#d9b48e', w - 4, 1), p.dot(4, y - SLAB + 1, '#6b4a58', w - 4, SLAB - 2), p.dot(4, y - 1, '#1c1230', w - 4, 1);
    // the number of each floor on a plate between the rails
    names.forEach((name, i) => {
      const x = Math.round(w / 2 - 14), y = stops[i] - SLAB - 34;
      p.dot(x - 1, y - 1, INK, 30, 24), p.dot(x, y, '#565c8c', 28, 22), p.dot(x + 1, y + 1, '#171536', 26, 20), p.dot(x + 1, y + 1, '#24214e', 26, 1);
      [...name].forEach((ch, n) => DIGITS[ch].forEach((r, j) => [...r].forEach((v, m) => v === '#' && p.dot(x + 5 + (n * 5 + m) * 2, y + 4 + j * 2, j < 3 ? '#ffe08a' : '#ffc23c', 2, 2))));
    });
    p.dot(0, 0, '#ffeccb', 1, h), p.dot(1, 0, '#d9b48e', 2, h), p.dot(3, 0, '#3d2440', 1, h);
    return p;
  }

  // ---------- the machines ----------
  const STAR = ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.###.###.', '.#.....#.'];
  // Measured by the page: `top` marquee height, `tube` the screen, `deck` the control panel.
  function cabinet(canvas, { w, h, a, top, tube, deck, two, stars, coin, on }) {
    const p = sheet(canvas, w, h), { dot } = p;
    const side = mix(a, '#1a1648', 0.66), front = mix(a, '#14123a', 0.8), rim = mix(a, '#ffffff', 0.18);
    // body
    dot(2, top - 2, INK, w - 4, h - top + 1);
    dot(3, top, side, w - 6, h - top - 3), dot(4, top, rim, 1, h - top - 3), dot(w - 5, top, mix(a, INK, 0.35), 1, h - top - 3), dot(w - 4, top, dark(side, 0.45), 1, h - top - 3);
    // screen and its hood
    dot(6, top, '#070716', w - 12, deck.y - top), dot(6, top, '#191a38', w - 12, 1);
    for (let x = tube.x + 2; x < tube.x + tube.w - 2; x += 3) dot(x, top + 2, '#2a2c56', 1, 1);
    dot(tube.x - 1, tube.y - 1, '#23264e', tube.w + 2, tube.h + 2), dot(tube.x - 1, tube.y + tube.h, '#4a5290', tube.w + 2, 1);
    dot(tube.x, tube.y, '#000008', tube.w, tube.h);
    // marquee
    dot(1, 0, INK, w - 2, top), dot(0, 1, INK, w, top - 2);
    dot(1, 1, mix(a, '#ffffff', on ? 0.62 : 0.32), w - 2, top - 3), dot(1, top - 2, mix(a, INK, 0.45), w - 2, 1);
    for (let y = 2; y < top - 3; y++) dot(2, y, mix(on ? mix(a, '#ffffff', 0.12) : mix(a, '#2a0f4c', 0.5), on ? mix(a, '#4a1060', 0.32) : mix(a, '#0e0a34', 0.78), (y - 2) / (top - 5)), w - 4, 1);
    dot(2, 2, on ? '#ffffff' : mix(a, '#ffffff', 0.12), w - 4, 1);
    // control panel: narrower at the back, a lip at the front
    const { y: dy, h: dh } = deck, lip = 3;
    for (let j = 0; j < dh; j++) {
      const inset = Math.max(0, Math.round(3 - (j / (dh - lip)) * 3)), body = j >= dh - lip;
      dot(inset, dy + j, INK, w - inset * 2, 1);
      dot(inset + 1, dy + j, body ? (j === dh - 1 ? INK : j === dh - lip ? light(a, 0.25) : mix(a, INK, 0.3)) : mix('#23264c', '#434a80', j / (dh - lip)), w - inset * 2 - 2, 1);
    }
    dot(4, dy, '#5b64a0', w - 8, 1);
    p.veil(tube.x, dy + 1, tube.w, dh - lip - 1, a + '55', (u, v) => 0.7 - Math.abs(u - 0.5) - v * 0.4); // glow of the screen
    const cy = dy + Math.round((dh - lip) / 2), small = w < 96, tight = small || (two && w < 124);
    const stick = (x, c) => {
      dot(x, cy + 1, INK, 7, 2), dot(x + 1, cy, '#14152e', 5, 1), dot(x + 3, cy - 3, '#aab0d4', 1, 4);
      dot(x + 1, cy - 7, INK, 5, 5), dot(x + 2, cy - 8, INK, 3, 7), dot(x + 2, cy - 7, c, 3, 5), dot(x + 1, cy - 6, c, 5, 3), dot(x + 2, cy - 6, light(c, 0.65), 1, 1);
    };
    const button = (x, y, c) => (dot(x, y + 1, INK, 5, 2), dot(x + 1, y - 1, c, 3, 3), dot(x, y, c, 5, 1), dot(x + 1, y - 1, light(c, 0.6), 2, 1));
    const set = (x, c, d) => (stick(x, c), button(x + 10, cy + 1, d), tight || button(x + 16, cy - 1, light(d, 0.35)));
    set(7, '#ff4f5e', a);
    if (two) set(small ? 25 : tight ? 28 : 33, '#4aa0ff', '#ffe27a');
    // three lamps, one for each star
    const sx = w - (small ? 41 : 47), gap = small ? 11 : 12;
    for (let i = 0; i < 3; i++) {
      const lit = stars & (1 << i), x = sx + i * gap, y = cy - 4, star = (dy, color) => STAR.forEach((r, j) => [...r].forEach((k, n) => k === '#' && dot(x + n, y + j + dy, typeof color === 'string' ? color : color(j))));
      if (lit) p.veil(x - 3, y - 3, 15, 15, '#ffd05355', (u, v) => 0.95 - Math.hypot(u - 0.5, v - 0.5) * 1.8), star(1, '#7a3a1c'), star(0, (j) => (j < 4 ? '#fff0a0' : '#ffc83a')), dot(x + 4, y, '#ffffff', 1, 3);
      else star(1, '#6a74b4'), star(0, '#181b3e'); // an empty socket, cut into the panel
    }
    // somebody's coins on the glass: this seat is taken
    if (coin) for (let i = 0; i < 2; i++) dot(tube.x + 3 + i * 7, dy - 2, INK, 6, 3), dot(tube.x + 4 + i * 7, dy - 2, '#e8ecf8', 4, 1), dot(tube.x + 4 + i * 7, dy - 1, '#9aa2c4', 4, 1);
    // below: vents, coin slots, feet
    const low = dy + dh;
    dot(6, low, dark(front, 0.35), w - 12, 1), dot(6, low + 1, front, w - 12, h - low - 7);
    dot(4, h - 6, dark(front, 0.5), w - 8, 3), dot(4, h - 6, '#0d0c26', w - 8, 1);
    for (let x = 12; x < w - 12; x += 4) dot(x, h - 4, '#0d0c26', 2, 1);
    dot(3, h - 3, INK, 8, 3), dot(w - 11, h - 3, INK, 8, 3), dot(4, h - 3, '#3a3f6c', 6, 1), dot(w - 10, h - 3, '#3a3f6c', 6, 1);
    return p;
  }

  // ---------- the capsule machine ----------
  const BALLS = ['#ff5a6a', '#ffc83a', '#4ad0ff', '#7ae06a', '#c07aff', '#ff9a4a'];
  const capsule = (p, x, y, c, r = 4) => {
    p.disc(x + 0.5, y + 0.5, r + 1, INK), p.disc(x + 0.5, y + 0.5, r, '#f4f0ff');
    for (let j = 0; j <= r; j++) { const half = Math.sqrt(r * r - j * j); p.dot(x + 0.5 - half, y + 0.5 + j, c, half * 2, 1); }
    p.dot(x - r / 2, y - r / 2, '#ffffff', 2, 1);
  };
  // x: 0..1 along the rail, drop: 0..1 down into the pile, held: colour of the ball in its claw, shut: jaws closed
  function crane(canvas, { x = 0.5, drop = 0, held = null, shut = false, blink = 0, falling = null }) {
    const w = 56, h = 84, p = sheet(canvas, w, h), red = '#e23a54';
    p.dot(1, 0, INK, w - 2, 15), p.dot(0, 1, INK, w, 13), p.dot(1, 1, '#ffd053', w - 2, 13), p.dot(2, 2, '#c8204c', w - 4, 11), p.dot(2, 2, '#ff6a80', w - 4, 1);
    for (let i = 0; i < 9; i++) p.dot(4 + i * 6, 1, (i + blink) % 2 ? '#ffffff' : '#ffab2e', 2, 1), p.dot(4 + i * 6, 13, (i + blink) % 2 ? '#ffab2e' : '#ffffff', 2, 1);
    p.dot(1, 14, INK, w - 2, 68);
    p.dot(2, 15, red, w - 4, 66), p.dot(2, 15, '#ff8a96', 1, 66), p.dot(w - 4, 15, '#8c1c40', 2, 66);
    p.blend(6, 17, w - 12, 35, ['#1b2a6c', '#2c54a0', '#4a90c8']);
    p.dot(6, 17, '#0c1238', w - 12, 2), p.dot(6, 19, '#8f9ac8', w - 12, 1);
    // the pile, with the chute at the left
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - (r === 2 ? 2 : 0); i++) capsule(p, 18 + i * 6.2 + (r % 2) * 3 + (r === 2 ? 6 : 0), 48 - r * 5, BALLS[(i * 5 + r * 2) % 6], 3);
    p.dot(6, 40, '#0c1238', 8, 12), p.dot(13, 38, '#ff8a96', 1, 14), p.dot(14, 38, INK, 1, 14);
    // the claw
    const cx = Math.round(12 + x * 30), cy = Math.round(22 + drop * 15);
    p.dot(cx - 4, 18, '#5c6494', 9, 3), p.dot(cx, 21, '#dfe4f8', 1, cy - 21);
    p.dot(cx - 3, cy, INK, 7, 4), p.dot(cx - 2, cy, '#ffc23c', 5, 3), p.dot(cx - 2, cy, '#fff0b0', 5, 1);
    if (held) capsule(p, cx, cy + 8, held, 3);
    const s = shut ? 3 : 5;
    for (const k of [-1, 1]) p.line(cx + k * 2, cy + 3, cx + k * s, cy + 6, '#e8ecfa'), p.line(cx + k * s, cy + 6, cx + k * (shut ? 2 : 4), cy + 11, '#aab2d8');
    // glass
    p.line(43, 22, 34, 40, '#ffffff66'), p.line(46, 24, 38, 40, '#ffffff33');
    p.dot(5, 16, INK, w - 10, 1), p.dot(5, 52, INK, w - 10, 1), p.dot(5, 16, INK, 1, 37), p.dot(w - 6, 16, INK, 1, 37);
    // shelf with a stick and a button, coin slot, door
    p.dot(1, 53, INK, w - 2, 9), p.dot(2, 54, '#ffd053', w - 4, 5), p.dot(2, 54, '#fff0b0', w - 4, 1), p.dot(2, 59, '#b86a1c', w - 4, 2);
    p.dot(30, 55, INK, 7, 3), p.dot(33, 51, '#aab0d4', 1, 5), p.dot(31, 47, INK, 5, 5), p.dot(32, 47, '#4ad0ff', 3, 4), p.dot(31, 48, '#4ad0ff', 5, 2), p.dot(32, 48, '#ffffff');
    p.dot(42, 55, INK, 7, 3), p.dot(43, 54, blink % 2 ? '#ffffff' : '#ff5a6a', 5, 3);
    p.dot(6, 64, INK, 20, 15), p.dot(7, 65, '#2a0c24', 18, 13), p.dot(7, 65, '#ff8a96', 18, 2);
    if (falling) capsule(p, 16, 73, falling, 4);
    p.dot(36, 65, INK, 11, 13), p.dot(37, 66, '#c8ccdf', 9, 11), p.dot(41, 68, INK, 1, 5), p.dot(38, 74, '#ff5a6a', 3, 2);
    p.dot(4, 81, INK, 9, 3), p.dot(w - 13, 81, INK, 9, 3);
    return p;
  }

  window.HomeArt = { CAST, stage, town, relics, tapes, roof, letters, bulbs, room, shaft, cabinet, crane, put, BALLS, SLAB, STAGE, mix };
})();
