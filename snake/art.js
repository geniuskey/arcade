'use strict';
// Every sprite is drawn here as facets, then turned and sampled to pixels. The serpent matches the arcade cover.
(() => {
  const TAU = Math.PI * 2;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(x, y, dx, dy)) };
  };
  const poly = (c, color, ...p) => {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.fill();
  };
  const oval = (c, color, x, y, rx, ry = rx, a = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, a, 0, TAU);
    c.fill();
  };
  const line = (c, color, w, ...p) => {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.stroke();
  };
  // Samples a drawing at n angles. Hard edges, and an outline one pixel wide.
  const FINE = 4;
  function turned(size, n, draw, { rim = '#04140c', zoom = 1 } = {}) {
    const big = paper(size * FINE, size * FINE),
      half = (size * FINE) / 2;
    big.c.translate(half, half);
    big.c.scale(FINE * zoom, FINE * zoom);
    draw(big.c);
    const from = big.c.getImageData(0, 0, size * FINE, size * FINE).data;
    const ink = [1, 3, 5].map((i) => parseInt(rim.slice(i, i + 2), 16));
    return Array.from({ length: n }, (_, k) => {
      const a = (k / n) * TAU,
        cos = Math.cos(a),
        sin = Math.sin(a),
        p = paper(size, size),
        img = p.c.createImageData(size, size),
        d = img.data;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const u = x + 0.5 - size / 2,
            v = y + 0.5 - size / 2,
            sx = Math.floor((u * cos + v * sin) * FINE + half),
            sy = Math.floor((v * cos - u * sin) * FINE + half);
          if (sx < 0 || sy < 0 || sx >= size * FINE || sy >= size * FINE) continue;
          const i = (sy * size * FINE + sx) * 4,
            o = (y * size + x) * 4;
          if (from[i + 3] < 128) continue;
          d[o] = from[i];
          d[o + 1] = from[i + 1];
          d[o + 2] = from[i + 2];
          d[o + 3] = 255;
        }
      const full = (x, y) => x >= 0 && y >= 0 && x < size && y < size && d[(y * size + x) * 4 + 3] === 255;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const o = (y * size + x) * 4;
          if (!d[o + 3] && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1))) (d[o] = ink[0]), (d[o + 1] = ink[1]), (d[o + 2] = ink[2]), (d[o + 3] = 254);
        }
      p.c.putImageData(img, 0, 0);
      return p.canvas;
    });
  }

  // edge, light, middle, dark
  const skins = {
    '': ['#c8ff4a', '#6be32a', '#2fae22', '#12701f'],
    spark: ['#ffe27a', '#ffa03a', '#f0621e', '#9c2a10'],
    shield: ['#d6fbff', '#6fd4ff', '#2f8df0', '#1a489c'],
    thorn: ['#ffb8c8', '#ff5a7c', '#d02650', '#7a1038'],
    wing: ['#ffffff', '#dfe6ff', '#a8b4ec', '#6a70b4'],
    bell: ['#fffbc0', '#ffe04a', '#e0a81c', '#8c5c0c'],
    red: ['#ff9a6a', '#f04a3a', '#b41e34', '#5e0c26'],
    void: ['#a88aff', '#4a3a8c', '#2a1f5c', '#140d34'],
  };

  // ---------- the serpent, looking to the right ----------
  const draw = {
    scale(c, skin, kind = '', r = 5.4) {
      const [e, l, m, d] = skins[skin];
      if (kind === 'thorn') for (const s of [-1, 1]) poly(c, e, -3, s * r, 3, s * r, -1, s * (r + 4));
      if (kind === 'wing') for (const s of [-1, 1]) poly(c, e, 3, s * (r - 1), -2, s * (r + 4.5), -6, s * (r + 3), -4, s * (r - 1));
      poly(c, d, -r, -r + 1.5, -r + 1.5, -r, r - 1.5, -r, r, -r + 1.5, r, r - 1.5, r - 1.5, r, -r + 1.5, r, -r, r - 1.5);
      poly(c, m, -r + 0.8, -r + 1.7, r - 0.8, -r + 1.7, r - 0.8, r - 1.7, -r + 0.8, r - 1.7);
      poly(c, l, -r + 1.6, -2.6, r - 1, -2.6, r - 1, 2.6, -r + 1.6, 2.6);
      line(c, e, 1, r - 0.9, -r + 1.4, r - 0.9, r - 1.4);
      line(c, e, 0.9, -r + 1.2, -r + 1.1, r - 1.2, -r + 1.1);
      if (kind === 'spark') poly(c, '#fff6c0', 2.4, 0, -1, -2, -2.4, 0, -1, 2);
      if (kind === 'shield') poly(c, '#ffffff', 2, 0, 0, -2.2, -2.2, 0, 0, 2.2);
      if (kind === 'bell') oval(c, '#fffbe0', -0.2, 0, 1.9), oval(c, d, -0.2, 0, 0.8);
      if (kind === 'thorn') oval(c, '#ffe0e8', 0, 0, 1.3);
      if (kind === 'wing') poly(c, '#ffffff', 2.6, 0, -2, -1.6, -2, 1.6);
    },
    head(c, skin = '', angry = 1) {
      const [e, l, m, d] = skins[skin];
      poly(c, d, -8, -5, -5, -7.5, 2, -7.5, 9, -4.2, 10.5, 0, 9, 4.2, 2, 7.5, -5, 7.5, -8, 5);
      poly(c, m, -7, -4.6, -4.5, -6.4, 2, -6.4, 8.2, -3.6, 9.4, 0, 8.2, 3.6, 2, 6.4, -4.5, 6.4, -7, 4.6);
      poly(c, l, -6.5, -2.6, 1.5, -3, 8.6, -2, 9.2, 0, 8.6, 2, 1.5, 3, -6.5, 2.6);
      line(c, e, 0.9, -5, -6.6, 2, -6.6, 8.6, -3.7);
      line(c, e, 0.9, -5, 6.6, 2, 6.6, 8.6, 3.7);
      line(c, e, 0.7, -6.4, 0, 0, 0);
      for (const s of [-1, 1]) {
        oval(c, '#ffffff', 2.6, s * 4.3, 2.5, 2);
        oval(c, '#0b0d26', 3.7, s * 4, 1.25);
        if (angry) line(c, d, 1.2, 0, s * 6, 5.4, s * 2.6);
        oval(c, d, 8, s * 1.2, 0.55);
      }
    },
    tongue(c) {
      line(c, '#ff3b50', 1.4, 0, 0, 5, 0);
      line(c, '#ff3b50', 1.1, 9, -2.6, 5, 0, 9, 2.6);
    },

    // ---------- foes ----------
    mite(c, step) {
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(c, '#d88aff', 1.1, -3 + i * 3, s * 3, -4 + i * 3.4 + (step ? 1.2 : -0.6) * (i % 2 ? 1 : -1), s * 7);
      oval(c, '#5a1f8c', -1, 0, 5.4, 4.6);
      oval(c, '#9a48d8', -1.4, -0.4, 4.2, 3.4);
      oval(c, '#5a1f8c', 4, 0, 2.6, 2.8);
      line(c, '#fff0a0', 1, 5.6, -1.4, 7.6, -0.6);
      line(c, '#fff0a0', 1, 5.6, 1.4, 7.6, 0.6);
      for (const s of [-1, 1]) oval(c, '#ffe45a', 4.4, s * 1.5, 0.9);
    },
    spitter(c, open) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        oval(c, i % 2 ? '#2fa88c' : '#1f7d74', Math.cos(a) * 5.6, Math.sin(a) * 5.6, 3.2);
      }
      oval(c, '#54e0b0', 0, 0, 5.4);
      oval(c, open ? '#ffd23c' : '#0c3a3c', 0, 0, open ? 3.6 : 2.4);
      oval(c, open ? '#ffffff' : '#ffd23c', 0, 0, 1.2);
    },
    moth(c, up, hue = ['#7ad0ff', '#3a74d8', '#ffffff']) {
      const w = up ? 10 : 6;
      for (const s of [-1, 1]) {
        poly(c, hue[1], 3, s, 8, s * (w - 1), 6, s * (w + 1), 0, s * w, -2, s * 2);
        poly(c, hue[1], -1, s, -3, s * w * 0.8, -7, s * w * 0.75, -8, s * w * 0.4, -5, s);
        poly(c, hue[0], 2, s * 2, 6.4, s * (w - 1.4), 4.8, s * (w - 0.4), 0.6, s * (w - 1.2));
        poly(c, hue[0], -2, s * 2, -3.6, s * w * 0.64, -6.2, s * w * 0.6, -5, s * 2);
        oval(c, hue[2], 3.8, s * (w - 2.4), 1.4);
        line(c, hue[0], 0.8, 5, s, 9, s * 3);
      }
      oval(c, '#2a2350', 0, 0, 6, 1.9);
      oval(c, '#ffe45a', 5, -1, 0.8);
      oval(c, '#ffe45a', 5, 1, 0.8);
    },
    roller(c) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        poly(c, '#d8a070', Math.cos(a - 0.3) * 6, Math.sin(a - 0.3) * 6, Math.cos(a) * 10.5, Math.sin(a) * 10.5, Math.cos(a + 0.3) * 6, Math.sin(a + 0.3) * 6);
      }
      oval(c, '#5a3426', 0, 0, 7.4);
      poly(c, '#a8683c', -5, -3, 0, -6.4, 5, -3, 3, 2, -3, 2);
      poly(c, '#d8925a', -3, -3.4, 0, -5.4, 3, -3, 0, -1);
      poly(c, '#7c4630', -4, 3, 3, 3, 1, 6, -2, 6);
    },
    beetle(c, bare) {
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(c, '#ffc27a', 1.2, -4 + i * 4, s * 4, -6 + i * 5, s * 9);
      oval(c, '#8c3a14', 7, 0, 3.6, 3.8);
      line(c, '#ffc27a', 1.4, 9, -2, 12, -3);
      line(c, '#ffc27a', 1.4, 9, 2, 12, 3);
      if (bare) {
        oval(c, '#b85a2a', -1, 0, 7, 5.4);
        for (let i = 0; i < 4; i++) line(c, '#ffb27a', 1, -6 + i * 3.4, -4, -6 + i * 3.4, 4);
      } else {
        oval(c, '#2a5c8c', -1, 0, 8, 7);
        oval(c, '#6fc4e8', -1.6, -1.4, 6, 4.8);
        poly(c, '#d8fbff', -5, -3.4, 0, -5, 2, -3, -3, -1.4);
        line(c, '#1a3458', 1.2, -9, 0, 7, 0);
      }
      for (const s of [-1, 1]) oval(c, '#fff', 8.4, s * 1.8, 1);
    },
    lurker(c) {
      poly(c, '#12404c', -9, -5, -5, 0, -9, 5);
      oval(c, '#0d2c3a', 0, 0, 7.4, 5.6);
      oval(c, '#1f6070', 0.6, -1, 5.4, 3.2);
      for (let i = 0; i < 4; i++) poly(c, '#d8fff4', 4 + i * 0.9, -3 + i * 2, 7.6, -2.6 + i * 1.8, 4 + i * 0.9, -1.8 + i * 1.8);
    },

    // ---------- bosses ----------
    snail(c, tucked) {
      if (!tucked) {
        poly(c, '#c86a9a', 8, -9, 22, -8, 28, -4, 28, 4, 22, 8, 8, 9);
        poly(c, '#ff9ac0', 10, -6, 22, -5, 26, 0, 22, 5, 10, 6);
        for (const s of [-1, 1]) {
          line(c, '#ff9ac0', 2.4, 24, s * 4, 31, s * 9);
          oval(c, '#ffffff', 31, s * 9, 3);
          oval(c, '#1c1040', 32, s * 8.6, 1.5);
        }
        poly(c, '#c86a9a', -14, -10, -26, 0, -14, 10);
      }
      oval(c, '#3a2478', 0, 0, 21);
      const rings = ['#6a48d0', '#8c6cf0', '#5a3cbc', '#a88cff', '#7050d8', '#c8b4ff'];
      for (let i = 0; i < 6; i++) oval(c, rings[i], -1 + i * 0.7, -1 + i * 0.5, 19 - i * 3.3);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        line(c, '#2f1c68', 1, Math.cos(a) * 9, Math.sin(a) * 9, Math.cos(a + 0.35) * 20, Math.sin(a + 0.35) * 20);
      }
      poly(c, '#fff3a0', 3, -4, 5, 0, 9, 1, 5, 3, 4, 7, 1, 3, -3, 2, 1, 0);
    },
    crab(c, open) {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) line(c, '#c86a3a', 3, -8 + i * 6, s * 14, -14 + i * 7, s * 25), line(c, '#ff9a5a', 1.2, -8 + i * 6, s * 14, -14 + i * 7, s * 25);
        const y = s * (open ? 24 : 17);
        line(c, '#c86a3a', 5, 8, s * 13, 18, y);
        poly(c, '#d8683a', 14, y - 7, 24, y - 7, 33, y - 3, 25, y, 33, y + 3, 24, y + 7, 14, y + 7);
        poly(c, '#ffa86a', 16, y - 4.6, 23, y - 5, 28, y - 2.6, 20, y);
      }
      poly(c, '#4a3a44', -18, -10, -8, -19, 8, -18, 18, -9, 19, 9, 8, 18, -8, 19, -18, 10);
      poly(c, '#7a6470', -14, -9, -6, -15, 7, -14, 13, -7, 4, -2, -8, -3);
      poly(c, '#5e4c58', -8, -3, 4, -2, 13, -7, 15, 8, 5, 14, -6, 15, -14, 8);
      poly(c, '#a08a94', -8, -8, -2, -12, 6, -11, 1, -6);
      if (open) {
        line(c, '#ff6a9a', 2.4, -10, -14, -2, -4, -8, 4, 0, 14);
        line(c, '#ffd0e0', 1, -10, -14, -2, -4, -8, 4, 0, 14);
      }
      for (const s of [-1, 1]) oval(c, '#ffffff', 17, s * 5, 3.4), oval(c, open ? '#ff4a7a' : '#1c1030', 18.4, s * 5, 1.6);
    },
    angler(c, gape) {
      poly(c, '#123c4c', -22, 0, -36, -14, -31, 0, -36, 14);
      for (const s of [-1, 1]) poly(c, '#1a5a68', -4, s * 18, -16, s * 30, 4, s * 22);
      oval(c, '#0e3242', -1, 0, 24, 20);
      oval(c, '#1f6474', -5, -3, 17, 12);
      for (let i = 0; i < 4; i++) oval(c, '#2f8c94', -16 + i * 6, -3 + (i % 2) * 7, 2);
      poly(c, '#5c1030', 10, gape ? -15 : -9, 23, gape ? -12 : -5, 23, gape ? 12 : 5, 10, gape ? 15 : 9, 6, 0);
      for (let i = 0; i < 5; i++) {
        const y = (i - 2) * (gape ? 5.4 : 3.2);
        poly(c, '#eafff4', 22, y - 2, 22, y + 2, gape ? 14 : 17, y);
      }
      for (const s of [-1, 1]) oval(c, '#fffbd0', 8, s * 14, 3.4), oval(c, '#c8283c', 9, s * 14, 1.6);
    },
    core(c, calm) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        poly(c, calm ? '#ffe9a0' : '#c25bff', Math.cos(a - 0.35) * 11, Math.sin(a - 0.35) * 11, Math.cos(a) * 19, Math.sin(a) * 19, Math.cos(a + 0.35) * 11, Math.sin(a + 0.35) * 11);
      }
      oval(c, calm ? '#b87a1c' : '#2a0f4c', 0, 0, 13);
      oval(c, calm ? '#ffd86a' : '#6a2fb0', 0, 0, 11);
      oval(c, calm ? '#fff8d8' : '#ffd0ff', 0, 0, 7);
      if (calm) line(c, '#8a5a10', 1.6, -4, 0, -2, 2, 2, 2, 4, 0);
      else oval(c, '#14062c', 0, 0, 3, 6);
    },
    cocoon(c) {
      oval(c, '#b8c4ec', 0, 0, 10, 14);
      for (let i = 0; i < 6; i++) line(c, i % 2 ? '#ffffff' : '#7a88c4', 1.4, -9, -9 + i * 4, 9, -12 + i * 4.6);
    },

    // ---------- things ----------
    apple(c) {
      oval(c, '#a01030', -2.4, 1.4, 4.4, 5);
      oval(c, '#c81c38', 2.4, 1.4, 4.4, 5);
      oval(c, '#f0384c', -2, 0.4, 3.8, 4);
      oval(c, '#f0384c', 2, 0.4, 3.6, 3.8);
      oval(c, '#ffc8c8', -3.2, -1, 1.1, 1.5);
      line(c, '#7a4a1c', 1.2, 0, -3, 1, -6.6);
      poly(c, '#7ae83a', 1, -5, 4, -8, 7, -7, 4, -4.6);
    },
    star(c, on) {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2,
          r = i % 2 ? 4 : 9;
        pts.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      poly(c, on ? '#ffd23c' : '#5a70a8', ...pts);
      poly(c, on ? '#fffbe0' : '#a4b8ec', ...pts.map((v) => v * 0.55));
    },
    seal(c) {
      poly(c, '#5a4a78', -7, -4, 0, -10, 7, -4, 7, 5, 0, 10, -7, 5);
      poly(c, '#9a86c4', -5, -3.4, 0, -7.4, 5, -3.4, 0, 0);
      poly(c, '#74609c', -5, -2, 0, 1, 0, 8, -5, 4);
      oval(c, '#7dffe0', 0, 0, 3.8);
      oval(c, '#74609c', 0, 0, 2.2);
    },
    bead(c, kind) {
      const [e, l, m, d] = skins[kind];
      poly(c, d, 0, -5.6, 5, 0, 0, 5.6, -5, 0);
      poly(c, m, 0, -4.4, 3.8, 0, 0, 4.4, -3.8, 0);
      poly(c, l, 0, -4.4, 3.8, 0, -3.8, 0);
      poly(c, e, 0, -4, 1.4, -0.6, -2.4, -0.6);
    },
  };

  const N = 32;
  const rims = { '': '#04240e', spark: '#4a1206', shield: '#0a2450', thorn: '#42081e', wing: '#2c3060', bell: '#4a2f04', red: '#2c0416', void: '#070314' };
  const scale = {};
  for (const kind of Object.keys(skins)) scale[kind] = turned(22, N, (c) => draw.scale(c, kind, kind), { rim: rims[kind] });
  const tail = {};
  for (const k of ['', 'red']) tail[k] = [0.85, 0.68, 0.5].map((z) => turned(16, N, (c) => draw.scale(c, k, '', 5.4), { rim: rims[k], zoom: z }));
  const one = (size, f, o) => turned(size, 1, f, o)[0];
  const purple = { rim: '#1a0a2c' };

  const art = {
    N,
    paper,
    skins,
    scale,
    tail,
    big: { red: turned(26, N, (c) => draw.scale(c, 'red', 'red'), { rim: rims.red, zoom: 1.25 }), void: turned(30, N, (c) => draw.scale(c, 'void', 'void'), { rim: rims.void, zoom: 1.6 }) },
    head: turned(28, N, (c) => draw.head(c), { rim: rims[''] }),
    hurt: turned(28, N, (c) => draw.head(c, 'wing', 0), { rim: rims[''] }),
    tongue: turned(20, N, draw.tongue, { rim: '#5c0a1c' }),
    adder: { head: turned(20, N, (c) => draw.head(c, 'red'), { rim: rims.red, zoom: 0.68 }), body: turned(14, N, (c) => draw.scale(c, 'red', ''), { rim: rims.red, zoom: 0.68 }) },
    rival: turned(36, N, (c) => draw.head(c, 'red'), { rim: rims.red, zoom: 1.35 }),
    mite: [0, 1].map((k) => turned(18, N, (c) => draw.mite(c, k), purple)),
    spitter: [0, 1].map((k) => one(22, (c) => draw.spitter(c, k), { rim: '#062824' })),
    moth: [0, 1].map((k) => turned(26, N, (c) => draw.moth(c, k), purple)),
    roller: turned(24, N, draw.roller, { rim: '#24120c' }),
    beetle: [0, 1].map((k) => turned(28, N, (c) => draw.beetle(c, k), { rim: '#1c0c0a' })),
    lurker: turned(22, N, draw.lurker, { rim: '#02080c' }),
    snail: [0, 1].map((k) => turned(76, N, (c) => draw.snail(c, k), purple)),
    moths: [['#ffd27a', '#e0742a', '#fff6d0'], ['#c8a0ff', '#7a3cd0', '#f4e0ff']].map((hue) => [0, 1].map((k) => turned(52, N, (c) => draw.moth(c, k, hue), { rim: '#1a0a2c', zoom: 2.1 }))),
    cocoon: one(34, draw.cocoon, purple),
    crab: [0, 1].map((k) => turned(76, N, (c) => draw.crab(c, k), { rim: '#1c0f14' })),
    angler: [0, 1].map((k) => turned(80, N, (c) => draw.angler(c, k), { rim: '#020a10' })),
    core: [0, 1].map((k) => one(42, (c) => draw.core(c, k), { rim: k ? '#5c3404' : '#0c0418' })),
    apple: one(20, draw.apple, { rim: '#38040f' }),
    star: [0, 1].map((k) => one(24, (c) => draw.star(c, k), { rim: k ? '#8a4a10' : '#1a2240' })),
    seal: one(24, draw.seal, { rim: '#1c1230' }),
    bead: Object.fromEntries(Object.keys(skins).map((k) => [k, one(15, (c) => draw.bead(c, k), { rim: rims[k] })])),
    // Index of the sprite for an angle.
    turn: (a) => ((Math.round((a / TAU) * N) % N) + N) % N,
  };

  // Soft round light, used for glows and to cut holes in the dark.
  const lights = {};
  art.light = (r, color) => {
    const id = r + color;
    if (lights[id]) return lights[id];
    const p = paper(r * 2, r * 2),
      g = p.c.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, color);
    g.addColorStop(0.45, color + '88');
    g.addColorStop(1, color + '00');
    p.c.fillStyle = g;
    p.c.fillRect(0, 0, r * 2, r * 2);
    return (lights[id] = p.canvas);
  };

  // A rock of flat facets for the walls.
  art.rock = (c, x, y, r, seed, tone) => {
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const n = 7 + Math.floor(rnd() * 3),
      pts = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd() * 0.5) / n) * TAU,
        q = r * (0.9 + rnd() * 0.16);
      pts.push([Math.round(x + Math.cos(a) * q), Math.round(y + Math.sin(a) * q)]);
    }
    const mx = x - r * 0.2,
      my = y - r * 0.25;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % n],
        up = -(p[1] + q[1] - 2 * y) / (2 * r),
        side = -(p[0] + q[0] - 2 * x) / (4 * r);
      const k = Math.max(0, Math.min(3, Math.floor((up + side + 1.1) * 1.7)));
      poly(c, tone[k], p[0], p[1], q[0], q[1], mx, my);
    });
  };

  // ---------- portraits for the cards ----------
  const face = (tone, paint) => {
    const p = paper(80, 80),
      c = p.c;
    const g = c.createLinearGradient(0, 0, 0, 80);
    g.addColorStop(0, '#050a24');
    g.addColorStop(1, tone);
    c.fillStyle = g;
    c.fillRect(0, 0, 80, 80);
    for (let i = 0; i < 26; i++) p.dot((i * 37) % 80, (i * 53) % 46, i % 4 ? '#8fa8e8' : '#ffffff');
    // the neon floor of the cover
    c.globalAlpha = 0.55;
    for (let i = -7; i <= 7; i++) line(c, '#58d8ff', 1, 40 + i * 5, 46, 40 + i * 19, 80);
    for (const y of [46, 49, 54, 62, 73]) line(c, '#58d8ff', 1, 0, y, 80, y);
    c.globalAlpha = 1;
    paint(c, p);
    return p.canvas;
  };
  const put = (c, x, y, size, f, o) => c.drawImage(one(size, f, o), Math.round(x - size / 2), Math.round(y - size / 2));
  const coil = (c, pts, zoom, skin = '') => pts.forEach(([x, y, a, k = skin]) => put(c, x, y, 26, (q) => (q.rotate(a), draw.scale(q, k, k)), { rim: rims[k], zoom }));
  const arc = (cx, cy, rx, ry, from, to, n, kinds = []) => Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * i) / (n - 1);
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, a + Math.PI / 2, kinds[i] ?? ''];
  });
  const hero = (c, x, y, a, zoom, skin = '') => put(c, x, y, 64, (q) => (q.rotate(a), draw.head(q, skin)), { rim: rims[skin], zoom });
  art.faces = {
    hero: face('#0b3a6c', (c) => {
      coil(c, arc(40, 44, 25, 17, -2.4, 1.6, 13), 1.5);
      hero(c, 34, 60, 2.7, 2);
      put(c, 12, 68, 30, draw.apple, { zoom: 1.5, rim: '#38040f' });
    }),
    loop: face('#0b3a6c', (c) => {
      coil(c, arc(40, 42, 26, 22, -1.2, 4.4, 17), 1.3);
      hero(c, 48, 18, 0.1, 1.5);
      put(c, 40, 44, 36, (q) => draw.star(q, 1), { rim: '#8a4a10', zoom: 1.5 });
    }),
    portal: face('#3a1f7a', (c) => {
      for (const [x, col] of [[18, '#c25bff'], [62, '#54deff']]) for (let i = 0; i < 4; i++) line(c, i % 2 ? '#ffffff' : col, 2, ...Array.from({ length: 17 }, (_, k) => [x + Math.cos((k / 16) * TAU) * (12 - i * 2.4), 40 + Math.sin((k / 16) * TAU) * (22 - i * 4)]).flat());
      coil(c, [[14, 42, 0], [6, 42, 0]], 1.3);
      hero(c, 66, 40, 0, 1.4);
    }),
    maze: face('#5a2f1c', (c) => {
      const tone = ['#2c1c20', '#5a3a34', '#8c5c44', '#c08a5c'];
      art.rock(c, 16, 30, 17, 11, tone);
      art.rock(c, 64, 62, 18, 29, tone);
      put(c, 58, 26, 40, draw.seal, { zoom: 1.6, rim: '#1c1230' });
      coil(c, arc(24, 66, 26, 10, 3.4, 5.6, 5), 1.3);
      hero(c, 42, 56, -0.7, 1.5);
    }),
    red: face('#6a1430', (c) => {
      coil(c, arc(42, 38, 26, 18, -2.6, 1.2, 12, Array(12).fill('red')), 1.5);
      hero(c, 40, 58, 2.9, 2.1, 'red');
    }),
    dark: face('#04222c', (c) => {
      c.drawImage(art.light(26, '#ffe9a0'), 30, 6);
      put(c, 56, 32, 24, (q) => draw.star(q, 1), { rim: '#8a4a10' });
      for (const [x, y] of [[16, 24], [24, 60], [66, 66]]) for (const d of [0, 7]) oval(c, '#ff5a6a', x + d, y, 2, 1.4);
      coil(c, [[14, 46, 0], [23, 46, 0]], 1.3);
      hero(c, 36, 45, -0.3, 1.4);
    }),
    hole: face('#3a1460', (c) => {
      for (let i = 0; i < 7; i++) oval(c, ['#5a2a9c', '#8c48d8', '#c25bff', '#ffb0ff', '#6a2fb0', '#1c0838', '#04010c'][i], 40, 38, 32 - i * 3.6, 13 + (i > 3 ? 4 : i * 1.3) - i * 0.6, -0.3);
      coil(c, arc(40, 44, 30, 26, 1, 2.2, 5), 1.2);
      hero(c, 14, 60, -2.2, 1.4);
    }),
    snail: face('#4a2468', (c) => put(c, 38, 42, 78, (q) => draw.snail(q, 0), { rim: '#1a0a2c', zoom: 1.1 })),
    moths: face('#3a1f7a', (c) => {
      put(c, 28, 30, 60, (q) => (q.rotate(-0.7), draw.moth(q, 1, ['#ffd27a', '#e0742a', '#fff6d0'])), { rim: '#1a0a2c', zoom: 2.1 });
      put(c, 54, 54, 60, (q) => (q.rotate(-2.3), draw.moth(q, 1, ['#c8a0ff', '#7a3cd0', '#f4e0ff'])), { rim: '#1a0a2c', zoom: 2.1 });
    }),
    crab: face('#5a2f1c', (c) => put(c, 40, 34, 78, (q) => (q.rotate(Math.PI / 2), draw.crab(q, 0)), { rim: '#1c0f14', zoom: 1.12 })),
    angler: face('#04222c', (c) => {
      put(c, 38, 48, 80, (q) => (q.rotate(-0.4), draw.angler(q, 1)), { rim: '#020a10', zoom: 1.05 });
      c.drawImage(art.light(16, '#ffe07a'), 54, 2);
      put(c, 70, 18, 22, draw.apple, { rim: '#38040f' });
    }),
    hollow: face('#2a0f4c', (c) => {
      coil(c, arc(40, 40, 28, 28, 0, TAU * 0.96, 18, Array(18).fill('void')), 1.5);
      put(c, 40, 40, 42, (q) => draw.core(q, 0), { rim: '#0c0418', zoom: 1 });
    }),
    dawn: face('#c86a9a', (c) => {
      coil(c, arc(24, 42, 15, 17, 0.2, TAU, 12), 1.2);
      coil(c, arc(56, 42, 15, 17, Math.PI + 0.2, Math.PI + TAU, 12, Array(12).fill('wing')), 1.2);
      hero(c, 40, 34, -0.9, 1.2);
      hero(c, 40, 52, 2.2, 1.2, 'wing');
    }),
  };
  window.SerpentArt = art;
})();
