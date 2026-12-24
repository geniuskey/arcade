'use strict';
// Every texture and character is painted here, pixel by pixel. No image files.
(() => {
  let seed = 11;
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  // Pixels in these exact colours glow in the dark.
  const GLOW = ['#fffdf5', '#ff2d3f', '#9dffc0', '#ffd76a', '#ff5a4a', '#7fe9ff'];
  const glowSet = new Set(GLOW.map((c) => parseInt(c.slice(5, 7) + c.slice(3, 5) + c.slice(1, 3), 16)));

  function paint(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const r = (x, y, a, b, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b));
    };
    // Rows of varying width: [y, centre, half width], interpolated. The base of every figure.
    const shape = (points, color, rough = 0) => {
      for (let i = 1; i < points.length; i++) {
        const [y0, c0, w0] = points[i - 1],
          [y1, c1, w1] = points[i];
        for (let y = y0; y < y1; y++) {
          const t = (y - y0) / (y1 - y0),
            c = c0 + (c1 - c0) * t,
            half = w0 + (w1 - w0) * t;
          const left = Math.round(c - half - (rough ? rnd(rough + 1) : 0)),
            right = Math.round(c + half + (rough ? rnd(rough + 1) : 0));
          r(left, y, right - left, 1, color);
        }
      }
    };
    const specks = (n, color, x = 0, y = 0, a = w, b = h) => {
      while (n--) r(x + rnd(a), y + rnd(b), 1 + rnd(3), 1, color);
    };
    draw({ ctx, r, shape, specks });
    const pixels = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
    const glow = new Uint8Array(pixels.length);
    pixels.forEach((p, i) => (glow[i] = p >>> 24 && glowSet.has(p & 0xffffff) ? 1 : 0));
    return { w, h, canvas, pixels, glow };
  }

  // ---------- walls ----------
  const wall = (extra) =>
    paint(64, 64, (o) => {
      const { r, specks } = o;
      r(0, 0, 64, 64, '#9196b6');
      specks(70, '#858aac');
      specks(40, '#9fa4c2');
      r(0, 0, 64, 3, '#5f658a');
      r(0, 3, 64, 1, '#b2b6d0');
      r(0, 36, 64, 28, '#4a6c92');
      specks(50, '#42628a', 0, 39, 64, 20);
      specks(24, '#5579a0', 0, 39, 64, 20);
      r(0, 35, 64, 1, '#c2c6dc');
      r(0, 36, 64, 2, '#2f4668');
      r(0, 58, 64, 6, '#283753');
      r(0, 58, 64, 1, '#5b7396');
      extra?.(o);
    });
  const crack = ({ r }) => {
    let x = 14;
    for (let y = 4; y < 33; y++) {
      x += rnd(3) - 1;
      r(x, y, 1, 1, '#62678a');
      if (y === 15) for (let i = 1; i < 12; i++) r(x + i, y + (i >> 1), 1, 1, '#62678a');
    }
    r(40, 40, 12, 9, '#7d83a2');
    r(43, 49, 5, 4, '#7d83a2');
  };
  const notice = ({ r }) => {
    r(6, 11, 52, 25, '#4b3435');
    r(8, 13, 48, 21, '#96764f');
    const notes = [
      [10, 15, 10, 13, '#e6e2d2'],
      [22, 16, 12, 9, '#f0c987'],
      [36, 14, 8, 12, '#b7cbe2'],
      [46, 17, 8, 14, '#e6e2d2'],
      [23, 27, 10, 6, '#d99a9a'],
    ];
    for (const [x, y, w, h, c] of notes) {
      r(x, y, w, h, c);
      r(x + w / 2, y, 1, 1, '#b8323c');
      for (let i = 3; i < h - 1; i += 2) r(x + 1, y + i, w - 3 - rnd(3), 1, '#6c6675');
    }
  };
  const lockers = ({ r, specks }) => {
    r(0, 5, 64, 59, '#0f1a33');
    for (let i = 0; i < 4; i++) {
      const x = i * 16;
      r(x + 1, 6, 14, 55, '#3b5587');
      r(x + 1, 6, 14, 1, '#7490be');
      r(x + 1, 6, 1, 55, '#5874a5');
      r(x + 14, 6, 1, 55, '#273c66');
      for (const y of [11, 14, 17]) r(x + 4, y, 8, 1, '#15223f');
      r(x + 11, 32, 2, 6, '#b9c3d6');
      for (const y of [50, 53]) r(x + 4, y, 8, 1, '#15223f');
    }
    specks(26, '#6d4a4d', 0, 40, 64, 20);
    r(20, 34, 5, 9, '#d8cf9d');
  };
  const alarm = ({ r }) => {
    r(20, 10, 24, 8, '#7d2734');
    r(29, 12, 6, 4, '#ff2d3f');
    r(16, 21, 32, 34, '#772735');
    r(18, 23, 28, 30, '#b2404b');
    r(18, 23, 28, 1, '#dc7373');
    r(23, 28, 18, 12, '#5a1c2b');
    r(24, 29, 16, 10, '#7f99ae');
    r(28, 44, 8, 2, '#f1d6cb');
  };
  const portrait = ({ r }) => {
    r(17, 6, 30, 27, '#2d2230');
    r(18, 7, 28, 25, '#a5804f');
    r(21, 9, 22, 20, '#29303f');
    r(27, 13, 10, 11, '#b4a59b');
    r(26, 11, 12, 4, '#17161f');
    r(29, 17, 2, 2, '#0d0c14');
    r(34, 17, 2, 2, '#0d0c14');
    r(23, 24, 18, 5, '#151822');
    r(29, 19, 1, 6, '#5c1f2c');
  };
  const board = ({ r, specks }) => {
    r(0, 8, 64, 31, '#6d5140');
    r(0, 10, 64, 26, '#2d5549');
    specks(70, '#365f52', 0, 11, 64, 24);
    r(0, 36, 64, 2, '#9c7a5c');
    r(9, 35, 5, 1, '#e9e6da');
    r(20, 35, 3, 1, '#e0b8b8');
    // tally marks
    for (let i = 0; i < 4; i++) r(10 + i * 4, 16, 1, 9, '#c3d3c8');
    for (let i = 0; i < 15; i++) r(8 + i, 23 - i / 2, 1, 1, '#c3d3c8');
    for (let i = 0; i < 3; i++) r(33 + i * 4, 16, 1, 9, '#c3d3c8');
    r(32, 30, 22, 1, '#87a297');
  };
  // The one piece of furniture with a green light: somewhere to hide.
  const cabinet = ({ r }) => {
    r(6, 3, 52, 61, '#0d1b22');
    for (const x of [8, 33]) {
      r(x, 5, 23, 56, '#4f9080');
      r(x, 5, 23, 1, '#8fcab6');
      r(x, 5, 1, 56, '#74b3a0');
      r(x + 22, 5, 1, 56, '#33675c');
      for (let y = 17; y < 29; y += 3) r(x + 4, y, 15, 1, '#173a37');
      r(x + 4, 46, 15, 10, '#437d6f');
    }
    r(28, 34, 2, 8, '#d3dce0');
    r(34, 34, 2, 8, '#d3dce0');
    r(25, 7, 14, 6, '#0d1b22');
    r(26, 8, 12, 4, '#9dffc0');
  };
  const windowPane = ({ r }) => {
    r(7, 6, 50, 35, '#1b2238');
    r(10, 8, 44, 30, '#1f58b8');
    r(10, 8, 44, 10, '#2f79db');
    r(10, 30, 44, 8, '#163f8d');
    r(41, 11, 7, 7, '#bfe6ff');
    r(42, 10, 5, 9, '#bfe6ff');
    let x = 22;
    for (let y = 37; y > 11; y--) {
      if (y % 4 === 0) x += rnd(3) - 1;
      r(x, y, y > 24 ? 3 : 1, 1, '#0d1c46');
    }
    for (const [a, b, d] of [[23, 25, 1], [22, 21, -1], [23, 17, 1], [22, 29, -1]])
      for (let i = 0; i < 11; i++) r(a + i * d, b - i / 1.6, 2, 1, '#0d1c46');
    for (const a of [10, 31, 52]) r(a, 8, 2, 30, '#454f72');
    r(10, 22, 44, 2, '#454f72');
    r(5, 40, 54, 3, '#c3c7dc');
    r(5, 43, 54, 1, '#2f3c5c');
  };
  const shelf = paint(64, 64, ({ r }) => {
    r(0, 0, 64, 64, '#30222c');
    r(0, 0, 3, 64, '#74503f');
    r(61, 0, 3, 64, '#523932');
    const colors = ['#8f4550', '#4c6a93', '#9f824f', '#4e7a6b', '#75598a', '#a8a08c', '#59414e'];
    for (const y of [3, 18, 33, 48]) {
      for (let x = 4; x < 59; ) {
        const w = 2 + rnd(4),
          h = 8 + rnd(4);
        if (rnd(7)) {
          r(x, y + 12 - h, w, h, colors[rnd(7)]);
          r(x, y + 12 - h, 1, h, '#ffffff22');
          r(x, y + 14 - h, w, 1, '#d9c99a88');
        }
        x += w + 1;
      }
      r(0, y + 12, 64, 3, '#7d5743');
      r(0, y + 12, 64, 1, '#ab7c5b');
    }
  });
  const pillar = wall(({ r }) => {
    r(0, 0, 5, 64, '#6d7294');
    r(5, 0, 2, 64, '#b6bad2');
    r(57, 0, 7, 64, '#5a5f82');
    r(12, 13, 40, 14, '#262f4d');
    r(13, 14, 38, 12, '#d6d3c6');
    for (let i = 0; i < 4; i++) r(17, 16 + i * 2, 30 - rnd(12), 1, '#6d6a78');
  });
  const door = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#8d6148');
    specks(100, '#7d543f');
    specks(50, '#9d6f53');
    r(0, 0, 64, 3, '#4a2f2c');
    r(0, 0, 3, 64, '#4a2f2c');
    r(61, 0, 3, 64, '#4a2f2c');
    r(10, 8, 44, 21, '#3b2828');
    r(12, 10, 40, 17, '#54779d');
    r(12, 10, 40, 5, '#6c93b8');
    r(31, 10, 2, 17, '#3b2828');
    for (let i = 0; i < 9; i++) r(16 + i, 25 - i, 2, 1, '#93b7d3');
    r(9, 37, 46, 20, '#744c3b');
    r(11, 39, 42, 16, '#815744');
    r(6, 32, 3, 9, '#d6c89b');
    r(6, 39, 3, 2, '#8d7d58');
  });
  const exit = (open) =>
    paint(64, 64, ({ r }) => {
      const lamp = open ? '#9dffc0' : '#ff2d3f',
        dark = open ? '#1d4a41' : '#5c1328',
        mid = open ? '#357a65' : '#94243a';
      r(0, 0, 64, 64, '#262a44');
      r(12, 1, 40, 9, '#0f1426');
      r(14, 2, 36, 7, lamp);
      r(18, 4, 3, 3, '#0f1426');
      r(23, 5, 15, 1, '#0f1426');
      r(40, 3, 2, 5, '#0f1426');
      r(43, 4, 2, 3, '#0f1426');
      r(5, 12, 54, 52, '#11152a');
      for (const x of [7, 33]) {
        r(x, 14, 24, 50, dark);
        r(x, 14, 24, 1, lamp);
        r(x + 3, 18, 18, 20, mid);
        r(x + 5, 20, 14, 16, lamp);
        r(x + 5, 27, 14, 1, dark);
        r(x + 11, 20, 1, 16, dark);
        r(x + 3, 43, 18, 16, mid);
      }
      r(28, 39, 3, 9, '#d3d7e6');
      r(33, 39, 3, 9, '#d3d7e6');
      if (!open) {
        r(23, 42, 18, 3, '#8b93ad');
        r(29, 43, 6, 7, '#c6a64f');
      }
    });

  // ---------- floors and ceiling ----------
  const tiles = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#687195');
    specks(150, '#5c6588');
    specks(110, '#7a84a8');
    specks(26, '#a4aac2');
    for (const i of [0, 32]) {
      r(i, 0, 1, 64, '#3c4468');
      r(0, i, 64, 1, '#3c4468');
      r(i + 1, 0, 1, 64, '#828bae');
    }
  });
  const wood = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#8b6451');
    specks(120, '#7a5646');
    specks(70, '#9a725c');
    for (let i = 0; i < 64; i += 16) {
      r(0, i, 64, 1, '#4c3434');
      r((i * 5) % 64, i, 1, 16, '#4c3434');
      r(0, i + 1, 64, 1, '#a57c64');
    }
  });
  const ceiling = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#5d6484');
    specks(180, '#535a7a');
    specks(30, '#747b9c');
    r(0, 0, 64, 1, '#363c5c');
    r(0, 0, 1, 64, '#363c5c');
    r(0, 32, 64, 1, '#363c5c');
  });
  const lamp = (on) =>
    paint(64, 64, ({ r }) => {
      r(0, 0, 64, 64, '#5d6484');
      r(0, 0, 64, 1, '#363c5c');
      r(0, 0, 1, 64, '#363c5c');
      r(6, 21, 52, 22, '#39405f');
      r(8, 24, 48, 6, on ? '#fffdf5' : '#7b84a4');
      r(8, 34, 48, 6, on ? '#fffdf5' : '#7b84a4');
    });

  // ---------- things ----------
  const desk = paint(48, 40, ({ r }) => {
    // chair
    r(16, 0, 16, 11, '#6e4a3b');
    r(17, 1, 14, 9, '#a9764f');
    r(17, 1, 14, 1, '#d29d6d');
    r(16, 11, 2, 12, '#6d7690');
    r(30, 11, 2, 12, '#6d7690');
    // desk
    r(3, 13, 42, 6, '#4d342f');
    r(3, 13, 42, 4, '#c08a5c');
    r(3, 13, 42, 1, '#e8b985');
    r(6, 19, 36, 7, '#53617f');
    r(6, 19, 36, 1, '#7988a8');
    for (const x of [5, 40]) {
      r(x, 19, 3, 21, '#6d7a98');
      r(x, 19, 1, 21, '#a4b0ca');
    }
    r(10, 33, 28, 2, '#4b5874');
    r(12, 23, 5, 3, '#37435e');
  });
  const props = {
    fuse: paint(24, 24, ({ r }) => {
      r(6, 5, 12, 15, '#6e3c1e');
      r(7, 4, 10, 4, '#d6dbe8');
      r(7, 17, 10, 4, '#d6dbe8');
      r(7, 8, 10, 9, '#ffd76a');
      r(9, 8, 2, 9, '#fffdf5');
      r(13, 9, 1, 7, '#b56a22');
    }),
    key: paint(24, 24, ({ r }) => {
      r(6, 2, 12, 11, '#7b4a1c');
      r(7, 3, 10, 9, '#ffd76a');
      r(10, 6, 4, 3, '#7b4a1c');
      r(8, 4, 3, 1, '#fffdf5');
      r(10, 12, 5, 11, '#7b4a1c');
      r(11, 12, 3, 10, '#ffd76a');
      r(14, 16, 4, 2, '#ffd76a');
      r(14, 20, 3, 2, '#ffd76a');
    }),
    card: paint(24, 24, ({ r }) => {
      r(3, 6, 18, 13, '#17405c');
      r(4, 7, 16, 11, '#7fe9ff');
      r(4, 9, 16, 3, '#1b3a56');
      r(6, 14, 5, 3, '#fffdf5');
      r(13, 14, 5, 1, '#1b3a56');
      r(13, 16, 4, 1, '#1b3a56');
    }),
    master: paint(24, 24, ({ r }) => {
      r(5, 2, 14, 13, '#6f1b2a');
      r(6, 3, 12, 11, '#ff5a4a');
      r(9, 6, 6, 5, '#6f1b2a');
      r(8, 4, 4, 1, '#fffdf5');
      r(10, 14, 5, 9, '#6f1b2a');
      r(11, 14, 3, 8, '#ff5a4a');
      r(14, 17, 5, 3, '#ff5a4a');
    }),
    diary: paint(24, 24, ({ r }) => {
      r(4, 2, 17, 20, '#4b1c35');
      r(5, 3, 14, 17, '#b4557a');
      r(5, 3, 3, 17, '#7f3357');
      r(10, 6, 7, 5, '#fffdf5');
      r(11, 8, 5, 1, '#b4557a');
      r(19, 4, 1, 17, '#fffdf5');
      r(12, 14, 3, 3, '#ffd76a');
    }),
    ball: paint(16, 16, ({ r }) => {
      r(5, 2, 6, 12, '#5fce8b');
      r(2, 5, 12, 6, '#5fce8b');
      r(3, 3, 10, 10, '#9dffc0');
      r(5, 4, 3, 3, '#fffdf5');
    }),
  };

  // ---------- people ----------
  const HAIR = '#11101c',
    SHEEN = '#2a2a44',
    SKIN = '#b9c2cf',
    SHADE = '#8993a8';
  const yuri = (reach) =>
    paint(56, 104, ({ r, shape }) => {
      // school blouse and long skirt
      shape([[28, 28, 7], [36, 28, 11], [58, 28, 9], [62, 28, 9]], '#a4a9bf', 0);
      shape([[58, 28, 9], [80, 28, 13], [92, 28, 14], [98, 28, 13]], '#232a47', 1);
      for (const x of [20, 26, 33]) shape([[62, x + 1, 0.6], [94, x, 0.8]], '#3a4468');
      r(25, 34, 6, 3, '#8b2338');
      r(27, 37, 2, 9, '#8b2338');
      for (const s of [-1, 1]) {
        if (reach) {
          shape([[34, 28 + s * 11, 3], [44, 28 + s * 16, 2.6], [50, 28 + s * 18, 2.4]], '#a4a9bf');
          shape([[50, 28 + s * 18, 2], [58, 28 + s * 19, 2]], SKIN);
          for (const f of [-3, -1, 1, 3]) r(28 + s * 19 + f, 57, 1, 7 - Math.abs(f), SKIN);
        } else {
          shape([[34, 28 + s * 11, 3], [54, 28 + s * 13, 2.4]], '#8f95ae');
          shape([[54, 28 + s * 13, 1.8], [64, 28 + s * 13, 1.6]], SKIN);
          for (const f of [-1, 1]) r(28 + s * 13 + f, 64, 1, 5, SHADE);
        }
      }
      r(22, 97, 3, 7, SHADE);
      r(31, 97, 3, 7, SHADE);
      // head, then hair falling over it
      shape([[2, 28, 3], [6, 28, 9], [16, 28, 12], [40, 28, 14], [62, 28, 13], [72, 28, 9]], HAIR, 1);
      shape([[11, 28, 5], [15, 28, 7], [23, 28, 6], [30, 28, 3]], SKIN);
      shape([[24, 28, 5], [31, 28, 2]], SHADE);
      r(22, 16, 5, 4, '#1a1624');
      r(30, 16, 5, 4, '#1a1624');
      r(24, 17, 2, 2, reach ? '#ff2d3f' : '#fffdf5');
      r(31, 17, 2, 2, reach ? '#ff2d3f' : '#fffdf5');
      if (reach) {
        r(26, 23, 5, 5, '#2a0d18');
      } else r(26, 25, 5, 1, '#4c3344');
      // strands
      for (const s of [-1, 1]) shape([[8, 28 + s * 4, 4], [14, 28 + s * 6, 3], [34, 28 + s * 9, 3]], HAIR);
      r(25, 10, 1, 14, HAIR);
      r(33, 10, 1, 17, HAIR);
      for (const [x, y, h] of [[18, 14, 40], [38, 16, 38], [15, 30, 30], [41, 28, 34]]) r(x, y, 1, h, SHEEN);
      for (let i = 0; i < 12; i++) r(15 + i * 2.2, 68 + rnd(3), 1, 4 + rnd(8), HAIR);
    });
  const guard = (step) =>
    paint(60, 104, ({ r, shape }) => {
      const s = step ? 3 : -3;
      r(19, 66, 9, 34 - (step ? 4 : 0), '#1c2438');
      r(32, 66, 9, 34 - (step ? 0 : 4), '#1c2438');
      r(17, 97 - (step ? 4 : 0), 12, 6, '#0d101c');
      r(31, 97 - (step ? 0 : 4), 12, 6, '#0d101c');
      shape([[26, 30, 9], [32, 30, 17], [50, 30, 16], [70, 30, 15]], '#4a5a72');
      shape([[32, 22, 5], [68, 22, 5]], '#54667f');
      r(29, 30, 2, 40, '#2b374d');
      for (const y of [38, 47, 56]) r(27, y, 2, 2, '#c6a64f');
      r(14, 64, 32, 4, '#1f1a22');
      r(27, 64, 6, 4, '#c6a64f');
      shape([[34, 12, 4], [58, 9 - s / 2, 3.4]], '#43526a');
      shape([[34, 48, 4], [58, 51 + s / 2, 3.4]], '#43526a');
      r(6 - s / 2, 58, 6, 7, SHADE);
      r(48 + s / 2, 58, 6, 7, SHADE);
      // the key ring
      r(47 + s, 65, 9, 1, '#d3b45d');
      for (const x of [47, 50, 53]) r(x + s, 66, 2, 7 + (x % 3), '#d3b45d');
      // big ears, no eyes
      r(16, 14, 6, 11, SHADE);
      r(38, 14, 6, 11, SHADE);
      r(18, 16, 2, 7, '#5d5468');
      r(40, 16, 2, 7, '#5d5468');
      shape([[8, 30, 9], [22, 30, 9], [29, 30, 6]], '#a3a9b4');
      r(22, 14, 16, 5, '#7d8494');
      r(23, 16, 5, 1, '#3b3a49');
      r(32, 16, 5, 1, '#3b3a49');
      r(26, 24, 8, 2, '#33202c');
      r(27, 24, 1, 1, '#d7d3c4');
      r(31, 24, 1, 1, '#d7d3c4');
      shape([[2, 30, 9], [9, 30, 12]], '#27324c');
      r(17, 9, 26, 3, '#141a2c');
      r(27, 4, 6, 4, '#c6a64f');
    });
  const child = (step) =>
    paint(48, 72, ({ r, shape }) => {
      r(17, 55, 4, 16 - (step ? 3 : 0), SHADE);
      r(27, 55, 4, 16 - (step ? 0 : 3), SHADE);
      shape([[30, 24, 7], [38, 24, 10], [58, 24, 13]], '#c3a23f');
      shape([[34, 24, 1], [58, 24, 1]], '#8a6d29');
      for (const y of [38, 46]) r(26, y, 2, 2, '#fffdf5');
      const up = step ? 4 : 0;
      shape([[34, 13, 2.6], [47, 8, 2.4]], '#a98b35');
      shape([[34, 35, 2.6], [47, 40, 2.4]], '#a98b35');
      r(5, 46 - up, 5, 6, SKIN);
      r(38, 42 + up, 5, 6, SKIN);
      shape([[4, 24, 8], [10, 24, 13], [26, 24, 13], [32, 24, 7]], SKIN);
      shape([[1, 24, 6], [6, 24, 13], [13, 24, 14]], '#2a2230', 1);
      r(10, 12, 3, 12, '#2a2230');
      r(35, 12, 3, 12, '#2a2230');
      for (const x of [14, 18, 24, 30]) r(x, 12, 3, 3, '#2a2230');
      // eyes like moths' eyes: two round lights
      for (const x of [14, 27]) {
        r(x, 16, 8, 8, '#17131f');
        r(x + 2, 18, 4, 4, '#ffd76a');
        r(x + 3, 19, 2, 2, '#fffdf5');
      }
      r(19, 26, 11, 2, '#33131f');
      for (const x of [20, 23, 26]) r(x, 26, 1, 1, '#e8e2d2');
    });

  // ---------- close faces, for floor cards and the last thing you see ----------
  const faces = {
    yuri: paint(80, 80, ({ r, shape }) => {
      shape([[0, 40, 18], [10, 40, 30], [40, 40, 35], [80, 40, 38]], HAIR, 2);
      shape([[13, 40, 15], [24, 40, 20], [48, 40, 18], [62, 40, 12], [70, 40, 7]], SKIN);
      shape([[46, 40, 17], [62, 40, 11], [70, 40, 6]], '#a4aebe');
      for (const x of [23, 44]) {
        shape([[27, x + 6, 5], [30, x + 6, 8], [38, x + 6, 8], [43, x + 6, 4]], '#181320');
        r(x + 5, 33, 3, 3, '#ff2d3f');
        r(x + 3, 44, 1, 12, '#3b2337');
        r(x + 9, 43, 1, 8, '#3b2337');
      }
      r(38, 43, 1, 4, SHADE);
      r(42, 43, 1, 4, SHADE);
      shape([[51, 40, 6], [55, 40, 8], [63, 40, 6], [67, 40, 3]], '#200a14');
      // A centre parting, with locks hanging into the eyes
      for (const s of [-1, 1]) {
        shape([[8, 40 + s * 8, 9], [16, 40 + s * 13, 9], [24, 40 + s * 19, 5], [70, 40 + s * 24, 5]], HAIR);
        shape([[14, 40 + s * 5, 1.5], [36, 40 + s * 4, 0.6]], HAIR);
        shape([[12, 40 + s * 17, 1], [40, 40 + s * 22, 0.6]], SHEEN);
      }
      shape([[12, 30, 3], [30, 25, 1.6], [58, 23, 0.6]], HAIR);
      for (const x of [9, 13, 66, 71]) shape([[16, x, 0.6], [74, x, 0.6]], SHEEN);
    }),
    friend: paint(80, 80, ({ r, shape }) => {
      shape([[0, 40, 16], [8, 40, 28], [40, 40, 32], [72, 40, 30]], '#1d1b2e', 1);
      shape([[62, 40, 14], [72, 40, 26], [80, 40, 30]], '#dfe3ee');
      r(35, 69, 10, 5, '#c64257');
      shape([[14, 40, 17], [24, 40, 20], [46, 40, 19], [58, 40, 11], [63, 40, 6]], '#f1cdb8');
      for (const x of [25, 47]) {
        r(x, 34, 8, 9, '#241c2c');
        r(x + 1, 35, 3, 3, '#fffdf5');
        r(x - 1, 28, 9, 2, '#1d1b2e');
        r(x - 2, 46, 8, 3, '#eba49a');
      }
      shape([[50, 40, 7], [54, 40, 5], [56, 40, 2]], '#8b3547');
      r(35, 50, 10, 1, '#fffdf5');
      shape([[6, 40, 20], [20, 40, 24]], '#1d1b2e');
      shape([[18, 30, 9], [26, 25, 4]], '#1d1b2e');
      shape([[18, 50, 9], [26, 55, 4]], '#1d1b2e');
      shape([[10, 29, 7], [12, 29, 8]], '#4a4870');
    }),
    guard: paint(80, 80, ({ r, shape }) => {
      shape([[62, 40, 18], [70, 40, 38], [80, 40, 40]], '#4a5a72');
      r(8, 30, 14, 26, SHADE);
      r(58, 30, 14, 26, SHADE);
      r(12, 34, 5, 18, '#5d5468');
      r(63, 34, 5, 18, '#5d5468');
      shape([[16, 40, 21], [46, 40, 21], [62, 40, 14], [68, 40, 8]], '#a3a9b4');
      // skin where the eyes should be
      r(22, 30, 14, 8, '#8b919f');
      r(44, 30, 14, 8, '#8b919f');
      r(23, 35, 12, 1, '#454150');
      r(45, 35, 12, 1, '#454150');
      for (const x of [25, 29, 33, 47, 51, 55]) r(x, 33, 1, 5, '#454150');
      shape([[36, 40, 2], [46, 40, 4]], '#8b919f');
      shape([[50, 40, 10], [53, 40, 13], [59, 40, 9]], '#240d17');
      for (let x = 30; x < 51; x += 4) r(x, 52, 2, 3, '#d7d3c4');
      shape([[2, 40, 20], [16, 40, 28]], '#27324c');
      r(10, 16, 60, 6, '#141a2c');
      r(34, 5, 12, 9, '#c6a64f');
      r(37, 7, 6, 5, '#8a6d29');
    }),
    child: paint(80, 80, ({ r, shape }) => {
      shape([[66, 40, 14], [80, 40, 24]], '#c3a23f');
      shape([[10, 40, 20], [24, 40, 32], [50, 40, 32], [66, 40, 16], [70, 40, 8]], SKIN);
      shape([[0, 40, 14], [8, 40, 28], [22, 40, 34]], '#2a2230', 2);
      r(7, 20, 5, 28, '#2a2230');
      r(68, 20, 5, 28, '#2a2230');
      for (const x of [14, 23, 33, 46, 57]) shape([[21, x + 3, 4], [30, x + 3, 0.6]], '#2a2230');
      for (const x of [25, 55]) {
        shape([[28, x, 7], [32, x, 11], [42, x, 11], [47, x, 7]], '#17131f');
        r(x - 6, 32, 12, 11, '#ffd76a');
        r(x - 3, 34, 6, 7, '#fffdf5');
        r(x - 1, 36, 2, 3, '#17131f');
      }
      shape([[53, 40, 17], [57, 40, 14], [62, 40, 7]], '#33131f');
      for (let x = 26; x < 54; x += 4) r(x, 53, 2, 3, '#e8e2d2');
    }),
  };

  // Rio's arm and flashlight, as in the cover picture.
  const hand = paint(96, 72, ({ shape, r }) => {
    shape([[40, 70, 9], [50, 76, 13], [72, 86, 20]], '#a79fd0');
    shape([[40, 64, 2], [50, 67, 3], [72, 72, 4]], '#756da6');
    r(56, 38, 22, 5, '#c7c0e6');
    for (let i = 0; i < 30; i++) r(22 + i, 8 + i * 0.75, 15, 15, '#10152a');
    for (let i = 0; i < 30; i++) r(26 + i, 8 + i * 0.75, 7, 3, '#3c4a72');
    for (let i = 0; i < 8; i++) r(14 + i, 2 + i * 0.75, 20, 20, '#1b2342');
    for (let i = 0; i < 8; i++) r(18 + i, 2 + i * 0.75, 10, 3, '#53658f');
    r(12, 3, 4, 17, '#ffd76a');
    r(11, 6, 2, 11, '#fffdf5');
    shape([[24, 56, 9], [30, 60, 14], [40, 66, 11]], '#d99a80');
    for (const [x, y] of [[43, 22], [48, 26], [53, 30]]) {
      r(x, y, 6, 12, '#f0b596');
      r(x + 5, y + 1, 1, 11, '#9c5f56');
    }
  });

  window.RioArt = {
    walls: {
      plain: wall(),
      crack: wall(crack),
      notice: wall(notice),
      lockers: wall(lockers),
      alarm: wall(alarm),
      portrait: wall(portrait),
      board: wall(board),
      cabinet: wall(cabinet),
      window: wall(windowPane),
      shelf,
      pillar,
      door,
      locked: exit(false),
      open: exit(true),
    },
    tiles,
    wood,
    ceiling,
    lampOn: lamp(true),
    lampOff: lamp(false),
    desk,
    props,
    ghosts: { yuri: [yuri(false), yuri(true)], guard: [guard(0), guard(1)], child: [child(0), child(1)] },
    faces,
    hand,
  };
})();
