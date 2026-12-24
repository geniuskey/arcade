'use strict';
// Every sprite is drawn here, pixel by pixel. The crystals match the arcade cover.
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

  // ---------- crystals ----------
  // I O T S Z J L, rubble, iron, star
  const tones = [null, '#2ee6f2', '#ffc928', '#ff3fae', '#37dfa0', '#ff5a5f', '#5a7dff', '#ff9238', '#6d6a94', '#8b98ab', '#fff3b0'];
  function block(k, T, look = '') {
    const p = paper(T, T),
      base = tones[k],
      light = mix(base, '#ffffff', 0.62),
      pale = mix(base, '#ffffff', 0.32),
      dark = mix(base, '#12063a', 0.42),
      deep = mix(base, '#0a0428', 0.68);
    const e = Math.max(1, Math.round(T / 9)); // bevel
    if (look === 'ghost') {
      p.c.globalAlpha = 0.16;
      p.dot(0, 0, base, T, T);
      p.c.globalAlpha = 0.85;
      for (const [x, y, w, h] of [[0, 0, T, 1], [0, T - 1, T, 1], [0, 0, 1, T], [T - 1, 0, 1, T]]) p.dot(x, y, pale, w, h);
      return p;
    }
    if (T < 7) {
      p.dot(0, 0, k === 8 ? dark : base, T, T);
      p.dot(0, 0, pale, T, 1);
      p.dot(0, T - 1, deep, T, 1);
      return p;
    }
    p.dot(0, 0, deep, T, T);
    p.dot(1, 1, base, T - 2, T - 2);
    if (k === 8 || k === 9) {
      // broken stone, or riveted iron
      for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) if ((x * 7 + y * 13 + ((x * y) % 5)) % 11 < 3) p.dot(x, y, k === 8 ? dark : pale);
      p.dot(1, 1, light, T - 2, e);
      p.dot(1, 1, pale, e, T - 2);
      p.dot(1, T - 1 - e, dark, T - 2, e);
      p.dot(T - 1 - e, 1, dark, e, T - 2);
      if (k === 9) for (const x of [2 + e, T - 4 - e]) for (const y of [2 + e, T - 4 - e]) p.dot(x, y, deep, 2, 2), p.dot(x, y, '#ffffff');
      else for (let i = 0; i < T * 0.6; i++) p.dot(T * 0.3 + Math.sin(i * 1.3) * 1.4 + i * 0.4, 2 + i, deep);
      return p;
    }
    // Glass: bright rims, a darker heart, a diagonal gleam
    for (let y = 1; y < T - 1; y++)
      for (let x = 1; x < T - 1; x++) {
        const inner = x > e + 1 && y > e + 1 && x < T - 2 - e && y < T - 2 - e;
        let c = base;
        if (inner) c = mix(base, dark, 0.12 + ((x + y) / T) * 0.32 + ((x + y) % 2) * 0.06);
        const d = (x + y) / T;
        if (inner && ((d > 0.62 && d < 0.8) || (d > 0.9 && d < 0.97))) c = pale;
        p.dot(x, y, c);
      }
    p.dot(1, 1, light, T - 2, e);
    p.dot(1, 1, light, e, T - 2);
    p.dot(1, T - 1 - e, dark, T - 2, e);
    p.dot(T - 1 - e, 1 + e, dark, e, T - 2 - e);
    p.dot(1, 1, '#ffffff', e + 1, e);
    p.dot(e + 2, e + 2, '#ffffff', Math.max(1, T >> 3), Math.max(1, T >> 3));
    p.dot(T - e - 3, T - e - 3, pale, 1 + (T > 12), 1 + (T > 12));
    return p;
  }

  // ---------- portraits, 48 x 48 ----------
  // Moods: calm, angry (gathering strength), hurt, happy
  function face(draw, mood) {
    const p = paper(48, 48);
    const o = '#1b0b36';
    const kit = {
      p, o, mood,
      ball(cx, cy, rx, ry, [a, b, c, d], cut) {
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
          for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
            if (cut && !cut(x, y)) continue;
            const u = (x - cx) / rx,
              v = (y - cy) / ry,
              r = Math.hypot(u, v),
              edge = Math.hypot((x - cx) / (rx + 1.1), (y - cy) / (ry + 1.1));
            if (edge > 1) continue;
            const k = u * 0.45 + v * 0.7 + ((x + y) % 2) * 0.1;
            p.dot(x, y, r > 1 ? o : k < -0.5 ? a : k < 0.12 ? b : k < 0.58 ? c : d);
          }
      },
      // A filled polygon with a dark rim
      shape(points, color, rim = o) {
        const inside = (x, y) => {
          let on = false;
          for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const [ax, ay] = points[i],
              [bx, by] = points[j];
            if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
          }
          return on;
        };
        for (let y = -1; y < 49; y++)
          for (let x = -1; x < 49; x++) {
            if (inside(x + 0.5, y + 0.5)) p.dot(x, y, typeof color === 'function' ? color(x, y) : color);
            else if (rim && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inside(x + a + 0.5, y + b + 0.5))) p.dot(x, y, rim);
          }
      },
      eyes(a, b, y, color = o, size = 1) {
        for (const [x, s] of [[a, 1], [b, -1]]) {
          if (mood === 'hurt') for (let i = 0; i < 3; i++) p.dot(x + (s > 0 ? i : -i) - s, y - 2 + i, color, 2), p.dot(x + (s > 0 ? i : -i) - s, y + 2 - i, color, 2);
          else if (mood === 'happy') for (let i = -2; i <= 2; i++) p.dot(x + i, y + Math.abs(i) - 1, color, 1, 2);
          else {
            p.dot(x - 1, y - 2, color, 2 + size, 5);
            p.dot(x - 1, y - 2, '#ffffff', 1 + (size > 1), 2);
            if (mood === 'angry') for (let i = -3; i <= 3; i++) p.dot(x + i, y - 5 + Math.round((s * i + 3) / 2.4), color, 1, 2);
          }
        }
      },
      mouth(x, y, color = o) {
        if (mood === 'happy') p.dot(x - 3, y, color, 7, 1), p.dot(x - 2, y + 1, '#c8305a', 5, 2), p.dot(x - 1, y + 3, color, 3);
        else if (mood === 'hurt') for (let i = -3; i <= 3; i++) p.dot(x + i, y + ((i + 4) % 2), color);
        else if (mood === 'angry') p.dot(x - 3, y + 1, color, 7), p.dot(x - 3, y + 2, '#ffffff', 2, 1), p.dot(x + 2, y + 2, '#ffffff', 2, 1);
        else p.dot(x - 2, y, color), p.dot(x + 2, y, color), p.dot(x - 1, y + 1, color, 3);
      },
      blush(a, b, y, color = '#ff8fa0') {
        for (const x of [a, b]) p.dot(x - 1, y, color, 3, 2);
      },
    };
    draw(kit);
    return p;
  }
  const star = (cx, cy, R, r, turn = 0) =>
    Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 + turn,
        d = i % 2 ? r : R;
      return [cx + Math.sin(a) * d, cy - Math.cos(a) * d];
    });
  const people = {
    // The hero: a child in a star hood
    nova(k) {
      k.shape([[12, 47], [15, 37], [33, 37], [36, 47]], (x) => (x < 24 ? '#2f7de0' : '#1f56b0'));
      k.shape(star(24, 23, 23, 14.5), (x, y) => (x + y < 38 ? '#c9fbff' : x + y < 54 ? '#43ddff' : '#1f9ad6'));
      k.ball(24, 25, 10, 9, ['#ffe8cf', '#ffd9b8', '#f6bd96', '#e09a78']);
      k.shape([[14, 22], [16, 16], [24, 14], [32, 16], [34, 22], [29, 19], [26, 21], [22, 18], [18, 21]], '#7a3f8f', null);
      k.eyes(20, 28, 26);
      k.blush(17, 31, 29);
      k.mouth(24, 30);
      k.p.dot(22, 40, '#fff3b0', 4, 4);
    },
    kong(k) {
      // flames of the comet behind
      for (const [x, h, c] of [[13, 20, '#ff6a2a'], [22, 26, '#ff9a2e'], [31, 21, '#ff6a2a']]) k.shape([[x - 6, 24], [x - 2, 24 - h * 0.55], [x + 4, 24 - h], [x + 5, 24 - h * 0.45], [x + 8, 24]], c, null);
      k.shape([[16, 24], [22, 9], [25, 14], [31, 24]], '#ffe27a', null);
      k.shape([[3, 26], [8, 25], [8, 36], [2, 33]], '#ffb51f');
      k.shape([[45, 26], [40, 25], [40, 36], [46, 33]], '#e08a10');
      k.ball(24, 31, 16, 14, ['#fff3a0', '#ffd83c', '#ffb51f', '#e88a1a']);
      k.eyes(17, 31, 29);
      k.blush(13, 35, 33, '#ff8a4a');
      k.shape([[20, 32], [28, 32], [24, 38]], k.mood === 'calm' ? '#ff7a2a' : '#ff5a2a');
      if (k.mood === 'happy' || k.mood === 'angry') k.p.dot(21, 34, '#8a1f2a', 6, 1);
    },
    mong(k) {
      const t = ['#ffe6fb', '#eab0f4', '#bd7ae0', '#8a4cc0'];
      for (const [x, y, r] of [[12, 32, 10], [36, 32, 10], [17, 20, 11], [32, 19, 11], [24, 34, 12]]) k.ball(x, y, r, r * 0.9, t);
      k.ball(24, 27, 15, 13, t, (x, y) => (x - 24) ** 2 / 190 + (y - 27) ** 2 / 140 < 1);
      if (k.mood === 'calm') for (const x of [18, 30]) for (let i = -3; i <= 3; i++) k.p.dot(x + i, 27 + (Math.abs(i) < 2 ? 1 : 0), k.o, 1, 2);
      else k.eyes(18, 30, 27);
      k.blush(13, 35, 31, '#ff8ad0');
      k.mouth(24, 32);
      for (const [x, y] of [[8, 14], [40, 11], [43, 40]]) k.p.dot(x, y - 1, '#fff6c0', 1, 3), k.p.dot(x - 1, y, '#fff6c0', 3, 1);
    },
    musoe(k) {
      const rock = (x, y) => ((x * 5 + y * 3) % 13 < 2 ? '#5d5470' : x + y < 40 ? '#b5a8bc' : x + y < 62 ? '#8d8099' : '#675a78');
      k.shape([[3, 47], [6, 36], [42, 36], [45, 47]], '#4f4560');
      k.shape([[7, 12], [14, 5], [33, 4], [42, 12], [43, 34], [36, 41], [12, 41], [5, 33]], rock);
      k.shape([[7, 17], [41, 17], [42, 22], [6, 22]], '#4a4058', null);
      const glow = k.mood === 'hurt' ? '#8a5a5a' : '#ffb02a';
      for (const x of [16, 32]) {
        k.p.dot(x - 5, 19, '#1b0b36', 10, 8);
        if (k.mood === 'happy') for (let i = -3; i <= 3; i++) k.p.dot(x + i, 21 + Math.abs(i) * 0.8, glow, 1, 2);
        else k.p.dot(x - 3, k.mood === 'angry' ? 23 : 21, k.mood === 'angry' ? '#ff4a2a' : glow, 6, k.mood === 'hurt' ? 1 : 4), k.p.dot(x - 2, 22, '#fff3c0', 2);
      }
      k.p.dot(15, 32, k.o, 18, 5);
      for (let i = 0; i < 5; i++) k.p.dot(16 + i * 4, 32, '#e8e0ea', 2, k.mood === 'angry' ? 4 : 2);
      for (let i = 0; i < 9; i++) k.p.dot(28 + i * 0.6 + (i % 2), 5 + i, '#ff9238');
    },
    seori(k) {
      const fur = (x, y) => (x + y < 42 ? '#ffffff' : x + y < 60 ? '#d6ecff' : '#9cc4f0');
      k.shape([[5, 2], [18, 13], [8, 24]], '#7ab4f0');
      k.shape([[43, 2], [30, 13], [40, 24]], '#5a8fd8');
      k.shape([[8, 7], [15, 14], [10, 19]], '#ffc0dc', null);
      k.shape([[40, 7], [33, 14], [38, 19]], '#ffc0dc', null);
      k.shape([[8, 18], [15, 11], [33, 11], [40, 18], [42, 28], [30, 40], [24, 44], [18, 40], [6, 28]], fur);
      k.shape([[21, 11], [27, 11], [24, 20]], '#7ab4f0', null);
      if (k.mood === 'calm') for (const [x, s] of [[16, 1], [32, -1]]) for (let i = -4; i <= 4; i++) k.p.dot(x + i, 26 - Math.round((s * -i) / 3), '#1b3a78', 1, 2);
      else k.eyes(16, 32, 26, '#1b3a78');
      k.p.dot(22, 33, k.o, 4, 3);
      k.mouth(24, 37);
      for (const [x, y] of [[4, 40], [43, 42]]) for (const [a, b] of [[0, -2], [0, 2], [-2, 0], [2, 0], [0, 0]]) k.p.dot(x + a, y + b, '#d8f8ff');
    },
    kkamak(k) {
      k.shape([[2, 47], [8, 34], [40, 34], [46, 47]], '#1c1a44');
      k.shape([[16, 8], [14, 1], [21, 6], [24, 0], [28, 6], [34, 3], [32, 10]], '#2a2860');
      k.ball(24, 24, 17, 16, ['#6a68b8', '#3f3d88', '#2a2860', '#1a1840']);
      // the mask of a thief
      k.shape([[6, 19], [42, 19], [41, 28], [28, 27], [24, 25], [20, 27], [7, 28]], '#f0eef8', null);
      k.eyes(16, 32, 23, '#1b0b36', 2);
      k.shape([[17, 28], [31, 28], [26, 40], [22, 38]], (x, y) => (y < 32 ? '#ffd23c' : '#e8941a'));
      if (k.mood === 'happy' || k.mood === 'angry') k.p.dot(19, 32, k.o, 10);
      k.shape(star(39, 40, 6, 2.6), '#ffe27a');
    },
    pulse(k) {
      const wave = k.mood === 'angry' ? 3 : 1.5;
      for (let i = 0; i < 6; i++) for (let y = 28; y < 46 - (i % 2) * 4; y++) {
        const x = 9 + i * 6 + Math.sin(y * 0.5 + i) * wave;
        k.p.dot(x - 1, y, k.o, 5), k.p.dot(x, y, i % 2 ? '#ff9ad8' : '#5ff0d8', 3);
      }
      k.ball(24, 22, 19, 18, ['#e8fff8', '#7ff5e0', '#3cc8d0', '#2a86b8'], (x, y) => y < 32);
      for (let x = 5; x < 44; x++) k.p.dot(x, 31 + Math.round(Math.sin(x * 0.8)), '#ff9ad8', 1, 3);
      k.eyes(17, 31, 22);
      k.blush(12, 36, 26, '#ff9ad8');
      k.mouth(24, 26);
      k.p.dot(14, 9, '#ffffff', 5, 2), k.p.dot(11, 12, '#ffffff', 2, 3);
    },
    twin(k) {
      k.shape(star(16, 19, 16, 9, -0.15), (x, y) => (x + y < 30 ? '#ffd8ee' : x + y < 40 ? '#ff7ac0' : '#d0428f'));
      k.shape(star(32, 30, 16, 9, 0.15), (x, y) => (x + y < 56 ? '#d8f0ff' : x + y < 68 ? '#6ab0ff' : '#3a70d0'));
      k.eyes(13, 20, 19);
      k.eyes(29, 36, 30);
      k.mouth(16, 23);
      k.mouth(32, 34);
    },
    nox(k) {
      // the bright ring passes behind, then in front
      const ring = (front) => {
        for (let i = 0; i < 400; i++) {
          const a = (i / 400) * 6.2832;
          if (Math.sin(a) > 0 !== front) continue;
          for (let w = 0; w < 5; w++) k.p.dot(24 + Math.cos(a) * (23.5 - w), 27 + Math.sin(a) * (8.5 - w * 0.8) - Math.cos(a) * 4, ['#ff5a2a', '#ffb23c', '#fff3c0', '#ff9a4a', '#c8308a'][w]);
        }
      };
      ring(false);
      k.ball(24, 25, 15, 15, ['#4a2a78', '#26124a', '#150830', '#0a0420']);
      k.shape([[13, 13], [11, 3], [18, 8], [24, 1], [30, 8], [37, 3], [35, 13], [24, 10]], (x, y) => (y < 7 ? '#fff0b0' : '#e0a030'));
      k.p.dot(23, 5, '#ff3fae', 3, 3);
      k.eyes(18, 30, 22, '#ffffff');
      if (k.mood === 'calm' || k.mood === 'angry') for (const x of [17, 29]) k.p.dot(x + 1, 21, k.mood === 'angry' ? '#ff3a5a' : '#c78cff', 2, 3);
      ring(true);
      k.mouth(24, 28, '#ffffff');
    },
  };
  const portrait = (id, mood = 'calm') => keep(`${id} ${mood}`, () => face(people[id], mood));

  // ---------- signs of the novas and tricks, 16 x 16 ----------
  const icon = (id) =>
    keep('icon ' + id, () => {
      const p = paper(16, 16),
        k = { p, o: '#1b0b36' };
      const line = (x, y, dx, dy, n, color, w = 2) => {
        for (let i = 0; i < n; i++) p.dot(x + dx * i, y + dy * i, color, w, w);
      };
      if (id === 'clean') {
        p.dot(1, 11, '#43ddff', 14, 3);
        p.dot(1, 7, '#8af0ff', 9, 2);
        line(12, 1, 0, 1, 7, '#fff3b0'), line(9, 4, 1, 0, 7, '#fff3b0');
      } else if (id === 'fill' || id === 'rain') for (const [x, y] of [[2, 6], [7, 1], [11, 8]]) p.dot(x, y, '#fff3b0', 4, 4), p.dot(x, y, '#ffffff', 2, 2), line(x + 3, y - 1, 0.5, -1, 4, '#ff9a2e', 1);
      else if (id === 'fog') for (const [x, y, w] of [[2, 4, 10], [4, 8, 11], [1, 12, 9]]) p.dot(x, y, '#d8a0f0', w, 3), p.dot(x + 1, y, '#ffffff', w - 4, 1);
      else if (id === 'hammer' || id === 'iron') p.dot(1, 2, '#8b98ab', 11, 6), p.dot(1, 2, '#e0e8f0', 11, 2), line(9, 7, 0.7, 1, 8, '#b06a38');
      else if (id === 'freeze' || id === 'ice') {
        line(7, 1, 0, 1, 13, '#d8f8ff'), line(1, 7, 1, 0, 13, '#d8f8ff');
        line(3, 3, 1, 1, 10, '#7ac8ff', 1), line(12, 3, -1, 1, 10, '#7ac8ff', 1);
      } else if (id === 'return' || id === 'steal') {
        line(3, 5, 1, 0, 9, '#ffd23c'), line(3, 5, 1, -1, 4, '#ffd23c'), line(3, 5, 1, 1, 4, '#ffd23c');
        line(11, 6, 0, 1, 6, '#ffd23c'), line(5, 11, 1, 0, 7, '#ffd23c');
      } else if (id === 'calm' || id === 'tilt') {
        for (let i = 0; i < 13; i++) p.dot(1 + i, 11 + Math.sin(i * 0.9) * 2, '#5ff0d8', 2, 2);
        p.dot(5, 3, '#ff9ad8', 6, 5), p.dot(5, 3, '#ffffff', 2, 2);
      } else if (id === 'twin' || id === 'mirror') for (const [x, c] of [[1, '#ff7ac0'], [9, '#6ab0ff']]) for (let i = 0; i < 6; i++) p.dot(x + 3 - Math.min(i, 5 - i), 5 + i, c, Math.min(i, 5 - i) * 2 + 1);
      return p;
    });

  const cloud = keep('cloud', () => {
    const p = paper(40, 26);
    for (const [x, y, r] of [[10, 16, 9], [20, 12, 11], [30, 16, 9]])
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++) {
          const d = Math.hypot(a, b) / r;
          if (d <= 1 && y + b < 25) p.dot(x + a, y + b, b + a * 0.4 < -r * 0.35 ? '#f6d8ff' : b < r * 0.3 ? '#c78ce8' : '#8f58c4');
        }
    return p;
  });

  window.NovaArt = { paper, mix, tones, portrait, icon, cloud, block: (k, T, look) => keep(`${k} ${T} ${look || ''}`, () => block(k, T, look)) };
})();
