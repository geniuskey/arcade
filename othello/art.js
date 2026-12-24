'use strict';
// Every sprite is made here, pixel by pixel: turning discs, the people of the coast, cards and landmarks.
(() => {
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(Math.round(x), Math.round(y), dx, dy)) };
  };
  const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const p = rgb(a),
      q = rgb(b);
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const cache = new Map();
  const keep = (id, make) => cache.get(id) || (cache.set(id, make()), cache.get(id));

  // ---------- discs ----------
  // A real cylinder, black on one side and white on the other, seen from above at the slant of the board.
  // turn: 0 lies with `top` up, 1 lies with the other colour up. way: the axis it turns about, 0-3 (45 degrees each).
  const faces = {
    1: ['#2c3a58', '#1a2340', '#101629', '#080b18', '#6f86b4'],
    2: ['#ffffff', '#e9edf2', '#c9d0da', '#98a2b4', '#ffffff'],
  };
  const shades = Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, v.map(rgb)]));
  function disc(R, slant, top, way = 0, turn = 0) {
    return keep(`d${R}|${slant}|${top}|${way}|${turn}`, () => {
      const half = R * 0.2,
        size = Math.ceil(R * 2 + 6),
        p = paper(size, size),
        img = p.c.createImageData(size, size);
      const sin = slant,
        cos = Math.sqrt(1 - slant * slant),
        a = turn * Math.PI,
        w = (way * Math.PI) / 4;
      // the disc's own axis after turning about a level line
      const n = [Math.sin(a) * Math.cos(w), Math.sin(a) * Math.sin(w), Math.cos(a)];
      const mid = size / 2;
      const D = [0, -cos, -sin],
        dn = D[1] * n[1] + D[2] * n[2];
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const u = x + 0.5 - mid,
            v = y + 0.5 - mid,
            P = [u, v * sin, -v * cos];
          const pn = P[0] * n[0] + P[1] * n[1] + P[2] * n[2];
          let best = 1e9,
            tone = null;
          for (const side of [1, -1]) {
            const t = (side * half - pn) / dn;
            if (!isFinite(t) || t > best) continue;
            const q = P.map((c, i) => c + D[i] * t - n[i] * side * half),
              r = Math.hypot(...q) / R;
            if (r > 1) continue;
            const lit = side * (n[0] * -0.35 + n[1] * -0.35 + n[2] * 0.87);
            const g = 0.55 - lit * 0.35 + ((q[0] + q[1]) / R) * 0.28 + ((x + y) % 2) * 0.09;
            const set = shades[side > 0 ? top : 3 - top];
            best = t;
            tone = r > 0.86 ? set[(q[0] + q[1]) / R < 0.35 ? 4 : 2] : set[g < 0.2 ? 0 : g < 0.45 ? 1 : g < 0.75 ? 2 : 3];
            if (r < 0.62 && r > 0.5 && (q[0] + q[1]) / R < -0.55) tone = set[4];
          }
          // the edge: solve for the wall of the cylinder
          const pa = P.map((c, i) => c - n[i] * pn),
            da = D.map((c, i) => c - n[i] * dn);
          const A = da.reduce((s, c) => s + c * c, 0),
            B = 2 * da.reduce((s, c, i) => s + c * pa[i], 0),
            C = pa.reduce((s, c) => s + c * c, 0) - R * R,
            det = B * B - 4 * A * C;
          if (A > 1e-6 && det > 0) {
            const t = (-B - Math.sqrt(det)) / (2 * A),
              h = pn + dn * t;
            if (t < best && Math.abs(h) <= half) {
              const set = shades[h > 0 ? top : 3 - top];
              tone = set[u < -R * 0.5 ? 2 : 3];
              if (h > half * 0.7 || h < -half * 0.7) tone = set[2];
            }
          }
          if (tone) img.data.set([...tone, 255], (y * size + x) * 4);
        }
      p.c.putImageData(img, 0, 0);
      return p;
    });
  }

  // ---------- portraits, 48 x 48 ----------
  // Moods: calm, sly (thinking up something), hurt, glad
  const O = '#0a1230';
  function face(draw, mood) {
    const p = paper(48, 48);
    const k = {
      p, mood,
      ball(cx, cy, rx, ry, [a, b, c, d], cut) {
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
          for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
            if (cut && !cut(x, y)) continue;
            const u = (x - cx) / rx,
              v = (y - cy) / ry;
            if (Math.hypot((x - cx) / (rx + 1.1), (y - cy) / (ry + 1.1)) > 1) continue;
            const g = u * 0.45 + v * 0.7 + ((x + y) % 2) * 0.1;
            p.dot(x, y, Math.hypot(u, v) > 1 ? O : g < -0.5 ? a : g < 0.12 ? b : g < 0.58 ? c : d);
          }
      },
      shape(points, color, rim = O) {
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
          for (let x = -1; x < 49; x++)
            if (inside(x + 0.5, y + 0.5)) p.dot(x, y, typeof color === 'function' ? color(x, y) : color);
            else if (rim && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inside(x + a + 0.5, y + b + 0.5))) p.dot(x, y, rim);
      },
      eyes(a, b, y, color = O, size = 1) {
        for (const [x, s] of [[a, 1], [b, -1]]) {
          if (mood === 'hurt') for (let i = 0; i < 3; i++) p.dot(x + s * i - s, y - 2 + i, color, 2), p.dot(x + s * i - s, y + 2 - i, color, 2);
          else if (mood === 'glad') for (let i = -2; i <= 2; i++) p.dot(x + i, y + Math.abs(i) - 1, color, 1, 2);
          else {
            p.dot(x - 1, y - 2, color, 2 + size, 5);
            p.dot(x - 1, y - 2, '#ffffff', 1 + (size > 1), 2);
            if (mood === 'sly') p.dot(x - 2, y - 3, color, 4 + size, 2);
          }
        }
      },
      mouth(x, y, color = O) {
        if (mood === 'glad') p.dot(x - 3, y, color, 7), p.dot(x - 2, y + 1, '#c8305a', 5, 2), p.dot(x - 1, y + 3, color, 3);
        else if (mood === 'hurt') for (let i = -3; i <= 3; i++) p.dot(x + i, y + ((i + 4) % 2), color);
        else if (mood === 'sly') p.dot(x - 2, y + 1, color, 4), p.dot(x + 2, y, color, 2), p.dot(x + 4, y - 1, color);
        else p.dot(x - 2, y, color), p.dot(x + 2, y, color), p.dot(x - 1, y + 1, color, 3);
      },
      blush: (a, b, y, color = '#ff8f90') => [a, b].forEach((x) => p.dot(x - 1, y, color, 3, 2)),
    };
    draw(k);
    return p;
  }
  const navy = ['#4a6cc0', '#2c4590', '#1d2f6a', '#131f4c'],
    skin = ['#ffe2c0', '#f8c79c', '#e0a078', '#b87858'];
  const portraits = {
    crab({ p, ball, shape, eyes, mouth, blush, mood }) {
      const red = ['#ffa070', '#f2553c', '#c8302e', '#8a1c2c'];
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) shape([[24 + s * 12, 34 + i * 3], [24 + s * 20, 33 + i * 5], [24 + s * 21, 38 + i * 4], [24 + s * 19, 36 + i * 4], [24 + s * 12, 37 + i * 3]], '#c8302e');
      const up = mood === 'glad' ? -4 : mood === 'hurt' ? 4 : 0;
      ball(8, 19 + up, 7, 8, red, (x, y) => !(y < 18 + up && Math.abs(x - 8) < (18 + up - y) * 0.5));
      ball(40, 19 + up, 7, 8, red, (x, y) => !(y < 18 + up && Math.abs(x - 40) < (18 + up - y) * 0.5));
      p.dot(17, 17, O, 4, 10), p.dot(18, 17, '#f2553c', 2, 10), p.dot(27, 17, O, 4, 10), p.dot(28, 17, '#f2553c', 2, 10);
      ball(24, 32, 15, 10, red);
      for (const x of [19, 29]) p.dot(x - 4, 11, O, 8, 8), p.dot(x - 3, 10, O, 6, 10), p.dot(x - 3, 11, '#ffffff', 6, 8);
      eyes(19, 29, 15);
      mouth(24, 33);
      blush(14, 34, 32, '#ffb080');
    },
    gull({ p, ball, shape, eyes, mood }) {
      const white = ['#ffffff', '#eef4fb', '#c2d0e4', '#8ea2c4'];
      ball(24, 44, 17, 14, white);
      shape([[5, 36], [13, 32], [15, 47], [4, 47]], '#8a9cc0');
      shape([[43, 36], [35, 32], [33, 47], [44, 47]], '#8a9cc0');
      ball(24, 24, 13, 13, white);
      shape([[11, 14], [37, 14], [35, 6], [13, 6]], (x, y) => (y > 11 ? '#ffd35a' : '#26408a'));
      p.dot(22, 7, '#ffd35a', 4, 3);
      eyes(18, 31, 22);
      const open = mood === 'glad' || mood === 'sly' ? 4 : 1;
      shape([[20, 26], [29, 26], [24.5, 32]], (x, y) => (y < 28 ? '#ffc040' : '#f08a28'));
      if (open > 1) shape([[21, 32], [28, 32], [24.5, 32 + open]], '#e06a28');
    },
    octo({ p, ball, shape, eyes, mouth, mood }) {
      const violet = ['#e0a8ff', '#a858e0', '#7434b0', '#481c7c'];
      for (const [x, y, r] of [[6, 40, 6], [15, 43, 6], [33, 43, 6], [42, 40, 6]]) ball(x, y, r, r, violet), p.dot(x - 2, y + 1, '#f4c8ff', 2, 2), p.dot(x + 2, y + 2, '#f4c8ff', 2, 2);
      ball(24, 27, 15, 14, violet);
      shape([[6, 16], [42, 16], [36, 11], [34, 3], [24, 6], [14, 3], [12, 11]], (x, y) => (y > 13 ? '#ffd35a' : y > 11 ? '#101c4a' : '#20347a'));
      p.dot(23, 7, '#ffd35a', 2, 5), p.dot(21, 8, '#ffd35a', 6), p.dot(21, 11, '#ffd35a', 6);
      eyes(18, 31, 25, O, 2);
      p.dot(30, 19, '#f4c8ff', 1, 4), p.dot(33, 19, '#f4c8ff', 1, 3);
      mouth(24, 33);
      if (mood === 'hurt') p.dot(11, 24, '#8ae8ff', 2, 4);
    },
    seal({ p, ball, eyes, mood }) {
      const grey = ['#dcecf8', '#9cb8d0', '#6a88a8', '#42587c'];
      ball(24, 45, 20, 13, grey);
      ball(24, 24, 17, 16, grey);
      for (const [x, y] of [[13, 13], [18, 10], [32, 11], [36, 16], [10, 40], [37, 41]]) p.dot(x, y, '#6a88a8', 3, 2);
      ball(18, 30, 7, 6, ['#ffffff', '#f0f6fc', '#ccdcec', '#a0b8d0']);
      ball(30, 30, 7, 6, ['#ffffff', '#f0f6fc', '#ccdcec', '#a0b8d0']);
      p.dot(21, 24, O, 7, 4), p.dot(22, 25, '#4a5c80', 2);
      p.dot(23, 28, '#8af0ff', 3, 5), p.dot(24, 33, '#d8fcff', 1, 3); // the icicle
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.dot(s < 0 ? 5 : 35, 28 + i * 3, '#e8f4ff', 8);
      eyes(14, 34, 20, O, mood === 'calm' ? 2 : 1);
    },
    keeper({ p, ball, shape, eyes, mouth, blush }) {
      const grey = ['#ffffff', '#dcdff0', '#a8aecc', '#7078a0'];
      ball(24, 7, 7, 6, grey);
      ball(24, 21, 16, 14, grey);
      shape([[4, 47], [9, 35], [24, 32], [39, 35], [44, 47]], (x, y) => ((x + y) % 7 < 2 ? '#ffb060' : '#d8623c'));
      ball(24, 24, 12, 12, skin);
      ball(24, 13, 13, 5, grey, (x, y) => y < 17);
      for (const x of [18, 30]) {
        for (let i = 0; i < 24; i++) p.dot(x + Math.cos(i / 3.8) * 5, 24 + Math.sin(i / 3.8) * 5, '#ffd35a');
      }
      p.dot(23, 24, '#ffd35a', 3);
      eyes(18, 30, 24);
      mouth(24, 32);
      blush(13, 35, 29);
      p.dot(37, 33, O, 9, 13), p.dot(38, 34, '#8a5a20', 7, 11), p.dot(39, 36, '#fff4a0', 5, 7), p.dot(41, 38, '#ffffff', 2, 3), p.dot(40, 31, '#8a5a20', 3, 3);
    },
    twins({ p, ball, shape, eyes, mouth, mood }) {
      const amber = ['#ffe0a0', '#f8a848', '#d07428', '#8c4420'],
        rose = ['#ffe4ec', '#ff9cba', '#e0608c', '#98386a'];
      shape([[3, 12], [12, 3], [21, 12], [22, 24], [2, 24]], '#f8a848');
      for (let i = 0; i < 4; i++) p.dot(6 + i, 6 + i * 5 - i, '#8c4420', 14 - i * 2, 1);
      ball(12, 32, 10, 12, amber);
      shape([[26, 24], [25, 13], [30, 6], [36, 4], [42, 6], [47, 13], [46, 24]], '#ff9cba');
      for (let i = 0; i < 5; i++) p.dot(28 + i * 4, 9 + Math.abs(i - 2) * 2, '#c04a7c', 1, 13);
      ball(36, 32, 10, 12, rose);
      eyes(8, 16, 30);
      mouth(12, 36);
      p.dot(31, 28, O, 3, mood === 'calm' ? 5 : 2), p.dot(39, 28, O, 3, mood === 'calm' ? 5 : 2);
      if (mood === 'calm') p.dot(31, 28, '#ffffff', 1, 2), p.dot(39, 28, '#ffffff', 1, 2);
      p.dot(34, 37, O, mood === 'glad' ? 5 : 3);
      p.dot(6, 35, '#ff8040', 2, 2), p.dot(41, 35, '#ff5a88', 2, 2);
    },
    ghost({ p, ball, shape, mood }) {
      const pale = ['#e8fff8', '#9ff0dc', '#58c0b8', '#2c7c90'];
      shape([[8, 47], [8, 24], [14, 13], [34, 13], [40, 24], [40, 47], [35, 42], [30, 47], [24, 42], [18, 47], [13, 42]], (x, y) => (y > 38 ? '#58c0b8' : x < 16 ? '#c8fff0' : x > 34 ? '#58c0b8' : '#9ff0dc'));
      shape([[2, 17], [12, 11], [14, 3], [24, 6], [34, 3], [36, 11], [46, 17], [24, 14]], (x, y) => (y > 12 && (x + y) % 3 ? '#34407c' : '#1c2458'));
      p.dot(22, 6, '#e8fff8', 5, 4), p.dot(23, 10, '#e8fff8', 3, 2), p.dot(23, 7, O, 1, 2), p.dot(25, 7, O, 1, 2);
      const wide = mood === 'hurt' ? 3 : 0;
      for (const x of [17, 31]) ball(x, 25, 5, 5 + (mood === 'sly' ? -2 : 0), ['#0a1e3c', '#0a1e3c', '#0a1e3c', '#0a1e3c']), p.dot(x - 1, 24, mood === 'glad' ? '#ffd35a' : '#ff5a70', 3 - wide / 3, 3);
      p.dot(23, 29, '#2c7c90', 3, 3);
      for (let i = 0; i < 7; i++) p.dot(14 + i * 3, 34 + (i % 2), '#2c8c60', 2, 7 + ((i * 5) % 4));
      if (mood === 'glad' || mood === 'hurt') p.dot(20, 33, O, 9, 3);
    },
    whale({ p, ball, shape, eyes, mouth, mood }) {
      const deep = ['#6a9cf0', '#3a64c0', '#264490', '#182c64'];
      ball(24, 32, 22, 19, deep);
      ball(24, 43, 18, 9, ['#ffffff', '#e4eefa', '#b8cce8', '#88a4cc']);
      for (let i = 0; i < 6; i++) p.dot(10 + i * 5, 40, '#88a4cc', 1, 8);
      for (const [x, y] of [[13, 19], [31, 17], [27, 21], [18, 16]]) p.dot(x, y, '#8ab8ff', 2, 2);
      if (mood !== 'hurt') {
        p.dot(23, 6, '#d8f8ff', 3, 7), p.dot(18, 4, '#d8f8ff', 5, 3), p.dot(26, 4, '#d8f8ff', 5, 3), p.dot(15, 6, '#8adcf0', 3, 4), p.dot(31, 6, '#8adcf0', 3, 4);
      }
      eyes(10, 38, 29);
      mouth(24, 35, '#0f1c48');
    },
    turtle({ p, ball, shape, eyes, mouth }) {
      const shell = ['#c8a868', '#8c6a38', '#604424', '#3c2a1c'],
        green = ['#d0f0a0', '#90c468', '#5c9450', '#38643c'];
      ball(24, 26, 22, 20, shell);
      for (const [x, y] of [[8, 18], [16, 9], [30, 8], [38, 16], [40, 28], [6, 30]]) p.dot(x, y, '#d8c080', 4, 3), p.dot(x + 1, y + 3, '#3c2a1c', 4, 1);
      p.dot(13, 5, '#58a048', 6, 2), p.dot(34, 8, '#58a048', 5, 2);
      ball(24, 30, 12, 13, green);
      eyes(18, 30, 28);
      p.dot(14, 22, '#ffffff', 8, 3), p.dot(12, 24, '#ffffff', 4, 4), p.dot(27, 22, '#ffffff', 8, 3), p.dot(33, 24, '#ffffff', 4, 4);
      mouth(24, 34);
      shape([[19, 39], [29, 39], [26, 47], [24, 45], [22, 47]], '#f4f4ff', '#a8b0c8');
      p.dot(23, 31, '#38643c', 1, 1), p.dot(26, 31, '#38643c', 1, 1);
    },
    moon({ p, ball, eyes, mouth, mood }) {
      const teal = ['#e4fff4', '#98f0e0', '#54bcc0', '#2c7898'];
      for (let i = 0; i < 40; i++) p.dot(24 + Math.cos(i * 2.4) * (22 + (i % 3)), 24 + Math.sin(i * 2.4) * (22 + (i % 3)), '#54bcc0');
      ball(24, 24, 20, 20, teal);
      for (const [x, y, r] of [[13, 14, 3], [35, 13, 4], [38, 30, 3], [12, 33, 2], [30, 39, 2]]) ball(x, y, r, r * 0.8, ['#54bcc0', '#6cd0d0', '#54bcc0', '#2c7898']);
      if (mood === 'calm') for (const x of [17, 31]) for (let i = -3; i <= 3; i++) p.dot(x + i, 25 - Math.round(Math.abs(i) / 2) + 1, O, 1, 2);
      else eyes(17, 31, 25);
      p.dot(12, 30, '#c8a8e8', 4, 2), p.dot(33, 30, '#c8a8e8', 4, 2);
      mouth(24, 33);
    },
    dawn({ p, ball, shape, eyes, mouth, blush }) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2,
          r = i % 2 ? 24 : 21;
        shape([[24 + Math.cos(a - 0.24) * 14, 23 + Math.sin(a - 0.24) * 14], [24 + Math.cos(a) * r, 23 + Math.sin(a) * r], [24 + Math.cos(a + 0.24) * 14, 23 + Math.sin(a + 0.24) * 14]], i % 2 ? '#ffc04c' : '#ff7a6a', null);
      }
      shape([[8, 47], [14, 37], [34, 37], [40, 47]], (x, y) => ((x + y) % 5 ? '#ff9a8a' : '#ffd0a0'));
      ball(24, 24, 14, 14, ['#fffbe8', '#ffe8b8', '#ffc88c', '#f09870']);
      ball(24, 13, 14, 6, ['#ffe07a', '#ffae50', '#ff7e58', '#d85068'], (x, y) => y < 17 - Math.abs(((x - 24) % 8) / 3));
      eyes(18, 30, 25, '#7a2850', 2);
      mouth(24, 32, '#7a2850');
      blush(13, 35, 29, '#ff8a78');
    },
    me({ p, ball, shape, eyes, mouth, blush }) {
      ball(24, 22, 15, 14, ['#6a4a3a', '#4c3028', '#38211e', '#241414']);
      shape([[7, 47], [12, 37], [36, 37], [41, 47]], (x, y) => (Math.abs(x - 24) < (47 - y) * 0.8 ? '#f4f8ff' : '#26408a'));
      p.dot(22, 40, '#ff5a50', 5, 4), p.dot(23, 44, '#c8303c', 3, 3);
      ball(24, 26, 12, 11, skin);
      ball(24, 13, 16, 5, ['#ffffff', '#eef4fb', '#c2d0e4', '#8ea2c4']);
      ball(24, 8, 12, 6, ['#ffffff', '#eef4fb', '#c2d0e4', '#8ea2c4'], (x, y) => y < 12);
      p.dot(10, 13, '#26408a', 29, 2);
      eyes(18, 30, 26);
      mouth(24, 32);
      blush(13, 35, 30);
    },
  };
  const portrait = (id, mood = 'calm') => keep(`p${id}|${mood}`, () => face(portraits[id], mood));

  // ---------- cards and small signs, 24 x 24 ----------
  const icon = (id) =>
    keep('i' + id, () => {
      const p = paper(24, 24),
        ring = (x, y, r, color, w = 2) => {
          for (let i = 0; i < 60; i++) p.dot(x + Math.cos(i / 9.5) * r - w / 2, y + Math.sin(i / 9.5) * r - w / 2, color, w, w);
        };
      const gold = '#ffd35a',
        teal = '#6af0dc';
      if (id === 'anchor') {
        ring(12, 5, 2.6, gold);
        p.dot(11, 7, gold, 2, 14), p.dot(7, 10, gold, 10, 2);
        for (let i = 0; i <= 8; i++) p.dot(12 - i, 20 - (i * i) / 12, '#e0a030', 2, 2), p.dot(11 + i, 20 - (i * i) / 12, '#e0a030', 2, 2);
        p.dot(3, 12, gold, 3, 3), p.dot(19, 12, gold, 3, 3);
      }
      if (id === 'glass') {
        for (let i = 0; i < 12; i++) p.dot(4 + i, 17 - i, i > 7 ? gold : i > 3 ? '#c87830' : '#8a4a24', 5, 5);
        p.dot(16, 3, '#ffffff', 5, 2), p.dot(19, 4, teal, 3, 5);
      }
      if (id === 'wave') for (const [y, c] of [[6, '#ffffff'], [11, teal], [16, '#3aa0e0']]) for (let x = 2; x < 22; x++) p.dot(x, y + Math.sin(x / 1.9) * 2.2, c, 1, 3);
      if (id === 'lamp') {
        p.dot(6, 4, '#fff8c0', 12, 5), p.dot(3, 5, '#ffe89080', 18, 3), p.dot(8, 2, gold, 8, 2), p.dot(7, 9, gold, 10, 2);
        for (let y = 11; y < 22; y++) p.dot(12 - 3 - (y - 11) / 4, y, (y >> 2) % 2 ? '#ff5a58' : '#ffffff', 6 + (y - 11) / 2, 1);
      }
      if (id === 'ebb') {
        for (const [a, b, w, h] of [[3, 3, 18, 2], [3, 19, 18, 2], [3, 3, 2, 18], [19, 3, 2, 18]]) p.dot(a, b, '#2fe070', w, h);
        for (let x = 6; x < 18; x++) p.dot(x, 11 + Math.sin(x / 1.7) * 1.8, '#3aa0e0', 1, 4), p.dot(x, 10 + Math.sin(x / 1.7) * 1.8, '#ffffff', 1, 1);
      }
      if (id === 'twice') {
        ring(8, 9, 4, '#ffffff', 3), p.dot(5, 7, '#ffffff', 6, 5);
        ring(15, 15, 4, '#55688f', 3), p.dot(12, 13, '#26345c', 6, 5);
      }
      if (id === 'eye') ring(12, 12, 6, gold), p.dot(10, 10, gold, 4, 4);
      if (id === 'heart') for (let y = 0; y < 14; y++) p.dot(12 - (y < 4 ? 8 : 12 - y), 5 + y, '#ff7a9a', (y < 4 ? 8 : 12 - y) * 2, 1), y < 3 && p.dot(10, 5 + y, '#00000000', 0);
      return p;
    });

  // ---------- landmarks on the horizon ----------
  const mark = (id) =>
    keep('m' + id, () => {
      const p = paper(90, 46),
        far = '#0c2446',
        rim = '#1d4a70';
      const hill = (cx, w, h, seed = 1) => {
        for (let x = -w; x <= w; x++) {
          const y = h * (1 - Math.abs(x / w) ** 1.5) + Math.sin(x * 0.7 + seed) * 1.4;
          if (y > 0) p.dot(cx + x, 45 - y, far, 1, y + 1), p.dot(cx + x, 45 - y, rim);
        }
      };
      if (id === 'crab' || id === 'gull') {
        hill(40, 34, 13);
        for (const [x, h] of [[30, 20], [44, 25], [56, 17]]) {
          for (let i = 0; i < h; i++) p.dot(x + Math.sin(i / 9) * 2, 36 - i, far, 2);
          for (let i = -7; i <= 7; i++) p.dot(x + 1 + i, 36 - h + Math.abs(i) * 0.55 - 1, rim, 1, 2);
        }
      } else if (id === 'octo') for (const [x, w, h] of [[14, 8, 20], [32, 12, 32], [52, 7, 14], [70, 11, 25]]) hill(x, w, h, x);
      else if (id === 'seal') {
        for (const [x, w, h] of [[22, 18, 26], [52, 13, 17], [74, 10, 11]])
          for (let y = 0; y < h; y++) {
            const r = (w * (y + 3)) / h;
            p.dot(x - r, 45 - h + y, '#4a90b8', r, 1), p.dot(x, 45 - h + y, '#1f5684', r * 0.8, 1);
          }
      } else if (id === 'keeper') {
        hill(44, 38, 12);
        for (let y = 0; y < 26; y++) p.dot(42 - y / 9, 10 + y, (y >> 2) % 2 ? '#7a3048' : '#9ab4c8', 6 + y / 4.5, 1);
        p.dot(40, 4, '#fff4a0', 9, 5), p.dot(39, 2, far, 11, 2), p.dot(39, 9, far, 11, 1);
      } else if (id === 'twins') hill(20, 17, 16), hill(66, 19, 20, 3);
      else if (id === 'ghost') {
        for (let i = 0; i < 8; i++) p.dot(20 + i, 37 + i, '#173a58', 48 - i * 2, 1);
        for (const [x, h] of [[30, 26], [44, 33], [58, 24]]) {
          p.dot(x, 37 - h, '#2c6a80', 1, h);
          for (let y = 3; y < h - 4; y++) if ((y * 7 + x) % 9) p.dot(x - 6 - y / 6, 37 - h + y, '#3a8c94', 10 + y / 5, 1);
        }
      } else if (id === 'whale') {
        for (let y = 0; y < 24; y++) p.dot(43 - y / 7, 20 + y, far, 5 + y / 3, 1);
        for (let i = -16; i <= 16; i++) p.dot(45 + i, 10 + Math.abs(Math.abs(i) - 9) * 0.7 + (Math.abs(i) < 5 ? 5 : 0), i < 0 ? rim : far, 1, 9 - Math.abs(i) / 3);
      } else if (id === 'turtle') {
        hill(42, 30, 22);
        hill(76, 9, 9);
        for (const [x, y] of [[26, 32], [38, 27], [52, 30]]) p.dot(x, y, rim, 8, 1);
      } else hill(24, 22, 7), hill(66, 16, 5, 2);
      return p;
    });

  // the player's boat
  const ship = () =>
    keep('ship', () => {
      const p = paper(32, 34);
      for (let y = 0; y < 20; y++) p.dot(15 - y * 0.62, 3 + y, y % 6 === 5 ? '#c2d0e4' : '#f8fcff', y * 0.62, 1), p.dot(17, 6 + y * 0.85, '#ffd76a', y * 0.5, 1);
      p.dot(15, 1, '#8a5a2c', 2, 24), p.dot(17, 1, '#ff5a50', 6, 3);
      for (let y = 0; y < 6; y++) p.dot(4 + y, 25 + y, y === 0 ? '#f0b060' : y < 3 ? '#a8622c' : '#6c3a20', 25 - y * 2, 1);
      p.dot(6, 32, '#6af0dc', 20, 1);
      return p;
    });

  window.OthelloArt = { ship, paper, mix, rgb, disc, portrait, icon, mark, portraits: Object.keys(portraits) };
})();
