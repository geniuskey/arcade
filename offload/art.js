'use strict';
// Every picture is made here. The buggies are small voxel models, baked into pixel sprites for each angle.
(() => {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w = Math.max(1, Math.round(w));
    canvas.height = h = Math.max(1, Math.round(h));
    const c = canvas.getContext('2d');
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(Math.round(x), Math.round(y), Math.round(dx), Math.round(dy))) };
  };
  const rgb = (s) => [0, 1, 2].map((i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16));
  const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => {
    const p = rgb(a),
      q = rgb(b);
    return hex(p.map((v, i) => v + (q[i] - v) * t));
  };

  // ---------- the buggy ----------
  // x: across, y: up, z: forward; one voxel is 10 cm.
  const paints = {
    yellow: ['#ffc21a', '#e08c0c'], red: ['#e8402e', '#a5232c'], orange: ['#ff8436', '#c04c1c'], green: ['#6fd04a', '#36883c'],
    blue: ['#4a9cff', '#2a5cc4'], teal: ['#46d6c0', '#1f8c90'], purple: ['#a060f0', '#6030b0'], pink: ['#ff7cc0', '#c43c88'],
  };
  function model(paint, roll) {
    const [main, deep] = paints[paint],
      m = new Map();
    const set = (x, y, z, color) => m.set(x + 40 + (y << 7) + (z << 14), [x, y, z, color]);
    const box = (x0, x1, y0, y1, z0, z1, color) => {
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) set(x, y, z, color);
    };
    const both = (x0, x1, ...rest) => (box(x0, x1, ...rest), box(-x1, -x0, ...rest));
    // chassis and arms
    box(-5, 5, 5, 6, 3, 31, '#2c2830');
    both(6, 7, 5, 5, 5, 7, '#4a4650');
    both(6, 7, 5, 5, 26, 28, '#4a4650');
    both(6, 6, 6, 11, 5, 6, '#e0402c'); // shocks
    both(6, 6, 6, 11, 27, 28, '#e0402c');
    // bodywork
    box(-5, 5, 7, 11, 2, 9, main);
    box(-5, 5, 7, 7, 2, 9, deep);
    box(-1, 1, 12, 12, 2, 9, '#2c2830');
    box(-5, 5, 7, 10, 21, 30, main);
    box(-4, 4, 11, 11, 21, 27, main);
    box(-1, 1, 11, 12, 21, 30, '#2c2830');
    both(5, 6, 7, 10, 10, 20, main);
    both(5, 6, 7, 7, 10, 20, deep);
    both(6, 11, 12, 12, 1, 11, main); // fenders
    both(6, 11, 11, 11, 1, 1, deep);
    both(6, 11, 12, 12, 22, 31, main);
    // tail
    box(-7, 7, 7, 7, 0, 0, '#8d8794');
    box(-7, 7, 4, 4, 1, 1, '#8d8794');
    both(4, 5, 9, 10, 1, 1, '#ff3b30');
    both(2, 2, 6, 6, 0, 1, '#c8c2cc');
    box(-2, 2, 8, 10, 1, 1, '#1d1a22');
    // cage
    for (const z of [10, 20]) both(6, 6, 11, 18, z, z, '#1d1a22');
    for (const z of [10, 15, 20]) box(-6, 6, 18, 18, z, z, '#1d1a22');
    both(6, 6, 18, 18, 10, 20, '#1d1a22');
    for (let i = 0; i < 7; i++) both(5, 5, 11 + i, 11 + i, 4 + i, 4 + i, '#1d1a22');
    // four lamps on the roof
    for (const x of [-6, -2, 1, 5]) box(x, x + 1, 19, 21, 19, 20, '#3a3440'), box(x, x + 1, 19, 21, 21, 21, '#fff3b0'), box(x, x + 1, 21, 21, 19, 20, '#fff3b0');
    // driver
    for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) if (x * x + y * y + z * z < 11) set(x, y + 14, z + 14, Math.abs(x) < 1 ? '#e0402c' : z > 1 ? '#26304c' : '#f4f1f8');
    box(-3, 3, 8, 11, 12, 15, '#4c5a80');
    // tyres
    for (const [z0, r] of [[6, 5.6], [27, 5]])
      for (let y = -6; y <= 6; y++)
        for (let z = -6; z <= 6; z++) {
          const d = Math.hypot(y, z);
          if (d > r) continue;
          const tread = Math.floor(((Math.atan2(y, z) / Math.PI + 1) * 8 + roll * 0.5) % 2) === 0;
          for (let x = 7; x <= 11; x++) {
            const color = d > r - 1.3 ? (tread !== (x > 8 && x < 11) ? '#3c3640' : '#17141c') : d < 2 ? '#d8d2dc' : x === 11 ? '#5a5462' : '#17141c';
            set(x, y + 5, z + z0, color);
            set(-x, y + 5, z + z0, color);
          }
        }
    return m;
  }
  const models = {};
  // Seen from behind and a little above. P: pixels to a voxel.
  function bake(paint, roll, yaw, pitch, P = 3.1, tilt = 0.24) {
    const m = (models[paint + roll] ||= model(paint, roll));
    const size = Math.ceil(P * 46),
      mid = size / 2,
      ink = new Array(size * size),
      deep = new Float32Array(size * size).fill(1e9);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), ct = Math.cos(tilt), st = Math.sin(tilt);
    const has = (x, y, z) => m.has(x + 40 + (y << 7) + (z << 14));
    const cell = Math.ceil(P + 0.6);
    for (const [vx, vy, vz, color] of m.values()) {
      const top = !has(vx, vy + 1, vz),
        back = !has(vx, vy, vz - 1),
        left = !has(vx - 1, vy, vz),
        right = !has(vx + 1, vy, vz);
      if (!top && !back && !left && !right && has(vx, vy, vz + 1) && has(vx, vy - 1, vz)) continue;
      let y = vy - 5,
        z = vz - 16,
        x = vx;
      [y, z] = [y * cp + z * sp, z * cp - y * sp]; // nose up
      [x, z] = [x * cy + z * sy, z * cy - x * sy]; // nose to the right
      const up = y * ct + z * st,
        far = z * ct - y * st;
      const px = Math.round(mid + x * P - cell / 2),
        py = Math.round(mid + 4 * P - up * P - cell / 2);
      const side = (sy > 0.2 && left) || (sy < -0.2 && right);
      const face = back ? 0 : side ? -0.2 : top ? 0.2 : -0.34;
      for (let j = 0; j < cell; j++)
        for (let i = 0; i < cell; i++) {
          const k = (py + j) * size + px + i;
          if (px + i < 0 || px + i >= size || py + j < 0 || py + j >= size || far >= deep[k]) continue;
          deep[k] = far;
          const lit = top && j < cell * 0.45 ? 0.28 : face - (vy < 6 ? 0.12 : 0);
          ink[k] = lit > 0 ? mix(color, '#ffffff', lit) : mix(color, '#170d28', -lit);
        }
    }
    const p = paper(size, size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const k = y * size + x;
        if (ink[k]) p.dot(x, y, ink[k]);
        else if ((x && ink[k - 1]) || (x < size - 1 && ink[k + 1]) || ink[k - size] || ink[k + size]) p.dot(x, y, '#120a1c');
      }
    p.unit = P * 10; // pixels to a metre
    p.foot = mid + 9 * P * 1.02; // where the tyres stand
    return p;
  }
  const baked = new Map();
  const YAW = 0.13,
    PITCH = 0.16;
  function buggy(paint, yaw, pitch, roll) {
    const a = Math.max(-5, Math.min(5, Math.round(yaw / YAW))),
      b = Math.max(-5, Math.min(5, Math.round(pitch / PITCH)));
    const id = `${paint} ${a} ${b} ${roll}`;
    if (!baked.has(id)) baked.set(id, bake(paint, roll, a * YAW, b * PITCH));
    return baked.get(id);
  }
  const sides = {};
  const side = (paint) => (sides[paint] ||= bake(paint, 0, Math.PI / 2, 0, 1.15, 0.05));

  // ---------- things beside the road ----------
  // unit: pixels to a metre. Each stands on its bottom edge.
  const things = {};
  const thing = (name, w, h, unit, draw) => {
    const p = paper(w, h);
    seed = name.length * 977 + w * 31 + h;
    draw(p);
    p.unit = unit;
    things[name] = p;
  };
  const boulder = (tones, wide = 1) => (p) => {
    for (let x = 0; x < p.w; x++) {
      const u = (x / p.w) * 2 - 1,
        top = p.h * (1 - Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) * (0.86 + 0.14 * Math.sin(x * 0.5 * wide)));
      for (let y = Math.floor(top); y < p.h; y++) {
        const k = u * 0.5 + (y - top) / p.h + (rnd() - 0.5) * 0.12 + ((x + y * 2) % 11 === 0 ? 0.2 : 0);
        p.dot(x, y, y - top < 1.2 || x < 1 ? '#1a1020' : tones[k < 0.05 ? 0 : k < 0.42 ? 1 : k < 0.8 ? 2 : 3]);
      }
    }
  };
  thing('rock', 34, 22, 14, boulder(['#ff9c62', '#d2613a', '#96382e', '#5c2230']));
  thing('sandrock', 34, 18, 14, boulder(['#ffd28a', '#d8924e', '#9a5c40', '#5e3438']));
  thing('greyrock', 34, 22, 14, boulder(['#e8f0ff', '#8e9cc0', '#5c6890', '#363c60']));
  thing('mossrock', 34, 22, 14, boulder(['#a8d85a', '#5e8a48', '#3c5a40', '#22343a']));
  thing('basalt', 34, 26, 14, boulder(['#7a6272', '#4c3a50', '#32253c', '#1c1428'], 3));
  thing('spire', 40, 92, 9, (p) => {
    for (let y = 0; y < p.h; y++) {
      const wide = 9 + (y / p.h) * 9 + Math.sin(y * 0.35) * 1.6 + (y < 14 ? 3 : 0);
      for (let x = -wide; x <= wide; x++) {
        const band = Math.floor((y + Math.sin(x * 0.4) * 1.5) / 7) % 3;
        p.dot(20 + x, y, Math.abs(x) > wide - 1 || y < 1 ? '#2a1024' : x < -wide * 0.35 ? ['#f28a50', '#d8683c', '#ffa968'][band] : x < wide * 0.4 ? ['#b84c34', '#a03a30', '#c85a3a'][band] : ['#7a2a30', '#66202c', '#86323a'][band]);
      }
    }
  });
  thing('cactus', 26, 40, 13, (p) => {
    const arm = (x, y, w, h) => {
      p.dot(x - 1, y - 1, '#0e2a24', w + 2, h + 1);
      p.dot(x, y, '#3f9a4a', w, h);
      p.dot(x, y, '#8ad860', 2, h);
      p.dot(x + w - 2, y, '#23643e', 2, h);
      for (let k = 2; k < h; k += 4) p.dot(x + w / 2, y + k, '#d8f0a0');
    };
    arm(2, 12, 5, 12);
    arm(5, 20, 7, 5);
    arm(19, 8, 5, 12);
    arm(14, 16, 8, 5);
    arm(10, 2, 7, 38);
  });
  thing('scrub', 22, 12, 13, (p) => {
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI, r = rnd() * 11;
      p.dot(11 + Math.cos(a) * r, 11 - Math.sin(a) * r * 0.9, ['#d8c850', '#8a9c3c', '#4e6432'][i % 3], 2, 2);
    }
  });
  thing('palm', 60, 84, 10, (p) => {
    for (let y = 16; y < 84; y++) p.dot(28 + Math.sin(y * 0.03) * 7, y, y % 5 ? '#8a5a3c' : '#5c3830', 5), p.dot(28 + Math.sin(y * 0.03) * 7, y, '#c08850');
    for (const [a, l] of [[-2.9, 27], [-2.4, 24], [-1.8, 17], [-1.2, 18], [-0.7, 25], [-0.2, 28], [0.3, 22], [2.8, 22]])
      for (let k = 0; k < l; k++) {
        const x = 32 + Math.cos(a) * k, y = 18 + Math.sin(a) * k + (k * k) / 40;
        p.dot(x, y, '#143a30', 2, 7 - (k / l) * 3), p.dot(x, y, k % 3 ? '#4fae4c' : '#a0e060', 2, 3);
      }
  });
  const pine = (snow) => (p) => {
    p.dot(p.w / 2 - 2, p.h - 9, '#4c3038', 5, 9);
    for (let y = 0; y < p.h - 7; y++) {
      const step = (y % 13) / 13, wide = 2 + (y / p.h) * p.w * 0.36 + step * 5;
      for (let x = -wide; x <= wide; x++) p.dot(p.w / 2 + x, y, Math.abs(x) > wide - 1 ? '#0e2030' : snow && step < 0.42 + Math.sin(x) * 0.12 ? (x < 1 ? '#ffffff' : '#b8d4f4') : x < -1 ? '#3a7a6a' : '#1f4c50');
    }
  };
  thing('pine', 42, 78, 9, pine(true));
  thing('fir', 42, 78, 9, pine(false));
  thing('jungle', 72, 96, 9, (p) => {
    for (let y = 40; y < 96; y++) p.dot(31 - (y > 86 ? y - 86 : 0), y, '#3c2830', 10 + (y > 86 ? (y - 86) * 2 : 0)), p.dot(32, y, '#7a5040', 3);
    for (let i = 0; i < 460; i++) {
      const a = rnd() * 7, r = Math.sqrt(rnd()), x = 36 + Math.cos(a) * r * 32, y = 26 + Math.sin(a) * r * 22;
      const k = (y - 6) / 44 + (x - 20) / 90 + rnd() * 0.25;
      p.dot(x, y, k < 0.35 ? '#a8e85a' : k < 0.62 ? '#4fa848' : k < 0.95 ? '#24704a' : '#123c3a', 5, 4);
    }
    for (const x of [14, 48, 58]) for (let y = 40; y < 60 + x / 4; y++) p.dot(x + Math.sin(y * 0.2), y, '#3c8a44');
  });
  thing('fern', 30, 16, 12, (p) => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      for (let k = 0; k < 14; k++) p.dot(15 + Math.cos(a) * k, 15 + Math.sin(a) * k + (k * k) / 30, k % 2 ? '#6fd04a' : '#2e8a48', 2, 2);
    }
  });
  thing('vent', 40, 40, 11, (p) => {
    for (let y = 8; y < 40; y++) {
      const wide = 5 + (y - 8) * 0.44;
      for (let x = -wide; x <= wide; x++) p.dot(20 + x, y, Math.abs(x + Math.sin(y * 0.5) * 2) < 1.4 ? '#ffb03c' : x < 0 ? '#5c4256' : '#32253c');
    }
    p.dot(15, 6, '#ff7a24', 11, 3);
    p.dot(17, 4, '#ffe08a', 7, 3);
  });
  thing('lamp', 20, 80, 10, (p) => {
    p.dot(4, 6, '#2c2c48', 3, 74);
    p.dot(4, 6, '#2c2c48', 14, 3);
    p.dot(13, 9, '#fff3b0', 6, 4);
    p.dot(4, 6, '#6a6a94', 1, 74);
  });
  thing('crowd', 84, 26, 13, (p) => {
    for (let i = 0; i < 26; i++) {
      const x = 2 + (i % 13) * 6 + (i > 12 ? 3 : 0), y = i > 12 ? 6 : 1;
      p.dot(x, y, ['#f2c08c', '#a86a48', '#ffd8b0'][i % 3], 4, 4);
      p.dot(x - 1, y + 4, ['#e8402e', '#4a9cff', '#ffc21a', '#6fd04a', '#ff7cc0'][(i * 7) % 5], 6, 12);
      if (i % 4 === 0) p.dot(x - 1, y - 1, '#f2c08c', 1, 6);
    }
    p.dot(0, 15, '#f4f1f8', 84, 9);
    for (let x = 0; x < 84; x += 12) p.dot(x, 15, '#e8402e', 6, 9);
    p.dot(0, 24, '#2c2830', 84, 2);
  });
  const board = (draw, back = '#16203c') => (p) => {
    p.dot(4, p.h - 12, '#6a6470', 2, 12);
    p.dot(p.w - 6, p.h - 12, '#6a6470', 2, 12);
    p.dot(0, 0, '#0c0818', p.w, p.h - 11);
    p.dot(1, 1, '#f4f1f8', p.w - 2, p.h - 13);
    p.dot(2, 2, back, p.w - 4, p.h - 15);
    draw(p);
  };
  const arrow = (p, d, color) => {
    for (const x0 of [7, 17]) for (let y = 0; y < 13; y++) p.dot(d > 0 ? x0 + 6 - Math.abs(y - 6) : p.w - x0 - 10 + Math.abs(y - 6), 5 + y, color, 4);
  };
  thing('right', 32, 34, 14, board((p) => arrow(p, 1, '#ffffff'), '#d8302c'));
  thing('left', 32, 34, 14, board((p) => arrow(p, -1, '#ffffff'), '#d8302c'));
  thing('cutright', 34, 34, 11, board((p) => arrow(p, 1, '#17301c'), '#8ae04a'));
  thing('cutleft', 34, 34, 11, board((p) => arrow(p, -1, '#17301c'), '#8ae04a'));
  thing('jump', 34, 34, 11, board((p) => {
    for (const y0 of [6, 13]) for (let x = 0; x < 15; x++) p.dot(9 + x, y0 + Math.abs(x - 7), '#1d1a22', 1, 4);
  }, '#ffc21a'));
  thing('gate', 210, 92, 12, (p) => {
    for (const x of [4, 196]) {
      p.dot(x, 6, '#1d1a22', 10, 86);
      p.dot(x + 1, 6, '#8d8794', 3, 86);
      for (let y = 10; y < 92; y += 12) p.dot(x + 1, y, '#e8402e', 8, 6);
    }
    p.dot(0, 2, '#1d1a22', 210, 26);
    p.dot(2, 4, '#ffc21a', 206, 22);
    for (let x = 0; x < 34; x++) for (let y = 0; y < 3; y++) if ((x + y) % 2) p.dot(3 + x * 6, 4 + y * 3, '#1d1a22', 6, 3), p.dot(3 + x * 6, 17 + y * 3, '#1d1a22', 6, 3);
  });

  // ---------- the country behind ----------
  const W = 640,
    H = 150;
  // heights: how high the skyline stands at x. tones: lit to dark.
  function range(height, paint) {
    const p = paper(W, H);
    for (let x = 0; x < W; x++) {
      const top = Math.round(H - height(x)),
        slope = height(x + 3) - height(x - 3);
      for (let y = top; y < H; y++) p.dot(x, y, paint(x, y - top, slope, H - y));
    }
    return p;
  }
  const wave = (x, n, s = 0) => Math.sin((x / W) * Math.PI * 2 * n + s);
  // Mesas: flat tops with steep sides, at fixed places on the ring.
  const mesas = (list) => (x) => {
    let h = 6 + wave(x, 3) * 3 + wave(x, 7, 1) * 2;
    for (const [at, wide, high] of list) {
      const d = Math.abs(((x - at + W * 1.5) % W) - W / 2);
      const edge = wide / 2 - d + Math.sin(x * 0.7) * 1.5;
      if (edge > 0) h = Math.max(h, Math.min(high + Math.sin(x * 0.3) * 1.2, edge * 5 + (d < wide / 2 - 9 ? high : high * 0.45)));
      else if (edge > -18) h = Math.max(h, high * 0.45 * (1 + edge / 18));
    }
    return h;
  };
  const strata = (tones, haze, fade) => (x, d, slope, up) => {
    const band = Math.floor((up + Math.sin(x * 0.05) * 2) / 5) % 4,
      side = slope > 2 ? 0.25 : slope < -2 ? -0.25 : 0;
    const crack = Math.sin(x * 0.31 + Math.sin(x * 0.07) * 3) > 0.93 && d > 4;
    const base = d < 2 ? tones[0] : crack ? mix(tones[2], '#2a1030', 0.3) : tones[1 + (band % 3)];
    return mix(side < 0 ? mix(base, '#2a1030', 0.35) : side > 0 ? mix(base, tones[0], 0.4) : base, haze, fade);
  };
  const ridge = (list, s) => (x) => list.reduce((h, [n, a], i) => h + a * Math.abs(wave(x, n / 2, s + i)) ** 1.1, 6);
  const snowy = (haze, fade) => (x, d, slope, up) => {
    // Crooked ridges run down from each peak and split light from shade.
    const lit = wave(x + d * 0.45 + Math.sin(d * 0.3) * 3, 9, 1) + wave(x - d * 0.3, 4) * 0.7 > 0;
    const white = up > 36 + Math.sin(x * 0.4) * 5 + Math.sin(x * 0.13) * 6;
    return mix(white ? (lit ? '#ffffff' : '#b4ccf0') : lit ? '#7c94c8' : '#5a70ac', haze, fade);
  };
  const leafy = (tones, haze, fade) => (x, d) => mix(tones[d < 2 ? 0 : (x * 7 + d * 3) % 5 < 2 ? 1 : 2], haze, fade);
  function city(p, s) {
    seed = s;
    for (let x = 0; x < W; ) {
      const w = 10 + Math.floor(rnd() * 18),
        h = 18 + rnd() ** 2 * 74;
      p.dot(x, H - h, '#17164a', w, h);
      p.dot(x, H - h, '#2c2c78', 2, h);
      for (let y = H - h + 4; y < H - 3; y += 5) for (let k = 3; k < w - 3; k += 4) if (rnd() < 0.42) p.dot(x + k, y, ['#ffd86a', '#ff7cc0', '#6fe0ff'][Math.floor(rnd() * 2.4)], 2, 2);
      x += w + Math.floor(rnd() * 5);
    }
    return p;
  }
  // sky: top to horizon. road/verge: light and dark stripes. fog: what the distance fades to.
  const lands = {
    canyon: {
      sky: ['#1a58c8', '#3c8ce8', '#7cc4f8', '#ffe2b0'], fog: '#e8a878', road: ['#c87444', '#bd6a3e'], rut: '#a0522f', verge: ['#e08a50', '#d47c46'], edge: ['#f4ead8', '#d8402c'],
      hole: '#5c1c2c', dust: '#e8a870', props: ['cactus', 'rock', 'scrub', 'spire', 'rock', 'scrub'], wall: 'rock', sun: ['#fff8d8', 500, 0.3],
      far: () => [range(mesas([[60, 110, 62], [230, 70, 88], [420, 150, 54], [560, 60, 78]]), strata(['#ff9c62', '#d2613a', '#b84c34', '#c85a3a'], '#8ab4e8', 0.34)), range(mesas([[140, 90, 40], [330, 120, 50], [500, 80, 34]]), strata(['#ffa968', '#d8683c', '#a03a30', '#b84c34'], '#e8a878', 0.12))],
    },
    dunes: {
      sky: ['#2c1a6a', '#8a3a8c', '#f0705c', '#ffd070'], fog: '#e88a58', road: ['#d8a05c', '#ce9452'], rut: '#b47a40', verge: ['#f0c078', '#e4b068'], edge: ['#fff0c8', '#a04a5c'],
      hole: '#5a2444', dust: '#f8d090', props: ['sandrock', 'scrub', 'palm', 'sandrock', 'scrub'], wall: 'sandrock', sun: ['#fff0a0', 330, 0.62],
      far: () => [range((x) => 34 + wave(x, 2) * 16 + wave(x, 5, 1) * 7, (x, d) => mix(wave(x + d * 1.6, 2, 1.5) + wave(x + d, 5, 2.5) * 0.4 > 0 ? '#e88a58' : '#8a3c64', '#d8607a', 0.35)), range((x) => 18 + wave(x, 3, 2) * 10 + wave(x, 7) * 4, (x, d) => (d < 1 ? '#ffe0a0' : wave(x + d * 1.8, 3, 3.5) + wave(x + d, 7, 1.5) * 0.4 > 0 ? '#f0a860' : '#c06c58'))],
    },
    jungle: {
      sky: ['#1c7a9c', '#4cb8b8', '#a8e4c0', '#e8f8c8'], fog: '#9cd0a0', road: ['#9a7048', '#906642'], rut: '#745038', verge: ['#5cae48', '#50a040'], edge: ['#d8e8a0', '#7a5a38'],
      hole: '#1c3a50', dust: '#b89468', props: ['jungle', 'fern', 'jungle', 'mossrock', 'fern', 'palm'], wall: 'mossrock', sun: ['#ffffe0', 220, 0.25],
      far: () => [range(ridge([[4, 44], [10, 16]], 0.4), leafy(['#5cb890', '#3c9480', '#348874'], '#a8dcc8', 0.4)), range((x) => 26 + wave(x, 9) * 5 + Math.abs(wave(x, 21, 2)) * 9, leafy(['#8ad860', '#3c9048', '#2a7444'], '#9cd0a0', 0.1))],
    },
    snow: {
      sky: ['#3458b0', '#6c98dc', '#b4d4f4', '#f0f4ff'], fog: '#d4e2f8', road: ['#b4b8d0', '#a8acc6'], rut: '#8a90b0', verge: ['#ffffff', '#eef4ff'], edge: ['#e8402e', '#ffffff'],
      hole: '#24387c', dust: '#f4f8ff', props: ['pine', 'pine', 'greyrock', 'pine'], wall: 'greyrock', sun: ['#ffffff', 440, 0.3],
      far: () => [range(ridge([[3, 62], [9, 22], [23, 6]], 0.9), snowy('#b4d4f4', 0.3)), range((x) => 14 + wave(x, 5) * 6 + Math.abs(((x * 0.21) % 2) - 1) * 9, leafy(['#e8f2ff', '#4c7c8c', '#386878'], '#d4e2f8', 0.25))],
    },
    volcano: {
      sky: ['#1a0a30', '#4a1440', '#a82c3c', '#ff8a3c'], fog: '#7a2c3c', road: ['#5c4654', '#543f4d'], rut: '#402f40', verge: ['#3c2c3c', '#352636'], edge: ['#ff9a3c', '#5c2030'],
      hole: '#ff6a1c', dust: '#a08088', props: ['basalt', 'vent', 'basalt', 'basalt'], wall: 'basalt', embers: true,
      far: () => [range((x) => { const d = Math.abs(((x - 250 + W * 1.5) % W) - W / 2); return Math.max(14 + wave(x, 4) * 6, d < 13 ? 62 + d * 0.3 : 74 - d * 0.62, 44 - Math.abs(x - 110) * 0.6); }, (x, d, s, up) => (Math.abs(x - 250 + Math.sin(up * 0.2) * 5) < 2.4 + (62 - up) * 0.05 || (d < 3 && Math.abs(x - 250) < 14) ? '#ffb03c' : mix(s > 0 ? '#5c2c44' : '#321a36', '#a82c3c', 0.12))), range(ridge([[7, 20], [19, 9]], 0.2), (x, d) => (d < 1 ? '#a84048' : '#241430'))],
    },
    night: {
      sky: ['#04061c', '#0c1040', '#241c6a', '#5a2c8c'], fog: '#0a0c2c', road: ['#7a6c8c', '#726484'], rut: '#584c70', verge: ['#4c4a80', '#444276'], edge: ['#ffe48a', '#ff4a7a'],
      hole: '#02030e', dust: '#a8a0c8', props: ['fir', 'greyrock', 'fir', 'lamp'], wall: 'greyrock', dark: true, stars: true, sun: ['#e8ecff', 480, 0.18],
      far: () => [city(paper(W, H), 21), range((x) => 12 + wave(x, 4) * 5 + Math.abs(wave(x, 17)) * 6, (x, d) => (d < 1 ? '#3c3a80' : '#12133c'))],
    },
  };
  const zones = { mud: ['#5c3a2c', '#523226'], water: ['#3c9cd8', '#5cb8ec'], sand: ['#f4d08c', '#e8c07c'], ice: ['#8cdcff', '#b8ecff'], lava: ['#ff8a24', '#ffc23c'] };
  for (const id in lands) {
    const l = lands[id];
    let far;
    Object.defineProperty(l, 'layers', { get: () => (far ||= l.far()) });
    const fogged = new Map();
    // A colour as seen through n sixteenths of fog
    l.through = (color, n) => {
      const key = color + n;
      if (!fogged.has(key)) fogged.set(key, mix(color, l.fog, Math.min(1, n / 16)));
      return fogged.get(key);
    };
  }

  window.OffroadArt = { paper, mix, buggy, side, things, lands, zones, paints, W, H };
})();
