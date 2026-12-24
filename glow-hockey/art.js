'use strict';
// Every sprite is drawn here, pixel by pixel. Blue light falls from the left, pink from the right, as on the cover.
(() => {
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(Math.round(x), Math.round(y), dx, dy)) };
  };
  const mix = (a, b, t) => {
    const at = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
    return '#' + [0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0')).join('');
  };
  const cache = new Map();
  const keep = (id, make) => cache.get(id) || (cache.set(id, make()), cache.get(id));

  // ---------- shapes ----------
  // A shaded ball or egg. bands: how strongly the light falls off
  function egg(p, cx, cy, rx, ry, color, bands = 1) {
    const light = mix(color, '#ffffff', 0.38 * bands),
      dark = mix(color, '#180a48', 0.36 * bands),
      deep = mix(color, '#0c0430', 0.62 * bands);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x + 0.5 - cx) / rx,
          v = (y + 0.5 - cy) / ry;
        if (u * u + v * v > 1) continue;
        const l = -u * 0.45 - v * 0.75 + ((x + y) % 2) * 0.05;
        p.dot(x, y, l > 0.5 ? light : l > -0.22 ? color : l > -0.62 ? dark : deep);
      }
  }
  const flat = (p, cx, cy, rx, ry, color) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      const v = (y + 0.5 - cy) / ry,
        half = rx * Math.sqrt(Math.max(0, 1 - v * v));
      if (half > 0.3) p.dot(Math.round(cx - half), y, color, Math.max(1, Math.round(half * 2)), 1);
    }
  };
  function poly(p, points, color) {
    const ys = points.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length];
        if (y1 <= y + 0.5 !== y2 <= y + 0.5) xs.push(x1 + ((y + 0.5 - y1) / (y2 - y1)) * (x2 - x1));
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) p.dot(Math.round(xs[i]), y, color, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1);
    }
  }
  const line = (p, x1, y1, x2, y2, color, t = 1) => {
    const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= n; i++) p.dot(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, color, t, t);
  };
  // Dark outline outside, neon light on the edges facing the tubes
  function finish(p, rim = true) {
    const d = p.c.getImageData(0, 0, p.w, p.h),
      on = (x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && d.data[(y * p.w + x) * 4 + 3] > 128;
    const list = [];
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        if (on(x, y)) {
          if (!rim || y > p.h - 2) continue;
          if (!on(x - 1, y) && x > 0) list.push([x, y, '#4fe0ff', 0.8]);
          else if (!on(x + 1, y) && x < p.w - 1) list.push([x, y, '#ff4fb0', 0.75]);
        } else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) list.push([x, y, '#0a0326', 1]);
      }
    for (const [x, y, color, a] of list) (p.c.globalAlpha = a), p.dot(x, y, color);
    p.c.globalAlpha = 1;
    return p;
  }

  // ---------- mallet and puck ----------
  function mallet(r, color) {
    return keep(`m${r}${color}`, () => {
      const p = paper(r * 2 + 6, r * 2 + 18),
        cx = r + 3,
        cy = r + 12;
      const light = mix(color, '#ffffff', 0.6),
        dark = mix(color, '#0a0838', 0.55),
        deep = mix(color, '#06042a', 0.8);
      flat(p, cx, cy + 2, r + 1, r + 1, '#05021c'); // edge touching the table
      flat(p, cx, cy + 1, r, r, deep);
      flat(p, cx, cy - 1, r, r, color);
      flat(p, cx, cy - 2, r, r, light);
      flat(p, cx, cy - 1.4, r - 1.6, r - 1.6, color);
      flat(p, cx, cy - 1, r - 3.4, r - 3.4, deep);
      flat(p, cx, cy, r - 4.4, r - 4.4, dark);
      const k = Math.max(5, Math.round(r * 0.44));
      flat(p, cx, cy + 1, k + 2, k + 2, deep);
      for (let i = 0; i < 9; i++) {
        flat(p, cx, cy - i, k, k, i > 6 ? color : dark);
        for (let y = 0; y < 2; y++) p.dot(cx - k * 0.72, cy - i + k * 0.4 + y, mix(color, '#ffffff', 0.15), 2, 1);
      }
      flat(p, cx, cy - 9, k, k, color);
      flat(p, cx, cy - 9.6, k - 1, k - 1, mix(color, '#ffffff', 0.25));
      flat(p, cx - k * 0.25, cy - 10.6, k * 0.5, k * 0.42, '#ffffff');
      // glints on the rim
      p.dot(cx - r * 0.78, cy - r * 0.62, '#ffffff', 3, 1);
      p.dot(cx - r * 0.86, cy - r * 0.5, '#ffffff', 2, 2);
      return Object.assign(p, { ax: cx, ay: cy });
    });
  }
  const puck = (color) =>
    keep('p' + color, () => {
      const p = paper(26, 28),
        light = mix(color, '#ffffff', 0.55),
        dark = mix(color, '#2a0440', 0.5);
      flat(p, 13, 16, 11, 11, '#05021c');
      flat(p, 13, 15, 10, 10, dark);
      flat(p, 13, 13.5, 10, 10, color);
      flat(p, 13, 12, 10, 10, light);
      flat(p, 13, 12.4, 8.8, 8.8, color);
      flat(p, 13, 12.4, 6, 6, mix(color, '#2a0440', 0.22));
      flat(p, 13, 12.8, 5, 5, mix(color, '#ffffff', 0.16));
      p.dot(7, 7, '#ffffff', 3, 1);
      p.dot(6, 8, '#ffffff', 2, 2);
      return Object.assign(p, { ax: 13, ay: 13 });
    });
  const glow = (r, color) =>
    keep(`g${r}${color}`, () => {
      const p = paper(r * 2, r * 2),
        g = p.c.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, color + 'ff');
      g.addColorStop(0.35, color + '70');
      g.addColorStop(1, color + '00');
      p.c.fillStyle = g;
      p.c.fillRect(0, 0, r * 2, r * 2);
      return p;
    });
  const A = (c) => mix(c, '#8fa8ff', 0.22);
  // Somebody in the stands: 0 sitting, 1 arms up
  const fan = (kind, up) =>
    keep(`f${kind}${up}`, () => {
      const p = paper(13, 16),
        body = ['#2438a0', '#46309c', '#1f2f84', '#552a94'][kind & 3],
        head = A(body),
        edge = kind & 4 ? '#ff4fb0' : '#38b8ff',
        x = 3;
      p.dot(x - 1, 10, body, 9, 6);
      p.dot(x - 1, 14, '#0c0836', 9, 2);
      flat(p, x + 3.5, 7, 3, 3.4, head);
      if (kind & 1) p.dot(x + 1, 2, body, 5, 2);
      if (kind & 2) p.dot(x, 5, body, 7, 1);
      p.dot(kind & 4 ? x + 6 : x, 5, edge, 1, 3);
      p.dot(kind & 4 ? x + 7 : x - 1, 10, edge, 1, 4);
      if (up) {
        p.dot(x - 2, 4, body, 2, 7);
        p.dot(x + 7, 4, body, 2, 7);
        const stick = ['#5fe8ff', '#ff6ac0', '#ffe14a', '#8dff7a'][(kind >> 1) & 3];
        p.dot(x - 2, 0, stick, 1, 5);
        p.dot(x + 8, 0, stick, 1, 5);
      }
      return p;
    });

  // ---------- portraits, 64 x 64 ----------
  const INK = '#12062e';
  // mood: 0 calm, 1 glad, 2 hurt
  function eyes(p, x1, x2, y, mood, { w = 4, h = 6, color = INK, white = false } = {}) {
    for (const [x, s] of [[x1, 1], [x2, -1]]) {
      if (mood === 1) {
        for (let i = 0; i < w + 2; i++) p.dot(x - 1 + i, y + h / 2 - Math.round(Math.sin(((i + 0.5) / (w + 2)) * Math.PI) * 2.4), color, 1, 2);
      } else if (mood === 2) {
        for (let i = 0; i < w; i++) p.dot(x + (s > 0 ? i : w - 1 - i), y + 1 + Math.abs(i * 1.4 - 0), color, 2, 1), p.dot(x + (s > 0 ? i : w - 1 - i), y + h - i * 1.2, color, 2, 1);
      } else {
        if (white) flat(p, x + w / 2, y + h / 2, w / 2 + 2, h / 2 + 2, '#ffffff');
        p.dot(x, y, color, w, h);
        p.dot(x, y, '#ffffff', 2, 2);
      }
    }
  }
  const smile = (p, x, y, w, mood, color = INK) => {
    if (mood === 1) flat(p, x, y + 1, w / 2, 3, color), p.dot(x - w / 2, y - 2, color, w, 1), flat(p, x, y + 3, w / 4, 1.4, '#ff6a88');
    else for (let i = 0; i < w; i++) p.dot(x - w / 2 + i, y + Math.round(Math.sin(((i + 0.5) / w) * Math.PI) * (mood === 2 ? -2 : 2)), color, 1, 1.5);
  };
  const cheeks = (p, x1, x2, y, color = '#ff8aa8') => [x1, x2].forEach((x) => flat(p, x, y, 3, 1.8, color));

  const people = {
    // The player: a girl or boy with a cap and headphones
    dawn(p, m) {
      egg(p, 32, 66, 21, 15, '#2c62d8');
      p.dot(29, 53, '#ffd9b8', 7, 5);
      egg(p, 32, 36, 16, 17, '#ffdcbc', 0.6);
      poly(p, [[14, 34], [16, 20], [32, 14], [48, 20], [50, 34], [46, 30], [42, 36], [36, 29], [28, 35], [22, 29], [18, 38]], '#2b2456');
      egg(p, 32, 20, 18, 11, '#2f7cf0');
      p.dot(12, 24, '#1b4fb4', 40, 4);
      p.dot(8, 26, '#2f7cf0', 30, 3);
      p.dot(29, 13, '#ffe14a', 7, 7);
      p.dot(31, 15, '#ff9a2e', 3, 3);
      for (const x of [13, 51]) egg(p, x, 38, 4.5, 7, '#ff4f9a');
      eyes(p, 22, 38, 34, m, {});
      cheeks(p, 21, 43, 44);
      smile(p, 32, 46, 8, m);
    },
    mochi(p, m) {
      egg(p, 32, 42, 24, 21, '#fff1f4', 0.55);
      egg(p, 32, 24, 13, 8, '#fff1f4', 0.55);
      poly(p, [[33, 18], [44, 6], [50, 10], [40, 19]], '#5fd07a');
      line(p, 36, 16, 46, 9, '#2c8f58');
      p.dot(8, 32, '#ff5f98', 48, 4);
      p.dot(8, 36, '#d63f7c', 48, 1);
      poly(p, [[52, 32], [62, 28], [60, 36], [63, 42], [54, 38]], '#ff5f98');
      eyes(p, 20, 40, 40, m, { h: 7 });
      cheeks(p, 16, 48, 50, '#ffa8c0');
      smile(p, 32, 49, 8, m);
    },
    pin(p, m) {
      egg(p, 32, 68, 25, 17, '#c8502e');
      poly(p, [[24, 54], [40, 54], [32, 64]], '#ffe9c0');
      egg(p, 32, 34, 17, 20, '#f2b98c', 0.7);
      for (const x of [14, 50]) egg(p, x, 36, 4, 6, '#f2b98c', 0.7), egg(p, x < 32 ? 15 : 49, 28, 5, 8, '#f3f0ff', 0.6);
      flat(p, 26, 19, 6, 2, '#ffe6cc');
      // round smoked glasses
      const lens = m === 1 ? '#ffb347' : '#2a1650';
      for (const x of [23, 41]) flat(p, x, 34, 7.5, 6.5, '#ffd75e'), flat(p, x, 34, 6, 5, lens), p.dot(x - 4, 31, '#ffffff', 3, 1);
      p.dot(30, 33, '#ffd75e', 4, 2);
      egg(p, 32, 41, 4, 3.4, '#e0906a', 0.7);
      poly(p, [[32, 43], [18, 45], [11, m === 1 ? 39 : m === 2 ? 53 : 46], [18, 52], [30, 49], [34, 49], [46, 52], [53, m === 1 ? 39 : m === 2 ? 53 : 46], [46, 45]], '#f3f0ff');
      line(p, 18, 48, 28, 47, '#b9a8dc');
      line(p, 36, 47, 46, 48, '#b9a8dc');
      if (m === 1) flat(p, 32, 51, 4, 2.4, '#7a2030');
    },
    pengu(p, m) {
      egg(p, 32, 52, 25, 26, '#2b3f9a');
      egg(p, 32, 32, 20, 20, '#2b3f9a');
      egg(p, 32, 58, 17, 18, '#eaf6ff', 0.5);
      for (const x of [24, 40]) egg(p, x, 34, 9, 11, '#eaf6ff', 0.5);
      p.dot(13, 14, '#ff7a3a', 3, 14);
      for (let a = 0; a < 34; a++) p.dot(32 + Math.cos(Math.PI + (a / 33) * Math.PI) * 20, 28 + Math.sin(Math.PI + (a / 33) * Math.PI) * 19, '#ff7a3a', 3, 3);
      p.dot(13, 14, '#00000000');
      for (const x of [11, 53]) egg(p, x, 32, 6, 8, '#ff9a4a');
      eyes(p, 21, 38, 30, m, { w: 5, h: 7 });
      poly(p, m === 1 ? [[26, 40], [38, 40], [32, 50]] : [[25, 40], [39, 40], [32, 46]], '#ffc23a');
      p.dot(27, 42, '#c8781a', 11, 1);
      cheeks(p, 18, 46, 42, '#8fc8ff');
    },
    gate(p, m) {
      p.dot(6, 50, '#6a3550', 52, 14);
      p.dot(6, 50, '#a35a70', 52, 3);
      for (const x of [9, 51]) p.dot(x, 55, '#ffcf6a', 4, 4);
      p.dot(12, 12, '#8d4a62', 40, 40);
      p.dot(12, 12, '#c47a86', 40, 4);
      p.dot(12, 12, '#b06a7c', 4, 40);
      p.dot(48, 12, '#5a2a48', 4, 40);
      for (const x of [12, 22, 32, 42]) p.dot(x, 6, '#a35a70', 8, 7), p.dot(x, 6, '#d08c92', 8, 2);
      p.dot(18, 24, '#1a0826', 28, 22);
      const lit = m === 2 ? '#ff5a4a' : m === 1 ? '#ffe14a' : '#ffa03a';
      if (m === 1) for (const x of [23, 36]) line(p, x, 33, x + 2, 30, lit, 2), line(p, x + 2, 30, x + 5, 33, lit, 2);
      else for (const [x, s] of [[22, 1], [36, -1]]) poly(p, [[x, s > 0 ? 28 : 32], [x + 7, s > 0 ? 32 : 28], [x + 7, 35], [x, 35]], lit);
      for (let x = 20; x < 46; x += 6) p.dot(x, 24, '#6a3550', 2, 22), p.dot(x, 24, '#b06a7c', 1, 22);
      p.dot(18, 38, '#6a3550', 28, 2);
      p.dot(28, 48, '#ffcf6a', 8, 6);
      p.dot(31, 50, '#1a0826', 2, 3);
      for (const [x, y] of [[14, 18], [47, 18], [14, 46], [47, 46]]) p.dot(x, y, '#ffd9b0', 2, 2);
    },
    luna(p, m) {
      // moth wings, fur collar, feathered antennae
      for (const s of [-1, 1]) {
        poly(p, [[32 + s * 8, 48], [32 + s * 32, 26], [32 + s * 30, 58], [32 + s * 12, 64]], '#6a4ab8');
        flat(p, 32 + s * 23, 45, 4.5, 5, '#ffd9f4');
        flat(p, 32 + s * 23, 45, 2.4, 2.8, '#2a1258');
        line(p, 32 + s * 6, 18, 32 + s * 16, 4, '#d9c4ff');
        for (let i = 0; i < 5; i++) line(p, 32 + s * (8 + i * 2), 15 - i * 2.4, 32 + s * (13 + i * 2.2), 15 - i * 2.2, '#b79af0');
      }
      egg(p, 32, 32, 15, 16, '#ece0ff', 0.6);
      poly(p, [[17, 32], [18, 18], [32, 14], [46, 18], [47, 32], [41, 24], [32, 28], [23, 24]], '#8f6ae0');
      for (let i = 0; i < 9; i++) egg(p, 16 + i * 4, 52 + Math.abs(i - 4) * 0.9, 5, 6, '#fff2fb', 0.5);
      eyes(p, 21, 37, 30, m, { w: 6, h: 9, color: '#2a0f58' });
      if (!m) p.dot(23, 36, '#c79bff', 3, 2), p.dot(39, 36, '#c79bff', 3, 2);
      cheeks(p, 21, 43, 42, '#f0a8e0');
      smile(p, 32, 43, 5, m);
    },
    snail(p, m) {
      egg(p, 41, 36, 22, 23, '#e0785a');
      for (const [r, color] of [[17, '#b84a4a'], [13, '#f0986a'], [9, '#b84a4a'], [5, '#ffc890']]) flat(p, 42, 36, r, r, color), flat(p, 43, 37, r - 2, r - 2, mix(color, '#ffffff', 0.12));
      poly(p, [[4, 64], [8, 44], [22, 38], [34, 50], [58, 58], [60, 64]], '#a5d85a');
      egg(p, 20, 40, 14, 13, '#b6e86a', 0.7);
      for (const x of [12, 26]) line(p, x, 30, x - 1, 16, '#b6e86a', 3), egg(p, x, 13, 5.5, 5.5, '#ffffff', 0.4);
      if (m === 0) for (const x of [12, 26]) p.dot(x - 1, 12, INK, 4, 4), p.dot(x - 6, 8, '#5a8f3a', 11, 3);
      else eyes(p, 10, 24, 10, m, { w: 4, h: 5 });
      flat(p, 19, 47, m === 1 ? 6 : 5, m === 1 ? 4 : 2.6, '#e8306a');
      p.dot(14, 46, '#8f1448', 10, 1);
      cheeks(p, 10, 29, 42, '#ff9a90');
      for (let i = 0; i < 7; i++) flat(p, 9 + i * 3.6, 56 + Math.sin(i) * 1, 2, 2, '#fff6e0');
    },
    hop(p, m) {
      const bunny = (cx, cy, fur, ear, wink) => {
        for (const s of [-1, 1]) {
          egg(p, cx + s * 6, cy - 22, 4, 14, fur, 0.6);
          flat(p, cx + s * 6, cy - 21, 1.8, 10, ear);
        }
        egg(p, cx, cy, 14, 13, fur, 0.6);
        eyes(p, cx - 8, cx + 4, cy - 4, wink || m, { w: 4, h: 6 });
        p.dot(cx - 1, cy + 3, '#ff5f98', 3, 2);
        smile(p, cx, cy + 7, 6, m);
        cheeks(p, cx - 9, cx + 10, cy + 5, '#ffa8c8');
      };
      egg(p, 18, 66, 16, 12, '#ff6ac0');
      egg(p, 48, 66, 16, 12, '#5fc8ff');
      bunny(45, 40, '#d9c8ff', '#a88aea', 0);
      bunny(19, 45, '#ffffff', '#ffa8c8', m === 0 ? 1 : 0);
    },
    octo(p, m) {
      for (const [x, s] of [[8, -1], [19, -1], [45, 1], [56, 1]]) {
        for (let i = 0; i < 18; i++) egg(p, x + Math.sin(i * 0.36) * 4 * s, 46 + i, 5, 4, '#d8407e', 0.8);
      }
      egg(p, 32, 28, 23, 24, '#f0568e');
      egg(p, 32, 50, 16, 12, '#f0568e');
      flat(p, 20, 14, 5, 3, '#ff9ac0');
      flat(p, 46, 20, 3, 4, '#c8306e');
      flat(p, 41, 11, 2.4, 2, '#c8306e');
      eyes(p, 20, 38, 30, m, { w: 6, h: 7, white: m === 0 });
      if (m === 0) p.dot(18, 26, '#c8306e', 10, 3);
      // monocle and chain
      for (let a = 0; a < 40; a++) p.dot(41 + Math.cos((a / 40) * 6.283) * 8, 33 + Math.sin((a / 40) * 6.283) * 8, '#ffe07a', 2, 2);
      line(p, 48, 40, 54, 56, '#ffe07a');
      flat(p, 32, 48, m === 1 ? 5 : 3.4, m === 1 ? 4 : 3, '#7a1048');
      flat(p, 32, 48, 1.6, 1.4, '#2a0420');
      poly(p, [[24, 56], [32, 59], [40, 56], [40, 64], [32, 61], [24, 64]], '#3a4ad0');
    },
    comet(p, m) {
      egg(p, 32, 68, 24, 14, '#d8482e');
      poly(p, [[8, 62], [20, 50], [44, 50], [58, 60], [46, 60], [30, 56]], '#ffe14a');
      for (const s of [-1, 1]) {
        poly(p, [[32 + s * 6, 20], [32 + s * 22, 2], [32 + s * 21, 30]], '#f08a2e');
        poly(p, [[32 + s * 11, 18], [32 + s * 19, 8], [32 + s * 18, 25]], '#5a1c30');
      }
      egg(p, 32, 34, 21, 18, '#f08a2e', 0.8);
      poly(p, [[11, 36], [22, 38], [32, 46], [42, 38], [53, 36], [46, 50], [32, 57], [18, 50]], '#fff2dc');
      poly(p, [[28, 45], [36, 45], [32, 49]], INK);
      smile(p, 32, 51, 8, m);
      eyes(p, 21, 38, 33, m, { w: 5, h: 5 });
      if (m === 0) line(p, 18, 30, 27, 33, INK, 2), line(p, 46, 30, 37, 33, INK, 2);
      // racing goggles pushed up
      p.dot(11, 19, '#3a2a6a', 42, 4);
      for (const x of [23, 41]) egg(p, x, 20, 8.5, 6.5, '#ffe14a', 0.8), flat(p, x, 20, 6, 4.4, '#2c7cd8'), p.dot(x - 4, 17, '#d8f4ff', 4, 2);
    },
    zero(p, m, warm) {
      const tone = warm ? '#5fe8ff' : '#ff3d9a';
      egg(p, 32, 70, 26, 16, '#3a3468');
      p.dot(26, 50, '#57508c', 12, 6);
      egg(p, 32, 30, 25, 25, '#e8e6ff', 0.8);
      flat(p, 32, 31, 20, 17, '#0d0630');
      flat(p, 32, 31, 18, 15, '#1b0f48');
      if (m === 1) for (let i = 0; i < 22; i++) p.dot(21 + i, 34 - Math.sin(((i + 0.5) / 22) * Math.PI) * 8, tone, 1, 4);
      else {
        const r = m === 2 ? 6 : 10;
        for (let a = 0; a < 90; a++) for (let k = 0; k < 3; k++) p.dot(32 + Math.cos((a / 90) * 6.283) * (r - k), 31 + Math.sin((a / 90) * 6.283) * (r - k), k === 1 ? '#ffffff' : tone);
        if (m !== 2) flat(p, 32, 31, 3, 3, tone), p.dot(30, 29, '#ffffff', 2, 2);
      }
      p.dot(18, 20, '#5a4aa8', 8, 1);
      p.dot(17, 22, '#5a4aa8', 3, 1);
      p.dot(31, 1, '#8a84c0', 3, 6);
      flat(p, 32, 3, 3, 3, tone);
      for (const x of [6, 57]) p.dot(x - 2, 25, '#8a84c0', 5, 12), p.dot(x - 1, 28, tone, 3, 6);
    },
    gran(p, m) {
      egg(p, 32, 68, 24, 16, '#7a5ad0');
      egg(p, 32, 14, 11, 9, '#eeeaff', 0.7);
      egg(p, 32, 36, 17, 18, '#ffd4b4', 0.6);
      poly(p, [[13, 38], [15, 22], [32, 16], [49, 22], [51, 38], [44, 28], [32, 24], [20, 28]], '#eeeaff');
      for (const x of [24, 40]) for (let a = 0; a < 36; a++) p.dot(x + Math.cos((a / 36) * 6.283) * 6, 37 + Math.sin((a / 36) * 6.283) * 6, '#5fc8ff');
      eyes(p, 22, 38, 34, 1, { w: 4 });
      cheeks(p, 20, 44, 45);
      smile(p, 32, 46, 9, m);
      p.dot(29, 9, '#ff5f98', 6, 3);
    },
  };
  const face = (id, mood = 0) =>
    keep(`face${id}${mood}`, () => {
      const p = paper(64, 64);
      if (id === 'warm') people.zero(p, mood, true);
      else people[id](p, mood);
      return finish(p);
    });

  // ---------- pictures on the cards, 80 x 80 ----------
  // A portrait in front of the neon arena
  function card(id, mood = 0, tone = '#ff3d9a') {
    return keep(`card${id}${mood}${tone}`, () => {
      const p = paper(80, 80);
      for (let y = 0; y < 80; y++) p.dot(0, y, mix('#0a0a3c', mix(tone, '#0a0a3c', 0.62), y / 80), 80, 1);
      for (let r = 0; r < 3; r++) for (let x = -4 + (r % 2) * 5; x < 80; x += 10) p.c.globalAlpha = 0.5 + r * 0.16, p.c.drawImage(fan((x * 7 + r * 3) & 7, (x + r) % 3 === 0).canvas, x, 12 + r * 11);
      p.c.globalAlpha = 1;
      p.dot(0, 4, '#ffffff', 80, 1);
      p.dot(0, 3, '#38c8ff', 40, 3);
      p.dot(40, 3, tone, 40, 3);
      p.dot(0, 4, '#ffffff', 80, 1);
      p.dot(0, 58, '#0b1450', 80, 22);
      p.dot(0, 57, tone, 80, 2);
      p.dot(0, 57, '#ffffff', 80, 1);
      for (let y = 63; y < 80; y += 6) for (let x = (y % 12) / 2; x < 80; x += 7) p.dot(x, y, '#2f8fd8');
      p.c.drawImage(face(id, mood).canvas, 8, 16);
      return p;
    });
  }
  // The city on the hill, with n of ten lights back on
  function city(n) {
    return keep('city' + n, () => {
      const p = paper(80, 80),
        full = n >= 10;
      for (let y = 0; y < 60; y++) p.dot(0, y, mix('#070524', full ? '#7a2f8a' : '#1c1450', (y / 60) ** 1.6), 80, 1);
      for (let i = 0; i < 26; i++) p.dot((i * 37) % 80, (i * 23) % 34, i % 3 ? '#8f8ad0' : '#ffffff');
      flat(p, 62, 14, 7, 7, '#ffeec0');
      flat(p, 59, 12, 6, 6, '#1a1048');
      for (let i = 0; i < 10; i++) {
        const lit = i < n,
          w = 8,
          h = 16 + ((i * 29) % 25),
          x = i * 8;
        p.dot(x, 66 - h, lit ? '#2a2470' : '#0f0b34', w, h);
        p.dot(x, 66 - h, lit ? '#6a5ad0' : '#1c1650', w, 1);
        for (let y = 0; y < h - 4; y += 4) for (let k = 0; k < 2; k++) p.dot(x + 1 + k * 4, 69 - h + y, lit ? ((i + y + k) % 5 ? '#ffd86a' : '#5fe8ff') : '#1a1448', 2, 2);
        if (lit) p.dot(x + 3, 62 - h, ['#ff5fa8', '#5fe8ff', '#ffe14a'][i % 3], 2, 4);
      }
      p.dot(0, 66, '#0a0730', 80, 14);
      for (let i = 0; i < n * 5; i++) p.dot((i * 31) % 80, 68 + ((i * 13) % 11), i % 2 ? '#c8a04a' : '#3a78c0', 3, 1);
      return p;
    });
  }
  // Grandmother's mallet between the player and Zero
  const friends = () =>
    keep('friends', () => {
      const p = paper(80, 80);
      p.c.drawImage(city(10).canvas, 0, -14);
      p.dot(0, 56, '#101a60', 80, 24);
      p.dot(0, 55, '#5fe8ff', 80, 2);
      p.dot(0, 55, '#ffffff', 80, 1);
      for (let y = 61; y < 80; y += 6) for (let x = (y % 12) / 2; x < 80; x += 7) p.dot(x, y, '#2f8fd8');
      p.c.drawImage(face('dawn', 1).canvas, 0, 0, 64, 64, -3, 22, 44, 44);
      p.c.drawImage(face('warm', 1).canvas, 0, 0, 64, 64, 39, 20, 44, 44);
      const m = mallet(11, '#2f9cff');
      p.c.drawImage(m.canvas, 40 - m.ax, 70 - m.ay);
      return p;
    });
  const medal = keep('medal', () => {
    const p = paper(15, 15);
    flat(p, 7.5, 7.5, 7, 7, '#b8641b');
    flat(p, 7.5, 7, 6.4, 6.4, '#ffd23c');
    poly(p, [[7.5, 2], [9.3, 5.6], [13, 6], [10.2, 8.6], [11, 12.4], [7.5, 10.4], [4, 12.4], [4.8, 8.6], [2, 6], [5.7, 5.6]], '#fff6c8');
    return p;
  });

  window.HockeyArt = { paper, mix, mallet, puck, glow, fan, face, card, city, friends, medal, flat };
})();
