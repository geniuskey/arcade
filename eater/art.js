'use strict';
// Everything is drawn from small formulas, at exactly the size the camera needs, so a pixel stays a pixel at every zoom.
(() => {
  const TAU = Math.PI * 2;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingEnabled = false;
    return { canvas, c, w, h };
  };
  const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const many = (s) => s.split(' ').map((v) => rgb('#' + v));
  const hash = (x, y = 0) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t;
  };
  const cloudy = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 5) * 0.15;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  // One tone out of a ramp; neighbouring tones are woven together.
  const tone = (ramp, v, x, y, soft = 0.8) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length + (dither(x, y) - 0.5) * soft)))];

  // Dark to light
  const stuff = {
    ice: many('14204e 23489a 3f8ad6 86cdf6 e6fcff'),
    iron: many('1c1738 40376a 736a98 aca4c8 efeaff'),
    fire: many('360d33 86203c d44a30 ff963c ffe48c'),
    light: many('16304e 247066 52bc78 b8ee86 fbffdc'),
  };
  const LINE = rgb('#120828');
  const hazard = many('2a1c3a 6e4a2a d89a2a ffd24a fff2b0'), hull = many('241d48 4a4478 8a86b4 cfcde6 ffffff'), alarm = many('3a0f34 8a1c44 d8384e ff7a6a ffd0c0'), sea = many('0c1a52 1546a0 2a86d8 6cc8f4 d4f8ff');

  // ---------- shapes: (u, v) from -1 to 1 in the thing's own frame -> colour or nothing ----------
  // q: { x, y } pixel, l: how much light falls here, s: seed
  const round = (u, v) => Math.hypot(u, v);
  const lamp = (u, v) => (-u * 0.6 - v * 0.8) * 0.55 + 0.45; // light from the upper left
  const box = (u, v, x0, y0, x1, y1) => u >= x0 && u <= x1 && v >= y0 && v <= y1;
  const shapes = {
    rock(u, v, q, ramp) {
      const d = round(u, v), a = Math.atan2(v, u), edge = 0.68 + 0.32 * noise(Math.cos(a) * 1.9 + q.s, Math.sin(a) * 1.9 + q.s * 3);
      if (d > edge) return;
      const n = cloudy(u * 2.6 + q.s * 7, v * 2.6), slope = cloudy(u * 2.6 + q.s * 7 + 0.22, v * 2.6 + 0.3) - n;
      let l = q.l * 1.05 + slope * 0.95 + (d / edge > 0.86 ? -0.12 : 0.04);
      for (let i = 0; i < 3; i++) {
        const e = round(u - (hash(q.s, i) - 0.5) * 1.1, v - (hash(q.s, i + 9) - 0.5) * 1.1) / (0.12 + hash(q.s, i + 20) * 0.16);
        if (e < 1) l -= 0.2;
        else if (e < 1.3) l += 0.14;
      }
      return tone(ramp, l, q.x, q.y);
    },
    chip(u, v, q, ramp) {
      const a = Math.atan2(v, u), k = Math.round((a / TAU) * 5 + q.s), edge = 0.62 + 0.38 * hash(k, q.s) - 0.0;
      if (round(u, v) > edge) return;
      return tone(ramp, q.l + (k & 1 ? 0.2 : -0.1), q.x, q.y, 0.2);
    },
    dust(u, v, q, ramp) {
      return Math.abs(u) + Math.abs(v) > 1.15 ? undefined : tone(ramp, q.l + 0.2, q.x, q.y, 0.2);
    },
    bolt(u, v, q, ramp) {
      const hex = Math.max(Math.abs(u) * 0.87 + Math.abs(v) * 0.5, Math.abs(v)), d = round(u, v);
      if (hex > 0.88 || d < 0.34) return;
      return tone(ramp, q.l + (d < 0.5 ? -0.2 : 0.1), q.x, q.y, 0.2);
    },
    tank(u, v, q, ramp) {
      const long = Math.max(0, Math.abs(u) - 0.55), d = Math.hypot(long, v) / 0.45;
      if (d > 1) return Math.abs(u) > 0.9 && Math.abs(v) < 0.2 ? stuff.iron[2] : undefined;
      if (Math.abs(u) < 0.12) return stuff.iron[v < 0 ? 4 : 2];
      return tone(ramp, 0.55 - v * 0.9 + q.l * 0.25, q.x, q.y, 0.3);
    },
    sat(u, v, q) {
      if (box(u, v, -0.24, -0.38, 0.24, 0.38)) return Math.abs(v) < 0.1 ? hazard[3] : tone(hull, q.l + 0.15 - u * 0.5, q.x, q.y, 0.2);
      if (Math.abs(v) < 0.07 && Math.abs(u) < 0.4) return hull[2];
      if (box(Math.abs(u), v, 0.38, -0.3, 1, 0.3)) return (Math.floor(u * 7) + (v > 0 ? 1 : 0)) & 1 ? sea[2] : sea[1];
      if (box(u, v, -0.05, -0.75, 0.05, -0.38)) return hull[3];
      if (round(u, v + 0.78) < 0.17) return hull[4];
    },
    module(u, v, q) {
      const d = round(u, v), a = Math.atan2(v, u);
      if (d < 0.3) return d < 0.13 ? hazard[4] : tone(hull, q.l + 0.1, q.x, q.y, 0.3);
      if (d > 0.68 && d < 0.98) return d > 0.78 && d < 0.88 && Math.floor((a / TAU) * 22 + 22) % 3 === 0 ? hazard[3] : tone(hull, q.l + (d > 0.88 ? -0.2 : 0.1), q.x, q.y, 0.3);
      if (d < 0.7 && Math.min(Math.abs(u), Math.abs(v)) < 0.08) return hull[1];
    },
    moon(u, v, q, ramp) {
      const d = round(u, v);
      if (d > 0.98) return;
      let l = q.l * 1.05 + (cloudy(u * 3 + q.s, v * 3) - 0.5) * 0.35;
      for (let i = 0; i < 5; i++) {
        const e = round(u - (hash(q.s, i) - 0.5) * 1.5, v - (hash(q.s, i + 9) - 0.5) * 1.5) / (0.09 + hash(q.s, i + 20) * 0.2);
        if (e < 1) l -= 0.17;
        else if (e < 1.25) l += 0.12;
      }
      return tone(ramp, l, q.x, q.y);
    },
    planet(u, v, q, ramp) {
      const d = round(u, v);
      if (d > 0.98) return;
      const n = cloudy(u * 2.2 + q.s * 5, v * 3.4);
      if (ramp === stuff.fire && Math.abs(n - 0.5) < 0.035 && q.l > 0.2) return ramp[4];
      const land = n > 0.52 && ramp !== stuff.fire;
      return tone(land ? stuff[q.s & 1 ? 'light' : 'iron'] : ramp, q.l * 1.1 + (n - 0.5) * 0.5 - (d > 0.88 ? 0.12 : 0), q.x, q.y);
    },
    gas(u, v, q, ramp) {
      const d = round(u, v) / 0.72, ring = Math.hypot(u * 0.98, (v - u * 0.28) * 3.4);
      if (ring < 1 && ring > 0.8 && (v - u * 0.28 > 0 || d > 1)) return tone(stuff.iron, 0.6 + (ring - 0.9) * 2 - u * 0.2, q.x, q.y);
      if (d > 1) return;
      const band = Math.sin((v * 9 + noise(u * 3 + q.s, v * 8) * 2.4) * 1.2);
      return tone(q.s & 1 ? ramp : hazard, q.l * 1.05 + band * 0.12, q.x, q.y);
    },
    star(u, v, q, ramp) {
      const d = round(u, v), a = Math.atan2(v, u), edge = 0.76 + noise(Math.cos(a) * 3 + q.f * 0.7 + q.s, Math.sin(a) * 3) * 0.24;
      if (d > edge) return;
      if (d > edge - 0.12) return dither(q.x, q.y) > 0.45 ? ramp[2] : undefined;
      return tone(ramp, 1.12 - d * d * 0.8 + (cloudy(u * 5 + q.s + q.f * 0.12, v * 5) - 0.6) * 0.95, q.x, q.y);
    },
    cloud(u, v, q, ramp) {
      const n = cloudy(u * 1.9 + q.s * 3, v * 1.9) * 1.25 - round(u, v) * 0.78;
      if (n < 0.06 || n * 1.7 < dither(q.x, q.y) * 0.8) return;
      return tone(ramp, 0.25 + n * 1.35, q.x, q.y);
    },
    cluster(u, v, q, ramp) {
      const d = round(u, v), h = hash(q.x * 1.31 + q.s, q.y * 1.77);
      if (d > 1 || h > (1 - d) ** 2 * 1.1 + 0.02) return;
      return ramp[d < 0.35 ? 4 : h * 40 < 8 ? 4 : 3];
    },
    galaxy(u, v, q, ramp) {
      const y = v * 1.55, d = round(u, y);
      if (d > 1) return;
      if (d < 0.2) return tone(hazard, 1.1 - d * 2, q.x, q.y);
      const arm = Math.cos(2 * (Math.atan2(y, u) - Math.log(d) * 2.6)), l = (arm * 0.5 + 0.5) * (1.1 - d) + noise(u * 9, y * 9 + q.s) * 0.18;
      if (l < 0.18 + dither(q.x, q.y) * 0.3) return;
      return hash(q.x, q.y + q.s) > 0.93 ? [255, 255, 255] : tone(ramp, l * 1.2, q.x, q.y);
    },
    pulsar(u, v, q) {
      const d = round(u, v);
      if (d < 0.52) return tone(sea, 1.15 - d * 0.9 + (noise(u * 6 + q.f, v * 6) - 0.5) * 0.3, q.x, q.y);
      if (d > 0.72 && d < 0.95 && dither(q.x, q.y) > 0.3) return Math.floor((Math.atan2(v, u) / TAU) * 12 + q.f + 24) & 1 ? sea[3] : sea[1];
    },
    // Somebody lives here
    home(u, v, q) {
      const d = round(u, v) / 0.8;
      if (d > 1.24) return;
      if (d > 1) return dither(q.x, q.y) > (d - 1) * 4 ? sea[d > 1.12 ? 2 : 3] : undefined;
      const n = cloudy(u * 2.4 + 3 + q.s, v * 2.4), land = n > 0.47;
      if (land && hash(Math.floor(u * 9), Math.floor(v * 9) + q.s) > 0.62 && hash(q.x, q.y) > 0.45) return hazard[(q.f + q.x) % 5 ? 4 : 3];
      return tone(land ? stuff.light : sea, q.l * 0.95 + 0.12 + (n - 0.47) * 0.4, q.x, q.y);
    },
    // Hunters look to the right
    net(u, v, q) {
      const y = Math.abs(v);
      if (box(u, y, 0.1, 0.55, 0.95, 0.8) || box(u, y, 0.75, 0.3, 0.95, 0.8)) return tone(hazard, 0.75 - v * 0.3, q.x, q.y, 0.2);
      if (box(u, y, -0.75, 0, 0.35, 0.62 - Math.max(0, -u - 0.3) * 0.5)) return box(u, y, 0, 0, 0.25, 0.22) ? sea[4] : tone(hull, 0.6 - v * 0.6, q.x, q.y, 0.3);
      if (box(u, y, -1, 0.15, -0.75, 0.42)) return stuff.fire[3];
    },
    gun(u, v, q) {
      const y = Math.abs(v);
      if (y < 0.1 && u > 0.2) return hull[4];
      if (y < (0.75 - u) * 0.42 && u > -0.7) return box(u, y, -0.05, 0, 0.3, 0.15) ? hazard[4] : tone(alarm, 0.62 - v * 0.7, q.x, q.y, 0.3);
      if (box(u, y, -0.8, 0.5, 0.05, 0.92) && u < 0.75 - y) return tone(hull, 0.55 - v * 0.4, q.x, q.y, 0.2);
      if (box(u, y, -1, 0, -0.7, 0.25)) return stuff.fire[3];
    },
    mine(u, v, q) {
      const d = round(u, v);
      if (d < 0.62) return box(u, Math.abs(v), 0.1, 0, 0.45, 0.25) ? sea[4] : tone(hazard, 0.6 - v * 0.6, q.x, q.y, 0.3);
      if (d < 1 && Math.abs(Math.abs(Math.atan2(v, u)) - 1.9) < 0.45) return Math.floor(d * 14) & 1 ? hull[0] : hazard[3];
    },
    // Boss machines
    pod(u, v, q) {
      const y = Math.abs(v);
      if (box(u, y, 0.25, 0.12, 1, 0.38)) return u > 0.85 ? alarm[3] : tone(hull, 0.62 - v * 0.5, q.x, q.y, 0.3);
      const d = Math.max(Math.abs(u + 0.15) * 0.95, y) + Math.abs(u + 0.15) * 0.3;
      if (d > 0.84) return;
      if (round(u + 0.1, v) < 0.26) return alarm[round(u + 0.1, v) < 0.12 ? 4 : 3];
      if (d > 0.7) return (Math.floor((u + v) * 5) & 1 ? hazard : hull)[q.x + q.y < 0 ? 0 : (Math.floor((u + v) * 5) & 1 ? 3 : 0)];
      return tone(hull, 0.55 - v * 0.55 - u * 0.2, q.x, q.y, 0.4);
    },
    broom(u, v, q) {
      const d = round(u, v), a = Math.atan2(v, u);
      if (d > 0.98) return;
      if (d > 0.8) return (Math.floor((a / TAU) * 24 + 24) & 1 ? hazard : hull)[Math.floor((a / TAU) * 24 + 24) & 1 ? 3 : 0];
      if (d < 0.3) return tone(alarm, 1 - d * 2, q.x, q.y);
      if (d > 0.5 && d < 0.58) return hull[1];
      if (d > 0.62 && d < 0.72 && Math.floor((a / TAU) * 30 + 30) % 3 === 0) return hazard[4];
      return tone(hull, q.l * 0.8 + 0.2, q.x, q.y, 0.5);
    },
    // A quarry moon behind bolted plates, with a furnace in the middle
    fort(u, v, q) {
      const x = Math.abs(u), hex = Math.max(x * 0.87 + Math.abs(v) * 0.5, Math.abs(v)), d = round(u, v);
      if (hex > 0.86) return;
      if (hex > 0.72) return Math.floor((u - v) * 7 + 40) & 1 ? hazard[v > 0.2 ? 2 : 3] : hull[0];
      if (d < 0.3) return d < 0.22 ? (Math.floor(v * 14 + 20) & 1 ? stuff.fire[3] : stuff.fire[4]) : hull[4];
      if (Math.abs(x * 0.5 - Math.abs(v) * 0.87) < 0.035 || x < 0.035) return hull[0];
      if (Math.abs(d - 0.54) < 0.035) return Math.floor((Math.atan2(v, u) / TAU) * 18 + 18) & 1 ? hazard[4] : hull[1];
      return tone(hull, q.l * 0.8 + 0.12 + (hash(Math.floor(u * 6), Math.floor(v * 6)) - 0.5) * 0.14, q.x, q.y, 0.4);
    },
    keeper(u, v, q) {
      const d = round(u, v), a = Math.atan2(v, u);
      if (d < 0.56) {
        if (d < 0.16) return sea[4];
        return tone(sea, 0.95 - d * 0.7 + (cloudy(u * 5 + q.f * 0.4, v * 5) - 0.5) * 0.8, q.x, q.y);
      }
      if (d > 0.66 && d < 0.76) return Math.floor((a / TAU) * 18 + q.f * 0.5 + 36) % 3 ? stuff.ice[3] : undefined;
      if (d > 0.86 && d < 0.98) return Math.floor((a / TAU) * 12 - q.f * 0.5 + 36) & 1 ? stuff.iron[4] : stuff.iron[1];
    },
  };
  const lined = new Set(['rock', 'chip', 'bolt', 'tank', 'sat', 'module', 'moon', 'planet', 'gas', 'net', 'gun', 'mine', 'pod', 'broom', 'fort', 'keeper', 'dust']);
  // How many turned pictures a shape needs; the others only flicker or keep still.
  const turns = { rock: 14, chip: 6, bolt: 6, tank: 14, sat: 16, module: 12, net: 24, gun: 24, mine: 24, pod: 24, broom: 20, moon: 1, planet: 1, gas: 1, fort: 1, cloud: 1, cluster: 1, galaxy: 14, dust: 1 };
  const flicker = { star: 4, pulsar: 4, home: 5, keeper: 4 };
  shapes.sun = shapes.star;
  flicker.sun = 4;

  function draw(kind, el, r, seed, frame, white) {
    const n = Math.ceil(r) + 1, p = paper(n * 2 + 1, n * 2 + 1), img = p.c.createImageData(p.w, p.h), d = img.data,
      f = shapes[kind], ramp = stuff[el] || stuff.iron, a = turns[kind] > 1 ? (frame / turns[kind]) * TAU : 0, cos = Math.cos(a), sin = Math.sin(a), q = { s: seed, f: frame };
    for (let y = -n; y <= n; y++)
      for (let x = -n; x <= n; x++) {
        const u = x / r, v = y / r;
        if (u * u + v * v > 1.25) continue;
        q.x = x + 64;
        q.y = y + 64;
        q.l = lamp(u, v);
        const c = f(u * cos + v * sin, v * cos - u * sin, q, ramp);
        if (c) {
          const i = ((y + n) * p.w + x + n) * 4;
          (d[i] = white ? 255 : c[0]), (d[i + 1] = white ? 255 : c[1]), (d[i + 2] = white ? 255 : c[2]), (d[i + 3] = 255);
        }
      }
    if (lined.has(kind) && r > 3)
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const i = (y * p.w + x) * 4;
          if (d[i + 3]) continue;
          const on = (X, Y) => X >= 0 && Y >= 0 && X < p.w && Y < p.h && d[(Y * p.w + X) * 4 + 3] === 255;
          if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) (d[i] = LINE[0]), (d[i + 1] = LINE[1]), (d[i + 2] = LINE[2]), (d[i + 3] = 254);
        }
    p.c.putImageData(img, 0, 0);
    p.r = r;
    return p;
  }
  // Sizes in steps, so that a slow zoom does not redraw everything all the time
  const sizes = [];
  for (let r = 1; r < 90; r += r < 14 ? 1 : Math.ceil(r * 0.07)) sizes.push(r);
  const stepOf = (r) => {
    let i = Math.min(sizes.length - 1, Math.max(0, Math.round(r) - 1));
    if (r >= 14) for (i = 13; i < sizes.length - 1 && sizes[i + 1] <= r + 0.5; ) i++;
    return i;
  };
  let store = new Map();
  let fresh = 0; // new pictures this frame
  function sprite(kind, el, r, seed = 0, a = 0, time = 0, white = false) {
    const n = turns[kind] || 1, frame = n > 1 ? ((Math.round((a / TAU) * n) % n) + n) % n : flicker[kind] ? Math.floor(time * 5 + seed) % flicker[kind] : 0,
      size = stepOf(r), s = kind === 'pod' || kind === 'dust' ? 0 : seed % 7, key = `${kind}${el}${size}/${s}/${frame}${white ? 'w' : ''}`;
    let p = store.get(key);
    if (!p) {
      // While the camera rushes, last size's picture will do for a moment.
      if (fresh > 24 && size) for (const o of [1, -1, 2, -2, 3]) if ((p = store.get(`${kind}${el}${size + o}/${s}/${frame}`))) return p;
      if (store.size > 5000) store = new Map();
      fresh++;
      store.set(key, (p = draw(kind, el, sizes[size], s, frame, white)));
    }
    return p;
  }

  // ---------- the hole itself ----------
  const WIDE = 192, TALL = 24;
  const swirl = new Float32Array(WIDE * TALL);
  for (let y = 0; y < TALL; y++)
    for (let x = 0; x < WIDE; x++) {
      const a = (x / WIDE) * TAU;
      swirl[y * WIDE + x] = noise(Math.cos(a) * 1.7 + 9 + y * 0.3, Math.sin(a) * 1.7 + y * 0.3) * 0.75 + noise(Math.cos(a) * 3.4 + 30 + y * 0.9, Math.sin(a) * 3.4) * 0.25;
    }
  const glow = {
    fire: many('2a0c48 6e1d78 c8346c ff7436 ffc04e fff6cc'),
    ice: many('0e1850 1f479e 3a8ae0 74c8fa c0f2ff ffffff'),
    iron: many('241448 54389a 9068d0 c0a4ec e6d8ff ffffff'),
    light: many('0e2a48 1c6a60 3cb46c 9ce46e ecfa9a ffffff'),
    rage: many('280826 6a0a3a b81a40 f04a3a ff9a5a ffe8c0'),
    first: many('16061e 4a0c4e 96206a dc4a5a ff9a4a fff0b0'),
    white: many('123a6e 2a7ac0 6cc4f0 b8f0ff e8fdff ffffff'),
  };
  // The disk takes the colour of what it is made of.
  function blend(mix) {
    let sum = 0;
    // Squared, or everything together would only make beige.
    for (const k in mix) sum += mix[k] ** 2.5;
    return glow.fire.map((_, i) => [0, 1, 2].map((c) => Object.keys(mix).reduce((n, k) => n + (0.62 * glow[k][i][c] * mix[k] ** 2.5) / sum, 0.38 * glow.fire[i][c])));
  }
  // Bends the picture that is already there, then lays the disk and the shadow over it.
  function hole(c, W, H, cx, cy, R, o) {
    const lens = Math.min(o.lens || 4.2, 4.2), L = Math.ceil(R * lens),
      x0 = Math.max(0, Math.floor(cx - L)), y0 = Math.max(0, Math.floor(cy - L)), x1 = Math.min(W, Math.ceil(cx + L)), y1 = Math.min(H, Math.ceil(cy + L)), w = x1 - x0, h = y1 - y0;
    if (w < 1 || h < 1) return;
    const img = c.getImageData(x0, y0, w, h), out = img.data, src = new Uint32Array(out.buffer.slice(0)), dst = new Uint32Array(out.buffer);
    const ramp = o.ramp, inner = R * 1.32, outer = inner + R * (0.35 + 1.25 * o.disk), wide = outer - inner, cos = Math.cos(o.tilt), sin = Math.sin(o.tilt), white = o.white, t = o.t * o.speed;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x + x0 + 0.5 - cx, dy = y + y0 + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy);
        if (d > L) continue;
        const i = y * w + x;
        if (d > R) {
          // Light from behind arrives bent.
          const fade = 1 - d / L, bent = d - ((white ? -1.1 : 1.9) * R * R * Math.min(1, fade * 1.8)) / d, k = bent / d,
            sx = Math.floor(cx + dx * k) - x0, sy = Math.floor(cy + dy * k) - y0;
          if (sx >= 0 && sy >= 0 && sx < w && sy < h) dst[i] = src[sy * w + sx];
        } else dst[i] = white ? 0xffffffff : 0xff120406;
        const u = dx * cos + dy * sin, v = (dy * cos - dx * sin) / 0.4, rho = Math.sqrt(u * u + v * v);
        const px = x + x0, py = y + y0;
        if (rho > inner && rho < outer && (v > 0 || d > R)) {
          const f = (rho - inner) / wide, a = Math.atan2(v, u) / TAU + 1 - (t * 0.5) / (0.6 + f) + f * 0.35,
            n = swirl[(Math.floor(f * (TALL - 1)) % TALL) * WIDE + (Math.floor((a - Math.floor(a)) * WIDE) % WIDE)],
            b = (1 - f) * 0.9 + (n - 0.5) * 1.1 - (u / rho) * 0.12;
          if (b > 0.14 + (dither(px, py) - 0.3) * 0.16) {
            const s = ramp[Math.max(0, Math.min(5, Math.floor(b * 6 + (dither(px, py) - 0.5) * 0.5)))];
            dst[i] = 0xff000000 | (s[2] << 16) | (s[1] << 8) | s[0];
          }
        } else if (d > R && d < R * 1.2 + 0.8) {
          // The far side of the disk, bent up over the shadow
          const b = 5 - Math.floor(((d - R) / (R * 0.2 + 0.8)) * 2.6 + dither(px, py)), s = ramp[Math.max(2, b)];
          dst[i] = 0xff000000 | (s[2] << 16) | (s[1] << 8) | s[0];
        }
      }
    c.putImageData(img, x0, y0);
  }

  // ---------- small pictures ----------
  const marks = {
    ice: '.....#...../..#..#..#../...#.#.#.../....###..../.#########./....###..../...#.#.#.../..#..#..#../.....#.....',
    iron: '...........*.##.....##./####...####/###########/###########/.#########./..#######../...#####.../....###..../.....#.....'.replace('*', '/'),
    fire: '.....#...../....##...../....###..../..#.####.../..######.#./.#########./.####.####./.###...###./..##...##../...##.##...',
    light: '.....#...../.....#...../....###..../....###..../###########/..#######../...#####.../..###.###../..#.....#..',
    moons: '........##./.......####/........##./....###..../...#...#.../...#...#.../....###..../.##......../####......./.##........',
    steam: '#....#....#/.#...#...#./..#.###.#../...#####.../#####.#####/...#####.../..#.###.#../.#...#...#./#....#....#',
    melt: '..#######../.#.......#./#..#####..#/#.#######.#/#.#######.#/#..#####..#/.#.......#./..#######../....#.#..../...#...#...',
    slow: '.#########./..#.....#../..#.###.#../...#.#.#.../....#.#..../....#.#..../...#.#.#.../..#.###.#../..#######../.#########.',
    magnet: '###.....###/###.....###/.........../###.....###/###.....###/###.....###/####...####/.#########./..#######../....###....',
    nova: '.....#...../.#..###..#./..#.....#../....###..../##.#####.##/##.#####.##/....###..../..#.....#../.#..###..#./.....#.....',
  };
  const paint = { ice: ['#e6fcff', '#3f8ad6'], iron: ['#efeaff', '#736a98'], fire: ['#ffe48c', '#d44a30'], light: ['#fbffdc', '#52bc78'] };
  function icon(id, need) {
    const p = paper(25, 25), a = paint[need[0]], b = paint[need[1] || need[0]], rows = marks[id].split('/');
    const oy = Math.floor((25 - rows.length * 2) / 2);
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch !== '#') return;
        const second = x > 5;
        p.c.fillStyle = second ? b[1] : a[1];
        p.c.fillRect(2 + x * 2, oy + y * 2 + 1, 2, 2);
        p.c.fillStyle = second ? b[0] : a[0];
        p.c.fillRect(2 + x * 2, oy + y * 2, 2, 1);
      }),
    );
    return p;
  }
  // Pictures on the cards, 96 pixels wide
  function face(kind, mix = { fire: 2, iron: 1, ice: 0.3, light: 0.3 }) {
    const p = paper(96, 96), c = p.c;
    const back = { over: ['#0a0620', '#1c1038'], dawn: ['#2a1a68', '#c8506e'], quiet: ['#05030f', '#0c0720'] }[kind] || ['#0e0830', '#2c1258'];
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x += 1) (c.fillStyle = back[y / 96 + (dither(x, y) - 0.5) * 0.5 > 0.55 ? 1 : 0]), c.fillRect(x, y, 1, 1);
    if (kind !== 'quiet') for (let i = 0; i < 46; i++) (c.fillStyle = i % 5 ? '#8a7ac8' : '#ffffff'), c.fillRect(Math.floor(hash(i, 2) * 96), Math.floor(hash(i, 5) * 96), 1, 1);
    const put = (k, el, r, x, y, s = 0, a = 0) => {
      const q = sprite(k, el, r, s, a);
      c.drawImage(q.canvas, Math.round(x - q.w / 2), Math.round(y - q.h / 2));
    };
    const eye = (x, y, R, disk, o = {}) => hole(c, 96, 96, x, y, R, { ramp: blend(mix), disk, tilt: -0.35, t: 1.3, speed: 1, ...o });
    if (kind === 'birth') put('sat', '', 13, 20, 24, 0, 0.5), put('rock', 'fire', 6, 78, 20, 2), put('rock', 'iron', 9, 82, 74, 3), put('chip', 'ice', 4, 16, 74, 1), eye(48, 52, 15, 0.9);
    else if (kind === 'home') put('home', '', 27, 48, 50, 2), put('moon', 'iron', 6, 82, 22, 2);
    else if (kind === 'gulp') put('rock', 'iron', 10, 18, 74, 4), put('rock', 'ice', 7, 78, 16, 2), eye(52, 46, 20, 0.7, { ramp: glow.rage });
    else if (kind === 'fort') put('fort', '', 26, 50, 46), put('gun', '', 8, 17, 78, 0, -0.6), put('net', '', 8, 80, 82, 0, -1.8);
    else if (kind === 'broom') put('broom', '', 22, 48, 48), [0, 1, 2, 3].forEach((i) => put('pod', '', 12, 48 + Math.cos(i * 1.57 + 0.6) * 32, 48 + Math.sin(i * 1.57 + 0.6) * 32, 0, i * 1.57 + 0.6));
    else if (kind === 'keeper') {
      for (let i = -48; i < 48; i++) (c.fillStyle = Math.abs(i) & 1 ? '#6cc8f4' : '#d4f8ff'), c.fillRect(48 + i, 48 + Math.round(i * 0.5) - 3, 1, 7);
      put('keeper', '', 25, 48, 48);
    } else if (kind === 'white') put('rock', 'iron', 7, 14, 20, 2), put('star', 'fire', 6, 84, 74, 2), eye(48, 48, 19, 1, { ramp: glow.white, white: true });
    else if (kind === 'first') put('galaxy', 'light', 13, 16, 18, 2), put('cluster', 'light', 10, 82, 80, 2), eye(48, 48, 25, 0.95, { ramp: glow.first });
    else if (kind === 'over') put('dust', 'fire', 2, 30, 30), put('dust', 'light', 2, 70, 60), put('dust', 'ice', 2, 26, 66), eye(48, 48, 6, 0.15);
    else if (kind === 'quiet') eye(48, 48, 20, 0.05, { ramp: glow.iron });
    else if (kind === 'dawn') {
      put('galaxy', 'light', 45, 48, 48, 2, 0.4);
      eye(48, 48, 9, 1, { ramp: glow.light });
      [[16, 20], [80, 24], [22, 78], [78, 76]].forEach(([x, y], i) => put('home', '', 8, x, y, i));
    }
    return p;
  }
  window.EaterArt = { sprite, hole, blend, glow, stuff, icon, face, paper, hash, noise, dither, begin: () => (fresh = 0) };
})();
