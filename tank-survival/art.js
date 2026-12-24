'use strict';
// Every sprite is drawn here, pixel by pixel. Vehicles face right; the green tank matches the arcade cover.
(() => {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(x, y, dx, dy)) };
  };
  const mix = (a, b, t) => {
    const at = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
    return '#' + [0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0')).join('');
  };
  const INK = '#160d1c';

  // ---------- vehicles ----------
  // body: light, mid, dark
  const coats = {
    thunder: { body: ['#6fd05a', '#3a9440', '#1f5f34'], glow: '#ffd23c', stripe: '#ffd23c' },
    lynx: { body: ['#9fe08a', '#5aa860', '#2f6b4c'], glow: '#7ff0ff', stripe: '#ff8a3c' },
    rhino: { body: ['#a9b45a', '#6f7a34', '#454e24'], glow: '#ffb03c', stripe: '#fff0c0' },
    mirror: { body: ['#7fe0c8', '#2f9a90', '#1b5f68'], glow: '#c8ff7a', stripe: '#eaffff' },
    scout: { body: ['#d08a5a', '#96543c', '#5c2f30'], glow: '#ffd23c' },
    gunner: { body: ['#d09af0', '#9058b8', '#54327a'], glow: '#ff6ad8' },
    sniper: { body: ['#98bcf0', '#5a7fb8', '#34507c'], glow: '#6fe8ff' },
    mortar: { body: ['#c0705a', '#8a443c', '#54282c'], glow: '#ff9a3c' },
    miner: { body: ['#b0a05a', '#786a38', '#484024'], glow: '#ffe14a' },
    heavy: { body: ['#c85a5a', '#8a3244', '#541f34'], glow: '#ff5a4a' },
    turret: { body: ['#b0a0b8', '#75667f', '#483d54'], glow: '#ff6ad8' },
    truck: { body: ['#8ec8f0', '#4f86b8', '#2f5680'], glow: '#fff0a0' },
    dozer: { body: ['#ffc24a', '#c9822a', '#7f4a20'], glow: '#ff5a3a' },
    heart: { body: ['#8a7f98', '#5a4f6c', '#352d48'], glow: '#ff4a6a' },
  };
  // A hull with tracks: length l, width w. step moves the treads.
  function hull(coat, l, w, step, look = {}) {
    const p = paper(l + 6, w + 4),
      { body, glow, stripe } = coat;
    const x0 = 3,
      y0 = 2,
      t = look.track || Math.round(w * 0.24); // width of one track
    for (const y of [y0, y0 + w - t]) {
      p.dot(x0 - 1, y - 1, INK, l + 2, t + 2);
      p.dot(x0, y, '#5c4c4e', l, t);
      for (let x = 0; x < l; x++) if ((x + step) % 4 === 0) p.dot(x0 + x, y, '#2b2029', 1, t);
      p.dot(x0, y, '#8a7470', l, 1);
      p.dot(x0, y + t - 1, '#3a2c34', l, 1);
    }
    const by = y0 + t - 1,
      bh = w - t * 2 + 2;
    p.dot(x0 + 1, by - 1, INK, l - 1, bh + 2);
    p.dot(x0 + 2, by, body[1], l - 3, bh);
    p.dot(x0 + 2, by, body[0], l - 3, 2);
    p.dot(x0 + 2, by + bh - 2, body[2], l - 3, 2);
    // sloped nose and engine deck
    p.dot(x0 + l - 5, by + 1, body[0], 3, bh - 2);
    p.dot(x0 + l - 2, by + 1, body[2], 1, bh - 2);
    p.dot(x0 + 2, by + 1, body[2], 5, bh - 2);
    for (let y = by + 2; y < by + bh - 2; y += 2) p.dot(x0 + 3, y, INK, 3);
    if (stripe) for (const y of [Math.floor(by + bh / 2) - 2, Math.floor(by + bh / 2) + 1]) p.dot(x0 + l - 9, y, stripe, 8, 1);
    for (const y of [by, by + bh - 1]) p.dot(x0 + l - 3, y, glow, 2, 1);
    look.more?.(p, x0, y0, by, bh);
    return p;
  }
  // A turret turning about (cx, middle); barrel length b, width bw.
  function turret(coat, r, b, bw, look = {}) {
    const size = (r + b + 3) * 2 + 1,
      p = paper(size, size),
      m = r + b + 3,
      { body, glow } = coat;
    const barrel = (dy, len = b, wide = bw) => {
      const y = m + dy - (wide >> 1);
      p.dot(m + r - 3, y - 1, INK, len + 4, wide + 2);
      p.dot(m + r - 3, y, body[1], len + 3, wide);
      p.dot(m + r - 3, y, body[0], len + 3, 1);
      p.dot(m + r + len - 3, y - 1, body[2], 3, wide + 2);
      p.dot(m + r + len - 1, y, glow, 1, wide);
    };
    for (const [dy, len, wide] of look.barrels || [[0]]) barrel(dy, len, wide);
    for (let y = -r - 1; y <= r + 1; y++)
      for (let x = -r - 2; x <= r + 1; x++) {
        const d = Math.hypot(x * 0.9, y);
        if (d > r + 1) continue;
        p.dot(m + x, m + y, d > r ? INK : y < -r * 0.45 ? body[0] : y > r * 0.5 ? body[2] : body[1]);
      }
    p.dot(m - 2, m - 2, body[0], 4, 1);
    p.dot(m - 2, m - 1, body[2], 4, 3);
    // the two angry eyes of the cover
    if (!look.blind) for (const s of [-1, 1]) p.dot(m + r - 3, m + s * 3 - (s < 0 ? 1 : 0), glow, 2, 2), p.dot(m + r - 4, m + s * 2, glow, 1, 1);
    look.more?.(p, m, r);
    return p;
  }
  const frames = (coat, l, w, look) => [0, 1, 2, 3].map((k) => hull(coats[coat], l, w, k, look));
  const units = {
    scout: { hull: frames('scout', 18, 15), gun: turret(coats.scout, 4, 5, 2, { blind: true }) },
    gunner: { hull: frames('gunner', 25, 21), gun: turret(coats.gunner, 6, 9, 3) },
    sniper: { hull: frames('sniper', 22, 18), gun: turret(coats.sniper, 5, 16, 2) },
    mortar: { hull: frames('mortar', 23, 21), gun: turret(coats.mortar, 6, 3, 7, { blind: true, more: (p, m) => (p.dot(m + 3, m - 3, INK, 6, 7), p.dot(m + 4, m - 2, '#ff9a3c', 4, 5), p.dot(m + 5, m - 1, INK, 2, 3)) }) },
    miner: {
      hull: frames('miner', 20, 17, { more: (p, x, y, by) => { for (const k of [0, 5]) p.dot(x + 1 + k, by + 1, INK, 4, 4), p.dot(x + 2 + k, by + 2, '#ffe14a', 2, 2); } }),
      gun: turret(coats.miner, 3, 1, 2, { blind: true }),
    },
    heavy: {
      hull: frames('heavy', 31, 27, { more: (p, x, y, by, bh) => (p.dot(x + 28, y + 3, INK, 5, 21), p.dot(x + 29, y + 4, '#ffb0a0', 2, 19), p.dot(x + 31, y + 4, '#8a3244', 1, 19)) }),
      gun: turret(coats.heavy, 8, 11, 5),
    },
    turret: { hull: null, gun: turret(coats.turret, 7, 8, 4) },
    truck: {
      hull: frames('truck', 28, 19, { track: 3, more: (p, x, y, by, bh) => {
        p.dot(x + 1, y + 1, INK, 18, 17);
        p.dot(x + 2, y + 2, '#e8dcc0', 16, 15);
        p.dot(x + 2, y + 2, '#fff8e0', 16, 3);
        for (const k of [5, 10, 15]) p.dot(x + k, y + 2, '#b8a888', 1, 15);
        p.dot(x + 8, y + 7, '#e8404a', 2, 6);
        p.dot(x + 6, y + 9, '#e8404a', 6, 2);
        p.dot(x + 21, y + 4, '#1d3350', 3, 11);
        p.dot(x + 21, y + 4, '#bfeaff', 1, 11);
      } }),
    },
    dozer: {
      hull: frames('dozer', 44, 38, { more: (p, x, y, by, bh) => {
        for (let k = 0; k < 38; k++) p.dot(x + 40, y + k, k % 8 < 4 ? '#1f1620' : '#ffc24a', 3);
        p.dot(x + 43, y - 1, '#e8e0e8', 2, 40);
        for (let k = 0; k < 40; k += 5) p.dot(x + 45, y - 1 + k, '#ffffff', 1, 3);
      } }),
      gun: turret(coats.dozer, 9, 9, 3, { barrels: [[-4], [4]] }),
    },
    heart: {
      hull: frames('heart', 56, 48, { more: (p, x, y, by, bh) => {
        for (let k = 0; k < 6; k++) p.dot(x + 4, by + 4 + k * 4, '#ff4a6a', 5, 2);
        p.dot(x + 46, by + 2, '#d8cce8', 3, bh - 4);
      } }),
      gun: turret(coats.heart, 13, 15, 7, { more: (p, m) => { for (let y = -4; y <= 4; y++) for (let x = -7; x <= 1; x++) if (Math.hypot(x + 3, y) < 4.5) p.dot(m + x, m + y, Math.hypot(x + 3, y) < 2 ? '#ffffff' : '#ff4a6a'); } }),
      side: turret(coats.heart, 6, 6, 3, { barrels: [[-2], [2]] }),
    },
  };

  // The player's tank: rebuilt whenever a part is mounted, so every part can be seen on it.
  function rig(kind, parts = {}) {
    const coat = coats[kind],
      n = (id) => parts[id] || 0;
    const [l, w] = { thunder: [28, 24], lynx: [26, 20], rhino: [31, 27], mirror: [27, 23] }[kind];
    const steel = '#c8c0d0';
    const base = frames(kind, l, w, {
      more: (p, x, y, by, bh) => {
        const mid = Math.floor(y + w / 2);
        for (let k = 0; k < n('plate'); k++) p.dot(x + l - 1 + k, y + 2, k % 2 ? '#8a8098' : '#e0d8e8', 1, w - 4);
        if (n('ram')) for (const k of [-6, 0, 6]) p.dot(x + l - 1, mid + k - 1, steel, 2 + n('ram'), 3), p.dot(x + l + n('ram'), mid + k, '#ffffff', 2);
        if (n('turbo')) for (const s of [by + 1, by + bh - 3]) p.dot(x - 3, s, INK, 5, 3), p.dot(x - 2, s + 1, '#ff9a3c', 3);
        if (n('mines')) p.dot(x + 1, mid - 2, INK, 5, 5), p.dot(x + 2, mid - 1, '#ffe14a', 3, 3);
        if (n('cell')) for (const s of [by + 1, by + bh - 3]) p.dot(x + 9, s, '#10402c', 4, 2), p.dot(x + 10, s, '#7dff9c', 2, 2);
        if (n('boom')) p.dot(x + 8, y + 1, '#e8404a', 5, 3), p.dot(x + 8, y + 2, '#ffe0c0', 5);
        if (n('heal')) p.dot(x + 14, y + w - 4, '#ffffff', 3, 3), p.dot(x + 15, y + w - 4, '#e8404a', 1, 3), p.dot(x + 14, y + w - 3, '#e8404a', 3);
      },
    });
    const count = 1 + n('twin'),
      fat = Math.min(6, 3 + n('calibre'));
    const spread = [[0], [-3, 3], [-4, 0, 4], [-6, -2, 2, 6]][Math.min(3, count - 1)];
    const hot = n('burn') ? '#ff7a2a' : n('heat') ? '#ffb03c' : coat.glow;
    const gun = turret({ ...coat, glow: hot }, 8, 9, count > 1 ? Math.min(3, fat) : fat, {
      barrels: spread.map((dy) => [dy, n('pierce') ? 12 : 9]),
      more: (p, m, r) => {
        if (n('loader')) p.dot(m - 9, m - 3, INK, 4, 7), p.dot(m - 8, m - 2, '#ffd23c', 2, 1), p.dot(m - 8, m, '#ffd23c', 2, 1), p.dot(m - 8, m + 2, '#ffd23c', 2, 1);
        if (n('aim')) p.dot(m + 1, m - 7, INK, 5, 3), p.dot(m + 4, m - 6, '#ff4a4a', 2, 1);
        if (n('chain')) p.dot(m - 4, m + 4, '#3a2c5c', 4, 4), p.dot(m - 3, m + 5, '#a8e6ff', 2, 2);
        if (n('mirror')) p.dot(m - 1, m + 6, '#eaffff', 6, 2), p.dot(m - 1, m - 7, '#eaffff', 2, 2);
        if (n('wave')) for (let a = 0; a < 6; a++) p.dot(Math.round(m - 1 + Math.cos(a) * 5), Math.round(m + Math.sin(a) * 5), '#7dff9c');
        if (n('charge')) p.dot(m - 2, m - 2, '#7dff9c', 4, 4), p.dot(m - 1, m - 1, '#ffffff', 2, 2);
        if (n('home')) p.dot(m - 5, m - 5, '#e8404a', 2, 4), p.dot(m - 5, m - 6, '#ffffff', 2, 1);
        if (n('bounce')) for (let k = 0; k <= n('bounce'); k++) p.dot(m + 10 + k * 2, m - 3, '#6fe8ff', 1, 7);
      },
    });
    return { hull: base, gun };
  }

  // ---------- fliers ----------
  const drone = [0, 1].map((k) => {
    const p = paper(25, 27),
      m = 13;
    // wings of dark violet with a lit edge
    for (const s of [-1, 1])
      for (let i = 0; i < 11; i++) {
        const y = m + s * (2 + i),
          x = 11 - Math.round(i * (k ? 0.75 : 0.2));
        p.dot(x - 3, y, INK, 8, 1);
        p.dot(x - 2, y, i % 3 ? '#6a35b0' : '#9a5ae8', 5, 1);
        p.dot(x + 3, y, '#e08aff', 1, 1);
      }
    p.dot(5, m - 4, INK, 15, 8);
    p.dot(6, m - 3, '#4a3568', 13, 6);
    p.dot(6, m - 3, '#7a5aa0', 13, 1);
    p.dot(14, m - 2, '#ff6ae8', 4, 4);
    p.dot(15, m - 1, '#ffffff', 2, 2);
    p.dot(19, m - 3, '#7a5aa0', 3, 1);
    p.dot(19, m + 2, '#7a5aa0', 3, 1);
    return p;
  });
  const queen = [0, 1].map((k) => {
    const p = paper(70, 76),
      m = 38;
    for (const s of [-1, 1])
      for (let i = 0; i < 30; i++) {
        const y = m + s * (6 + i),
          sweep = Math.round(i * (k ? 0.55 : 0.2)),
          x = 34 - sweep,
          wide = Math.round(18 - i * 0.42);
        p.dot(x - wide / 2 - 1, y, INK, wide + 3, 1);
        p.dot(x - wide / 2, y, i % 6 === 0 ? '#3a1f70' : '#6a35b0', wide, 1);
        p.dot(x + wide / 2 - 2, y, '#e08aff', 2, 1);
        if (i % 6 === 3) p.dot(x - wide / 2 + 2, y, '#ff9af4', wide - 6, 1);
      }
    for (let x = 0; x < 58; x++) {
      const half = Math.round(x < 26 ? 5 + Math.sin((x / 26) * Math.PI) * 9 : 12 - ((x - 40) / 18) ** 2 * 8);
      p.dot(x + 4, m - half - 1, INK, 1, half * 2 + 2);
      const band = x < 26 && x % 7 < 3;
      p.dot(x + 4, m - half, band ? '#ffb83c' : '#4a3568', 1, half * 2);
      p.dot(x + 4, m - half, band ? '#ffe08a' : '#8a68b8', 1, 2);
      p.dot(x + 4, m + half - 2, band ? '#a8641e' : '#2c1c48', 1, 2);
    }
    for (const s of [-1, 1]) p.dot(48, m + s * 6 - 3, INK, 9, 6), p.dot(49, m + s * 6 - 2, '#ff6ae8', 7, 4), p.dot(52, m + s * 6 - 1, '#ffffff', 2, 2), p.dot(61, m + s * 4 - 1, '#e08aff', 6, 2);
    p.dot(0, m - 1, '#ffffff', 5, 2);
    return p;
  });
  const wing = (() => {
    const p = paper(9, 9);
    p.dot(1, 1, INK, 7, 7);
    p.dot(2, 2, '#3a9440', 5, 5);
    p.dot(2, 2, '#7ed86a', 5, 1);
    p.dot(6, 4, '#ffd23c', 3, 1);
    for (const [x, y] of [[0, 0], [7, 0], [0, 7], [7, 7]]) p.dot(x, y, '#dff8e0', 2, 2);
    return p;
  })();
  const core = [0, 1].map((k) => {
    const p = paper(42, 42);
    for (let y = 0; y < 42; y++)
      for (let x = 0; x < 42; x++) {
        const d = Math.hypot(x - 20.5, y - 20.5),
          a = Math.atan2(y - 20.5, x - 20.5);
        if (d > 19) continue;
        let color = d > 17.5 ? INK : d > 13 ? (Math.sin(a * 8) > 0 ? '#75667f' : '#b0a0b8') : d > 11.5 ? INK : k ? '#ff6ad8' : '#c83aa8';
        if (d < 8) color = k ? '#ffc8f4' : '#ff6ad8';
        if (d < 4) color = '#ffffff';
        p.dot(x, y, color);
      }
    return p;
  });

  // ---------- the city ----------
  // act: ground, line, house roof and face, brick, steel
  const lands = [
    { ground: ['#5c4650', '#523e4a', '#685058'], crack: '#3e2e3c', line: '#c99a4a', roof: ['#a8887c', '#8a6c68', '#6a5058'], face: ['#5a4250', '#3e2c3e'], lit: '#ffa83c', brick: ['#d0804a', '#a45a38', '#6f3a30'], steel: ['#a8c0c0', '#6f8890', '#44586a'], trim: '#5ae0b0', dust: '#c98a5c' },
    { ground: ['#4c3a40', '#43323a', '#584248'], crack: '#2e2028', line: '#a8502e', roof: ['#8a6a5c', '#6e5048', '#503838'], face: ['#4a3034', '#301e28'], lit: '#ff6a2a', brick: ['#b8603c', '#8c4030', '#5a2828'], steel: ['#c09a80', '#8a6858', '#563f42'], trim: '#ff9a3c', dust: '#a85c40' },
    { ground: ['#36344c', '#2e2c44', '#403e58'], crack: '#1e1c30', line: '#6a5ca0', roof: ['#6c688c', '#524e70', '#3a3654'], face: ['#322e4a', '#201c34'], lit: '#ff4a6a', brick: ['#84708c', '#60506c', '#403450'], steel: ['#9a94c0', '#686290', '#403c60'], trim: '#ff4a8a', dust: '#6a6488' },
  ];
  const LIFT = 7; // how high walls stand
  const cache = new Map();
  const keep = (id, make) => cache.get(id) || (cache.set(id, make()), cache.get(id));
  // mask: 1 up, 2 right, 4 down, 8 left has the same kind of wall
  function tile(act, kind, mask, v) {
    return keep(`${act} ${kind} ${mask} ${v}`, () => {
      const land = lands[act],
        p = paper(16, 16 + LIFT);
      seed = 7 + kind * 131 + v * 977 + mask * 17 + act;
      const up = mask & 1,
        right = mask & 2,
        down = mask & 4,
        left = mask & 8;
      const tones = kind === 1 ? land.steel : kind === 2 ? land.brick : land.roof;
      if (kind === 5) {
        for (const [r, color] of [[6.6, INK], [5.6, '#c8342e'], [4.4, '#f0603a'], [2, '#7a1a24']])
          for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 7.5) < r) p.dot(x, y + 2, color);
        for (let x = 1; x < 15; x++) for (let k = 0; k < 6; k++) if (Math.hypot(x - 7.5, 3) < 7) p.dot(x, 13 + k, x < 2 || x > 13 || k > 4 ? INK : k === 1 ? '#ffd23c' : x < 6 ? '#e04a34' : '#9a2430');
        for (let y = 0; y < 14; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 7.5) < 5) p.dot(x, y + 2, y < 6 ? '#ff8a54' : '#d8402e');
        p.dot(6, 9, INK, 3, 2);
        return p;
      }
      // front face
      if (!down) {
        const face = kind === 1 ? [tones[2], INK] : kind === 2 ? [tones[2], mix(tones[2], INK, 0.5)] : land.face;
        p.dot(0, 16, face[0], 16, LIFT);
        p.dot(0, 16 + LIFT - 1, face[1], 16, 1);
        if (kind === 3) for (const x of [2, 7, 12]) p.dot(x, 18, v % 3 === 0 && x === 7 ? land.face[1] : land.lit, 2, 3), p.dot(x, 18, '#fff0b0', 1, 1);
        if (kind === 2) for (let x = v; x < 16; x += 5) p.dot(x, 16, face[1], 1, LIFT);
        if (kind === 1) for (const x of [3, 12]) p.dot(x, 18, tones[0], 1, 2);
      }
      // roof
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          let color = tones[rnd() < 0.12 ? 0 : rnd() < 0.14 ? 2 : 1];
          if (kind === 2) color = y % 5 === 4 || (x + (Math.floor(y / 5) % 2) * 4) % 8 === 7 ? tones[2] : rnd() < 0.2 ? tones[0] : tones[1];
          if (kind === 1) color = (x + y) % 16 === 0 ? tones[0] : tones[1];
          p.dot(x, y, color);
        }
      if (kind === 1) {
        for (const [x, y] of [[3, 3], [11, 3], [3, 11], [11, 11]]) p.dot(x, y, tones[0], 2, 2), p.dot(x + 1, y + 1, tones[2]);
      } else if (kind === 3) {
        if (v === 1) p.dot(4, 4, land.face[0], 8, 7), p.dot(5, 5, land.face[1], 6, 5), p.dot(4, 4, tones[0], 8, 1);
        else if (v === 2) p.dot(3, 6, tones[2], 5, 5), p.dot(4, 7, land.lit, 3, 3);
        else if (v === 3) for (let k = 0; k < 9; k++) p.dot(3 + k, 4 + ((k * 7) % 5) + (k >> 1), land.face[1], 2, 1);
      }
      const edge = kind === 1 ? land.trim : tones[0];
      if (!up) p.dot(0, 0, INK, 16, 1), p.dot(0, 1, edge, 16, 1);
      if (!left) p.dot(0, 0, INK, 1, 16 + (down ? 0 : LIFT)), p.dot(1, 1, edge, 1, 15);
      if (!right) p.dot(15, 0, INK, 1, 16 + (down ? 0 : LIFT)), p.dot(14, 1, tones[2], 1, 15);
      if (!down) p.dot(1, 15, edge, 14, 1);
      if (kind === 2) for (let k = 0; k < 4; k++) p.c.clearRect(Math.floor(rnd() * 15), up ? 99 : 0, 2, 1 + (k % 2));
      return p;
    });
  }
  function ground(act, W, H, T, kindAt) {
    const land = lands[act],
      p = paper(W * T, H * T);
    seed = 99 + act * 7 + W;
    p.dot(0, 0, land.ground[0], p.w, p.h);
    for (let k = 0; k < W * H * 5; k++) p.dot(Math.floor(rnd() * p.w), Math.floor(rnd() * p.h), land.ground[1 + (k % 2)], 1 + Math.floor(rnd() * 4), 1 + Math.floor(rnd() * 2));
    // drifts of dust
    p.c.globalAlpha = 0.13;
    for (let k = 0; k < 26; k++) {
      const x = rnd() * p.w,
        y = rnd() * p.h;
      for (let i = 0; i < 90; i++) p.dot(Math.round(x + (rnd() - 0.5) * 90 * rnd()), Math.round(y + (rnd() - 0.5) * 44 * rnd()), land.dust, 6, 3);
    }
    p.c.globalAlpha = 1;
    // cracks
    for (let k = 0; k < 44; k++) {
      let x = rnd() * p.w,
        y = rnd() * p.h,
        a = rnd() * 7;
      for (let i = 0; i < 26; i++) p.dot(Math.round(x), Math.round(y), land.crack, 1 + (i % 7 === 0), 1), (x += Math.cos(a) * 1.4), (y += Math.sin(a) * 1.4), (a += (rnd() - 0.5) * 1.2);
    }
    // worn lane marks in the wide streets
    p.c.globalAlpha = 0.6;
    for (let j = 2.5; j < H; j += 8) for (let i = 2; i < W - 2; i += 2) if (rnd() < 0.72 && !kindAt(i, Math.floor(j))) p.dot(i * T, Math.round(j * T) - 1, land.line, 12, 2);
    p.c.globalAlpha = 1;
    return p;
  }
  // Broken stone lying where a wall was
  function rubble(c, act, x, y, kind) {
    const land = lands[act],
      tones = kind === 2 ? land.brick : land.roof;
    seed = 5 + x * 31 + y * 17;
    for (let k = 0; k < 15; k++) {
      const s = 2 + Math.floor(rnd() * 4),
        px = Math.round(x + rnd() * 13),
        py = Math.round(y + rnd() * 13);
      c.fillStyle = INK;
      c.fillRect(px, py + 1, s + 1, s);
      c.fillStyle = tones[k % 3];
      c.fillRect(px, py, s, s - 1);
      c.fillStyle = tones[0];
      c.fillRect(px, py, s, 1);
    }
  }

  // ---------- small things ----------
  const grid = (rows, colors) => {
    const p = paper(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((k, x) => colors[k] && p.dot(x, y, colors[k])));
    return p;
  };
  const kit = grid(['.oooooooo.', 'owwwrrwwwo', 'owwwrrwwwo', 'owrrrrrrwo', 'owrrrrrrwo', 'owwwrrwwwo', 'olllrrlllo', '.oooooooo.'], { o: INK, w: '#ffffff', l: '#c8d0e0', r: '#e8404a' });
  const bolt = grid(['..ooo..', '.oyyyo.', 'oyywyyo', 'oywowyo', 'oaywyyo', '.oaaao.', '..ooo..'], { o: INK, y: '#ffd23c', w: '#fff6c0', a: '#c8821e' });
  const mine = [0, 1].map((k) => grid(['...oo...', '.oorroo.', '.orrrro.', 'orrllrro', 'orrllrro', '.orrrro.', '.oorroo.', '...oo...'], { o: INK, r: '#8a7a54', l: k ? '#ff4a3a' : '#5c1f24' }));

  // Icons for parts and places, 16 x 16
  const Y = '#ffd23c', W = '#ffffff', R = '#f0503c', C = '#6fe8ff', G = '#7dff9c', S = '#c8c0d8', M = '#7a7090', O = '#ff9a3c', P = '#e08aff';
  const icon = (draw) => {
    const p = paper(16, 16);
    draw(p.dot, p);
    // a dark rim round whatever was drawn
    const q = paper(18, 18),
      t = paper(16, 16);
    t.c.drawImage(p.canvas, 0, 0);
    t.c.globalCompositeOperation = 'source-in';
    t.dot(0, 0, INK, 16, 16);
    for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) q.c.drawImage(t.canvas, x, y);
    q.c.drawImage(p.canvas, 1, 1);
    return q;
  };
  const line = (d, x0, y0, x1, y1, color, w = 1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) d(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), color, w, w);
  };
  const disc = (d, x, y, r, color) => {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 0.6) d(x + i, y + j, color);
  };
  const shell = (d, x, y, tip = Y) => (d(x, y, S, 5, 4), d(x, y, W, 5, 1), d(x + 5, y, tip, 2, 4), d(x + 7, y + 1, tip, 1, 2));
  const icons = {
    bounce: icon((d) => (d(1, 1, S, 14, 2), d(1, 13, S, 14, 2), line(d, 1, 10, 5, 4, C, 2), line(d, 5, 4, 10, 10, C, 2), line(d, 10, 10, 13, 5, W, 2))),
    heat: icon((d) => (shell(d, 6, 6, O), d(1, 5, R, 4, 2), d(0, 7, O, 5, 2), d(2, 9, R, 3, 1))),
    twin: icon((d) => (d(1, 3, M, 12, 3), d(1, 3, S, 12, 1), d(12, 2, Y, 3, 5), d(1, 10, M, 12, 3), d(1, 10, S, 12, 1), d(12, 9, Y, 3, 5))),
    loader: icon((d) => { for (let k = 0; k < 3; k++) shell(d, 2 + k, 1 + k * 5, Y); d(13, 6, G, 2, 7), d(12, 7, G, 4, 1); }),
    calibre: icon((d) => (d(1, 4, S, 9, 8), d(1, 4, W, 9, 2), d(1, 10, M, 9, 2), d(10, 4, Y, 3, 8), d(13, 6, Y, 2, 4), d(3, 4, R, 2, 8))),
    blast: icon((d) => (disc(d, 8, 8, 6, R), disc(d, 8, 8, 4, O), disc(d, 8, 8, 2, W), d(8, 0, O, 1, 16), d(0, 8, O, 16, 1), disc(d, 8, 8, 2, W))),
    boom: icon((d) => (d(3, 2, R, 10, 13), d(3, 2, O, 3, 13), d(3, 5, INK, 10, 1), d(3, 11, INK, 10, 1), d(7, 6, Y, 2, 5), d(6, 0, S, 4, 2))),
    burn: icon((d) => (d(7, 0, O, 2, 3), d(5, 3, O, 6, 3), d(3, 6, R, 10, 7), d(4, 13, R, 8, 2), d(6, 7, Y, 4, 6), d(7, 10, W, 2, 4))),
    pierce: icon((d) => (d(9, 1, M, 3, 5), d(9, 10, M, 3, 5), d(0, 7, S, 10, 2), d(10, 6, W, 2, 4), d(12, 7, W, 3, 2))),
    aim: icon((d) => (d(7, 0, R, 2, 5), d(7, 11, R, 2, 5), d(0, 7, R, 5, 2), d(11, 7, R, 5, 2), d(7, 7, W, 2, 2))),
    home: icon((d) => (d(2, 2, R, 4, 9), d(10, 2, R, 4, 9), d(3, 10, R, 10, 4), d(2, 1, W, 4, 3), d(10, 1, W, 4, 3), d(6, 2, '#0000', 1, 1))),
    chain: icon((d) => (line(d, 10, 0, 5, 7, C, 3), d(5, 7, C, 7, 3), line(d, 10, 9, 5, 14, C, 2), line(d, 10, 1, 6, 7, W, 1))),
    plate: icon((d) => (d(3, 1, S, 10, 9), d(4, 10, S, 8, 3), d(6, 13, S, 4, 2), d(3, 1, W, 10, 2), d(8, 3, M, 5, 7), d(7, 5, Y, 2, 5), d(5, 6, Y, 6, 2))),
    ram: icon((d) => { for (const y of [2, 7, 12]) d(1, y - 1, M, 6, 4), d(7, y, S, 4, 2), d(11, y, W, 4, 1); }),
    turbo: icon((d) => (d(6, 4, M, 9, 8), d(6, 4, S, 9, 2), d(3, 5, O, 3, 6), d(0, 6, Y, 4, 4), d(11, 6, INK, 2, 4))),
    cell: icon((d) => (d(5, 1, G, 6, 2), d(3, 3, G, 10, 10), d(5, 13, G, 6, 2), d(5, 4, '#1f5f34', 6, 8), d(7, 5, G, 2, 6), d(6, 7, W, 4, 2))),
    mirror: icon((d) => (disc(d, 8, 8, 7, S), disc(d, 8, 8, 5, C), line(d, 5, 9, 9, 4, W, 2), line(d, 9, 11, 11, 8, W, 1))),
    wave: icon((d, p) => { for (const r of [3, 6]) { p.c.strokeStyle = r > 3 ? G : W; p.c.lineWidth = 2; p.c.strokeRect(8 - r, 8 - r, r * 2, r * 2); } d(7, 7, Y, 2, 2); }),
    charge: icon((d) => (d(3, 3, M, 10, 12), d(6, 1, S, 4, 2), d(4, 4, INK, 8, 10), d(5, 11, G, 6, 2), d(5, 8, G, 6, 2), d(5, 5, W, 6, 2))),
    drones: icon((d, p) => p.c.drawImage(wing.canvas, 0, 0, 9, 9, 1, 1, 14, 14)),
    mines: icon((d) => (disc(d, 8, 9, 5, '#8a7a54'), disc(d, 8, 9, 2, R), d(7, 1, S, 2, 3), d(1, 8, S, 2, 2), d(13, 8, S, 2, 2), d(7, 14, S, 2, 2))),
    heal: icon((d) => (d(1, 3, W, 14, 11), d(6, 1, S, 4, 2), d(7, 5, R, 2, 7), d(4, 7, R, 8, 3))),
    fight: icon((d) => (line(d, 2, 2, 12, 12, S, 2), line(d, 12, 2, 2, 12, S, 2), d(1, 10, Y, 4, 4), d(11, 10, Y, 4, 4))),
    elite: icon((d) => (disc(d, 8, 6, 5, W), d(5, 10, W, 7, 4), d(5, 5, INK, 2, 3), d(9, 5, INK, 2, 3), d(6, 12, INK, 1, 2), d(8, 12, INK, 1, 2), d(1, 0, R, 3, 4), d(13, 0, R, 3, 4))),
    convoy: icon((d) => (d(0, 3, '#e8dcc0', 9, 8), d(9, 5, '#4f86b8', 5, 6), d(11, 6, W, 3, 2), disc(d, 4, 12, 2, M), disc(d, 11, 12, 2, M))),
    fortress: icon((d) => (d(1, 5, S, 14, 10), d(1, 2, S, 3, 3), d(6, 2, S, 4, 3), d(12, 2, S, 3, 3), d(6, 9, INK, 4, 6), d(1, 5, W, 14, 1))),
    repair: icon((d) => (line(d, 4, 12, 11, 5, S, 3), d(9, 1, S, 3, 4), d(12, 4, S, 3, 3), d(1, 11, O, 5, 4))),
    shop: icon((d) => (disc(d, 8, 8, 6, Y), disc(d, 8, 8, 4, O), d(7, 4, W, 2, 8), d(5, 6, W, 6, 1), d(5, 9, W, 6, 1))),
    boss: icon((d) => (d(1, 4, R, 14, 9), d(1, 1, R, 3, 4), d(12, 1, R, 3, 4), d(3, 6, Y, 4, 3), d(9, 6, Y, 4, 3), d(4, 11, W, 2, 3), d(7, 11, W, 2, 3), d(10, 11, W, 2, 3))),
    health: icon((d) => (d(1, 3, W, 14, 11), d(7, 5, R, 2, 7), d(4, 7, R, 8, 3))),
  };

  window.TankArt = { units, rig, drone, queen, wing, core, tile, ground, rubble, lands, LIFT, kit, bolt, mine, icons, paper, INK, coats };
})();
