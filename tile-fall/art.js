'use strict';
// Every sprite is drawn here, pixel by pixel, after the arcade cover: violet hexagons, a yellow and a blue runner.
(() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(Math.round(x), Math.round(y), dx, dy)) };
  };
  const cut = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, k) => {
    const p = cut(a),
      q = cut(b);
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };
  const grid = (rows, colors) => {
    const p = paper(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((k, x) => colors[k] && p.dot(x, y, colors[k])));
    return p;
  };
  const line = (p, x0, y0, x1, y1, color) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) p.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, color);
  };
  // A ball in five tones, lit from the upper left, with a dark rim
  function ball(p, cx, cy, rx, ry, [rim, dark, base, light, shine]) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const u = (x + 0.5 - cx) / rx,
          v = (y + 0.5 - cy) / ry,
          d = u * u + v * v;
        if (d > 1) continue;
        const edge = ((Math.abs(x + 0.5 - cx) + 1) / rx) ** 2 + v * v > 1 || u * u + ((Math.abs(y + 0.5 - cy) + 1) / ry) ** 2 > 1;
        const lit = -u * 0.55 - v * 0.8 + ((x + y) & 1 ? 0.04 : -0.04);
        p.dot(x, y, edge ? rim : lit > 0.62 ? shine : lit > 0.22 ? light : lit > -0.42 ? base : dark);
      }
  }

  // ---------- tiles ----------
  const W = 32,
    TOP = 18,
    DEEP = 10;
  const half = (y) => 8 + 8 * (1 - Math.abs(y + 0.5 - TOP / 2) / (TOP / 2));
  const span = (y) => [Math.round(16 - half(y)), Math.round(16 + half(y))];
  //            rim light, light, base, dark, side left, front, right, deep edge
  const stuff = {
    p0: ['#f3b4ff', '#b45cf0', '#8d38d4', '#6c27ae', '#551c92', '#47157c', '#350f61', '#1d0838'],
    p1: ['#c9d0ff', '#7d86ee', '#5a60d0', '#4548aa', '#383a90', '#2f3079', '#232460', '#10123a'],
    p2: ['#efc2ff', '#a765d8', '#7f45b4', '#613291', '#4a2674', '#3d1f61', '#2e174b', '#160a28'],
    p3: ['#ffb3c8', '#d3508e', '#a93275', '#82245f', '#691b52', '#561544', '#410f36', '#210620'],
    p4: ['#ffc78a', '#9a4a78', '#74325f', '#56244c', '#441b3f', '#371534', '#290f28', '#130614'],
    i: ['#ffffff', '#bdf3ff', '#7fd4f6', '#53aee0', '#3b86c0', '#2f6ca4', '#235484', '#0f2648'],
    m: ['#e2ff9a', '#8fdc58', '#5cb83c', '#3d9033', '#6a4a86', '#553a70', '#3f2b56', '#1b1028'],
    r: ['#d8d4e4', '#9a96ae', '#77738c', '#5a566e', '#48445a', '#3b384b', '#2c2a39', '#14131c'],
    A: ['#fff6c0', '#ffd65a', '#e8a62e', '#b87420', '#9a5a1c', '#7e4617', '#5e3212', '#2c1608'],
    s: ['#ffe3f4', '#ff9fd2', '#ee6bb2', '#c24a92', '#963a76', '#7c2f62', '#5c224a', '#2a0e24'],
    b: ['#ffd0a8', '#ff7a5c', '#e2403c', '#ae2636', '#8a1c30', '#711628', '#52101f', '#26060f'],
    c: ['#ffffff', '#d6d4f6', '#a9a6de', '#8480c0', '#66629e', '#545088', '#403c6c', '#1c1a38'],
    lit: ['#fffbe0', '#ffe27a', '#ffb93c', '#e8902a', '#b8641f', '#9a4f1a', '#743913', '#341808'],
    '*': ['#e0fff6', '#74ead0', '#36bfae', '#248e8c', '#1f6e74', '#195a62', '#12434c', '#071e26'],
    '=': ['#ffffff', '#a8fff0', '#5fe0d8', '#3bb4b8', '#2b8a96', '#23727e', '#1a5662', '#0a262e'],
    E: ['#fff0b8', '#6a5a90', '#4c3f70', '#382d56', '#3a2f58', '#2f2649', '#231c38', '#100c1c'],
  };
  function hex(kind, v, shade) {
    const p = paper(W, TOP + DEEP + 8), // eight spare rows above for what sticks out
      up = 8,
      col = stuff[kind].map((q) => (shade ? mix(q, '#1a0a26', shade) : q));
    const [rim, light, base, dark, left, front, right, deep] = col;
    // sides
    for (let x = 0; x < W; x++) {
      let low = -1;
      for (let y = TOP / 2; y < TOP; y++) {
        const [a, b] = span(y);
        if (x >= a && x < b) low = y;
      }
      const tone = x < 8 ? left : x < 24 ? front : right,
        rough = kind === 'A' ? DEEP : DEEP - 2 + ((x * 7 + v * 5) % 5 > 2 ? 1 : 0) + (x > 6 && x < 26 ? 1 : 0);
      p.dot(x, up + low + 1, tone, 1, rough);
      p.dot(x, up + low + 1, mix(tone, light, 0.35));
      p.dot(x, up + low + rough - 1, deep, 1, 2);
    }
    p.dot(7, up + TOP - 1, mix(left, light, 0.3), 1, DEEP - 1);
    p.dot(24, up + TOP - 1, deep, 1, DEEP - 1);
    // top
    for (let y = 0; y < TOP; y++) {
      const [a, b] = span(y);
      p.dot(a, up + y, base, b - a);
      for (let x = a; x < b; x++) {
        // broad facets, a bright one along the upper left
        const f = (x - 16) * 0.5 + (y - 9);
        if (f < -8 - (v % 3)) p.dot(x, up + y, light);
        else if (f > 9 + (v % 2) * 2) p.dot(x, up + y, dark);
        else if (v % 3 === 1 && Math.abs(f - 2) < 0.6 && x > 9 && x < 23 && (x + y) & 1) p.dot(x, up + y, light);
      }
      p.dot(a, up + y, y < 9 ? rim : light);
      p.dot(b - 1, up + y, y < 9 ? light : dark);
      if (y < 9) p.dot(a + 1, up + y, light);
    }
    const [a0, b0] = span(0);
    p.dot(a0, up, rim, b0 - a0);
    p.dot(a0 + 1, up + TOP - 1, mix(light, rim, 0.3), b0 - a0 - 2);
    const at = (x, y, c, w, h) => p.dot(x, up + y, c, w, h);
    if (kind === 'm') {
      for (let k = 0; k < 16; k++) {
        const x = 5 + ((k * 13 + v * 5) % 22),
          y = 2 + ((k * 7 + v * 3) % 13),
          [a, b] = span(y);
        if (x > a + 1 && x < b - 2) at(x, y, k % 3 ? light : rim), at(x, y + 1, dark);
      }
      for (let x = 1; x < 31; x += 3) {
        let low = 0;
        for (let y = 9; y < TOP; y++) if (x >= span(y)[0] && x < span(y)[1]) low = y;
        at(x, low + 1, base, 2, 2 + ((x + v) % 3));
      }
    } else if (kind === 'r') {
      for (const [x, y, w] of [[8, 5, 7], [17, 3, 6], [13, 10, 8], [21, 9, 5], [6, 10, 4]]) at(x, y, light, w), at(x, y + 1, dark, w);
    } else if (kind === 'i') {
      for (const [x, y, n] of [[9, 4, 6], [18, 6, 8], [12, 10, 5]]) for (let k = 0; k < n; k++) at(x + k, y + (n >> 1) - (k >> 1), rim);
    } else if (kind === 'A') {
      at(11, 5, dark, 10, 8);
      at(12, 6, '#fff3a8', 8, 6);
      at(14, 7, '#ffffff', 4, 4);
      for (const x of [5, 15, 26]) at(x, 18, rim, 2, 7);
    } else if (kind === 's') {
      at(9, 5, dark, 14, 9);
      at(10, 1, front, 12, 9);
      at(10, 3, rim, 12);
      at(10, 6, rim, 12);
      at(8, -2, light, 16, 4);
      at(9, -3, rim, 14);
      at(8, 2, dark, 16);
      for (const x of [12, 17]) at(x, -1, '#ffffff', 3, 1), at(x + 1, -2, '#ffffff', 1, 3);
    } else if (kind === 'b') {
      for (const [x, h, w] of [[8, 7, 4], [13, 11, 5], [19, 8, 4]]) {
        for (let k = 0; k < h; k++) at(x + Math.max(0, (w >> 1) - (k >> 1)), 9 - h + k, k < 2 ? '#ffffff' : light, Math.min(w, 1 + k));
        at(x + (w >> 1), 9 - h + 3, base, w - (w >> 1), h - 3);
        at(x + w - 1, 9 - h + 4, dark, 1, h - 3);
      }
    } else if (kind === 'c' || kind === 'lit') {
      const star = kind === 'lit' ? '#ffffff' : dark;
      at(15, 5, star, 2, 8);
      at(12, 8, star, 8, 2);
      at(14, 7, star, 4, 4);
    } else if (kind === '*') {
      at(10, 5, dark, 12, 8);
      at(11, 4, light, 10, 7);
      at(12, 5, rim, 8, 1);
      at(14, 7, dark, 4, 2);
    } else if (kind === '=') {
      for (let y = 3; y < 16; y += 4) at(10, y, rim, 12);
    } else if (kind === 'E') {
      at(8, 3, '#ffb040', 16, 12);
      at(6, 6, '#ffb040', 20, 6);
      at(9, 4, '#241040', 14, 10);
      at(7, 7, '#241040', 18, 4);
      at(11, 6, '#ff7a2a', 10, 6);
      at(13, 7, '#ffe27a', 6, 4);
    }
    return p.canvas;
  }
  const cache = new Map();
  const tile = (kind, v, shade) => {
    const key = kind + v + '|' + shade;
    if (!cache.has(key)) cache.set(key, hex(kind, v, shade));
    return cache.get(key);
  };
  // Three stages of breaking, laid over any tile
  const cracks = [0, 1, 2].map((stage) => {
    const p = paper(W, TOP + 8),
      ink = ['#2a0f3e', '#1c0626', '#fff0a0'][stage];
    const from = [15, 17];
    for (const [x, y] of [[6, 11], [22, 9], [27, 19], [18, 25], [8, 22], [3, 17]].slice(0, stage ? 6 : 4)) {
      const mx = (from[0] + x) / 2 + (rnd() - 0.5) * 5,
        my = (from[1] + y) / 2 + (rnd() - 0.5) * 4;
      if (stage === 2) line(p, from[0] + 1, from[1], mx + 1, my, '#ff7a1c'), line(p, mx + 1, my, x + 1, y, '#ff7a1c');
      line(p, ...from, mx, my, ink);
      line(p, mx, my, x, y, ink);
      if (stage) line(p, mx, my, mx + (rnd() - 0.5) * 9, my + (rnd() - 0.5) * 7, ink);
    }
    return p.canvas;
  });
  const mask = (color, ring) => {
    const p = paper(W, TOP + 8);
    for (let y = 0; y < TOP; y++) {
      const [a, b] = span(y);
      if (!ring || y < 1 || y > TOP - 2) p.dot(a, 8 + y, color, b - a);
      else p.dot(a, 8 + y, color, 2), p.dot(b - 2, 8 + y, color, 2);
    }
    return p.canvas;
  };
  const marks = { aim: mask('#fff6c8', true), flash: mask('#ffffff'), danger: mask('#ff4a3a'), loose: mask('#ffb43c', true) };

  // ---------- runners ----------
  const coats = [
    { rim: '#7a3a08', dark: '#e08a1c', base: '#ffc02c', light: '#ffdc50', shine: '#fff6b0', foot: '#ff9a2a', shoe: '#c8611c', tuft: ['#ff5a28', '#ffb03c'], name: '#ffd23c' },
    { rim: '#123a80', dark: '#2a6ad0', base: '#4a9cf4', light: '#7cc4ff', shine: '#d6f2ff', foot: '#3a7ce4', shoe: '#2354a8', tuft: ['#38e0d8', '#b8fff2'], name: '#7cc4ff' },
    { rim: '#7c1a50', dark: '#d2488e', base: '#f77ab6', light: '#ffa8d2', shine: '#ffe4f2', foot: '#e25a9e', shoe: '#a03472', tuft: ['#fff08a', '#ffffff'], name: '#ff9cca' },
    { rim: '#1c5a28', dark: '#3a9c44', base: '#66cc5c', light: '#98ea80', shine: '#e2ffce', foot: '#48b04c', shoe: '#2c7838', tuft: ['#ff7a5c', '#ffd0a8'], name: '#98ea80' },
  ];
  const S = 34,
    FOOT = 29;
  // way: 0 right, clockwise in eighths. pose: stand, run0-3, jump, fall, wind, dizzy
  function draw(coat, way, pose, ash) {
    const p = paper(S, S),
      a = (way * Math.PI) / 4,
      fx = Math.cos(a),
      fy = Math.sin(a);
    let { rim, dark, base, light, shine, foot, shoe, tuft } = coat;
    if (ash) [dark, base, light, shine, foot, shoe] = ['#4a3a52', '#6a566e', '#8a7488', '#c0a8b4', '#5a465c', '#3c2e42'];
    const tone = [rim, dark, base, light, shine],
      feet = [rim, shoe, foot, mix(foot, '#ffffff', 0.25), mix(foot, '#ffffff', 0.45)];
    const run = pose.startsWith('run') ? +pose[3] : -1,
      swing = run < 0 ? 0 : [1, 0, -1, 0][run],
      bob = run & 1 && run > 0 ? -1 : 0,
      lift = { jump: 2, fall: 1 }[pose] || 0,
      squat = pose === 'wind' ? 3 : 0;
    const cx = 17 + fx * (run < 0 ? 0 : 1),
      cy = FOOT - 12 + bob - lift + squat * 0.7;
    // feet and fists swing along the way it goes; sx, sy is the direction across
    const sx = -fy,
      sy = fx * 0.6;
    const step = (side) => {
      const k = swing * side;
      const spread = pose === 'jump' ? 5 : pose === 'fall' ? 6 : pose === 'wind' ? 6.5 : 4.4;
      return [17 + sx * side * spread + fx * k * 5.5 + (pose === 'jump' ? fx * side * 3 : 0), FOOT - 2.4 + sy * side * 2.4 + fy * k * 2.6 - (k > 0 ? 1.5 : 0) - lift + (pose === 'fall' ? -1 : 0)];
    };
    const hand = (side) => {
      const k = -swing * side;
      if (pose === 'jump') return [cx + sx * side * 9 + fx * 3, cy - 6 + sy * side * 3];
      if (pose === 'fall' || pose === 'dizzy') return [cx + (sx * side || side * 0.6) * 9.5, cy - 8 + (side > 0 ? 1 : 0)];
      if (pose === 'wind') return [cx + sx * side * 7, cy - 9];
      return [cx + sx * side * 8.6 + fx * (k * 5 + 1.5), cy + 1.5 + sy * side * 3 + fy * k * 2 - (k > 0 ? 2 : 0)];
    };
    const parts = [
      ...[-1, 1].map((q) => ({ y: step(q)[1] - 3, go: () => ball(p, ...step(q), 4.3, 3, feet) })),
      ...[-1, 1].map((q) => ({ y: sy * q * 3 + (fy < 0 ? -1 : 1) * 0.1 + cy, go: () => ball(p, ...hand(q), 3.1, 3, tone) })),
    ];
    for (const q of parts.filter((q) => q.y < cy + 0.01)) q.go();
    ball(p, cx, cy, 9 + squat * 0.35, 9 - squat * 0.7, tone);
    // a tuft on the head tells the four apart
    const top = Math.round(cy - 9 + squat * 0.7),
      lean = Math.round(-fx * (run < 0 ? 1 : 2));
    const hair = ash ? ['#ff6a30', '#ffc060'] : tuft;
    p.dot(cx - 2, top - 1, hair[0], 4, 3);
    p.dot(cx - 1 + lean, top - 3, hair[0], 3, 3);
    p.dot(cx + lean, top - 2, hair[1], 1, 3);
    p.dot(cx + lean * 2, top - 4, hair[0], 1, 2);
    // face
    if (fy > -0.5) {
      const ex = cx + fx * 5,
        ey = cy - 2.5 + fy * 1.8,
        gap = 3.1 * (1 - Math.abs(fx) * 0.42);
      for (const q of [-1, 1]) {
        const x = Math.round(ex + q * gap - 1),
          y = Math.round(ey - 1);
        if (pose === 'dizzy') p.dot(x, y, '#2c1240', 2, 1), p.dot(x, y + 2, '#2c1240', 2, 1), p.dot(x + (q > 0 ? 0 : 1), y + 1, '#2c1240');
        else {
          p.dot(x, y, ash ? '#ff5a20' : '#2c1240', 2, 5);
          p.dot(x, y, '#ffffff', 1, 2);
          if (!ash) p.dot(x, y + 4, '#7a3ab8', 2, 1);
        }
      }
      if (fy > 0.3 || Math.abs(fx) > 0.5) p.dot(ex - 0.5 + fx, ey + 5, pose === 'fall' || pose === 'jump' ? '#8a2038' : mix(dark, rim, 0.5), 2, pose === 'fall' ? 2 : 1);
      if (!ash && fy > 0.3) p.dot(ex - gap - 3, ey + 4, '#ff8a6a', 2, 1), p.dot(ex + gap + 2, ey + 4, '#ff8a6a', 2, 1);
    }
    for (const q of parts.filter((q) => q.y >= cy + 0.01)) q.go();
    return p.canvas;
  }
  const poses = new Map();
  const runner = (i, face, pose, ash = false) => {
    const way = ((Math.round(face / (Math.PI / 4)) % 8) + 8) % 8,
      key = i + '|' + way + pose + ash;
    if (!poses.has(key)) poses.set(key, draw(coats[i], way, pose, ash));
    return poses.get(key);
  };

  // ---------- the others ----------
  const stone = ['#1e1a2a', '#4c4860', '#706c88', '#9692ac', '#d0cce0'];
  function golem(way, pose) {
    const p = paper(30, 26),
      fx = Math.cos((way * Math.PI) / 4),
      fy = Math.sin((way * Math.PI) / 4),
      low = pose === 'warn' ? 2 : 0;
    const k = pose === 'b' ? 1 : -1;
    for (const q of [-1, 1]) ball(p, 15 + q * 6, 22 - (q === k && pose !== 'rest' ? 1 : 0), 4, 3, stone);
    ball(p, 15, 14 + low, 11, 9 - low * 0.6, stone);
    for (const q of [-1, 1]) ball(p, 15 + q * 11, 15 + low + q * k * 0.8, 3.6, 4.2, stone);
    p.dot(8, 7 + low, '#8fdc58', 9, 2);
    p.dot(10, 6 + low, '#c4f08a', 5, 1);
    if (fy > -0.5) {
      const x = Math.round(15 + fx * 5),
        y = Math.round(13 + low + fy * 2),
        c = pose === 'warn' || pose === 'dash' ? '#ff4a3a' : pose === 'rest' ? '#8a86a0' : '#ffd23c';
      for (const q of [-3, 2]) p.dot(x + q, y, '#1e1a2a', 3, 3), p.dot(x + q, y + (pose === 'rest' ? 1 : 0), c, 2, pose === 'rest' ? 1 : 2);
    }
    return p.canvas;
  }
  const golems = new Map();
  const foe = (face, pose) => {
    const way = ((Math.round(face / (Math.PI / 4)) % 8) + 8) % 8,
      key = way + pose;
    if (!golems.has(key)) golems.set(key, golem(way, pose));
    return golems.get(key);
  };

  const kids = [0, 1].map((k) => {
    const p = paper(13, 16);
    ball(p, 6.5, 10, 5.5, 5, ['#a8341c', '#ff7a2a', '#ffa83c', '#ffd25a', '#fff6c0']);
    p.dot(5 + k, 2, '#ff7a2a', 3, 4);
    p.dot(6 - k, 0, '#ff7a2a', 2, 3);
    p.dot(6, 3, '#ffe27a', 1, 3);
    p.dot(4, 9, '#3a1430', 1, 3);
    p.dot(8, 9, '#3a1430', 1, 3);
    p.dot(6, 12, '#c8421c');
    p.dot(3 + k, 15, '#a8341c', 2);
    p.dot(8 - k, 15, '#a8341c', 2);
    return p.canvas;
  });
  const flame = { o: '#8a1c1c', r: '#ff5a28', y: '#ffb93c', w: '#fff6c0' };
  const seeds = [
    ['.....o.....', '....oro....', '....orro...', '.o.orrro...', '.ororyro.o.', '.orryyrroo.', 'orryywyrro.', 'orywwwyyro.', 'orywwwwyro.', '.orywwyro..', '..oorroo...'],
    ['....o......', '....oo.....', '...orro....', '...orrro.o.', '.o.oryrroo.', '.oorryyrro.', '.orryywyrro', '.oryywwwyro', '.orywwwwyro', '..orywwyro.', '...oorroo..'],
  ].map((r) => grid(r, flame).canvas);
  const hues = ['#ff6a7a', '#ffb04a', '#fff07a', '#7af09a', '#6ac8ff', '#c08aff'];
  const shards = hues.map((_, k) => {
    const p = paper(13, 17);
    for (let y = 0; y < 17; y++) {
      const w = y < 6 ? y + 1 : Math.max(1, Math.round(7 - ((y - 5) * 6) / 11));
      p.dot(6 - w + 1, y, '#ffffff', w * 2 - 1);
      if (w > 1) p.dot(6 - w + 2, y, hues[((y >> 1) + k) % 6], w * 2 - 3);
      if (w > 3) p.dot(5, y, mix(hues[((y >> 1) + k) % 6], '#ffffff', 0.55), 2);
    }
    return p.canvas;
  });

  // ---------- bosses, 72 by 64, feet at 58 ----------
  const lava = ['#ffffff', '#ffe27a', '#ff9a2a', '#e84a1c'];
  const makers = {
    thud(p, pose) {
      const low = pose === 'warn' ? 5 : pose === 'rest' ? 2 : 0;
      for (const q of [-1, 1]) ball(p, 36 + q * 14, 53, 9, 6, stone);
      ball(p, 36, 33 + low, 26, 24 - low * 0.7, stone);
      for (const q of [-1, 1]) ball(p, 36 + q * 27, 38 + low - (pose === 'leap' ? 14 : 0), 8, 10, stone);
      for (const [x, y, w] of [[18, 22, 9], [42, 17, 12], [50, 33, 7], [20, 44, 8]]) p.dot(x, y + low, '#4c4860', w), p.dot(x + 1, y + low + 1, '#9692ac', w - 2);
      // violet crystals on its back
      for (const [x, h, w] of [[21, 13, 7], [31, 18, 9], [43, 12, 7]]) for (let k = 0; k < h; k++) p.dot(x + Math.max(0, (w >> 1) - (k >> 1)), 15 + low - h + k + 4, k < 3 ? '#f3b4ff' : '#8d38d4', Math.min(w, 1 + k)), k > 3 && p.dot(x + (w >> 1), 15 + low - h + k + 4, '#b45cf0');
      eyes(p, 36, 33 + low, pose, '#ffd23c', 9);
      p.dot(28, 43 + low, '#1e1a2a', 16, 4);
      for (let x = 29; x < 43; x += 4) p.dot(x, 43 + low, '#d0cce0', 2, 2);
    },
    shell(p, pose) {
      const skin = ['#143a5c', '#2f7aa4', '#58b4d8', '#9ae4f4', '#e4ffff'],
        ice = ['#1a3468', '#3a68b8', '#5f9ce4', '#a4d8ff', '#ffffff'],
        spin = pose === 'charge';
      if (!spin) {
        for (const q of [-1, 1]) ball(p, 36 + q * 19, 52, 7, 5, skin), ball(p, 36 + q * 26, 40, 6, 5, skin);
        ball(p, 36, 46, 11, 10, skin);
      }
      ball(p, 36, spin ? 38 : 28, 28, spin ? 18 : 19, ice);
      for (const [x, y] of [[36, 20], [22, 27], [50, 27], [30, 36], [44, 36]]) {
        const o = spin ? 9 : 0;
        for (let k = 0; k < 4; k++) p.dot(x - 6 + k, y + o - k - 1, '#d8f4ff', 12 - k * 2), p.dot(x - 6 + k, y + o + k, '#3a68b8', 12 - k * 2);
        p.dot(x - 3, y + o - 3, '#ffffff', 3, 2);
      }
      if (spin) p.dot(9, 50, '#a4d8ff', 54, 2);
      else eyes(p, 36, 45, pose, '#fff07a', 5), p.dot(33, 52, '#143a5c', 6, 1);
    },
    moss(p, pose) {
      const skin = ['#24401c', '#4a7a34', '#6fa84c', '#9ad46c', '#d8f8a4'],
        up = pose === 'warn' ? -8 : 0;
      for (const q of [-1, 1]) for (const k of [0, 1, 2]) line(p, 36 + q * 16, 42 + k * 3, 36 + q * (27 + k), 50 + k * 3, '#24401c'), line(p, 36 + q * 16, 43 + k * 3, 36 + q * (27 + k), 51 + k * 3, '#6fa84c');
      ball(p, 36, 38, 24, 18, skin);
      for (const q of [-1, 1]) ball(p, 36 + q * 26, 33 + up, 9, 8, skin), p.dot(36 + q * 26 - 1, 25 + up, '#24401c', 3, 8), p.dot(36 + q * 29, 27 + up, '#d8f8a4', 2, 2);
      // a bun of hair and round glasses
      ball(p, 36, 18, 17, 8, ['#4a4458', '#8a849c', '#b8b2c8', '#dcd8e8', '#ffffff']);
      ball(p, 36, 9, 8, 7, ['#4a4458', '#8a849c', '#b8b2c8', '#dcd8e8', '#ffffff']);
      p.dot(26, 8, '#ff7ab4', 20, 2);
      for (const q of [-1, 1]) {
        const x = 36 + q * 9;
        ball(p, x, 34, 7, 7, ['#ffd65a', '#1c2c18', '#1c2c18', '#2c4424', '#4a6a3c']);
        p.dot(x - 2, 32, pose === 'rest' ? '#6fa84c' : '#ffef9a', 4, pose === 'rest' ? 1 : 4);
        if (pose !== 'rest') p.dot(x - 1, 33, '#a02c1c', 2, 2);
      }
      p.dot(34, 33, '#ffd65a', 4, 1);
      p.dot(31, 45, '#24401c', 10, 2);
      p.dot(29, 44, '#24401c', 2, 1);
      p.dot(41, 44, '#24401c', 2, 1);
    },
    king(p, pose) {
      const ash = ['#1a0f1c', '#3c2a3c', '#5a4456', '#7c6272', '#b49aa2'],
        low = pose === 'warn' ? 3 : 0;
      for (const q of [-1, 1]) ball(p, 36 + q * 13, 53, 9, 6, ash);
      ball(p, 36, 36 + low, 24, 21 - low * 0.6, ash);
      for (const q of [-1, 1]) ball(p, 36 + q * 26, 40 + low - (pose === 'leap' || pose === 'warn' ? 13 : 0), 8, 8, ash);
      // embers in the cracks
      for (const [x, y, x2, y2] of [[17, 40, 25, 47], [25, 47, 31, 45], [55, 38, 48, 46], [48, 46, 43, 45], [30, 50, 36, 55], [36, 55, 44, 50]]) line(p, x, y + low, x2, y2 + low, lava[2]), line(p, x, y + low + 1, x2, y2 + low + 1, lava[3]);
      // crown with flames
      for (let k = 0; k < 5; k++) {
        const x = 18 + k * 8,
          h = [9, 12, 16, 12, 9][k];
        for (let y = 0; y < h; y++) p.dot(x + (y < h / 3 ? 1 : 0), 16 + low - h + y, y < 3 ? lava[1] : lava[2], y < h / 3 ? 2 : 4);
      }
      p.dot(16, 16 + low, '#e8a62e', 40, 6);
      p.dot(16, 16 + low, '#fff3a8', 40, 1);
      p.dot(16, 21 + low, '#9a5a1c', 40, 1);
      for (const x of [22, 34, 46]) p.dot(x, 18 + low, '#ff4a5a', 4, 2);
      eyes(p, 36, 34 + low, pose, '#ff7a1c', 10);
      p.dot(29, 43 + low, '#1a0f1c', 14, 3);
      p.dot(31, 44 + low, lava[2], 10, 1);
    },
  };
  function eyes(p, x, y, pose, color, gap) {
    for (const q of [-1, 1]) {
      const ex = x + q * gap - 3;
      p.dot(ex - 1, y - 4, '#150c1e', 8, 8);
      if (pose === 'rest') p.dot(ex, y + 1, color, 6, 1);
      else {
        p.dot(ex, y - 2, pose === 'warn' || pose === 'charge' ? '#ff4a3a' : color, 6, 5);
        p.dot(ex + 2, y - 1, '#ffffff', 2, 2);
        for (let k = 0; k < 4; k++) p.dot(ex + (q < 0 ? k * 2 : 6 - k * 2) - 1, y - 6 + k, '#150c1e', 3, 2);
      }
    }
  }
  const big = {};
  const boss = (kind, pose) => {
    const key = kind + pose;
    if (!big[key]) {
      const p = paper(72, 64);
      makers[kind](p, pose);
      big[key] = p.canvas;
    }
    return big[key];
  };

  // ---------- the sea of fire ----------
  const sea = (() => {
    const w = 192,
      h = 112,
      p = paper(w, h),
      spots = Array.from({ length: 30 }, () => [rnd() * w, rnd() * h]),
      img = p.c.createImageData(w, h);
    const tones = ['#ffe68a', '#ffb03a', '#f8741e', '#cc3c18', '#8e2018', '#5c1420', '#3c0e20'].map(cut);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let a = 1e9,
          b = 1e9;
        for (const [sx, sy] of spots) {
          let dx = Math.abs(sx - x),
            dy = Math.abs(sy - y);
          dx = Math.min(dx, w - dx);
          dy = Math.min(dy, h - dy) * 1.6;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < a) (b = a), (a = d);
          else if (d < b) b = d;
        }
        const e = b - a + Math.sin(x * 0.4 + y * 0.3) * 0.9 + ((x + y) & 1) * 0.5;
        const t = tones[Math.max(0, Math.min(6, Math.floor(e < 1 ? 0 : e < 2.2 ? 1 : e < 4 ? 2 : e < 6 ? 3 : e < 9 ? 4 : e < 13 ? 5 : 6)))];
        img.data.set([...t, 255], (y * w + x) * 4);
      }
    p.c.putImageData(img, 0, 0);
    return p.canvas;
  })();

  // ---------- portraits for the cards ----------
  function scene(tint, paint) {
    const p = paper(80, 80),
      g = p.c.createLinearGradient(0, 0, 0, 80);
    g.addColorStop(0, tint[0]);
    g.addColorStop(1, tint[1]);
    p.c.fillStyle = g;
    p.c.fillRect(0, 0, 80, 80);
    for (let i = 0; i < 26; i++) p.dot(rnd() * 80, rnd() * 46, i % 4 ? '#8a6ac0' : '#ffffff');
    paint(p, (sprite, x, y, k = 1) => p.c.drawImage(sprite, Math.round(x), Math.round(y), sprite.width * k, sprite.height * k));
    return p;
  }
  const night = ['#120a34', '#3a1850'];
  const fire = (p, y = 66) => p.c.drawImage(sea, 0, 0, 80, 80 - y, 0, y, 80, 80 - y);
  const floor = (put, kind, spots) => spots.forEach(([x, y], i) => put(tile(kind, i % 3, 0), x, y));
  const flat = [[24, 36], [0, 45], [48, 45], [24, 54]];
  const faces = {
    pair: scene(night, (p, put) => (fire(p), floor(put, 'p0', flat), put(runner(1, 2.4, 'run0'), 0, 26), put(runner(0, 0.6, 'jump'), 18, -6, 1.7))),
    start: scene(night, (p, put) => (fire(p), floor(put, 'p0', flat), put(runner(0, 1.2, 'stand'), 12, 8, 1.7))),
    jump: scene(night, (p, put) => (fire(p), put(tile('p0', 0, 0), -6, 40), put(tile('p0', 1, 0), 54, 40), put(runner(0, 0.3, 'jump'), 12, 4, 1.7))),
    cut: scene(night, (p, put) => (fire(p), put(tile('A', 0, 0), -4, 36), put(tile('p0', 0, 0), 20, 45), put(tile('p0', 1, 0), 52, 52), put(foe(2.4, 'rest'), 52, 34), put(runner(0, 0.4, 'wind'), 14, 16, 1.4))),
    ice: scene(['#0c1c48', '#3a5a9a'], (p, put) => (floor(put, 'i', flat), put(runner(0, 0.4, 'fall'), 12, 6, 1.7))),
    brush: scene(['#1c1040', '#4a3080'], (p, put) => (floor(put, 'c', flat), put(tile('lit', 0, 0), 0, 45), put(tile('lit', 0, 0), 24, 36), put(runner(0, 0.2, 'run0'), 18, 12, 1.4))),
    moss: scene(['#10242c', '#2c5a40'], (p, put) => (floor(put, 'm', flat), put(tile('s', 0, 0), 24, 54), put(runner(0, 5, 'jump'), 14, -2, 1.6))),
    kids: scene(['#10242c', '#2c5a40'], (p, put) => (floor(put, 'm', flat), put(kids[0], 4, 40, 1.5), put(kids[1], 56, 40, 1.5), put(runner(0, 1.5, 'stand'), 14, 6, 1.6))),
    bomb: scene(['#2a0a24', '#6a1a34'], (p, put) => (fire(p), floor(put, 'p3', flat), put(tile('b', 0, 0), 48, 45), put(tile('b', 1, 0), 0, 45), put(runner(0, 1.4, 'fall'), 14, 2, 1.6))),
    ash: scene(['#1a0a1c', '#5a1c24'], (p, put) => (fire(p), floor(put, 'p3', flat), put(runner(1, 1.5, 'stand', true), 9, 2, 1.9))),
    rain: scene(['#200a18', '#7a2a1c'], (p, put) => (fire(p), floor(put, 'p4', flat), put(runner(1, 2.6, 'run2'), 0, 18, 1.3), put(runner(0, 0.6, 'run0'), 32, 14, 1.4))),
    tower: scene(['#200a18', '#7a2a1c'], (p, put) => (fire(p, 58), put(tile('p4', 0, 0), 4, 40), put(tile('s', 0, 0), 40, 28), put(tile('E', 0, 0), 24, 0), put(runner(0, 5.4, 'jump'), 34, 0, 1.2))),
    thud: scene(night, (p, put) => (fire(p), floor(put, 'p0', flat), put(boss('thud', 'walk'), 4, 6))),
    shell: scene(['#0c1c48', '#3a5a9a'], (p, put) => (floor(put, 'i', flat), put(boss('shell', 'walk'), 4, 6))),
    granny: scene(['#10242c', '#2c5a40'], (p, put) => (floor(put, 'm', flat), put(boss('moss', 'walk'), 4, 6))),
    king: scene(['#200a18', '#7a2a1c'], (p, put) => (fire(p), floor(put, 'p4', flat), put(boss('king', 'walk'), 4, 6))),
    brawl: scene(night, (p, put) => (fire(p), floor(put, 'p0', flat), put(runner(2, 2.2, 'run2'), 0, 12, 1.2), put(runner(3, 0.9, 'run0'), 42, 12, 1.2), put(runner(1, 0.8, 'jump'), 20, 0, 1.2), put(runner(0, 1.5, 'stand'), 20, 26, 1.2))),
    dawn: scene(['#ff9a6a', '#ffe0a0'], (p, put) => (floor(put, 'm', flat), put(kids[0], 34, 60, 1.2), put(runner(1, 1.2, 'stand'), 2, 16, 1.4), put(runner(0, 2, 'stand'), 32, 16, 1.4))),
    peace: scene(['#7ac0f4', '#fff0c0'], (p, put) => (floor(put, 'm', flat), hues.forEach((h, i) => { for (let x = 0; x < 80; x++) p.dot(x, 26 - Math.sqrt(Math.max(0, 1600 - (x - 40) ** 2)) * 0.55 + i * 2 + 10, h, 1, 2); }), put(boss('king', 'walk'), 13, 14, 0.75), put(runner(1, 1.2, 'stand'), -3, 28, 1.2), put(runner(0, 2, 'stand'), 43, 28, 1.2))),
  };
  window.TileArt = { tile, cracks, marks, runner, foe, kids, seeds, shards, boss, sea, faces, coats, paper, mix, hues, W, TOP, DEEP, S, FOOT };
})();
