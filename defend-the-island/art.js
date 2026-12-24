'use strict';
// Every picture is made here at load time. Solid things (castle, towers, ships) are
// carved from small functions of space, so light and overlap come out right by themselves.
(() => {
  const TW = 16, // half a tile across, and half of that down
    TH = 8;
  const hex = (s) => {
    const n = parseInt(s.slice(1), 16);
    return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
  };
  const shade = (c, k) => {
    const f = (s) => Math.min(255, ((c >>> s) & 255) * k) | 0;
    return (0xff000000 | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0;
  };
  const blend = (a, b, k) => {
    const f = (s) => (((a >>> s) & 255) * (1 - k) + ((b >>> s) & 255) * k) | 0;
    return (0xff000000 | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0;
  };
  const clear = (c, a) => ((c & 0xffffff) | (Math.round(a * 255) << 24)) >>> 0;
  const glow = (c) => ((c & 0xffffff) | 0xfe000000) >>> 0; // never shaded
  const hash = (x, y, s = 0) => {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s, 982451653)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y, s) => {
    const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v);
    return (hash(a, b, s) * (1 - f) + hash(a + 1, b, s) * f) * (1 - g) + (hash(a, b + 1, s) * (1 - f) + hash(a + 1, b + 1, s) * f) * g;
  };

  // Only the part of a sheet that holds anything.
  function crop(p) {
    let l = p.w, r = -1, t = p.h, b = -1;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.d[y * p.w + x]) (l = Math.min(l, x)), (r = Math.max(r, x)), (t = Math.min(t, y)), (b = Math.max(b, y));
    if (r < 0) return null;
    const q = new Paper(r - l + 1, b - t + 1);
    for (let y = t; y <= b; y++) q.d.set(p.d.subarray(y * p.w + l, y * p.w + r + 1), (y - t) * q.w);
    return { img: q.canvas(), x: l, y: t };
  }

  class Paper {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.d = new Uint32Array(w * h);
    }
    set(x, y, c) {
      x |= 0;
      y |= 0;
      if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
    }
    get(x, y) {
      return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0;
    }
    // A dark rim keeps small things readable on busy ground.
    rim(c = hex('#1a1424')) {
      const old = this.d.slice(), { w, h } = this;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (old[i]) continue;
        if ((x && old[i - 1]) || (x < w - 1 && old[i + 1]) || (y && old[i - w]) || (y < h - 1 && old[i + w])) this.d[i] = c;
      }
      return this;
    }
    canvas() {
      const c = document.createElement('canvas');
      c.width = this.w;
      c.height = this.h;
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer), this.w, this.h), 0, 0);
      return c;
    }
  }

  // solid(u, v, z) gives a colour or 0; u and v in tiles, z in pixels.
  function carve(solid, r, h, angle = 0, rim = true) {
    const w = Math.ceil(r * 4 * TW) + 4, p = new Paper(w, Math.ceil(r * 4 * TH) + h + 4), ox = w / 2, oy = h + 2 + r * 2 * TH;
    const cos = Math.cos(angle), sin = Math.sin(angle), e = 0.055;
    for (let z = 0; z < h; z++) for (let y = Math.max(0, Math.floor(h - z)); y < Math.min(p.h, oy - z + r * 2 * TH + 1); y++) for (let x = 0; x < w; x++) {
      const a = (x + 0.5 - ox) / TW, b = (y + 0.5 - oy + z) / TH, gx = (a + b) / 2, gy = (b - a) / 2;
      if (gx < -r || gy < -r || gx > r || gy > r) continue;
      const u = gx * cos + gy * sin, v = gy * cos - gx * sin, c = solid(u, v, z);
      if (!c) continue;
      if (c >>> 24 === 0xfe) p.set(x, y, (c | 0xff000000) >>> 0);
      else p.set(x, y, shade(c, !solid(u, v, z + 1) ? 1.14 : solid(u + e * cos, v - e * sin, z) ? 0.94 : 0.66));
    }
    if (rim) p.rim();
    return { img: p.canvas(), ox, oy };
  }

  // ---------- colours ----------
  const C = {};
  for (const [k, v] of Object.entries({
    stone: '#a39a9c', stone2: '#8b8288', stone3: '#bdb4b0', dark: '#2a2230', wood: '#8f5a34', wood2: '#6f4128', wood3: '#b07a45', roof: '#d9762f', roof2: '#b9561f', blue: '#2447d6', blue2: '#3f6bff',
    gold: '#f2c14a', red: '#cf2f33', red2: '#a51f2b', red3: '#ec5a47', iron: '#59606f', iron2: '#3c4150', bone: '#f3ead2', white: '#f4f1e6', leaf: '#4f9a3c', fire: '#ff9a2e', hot: '#ffe27a',
    ghost: '#9fe8dc', ghost2: '#5fb7b4', plum: '#6d3a8c', plum2: '#4d2768', green: '#3f7d3b', frost: '#cdf3ff', glass: '#fff3a6', straw: '#d8b86a',
  })) C[k] = hex(v);
  const bricks = (a, b) => (u, v, z) => {
    const row = Math.floor(z / 4), along = Math.floor((u - v) * 7 + (row % 2) * 0.5);
    return z % 4 === 0 ? shade(a, 0.82) : hash(along, row) < 0.28 ? b : a;
  };
  const planks = (a, b) => (u, v, z) => (z % 4 === 0 ? b : a);
  const stone = bricks(C.stone, C.stone3), wall = bricks(C.stone, C.stone2);
  const teeth = (t) => Math.floor(t * 8 + 40) % 2 === 0;
  const box = (u, v, a, b, x = 0, y = 0) => Math.abs(u - x) <= a && Math.abs(v - y) <= b;
  const round = (u, v, r, x = 0, y = 0) => (u - x) ** 2 + (v - y) ** 2 <= r * r;

  // ---------- castle ----------
  const castle = carve((u, v, z) => {
    const a = Math.max(Math.abs(u), Math.abs(v));
    // corner towers
    for (const [x, y, h] of [[-1.2, -1.2, 42], [1.2, -1.2, 36], [-1.2, 1.2, 36], [1.2, 1.2, 31]]) {
      if (round(u, v, 0.27, x, y)) {
        const d = Math.hypot(u - x, v - y);
        if (z < h) return z > h - 6 && z < h - 3 ? C.stone3 : z > 14 && z < 21 && Math.abs(u - x) < 0.05 && d > 0.2 ? C.dark : stone(u, v, z);
        if (z < h + 4 && d > 0.17 && teeth(Math.atan2(v - y, u - x) / 1.6)) return C.stone;
      }
    }
    // curtain wall with its gates and banners
    if (a > 1.14 && a < 1.32) {
      const along = Math.abs(u) > Math.abs(v) ? v : u, front = u > 1.14 || v > 1.14;
      if (z < 22) {
        if (front && a > 1.22) {
          const m = Math.abs(along);
          if (m < 0.24 && z < 15 - (m / 0.24) ** 2 * 6) return m > 0.17 ? C.stone3 : Math.floor(along * 26) % 2 ? C.wood2 : C.dark;
          const k = Math.abs(m - 0.6);
          if (k < 0.13 && z > 6 - k * 14 && z < 19) return k > 0.1 ? C.gold : z > 10 && z < 15 && k < 0.05 ? C.white : C.blue;
        }
        return wall(u, v, z);
      }
      if (z < 26 && a > 1.24 && teeth(along)) return C.stone3;
    }
    if (a >= 1.14) return 0;
    if (z < 9) return Math.max(Math.abs(u), Math.abs(v)) > 0.9 ? C.stone2 : hash(Math.floor(u * 18), Math.floor(v * 18)) < 0.3 ? C.leaf : C.green;
    // the keep, with the gun on its roof
    const ku = u + 0.28, kv = v + 0.28, k = Math.max(Math.abs(ku), Math.abs(kv));
    if (k < 0.56) {
      if (z < 48) {
        const side = Math.abs(ku) > Math.abs(kv) ? kv : ku;
        if (k > 0.5 && [18, 32].some((h) => z >= h && z < h + 7) && (Math.abs(side - 0.22) < 0.055 || Math.abs(side + 0.22) < 0.055)) return C.dark;
        if (z > 42 && z < 45) return C.stone3;
        return stone(u, v, z);
      }
      if (z < 52 && k > 0.44 && teeth(Math.abs(ku) > Math.abs(kv) ? kv : ku)) return C.stone3;
      if (z < 50 && k <= 0.44) return z === 49 ? C.wood : C.stone2;
    }
    // stores under orange roofs
    if (box(u, v, 0.34, 0.2, 0.72, -0.45)) {
      const t = Math.abs(v + 0.45);
      if (z < 18) return C.stone3;
      if (z < 28 - t * 46) return z % 3 ? C.roof : C.roof2;
    }
    if (box(u, v, 0.2, 0.34, -0.5, 0.74)) {
      const t = Math.abs(u + 0.5);
      if (z < 16) return C.stone3;
      if (z < 26 - t * 46) return z % 3 ? C.roof : C.roof2;
    }
    return 0;
  }, 1.55, 58);

  // ---------- towers: four looks each ----------
  const base = (u, v, z, r, h) => round(u, v, r) && z < h && (z > h - 3 ? C.stone3 : stone(u, v, z));
  const drum = (u, v, z, r, h, body, top) => {
    const d = Math.hypot(u, v);
    if (d > r) return 0;
    if (z < h) return z > h - 3 ? top || C.stone3 : body(u, v, z);
    return z < h + 3 && d > r - 0.09 && teeth(Math.atan2(v, u) / 1.55) ? C.stone3 : 0;
  };
  const wooden = planks(C.wood, C.wood2);
  const looks = {
    ballista: [
      [(u, v, z) => base(u, v, z, 0.36, 5) || (box(u, v, 0.23, 0.23) && z < 15 && (z > 12 ? C.wood3 : box(u, v, 0.15, 0.15) || Math.abs(Math.abs(u) - Math.abs(v)) < 0.06 ? wooden(u, v, z) : 0)), 16],
      [(u, v, z) => base(u, v, z, 0.38, 8) || (box(u, v, 0.27, 0.27) && z < 21 && (z > 18 ? C.wood3 : z > 13 && z < 16 ? C.blue : wooden(u, v, z))), 22],
      [(u, v, z) => drum(u, v, z, 0.4, 18, stone, C.iron) || (round(u, v, 0.26) && z < 21 && C.iron2), 22],
      [(u, v, z) => base(u, v, z, 0.38, 8) || (box(u, v, 0.28, 0.28) && z < 27 && (z > 24 ? C.gold : z > 12 && z < 21 && Math.abs(Math.abs(u) - Math.abs(v)) > 0.12 && Math.max(Math.abs(u), Math.abs(v)) > 0.24 ? C.red : wooden(u, v, z))), 28],
    ],
    cannon: [
      [(u, v, z) => drum(u, v, z, 0.37, 10, wall), 14],
      [(u, v, z) => base(u, v, z, 0.42, 5) || drum(u, v, z, 0.36, 16, stone, C.gold), 20],
      [(u, v, z) => drum(u, v, z, 0.45, 9, wall, C.iron) || (round(u, v, 0.3) && z < 11 && C.iron2), 14],
      [(u, v, z) => base(u, v, z, 0.43, 6) || drum(u, v, z, 0.38, 19, (a, b, c) => (c > 10 && c < 14 ? C.red : stone(a, b, c)), C.red3), 24],
    ],
    tavern: [0, 1, 2, 3].map((n) => [(u, v, z) => {
      const h = [9, 14, 15, 13][n], roof = [C.roof, C.roof, C.blue, C.green][n], roof2 = [C.roof2, C.roof2, hex('#1b2f9c'), hex('#2c5a34')][n];
      if (box(u, v, 0.42, 0.42) && z < 2) return C.stone2;
      if (n > 1 && round(u, v, 0.12, -0.28, -0.24) && z < h + 14) return z > h + 11 ? C.gold : n === 2 ? stone(u, v, z) : C.wood;
      if (box(u, v, 0.34, 0.28)) {
        if (z < h) {
          if (v > 0.23 && Math.abs(u) < 0.07 && z < 8) return C.dark;
          if ((v > 0.23 || u > 0.29) && z > h - 6 && z < h - 2 && Math.abs(Math.abs(u) - 0.2) < 0.05) return glow(C.glass);
          return n === 2 ? stone(u, v, z) : Math.floor((u - v) * 9 + 40) % 4 === 0 || z % 7 === 0 ? C.wood2 : C.straw;
        }
      }
      if (box(u, v, 0.4, 0.36) && z >= h && z < h + 11 - Math.abs(v) * 31) return z % 3 ? roof : roof2;
      return 0;
    }, [26, 30, 34, 32][n]]),
    light: [0, 1, 2, 3].map((n) => [(u, v, z) => {
      const h = [22, 28, 32, 30][n], r = (n === 3 ? 0.3 : 0.25) - (z / h) * 0.09, d = Math.hypot(u, v);
      if (d < 0.38 && z < 4) return C.stone2;
      if (z < h) return d < r ? (Math.floor(z / 6) % 2 ? [C.red, C.red, C.gold, C.blue][n] : C.white) : z > h - 3 && d < r + 0.08 ? C.iron2 : 0;
      const k = n === 3 ? 0.19 : 0.13;
      if (z < h + 7) return d < k ? glow(n === 3 ? C.frost : C.glass) : 0;
      return z < h + 11 && d < k + 0.05 - (z - h - 7) * 0.045 ? (n > 1 ? C.gold : C.red2) : 0;
    }, [34, 40, 44, 42][n]]),
    oil: [0, 1, 2, 3].map((n) => [(u, v, z) => {
      const d = Math.hypot(u, v), h = [7, 10, 12, 10][n];
      if (d < 0.4 && z < h) return z > h - 3 ? C.stone3 : wall(u, v, z);
      if (z < h + 9) {
        const r = 0.2 + Math.sin(((z - h) / 9) * 2.6) * 0.09 + (n > 1 ? 0.03 : 0);
        if (d < r) return z > h + 6 && d < r - 0.06 ? glow(n === 3 ? C.gold : C.fire) : n === 2 ? C.red2 : C.iron2;
      }
      if (n && box(u, v, 0.05, 0.05, -0.3, 0) && z < h + 16) return C.wood;
      if (n && box(u, v, 0.05, 0.05, 0.3, 0) && z < h + 16) return C.wood2;
      return n && z >= h + 14 && z < h + 16 && Math.abs(v) < 0.05 && Math.abs(u) < 0.34 ? C.wood3 : 0;
    }, [18, 28, 30, 28][n]]),
    bell: [0, 1, 2, 3].map((n) => [(u, v, z) => {
      const d = Math.hypot(u, v), h = [6, 10, 12, 12][n], post = [C.wood, C.wood, C.red2, C.white][n];
      if (box(u, v, 0.36, 0.36) && z < h) return z > h - 3 ? C.stone3 : stone(u, v, z);
      if (z < h + 17 && Math.abs(Math.abs(u) - 0.27) < 0.06 && Math.abs(Math.abs(v) - 0.27) < 0.06) return post;
      if (z >= h + 5 && z < h + 15 && d < 0.19 - (z - h - 5) * 0.011 && d > (z < h + 8 ? 0.1 : -1)) return z < h + 7 ? shade(C.gold, 1.15) : C.gold;
      return z >= h + 16 && z < h + 25 - Math.max(Math.abs(u), Math.abs(v)) * 22 && box(u, v, 0.37, 0.37) ? (z % 3 ? [C.roof, C.roof, C.red, C.blue][n] : C.roof2) : 0;
    }, [34, 38, 40, 40][n]]),
    whirl: [0, 1, 2, 3].map((n) => [(u, v, z) => {
      // a carved head on a rock, half under water
      const c = [C.stone2, C.stone, C.plum, C.frost][n];
      if (round(u, v, 0.18 - z * 0.004) && z < 7) return C.stone2;
      if (!round(u, v, 0.13) || z > 15 + n) return 0;
      return z > 9 && z < 12 && (u > 0.05 || v > 0.05) && Math.abs(Math.abs(u - v) - 0.1) < 0.05 ? glow(n === 2 ? C.fire : C.hot) : z > 14 ? C.gold : c;
    }, 19]),
  };
  const towers = {};
  for (const [k, list] of Object.entries(looks)) towers[k] = list.map(([f, h]) => ({ ...carve(f, 0.5, h + 2), top: h }));

  // ---------- ships ----------
  const skull = ['.###.', '#####', '#.#.#', '#####', '.###.', '.#.#.'];
  const yards = {
    s: { len: 1.25, wide: 0.24, hull: 7, wood: [C.wood, C.wood2], trim: C.gold, masts: [[0.02, 31, 0.36, 9, 25]], sail: [C.red, C.red2] },
    l: { len: 1.15, wide: 0.17, hull: 5, wood: [C.wood3, C.wood], trim: C.red3, masts: [[0.12, 25, 0.26, 7, 21]], sail: [C.red3, C.red], jib: true },
    g: { len: 1.75, wide: 0.33, hull: 11, wood: [C.wood, C.wood2], trim: C.gold, masts: [[-0.42, 35, 0.34, 17, 30], [0.06, 43, 0.46, 14, 36], [0.52, 34, 0.32, 14, 28]], sail: [C.red, C.red2], ports: true },
    f: { len: 1.3, wide: 0.25, hull: 7, wood: [hex('#6f8f99'), hex('#4d6a78')], trim: C.ghost, masts: [[-0.18, 28, 0.3, 11, 23], [0.26, 32, 0.34, 10, 26]], sail: [C.ghost, C.ghost2], torn: true },
    u: { len: 1.4, wide: 0.32, hull: 10, wood: [C.iron2, C.dark], trim: C.red, masts: [[0.1, 33, 0.34, 15, 28]], sail: [hex('#4a4456'), hex('#35303f')], ports: true },
    b: { len: 1.15, wide: 0.23, hull: 7, wood: [hex('#5a3a30'), hex('#3d2622')], trim: C.fire, masts: [[0.02, 27, 0.3, 9, 22]], sail: [C.fire, hex('#d8531f')], torn: true },
    I: { len: 2.3, wide: 0.46, hull: 14, wood: [C.iron, C.iron2], trim: C.red, masts: [], sail: [C.red, C.red2], ports: true, iron: true },
    K: { len: 2.4, wide: 0.44, hull: 15, wood: [hex('#6a4038'), hex('#4c2a2c')], trim: C.gold, masts: [[-0.6, 44, 0.42, 21, 38], [0.06, 56, 0.58, 18, 48], [0.72, 44, 0.42, 18, 38]], sail: [C.plum, C.plum2], ports: true },
    G: { len: 2.4, wide: 0.42, hull: 14, wood: [hex('#5e8a8c'), hex('#3f6670')], trim: C.ghost, masts: [[-0.6, 42, 0.4, 20, 36], [0.06, 56, 0.56, 17, 48], [0.72, 42, 0.4, 17, 36]], sail: [C.ghost, C.ghost2], torn: true, ports: true, lamp: true },
  };
  const hull = (y) => (u, v, z) => {
    const t = u / y.len; // -0.5 stern, 0.5 bow
    if (t > -0.5 && t < 0.5) {
      const beam = y.wide * (t > 0.05 ? Math.sqrt(Math.max(0, 1 - ((t - 0.05) / 0.45) ** 2)) : 1 - Math.max(0, -t - 0.3) * 0.9) * (0.68 + (0.32 * Math.min(z, y.hull)) / y.hull);
      const deck = y.hull + (t < -0.27 ? 5 : 0) + (t > 0.34 ? 2 : 0), side = Math.abs(v) > beam - 0.07;
      if (Math.abs(v) < beam) {
        if (z < deck - 2) {
          if (y.ports && side && z > y.hull * 0.4 && z < y.hull * 0.4 + 3 && Math.floor(u * 9 + 40) % 2 === 0) return C.dark;
          if (y.iron) return z % 5 === 0 && Math.floor(u * 14 + 40) % 2 ? C.stone3 : z < 3 ? C.red2 : y.wood[0];
          if (t < -0.42 && z > y.hull - 1 && Math.abs(v) < beam - 0.08) return glow(y.lamp ? C.ghost : C.hot);
          return z === deck - 3 ? y.trim : z % 3 ? y.wood[0] : y.wood[1];
        }
        if (z < deck && side) return y.trim;
        if (z === deck - 2) return y.iron ? C.iron : C.wood3;
      }
    }
    if (y.iron) {
      const d = Math.hypot(u, v * 1.3);
      if (z < y.hull + 9 && z >= y.hull - 2 && d < 0.5 - (z - y.hull) * 0.022) return z % 4 === 0 ? C.iron2 : Math.abs(z - y.hull - 4) < 2 && Math.floor(Math.atan2(v, u) * 4 + 20) % 3 === 0 ? glow(C.fire) : C.iron;
      for (const x of [-0.5, -0.8]) if (round(u, v, 0.1, x) && z < y.hull + 24) return z > y.hull + 19 ? C.red : C.iron2;
      if (round(u, v, 0.05, 0.75) && z < y.hull + 18) return C.iron2;
      if (Math.abs(v) < 0.03 && u < 0.75 && u > 0.45 && z > y.hull + 11 && z < y.hull + 17) return C.red;
      return 0;
    }
    for (const [i, [x, h, w, low, high]] of y.masts.entries()) {
      if (round(u, v, 0.035, x) && z < h) return C.wood2;
      if (z > h - 5 && z < h && Math.abs(v) < 0.04 && u < x && u > x - 0.2) return y.lamp ? C.ghost2 : C.dark;
      const two = high - low > 18 ? [[low, low + (high - low) * 0.56, 1], [low + (high - low) * 0.62, high, 0.74]] : [[low, high, 1]];
      for (const [n, [a, b, k]] of two.entries()) {
        const half = w * k * (1 - ((z - a) / (b - a)) * 0.16);
        // The yards are braced round a little, so sails show from every side.
        const su = (u - x) * 0.78 + v * 0.62, sv = v * 0.78 - (u - x) * 0.62;
        if (z < a || z > b || Math.abs(sv) > half) continue;
        const belly = 0.13 * (1 - (sv / half) ** 2) * Math.sin(((z - a) / (b - a)) * 2.6 + 0.3);
        if (Math.abs(su - 0.04 - belly) > 0.045) continue;
        if (y.torn && hash(Math.floor(sv * 13), Math.floor(z / 3), i) < 0.16 + (b - z < 3 ? 0 : 0.08)) return 0;
        if (z > b - 1) return C.wood2;
        const main = i === Math.floor(y.masts.length / 2) && n === 0;
        if (main && !y.jib) {
          const px = Math.floor(sv * 15 + 2.5), py = Math.floor((b - 3 - z) / 1.5);
          if (skull[py]?.[px] === '#') return y.torn ? C.dark : C.bone;
        }
        return Math.floor(sv * 9 + 40) % 3 === 0 ? y.sail[1] : y.sail[0];
      }
    }
    if (y.masts.length && t > 0.42 && t < 0.62 && Math.abs(v) < 0.03 && Math.abs(z - y.hull - (t - 0.42) * 26) < 2) return C.wood2;
    return 0;
  };
  const TURNS = 16,
    fleet = {};
  // One picture for each of sixteen headings, made when first seen.
  function ship(kind, dir) {
    const n = ((Math.round((dir / 6.28318) * TURNS) % TURNS) + TURNS) % TURNS, id = kind + n;
    if (!fleet[id]) {
      const y = yards[kind], h = Math.max(y.hull + 28, ...y.masts.map((m) => m[1] + 2));
      fleet[id] = { ...carve(hull(y), y.len * 0.58, h, (n / TURNS) * 6.28318), h };
    }
    return fleet[id];
  }

  // ---------- people: rows of letters, two steps ----------
  const inks = { k: '#1a1424', s: '#f0bd8c', S: '#c98a5c', r: '#d4353a', R: '#9d2230', w: '#f3ead2', b: '#2f57e0', B: '#1e3694', n: '#7a4a2c', N: '#54301e', g: '#59606f', G: '#aab4c4', y: '#f2c14a', l: '#4f9a3c', L: '#2f6a34', p: '#6d3a8c' };
  const people = {
    raider: [['..rrr...', '.rrrrr..', '.kskss..', '..sss..G', '.wwwww.G', 'swrwrwsG', '.wwwww.n', '..nnn...', '.nn.nn..', '.k...k..'], ['..rrr...', '.rrrrr..', '.kskss..', '..sss..G', '.wwwww.G', 'swrwrwsG', '.wwwww.n', '..nnn...', '..nnn...', '..k.k...']],
    runner: [['..yy....', '.yyyy...', '.ksks...', '..sss.G.', '.pppppG.', 's.ppp.s.', '..ppp...', '..n.n...', '.n...n..', 'k.....k.'], ['..yy....', '.yyyy...', '.ksks...', '..sss.G.', '.pppppG.', 's.ppp.s.', '..ppp...', '...n....', '..nn....', '..k.k...']],
    brute: [['...nnnn....', '..nssssn...', '..kskssn...', '..ssssnn.GG', '.RRRRRRR.GG', 'sRRggRRRsnG', 'ssRggRRsSn.', '.sRRRRRS.n.', '..RRRRR....', '..NN.NN....', '..NN.NN....', '..kk.kk....'], ['...nnnn....', '..nssssn...', '..kskssn...', '..ssssnn.GG', '.RRRRRRR.GG', 'sRRggRRRsnG', 'ssRggRRsSn.', '.sRRRRRS.n.', '..RRRRR....', '...NNNN....', '...NNNN....', '...kkkk....']],
    militia: [['..GGG...', '.GGGGG..', '.kskss..', '..sss.G.', '.bbbbbG.', 'sbwbwbs.', '.bbbbbn.', '..nnn...', '.nn.nn..', '.k...k..'], ['..GGG...', '.GGGGG..', '.kskss..', '..sss.G.', '.bbbbbG.', 'sbwbwbs.', '.bbbbbn.', '..nnn...', '..nnn...', '..k.k...']],
    knight: [['...y....', '..GGGG..', '.GGGGGG.', '.GkGkGG.', '.GGGGGG.G', 'bbyGGGbbG', 'bbyGGGb.G', 'bbyGGG..y', '.b.GGG...', '..GG.GG..', '..gg.gg..'], ['...y....', '..GGGG..', '.GGGGGG.', '.GkGkGG.', '.GGGGGG.G', 'bbyGGGbbG', 'bbyGGGb.G', 'bbyGGG..y', '.b.GGG...', '...GGG...', '...ggg...']],
    hunter: [['..lll...', '.llllll.', '.kskss..', '..sss.n.', '.lllll.n', 'sLlLlLsn', '.lllll.n', '..nnn.n.', '.nn.nn..', '.k...k..'], ['..lll...', '.llllll.', '.kskss..', '..sss.n.', '.lllll.n', 'sLlLlLsn', '.lllll.n', '..nnn.n.', '..nnn...', '..k.k...']],
  };
  const crowd = {};
  for (const [k, frames] of Object.entries(people)) crowd[k] = frames.map((rows) => {
    const w = Math.max(...rows.map((r) => r.length)), make = (flip) => {
      const p = new Paper(w + 2, rows.length + 2);
      rows.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && p.set(flip ? w - x : x + 1, y + 1, hex(inks[c]))));
      return p.rim().canvas();
    };
    return [make(false), make(true)];
  });

  // ---------- plants ----------
  function palm(seed, sway) {
    const p = new Paper(46, 48), h = 19 + hash(seed, 1) * 9, lean = (hash(seed, 2) - 0.5) * 12;
    let x = 23, y = 45;
    for (let i = 0; i <= h; i++) {
      const t = i / h;
      x = 23 + lean * t * t + sway * t;
      y = 45 - i;
      const c = hex(i % 4 ? '#a9743f' : '#7b4d2b');
      p.set(x - 1, y, c), p.set(x, y, shade(c, 1.2)), i < h * 0.6 && p.set(x + 1, y, shade(c, 0.7));
    }
    const greens = ['#35893a', '#54b043', '#96d850', '#2c7440'].map(hex);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283 + hash(seed, k + 5) * 0.5, reach = 10 + hash(seed, k + 20) * 5, near = Math.sin(a);
      for (let t = 0; t < 1; t += 0.05) {
        const fx = x + Math.cos(a) * reach * t + sway * t, fy = y - 5 * Math.sin(t * 2.4) + near * reach * 0.45 * t + t * t * 7;
        const c = greens[near < -0.3 ? 3 : t > 0.55 ? 0 : k % 2 ? 1 : 2];
        p.set(fx, fy, c), p.set(fx, fy + 1, shade(c, 0.78));
        if (t > 0.2 && Math.round(t * 20) % 2) p.set(fx, fy + 2, shade(c, 0.64));
      }
    }
    for (const [dx, dy] of [[-1, 1], [1, 1], [0, 2]]) p.set(x + dx, y + dy, hex('#6b3d22'));
    return { img: p.rim(hex('#16331f')).canvas(), ox: 23, oy: 46 };
  }
  const palms = [1, 2, 3, 4].map((s) => [palm(s, 0), palm(s, 1), palm(s, 2)]);
  function bush(seed) {
    const p = new Paper(18, 14);
    for (let i = 0; i < 90; i++) {
      const a = hash(seed, i) * 6.283, d = Math.sqrt(hash(seed, i, 3)), x = 9 + Math.cos(a) * d * 6, y = 8 + Math.sin(a) * d * 3.4 - 1;
      const c = hex(y < 6 ? '#79c44b' : y < 9 ? '#4d9f40' : '#2f7437');
      p.set(x, y, c), p.set(x + 1, y, c);
    }
    if (seed % 2) for (let i = 0; i < 4; i++) p.set(5 + hash(seed, i, 9) * 8, 5 + hash(seed, i, 8) * 4, hex(seed % 4 === 1 ? '#ff7a9c' : '#ffe27a'));
    return { img: p.rim(hex('#1b3d22')).canvas(), ox: 9, oy: 11 };
  }
  const bushes = [1, 2, 3, 4, 5].map(bush);

  // ---------- the island itself ----------
  const PADX = 40, UP = 64, FINE = 20, LEVELS = 10; // water levels between low and high
  function land(rows) {
    const N = rows.length, at = (x, y) => rows[y]?.[x] ?? '-';
    const W = N * 2 * TW + PADX * 2, H = N * 2 * TH + UP + 40, ox = W / 2, oy = UP + TH;
    // screen of cell centre: ox + (x - y) * TW, oy + (x + y) * TH - z
    const steps = {}; // paths climb from the beach
    rows.forEach((r, y) => [...r].forEach((c, x) => {
      if (c !== 'p') return;
      const near = (n) => [-n, 0, n].some((i) => [-n, 0, n].some((j) => '.,'.includes(at(x + i, y + j)) && (i || j)));
      steps[y * N + x] = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => '.,-'.includes(at(x + i, y + j)) && at(x + i, y + j) !== '-') ? 6 : near(2) ? 11 : 16;
    }));
    const tall = (x, y) => {
      const c = at(x, y);
      return c === 'T' ? 26 : c === 'C' ? 18 : c === 'p' ? steps[y * N + x] : 'gyo'.includes(c) ? 16 : c === 'r' ? 9 : c === '.' ? 1 : 0;
    };
    // A finely sampled height map; the edges of cells wander a little.
    const S = N * FINE, high = new Float32Array(S * S), who = new Uint16Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const gx = (i + 0.5) / FINE - 0.5, gy = (j + 0.5) / FINE - 0.5;
      const wx = gx + (noise(gx * 2.6, gy * 2.6, 1) - 0.5) * 0.42, wy = gy + (noise(gx * 2.6, gy * 2.6, 2) - 0.5) * 0.42;
      let cx = Math.round(wx), cy = Math.round(wy);
      if (at(Math.round(gx), Math.round(gy)) === 'C' || at(cx, cy) === 'C') (cx = Math.round(gx)), (cy = Math.round(gy));
      const c = at(cx, cy);
      let z = tall(cx, cy);
      if (c === 'r') z = Math.max(0, 11 - Math.hypot(gx - cx, gy - cy) * 17 + (noise(gx * 7, gy * 7, 4) - 0.5) * 7);
      else if (z > 9) z += (noise(gx * 6, gy * 6, 3) - 0.5) * (c === 'T' ? 1 : 1.6);
      high[j * S + i] = z;
      who[j * S + i] = (cy + 1) * 32 + cx + 1;
    }
    const look = (gx, gy) => {
      const i = Math.floor((gx + 0.5) * FINE), j = Math.floor((gy + 0.5) * FINE);
      return i < 0 || j < 0 || i >= S || j >= S ? -1 : j * S + i;
    };
    const height = (gx, gy) => {
      const i = look(gx, gy);
      return i < 0 ? 0 : high[i];
    };
    const grass = ['#3c8a3a', '#4c9c3c', '#62b043', '#86c94e'].map(hex), dirt = ['#c39a5c', '#d3ae6e', '#b1874e'].map(hex), rock = ['#5a5162', '#756a78', '#8f8388', '#aa9d99'].map(hex);
    const slab = ['#b5aca6', '#a0979a', '#c9c1b6'].map(hex);
    const strips = [];
    const strip = (d) => (strips[d] ??= new Paper(W, H));
    const heart = rows.findIndex((r) => r.includes('C')) + 1 + rows.find((r) => r.includes('C')).indexOf('C') + 1;
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      for (let z = 28; z > 1; z--) {
        const a = (px + 0.5 - ox) / TW, b = (py + 0.5 - oy + z) / TH, gx = (a + b) / 2, gy = (b - a) / 2, i = look(gx, gy);
        if (i < 0 || high[i] < z) continue;
        const cx = (who[i] & 31) - 1, cy = (who[i] >> 5) - 1, c = at(cx, cy), top = high[i] - z < 1, n = noise(gx * 5, gy * 5, 7), q = hash(px, py, 5);
        let ink;
        if (c === 'r') ink = shade(rock[Math.min(3, Math.floor(n * 3 + q * 1.2))], top ? 1.15 : 0.85);
        else if (top) {
          if (c === 'p') ink = q < 0.04 ? rock[3] : dirt[n + q * 0.3 > 0.75 ? 1 : n + q * 0.3 < 0.4 ? 2 : 0];
          else if (c === 'T' && Math.hypot(gx - cx, gy - cy) < 0.42) ink = Math.floor(gx * 5) !== Math.floor(gx * 5 + 0.12) || Math.floor(gy * 5) !== Math.floor(gy * 5 + 0.12) ? slab[1] : slab[q < 0.2 ? 2 : 0];
          else if (c === 'C') ink = slab[q < 0.3 ? 1 : 0];
          else {
            ink = grass[Math.min(3, Math.floor(n * 2.7 + q * 0.9))];
            if (q > 0.985) ink = hex(hash(cx, cy, 8) < 0.5 ? '#ffe9a0' : '#ff9ab0');
          }
          if (c === 'p' && z < 14 && Math.floor((gx + gy) * 7) % 3 === 0) ink = shade(ink, 0.8); // worn steps
        } else {
          const right = high[Math.max(0, look(gx + 0.08, gy))] >= z ? 0 : 1, drop = high[i] - z;
          const crack = noise((gx - gy) * 6, z * 0.16, 9), ledge = noise((gx - gy) * 2, z * 0.5, 11);
          ink = drop < 2.4 + n * 3 && c !== 'p' && c !== 'C' ? grass[q < 0.4 ? 1 : 0] : rock[Math.min(3, Math.floor(ledge * 2.6 + crack * 1.6))];
          ink = shade(ink, (right ? 0.7 : 0.98) * (crack < 0.25 ? 0.72 : 1) * (z < 4 ? 0.8 : 1));
        }
        strip(c === 'C' ? heart : cx + cy).set(px, py, ink);
        break;
      }
    }

    // How dry each spot is: sand above, flats between the tides, sea below.
    const deep = (x, y) => {
      let d = 9;
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (!'-w'.includes(at(x + i, y + j))) d = Math.min(d, Math.hypot(i, j));
      return -0.02 - 0.17 * d;
    };
    const known = new Map();
    const worth = (x, y) => {
      const c = at(x, y), k = y * 99 + x;
      if (c === '-' || c === 'w') return known.get(k) ?? (known.set(k, deep(x, y)), known.get(k));
      return c === ',' ? 0.52 : c === 'W' ? 0.36 : c === 'r' ? 0.1 : 1.25;
    };
    const dry = new Float32Array(W * H);
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const a = (px + 0.5 - ox) / TW, b = (py + 0.5 - oy) / TH, gx = (a + b) / 2, gy = (b - a) / 2, i = Math.floor(gx), j = Math.floor(gy), u = gx - i, v = gy - j;
      const f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v);
      dry[py * W + px] = (worth(i, j) * (1 - f) + worth(i + 1, j) * f) * (1 - g) + (worth(i, j + 1) * (1 - f) + worth(i + 1, j + 1) * f) * g + (noise(gx * 3, gy * 3, 21) - 0.5) * 0.3 + (noise(gx * 9, gy * 9, 22) - 0.5) * 0.1;
    }
    const sand = ['#f2dfa4', '#e8cf8e', '#dcbd78'].map(hex), mud = ['#cfae74', '#bb9862', '#a98757'].map(hex), foam = hex('#f2fffb');
    const shallow = clear(hex('#5fe0d0'), 0.72), mid = clear(hex('#2fb7c4'), 0.55), low = clear(hex('#1f8fb8'), 0.4);
    const shores = [];
    for (let k = 0; k <= LEVELS; k++) {
      const p = new Paper(W, H), level = 0.1 + (k / LEVELS) * 0.76;
      for (let i = 0; i < dry.length; i++) {
        const s = dry[i];
        if (s < level - 1.3) continue;
        const x = i % W, y = (i / W) | 0, q = hash(x, y, 31);
        if (s > level) {
          const ripple = Math.sin(y * 1.1 + noise(x * 0.09, y * 0.09, 32) * 14) > 0.55;
          p.d[i] = s > 0.93 ? sand[q < 0.12 ? 2 : q < 0.4 ? 1 : 0] : s < level + 0.09 ? mud[2] : mud[ripple ? 1 : q < 0.08 ? 2 : 0];
        } else if (s > level - 0.05) p.d[i] = foam;
        else if (s > level - 0.3 + q * 0.06) p.d[i] = s > level - 0.13 && s < level - 0.1 && q < 0.6 ? clear(foam, 0.7) : shallow;
        else if (s > level - 0.72 + q * 0.1) p.d[i] = mid;
        else if (s > level - 1.2 + q * 0.12) p.d[i] = low;
      }
      shores.push(p.canvas());
    }
    return { W, H, ox, oy, N, height, shores, LEVELS, heart, strips: Array.from(strips, (p) => p && crop(p)) };
  }

  // ---------- the sea: a small tile that repeats, in eight moments ----------
  const SEA = 192;
  function sea(colors) {
    const inks = colors.map(hex), frames = [];
    const wave = (x, y, t, k, s) => Math.sin(((x * k[0] + y * k[1]) / SEA) * 6.28318 + t * 6.28318 * k[2] + s);
    for (let n = 0; n < 8; n++) {
      const p = new Paper(SEA, SEA), t = n / 8;
      for (let y = 0; y < SEA; y++) for (let x = 0; x < SEA; x++) {
        const v = wave(x, y, t, [2, 6, 1], wave(x, y, 0, [1, 1, 0], 1) * 1.6) + wave(x, y, t, [-5, 11, 1], wave(x, y, 0, [2, -1, 0], 3) * 1.4) * 0.8 + wave(x, y, t, [7, 17, -1], 4) * 0.6 + wave(x, y, t, [-9, 23, 1], 1) * 0.5 + wave(x, y, 0, [1, -2, 0], 2) * 0.45 + (hash(x >> 1, y, 3) - 0.5) * 0.9;
        p.set(x, y, inks[v > 2.15 ? 3 : v > 0.9 ? 2 : v > -0.8 ? 1 : 0]);
      }
      frames.push(p.canvas());
    }
    return frames;
  }

  const whites = new WeakMap();
  function white(img) {
    if (!whites.has(img)) {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      whites.set(img, c);
    }
    return whites.get(img);
  }
  window.IslandArt = { TW, TH, castle, towers, ship, yards, crowd, palms, bushes, land, sea, SEA, white, hash, noise, UP };
})();
