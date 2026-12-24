'use strict';
// Every picture is made here, pixel by pixel. The glass blocks match the arcade cover.
(() => {
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(Math.round(x), Math.round(y), dx, dy)) };
  };
  const mix = (a, b, t) => {
    const at = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
    return '#' + [0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0')).join('');
  };
  const cache = new Map();
  const keep = (id, make) => cache.get(id) || (cache.set(id, make()), cache.get(id));
  const INK = '#160a30';

  // ---------- numbers ----------
  const wide = ['01110110111101111011110110111001110', '00110011100011000110001100011001111', '01110110110001100110011001100011111', '11110000110001101110000110001111110', '00011001110101110011111110001100011', '11111110001111000011000111101101110', '01110110001100011110110111101101110', '11111000110001100110001100110001100', '01110110111101101110110111101101110', '01110110111101101111000110011001110'].map((s) => s.match(/.{5}/g));
  function digits(p, n, cx, cy, room, front, back) {
    const text = String(n);
    let kx = 2,
      ky = 2;
    if (text.length * 6 * kx - kx > room) (kx = text.length > 3 ? 1 : 2), text.length * 6 * kx - kx > room && (kx = 1);
    if (kx === 1 && room < 30) ky = 1;
    // four digits: thin columns, full height
    const w = text.length * 6 * kx - kx,
      x0 = Math.round(cx - w / 2),
      y0 = Math.round(cy - 3.5 * ky);
    const each = (dx, dy, color) =>
      [...text].forEach((d, i) => wide[d].forEach((row, y) => [...row].forEach((b, x) => b === '1' && p.dot(x0 + (i * 6 + x) * kx + dx, y0 + y * ky + dy, typeof color === 'function' ? color(y) : color, kx, ky))));
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 2], [0, 2], [-1, 1], [1, 1]]) each(a, b, back);
    each(0, 0, front);
  }

  // ---------- glass ----------
  const tones = { 2: '#1fa8a4', 4: '#2fd6c8', 8: '#3a9cf0', 16: '#5a68f0', 32: '#9a4cf0', 64: '#d83cc0', 128: '#e8305e', 256: '#e02c2c', 512: '#ee5a1c', 1024: '#f08a14', 2048: '#d8142c', 4096: '#8a1cc8', 8192: '#3a2ad0' };
  const tone = (v) => tones[v] || '#2a1a6a';
  const gems = { sun: '#ffd23c', ice: '#bdf4ff', stone: '#c9b59a', void: '#b46cff' };
  function glass(p, T, base, rim) {
    const dark = mix(base, '#12063a', 0.45),
      deep = mix(base, '#0a0428', 0.72),
      pale = mix(base, '#ffffff', 0.36),
      light = mix(base, '#ffffff', 0.7);
    const e = Math.max(2, Math.round(T / 13)),
      cut = Math.max(2, Math.round(T / 12)); // the corners are cut off
    const inside = (x, y, m) => {
      const a = Math.min(x, T - 1 - x) - m,
        b = Math.min(y, T - 1 - y) - m;
      return a >= 0 && b >= 0 && a + b >= cut - m * 0.5;
    };
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        if (!inside(x, y, 0)) continue;
        let c;
        if (!inside(x, y, 1)) c = deep;
        else if (!inside(x, y, 1 + e)) {
          const up = y - x < 0 ? y < T - 1 - x : false,
            left = x < T - 1 - y && !up;
          c = up || (y < 1 + e && x < T - 2) ? (rim ? '#fff3b0' : light) : left ? (rim ? '#ffd23c' : pale) : rim ? '#b8620c' : dark;
        } else if (!inside(x, y, 2 + e)) c = rim ? '#7a1420' : deep;
        else {
          const d = (x + y) / T;
          c = mix(base, dark, Math.min(1, Math.max(0, d * 0.55 - 0.2 + ((x + y) % 2) * 0.05)));
          if ((d > 0.52 && d < 0.68) || (d > 0.76 && d < 0.81)) c = mix(c, pale, 0.42);
        }
        p.dot(x, y, c);
      }
    p.dot(e + 2, e + 2, '#ffffff', Math.max(2, T >> 3), Math.max(1, T >> 4));
    p.dot(e + 2, e + 2, '#ffffff', Math.max(1, T >> 4), Math.max(2, T >> 3));
    p.dot(T - e - 5, T - e - 4, pale, 3, 1);
  }
  function sign(p, el, x, y) {
    // a seal in the corner tells the element, by shape as well as colour
    const c = gems[el];
    const map = {
      sun: ['..#..', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '..#..'],
      ice: ['..#..', '#.#.#', '.###.', '##.##', '.###.', '#.#.#', '..#..'],
      stone: ['.....', '.###.', '#####', '##.##', '#####', '.###.', '.....'],
      void: ['.###.', '#...#', '#.#.#', '#..##', '#....', '.####', '.....'],
    }[el];
    p.dot(x - 1, y, INK, 9, 11);
    p.dot(x, y - 1, INK, 7, 13);
    map.forEach((r, b) => [...r].forEach((q, a) => q === '#' && p.dot(x + 1 + a, y + 2 + b, c)));
  }
  function tile(v, T, el, wild) {
    const p = paper(T, T);
    if (wild) {
      const hues = ['#ff5a7a', '#ffb03c', '#f6ec5a', '#4ae0a0', '#48b0ff', '#b070ff'];
      glass(p, T, '#ffffff');
      for (let y = 4; y < T - 4; y++) for (let x = 4; x < T - 4; x++) p.dot(x, y, mix(hues[Math.floor(((x + y) / T) * 3.4) % 6], '#ffffff', (x + y) % 2 ? 0.05 : 0.2));
      star5(p, T / 2, T / 2, T * 0.3, '#ffffff', INK);
      return p;
    }
    glass(p, T, tone(v), v >= 1024);
    if (el) {
      const c = gems[el];
      for (let i = 3; i < T - 3; i++) if (i % 2) for (const [x, y] of [[i, 1], [1, i], [i, T - 2], [T - 2, i]]) p.dot(x, y, c);
    }
    const four = v > 999;
    digits(p, v, T / 2, T / 2 + (el ? 3 : 0), T - (four ? 6 : 10), (y) => (v >= 128 ? ['#fffbd8', '#fff3a0', '#ffe25a', '#ffd23c', '#ffc02a', '#ffa81c', '#f0901c'][y] : y < 3 ? '#ffffff' : '#e6fbff'), mix(tone(v), '#0a0428', 0.8));
    if (el) sign(p, el, T - 11, 3);
    return p;
  }
  function star5(p, cx, cy, R, color, rim) {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2,
        d = i % 2 ? R * 0.46 : R;
      return [cx + Math.sin(a) * d, cy - Math.cos(a) * d];
    });
    fill(p, pts, color, rim);
  }
  // A filled polygon with a rim
  function fill(p, points, color, rim) {
    const inside = (x, y) => {
      let on = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[i],
          [bx, by] = points[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
      }
      return on;
    };
    const xs = points.map((q) => q[0]),
      ys = points.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)) - 1; y <= Math.max(...ys) + 1; y++)
      for (let x = Math.floor(Math.min(...xs)) - 1; x <= Math.max(...xs) + 1; x++) {
        if (inside(x + 0.5, y + 0.5)) p.dot(x, y, typeof color === 'function' ? color(x, y) : color);
        else if (rim && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inside(x + a + 0.5, y + b + 0.5))) p.dot(x, y, rim);
      }
  }
  function rock(T) {
    const p = paper(T, T),
      m = T / 2;
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const a = Math.atan2(y - m, x - m),
          r = Math.hypot(x - m + 0.5, y - m + 0.5),
          R = m - 2 - 1.6 * Math.sin(a * 3 + 1) - 1.2 * Math.sin(a * 5);
        if (r > R) continue;
        const k = (x - m) * 0.5 + (y - m) * 0.8 + (((x * 7 + y * 13 + x * y) % 5) - 2) * 1.2;
        p.dot(x, y, r > R - 1.3 ? '#1a1030' : k < -m * 0.45 ? '#c2a8a0' : k < 0 ? '#93798a' : k < m * 0.45 ? '#6a5470' : '#453556');
      }
    for (const [x, y, r] of [[0.36, 0.38, 0.1], [0.62, 0.56, 0.13], [0.4, 0.7, 0.07]]) for (let b = -r * T; b < r * T; b++) for (let a = -r * T; a < r * T; a++) if (Math.hypot(a, b) < r * T) p.dot(x * T + a, y * T + b, a + b < 0 ? '#3a2a4c' : '#8a7084');
    for (let i = 0; i < T * 0.34; i++) p.dot(T * 0.55 + i * 0.7, T * 0.2 + i + (i % 3), '#ff8a3a');
    return p;
  }
  function frost(T) {
    const p = paper(T, T);
    p.c.globalAlpha = 0.42;
    p.dot(1, 1, '#a8ecff', T - 2, T - 2);
    p.c.globalAlpha = 1;
    for (let i = 0; i < T; i++) for (const [x, y, k] of [[i, 0, 0], [0, i, 1], [i, T - 1, 2], [T - 1, i, 3]]) {
      const n = 1 + ((i * 7 + k * 5) % 4 === 0) + ((i * 5 + k) % 7 === 0) * 2;
      if (k === 0) p.dot(x, 0, '#e8fdff', 1, n);
      if (k === 1) p.dot(0, y, '#e8fdff', n, 1);
      if (k === 2) p.dot(x, T - n, '#8fd8f8', 1, n);
      if (k === 3) p.dot(T - n, y, '#8fd8f8', n, 1);
    }
    for (const [x, y, dx, dy, n] of [[3, T * 0.3, 1, -0.7, T * 0.3], [T * 0.6, T - 4, 0.8, -1, T * 0.32], [T * 0.15, T * 0.8, 1, 0.3, T * 0.25]]) for (let i = 0; i < n; i++) p.dot(x + i * dx, y + i * dy, '#ffffff');
    return p;
  }

  // ---------- faces, thought of as 48 x 48 and drawn at any size ----------
  function draw(make, mood, size) {
    const s = size / 48,
      p = paper(size, size);
    const dot = (x, y, color, w = 1, h = 1) => p.dot(x * s, y * s, color, Math.max(1, Math.round((x + w) * s) - Math.round(x * s)), Math.max(1, Math.round((y + h) * s) - Math.round(y * s)));
    const k = {
      mood, dot,
      shape: (pts, color, rim = INK) => fill(p, pts.map(([x, y]) => [x * s, y * s]), typeof color === 'function' ? (x, y) => color(x / s, y / s) : color, rim),
      ball(cx, cy, rx, ry, [a, b, c, d], cut) {
        for (let y = Math.floor((cy - ry) * s) - 1; y <= (cy + ry) * s + 1; y++)
          for (let x = Math.floor((cx - rx) * s) - 1; x <= (cx + rx) * s + 1; x++) {
            if (cut && !cut(x / s, y / s)) continue;
            const u = (x + 0.5 - cx * s) / (rx * s),
              v = (y + 0.5 - cy * s) / (ry * s),
              r = Math.hypot(u, v);
            if (Math.hypot((x + 0.5 - cx * s) / (rx * s + 1.1), (y + 0.5 - cy * s) / (ry * s + 1.1)) > 1) continue;
            const q = u * 0.45 + v * 0.7 + ((x + y) % 2) * 0.1;
            p.dot(x, y, r > 1 ? INK : q < -0.5 ? a : q < 0.12 ? b : q < 0.58 ? c : d);
          }
      },
      line(x0, y0, x1, y1, color, w = 2) {
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * s * 1.5);
        for (let i = 0; i <= n; i++) dot(x0 + ((x1 - x0) * i) / n - w / 2, y0 + ((y1 - y0) * i) / n - w / 2, color, w, w);
      },
      eyes(a, b, y, { ink = INK, white = '#ffffff', glow } = {}) {
        for (const [x, q] of [[a, 1], [b, -1]]) {
          if (mood === 'hurt') k.line(x - 2, y - 2, x + 2, y, ink, 1.5), k.line(x + 2, y, x - 2, y + 2, ink, 1.5);
          else if (mood === 'happy') k.line(x - 3, y + 1, x, y - 2, ink, 1.6), k.line(x, y - 2, x + 3, y + 1, ink, 1.6);
          else {
            dot(x - 2, y - 3, glow || ink, 4, 6);
            if (glow) dot(x - 1, y - 2, mood === 'angry' ? '#ff3a4a' : '#ffffff', 2, 4);
            else dot(x - 1, y - 2, white, 1.6, 2);
            if (mood === 'angry') k.line(x - 4, y - 4 - (q > 0 ? 2.5 : -0.5), x + 4, y - 4 + (q > 0 ? 0.5 : -2.5), ink, 1.8);
          }
        }
      },
      mouth(x, y, ink = INK) {
        if (mood === 'angry') k.shape([[x - 6, y - 1], [x + 6, y - 1], [x + 4, y + 6], [x - 4, y + 6]], '#8a1830', ink), dot(x - 4, y, '#ffffff', 2, 2), dot(x + 2, y, '#ffffff', 2, 2);
        else if (mood === 'hurt') for (let i = -3; i < 3; i++) dot(x + i, y + (i & 1), ink);
        else if (mood === 'happy') k.shape([[x - 4, y], [x + 4, y], [x, y + 4]], '#d8406a', ink);
        else k.line(x - 3, y, x, y + 1.5, ink, 1.2), k.line(x, y + 1.5, x + 3, y, ink, 1.2);
      },
      star: (x, y, R, color, rim) => star5(p, x * s, y * s, R * s, color, rim),
      both(f) {
        f((x) => x), f((x) => 48 - x);
      },
    };
    make(k);
    return p;
  }
  const fur = (a, b, c) => (x, y) => (x + y < 38 ? a : x + y < 62 ? b : c);
  const people = {
    // You: an ember in a cube of glass
    smith(k) {
      k.shape([[17, 9], [22, 1], [24, 7], [29, 3], [31, 10]], '#ffb03c');
      k.shape([[20, 10], [24, 4], [28, 10]], '#fff3a0', null);
      k.shape([[7, 13], [11, 9], [37, 9], [41, 13], [41, 38], [37, 42], [11, 42], [7, 38]], '#ffc83c');
      k.shape([[10, 14], [13, 12], [36, 12], [38, 15], [38, 37], [35, 39], [13, 39], [10, 36]], (x, y) => (x + y < 38 ? '#ff6a5a' : x + y > 44 && x + y < 52 ? '#ff7a6a' : x + y < 60 ? '#e02c3a' : '#a81434'), null);
      k.dot(12, 13, '#ffffff', 5, 2);
      k.dot(12, 13, '#ffffff', 2, 5);
      k.eyes(18, 30, 25);
      k.mouth(24, 30);
      k.both((x) => k.dot(x(14) - 1, 29, '#ffb03c', 3, 2));
      k.both((x) => k.shape([[x(12), 42], [x(20), 42], [x(20), 47], [x(10), 47]], '#7a3a1a'));
    },
    fox(k) {
      for (const [x, h, c] of [[8, 16, '#ff6a2a'], [40, 17, '#ff6a2a'], [24, 21, '#ffb23c']]) k.shape([[x - 8, 24], [x - 3, 24 - h * 0.6], [x + 2, 24 - h], [x + 4, 24 - h * 0.5], [x + 8, 24]], c, null);
      k.both((x) => k.shape([[x(6), 26], [x(8), 5], [x(22), 16]], '#e0561c'));
      k.both((x) => k.shape([[x(9), 20], [x(10), 10], [x(17), 16]], '#4a1840', null));
      k.shape([[5, 24], [13, 14], [35, 14], [43, 24], [40, 33], [24, 46], [8, 33]], fur('#ffb45a', '#f47c2a', '#d0521c'));
      k.shape([[5, 27], [16, 28], [24, 34], [32, 28], [43, 27], [39, 34], [24, 46], [9, 34]], '#fff0dc', null);
      k.star(24, 19, 5, '#fff3a0');
      k.eyes(16, 32, 26);
      k.shape([[21, 35], [27, 35], [24, 39]], INK, null);
      if (k.mood === 'angry') k.mouth(24, 37);
    },
    owl(k) {
      k.both((x) => k.shape([[x(8), 20], [x(5), 2], [x(20), 11]], '#5a8ad8'));
      k.ball(24, 27, 20, 20, ['#e8f8ff', '#a8d4f8', '#6a9ce8', '#4468c0']);
      k.both((x) => k.shape([[x(4), 24], [x(1), 38], [x(9), 45], [x(11), 30]], '#4a70c8'));
      for (let y = 34; y < 46; y += 4) for (let x = 15 + (y % 8 ? 2 : 0); x < 34; x += 5) k.dot(x, y, '#e8f8ff', 2, 2);
      k.both((x) => k.ball(x(15), 23, 9, 9, ['#ffffff', '#f0fbff', '#d8ecff', '#b8d4f8']));
      k.eyes(16, 32, 24);
      k.shape([[20, 27], [28, 27], [24, 36]], k.mood === 'angry' ? '#ff7a2a' : '#ffc83c');
      for (const [x, y] of [[3, 8], [44, 14], [24, 3]]) k.dot(x - 1, y, '#e8fdff', 3), k.dot(x, y - 1, '#e8fdff', 1, 3);
    },
    turtle(k) {
      k.shape([[2, 32], [6, 14], [16, 4], [32, 4], [42, 14], [46, 32], [40, 40], [8, 40]], (x, y) => ((Math.floor(x / 7 + (Math.floor(y / 7) % 2) / 2) + Math.floor(y / 7)) % 2 ? '#7a6a80' : '#988498'));
      for (const [x, y, r] of [[14, 13, 4], [33, 12, 5], [24, 8, 3], [40, 26, 3], [8, 27, 3]]) k.ball(x, y, r, r, ['#ffb070', '#ff7a3a', '#b84a2a', '#6a2a30']);
      k.both((x) => k.ball(x(8), 42, 7, 5, ['#b0e090', '#78b860', '#4a8a50', '#2a5a44']));
      k.ball(24, 31, 14, 13, ['#d0f0a8', '#94cc70', '#5c9c58', '#356a4c']);
      k.eyes(18, 30, 28);
      k.mouth(24, 35);
      k.both((x) => k.dot(x(14) - 1, 33, '#ff9a7a', 3, 2));
    },
    crab(k) {
      for (const y of [32, 37, 42]) k.both((x) => (k.line(x(12), y - 4, x(3), y + 1, INK, 4), k.line(x(12), y - 4, x(3), y + 1, '#c87a24', 2)));
      k.both((x) => (k.ball(x(8), 14, 7, 8, ['#ffe890', '#f0b83c', '#c87a24', '#8a4a1c']), k.shape([[x(4), 4], [x(10), 4], [x(7), 14]], '#1a0f3a', null), k.line(x(9), 21, x(14), 27, '#c87a24', 4)));
      k.ball(24, 31, 16, 13, ['#ffe890', '#f0b83c', '#c87a24', '#8a4a1c']);
      k.ball(24, 34, 9, 8, ['#ffffff', '#f4ecd8', '#dcccb0', '#b8a488']);
      const a = k.mood === 'angry' ? 0.9 : -0.5;
      k.line(24, 34, 24 + Math.sin(a) * 6, 34 - Math.cos(a) * 6, '#e0304a', 2);
      k.line(24, 34, 24 - Math.sin(a) * 6, 34 + Math.cos(a) * 6, '#3a5ac8', 2);
      k.both((x) => (k.line(x(18), 20, x(18), 14, INK, 2), k.ball(x(18), 13, 4, 4, ['#ffffff', '#ffffff', '#f0f0ff', '#d0d0f0'])));
      k.eyes(18, 30, 13);
    },
    moth(k) {
      k.both((x) => {
        const l = x(1) === 1;
        k.shape([[x(22), 24], [x(12), 5], [x(1), 4], [x(2), 20], [x(10), 28]], (a, b) => ((a + b) % 14 < 4 ? '#ffffff' : l ? '#6ad8f0' : '#f088d0'));
        k.shape([[x(22), 26], [x(8), 29], [x(4), 42], [x(14), 45], [x(22), 36]], (a, b) => ((a + b) % 12 < 3 ? '#ffffff' : l ? '#3a9ce0' : '#c058c0'));
        k.ball(x(8), 14, 4, 4, ['#fff3a0', '#ffd23c', '#e08a2a', '#9a4a2a']);
        k.line(x(21), 14, x(15), 3, '#4a2a6a', 1.5);
        k.ball(x(15), 3, 2, 2, ['#fff3a0', '#ffd23c', '#ffd23c', '#e08a2a']);
      });
      k.ball(24, 36, 6, 10, ['#e8d8ff', '#b898e0', '#8464b8', '#543a88']);
      k.ball(24, 22, 9, 9, ['#ffffff', '#ecdcff', '#bfa0e8', '#8464b8']);
      k.eyes(20, 28, 22);
      k.mouth(24, 26);
    },
    jelly(k) {
      const wave = k.mood === 'angry' ? 3 : 1.6;
      for (let i = 0; i < 7; i++) for (let y = 28; y < 47 - (i % 2) * 5; y++) {
        const x = 6 + i * 6 + Math.sin(y * 0.45 + i) * wave;
        k.dot(x - 1, y, INK, 5), k.dot(x, y, i % 2 ? '#c88aff' : '#7a4ad8', 3);
      }
      k.ball(24, 22, 21, 19, ['#f4dcff', '#c08cf4', '#8450d0', '#50289a'], (x, y) => y < 32);
      k.ball(24, 12, 9, 7, ['#2a1050', '#160830', '#0a0420', '#000008']);
      for (let i = 0; i < 40; i++) {
        const a = i * 0.32;
        k.dot(24 + Math.cos(a) * (9 - i * 0.16), 12 + Math.sin(a) * (6.6 - i * 0.12), i % 3 ? '#ffb23c' : '#fff3c0');
      }
      k.eyes(16, 32, 25);
      k.mouth(24, 28);
    },
    whale(k) {
      for (const [x, y] of [[18, 6], [24, 2], [30, 6], [14, 9], [34, 9]]) k.ball(x, y, 3, 3, ['#ffffff', '#c8f4ff', '#80d0f0', '#58a8e0']);
      k.both((x) => k.shape([[x(8), 32], [x(0), 24], [x(0), 40], [x(6), 43]], '#2a58b8'));
      k.ball(24, 28, 21, 18, ['#9cd4ff', '#4a94e8', '#2f68c8', '#1f3f94']);
      k.ball(24, 38, 17, 10, ['#ffffff', '#e8f4ff', '#c0dcf4', '#94b8e0'], (x, y) => y > 33);
      for (let x = 12; x < 37; x += 4) k.line(x, 37, x, 45, '#94b8e0', 1);
      k.eyes(13, 35, 26);
      if (k.mood === 'angry') k.shape([[10, 32], [38, 32], [32, 42], [16, 42]], '#5a1840');
      else k.line(9, 32, 39, 32, INK, 1.4);
      k.star(24, 19, 4.5, '#aef4ff');
    },
    hare(k, dark) {
      const t = dark ? ['#a89cf0', '#6a5cc8', '#483a98', '#2e2468'] : ['#ffffff', '#fff4d8', '#f0d8a8', '#d0a878'];
      const bend = k.mood === 'hurt' ? 6 : 0;
      k.shape([[10, 22], [8 - bend, 2 + bend], [15 - bend, 0 + bend], [21, 20]], t[1]);
      k.shape([[27, 20], [32, 0], [39, 3 + bend], [38, 22]], t[1]);
      k.shape([[13, 18], [11 - bend, 5 + bend], [14 - bend, 4 + bend], [18, 18]], dark ? '#c86ad8' : '#ff9ab0', null);
      k.shape([[30, 18], [33, 4], [36, 6 + bend], [35, 18]], dark ? '#c86ad8' : '#ff9ab0', null);
      k.ball(24, 31, 18, 15, t);
      k.shape([[24, 16], [29, 20], [27, 25], [21, 25], [19, 20]], dark ? '#ffe27a' : '#8a7ae0');
      k.eyes(16, 32, 31, dark ? { ink: '#160a30', white: '#ffe27a' } : {});
      k.dot(22, 35, '#ff6a8a', 4, 2);
      k.mouth(24, 38);
      k.both((x) => k.dot(x(11) - 2, 36, dark ? '#c86ad8' : '#ffb0a0', 4, 2));
    },
    dusk: (k) => people.hare(k, true),
    stag(k) {
      const ice = (x, y) => ((x + y) % 5 < 2 ? '#ffffff' : '#9ce4ff');
      k.both((x) => {
        for (const l of [[17, 16, 9, 9], [9, 9, 8, 0], [9, 9, 1, 8], [13, 12, 15, 2], [5, 9, 3, 2]]) k.line(x(l[0]), l[1], x(l[2]), l[3], INK, 4.4);
        for (const l of [[17, 16, 9, 9], [9, 9, 8, 0], [9, 9, 1, 8], [13, 12, 15, 2], [5, 9, 3, 2]]) k.line(x(l[0]), l[1], x(l[2]), l[3], '#aeeaff', 2.4);
        k.shape([[x(13), 22], [x(1), 19], [x(4), 28], [x(12), 28]], '#7aa8e0');
      });
      k.shape([[18, 14], [21, 6], [24, 12], [27, 6], [30, 14]], ice);
      k.shape([[11, 20], [18, 14], [30, 14], [37, 20], [35, 32], [30, 45], [18, 45], [13, 32]], fur('#f4fcff', '#b8dcf8', '#7aa4dc'));
      k.shape([[18, 34], [30, 34], [30, 44], [18, 44]], '#f4fcff', null);
      k.eyes(17, 31, 26, { glow: '#1a2a6a' });
      k.shape([[20, 37], [28, 37], [24, 41]], '#2a3a7a', null);
      k.star(24, 20, 3.6, '#5ad0ff', null);
      if (k.mood === 'angry') k.both((x) => (k.dot(x(12) - 3, 40, '#e8fdff', 5, 2), k.dot(x(8) - 3, 43, '#aeeaff', 5, 2)));
    },
    lion(k) {
      const heat = k.mood === 'happy' ? ['#fff8c0', '#ffd84a'] : ['#ffb23c', '#ff5a2a'];
      const ring = (n, R, r, c, o) =>
        k.shape(Array.from({ length: n * 2 }, (_, i) => [24 + Math.sin((i / n) * Math.PI + o) * (i % 2 ? r : R), 25 - Math.cos((i / n) * Math.PI + o) * (i % 2 ? r : R)]), c, null);
      ring(14, 25, 17, heat[1], 0.1);
      ring(14, 21.5, 16, heat[0], 0.3);
      k.both((x) => k.ball(x(11), 12, 5, 5, ['#5a3a90', '#38206a', '#20104a', '#120830']));
      k.ball(24, 25, 15.5, 15, ['#5a3a98', '#33186c', '#1c0c48', '#0e0428']);
      k.shape([[17, 30], [31, 30], [28, 38], [20, 38]], '#4a2a88', null);
      k.eyes(18, 30, 23, { ink: '#ffe27a', glow: '#ffe27a' });
      k.shape([[21, 28], [27, 28], [24, 32]], '#ffb23c', null);
      if (k.mood === 'angry') k.mouth(24, 34, '#ffb23c');
      else k.line(20, 35, 24, 33, '#ffb23c', 1.2), k.line(24, 33, 28, 35, '#ffb23c', 1.2);
      k.star(24, 15, 3.2, '#fff3a0', null);
    },
    heart(k) {
      // the heart of the galaxy, asleep: the great block of the cover
      for (let i = 0; i < 16; i++) k.line(24, 24, 24 + Math.sin(i * 0.393) * (i % 2 ? 24 : 19), 24 + Math.cos(i * 0.393) * (i % 2 ? 24 : 19), i % 2 ? '#ffb23c' : '#ff6a2a', 1.6);
      k.shape([[6, 12], [10, 8], [38, 8], [42, 12], [42, 37], [38, 41], [10, 41], [6, 37]], '#ffc83c');
      k.shape([[10, 13], [13, 12], [36, 12], [38, 14], [38, 36], [35, 38], [13, 38], [10, 35]], (x, y) => (x + y < 40 ? '#ff5a4a' : x + y > 45 && x + y < 53 ? '#ff6a5a' : '#c81a34'), null);
      k.star(24, 25, 10, '#fff3a0');
    },
  };
  const portrait = (id, mood = 'calm', size = 48) => keep(`${id} ${mood} ${size}`, () => draw(people[id], mood, size));

  // ---------- signs, 16 x 16 ----------
  const L = (k, list, c, w) => list.forEach((l) => k.line(...l, c, w));
  const signs = {
    rock: (k) => (k.ball(27, 29, 14, 13, ['#c2a8a0', '#93798a', '#6a5470', '#453556']), L(k, [[4, 4, 14, 14], [4, 14, 10, 20], [15, 3, 21, 9]], '#ff9a3a', 4)),
    freeze: (k) => L(k, [[24, 4, 24, 44], [6, 14, 42, 34], [42, 14, 6, 34]], '#aeeaff', 5),
    pit: (k) => (k.ball(24, 24, 19, 19, ['#b46cff', '#8a3ae0', '#6a24b8', '#4a1890']), k.ball(24, 24, 11, 11, ['#0a0420', '#0a0420', '#0a0420', '#0a0420'])),
    swap: (k) => (L(k, [[6, 16, 38, 16], [30, 8, 40, 16], [30, 24, 40, 16]], '#ff8ad0', 5), L(k, [[42, 34, 10, 34], [18, 26, 8, 34], [18, 42, 8, 34]], '#6ad8f0', 5)),
    pull: (k) => L(k, [[24, 4, 24, 40], [24, 42, 10, 28], [24, 42, 38, 28], [8, 6, 8, 18], [40, 6, 40, 18]], '#5ab8ff', 6),
    lock: (k) => (L(k, [[14, 24, 14, 12], [14, 12, 24, 6], [24, 6, 34, 12], [34, 12, 34, 24]], '#d8dcec', 5), k.shape([[8, 22], [40, 22], [40, 44], [8, 44]], '#ffc83c'), k.dot(22, 29, INK, 5, 9)),
    shield: (k) => (k.shape([[6, 8], [24, 3], [42, 8], [40, 28], [24, 45], [8, 28]], '#6a9cf0'), k.shape([[12, 12], [24, 9], [24, 38], [13, 26]], '#c8e4ff', null)),
    walk: (k) => L(k, [[6, 24, 40, 24], [26, 10, 41, 24], [26, 38, 41, 24]], '#ffe27a', 7),
    roar: (k) => (k.shape([[4, 12], [44, 12], [36, 40], [12, 40]], '#e0304a'), [8, 18, 28].forEach((x) => k.shape([[x, 12], [x + 10, 12], [x + 5, 24]], '#ffffff', null)), [14, 25].forEach((x) => k.shape([[x, 40], [x + 9, 40], [x + 4.5, 30]], '#ffffff', null))),
    fight: (k) => (L(k, [[8, 8, 38, 38]], '#e8ecff', 6), L(k, [[40, 8, 10, 38]], '#e8ecff', 6), L(k, [[6, 32, 16, 42], [42, 32, 32, 42]], '#ffb23c', 6)),
    elite: (k) => (k.star(24, 25, 22, '#ff5a4a'), k.star(24, 26, 11, '#ffe27a', null)),
    rest: (k) => (k.shape([[14, 30], [24, 4], [34, 30], [24, 40]], '#ffb23c'), k.shape([[19, 32], [24, 18], [29, 32], [24, 38]], '#fff3a0', null), L(k, [[8, 43, 40, 43]], '#a86a3a', 6)),
    gate: (k) => (k.shape([[8, 44], [8, 16], [16, 5], [32, 5], [40, 16], [40, 44]], '#7a6ad8'), k.shape([[15, 44], [15, 19], [20, 12], [28, 12], [33, 19], [33, 44]], '#1a0f48', null), k.star(24, 28, 8, '#aef4ff', null)),
    boss: (k) => (k.shape([[4, 40], [4, 12], [14, 24], [24, 6], [34, 24], [44, 12], [44, 40]], '#ffc83c'), k.dot(21, 28, '#e0304a', 6, 7)),
    heart: (k) => (k.shape([[24, 43], [4, 22], [4, 11], [12, 5], [20, 7], [24, 13], [28, 7], [36, 5], [44, 11], [44, 22]], '#ff4a6a'), k.dot(10, 11, '#ffd0d8', 7, 6)),
    husk: (k) => k.shape([[24, 43], [4, 22], [4, 11], [12, 5], [20, 7], [24, 13], [28, 7], [36, 5], [44, 11], [44, 22]], '#2a2350', '#6a5f98'),
    undo: (k) => (L(k, [[12, 16, 32, 16], [32, 16, 40, 24], [40, 24, 40, 30], [40, 30, 32, 38], [32, 38, 14, 38]], '#aef4ff', 6), L(k, [[8, 16, 20, 6], [8, 16, 20, 26]], '#aef4ff', 6)),
    hammer: (k) => (L(k, [[22, 22, 40, 42]], '#b06a38', 7), k.shape([[4, 20], [20, 4], [34, 16], [18, 32]], '#c8d0e4')),
    light: (k) => (k.shape([[24, 2], [30, 18], [46, 24], [30, 30], [24, 46], [18, 30], [2, 24], [18, 18]], '#ffe27a'), k.dot(21, 21, '#ffffff', 6, 6)),
    corner: (k) => (L(k, [[8, 42, 8, 8], [8, 8, 42, 8]], '#ffc83c', 7), k.shape([[18, 18], [40, 18], [40, 40], [18, 40]], '#e02c3a')),
    chain: (k) => (k.ball(14, 14, 10, 10, ['#fff3a0', '#ffc83c', '#e8862a', '#a84a1c']), k.ball(34, 34, 10, 10, ['#fff3a0', '#ffc83c', '#e8862a', '#a84a1c']), L(k, [[16, 16, 32, 32]], '#fff3a0', 5)),
    triple: (k) => [4, 17, 30].forEach((y, i) => k.shape([[6, y], [42, y], [42, y + 13], [6, y + 13]], ['#2fd6c8', '#3a9cf0', '#9a4cf0'][i])),
    wild: (k) => (['#ff5a7a', '#ffb03c', '#f6ec5a', '#4ae0a0', '#48b0ff'].forEach((c, i) => k.shape([[4 + i * 8, 6], [12 + i * 8, 6], [12 + i * 8, 42], [4 + i * 8, 42]], c, null)), k.star(24, 25, 15, '#ffffff')),
    heavy: (k) => (k.ball(24, 28, 18, 16, ['#c8b0ff', '#8a60e0', '#5a34b0', '#341a78']), k.shape([[17, 13], [20, 3], [28, 3], [31, 13]], '#d8dcec')),
    small: (k) => [[12, 14, 9], [34, 12, 8], [22, 33, 10], [40, 35, 6]].forEach(([x, y, r]) => k.star(x, y, r, '#fff3a0')),
    twin: (k) => (L(k, [[4, 34, 34, 4], [14, 44, 44, 14]], '#ff8a3a', 7), L(k, [[4, 34, 34, 4], [14, 44, 44, 14]], '#fff3a0', 3)),
    mirror: (k) => (k.ball(24, 22, 17, 19, ['#ffffff', '#c8f0ff', '#8cc8f0', '#5a90d0']), L(k, [[24, 42, 24, 46]], '#ffc83c', 8), L(k, [[16, 26, 28, 10]], '#ffffff', 3)),
    bowl: (k) => (k.shape([[3, 22], [45, 22], [36, 42], [12, 42]], '#5a8ae8'), k.star(24, 14, 11, '#ffe27a')),
    cheap: (k) => (k.shape([[24, 4], [44, 12], [26, 22], [6, 16]], '#d8f0ff'), L(k, [[24, 18, 24, 44]], '#b06a38', 6)),
    first: (k) => (k.shape([[8, 44], [8, 26], [24, 20], [40, 26], [40, 44]], '#9a4cf0'), k.shape([[15, 24], [22, 2], [27, 12], [33, 6], [34, 24]], '#ffb23c')),
    clock: (k) => (k.ball(24, 24, 20, 20, ['#ffffff', '#f4ecd8', '#dcccb0', '#b8a488']), L(k, [[24, 24, 24, 10], [24, 24, 34, 29]], '#3a2a6a', 4)),
    warm: (k) => (k.shape([[10, 44], [6, 24], [10, 20], [14, 26], [14, 8], [19, 7], [21, 20], [23, 5], [28, 5], [29, 20], [33, 8], [37, 10], [38, 34], [32, 44]], '#ffb48a'), k.star(24, 33, 7, '#ff5a3a', null)),
    crush: (k) => (signs.rock(k), L(k, [[14, 24, 24, 30], [24, 30, 20, 40], [24, 30, 36, 24]], '#fff3a0', 3)),
    room: (k) => ([[6, 6], [28, 6], [6, 28], [28, 28]].forEach(([x, y], i) => k.shape([[x, y], [x + 14, y], [x + 14, y + 14], [x, y + 14]], i === 1 ? '#2fd6c8' : '#1c1650', '#7a8ad0'))),
    breath: (k) => (signs.heart(k), k.star(34, 34, 11, '#aef4ff')),
    wait: (k) => (k.shape([[10, 4], [38, 4], [26, 24], [38, 44], [10, 44], [22, 24]], '#c8e4ff'), k.shape([[16, 42], [24, 32], [32, 42]], '#ffb23c', null)),
    low: (k) => (k.shape([[3, 14], [23, 14], [23, 34], [3, 34]], '#1fa8a4'), k.shape([[25, 10], [46, 10], [46, 31], [25, 31]], '#2fd6c8'), L(k, [[24, 38, 24, 46], [20, 42, 28, 42]], '#ffffff', 3)),
    seed: (k) => (k.ball(24, 31, 13, 14, ['#ffe0a0', '#d89a4a', '#a8662a', '#6a3a1c']), k.shape([[24, 18], [26, 4], [40, 3], [36, 14]], '#6ad870')),
    sand: (k) => (k.shape([[8, 4], [40, 4], [26, 24], [40, 44], [8, 44], [22, 24]], '#aef4ff'), k.shape([[14, 7], [34, 7], [24, 20]], '#ffc83c', null), L(k, [[24, 20, 24, 40]], '#ffc83c', 3)),
    echo: (k) => [21, 15, 9].forEach((r, i) => k.ball(24, 24, r, r, Array(4).fill(['#5a34b0', '#a878f0', '#fff3a0'][i]))),
  };
  for (const [el, c] of [['sun', '#ff7a3a'], ['ice', '#3a90d8'], ['stone', '#8a6a5a'], ['void', '#4a1c90']])
    signs['p' + el] = signs[el] = (k) => {
      k.shape([[10, 16], [16, 8], [32, 8], [38, 16], [44, 34], [36, 45], [12, 45], [4, 34]], c);
      L(k, [[15, 11, 33, 11]], '#ffe27a', 4);
      const g = gems[el];
      if (el === 'sun') k.star(24, 30, 11, g);
      if (el === 'ice') L(k, [[24, 19, 24, 41], [14, 24, 34, 36], [34, 24, 14, 36]], g, 3);
      if (el === 'stone') k.ball(24, 30, 10, 9, ['#fff0d8', g, '#9a8468', '#6a5648']);
      if (el === 'void') k.ball(24, 30, 10, 10, [g, g, g, g]), k.ball(24, 30, 6, 6, Array(4).fill('#0a0420'));
    };
  const icon = (id, size = 16) => keep(`i ${id} ${size}`, () => draw(signs[id], 'calm', size));

  window.CosmicArt = {
    paper, mix, tone, gems, portrait, icon, INK, star5, digits,
    tile: (v, T, el, wild) => keep(`t ${v} ${T} ${el || ''} ${wild ? 1 : 0}`, () => tile(v, T, el, wild)),
    rock: (T) => keep('rock ' + T, () => rock(T)),
    frost: (T) => keep('frost ' + T, () => frost(T)),
  };
})();
