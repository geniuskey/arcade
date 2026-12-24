'use strict';
// Every sprite of the watch, drawn pixel by pixel. The planet, its shield and the ring core match the arcade cover.
(() => {
  const TAU = Math.PI * 2;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(x, y, dx, dy)) };
  };
  const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const p = rgb(a), q = rgb(b);
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('');
  };
  const light = (c, t) => mix(c, '#ffffff', t),
    dark = (c, t) => mix(c, '#12062e', t);
  const hash = (x, y = 0) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  // Smooth noise, 0 to 1
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t;
  };
  const cloudy = (x, y) => noise(x, y) * 0.6 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 5) * 0.1;
  const step = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))];

  // ---------- tools for machines ----------
  const LINE = '#150a30';
  function outline(p, color = LINE) {
    const d = p.c.getImageData(0, 0, p.w, p.h).data,
      on = (x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && d[(y * p.w + x) * 4 + 3] > 40;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) p.dot(x, y, color);
    return p;
  }
  // Left half onto the right one
  function mirror(p) {
    p.c.save();
    p.c.setTransform(-1, 0, 0, 1, p.w, 0);
    const half = Math.floor(p.w / 2);
    p.c.drawImage(p.canvas, 0, 0, half, p.h, 0, 0, half, p.h);
    p.c.restore();
    return p;
  }
  const box = (p, x, y, w, h, color) => {
    p.dot(x, y, color, w, h);
    p.dot(x, y, light(color, 0.35), w, 1);
    p.dot(x, y, light(color, 0.2), 1, h);
    p.dot(x, y + h - 1, dark(color, 0.45), w, 1);
    if (w > 3) p.dot(x + w - 1, y, dark(color, 0.3), 1, h);
  };
  // A shape that narrows from w0 to w1 around cx
  const taper = (p, cx, y, h, w0, w1, color) => {
    for (let i = 0; i < h; i++) {
      const w = w0 + ((w1 - w0) * i) / Math.max(1, h - 1);
      for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) p.dot(x, y + i, dark(light(color, x < cx - w * 0.5 ? 0.3 : 0), x > cx + w * 0.4 ? 0.35 : i > h * 0.7 ? 0.15 : 0));
    }
  };
  const ball = (p, cx, cy, r, color, squash = 1) => {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y / squash) / (r + 0.3);
        if (d > 1) continue;
        const v = (-x - y * 1.2) / (r * 1.6) + (1 - d) * 0.35 + ((x + y) & 1) * 0.07;
        p.dot(cx + x, cy + y, v > 0.62 ? light(color, 0.5) : v > 0.25 ? light(color, 0.18) : v > -0.15 ? color : v > -0.5 ? dark(color, 0.3) : dark(color, 0.55));
      }
  };
  const lamp = (p, x, y, r, color) => {
    ball(p, x, y, r, dark(color, 0.3));
    if (r > 1) p.dot(x - 1, y - 1, color, 3, 3);
    p.dot(x, y, '#ffffff');
  };

  // ---------- home ----------
  const R = 46;
  const home = (() => {
    const p = paper(R * 2 + 9, R * 2 + 9),
      m = R + 4;
    const sea = ['#0a1a5c', '#0c2a86', '#1040ac', '#1a5ccf', '#2f84e8', '#5eb4ff'],
      grass = ['#0d3a34', '#175a35', '#2b7f38', '#4ba23c', '#82c24a', '#b6dc68'],
      sand = ['#4a2a2c', '#7a4a30', '#a86a38', '#d29047', '#e8b464', '#f6d791'];
    for (let y = -m; y <= m; y++)
      for (let x = -m; x <= m; x++) {
        const d = Math.hypot(x, y);
        if (d > R + 3.6) continue;
        if (d > R + 0.4) {
          p.dot(x + m, y + m, d > R + 2.4 ? '#2f7cff55' : '#6cc4ffaa');
          continue;
        }
        const z = Math.sqrt(Math.max(0, 1 - (d / (R + 0.5)) ** 2)),
          k = 1 + (1 - z) * 0.45;
        const v = 0.24 + z * 0.42 + (-x - y) / (R * 3.4) + (((x + y) & 1) - 0.5) * 0.05;
        const land = cloudy((x * k) / 17 + 3.2, (y * k) / 17 + 7.7);
        const dry = noise((x * k) / 14 + 40, (y * k) / 14);
        p.dot(x + m, y + m, step(land > 0.53 ? (dry > 0.56 ? sand : grass) : land > 0.505 ? ['#143a7c', '#1f63a8', '#3a96cf', '#6fd0ec', '#a4ecf4', '#d8fbff'] : sea, v));
      }
    return p;
  })();
  const clouds = (() => {
    const p = paper(R * 2 + 1, R * 2 + 1);
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y);
        if (d > R - 1) continue;
        const v = cloudy(x / 13 + 20, y / 7 + 4);
        if (v > 0.6) p.dot(x + R, y + R, v > 0.66 ? '#ffffffe0' : '#c6e4ffa8');
      }
    return p;
  })();
  // The ring core of the cover, standing on the middle of the disc
  const tower = (() => {
    const p = paper(49, 55),
      s = '#aaa6cf';
    taper(p, 24, 0, 12, 1, 3, s);
    box(p, 23, 5, 1, 5, '#54deff');
    for (let i = 0; i < 7; i++) box(p, 13 + i, 14 - i * 1.6, 3, 9, s);
    for (let i = 0; i < 9; i++) box(p, 8 - i * 0.6, 26 + i * 2.4, 5, 5, dark(s, i * 0.03));
    box(p, 0, 45, 15, 6, dark(s, 0.12));
    box(p, 3, 42, 8, 4, s);
    p.dot(3, 47, '#54deff', 6, 2);
    mirror(p);
    for (let y = -15; y <= 15; y++)
      for (let x = -17; x <= 17; x++) {
        const d = Math.hypot(x / 1.13, y);
        if (d > 15) continue;
        const v = (-x - y) / 34 + 0.5;
        if (d > 10.6) p.dot(24 + x, 25 + y, d > 14 || d < 11.6 ? dark(s, 0.5) : step([dark(s, 0.45), dark(s, 0.2), s, light(s, 0.35), light(s, 0.6)], v + (Math.abs(Math.atan2(y, x) * 2.55) % 1 < 0.18 ? -0.35 : 0)));
        else p.dot(24 + x, 25 + y, d < 2.6 ? '#ffffff' : d < 4.6 ? '#b8f6ff' : Math.abs(x) < 1 || Math.abs(y) < 1 ? '#6fe4ff' : d < 7 ? '#2fb6ff' : d < 9 ? '#1a7be8' : '#1550b8');
      }
    taper(p, 24, 41, 10, 3, 7, s);
    p.dot(22, 43, '#54deff', 5, 1);
    p.dot(22, 45, '#b8f6ff', 5, 1);
    p.dot(22, 47, '#54deff', 5, 2);
    box(p, 14, 50, 21, 4, dark(s, 0.1));
    return outline(p, '#241a4c');
  })();
  // Six towns, all a little different
  const cities = [0, 1, 2, 3, 4, 5].map((n) => {
    const p = paper(21, 18),
      wall = ['#dcd6f2', '#ffd9a0', '#b9e8ff', '#ffc2cf', '#c8f0c0', '#e6ccff'][n];
    for (let i = 0; i < 6; i++) {
      const h = 4 + Math.floor(hash(n + 3, i) * 7) + (i === 2 || i === 3 ? 4 : 0),
        x = 2 + i * 3;
      box(p, x, 17 - h, 3, h, i % 2 ? wall : dark(wall, 0.22));
      for (let y = 18 - h; y < 16; y += 2) if (hash(n * 9 + i, y) > 0.35) p.dot(x + 1, y, '#ffe27a');
    }
    p.dot(9 + (n % 3), 17 - 15, '#ff5a6e', 1, 3);
    return outline(p);
  });
  const ruin = (() => {
    const p = paper(21, 18);
    for (let i = 0; i < 6; i++) box(p, 2 + i * 3, 17 - 2 - Math.floor(hash(8, i) * 4), 3, 2 + Math.floor(hash(8, i) * 4), '#574b76');
    p.dot(6, 15, '#ff7a2e', 2, 1);
    p.dot(13, 14, '#ff7a2e');
    return outline(p);
  })();

  // ---------- shield ----------
  // One of twelve pieces at a time; tone 1 to 3 is what is left of it.
  const SHIELD = 74;
  const hexEdge = (x, y, size) => {
    // Distance to the nearest edge of a honeycomb
    const q = ((Math.sqrt(3) / 3) * x - y / 3) / size,
      r = ((2 / 3) * y) / size;
    let a = Math.round(q), b = Math.round(r);
    const c = Math.round(-q - r), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c + q + r);
    if (da > db && da > dc) a = -b - c;
    else if (db > dc) b = -a - c;
    const cx = size * (Math.sqrt(3) * a + (Math.sqrt(3) / 2) * b), cy = size * 1.5 * b,
      dx = x - cx, dy = y - cy;
    return (size * Math.sqrt(3)) / 2 - Math.max(Math.abs(dx), Math.abs(dx / 2 + (dy * Math.sqrt(3)) / 2), Math.abs(-dx / 2 + (dy * Math.sqrt(3)) / 2));
  };
  const panel = [0, 1, 2, 3].map((tone) =>
    Array.from({ length: 12 }, (_, i) => {
      const s = SHIELD + 4,
        p = paper(s * 2 + 1, s * 2 + 1),
        hue = ['#ff5a7a', '#36b8ff', '#5ef0d0', '#ffd84f'][tone];
      const [r, g, b] = rgb(hue);
      const put = (x, y, a, w = 0) => p.dot(x + s, y + s, `rgba(${r + (255 - r) * w},${g + (255 - g) * w},${b + (255 - b) * w},${a})`);
      for (let y = -s; y <= s; y++)
        for (let x = -s; x <= s; x++) {
          const d = Math.hypot(x, y);
          if (d < 50 || d > SHIELD + 3) continue;
          const at = ((Math.atan2(y, x) / TAU + 1) % 1) * 12;
          if (Math.floor(at) !== i) continue;
          const side = Math.min(at - i, i + 1 - at) * d * (TAU / 12);
          if (!tone) {
            // Broken: only a red outline of what was there
            if (Math.abs(d - SHIELD) < 1.3 && Math.floor(at * 6) % 2) put(x, y, 0.8);
            continue;
          }
          if (side < 0.7) continue; // seams
          const near = (d - 50) / (SHIELD - 50);
          if (Math.abs(d - SHIELD) < 0.8) put(x, y, 1, 0.65);
          else if (d > SHIELD) put(x, y, d > SHIELD + 1.8 ? 0.22 : 0.5);
          else if (d > SHIELD - 2) put(x, y, 0.75);
          else if (hexEdge(x, y, 8) < 0.75) put(x, y, 0.2 + near ** 1.3 * 0.75, 0.2);
          else put(x, y, 0.04 + near ** 2 * 0.28);
        }
      return p;
    }),
  );

  // ---------- what falls ----------
  const TURNS = 10;
  const stuff = {
    rock: ['#2a1a3a', '#4a3148', '#6e4a52', '#956a62', '#bd9078', '#e2bf9c'],
    magma: ['#3a0f1e', '#641a22', '#8f2f22', '#b84a24', '#dc7430', '#f7a94c'],
    ice: ['#1c3d86', '#2f66b4', '#4f95d8', '#83c6f2', '#bfeaff', '#ffffff'],
    metal: ['#20233f', '#3a4064', '#5d678c', '#8a97b8', '#bcc8de', '#f2f8ff'],
    crystal: ['#4a1068', '#7a1f98', '#ae3cc4', '#dc68e6', '#f7a4fa', '#ffe4ff'],
  };
  const cache = new Map();
  const keep = (id, make) => cache.get(id) || (cache.set(id, make()), cache.get(id));
  function boulder(el, r, frame) {
    const s = r + 3,
      p = paper(s * 2 + 1, s * 2 + 1),
      spin = (frame / TURNS) * TAU,
      co = Math.cos(spin), si = Math.sin(spin);
    const seed = { rock: 3, magma: 11, ice: 23, metal: 31, crystal: 47 }[el],
      ramp = stuff[el];
    const sides = { crystal: 6, ice: 7, metal: 8 }[el];
    for (let y = -s; y <= s; y++)
      for (let x = -s; x <= s; x++) {
        const d = Math.hypot(x, y),
          u = x * co + y * si, v = -x * si + y * co, a = Math.atan2(v, u);
        // Cut stones have flat sides, the others are lumpy.
        let edge;
        if (sides) {
          const w = TAU / sides, o = ((a + TAU) % w) - w / 2;
          edge = ((r + 0.6) * Math.cos(w / 2) * (1 + 0.12 * hash(seed, Math.floor((a + TAU) / w) % sides))) / Math.cos(o);
        } else edge = r * (0.84 + 0.3 * noise(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7 + seed));
        if (d > edge) continue;
        const z = Math.sqrt(Math.max(0, 1 - (d / (edge + 0.5)) ** 2));
        let t = 0.2 + z * 0.35 + (-x - y * 1.1) / (r * 3);
        const n = noise((u / r) * 2.4 + seed, (v / r) * 2.4 + seed * 2);
        if (el === 'rock' || el === 'magma') t += (n - 0.5) * 0.55;
        if (sides) {
          const f = Math.floor((a + TAU) / (TAU / sides)) % sides;
          t += (hash(f, seed) - 0.5) * 0.4 + (d < edge * 0.45 ? 0.2 : 0);
        }
        let color = step(ramp, t);
        if (el === 'magma') {
          const vein = Math.abs(noise((u / r) * 2.2 + 60, (v / r) * 2.2) - 0.5);
          if (vein < 0.05) color = '#fff2a8';
          else if (vein < 0.1) color = '#ff9a2e';
        }
        if (el === 'metal' && d < edge * 0.75 && Math.abs(u) < 0.6 + (r > 9 ? 0.5 : 0)) color = ramp[1];
        if (el === 'crystal' && Math.abs(u - v) < 0.8) color = '#ffffff';
        if (edge - d < 1.05) color = dark(color, 0.6);
        p.dot(x + s, y + s, color);
      }
    return p;
  }
  function leech(frame) {
    const p = paper(21, 21);
    ball(p, 10, 9, 6, '#6fcf3a');
    ball(p, 10, 8, 3, '#e8ffb0');
    p.dot(9, 7, '#2a0f3a', 3, 3);
    p.dot(10, 7, '#ff5a7a');
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 4, w = (frame + i) % 2;
      p.dot(x, 14, '#4a9a2a', 2, 3);
      p.dot(x + (w ? 1 : -1), 17, '#357a22', 2, 2);
    }
    return outline(p, '#17301a');
  }
  const radius = [0, 7, 11, 16];
  const rock = (el, size, turn) => {
    const f = ((Math.floor((turn / TAU) * TURNS) % TURNS) + TURNS) % TURNS;
    return el === 'leech' ? keep('leech' + (f % 2), () => leech(f % 2)) : keep(el + size + '-' + f, () => boulder(el, radius[size], f));
  };

  // ---------- raiders: nose down, toward the planet ----------
  const red = '#d23a48',
    steel = '#8d86b5',
    navy = '#3d3a78';
  const make = {
    scout() {
      const p = paper(23, 23);
      box(p, 1, 7, 4, 9, red);
      box(p, 4, 9, 5, 5, dark(red, 0.2));
      p.dot(2, 16, '#ffd84f', 2, 2);
      mirror(p);
      taper(p, 11, 2, 7, 2, 4, steel);
      taper(p, 11, 9, 12, 5, 1, red);
      lamp(p, 11, 12, 2, '#ffd84f');
      p.dot(9, 1, '#ff9a4a', 5, 2);
      return p;
    },
    hauler() {
      const p = paper(33, 37);
      box(p, 1, 9, 8, 17, dark(red, 0.1));
      box(p, 2, 12, 6, 5, '#e0a23c');
      box(p, 2, 19, 6, 5, '#e0a23c');
      p.dot(3, 26, '#ff9a4a', 4, 2);
      mirror(p);
      box(p, 9, 4, 15, 23, steel);
      box(p, 11, 7, 11, 8, navy);
      p.dot(12, 8, '#54deff', 9, 2);
      taper(p, 16, 27, 8, 7, 4, dark(steel, 0.2));
      p.dot(13, 33, '#ff9a4a', 7, 2);
      p.dot(11, 1, '#ff9a4a', 11, 3);
      p.dot(9, 18, '#ffd84f', 15, 1);
      return p;
    },
    guard() {
      const p = paper(27, 27);
      box(p, 2, 8, 6, 10, navy);
      box(p, 3, 5, 3, 5, steel);
      mirror(p);
      ball(p, 13, 13, 8, steel);
      ball(p, 13, 13, 5, navy);
      lamp(p, 13, 14, 2, '#ff5a7a');
      return p;
    },
    bomber() {
      const p = paper(31, 23);
      for (let i = 0; i < 9; i++) box(p, 1 + i, 9 - Math.floor(i / 2), 4, 6, dark(red, 0.25 - i * 0.02));
      p.dot(3, 14, '#ff9a4a', 3, 2);
      mirror(p);
      taper(p, 15, 2, 17, 6, 3, '#7a3a6a');
      box(p, 11, 5, 9, 4, navy);
      p.dot(12, 6, '#ffd84f', 7, 1);
      ball(p, 15, 16, 3, '#ff8a2e');
      p.dot(14, 15, '#fff2a8', 2, 2);
      return p;
    },
    mole() {
      const p = paper(65, 73),
        coat = '#e0a23c';
      box(p, 3, 18, 12, 24, dark(coat, 0.1));
      for (let i = 0; i < 4; i++) for (let k = 0; k < 10; k++) p.dot(4 + k, 22 + i * 5 + ((k >> 1) % 3), LINE, 1, 2);
      box(p, 5, 10, 8, 9, steel);
      p.dot(6, 7, '#ff9a4a', 6, 3);
      box(p, 14, 6, 9, 10, dark(steel, 0.2));
      p.dot(15, 3, '#ff9a4a', 7, 3);
      mirror(p);
      ball(p, 32, 26, 20, coat);
      ball(p, 32, 25, 13, navy);
      ball(p, 32, 24, 10, '#c42f4a');
      p.dot(27, 20, '#ffffff', 5, 4);
      p.dot(33, 20, '#ffffff', 5, 4);
      p.dot(30, 21, LINE, 2, 3);
      p.dot(34, 21, LINE, 2, 3);
      p.dot(28, 28, LINE, 9, 2);
      p.dot(29, 29, '#ffd84f', 7, 1);
      for (let i = 0; i < 26; i++) {
        const w = 15 * (1 - i / 26);
        for (let x = -Math.round(w); x <= Math.round(w); x++) {
          const g = (i * 1.4 + x * 0.55 + 40) % 8;
          p.dot(32 + x, 45 + i, g < 1.6 ? dark(steel, 0.6) : x < -w * 0.35 ? '#eef0ff' : x > w * 0.45 ? dark(steel, 0.25) : '#bdb8dc');
        }
      }
      return p;
    },
    fort() {
      const p = paper(61, 61),
        ice = '#7fd0f4';
      for (const [x, y, h, w] of [[8, 14, 26, 5], [15, 6, 32, 5]]) {
        taper(p, x, y, 8, 0, w, light(ice, 0.35));
        box(p, x - w, y + 8, w * 2 + 1, h, dark(ice, 0.12));
        p.dot(x - 1, y + 12, '#1d3fa0', 3, 5);
        p.dot(x - 1, y + 20, '#ffe27a', 3, 4);
      }
      box(p, 4, 38, 20, 8, dark(ice, 0.25));
      for (let i = 0; i < 4; i++) taper(p, 7 + i * 6, 46, 9, 3, 0, light(ice, 0.2));
      mirror(p);
      ball(p, 30, 30, 18, ice);
      ball(p, 30, 30, 12, '#2a56b8');
      ball(p, 30, 30, 8, '#ff8a3a');
      p.dot(27, 27, '#fff2a8', 6, 6);
      p.dot(29, 29, '#ffffff', 2, 2);
      for (let i = 0; i < 8; i++) p.dot(30 + Math.round(Math.cos((i * TAU) / 8) * 15), 30 + Math.round(Math.sin((i * TAU) / 8) * 15), '#ffffff', 2, 2);
      return p;
    },
    twinA: () => gatekeeper('#ff8a3a', '#ffe27a'),
    twinB: () => gatekeeper('#4aa8ff', '#c8f6ff'),
    queen() {
      const p = paper(61, 57),
        skin = '#5a48d8';
      // crown and mane
      for (let i = 0; i < 6; i++) taper(p, 5 + i * 5, 14 - i * 2, 16 + i * 2, 0, 4, i % 2 ? '#8ff0ff' : '#54b8ff');
      for (let i = 0; i < 3; i++) taper(p, 4 + i * 5, 30 + i * 4, 13, 4, 0, '#8a4af0');
      mirror(p);
      taper(p, 30, 0, 16, 0, 5, '#ffd84f');
      p.dot(29, 9, '#ff5a7a', 3, 4);
      ball(p, 30, 29, 17, skin);
      taper(p, 30, 38, 15, 11, 3, light(skin, 0.12));
      for (const [x, d] of [[16, 1], [36, -1]]) {
        p.dot(x, 26, '#ffffff', 9, 5);
        p.dot(x + (d > 0 ? 4 : 2), 27, '#ff3f7a', 3, 4);
        for (let i = 0; i < 9; i++) p.dot(x + i, 24 + Math.floor((d > 0 ? i : 8 - i) / 4), LINE, 1, 2);
      }
      p.dot(27, 45, LINE, 2, 2);
      p.dot(33, 45, LINE, 2, 2);
      p.dot(28, 17, '#ffffff', 5, 3);
      p.dot(29, 16, '#8ff0ff', 3, 5);
      return p;
    },
    claw() {
      const p = paper(29, 27);
      ball(p, 14, 8, 7, '#e0a23c');
      for (let i = 0; i < 12; i++) box(p, 3 + Math.round(Math.abs(i - 5) * 0.5), 10 + i, 5, 4, steel);
      mirror(p);
      lamp(p, 14, 8, 2, '#ff5a7a');
      return p;
    },
    ice() {
      const p = paper(23, 27);
      taper(p, 11, 1, 10, 0, 7, '#d8f8ff');
      taper(p, 11, 11, 14, 7, 0, '#7fd0f4');
      p.dot(10, 5, '#ffffff', 2, 14);
      return p;
    },
    plate() {
      const p = paper(37, 17);
      for (let x = 0; x < 35; x++) box(p, 1 + x, 2 + Math.round(((x - 17) / 17) ** 2 * 7), 1, 7, x % 9 === 4 ? dark(steel, 0.5) : '#b9b4dc');
      return p;
    },
  };
  function gatekeeper(coat, eye) {
    const p = paper(51, 53);
    box(p, 2, 14, 9, 24, dark(coat, 0.3));
    box(p, 4, 8, 5, 8, coat);
    taper(p, 7, 0, 9, 0, 3, light(coat, 0.3));
    p.dot(4, 19, eye, 5, 2);
    p.dot(4, 25, eye, 5, 2);
    mirror(p);
    ball(p, 25, 26, 19, coat);
    ball(p, 25, 26, 14, dark(coat, 0.62));
    ball(p, 25, 26, 8, '#fff8e6');
    ball(p, 25, 28, 4, dark(coat, 0.2));
    p.dot(24, 27, LINE, 3, 4);
    p.dot(24, 26, '#ffffff');
    for (let i = 0; i < 3; i++) box(p, 16 + i * 7, 43, 5, 7, light(coat, 0.2));
    return p;
  }
  const tail = (r) => {
    const s = r + 7,
      p = paper(s * 2 + 1, s * 2 + 1);
    for (let i = 0; i < r; i++) p.dot(s - Math.floor((r - i) / 3), s - r - 5 + i, '#8ff0ff', Math.floor((r - i) / 3) * 2 + 1, 1);
    taper(p, s, 1, 7, 0, 3, '#8ff0ff');
    ball(p, s, s, r, '#5a48d8');
    ball(p, s, s, Math.max(2, r - 5), '#54b8ff');
    return outline(p);
  };
  // hurt: the same shape in white
  const ship = (id, hurt) =>
    keep(`ship ${id} ${!!hurt}`, () => {
      const p = id.startsWith('tail') ? tail(+id.slice(4)) : hurt ? null : outline(make[id]());
      if (!hurt) return p;
      const base = ship(id),
        q = paper(base.w, base.h);
      q.c.drawImage(base.canvas, 0, 0);
      q.c.globalCompositeOperation = 'source-in';
      q.dot(0, 0, '#ffffff', q.w, q.h);
      return q;
    });

  // ---------- sky ----------
  const moon = (() => {
    const p = paper(37, 37);
    ball(p, 18, 18, 17, '#c9c3e0');
    for (const [x, y, r] of [[11, 12, 4], [23, 21, 5], [14, 25, 3], [24, 10, 2]]) ball(p, x, y, r, '#8f86b4', 0.8), p.dot(x - r + 1, y + r - 1, '#e8e4f8', r, 1);
    return outline(p);
  })();
  const gate = Array.from({ length: 8 }, (_, f) => {
    const p = paper(43, 43);
    for (let y = -21; y <= 21; y++)
      for (let x = -21; x <= 21; x++) {
        const d = Math.hypot(x, y), a = Math.atan2(y, x);
        if (d > 20) continue;
        const v = (a / TAU) * 3 + d * 0.11 - f / 8 + 9;
        if (d < 14) p.dot(x + 21, y + 21, d < 4 ? '#0b0424' : v % 1 < 0.34 ? '#c06aff' : v % 1 < 0.6 ? '#6a2fd8' : '#24106a');
        else if (d < 17) p.dot(x + 21, y + 21, d < 15 || d > 16 ? '#7ff0ff' : '#ffffff');
        else if (v % 1 < 0.3) p.dot(x + 21, y + 21, '#7a4af0aa');
      }
    return p;
  });

  const satellite = (() => {
    const p = paper(27, 21);
    box(p, 1, 6, 7, 9, '#2f6ae0');
    p.dot(4, 6, '#9fd4ff', 1, 9);
    p.dot(1, 10, '#9fd4ff', 7, 1);
    box(p, 8, 9, 3, 3, steel);
    mirror(p);
    ball(p, 13, 11, 5, '#e6e2f6');
    taper(p, 13, 1, 5, 4, 1, '#ffd84f');
    lamp(p, 13, 11, 2, '#54deff');
    p.dot(11, 16, '#ff9a4a', 5, 2);
    return outline(p);
  })();
  const ore = (() => {
    const p = paper(11, 11);
    taper(p, 5, 1, 4, 1, 4, '#ffe27a');
    taper(p, 5, 5, 5, 4, 0, '#ffba43');
    p.dot(3, 3, '#ffffff', 2, 2);
    return outline(p, '#6a3410');
  })();

  // ---------- pictures for the cards ----------
  const icons = {
    reach: (p) => { for (let i = 0; i < 9; i++) p.dot(4 + i, 19 - i, i % 3 ? '#54deff' : '#ffffff', 2, 2); at(p, satellite, 6, 18, 0.7); at(p, rock('rock', 1, 0), 17, 7); },
    arm: (p) => { at(p, rock('rock', 1, 1), 17, 8); for (let i = 0; i < 3; i++) p.dot(2 + i, 12 + i * 4, '#ffffff', 9 - i, 2); },
    twin: (p) => { at(p, rock('rock', 1, 0), 7, 7); at(p, rock('magma', 1, 0), 18, 9); for (let i = 0; i < 6; i++) p.dot(11 - i / 2, 21 - i * 2, '#54deff', 1, 2), p.dot(13 + i / 2, 21 - i * 2, '#54deff', 1, 2); },
    engine: (p) => { at(p, satellite, 14, 10, 0.85); for (let i = 0; i < 3; i++) p.dot(3 + i * 7, 19 + (i % 2) * 2, '#ff9a4a', 5, 2); },
    panel: (p) => { taper(p, 12, 3, 9, 8, 9, '#36b8ff'); taper(p, 12, 12, 10, 9, 1, '#1a7be8'); p.dot(11, 6, '#ffffff', 3, 11); p.dot(7, 10, '#ffffff', 11, 3); outline(p); },
    regen: (p) => { taper(p, 12, 3, 9, 8, 9, '#5ef0d0'); taper(p, 12, 12, 10, 9, 1, '#2aa890'); p.dot(9, 8, '#ffffff', 7, 2); p.dot(9, 8, '#ffffff', 2, 6); p.dot(14, 11, '#ffffff', 2, 5); p.dot(9, 15, '#ffffff', 7, 2); outline(p); },
    split: (p) => { at(p, rock('rock', 1, 3), 12, 17); for (const [x, y] of [[5, 6], [12, 3], [19, 6]]) ball(p, x, y, 2, '#ffba43'); },
    blast: (p) => { for (let i = 0; i < 12; i++) for (let d = 3; d < 11 - (i % 2) * 3; d++) p.dot(12 + Math.round(Math.cos((i / 12) * TAU) * d), 12 + Math.round(Math.sin((i / 12) * TAU) * d), d < 5 ? '#ffffff' : d < 8 ? '#ffe27a' : '#ff7a2e', 2, 2); ball(p, 12, 12, 4, '#fff2a8'); },
    ember: (p) => at(p, rock('magma', 2, 2), 12, 12),
    pulse: (p) => { for (const r of [4, 8, 11]) for (let a = 0; a < TAU; a += 0.09) p.dot(12 + Math.round(Math.cos(a) * r), 12 + Math.round(Math.sin(a) * r), r > 9 ? '#2f7cff' : '#8ff0ff'); ball(p, 12, 12, 2, '#ffffff'); },
    seek: (p) => { for (const r of [9, 5]) for (let a = 0; a < TAU; a += 0.09) p.dot(12 + Math.round(Math.cos(a) * r), 12 + Math.round(Math.sin(a) * r), '#ff5a7a', 2, 2); p.dot(12, 0, '#ffffff', 2, 7); p.dot(12, 18, '#ffffff', 2, 6); p.dot(0, 12, '#ffffff', 7, 2); p.dot(18, 12, '#ffffff', 6, 2); },
    trade: (p) => { at(p, ore, 7, 9); at(p, ore, 17, 8); at(p, ore, 12, 17); },
    tower: (p) => at(p, tower, 12, 12, 0.46),
  };
  function at(p, s, x, y, k = 1) {
    p.c.drawImage(s.canvas, Math.round(x - (s.w * k) / 2), Math.round(y - (s.h * k) / 2), Math.round(s.w * k), Math.round(s.h * k));
  }
  const icon = (id) => keep('icon ' + id, () => {
    const p = paper(25, 25);
    icons[id](p);
    return p;
  });
  const sky = (p, a = '#0b0a34', b = '#3a1470') => {
    for (let y = 0; y < p.h; y += 2) p.dot(0, y, mix(a, b, y / p.h), p.w, 2);
    for (let i = 0; i < 26; i++) p.dot(Math.floor(hash(i, 4) * p.w), Math.floor(hash(i, 9) * p.h), i % 5 ? '#8f8ad8' : '#ffffff');
  };
  // Scenes of 80 x 80, one for each card
  function face(id) {
    return keep('face ' + id, () => {
      const p = paper(80, 80);
      sky(p, ...({ dawn: ['#3a2f9c', '#ff9a6a'], over: ['#1a0818', '#6a1a2a'] }[id] || []));
      const world = (y = 74, k = 1) => {
        at(p, home, 40, y, k);
        at(p, tower, 40, y - 38 * k, k * 0.9);
      };
      if (id === 'moon') world(), at(p, moon, 62, 18, 0.8), at(p, rock('magma', 2, 0), 18, 20), streak(p, 18, 20, 14);
      else if (id === 'ring') {
        for (let x = 0; x < 80; x++) for (let k = 0; k < 3; k++) if (hash(x, k) > 0.3) p.dot(x, Math.round(20 + x * 0.25 + k * 3), ['#bfeaff', '#83c6f2', '#4f95d8'][k], 1, 2);
        at(p, rock('ice', 2, 1), 22, 34);
        at(p, rock('magma', 2, 1), 54, 26);
        world(88);
      } else if (id === 'gate') at(p, gate[0], 22, 24), at(p, gate[4], 58, 50), at(p, rock('metal', 2, 1), 42, 34);
      else if (id === 'comet') {
        for (let i = 0; i < 46; i++) for (let k = -9; k < 10; k++) if (hash(i, k) > Math.abs(k) / 11 + (46 - i) * 0.008) p.dot(78 - i, Math.round(6 + i * 0.66 + k), Math.abs(k) < 3 ? '#ffffff' : Math.abs(k) < 6 ? '#8ff0ff' : '#3f7ae0', 2, 1);
        at(p, rock('ice', 3, 1), 30, 38);
        at(p, rock('crystal', 1, 1), 60, 62);
      } else if (id === 'dawn') {
        ball(p, 40, 44, 22, '#ffe27a');
        world(92, 1.15);
        at(p, cities[0], 18, 62);
        at(p, cities[2], 62, 62);
      } else if (id === 'over') world(84), at(p, ruin, 18, 58), at(p, ruin, 62, 58), at(p, rock('magma', 3, 1), 56, 16), streak(p, 56, 16, 14);
      else if (id === 'night') world(), at(p, satellite, 16, 20), at(p, rock('rock', 2, 2), 60, 20);
      else if (id === 'twins') at(p, ship('twinA'), 26, 28, 0.9), at(p, ship('twinB'), 55, 52, 0.9);
      else at(p, ship(id), 40, 40, 1.2);
      return p;
    });
  }
  function streak(p, x, y, n) {
    for (let i = 0; i < n; i++) p.dot(x + 4 + i, y - 6 - i, i < n / 2 ? '#ff9a2e' : '#c4302e', 3, 3);
    at(p, rock('magma', 2, 0), x, y);
  }

  window.MeteorArt = { home, clouds, tower, cities, ruin, panel, rock, ship, moon, gate, satellite, ore, icon, face, stuff, radius, keep, paper, mix, hash };
})();
