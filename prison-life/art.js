'use strict';
// Every texture and character is painted here, pixel by pixel. No image files.
(() => {
  let seed = 47;
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  // Pixels in these exact colours glow in the dark.
  const GLOW = ['#fffdf5', '#ff2d3f', '#9dffc0', '#ffd76a', '#ffb347', '#7fe9ff'];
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
      // Painted concrete blocks with a dark green dado
      r(0, 0, 64, 64, '#9a9da6');
      specks(80, '#8b8f9a');
      specks(40, '#abaeb6');
      for (let y = 0; y < 64; y += 9) {
        r(0, y, 64, 1, '#6f7482');
        r(0, y + 1, 64, 1, '#b4b7be');
        for (let x = (y / 9) % 2 ? 8 : 24; x < 64; x += 32) r(x, y, 1, 9, '#6f7482');
      }
      ctx(o, '#2f5f5a', 38);
      r(0, 36, 64, 2, '#e08a3c');
      r(0, 58, 64, 6, '#232c3b');
      r(0, 58, 64, 1, '#51606f');
      r(0, 0, 64, 3, '#4a5060');
      extra?.(o);
    });
  function ctx({ r, specks }, color, from) {
    r(0, from, 64, 64 - from, color);
    specks(50, '#28534f', 0, from, 64, 20);
    specks(30, '#3a6e67', 0, from, 64, 20);
    for (let y = 45; y < 58; y += 9) r(0, y, 64, 1, '#234744');
  }
  const crack = ({ r }) => {
    let x = 40;
    for (let y = 4; y < 34; y++) {
      x += rnd(3) - 1;
      r(x, y, 1, 1, '#565b69');
      if (y === 14) for (let i = 1; i < 14; i++) r(x - i, y + (i >> 1), 1, 1, '#565b69');
    }
    r(10, 42, 14, 8, '#7d8187');
    r(14, 50, 6, 4, '#7d8187');
  };
  const pipes = ({ r }) => {
    for (const [x, c, l, d] of [[8, '#6f7a88', '#a5b0bd', '#434d5b'], [17, '#a3573a', '#d58a5c', '#6c3527']]) {
      r(x, 0, 6, 64, c);
      r(x + 1, 0, 1, 64, l);
      r(x + 5, 0, 1, 64, d);
      for (const y of [10, 40]) {
        r(x - 1, y, 8, 4, d);
        r(x - 1, y, 8, 1, l);
      }
    }
    r(17, 24, 47, 5, '#a3573a');
    r(23, 25, 41, 1, '#d58a5c');
    r(23, 28, 41, 1, '#6c3527');
  };
  const poster = ({ r }) => {
    r(16, 8, 32, 26, '#d9d2ba');
    r(16, 8, 32, 5, '#b8323c');
    r(20, 10, 24, 1, '#f1e8d2');
    r(25, 16, 14, 11, '#5b6f86');
    r(29, 17, 6, 5, '#c99b7c');
    r(27, 22, 10, 5, '#d9742c');
    for (const y of [29, 31]) r(20, y, 24 - rnd(8), 1, '#6d6a66');
  };
  // Four numbers, and only one of them matters.
  const tally = ({ r }) => {
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 3; k++) {
        const x = 8 + k * 17,
          y = 8 + j * 14;
        for (let i = 0; i < 4; i++) r(x + i * 3, y, 1, 9, '#e6e6e0');
        for (let i = 0; i < 13; i++) r(x - 2 + i, y + 7 - i / 2, 1, 1, '#e6e6e0');
      }
  };
  const barred = ({ r }) => {
    r(10, 6, 44, 27, '#2b3140');
    r(13, 9, 38, 21, '#234f9e');
    r(13, 9, 38, 8, '#3a78cf');
    r(38, 11, 6, 6, '#fffdf5');
    for (let x = 16; x < 51; x += 7) {
      r(x, 7, 3, 25, '#1c212d');
      r(x, 7, 1, 25, '#7d8aa3');
    }
    r(12, 19, 40, 2, '#1c212d');
    r(8, 33, 48, 3, '#c0c3ca');
  };
  const locker = ({ r }) => {
    r(6, 3, 52, 61, '#0d1722');
    for (const x of [8, 33]) {
      r(x, 5, 23, 56, '#4177a8');
      r(x, 5, 23, 1, '#8cc0e6');
      r(x, 5, 1, 56, '#6aa0cf');
      r(x + 22, 5, 1, 56, '#285077');
      for (let y = 17; y < 29; y += 3) r(x + 4, y, 15, 1, '#142c45');
      r(x + 4, 46, 15, 10, '#37679a');
    }
    r(28, 34, 2, 8, '#d3dce0');
    r(34, 34, 2, 8, '#d3dce0');
    r(25, 7, 14, 6, '#0d1722');
    r(26, 8, 12, 4, '#7fe9ff');
  };
  const pillar = wall(({ r }) => {
    r(0, 0, 5, 64, '#5e6370');
    r(5, 0, 2, 64, '#bfc2c9');
    r(57, 0, 7, 64, '#4c515e');
    for (let i = -2; i < 9; i++)
      for (let y = 0; y < 10; y++) {
        const x = 7 + i * 10 + y;
        if (x > 6 && x < 53) r(x, 38 + y, 5, 1, '#e0a33c');
      }
  });
  const shelf = paint(64, 64, ({ r }) => {
    r(0, 0, 64, 64, '#1d2430');
    const box = ['#a8743f', '#8d5f35', '#5f7488', '#c08a4d', '#6b5a72', '#4d7a6b'];
    for (const y of [2, 23, 44]) {
      for (let x = 5; x < 58; ) {
        const w = 8 + rnd(8),
          h = 9 + rnd(7),
          c = box[rnd(6)];
        r(x, y + 17 - h, Math.min(w, 59 - x), h, c);
        r(x, y + 17 - h, Math.min(w, 59 - x), 1, '#ffffff44');
        r(x + w / 2 - 1, y + 17 - h, 2, h, '#0000002a');
        x += w + 1;
      }
      r(0, y + 17, 64, 4, '#4f6076');
      r(0, y + 17, 64, 1, '#8fa3ba');
    }
    for (const x of [0, 60]) {
      r(x, 0, 4, 64, '#4f6076');
      r(x, 0, 1, 64, '#8fa3ba');
    }
  });
  const door = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#5f7288');
    specks(60, '#56687d');
    r(0, 0, 64, 3, '#2a3442');
    r(0, 0, 3, 64, '#2a3442');
    r(61, 0, 3, 64, '#2a3442');
    r(3, 3, 58, 1, '#93a7bd');
    r(20, 9, 24, 15, '#1d2532');
    r(22, 11, 20, 11, '#ffb347');
    for (const x of [26, 31, 36]) r(x, 11, 2, 11, '#1d2532');
    for (const y of [30, 52]) {
      r(6, y, 52, 4, '#465669');
      r(6, y, 52, 1, '#8296ab');
      for (let x = 9; x < 58; x += 8) r(x, y + 1, 2, 2, '#a9bacb');
    }
    r(7, 37, 5, 10, '#d3dce0');
    r(8, 39, 3, 6, '#7f8d9c');
  });
  const exit = (open) =>
    paint(64, 64, ({ r }) => {
      const lamp = open ? '#9dffc0' : '#ff2d3f';
      r(0, 0, 64, 64, '#39404f');
      r(16, 1, 32, 8, '#0f1420');
      r(18, 2, 28, 6, lamp);
      r(22, 4, 20, 2, '#0f1420');
      r(4, 11, 56, 53, '#141a26');
      if (open) {
        r(8, 14, 48, 50, '#122e33');
        r(20, 20, 24, 44, '#21584f');
        r(26, 28, 12, 36, '#9dffc0');
      }
      for (let x = 7; x < 58; x += open ? 48 : 7) {
        r(x, 13, 4, 51, '#7c8798');
        r(x, 13, 1, 51, '#c3ccd8');
        r(x + 3, 13, 1, 51, '#4b5463');
      }
      if (open) return;
      for (const y of [22, 50]) r(6, y, 52, 4, '#8b96a7');
      r(24, 32, 16, 13, '#b9822f');
      r(24, 32, 16, 1, '#f3c069');
      r(30, 36, 4, 5, '#1c1410');
    });
  const box = (on, big) =>
    wall(({ r }) => {
      r(12, 6, 40, 50, '#1b2230');
      r(14, 8, 36, 46, big ? '#b9812e' : '#5d6b7a');
      r(14, 8, 36, 1, big ? '#f0bd62' : '#a4b2c1');
      r(18, 12, 28, 12, '#121824');
      for (let i = 0; i < 4; i++) r(20 + i * 7, 15, 4, 6, on ? ['#ffd76a', '#ff2d3f', '#ffd76a', '#ffb347'][i] : '#35404f');
      r(26, 28, 12, 20, '#121824');
      r(29, on ? 29 : 38, 6, 9, on ? '#ff2d3f' : '#9dffc0');
      r(18, 50, 28, 2, '#e0a33c');
      for (let i = 0; i < 7; i++) r(18 + i * 4, 50, 2, 2, '#1b2230');
      r(30, 0, 4, 6, '#2b3444');
    });
  // The yard: rough outer wall with wire along the top
  const outer = (extra) =>
    paint(64, 64, (o) => {
      const { r, specks } = o;
      r(0, 0, 64, 64, '#6f7a90');
      specks(130, '#626c82');
      specks(60, '#818ca2');
      for (const y of [14, 34, 52]) {
        r(0, y, 64, 1, '#4c566b');
        r(0, y + 1, 64, 1, '#8d98ad');
      }
      for (const [x, y] of [[12, 14], [44, 14], [28, 34], [60, 34], [12, 52], [44, 52]]) r(x, y - 14, 1, 14, '#4c566b');
      r(0, 0, 64, 5, '#1a2137');
      for (let x = 0; x < 64; x += 4) {
        r(x, x % 8 ? 0 : 2, 3, 1, '#b9c4d8');
        r(x + 1, 1, 1, 3, '#8995ac');
      }
      extra?.(o);
    });
  const fenceExit = (state) =>
    paint(64, 64, ({ r }) => {
      // Hills and a sleeping town behind the wire
      r(0, 0, 64, 64, '#0f1c45');
      for (let x = 0; x < 64; x++) {
        const y = 32 + Math.round(Math.sin(x / 9) * 4 + Math.sin(x / 4) * 1.5);
        r(x, y, 1, 64 - y, '#0a1230');
      }
      for (let i = 0; i < 14; i++) r(rnd(64), 38 + rnd(9), 1, 1, '#ffd76a');
      for (let y = 4; y < 64; y++)
        for (let x = 0; x < 64; x++) {
          const hole = state === 2 && ((x - 32) / 17) ** 2 + ((y - 50) / 22) ** 2 < 1;
          if (!hole && ((x + y) % 8 === 0 || (x - y + 64) % 8 === 0)) r(x, y, 1, 1, '#b4c0d4');
        }
      for (const x of [0, 60]) {
        r(x, 0, 4, 64, '#8592a8');
        r(x, 0, 1, 64, '#d5deea');
      }
      r(0, 2, 64, 3, '#8592a8');
      r(14, 9, 36, 14, '#141a26');
      r(15, 10, 34, 12, state ? '#21584f' : '#7d1f2b');
      const c = state ? '#9dffc0' : '#ff2d3f';
      for (let i = 0; i < 8; i++) r(33 - i / 2, 12 + i, 2, 1, c);
      r(20, 15, 8, 2, c);
      r(38, 15, 8, 2, c);
    });

  // ---------- see-through ----------
  const bars = paint(64, 64, ({ r }) => {
    for (let x = 2; x < 64; x += 10) {
      r(x, 0, 4, 64, '#717c8e');
      r(x, 0, 1, 64, '#c0cad8');
      r(x + 3, 0, 1, 64, '#404a5a');
    }
    for (const y of [0, 30, 60]) {
      r(0, y, 64, 4, '#616c7e');
      r(0, y, 64, 1, '#b0bac9');
      r(0, y + 3, 64, 1, '#384150');
    }
  });
  const mesh = paint(64, 64, ({ r }) => {
    for (let y = 3; y < 62; y++)
      for (let x = 0; x < 64; x++) if ((x + y) % 8 === 0 || (x - y + 64) % 8 === 0) r(x, y, 1, 1, '#9aa7bd');
    r(0, 0, 64, 3, '#7a879d');
    r(0, 0, 64, 1, '#c5d0e0');
    r(0, 61, 64, 3, '#5d697e');
    r(30, 0, 4, 64, '#7a879d');
    r(30, 0, 1, 64, '#c5d0e0');
  });

  // ---------- waist high ----------
  const side = {
    c: paint(64, 32, ({ r, specks }) => {
      r(0, 0, 64, 32, '#9a6a3a');
      specks(60, '#87592f');
      specks(30, '#b07f49');
      for (const y of [0, 11, 21, 31]) r(0, y, 64, 1, '#4b301d');
      for (let i = 0; i < 28; i++) r(6 + i * 1.8, 29 - i, 5, 1, '#7a4f2a');
      for (const x of [0, 58]) {
        r(x, 0, 6, 32, '#b98a50');
        r(x, 0, 1, 32, '#4b301d');
        r(x + 5, 0, 1, 32, '#6a4527');
      }
      r(0, 0, 64, 3, '#c99a5e');
      r(24, 12, 16, 8, '#5b3a20');
      r(26, 14, 12, 1, '#d8b27c');
      r(26, 17, 8, 1, '#d8b27c');
    }),
    t: paint(64, 32, ({ r }) => {
      r(0, 0, 64, 32, '#2c3542');
      r(0, 0, 64, 5, '#a5b1bf');
      r(0, 0, 64, 1, '#e3e9ef');
      r(0, 5, 64, 2, '#1a212c');
      r(3, 9, 58, 21, '#465464');
      for (const x of [3, 33]) {
        r(x, 9, 28, 1, '#7d8ea0');
        r(x + 9, 14, 10, 2, '#b9c5d1');
      }
      r(31, 9, 2, 21, '#1f2732');
      r(0, 7, 3, 25, '#8794a3');
      r(61, 7, 3, 25, '#8794a3');
    }),
    b: paint(64, 32, ({ r, specks }) => {
      r(0, 0, 64, 32, '#252c39');
      r(0, 0, 64, 9, '#a9a38f');
      specks(30, '#958f7d', 0, 0, 64, 9);
      r(0, 7, 64, 9, '#50644f');
      r(0, 7, 64, 1, '#74896f');
      r(0, 18, 64, 3, '#8290a2');
      for (const x of [2, 58]) r(x, 14, 4, 18, '#8290a2');
    }),
  };
  const top = {
    c: paint(64, 64, ({ r, specks }) => {
      r(0, 0, 64, 64, '#b5854c');
      specks(120, '#a17340');
      for (let y = 0; y < 64; y += 13) r(0, y, 64, 1, '#5b3a20');
      r(0, 0, 4, 64, '#c99a5e');
      r(60, 0, 4, 64, '#c99a5e');
    }),
    t: paint(64, 64, ({ r, specks }) => {
      r(0, 0, 64, 64, '#8c99a8');
      specks(120, '#7d8a99');
      specks(40, '#a4b0bd');
      r(16, 20, 18, 3, '#4c3b30');
      r(30, 17, 6, 9, '#b9c5d1');
      r(40, 40, 9, 9, '#d9742c');
      r(42, 42, 5, 5, '#5b2c14');
    }),
    b: paint(64, 64, ({ r, specks }) => {
      r(0, 0, 64, 64, '#50644f');
      specks(80, '#46584a');
      r(6, 4, 52, 18, '#c9c4b2');
      r(6, 20, 52, 2, '#8d8878');
      r(0, 27, 64, 3, '#74896f');
    }),
  };

  // ---------- floors, ceiling, sky ----------
  const floor = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#747a86');
    specks(170, '#686e7b');
    specks(110, '#848a95');
    r(0, 0, 64, 1, '#454b59');
    r(0, 0, 1, 64, '#454b59');
    r(0, 1, 64, 1, '#8f95a0');
    r(40, 20, 14, 8, '#666c79');
  });
  const ground = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#5b6478');
    specks(240, '#525b6e');
    specks(160, '#687186');
    specks(24, '#8a94a8');
    for (let i = 0; i < 5; i++) {
      const x = rnd(58),
        y = rnd(58);
      for (let k = 0; k < 4; k++) r(x + k * 1.4, y + (k % 2), 1, 3, '#4d7362');
    }
  });
  const ceiling = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#585e6c');
    specks(150, '#4f5563');
    r(0, 0, 64, 1, '#30353f');
    r(0, 0, 1, 64, '#30353f');
    r(0, 28, 64, 6, '#6f7a88');
    r(0, 28, 64, 1, '#96a2b0');
    r(0, 33, 64, 1, '#363d4a');
  });
  const lamp = (on) =>
    paint(64, 64, ({ r }) => {
      r(0, 0, 64, 64, '#585e6c');
      r(0, 0, 64, 1, '#30353f');
      r(0, 0, 1, 64, '#30353f');
      r(14, 14, 36, 36, '#282e39');
      r(18, 18, 28, 28, on ? '#ffb347' : '#626b79');
      if (on) r(24, 24, 16, 16, '#fffdf5');
      for (const i of [26, 36]) {
        r(i, 16, 2, 32, '#282e39');
        r(16, i, 32, 2, '#282e39');
      }
    });
  // A full turn of the night sky, as wide as it goes.
  const sky = paint(1024, 160, ({ r, shape }) => {
    for (let y = 0; y < 160; y++) {
      const k = y / 160;
      r(0, y, 1024, 1, `rgb(${7 + k * 18},${11 + k * 34},${38 + k * 66})`);
    }
    for (let i = 0; i < 240; i++) r(rnd(1024), rnd(120), 1, 1, ['#ffffff', '#93b6ee', '#5f7fc0'][rnd(3)]);
    const mx = 800,
      my = 52;
    for (let y = -24; y <= 24; y++) {
      const half = Math.sqrt(24 * 24 - y * y);
      r(mx - half, my + y, half * 2, 1, '#e9f3ff');
    }
    for (const [x, y, a] of [[-9, -8, 7], [6, 3, 9], [-4, 11, 5], [11, -11, 4], [-14, 3, 4]])
      shape([[my + y - a / 2, mx + x, a / 3], [my + y, mx + x, a / 1.6], [my + y + a / 2, mx + x, a / 3]].map(([a, b, c]) => [Math.round(a), b, c]), '#c3d6f0');
    for (let i = 0; i < 16; i++) {
      const x = rnd(1024),
        y = 30 + rnd(80),
        w = 40 + rnd(70);
      for (let j = 0; j < 5; j++) r(x + rnd(14) + j * 4, y + j * 2, w - j * 12, 2, j ? '#1b2f66' : '#4467ab');
    }
    for (let x = 0; x < 1024; x++) {
      const a = (x / 1024) * Math.PI * 2;
      const y = 138 - Math.round(Math.sin(a * 3) * 7 + Math.sin(a * 7 + 1) * 5 + Math.sin(a * 19) * 2);
      r(x, y, 1, 160 - y, '#0b1433');
    }
  });

  // ---------- things ----------
  const props = {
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
    part: paint(24, 24, ({ r }) => {
      for (let i = 0; i < 9; i++) {
        r(4 + i, 2 + i, 4, 2, '#7fe9ff');
        r(16 - i, 2 + i, 4, 2, '#7fe9ff');
        r(3 + i / 1.6, 21 - i, 4, 2, '#ffb347');
        r(17 - i / 1.6, 21 - i, 4, 2, '#ffb347');
      }
      r(10, 10, 4, 4, '#fffdf5');
    }),
    bolt: paint(24, 24, ({ r }) => {
      r(4, 2, 16, 20, '#6b4615');
      r(5, 3, 14, 18, '#1c2230');
      for (let i = 0; i < 8; i++) r(12 - i / 2, 5 + i, 4, 1, '#ffd76a');
      r(8, 12, 8, 2, '#ffd76a');
      for (let i = 0; i < 6; i++) r(12 - i / 2, 13 + i, 3, 1, '#ffd76a');
    }),
    evidence: paint(24, 24, ({ r }) => {
      r(3, 5, 18, 16, '#6d3d17');
      r(4, 6, 16, 14, '#d99548');
      r(4, 4, 7, 3, '#d99548');
      r(7, 8, 11, 10, '#fffdf5');
      for (const y of [10, 12, 14]) r(9, y, 7, 1, '#7a7484');
      r(14, 14, 5, 5, '#ff2d3f');
    }),
    coin: paint(16, 16, ({ r }) => {
      r(5, 2, 6, 12, '#ffb347');
      r(2, 5, 12, 6, '#ffb347');
      r(3, 3, 10, 10, '#ffd76a');
      r(5, 4, 3, 3, '#fffdf5');
    }),
    doubt: paint(12, 16, ({ r }) => {
      r(2, 1, 8, 3, '#ffd76a');
      r(7, 3, 3, 5, '#ffd76a');
      r(4, 7, 4, 4, '#ffd76a');
      r(4, 13, 4, 3, '#ffd76a');
    }),
    alarm: paint(12, 16, ({ r }) => {
      r(4, 0, 4, 11, '#ff2d3f');
      r(4, 13, 4, 3, '#ff2d3f');
    }),
    camera: paint(32, 24, ({ r }) => {
      r(13, 0, 6, 8, '#4c5666');
      r(3, 7, 26, 13, '#121824');
      r(4, 8, 24, 11, '#a7b2c0');
      r(4, 8, 24, 2, '#dfe6ed');
      r(9, 10, 13, 9, '#121824');
      r(12, 12, 7, 5, '#ff2d3f');
      r(24, 13, 2, 2, '#ff2d3f');
    }),
    cameraOff: paint(32, 24, ({ r }) => {
      r(13, 0, 6, 8, '#4c5666');
      r(3, 11, 26, 13, '#121824');
      r(4, 12, 24, 11, '#6d7887');
      r(9, 15, 13, 8, '#121824');
    }),
  };
  const tower = paint(72, 176, ({ r }) => {
    r(35, 0, 2, 14, '#6b7894');
    r(34, 0, 4, 4, '#ff2d3f');
    r(8, 14, 56, 7, '#1d2850');
    r(8, 14, 56, 1, '#7ea3dd');
    r(12, 21, 48, 23, '#141b36');
    for (let x = 14; x < 58; x += 9) r(x, 23, 7, 15, '#ffb347');
    r(38, 26, 5, 12, '#141b36');
    r(39, 23, 4, 4, '#141b36');
    r(4, 43, 64, 5, '#2c3b6b');
    r(4, 43, 64, 1, '#7ea3dd');
    r(27, 48, 18, 12, '#141b36');
    r(29, 49, 14, 10, '#fffdf5');
    for (let y = 48; y < 176; y++) {
      const w = 20 + y / 18;
      r(36 - w, y, 4, 1, '#26335f');
      r(36 + w - 4, y, 4, 1, '#26335f');
      if (y > 60) {
        const k = ((y - 60) % 38) / 38;
        r(36 - w + k * 2 * w, y, 3, 1, '#1f2a52');
        r(36 + w - k * 2 * w, y, 3, 1, '#1f2a52');
        if (y % 38 === 22) r(36 - w, y, w * 2, 3, '#26335f');
      }
    }
  });

  // ---------- people ----------
  const COAT = '#3d5a86',
    LIGHT = '#5f82b5',
    DARK = '#273c60',
    CAP = '#22304f',
    BOOT = '#0f1320',
    FACE = '#d3a181',
    SHADE = '#a87358';
  const legs = (r, step) => {
    r(19, 66, 9, 34 - (step ? 4 : 0), DARK);
    r(32, 66, 9, 34 - (step ? 0 : 4), DARK);
    r(17, 97 - (step ? 4 : 0), 12, 6, BOOT);
    r(31, 97 - (step ? 0 : 4), 12, 6, BOOT);
  };
  const front = (step) =>
    paint(60, 104, ({ r, shape }) => {
      legs(r, step);
      shape([[28, 30, 10], [33, 30, 16], [50, 30, 14], [68, 30, 13]], COAT);
      shape([[33, 18, 2], [66, 19, 2]], LIGHT);
      r(29, 32, 2, 34, DARK);
      shape([[30, 30, 5], [38, 30, 1]], '#d8dfe8');
      r(29, 32, 2, 9, '#1a2036');
      r(36, 38, 5, 5, '#e0b24c');
      r(16, 63, 28, 5, '#1b1c26');
      r(27, 63, 6, 5, '#c9a04a');
      // baton arm, then the arm holding the light
      shape([[34, 13, 4], [58, 11, 3.4]], DARK);
      r(8, 58, 6, 6, FACE);
      r(10, 52, 2, 24, '#141722');
      shape([[34, 47, 4], [48, 49, 4]], COAT);
      shape([[46, 45, 4], [54, 42, 4]], COAT);
      r(37, 48, 7, 7, FACE);
      r(32, 45, 10, 12, '#141722');
      r(33, 46, 8, 10, '#ffd76a');
      r(35, 48, 4, 6, '#fffdf5');
      shape([[10, 30, 9], [22, 30, 9], [28, 30, 6]], FACE);
      r(20, 14, 2, 6, SHADE);
      r(38, 14, 2, 6, SHADE);
      for (const x of [24, 33]) {
        r(x, 15, 4, 3, '#f5ece0');
        r(x + 1, 15, 2, 3, '#1a1420');
        r(x - 1, 13, 5, 1, '#4a2f28');
      }
      r(29, 17, 2, 4, SHADE);
      r(26, 22, 8, 2, '#4a2f28');
      r(26, 24, 8, 1, '#7d3f38');
      shape([[2, 30, 10], [9, 30, 13]], CAP);
      r(17, 9, 26, 3, '#10162a');
      r(27, 3, 6, 5, '#e0b24c');
    });
  const back = (key) => (step) =>
    paint(60, 104, ({ r, shape }) => {
      legs(r, step);
      shape([[28, 30, 10], [33, 30, 16], [50, 30, 14], [68, 30, 13]], COAT);
      shape([[33, 18, 2], [66, 19, 2]], LIGHT);
      r(29, 36, 1, 30, DARK);
      r(20, 38, 20, 7, '#d8dfe8');
      for (const x of [22, 26, 30, 34]) r(x, 40, 3, 3, CAP);
      r(16, 63, 28, 5, '#1b1c26');
      for (const s of [-1, 1]) shape([[34, 30 + s * 17, 4], [57, 30 + s * 18, 3.4]], DARK);
      r(45, 57, 6, 6, FACE);
      shape([[8, 30, 9], [22, 30, 9], [28, 30, 6]], SHADE);
      shape([[8, 30, 10], [19, 30, 9]], '#2c211f');
      shape([[2, 30, 10], [9, 30, 13]], CAP);
      r(17, 9, 26, 2, '#10162a');
      if (!key) return;
      const s = step ? 1 : 0;
      r(19, 66, 9, 2, '#ffd76a');
      for (const [x, h] of [[19, 11], [23, 14], [27, 9]]) {
        r(x + s, 67, 2, h, '#ffd76a');
        r(x + s, 67 + h - 3, 4, 2, '#ffd76a');
      }
      r(20, 66, 2, 1, '#fffdf5');
    });
  // Facing right; mirrored for the other side.
  const profile = (key) => (step) =>
    paint(60, 104, ({ r, shape }) => {
      const s = step ? 5 : -2;
      shape([[64, 28, 6], [98, 28 - s, 5]], '#1e2f4d');
      shape([[64, 30, 6], [98, 31 + s, 5]], DARK);
      r(23 - s, 97, 13, 6, BOOT);
      r(27 + s, 97, 13, 6, BOOT);
      shape([[28, 29, 6], [34, 29, 11], [52, 29, 11], [68, 29, 10]], COAT);
      shape([[34, 19, 1], [66, 20, 1]], LIGHT);
      r(18, 63, 22, 5, '#1b1c26');
      shape([[34, 29, 5], [47, 31, 4]], DARK);
      r(30, 45, 16, 7, DARK);
      r(44, 45, 6, 6, FACE);
      r(46, 43, 10, 5, '#141722');
      r(55, 42, 3, 7, '#fffdf5');
      shape([[9, 29, 8], [22, 30, 8], [28, 29, 5]], FACE);
      r(37, 16, 4, 5, FACE);
      r(33, 14, 3, 3, '#1a1420');
      r(21, 10, 7, 11, '#2c211f');
      r(26, 15, 3, 5, SHADE);
      r(33, 23, 5, 1, '#7d3f38');
      shape([[2, 29, 9], [9, 30, 11]], CAP);
      r(30, 9, 16, 3, '#10162a');
      if (!key) return;
      r(18, 67, 4, 11, '#ffd76a');
      r(23, 67, 2, 8, '#ffd76a');
    });
  const pair = (f) => [f(0), f(1)];
  const TAN = '#a8713c',
    COALT = '#2a1e1c';
  const dogFront = (step) =>
    paint(60, 60, ({ r, shape }) => {
      for (const [x, o] of [[21, 0], [33, 1]]) r(x, 38, 6, 20 - (step === o ? 3 : 0), TAN);
      shape([[26, 30, 9], [34, 30, 12], [46, 30, 9]], COALT);
      shape([[30, 30, 5], [46, 30, 4]], TAN);
      for (const s of [-1, 1]) shape([[2, 30 + s * 10, 1], [14, 30 + s * 9, 4]], COALT);
      shape([[10, 30, 10], [18, 30, 12], [24, 30, 9], [32, 30, 6]], TAN);
      shape([[10, 30, 4], [22, 30, 3]], COALT);
      shape([[22, 30, 5], [31, 30, 6]], COALT);
      r(23, 17, 4, 3, '#ffd76a');
      r(33, 17, 4, 3, '#ffd76a');
      r(28, 23, 5, 3, '#0a0a10');
      r(26, 29, 9, 3, '#7d2734');
      r(26, 29, 2, 2, '#f5ece0');
      r(33, 29, 2, 2, '#f5ece0');
      r(21, 34, 18, 3, '#b8323c');
      r(29, 35, 3, 4, '#ffd76a');
    });
  const dogBack = (step) =>
    paint(60, 60, ({ r, shape }) => {
      for (const [x, o] of [[21, 0], [33, 1]]) r(x, 38, 6, 20 - (step === o ? 3 : 0), TAN);
      for (const s of [-1, 1]) shape([[8, 30 + s * 9, 1], [18, 30 + s * 8, 4]], COALT);
      shape([[14, 30, 9], [24, 30, 9]], COALT);
      shape([[22, 30, 9], [32, 30, 12], [46, 30, 10]], COALT);
      shape([[38, 30, 4], [46, 30, 5]], TAN);
      shape([[14, 32 + step * 5, 2], [32, 30, 3]], TAN);
    });
  const dogSide = (step) =>
    paint(60, 60, ({ r, shape }) => {
      const s = step ? 4 : -1;
      for (const [x, o, c] of [[12, -s, '#7d5128'], [38, s, '#7d5128'], [16, s, TAN], [42, -s, TAN]])
        shape([[38, x, 3.4], [55, x + o, 2.4], [58, x + o + 1, 4]], c);
      shape([[25, 27, 18], [29, 28, 21], [38, 29, 20], [43, 26, 15]], COALT);
      shape([[37, 29, 18], [43, 27, 13]], TAN);
      for (let i = 0; i < 10; i++) r(8 - i, 27 + i * (step ? 0.4 : 1), 4, 3, COALT);
      shape([[13, 46, 6], [28, 41, 8]], COALT);
      shape([[12, 47, 6], [22, 48, 7]], TAN);
      r(50, 16, 9, 6, COALT);
      r(57, 15, 3, 3, '#0a0a10');
      shape([[3, 43, 1], [13, 44, 3]], COALT);
      r(48, 14, 3, 2, '#ffd76a');
      r(37, 24, 10, 3, '#b8323c');
    });

  // ---------- close faces, for block cards and for being caught ----------
  const faces = {
    guard: paint(80, 80, ({ r, shape }) => {
      shape([[62, 40, 16], [68, 40, 34], [80, 40, 38]], COAT);
      shape([[62, 40, 12], [74, 40, 3]], '#d8dfe8');
      r(38, 67, 4, 13, '#1a2036');
      shape([[18, 40, 21], [44, 40, 22], [58, 40, 17], [68, 40, 9]], FACE);
      shape([[56, 40, 17], [68, 40, 9]], SHADE);
      r(15, 32, 5, 13, SHADE);
      r(60, 32, 5, 13, SHADE);
      for (const x of [25, 45]) {
        r(x, 33, 11, 6, '#f5ece0');
        r(x + 4, 33, 4, 6, '#1a1420');
        r(x + 5, 34, 1, 2, '#fffdf5');
      }
      for (let i = 0; i < 13; i++) {
        r(23 + i, 27 + i / 3, 1, 3, '#4a2f28');
        r(57 - i, 27 + i / 3, 1, 3, '#4a2f28');
      }
      shape([[36, 40, 2], [47, 40, 4]], SHADE);
      shape([[48, 40, 7], [52, 40, 12], [54, 40, 13]], '#4a2f28');
      shape([[55, 40, 8], [61, 40, 6]], '#5b1f28');
      r(33, 55, 14, 2, '#f5ece0');
      shape([[2, 40, 22], [16, 40, 29]], CAP);
      shape([[2, 40, 22], [3, 40, 22]], LIGHT);
      r(9, 16, 62, 6, '#10162a');
      r(33, 4, 14, 11, '#e0b24c');
      r(37, 6, 6, 6, '#8a6424');
    }),
    dog: paint(80, 80, ({ r, shape }) => {
      for (const s of [-1, 1]) {
        shape([[2, 40 + s * 24, 1], [28, 40 + s * 21, 9]], COALT);
        shape([[10, 40 + s * 23, 1], [26, 40 + s * 21, 4]], '#7d4a48');
      }
      shape([[66, 40, 22], [80, 40, 30]], COALT);
      shape([[18, 40, 21], [34, 40, 27], [48, 40, 20], [70, 40, 14]], TAN);
      shape([[16, 40, 12], [34, 40, 7], [46, 40, 10]], COALT);
      shape([[42, 40, 12], [54, 40, 15], [58, 40, 14]], COALT);
      for (const x of [22, 48]) {
        r(x, 31, 10, 6, '#120d10');
        r(x + 2, 32, 6, 4, '#ffd76a');
        r(x + 4, 32, 2, 4, '#120d10');
      }
      shape([[42, 40, 7], [48, 40, 4]], '#0a0a10');
      shape([[56, 40, 14], [70, 40, 10], [74, 40, 6]], '#5b1424');
      for (const x of [28, 48]) shape([[56, x + 2, 2.6], [64, x + 2, 0.5]], '#f5ece0');
      for (const x of [34, 39, 44]) r(x, 56, 3, 3, '#f5ece0');
      shape([[65, 40, 6], [72, 40, 5]], '#d96a78');
      r(16, 74, 48, 6, '#b8323c');
      r(37, 74, 7, 6, '#ffd76a');
    }),
    camera: paint(80, 80, ({ r, shape }) => {
      r(34, 0, 12, 20, '#4c5666');
      r(36, 0, 2, 20, '#8b97a8');
      r(8, 17, 64, 46, '#121824');
      r(10, 19, 60, 42, '#a7b2c0');
      r(10, 19, 60, 4, '#e3e9ef');
      r(10, 55, 60, 6, '#707c8c');
      shape([[24, 36, 9], [30, 36, 17], [48, 36, 17], [56, 36, 9]], '#121824');
      shape([[29, 36, 7], [34, 36, 12], [46, 36, 12], [51, 36, 7]], '#5b1424');
      shape([[33, 36, 5], [37, 36, 8], [44, 36, 8], [48, 36, 5]], '#ff2d3f');
      r(32, 35, 4, 4, '#fffdf5');
      r(60, 28, 5, 5, '#ff2d3f');
      for (const y of [40, 44, 48]) r(58, y, 9, 1, '#5b6676');
    }),
    tower: paint(80, 80, ({ ctx, r }) => {
      ctx.drawImage(tower.canvas, 0, 0, 72, 90, 4, 4, 72, 90);
      for (let i = 0; i < 26; i++) r(40 - 7 - i * 1.3, 56 + i, 14 + i * 2.6, 1, '#fff3b655');
    }),
    // Prisoner 047, the morning after
    hero: paint(80, 80, ({ r, shape }) => {
      shape([[62, 40, 14], [68, 40, 30], [80, 40, 36]], '#e0762b');
      shape([[62, 40, 10], [72, 40, 2]], '#f3d9c6');
      r(50, 72, 16, 6, '#fff1d8');
      for (const x of [52, 57, 62]) r(x, 73, 3, 4, '#1b2036');
      shape([[16, 40, 19], [42, 40, 20], [56, 40, 14], [66, 40, 8]], '#e3ae8c');
      r(18, 34, 4, 9, '#b97a5c');
      r(58, 34, 4, 9, '#b97a5c');
      for (const x of [26, 45]) {
        r(x, 35, 9, 7, '#fff6ea');
        r(x + 3, 35, 4, 7, '#2a2238');
        r(x + 4, 36, 2, 2, '#fffdf5');
        r(x - 1, 30, 10, 2, '#1c2036');
      }
      r(39, 40, 2, 6, '#b97a5c');
      shape([[50, 40, 9], [54, 40, 7], [57, 40, 3]], '#7d2f38');
      r(33, 50, 14, 2, '#fffdf5');
      shape([[4, 40, 14], [10, 40, 22], [22, 40, 23]], '#1c2442', 2);
      for (const x of [21, 29, 38, 47, 56]) shape([[18, x, 5], [31, x - 2, 0.6]], '#1c2442');
      for (const x of [26, 36, 48]) r(x, 7, 9, 2, '#4a6bb0');
    }),
  };

  // An orange sleeve, and a coin ready to throw.
  const hand = (coin) =>
    paint(96, 72, ({ shape, r }) => {
      shape([[36, 60, 10], [48, 68, 14], [72, 82, 22]], '#d9662a');
      shape([[38, 54, 2], [52, 61, 3], [72, 70, 4]], '#a8461c');
      shape([[36, 66, 3], [72, 92, 4]], '#f4924a');
      for (let i = 0; i < 24; i++) r(48 + i, 35 + i / 5, 2, 6, '#f7a768');
      shape([[14, 42, 7], [22, 46, 12], [32, 54, 12], [38, 59, 10]], '#d99a80');
      shape([[26, 42, 5], [36, 52, 7]], '#a8674f');
      for (const [x, y] of [[33, 14], [38, 11], [43, 12], [48, 15]]) {
        r(x, y, 5, 14, '#f0b596');
        r(x + 4, y + 1, 1, 13, '#a8674f');
      }
      if (coin) {
        r(27, 4, 11, 13, '#8a5a1c');
        r(28, 5, 9, 11, '#ffd76a');
        r(30, 7, 4, 3, '#fffdf5');
        r(31, 11, 3, 3, '#b9822f');
      }
      r(32, 16, 10, 6, '#f0b596');
      r(32, 21, 10, 1, '#a8674f');
    });

  window.PrisonArt = {
    walls: {
      plain: wall(),
      crack: wall(crack),
      pipes: wall(pipes),
      poster: wall(poster),
      tally: wall(tally),
      window: wall(barred),
      locker: wall(locker),
      outer: outer(),
      outerPipes: outer(crack),
      shelf,
      pillar,
      door,
      locked: exit(false),
      open: exit(true),
      switchOn: box(true),
      switchOff: box(false),
      engineOn: box(true, true),
      engineOff: box(false, true),
      fence: fenceExit(0),
      fenceDead: fenceExit(1),
      fenceCut: fenceExit(2),
    },
    bars,
    mesh,
    side,
    top,
    floor,
    ground,
    ceiling,
    lampOn: lamp(true),
    lampOff: lamp(false),
    sky,
    tower,
    props,
    people: {
      guard: { front: pair(front), back: pair(back(false)), side: pair(profile(false)) },
      keyed: { front: pair(front), back: pair(back(true)), side: pair(profile(true)) },
      dog: { front: pair(dogFront), back: pair(dogBack), side: pair(dogSide) },
    },
    faces,
    hand: hand(true),
    empty: hand(false),
  };
})();
