'use strict';
// Every sprite is built here from small shaded polygons. The ship matches the arcade cover.
(() => {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(x, y, dx, dy)) };
  };
  const mix = (a, b, t) => {
    const at = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
    return '#' + [0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0')).join('');
  };
  const inside = (pts, x, y) => {
    let odd = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i],
        [bx, by] = pts[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
    }
    return odd;
  };
  // Fills a polygon with tones from light (top) to dark (bottom), dithered.
  function poly(p, pts, tones, lean = 0) {
    const ys = pts.map((q) => q[1]),
      xs = pts.map((q) => q[0]);
    const y0 = Math.floor(Math.min(...ys)),
      y1 = Math.ceil(Math.max(...ys)),
      x0 = Math.floor(Math.min(...xs)),
      x1 = Math.ceil(Math.max(...xs));
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (!inside(pts, x + 0.5, y + 0.5)) continue;
        const k = (y - y0) / Math.max(1, y1 - y0) + (lean * (x - x0)) / Math.max(1, x1 - x0) + ((x + y) % 2) * 0.08;
        p.dot(x, y, tones[Math.max(0, Math.min(tones.length - 1, Math.floor(k * tones.length)))]);
      }
  }
  const mirror = (pts, h) => pts.map(([x, y]) => [x, h - y]);
  function ball(p, x, y, r, tones, squash = 1) {
    for (let j = Math.floor(y - r); j <= y + r; j++)
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        const dx = (i - x) / r,
          dy = (j - y) / (r * squash);
        if (dx * dx + dy * dy > 1) continue;
        const k = Math.hypot(dx + 0.4, dy + 0.45) / 1.6 + ((i + j) % 2) * 0.06;
        p.dot(i, j, tones[Math.min(tones.length - 1, Math.floor(k * tones.length))]);
      }
  }
  // A dark line all the way round.
  function outline(p, color = '#120a26') {
    const d = p.c.getImageData(0, 0, p.w, p.h).data,
      on = (x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && d[(y * p.w + x) * 4 + 3] > 0;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) p.dot(x, y, color);
    return p;
  }
  const make = (w, h, draw, line) => {
    const p = paper(w, h);
    draw(p);
    return outline(p, line);
  };
  function tint(from, color, amount) {
    const p = paper(from.w, from.h);
    p.c.drawImage(from.canvas, 0, 0);
    p.c.globalCompositeOperation = 'source-atop';
    p.c.globalAlpha = amount;
    p.dot(0, 0, color, from.w, from.h);
    return p;
  }

  const white = ['#ffffff', '#e4e4f4', '#b4b2d4', '#8482ac'],
    red = ['#ff6a5a', '#e8323c', '#a81a38', '#6c1030'],
    steel = ['#c4c8dc', '#8c90b0', '#5c5f84', '#3a3c5c'],
    glass = ['#c8f4ff', '#4fa8ff', '#1f4fd0', '#142878'];

  // ---------- the ship: nose to the right; bank -1 (up), 0, 1 (down) ----------
  function ship(bank, coat = white, trim = red, pane = glass, mods = {}) {
    return make(48, 30, (p) => {
      const m = 15,
        up = 8 - bank * 3,
        down = 8 + bank * 3; // how much of each wing shows
      if (mods.spread) for (let i = 0; i < mods.spread; i++) for (const s of [-1, 1]) p.dot(24 - i * 4, m + s * (6 + i * 2) - 1, '#ffd45c', 8, 2);
      // far wing, body, near wing
      poly(p, [[12, m - 2], [6, m - 2 - up], [12, m - 2 - up], [28, m - 2]], [trim[1], trim[2]]);
      poly(p, [[10, m - 3 - up * 0.7], [15, m - 3 - up * 0.7], [26, m - 2], [14, m - 2]], coat);
      poly(p, [[4, m - 3], [10, m - 5], [30, m - 4], [38, m - 2], [45, m + 1], [38, m + 3], [8, m + 4], [4, m + 2]], coat);
      poly(p, [[36, m - 2], [46, m + 1], [36, m + 3]], [trim[0], trim[1], trim[2]]);
      p.dot(8, m, trim[1], 22, 1);
      p.dot(8, m + 1, trim[2], 22, 1);
      poly(p, [[22, m - 4], [26, m - 7], [32, m - 6], [36, m - 2], [24, m - 2]], pane);
      p.dot(26, m - 6, '#ffffff', 3, 1);
      poly(p, [[12, m + 2], [27, m + 2], [13, m + 3 + down], [6, m + 3 + down]], coat);
      poly(p, [[8, m + 1 + down], [16, m + 1 + down], [12, m + 4 + down], [5, m + 4 + down]], trim);
      for (const y of [m - 3, m + 1]) {
        poly(p, [[2, y - 1], [9, y - 1], [9, y + 4], [2, y + 4]], steel);
        p.dot(1, y, '#ff9a3c', 2, 3);
      }
      if (mods.burner) for (let i = 0; i < mods.burner; i++) p.dot(10 + i * 4, m - 6, '#ff9a3c', 2, 3), p.dot(10 + i * 4, m - 6, '#ffe48a', 2, 1);
      if (mods.laser) poly(p, [[30, m + 3], [44, m + 3], [44, m + 5], [28, m + 6]], ['#c8fbff', '#54deff', '#2a7ac0']), p.dot(43, m + 3, '#ffffff', 2, 2 + mods.laser);
      if (mods.homing) for (let i = 0; i < mods.homing; i++) p.dot(14 + i * 4, m + 5, '#ffd45c', 3, 3), p.dot(16 + i * 4, m + 6, '#e8323c', 1, 1);
      if (mods.hull) poly(p, [[16, m - 5], [23, m - 5 - mods.hull], [23, m - 3], [15, m - 3]], steel), p.dot(28, m + 2, '#8c90b0', 7, 2);
      if (mods.skin) for (let i = 0; i < mods.skin * 2; i++) p.dot(12 + i * 4, m - 1, '#8dff9c', 2, 1);
    });
  }
  const drone = make(11, 9, (p) => (ball(p, 5, 4, 3.5, white), p.dot(6, 3, '#54deff', 3, 2), p.dot(1, 4, '#e8323c', 2, 1)));

  // ---------- foes, one set of colours to a stage ----------
  const coats = [
    { a: ['#d8a8ff', '#9a5ce0', '#6430a8', '#3c1c70'], b: ['#8ff8ff', '#38c4e8', '#1f78b8', '#17407c'], e: '#ffe45c' },
    { a: ['#e8c89c', '#b08058', '#785040', '#4a3034'], b: ['#ffb0f0', '#d860d0', '#8c349c', '#54206c'], e: '#7dffe0' },
    { a: ['#d8d0d4', '#98888c', '#605058', '#3a2c38'], b: ['#ffd06a', '#ff8a2c', '#c04420', '#702420'], e: '#fff0a0' },
    { a: ['#c8f0ff', '#6cb0e8', '#3c6cb8', '#244080'], b: ['#fff0a0', '#ffc23c', '#c87c20', '#7c4818'], e: '#ff5a7a' },
    { a: ['#ff9ab0', '#d8405c', '#902048', '#541434'], b: ['#e0c0ff', '#9c6cf0', '#5c38b0', '#38206c'], e: '#ffffff' },
  ];
  const sets = coats.map(({ a, b, e }, n) => {
    seed = 40 + n;
    const s = {};
    s.dart = make(22, 17, (p) => {
      poly(p, [[1, 8], [10, 5], [20, 1], [16, 8], [20, 15], [10, 11]], a);
      poly(p, [[4, 8], [12, 6], [15, 8], [12, 10]], b);
      p.dot(5, 7, e, 3, 2);
    });
    s.wing = make(26, 25, (p) => {
      for (const k of [0, 1]) {
        const f = (pts) => (k ? mirror(pts, 25) : pts);
        poly(p, f([[10, 11], [16, 1], [24, 1], [19, 11]]), a);
        poly(p, f([[2, 5], [14, 6], [14, 9], [4, 8]]), b);
      }
      ball(p, 13, 12, 6.5, a);
      ball(p, 9, 12, 3.5, b);
      p.dot(7, 11, e, 3, 3);
    });
    s.turret = make(24, 18, (p) => {
      poly(p, [[2, 17], [5, 9], [19, 9], [22, 17]], b);
      ball(p, 12, 8, 6.5, a);
      p.dot(9, 5, e, 4, 3);
    });
    s.mine = make(23, 23, (p) => {
      for (let i = 0; i < 8; i++) {
        const q = (i / 8) * 6.283;
        for (let k = 6; k < 11; k++) p.dot(Math.round(11 + Math.cos(q) * k), Math.round(11 + Math.sin(q) * k), k > 8 ? e : b[1], 2, 2);
      }
      ball(p, 11.5, 11.5, 7, b);
      ball(p, 11.5, 11.5, 3.6, a);
      p.dot(10, 10, e, 3, 3);
    });
    s.ram = make(32, 21, (p) => {
      poly(p, [[1, 10], [14, 4], [28, 2], [24, 10], [28, 18], [14, 16]], a);
      poly(p, [[0, 10], [9, 6], [12, 10], [9, 14]], ['#ffffff', e, b[1], b[2]]);
      p.dot(15, 9, b[1], 9, 3);
      p.dot(26, 5, '#ff9a3c', 4, 4), p.dot(26, 12, '#ff9a3c', 4, 4);
    });
    s.spin = make(37, 37, (p) => {
      for (let i = 0; i < 6; i++) {
        const q = (i / 6) * 6.283;
        const at = (r, o) => [18 + Math.cos(q + o) * r, 18 + Math.sin(q + o) * r];
        poly(p, [at(8, -0.5), at(18, -0.12), at(17, 0.3), at(8, 0.5)], i % 2 ? a : b);
      }
      ball(p, 18, 18, 10, a);
      ball(p, 18, 18, 5, b);
      p.dot(17, 17, e, 3, 3);
    });
    s.shield = make(34, 37, (p) => {
      poly(p, [[14, 9], [30, 5], [32, 18], [30, 31], [14, 27]], a);
      ball(p, 21, 18, 6, b);
      p.dot(16, 16, e, 5, 4);
      poly(p, [[8, 0], [12, 0], [7, 18], [12, 36], [8, 36], [1, 18]], ['#ffffff', '#c8fbff', '#6cd0ff', '#3f8fe0']);
    });
    s.snake = make(24, 21, (p) => {
      poly(p, [[1, 12], [8, 5], [18, 3], [22, 10], [18, 17], [8, 16]], a);
      poly(p, [[14, 3], [22, 0], [19, 6]], b), poly(p, [[14, 17], [22, 20], [19, 14]], b);
      p.dot(7, 8, e, 4, 3);
      p.dot(2, 13, '#ffffff', 5, 1);
    });
    s.coil = make(15, 15, (p) => (ball(p, 7, 7, 5.5, a), p.dot(5, 1, b[0], 3, 3), p.dot(5, 11, b[2], 3, 3)));
    s.snipe = make(34, 19, (p) => {
      poly(p, [[14, 9], [20, 2], [31, 4], [31, 14], [20, 16]], a);
      p.dot(1, 8, b[1], 18, 2), p.dot(1, 10, b[2], 18, 1);
      p.dot(18, 7, e, 4, 4);
    });
    const stone = (r) =>
      make(r * 2 + 5, r * 2 + 5, (p) => {
        const m = r + 2,
          pts = Array.from({ length: 9 }, (_, i) => [m + Math.cos(i * 0.698) * r * (0.74 + rnd() * 0.3), m + Math.sin(i * 0.698) * r * (0.74 + rnd() * 0.3)]);
        poly(p, pts, n === 1 ? a : [a[1], a[2], a[3]], 0.3);
        for (let i = 0; i < r / 3; i++) {
          const x = m + (rnd() - 0.5) * r,
            y = m + (rnd() - 0.5) * r;
          ball(p, x, y, 1.5 + rnd() * r * 0.14, [a[3], a[2]]);
        }
        p.dot(m - 3, m - Math.round(r * 0.5), b[1], 3, 2);
      });
    s.rock = [stone(15), stone(15)];
    s.chip = stone(7);
    for (const k in s) if (!Array.isArray(s[k])) s[k].lit = tint(s[k], '#ffffff', 0.75);
    for (const q of s.rock) q.lit = tint(q, '#ffffff', 0.7);
    return s;
  });

  // ---------- bosses: a hull, and a sprite for every part ----------
  const dark = ['#8a86a8', '#5c5880', '#3a365c', '#221f3e'];
  const orb = (r, tones, eye = '#ffffff') =>
    make(r * 2 + 3, r * 2 + 3, (p) => {
      ball(p, r + 1, r + 1, r, dark);
      ball(p, r + 1, r + 1, r * 0.72, tones);
      ball(p, r - 1, r + 1, r * 0.3, [eye, eye, tones[0]]);
    });
  const gun = (r, tones) =>
    make(r * 3, r * 2 + 3, (p) => {
      const m = r + 1;
      poly(p, [[1, m - 4], [r * 1.6, m - 5], [r * 1.6, m + 5], [1, m + 4]], steel);
      p.dot(1, m - 4, tones[0], 3, 8);
      ball(p, r * 1.8, m, r * 0.95, tones);
      ball(p, r * 1.8, m, r * 0.42, [tones[0], '#ffffff', tones[1]]);
    });
  const [P, S, F, C, N] = coats;
  const crystal = (r, tones) =>
    make(r * 2 + 3, r * 2 + 3, (p) => {
      const m = r + 1;
      poly(p, [[m, 0], [m + r * 0.7, m - 2], [m + r * 0.5, m + r * 0.6], [m, m + r], [m - r * 0.5, m + r * 0.6], [m - r * 0.7, m - 2]], tones, 0.5);
      poly(p, [[m, 1], [m, m + r - 1], [m - r * 0.6, m - 1]], [tones[0], tones[0], tones[1]]);
    });
  const boss = {
    scout: {
      hull: make(78, 86, (p) => {
        for (const k of [0, 1]) {
          const f = (pts) => (k ? mirror(pts, 86) : pts);
          poly(p, f([[34, 40], [30, 10], [50, 2], [76, 6], [62, 40]]), P.a);
          poly(p, f([[44, 14], [66, 10], [56, 34], [46, 36]]), P.b);
        }
        poly(p, [[4, 43], [26, 28], [66, 32], [72, 43], [66, 54], [26, 58]], dark);
        p.dot(30, 36, P.b[1], 30, 2), p.dot(30, 48, P.b[2], 30, 2);
      }),
      at: [38, 43], core: orb(13, P.b), podU: gun(9, P.b), podD: gun(9, P.b),
    },
    gate: {
      hull: make(96, 150, (p) => {
        for (const k of [0, 1]) {
          const f = (pts) => (k ? mirror(pts, 150) : pts);
          for (const [x, y, w, h] of [[56, 0, 18, 60], [74, 8, 16, 58], [40, 18, 16, 48]]) poly(p, f([[x, y + h], [x + 2, y + 14], [x + w / 2, y], [x + w - 1, y + 12], [x + w, y + h]]), k ? P.a.slice(1) : P.a, 0.3);
          poly(p, f([[24, 60], [40, 42], [90, 46], [94, 75], [30, 75]]), dark);
        }
        poly(p, [[14, 66], [30, 52], [40, 75], [30, 98], [14, 84], [22, 75]], P.b);
        for (let i = 0; i < 5; i++) p.dot(44 + i * 9, 56 + (i % 2) * 3, P.b[0], 4, 4), p.dot(44 + i * 9, 90 - (i % 2) * 3, P.b[1], 4, 4);
      }),
      at: [54, 75], core: orb(17, P.b), armU: crystal(17, P.a), armD: crystal(17, P.a),
    },
    crab: {
      hull: make(70, 70, (p) => {
        for (const y of [10, 22, 48, 60]) poly(p, [[34, 35], [54, y - 3], [68, y + (y < 35 ? -7 : 7)], [58, y + 3], [40, 37]], S.a);
        poly(p, [[16, 35], [26, 18], [52, 16], [62, 35], [52, 54], [26, 52]], S.a, 0.2);
        for (const x of [32, 42, 52]) p.dot(x, 22, S.a[3], 2, 26);
      }),
      at: [36, 35], core: orb(13, S.b),
      clawU: make(34, 24, (p) => (poly(p, [[1, 4], [14, 0], [30, 6], [32, 14], [16, 12]], S.b), poly(p, [[4, 20], [16, 12], [30, 12], [26, 21]], S.b.slice(1)))),
      clawD: make(34, 24, (p) => (poly(p, [[1, 19], [14, 23], [30, 17], [32, 9], [16, 11]], S.b), poly(p, [[4, 3], [16, 11], [30, 11], [26, 2]], S.b.slice(1)))),
    },
    whale: {
      hull: make(170, 116, (p) => {
        poly(p, [[120, 56], [150, 30], [168, 14], [158, 56], [168, 100], [146, 78]], S.b);
        poly(p, [[8, 48], [26, 24], [70, 12], [112, 26], [140, 52], [118, 84], [70, 102], [30, 96], [10, 78]], ['#a8b0d8', '#7078b0', '#4a4e88', '#2e3064']);
        poly(p, [[12, 78], [30, 84], [70, 90], [112, 82], [70, 102], [32, 98]], ['#f0dcc8', '#c0a0a0']);
        for (let i = 0; i < 6; i++) p.dot(40 + i * 11, 88 + (i % 2), '#8a6880', 1, 10);
        ball(p, 50, 44, 5, ['#fff6c0', '#ffd23c', '#c07820']);
        p.dot(48, 43, '#1a0c2c', 3, 4);
        poly(p, [[72, 88], [98, 84], [92, 112], [82, 108]], S.b);
      }),
      at: [76, 60], core: orb(16, S.b),
      rockA: null, rockB: null, rockC: null, rockD: null,
      mouth: make(46, 40, (p) => {
        ball(p, 22, 20, 19, ['#3a1030', '#2a0a24', '#180616'], 0.95);
        for (let i = 0; i < 9; i++) {
          const q = 1.2 + i * 0.48;
          poly(p, [[22 + Math.cos(q) * 19, 20 + Math.sin(q) * 18], [22 + Math.cos(q + 0.3) * 19, 20 + Math.sin(q + 0.3) * 18], [22 + Math.cos(q + 0.15) * 12, 20 + Math.sin(q + 0.15) * 11]], ['#ffffff', '#e0d0c0']);
        }
      }),
    },
    walker: {
      hull: make(86, 92, (p) => {
        for (const [x, d] of [[22, -8], [58, 8]]) poly(p, [[x, 56], [x + 12, 56], [x + 14 + d, 78], [x + 20 + d, 90], [x - 8 + d, 90], [x + d, 76]], F.a.slice(1));
        poly(p, [[10, 32], [22, 20], [66, 18], [80, 32], [78, 62], [14, 64]], F.a, 0.1);
        p.dot(14, 52, F.b[2], 62, 3), p.dot(14, 30, '#3a2c38', 60, 2);
        for (let i = 0; i < 7; i++) p.dot(18 + i * 9, 24, '#ffd06a', 2, 2);
      }),
      at: [42, 42], core: orb(15, F.b, '#fff6c0'),
      stack: make(26, 40, (p) => (poly(p, [[5, 8], [20, 8], [22, 39], [3, 39]], F.a, 0.3), poly(p, [[2, 2], [23, 2], [21, 9], [4, 9]], F.b))),
      plate: make(22, 44, (p) => (poly(p, [[8, 1], [20, 5], [20, 39], [8, 43], [1, 22]], F.a, 0.3), p.dot(8, 10, F.b[1], 3, 24))),
    },
    fort: {
      hull: make(124, 176, (p) => {
        poly(p, [[60, 4], [122, 0], [122, 176], [60, 172], [40, 130], [34, 88], [40, 46]], F.a, 0.1);
        for (const y of [20, 52, 84, 116, 148]) p.dot(58, y, '#3a2c38', 64, 2), p.dot(58, y + 2, F.a[0], 64, 1);
        for (const y of [26, 122]) poly(p, [[30, y], [66, y - 6], [66, y + 32], [30, y + 26]], F.a.slice(1));
        for (let i = 0; i < 6; i++) p.dot(82, 30 + i * 22, F.b[i % 2], 14, 7);
        poly(p, [[18, 76], [58, 72], [58, 104], [18, 100]], F.a.slice(1));
        for (const y of [6, 166]) p.dot(76, y, F.b[2], 36, 4);
      }),
      at: [54, 88], core: orb(18, F.b, '#fff6c0'), gunU: gun(12, F.b), gunM: gun(12, F.b), gunD: gun(12, F.b),
    },
    eel: { core: make(40, 28, (p) => (poly(p, [[1, 18], [10, 6], [28, 2], [38, 12], [30, 24], [12, 25]], C.a), poly(p, [[20, 3], [36, 0], [30, 8]], C.b), p.dot(12, 9, C.e, 5, 4), p.dot(2, 19, '#ffffff', 10, 2))), body: make(23, 23, (p) => (ball(p, 11, 11, 8.5, C.a), poly(p, [[8, 4], [12, 0], [15, 4]], C.b), p.dot(8, 10, C.b[0], 6, 2))) },
    dragon: {
      core: make(66, 50, (p) => {
        poly(p, [[34, 14], [60, 0], [64, 6], [46, 22]], C.b), poly(p, [[34, 34], [58, 48], [62, 42], [46, 28]], C.b.slice(1));
        poly(p, [[2, 24], [14, 12], [36, 8], [54, 18], [54, 34], [34, 40], [22, 32], [6, 30]], C.a);
        poly(p, [[6, 32], [22, 34], [32, 42], [12, 40]], C.a.slice(1));
        for (let i = 0; i < 4; i++) p.dot(7 + i * 5, 30, '#ffffff', 2, 4);
        poly(p, [[22, 14], [32, 12], [32, 19], [24, 19]], [C.e, '#ffd0d8']);
        p.dot(4, 22, '#1a2a5c', 3, 2);
      }),
      body: make(33, 35, (p) => (poly(p, [[8, 8], [17, 0], [24, 8]], C.b), ball(p, 16, 18, 12, C.a), p.dot(8, 24, '#e8f8ff', 16, 3), p.dot(11, 12, C.b[1], 10, 2))),
      tail: make(31, 27, (p) => (poly(p, [[2, 13], [14, 4], [29, 0], [22, 13], [29, 26], [14, 22]], C.b), ball(p, 13, 13, 6, ['#ffffff', '#c8fbff', '#54deff']))),
    },
    rival: { core: null },
    heart: {
      core: make(62, 62, (p) => {
        poly(p, [[31, 58], [8, 36], [4, 20], [14, 6], [26, 8], [31, 16], [38, 6], [52, 7], [58, 22], [52, 38]], N.a, 0.2);
        for (const pts of [[[14, 14], [28, 28], [26, 31], [12, 18]], [[50, 14], [33, 32], [35, 35], [53, 19]], [[30, 30], [33, 30], [33, 54], [30, 54]]]) poly(p, pts, N.b);
        ball(p, 31, 30, 10, ['#ffffff', '#ffe0b0', '#ff9a4a', '#c04030']);
        p.dot(26, 28, '#2a0818', 5, 6);
      }),
      gem: crystal(12, N.b),
    },
    sun: {
      hull: make(120, 170, (p) => {
        for (const k of [0, 1]) {
          const f = (pts) => (k ? mirror(pts, 170) : pts);
          poly(p, f([[60, 78], [50, 30], [74, 2], [112, 0], [92, 30], [108, 40], [84, 56], [96, 72]]), ['#6c4ca0', '#432a74', '#2a184e', '#180c30']);
          poly(p, f([[66, 66], [64, 34], [80, 12], [78, 40]]), ['#ffd86a', '#ff8a3c']);
        }
        for (let i = 0; i < 16; i++) {
          const q = (i / 16) * 6.283,
            R = i % 2 ? 46 : 36;
          poly(p, [[56 + Math.cos(q - 0.16) * 28, 85 + Math.sin(q - 0.16) * 28], [56 + Math.cos(q) * R, 85 + Math.sin(q) * R], [56 + Math.cos(q + 0.16) * 28, 85 + Math.sin(q + 0.16) * 28]], ['#ffd86a', '#ff8a3c', '#c03c3c']);
        }
        ball(p, 56, 85, 31, ['#5a3a90', '#38206a', '#1e1040', '#100620']);
      }),
      at: [56, 85],
      core: make(49, 49, (p) => (ball(p, 24, 24, 23, ['#2a1450', '#180a34', '#0a0318']), ball(p, 24, 24, 13, ['#ffffff', '#fff0a0', '#ffb03c', '#e0503c'], 0.8), ball(p, 21, 24, 5, ['#1a0826', '#0a0318']), p.dot(18, 20, '#ffffff', 3, 3))),
      wingU: orb(16, ['#fff0a0', '#ffb03c', '#d85030', '#702038']),
    },
  };
  boss.sun.wingD = boss.sun.wingU;
  for (let i = 0; i < 6; i++) boss.heart['gem' + i] = boss.heart.gem;
  for (const [k, q] of [['rockA', 0], ['rockB', 1], ['rockC', 0], ['rockD', 1]]) boss.whale[k] = sets[1].rock[q];
  boss.rival.core = (() => {
    const from = ship(0, ['#8a7ab0', '#54447c', '#342a58', '#201838'], ['#ff8af2', '#d040c8', '#80248c', '#481458'], ['#ffd0f8', '#ff5ad0', '#a0208c', '#501048']);
    const p = paper(from.w, from.h);
    p.c.translate(from.w, 0);
    p.c.scale(-1, 1);
    p.c.drawImage(from.canvas, 0, 0);
    return p;
  })();
  for (const b of Object.values(boss)) for (const k in b) if (b[k]?.canvas && k !== 'mouth') b[k].lit ??= tint(b[k], '#ffffff', 0.6), (b[k].dead = tint(b[k], '#120818', 0.78)), (b[k].shut = tint(b[k], '#2a2450', 0.45));

  // ---------- fire ----------
  const bullet = (r, ring, body) => make(r * 2 + 3, r * 2 + 3, (p) => (ball(p, r + 1, r + 1, r, [ring, ring]), ball(p, r + 1, r + 1, r * 0.62, [body, body])), '#1a0830');
  const shots = [bullet(3.5, '#ff4a9a', '#ffe8f6'), bullet(3.5, '#ffb02c', '#fffbe0'), bullet(5.5, '#c84aff', '#f6e0ff')];
  const missile = make(12, 7, (p) => (poly(p, [[1, 1], [8, 1], [11, 3], [8, 6], [1, 6]], ['#ffffff', '#c4c8dc']), p.dot(7, 2, '#e8323c', 2, 3)));

  // ---------- pickups ----------
  const core = make(19, 23, (p) => (poly(p, [[9, 1], [17, 9], [14, 17], [9, 21], [4, 17], [1, 9]], ['#fff8d0', '#ffd23c', '#ff9a2e', '#c0541c']), poly(p, [[9, 3], [9, 19], [4, 10]], ['#ffffff', '#fff0a0'])));
  const seal = make(33, 33, (p) => {
    for (const [x, y, h, w] of [[16, 32, 30, 9], [8, 32, 20, 7], [24, 32, 22, 7]]) poly(p, [[x - w / 2, y], [x - w / 2, y - h + 5], [x, y - h], [x + w / 2, y - h + 6], [x + w / 2, y]], ['#a8a0c8', '#7a7298', '#524c74', '#383456'], 0.3);
    p.dot(15, 14, '#ffd23c', 3, 6);
  });

  // ---------- rock faces: a strip that repeats, for floor and ceiling ----------
  const lands = [
    { deep: ['#4a2a86', '#33205f', '#231646', '#150d2e'], edge: ['#f4c8ff', '#c070ff', '#8038d0'], spike: ['#ffffff', '#e8a0ff', '#a850f0', '#5c28a0'] },
    { deep: ['#6c5448', '#4a3a3c', '#312832', '#1d1826'], edge: ['#e8c89c', '#b08058', '#785040'], spike: ['#ffd8ff', '#d880e0', '#8c40a8', '#50246c'] },
    { deep: ['#5a4a54', '#3e323e', '#2a222e', '#19141e'], edge: ['#ffc05a', '#d86a28', '#80382c'], metal: true },
    { deep: ['#5478b0', '#38558c', '#263c6c', '#17264c'], edge: ['#ffffff', '#bfe8ff', '#78b4ec'], cloud: true },
    { deep: ['#702848', '#4c1c3c', '#33142e', '#1e0c20'], edge: ['#ffd06a', '#ff7a3c', '#c0303c'], spike: ['#ffe8e0', '#ff90a0', '#d84068', '#80204c'] },
  ].map((l, n) => {
    seed = 300 + n;
    const tile = paper(256, 256);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        let k;
        if (l.metal) {
          const row = Math.floor(y / 16),
            bx = (x + (row % 2) * 16) % 32;
          k = y % 16 === 15 || bx === 31 ? 3 : y % 16 === 0 || bx === 0 ? 0 : 1 + ((x + y) % 2) * 0.4 + ((row * 7 + Math.floor((x + (row % 2) * 16) / 32) * 13) % 5 === 0 ? 1 : 0);
          if ((bx === 3 || bx === 27) && y % 16 === 4) k = 0;
        } else {
          const t = Math.PI / 64; // so that the tile meets itself
          k = 1.5 + Math.sin(x * t * 3 + Math.sin(y * t * 2) * 2) * 0.8 + Math.sin(y * t * 5 + Math.sin(x * t) * 3) * 0.7 + ((x + y) % 2) * 0.3;
          if (l.spike && Math.abs(((x + y * 0.5 + Math.sin(y * t * 2) * 6) % 64) - 32) < 1) k = 3;
        }
        tile.dot(x, y, l.deep[Math.max(0, Math.min(3, Math.floor(k)))]);
      }
    const spikes = l.spike ? Array.from({ length: 6 }, (_, i) => {
      const h = 9 + Math.floor(rnd() * 15),
        w = 5 + Math.floor(rnd() * 5);
      return make(w + 8, h + 3, (p) => poly(p, [[2, h + 2], [3 + (i % 3), 5], [w / 2 + 2 + (i % 3), 1], [w + 2, 7], [w + 5, h + 2]], l.spike, 0.35), '#1c0c30');
    }) : [];
    return { ...l, tile, spikes };
  });
  const isle = (o, n) => {
    const l = lands[n],
      p = paper(o.w * 2 + 14, o.h * 2 + 26),
      mx = o.w + 7,
      my = o.h + 13;
    seed = Math.round(o.x);
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const q = Math.hypot((x - mx) / o.w, (y - my) / o.h) + Math.sin(x * 0.5) * 0.05;
        if (q > 1) continue;
        p.c.fillStyle = q > 0.92 ? l.edge[y < my ? 0 : 1] : q > 0.82 ? l.edge[2] : l.deep[Math.min(3, Math.floor(((y - my) / o.h + 1) * 1.3 + ((x + y) % 2) * 0.4))];
        p.c.fillRect(x, y, 1, 1);
      }
    if (l.spikes.length)
      for (let i = 0; i < o.w / 7; i++) {
        const s = l.spikes[Math.floor(rnd() * 6)],
          x = mx + (rnd() - 0.5) * o.w * 1.3,
          e = Math.sqrt(Math.max(0, 1 - ((x - mx) / o.w) ** 2)) * o.h;
        p.c.globalCompositeOperation = 'destination-over';
        if (i % 2) p.c.drawImage(s.canvas, Math.round(x - s.w / 2), Math.round(my - e - s.h * 0.5));
        else p.c.save(), p.c.translate(Math.round(x), Math.round(my + e + s.h * 0.5)), p.c.scale(1, -1), p.c.drawImage(s.canvas, -s.w >> 1, 0), p.c.restore();
        p.c.globalCompositeOperation = 'source-over';
      }
    return outline(p, '#160a28');
  };

  // ---------- pictures for the cards ----------
  const icons = {};
  for (const name of ['spread', 'laser', 'homing', 'drone', 'burner', 'skin', 'hull'])
    icons[name] = make(28, 28, (p) => {
      if (name === 'spread') for (const [y, d] of [[13, 0], [8, -5], [18, 5]]) for (let i = 0; i < 18; i++) p.dot(5 + i, Math.round(y + (d * i) / 18), i > 13 ? '#ffffff' : '#ffd45c', 1, 2);
      if (name === 'laser') p.dot(2, 11, '#2a7ac0', 24, 7), p.dot(2, 12, '#54deff', 24, 5), p.dot(2, 14, '#ffffff', 24, 1);
      if (name === 'homing') p.c.drawImage(missile.canvas, 4, 5, 24, 14), p.dot(3, 20, '#ff9a3c', 9, 2), p.dot(8, 23, '#ffd45c', 6, 2);
      if (name === 'drone') p.c.imageSmoothingEnabled = false, p.c.drawImage(drone.canvas, 3, 5, 22, 18);
      if (name === 'burner') poly(p, [[14, 1], [22, 12], [23, 20], [14, 27], [5, 20], [7, 10], [11, 13]], ['#ffe48a', '#ff9a3c', '#e8323c', '#a81a38']), poly(p, [[14, 13], [18, 20], [14, 25], [10, 20]], ['#ffffff', '#ffe48a']);
      if (name === 'skin') for (const r of [12, 8, 4]) for (let i = 0; i < 40; i++) p.dot(Math.round(13 + Math.cos(i * 0.157) * r), Math.round(13 + Math.sin(i * 0.157) * r), r === 4 ? '#ffffff' : '#8dff9c', 2, 2);
      if (name === 'hull') poly(p, [[4, 4], [14, 1], [24, 4], [23, 17], [14, 27], [5, 17]], steel), p.dot(12, 8, '#ff4760', 4, 12), p.dot(8, 12, '#ff4760', 12, 4);
    });

  window.NebulaArt = { ship, drone, sets, boss, shots, missile, core, seal, lands, isle, icons, paper, tint, mix };
})();
