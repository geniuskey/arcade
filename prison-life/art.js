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
  const cellGate = paint(64, 64, ({ r }) => {
    for (const x of [0, 12, 24, 36, 48, 60]) {
      r(x, 0, 4, 64, '#72859b');
      r(x, 0, 1, 64, '#bdccdc');
      r(x + 3, 0, 1, 64, '#344156');
    }
    for (const y of [0, 40, 59]) {
      r(0, y, 64, 5, '#43546b');
      r(0, y, 64, 1, '#aabed1');
      r(0, y + 4, 64, 1, '#273344');
      for (let x = 1; x < 64; x += 12) r(x, y + 2, 2, 1, '#91a2b5');
    }
    // Brass latch on the leading edge of the sliding gate.
    r(0, 26, 16, 14, '#263241');
    r(1, 27, 14, 12, '#ad7134');
    r(1, 27, 14, 2, '#ffd084');
    r(6, 30, 4, 4, '#282330');
    r(7, 34, 2, 3, '#282330');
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
    FACE = '#d3a181',
    SHADE = '#a87358';
  const front = () =>
    paint(60, 104, ({ r, shape }) => {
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
  const back = () =>
    paint(60, 104, ({ r, shape }) => {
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
    });
  // Facing right; mirrored for the other side.
  const profile = () =>
    paint(60, 104, ({ r, shape }) => {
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
    });
  const officerCoat = { front: front(), side: profile(), back: back() };
  // Five poses per direction: at rest, then two strides and two passing poses.
  const strides = [0, 1, 0, -1, 0];
  const uniformText = (r, x, y, text, ink) => {
    const glyphs = {
      P: '67644', O: '75557', L: '44447', I: '72227', C: '74447', E: '74647',
      0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711',
      5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717',
    };
    for (const letter of text) {
      [...glyphs[letter]].forEach((row, j) => {
        for (let i = 0; i < 3; i++) if (Number(row) & (4 >> i)) r(x + i, y + j, 1, 1, ink);
      });
      x += 4;
    }
  };
  const trousers = (r, shape, pose, side, uniform) => {
    const stride = strides[pose];
    for (const sign of [-1, 1]) {
      const x = 30 + sign * (side ? 3 : 7);
      const foot = x + (side ? sign * stride * 9 : sign * (pose === 0 ? 1 : 0));
      const lift = (pose === 2 && sign === 1) || (pose === 4 && sign === -1) ? 6 :
        !side && stride * sign === -1 ? 3 : 0;
      const knee = x + (side ? 2 + sign * stride * 4 + lift : 0);
      const dark = uniform ? '#17253f' : '#8c3926';
      const mid = uniform ? '#2c4264' : '#ce572b';
      const rim = uniform ? '#506987' : '#f98c40';
      shape([[63, x, 7], [79, knee, 5.5], [98 - lift, foot, 5]], dark);
      shape([[66, x - 1, 5], [78, knee - 1, 4], [94 - lift, foot - 1, 3]], mid);
      r(knee - 5, 76, 2, 4, rim);
      r(knee - 3, 80, 6, 2, dark);
      r(foot - 5, 92 - lift, 10, 2, rim);
      r(foot - 5, 95 - lift, 10, 6, '#141a2b');
      const toe = foot - 6 + (side ? 2 : sign);
      r(toe, 99 - lift, 13, 5, '#0c1120');
      r(toe + 1, 99 - lift, 10, 2, '#47516a');
      r(toe, 102 - lift, 13, 1, uniform ? '#293249' : '#c1baa4');
    }
  };
  const companionPose = (view, pose, style) => paint(60, 106, ({ r, shape }) => {
    const side = view === 'side', rear = view === 'back', step = strides[pose];
    const seam = style?.shirt ? '#342844' : '#873422', cloth = style?.shirt || '#e8672c', sun = style?.shirt ? '#ffffff55' : '#ff9e48';
    const { hair, curl, skin, number } = style || {
      hair: '#241c29', curl: '#50303a', skin: '#f7ac70', number: '052',
    };
    trousers(r, shape, pose, side, !!style?.shirt);
    const w = side ? 10 : 14;
    shape([[28, 30, 7], [34, 30, w + 2], [51, 30, w], [67, 30, w]], seam);
    shape([[29, 30, 6], [35, 30, w], [53, 30, w - 2], [64, 30, w - 1]], cloth);
    shape([[34, 25, 5], [57, 24, 3]], sun);
    r(30 - w, 61, w * 2, 3, '#a64329');
    r(30 - w, 61, w * 2, 1, '#ffad54');
    for (let n = 0; n < 3; n++) r(33 + n * 2, 58 - n, 5, 1, '#ac4227');
    if (!side && !style?.shirt) {
      if (rear) {
        r(19, 39, 22, 11, '#913a24');
        r(20, 40, 20, 9, '#ffe1a8');
        uniformText(r, 21, 42, number, '#452639');
        r(19, 52, 22, 1, seam);
      } else {
        r(29, 35, 2, 26, seam);
        for (let y = 40; y <= 58; y += 6) r(29, y, 2, 2, '#ffc687');

        r(33, 49, 8, 5, '#cf5225');
        r(33, 49, 8, 1, '#ffbe6c');
      }
    }
    for (const sign of side ? [1] : [-1, 1]) {
      const x = side ? 28 : 30 + sign * 17;
      const hand = x - (side ? step * 11 : sign * 2);
      const y = 58 + (side ? -Math.abs(step) * 3 : sign * step * 4);
      shape([[33, x, 3], [39, x, 5], [y - 3, hand, 4]], seam);
      shape([[34, x, 2], [38, x - 1, 4], [y - 6, hand - 1, 3]], cloth);
      r(x - 3, 36, 3, 6, sun);
      r(hand - 4, y - 6, 8, 4, '#ffb367');
      r(hand - 3, y - 2, 7, 9, '#a7583d');
      r(hand - 3, y - 2, 5, 7, skin);
      r(hand - 4, y - 1, 8, 3, sign < 0 ? '#147b79' : '#e4d9b4');
      r(hand - 2, y + 5, 2, 1, '#c27653');
    }
    if (!side && !rear && !style?.shirt) {
      r(30, 39, 13, 9, '#fbe9bc');
      uniformText(r, 31, 41, number, '#462a31');
    }
    // Tousled fringe, ear, cheek plaster and the knot on the scarf.
    r(25, 22, 10, 10, '#a55a42');
    shape([[5, 30, 8], [11, 30, 11], [23, 30, 10], [29, 31, 6]], '#b66046');
    shape([[8, 31, 8], [13, 31, 9], [23, 31, 8], [27, 31, 5]], skin);
    r(18, 15, 4, 7, '#d78257');
    if (style) {
      const { id } = style;
      const cut = id % 4;
      r(19, 5 + cut, 22, 8 - cut, hair);
      r(21, 3 + cut, 18, 4, hair);
      if (cut === 0) for (let x = 19; x < 40; x += 5) r(x, x % 3, 4, 6, hair);
      if (cut === 1) r(18, 2, 14, 12, hair);
      if (cut === 2) r(21, 6, 18, 4, skin);
      r(22, 5 + cut, 8, 2, curl);
    } else {
      r(20, 6, 21, 7, hair);
    r(18, 4, 16, 7, hair);
    r(23, 1, 13, 6, hair);
    r(32, 3, 8, 6, hair);
    r(37, 7, 6, 4, hair);
    r(17, 8, 5, 6, hair);
    r(22, 5, 9, 2, curl);
    r(27, 3, 6, 2, '#754039');
    r(19, 9, 6, 2, curl);
    }
    if (rear) {
      r(20, 10, 20, 13, hair);
      r(22, 21, 16, 5, hair);
      for (const x of [22, 27, 35]) r(x, 15, 3, 5, curl);
    } else {
      r(21, 11, 4, 5, hair);
      r(24, 11, 5, 3, hair);
      r(32, 10, 3, 4, hair);
      if (side) {
        r(19, 11, 10, 13, hair);
        r(25, 16, 5, 6, '#de8b61');
        r(39, 18, 4, 4, skin);
      }
      for (const x of side ? [35] : [24, 34]) {
        r(x - 1, 15, 5, 2, '#643830');
        r(x, 18, 4, 3, '#fff3cb');
        r(x + 1, 17, 2, 4, '#261d27');
      }
      r(side ? 35 : 28, 24, 6, 1, '#863b36');
      r(side ? 31 : 22, 22, 5, 2, '#ffe6bd');
      if (!side) r(30, 20, 2, 3, '#d57b50');
    }
    if (style) {
      if (style.shirt) {
        r(30-w,58,2*w,6,style.shirt);
        r(30-w,62,2*w,2,seam);
        if (!side && !rear) {
          r(22,38,16,3,'#ffe3a5');
          r(22,43,16,2,'#fff6ce');
        }
        if (style.id % 2) {
          r(18,3,24,7,style.shirt);
          r(17,9,side ? 30 : 26,3,'#ffde86');
        }
      }
      r(23, 29, 15, 4, '#fff0d2');
      r(25, 33, 10, 2, seam);
      if (!rear && style.id % 3 === 0) {
        r(21, 16, 20, 1, '#382e42');
        for (const x of side ? [34] : [23, 33]) {
          r(x, 21, 7, 1, '#382e42');
          r(x, 16, 1, 5, '#382e42');
          r(x + 6, 16, 1, 5, '#382e42');
        }
      }
      if (!rear && style.id % 3 === 1) {
        r(side ? 33 : 24, 23, side ? 7 : 14, 2, hair);
        r(side ? 34 : 26, 26, side ? 5 : 10, 3, hair);
      }
      return;
    }
    const knot = rear ? 39 : side ? 22 : 21;
    r(19, 28, 22, 7, '#126366');
    r(19, 28, 22, 4, '#39d5b7');
    r(21, 28, 13, 1, '#9dffc0');
    r(24, 32, 13, 2, '#209791');
    shape([[31, knot, 3], [39, knot - 2, 3], [47, knot - 2 + step * 3, 2]], '#157f7a');
    r(knot - 3, 32, 5, 5, '#59ebc6');
    r(knot - 4 + step * 3, 44, 4, 2, '#87efcc');
  });
  const officerDetail = (r, view, pose, keyed) => {
    const side = view === 'side', rear = view === 'back';
    const gold = '#edb954', ink = '#131f34', trim = '#8caacf';
    // Crown piping and visor.
    r(21, 2, 16, 1, '#60789f');
    r(20, 7, 20, 2, '#50658a');
    r(21, 8, 18, 1, rear ? ink : gold);
    r(21, 11, 18, 2, ink);
    if (!rear) {
      const badge = side ? 36 : 30;
      r(badge - 3, 3, 6, 4, gold);
      r(badge - 2, 6, 4, 2, '#c88837');
      r(badge - 1, 4, 2, 2, '#fff1ae');
      r(32, 13, 6, 2, '#42262a');
      r(35, 19, 3, 2, '#bb7961');
      if (!side) {
        r(22, 13, 6, 2, '#42262a');
        r(24, 18, 3, 1, '#f3bc90');
        r(22, 21, 2, 4, '#ac674e');
        r(27, 25, 6, 2, '#9c5746');
      }
    }
    if (side) {
      r(20, 11, 6, 12, '#281f27');
      r(27, 16, 3, 4, ink);
      r(31, 21, 8, 2, '#4a2f28');
      r(19, 32, 19, 2, trim);
      r(25, 36, 8, 8, ink);
      r(26, 37, 6, 4, gold);
      r(28, 40, 2, 3, gold);
      r(34, 46, 9, 1, trim);
      r(49, 43, 2, 5, '#637795');
      r(20, 54, 8, 12, ink);
      r(21, 56, 6, 2, '#527094');
      r(31, 62, 5, 6, '#111929');
    } else {
      for (const x of [13, 36]) {
        r(x, 32, 11, 3, ink);
        r(x, 32, 11, 1, trim);
        r(x + 4, 33, 2, 2, gold);
      }
      r(16, 59, 28, 3, DARK);
      r(16, 62, 28, 2, '#141f36');
      r(17, 64, 26, 1, '#586a84');
      for (const x of [17, 36]) {
        r(x, 60, 7, 9, ink);
        r(x + 1, 61, 5, 2, '#455570');
        r(x + 3, 64, 1, 1, '#adb9cb');
      }
      if (rear) {
        r(20, 27, 20, 4, DARK);
        r(17, 36, 26, 13, ink);
        uniformText(r, 18, 40, 'POLICE', '#e0ecff');
        r(18, 48, 24, 2, trim);
        r(20, 54, 20, 2, '#253856');
        r(9, 57, 6, 7, SHADE);
        r(10 + strides[pose], 60, 3, 18, '#141c2d');
      } else {
        r(20, 43, 8, 10, DARK);
        r(21, 44, 6, 6, '#536f98');
        r(20, 44, 8, 2, trim);
        r(22, 39, 6, 2, '#e1d5ae');
        for (const y of [44, 50, 56]) r(29, y, 2, 2, trim);
        r(34, 37, 8, 5, gold);
        r(36, 42, 4, 2, gold);
        r(37, 38, 2, 3, '#ffefac');
        r(27, 63, 6, 5, gold);
        r(28, 64, 4, 3, ink);
        r(8, 38, 8, 7, CAP);
        r(10, 40, 4, 3, gold);
        r(34, 46, 6, 1, '#fffdf5');
        r(9, 54, 4, 2, trim);
      }
    }
    // Shoulder radio and coiled lead.
    const rx = side ? 18 : rear ? 43 : 14;
    r(rx + 1, 26, 2, 12, ink);
    r(rx, 36, 6, 10, '#101828');
    r(rx + 1, 37, 4, 2, '#65c9b0');
    for (const y of [41, 43]) r(rx + 1, y, 4, 1, '#5f738f');
    for (let y = 46; y < 60; y++) r(rx + 2 + (y % 2), y, 2, 1, ink);
    if (keyed) {
      const x = (side ? 19 : rear ? 20 : 37) + strides[pose];
      r(x, 66, 7, 6, '#ffd76a');
      r(x + 1, 67, 5, 4, '#594d43');
      for (const [offset, h] of [[-1, 8], [3, 12], [7, 7]]) {
        r(x + offset, 71, 2, h, '#ffd76a');
        r(x + offset, 69 + h, 4, 2, '#ffca47');
        r(x + offset, 72, 1, 3, '#fffdf5');
      }
    }
  };
  const poses = (draw) => Object.fromEntries(['front', 'back', 'side'].map((view) =>
    [view, strides.map((_, pose) => draw(view, pose))]));
  const officer = (keyed) => poses((view, pose) => paint(60, 106, ({ ctx, r, shape }) => {
    trousers(r, shape, pose, view === 'side', true);
    ctx.drawImage(officerCoat[view].canvas, 0, 0);
    officerDetail(r, view, pose, keyed);
  }));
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

  const morningSky = paint(1024, 160, ({ r }) => {
    for (let y = 0; y < 160; y++) {
      const k = y / 160;
      r(0, y, 1024, 1, 'rgb(' + (68 + k * 179) + ',' + (146 + k * 85) + ',' + (214 - k * 22) + ')');
    }
    for (let y = -18; y <= 18; y++) {
      const w = Math.round(Math.sqrt(324 - y * y));
      r(230 - w, 90 + y, w * 2, 1, '#fff8cc');
    }
    for (const [x,y] of [[20,85],[306,104],[570,74],[713,112],[875,65]]) {
      r(x, y, 115, 4, '#ffefd9');
      r(x + 17, y - 5, 62, 5, '#fff8eb');
      r(x + 40, y - 9, 28, 4, '#fff8eb');
    }
  });
  const buddy = [0, 1].map((step) => paint(32, 56, ({ r }) => {
    for (const x of [8, 17]) {
      const lift = (x === 8) === !!step ? 2 : 0;
      r(x, 33, 7, 20 - lift, '#934229');
      r(x, 36, 4, 14 - lift, '#e97739');
      r(x - 1, 51 - lift, 9, 5, '#162239');
      r(x - 1, 54 - lift, 9, 1, '#a0b0bd');
    }
    r(5, 17, 22, 17, '#b44c27');
    r(8, 16, 16, 19, '#ff9344');
    r(15, 20, 2, 15, '#ba552b');
    r(18, 21, 5, 4, '#fff1ca');
    for (const x of [3, 24]) {
      r(x, 20, 5, 11, '#ed7336');
      r(x, 31, 5, 6, '#df9866');
    }
    r(9, 4, 14, 12, '#bd734f');
    r(10, 5, 12, 10, '#ffbf84');
    r(8, 2, 16, 5, '#302333');
    r(10, 0, 11, 4, '#302333');
    r(10, 2, 7, 1, '#61414a');
    for (const x of [12, 18]) r(x, 9, 2, 3, '#241e2e');
    r(14, 14, 4, 1, '#a14f3c');
    r(9, 16, 14, 3, '#40d9b3');
    r(10, 16, 12, 1, '#9dffc0');
    r(10, 19, 3, 7, '#269e90');
  }));
  const inmate = buddy.map((frame) => paint(32, 56, ({ r, ctx }) => {
    ctx.drawImage(frame.canvas, 0, 0);
    r(9, 16, 14, 3, '#b44c27');
    r(10, 19, 3, 7, '#ff9344');
  }));
  const eating = [0, 1].map((bite) =>
    paint(32, 56, ({ r, ctx }) => {
      ctx.drawImage(inmate[0].canvas, 0, 0);
      // A steel tray with rice, greens and a spoon.
      r(2, 30, 28, 5, '#48576a');
      r(2, 30, 28, 2, '#c7d9dc');
      r(6, 27, 9, 3, '#fff5da');
      r(8, 25, 5, 2, '#fff5da');
      r(17, 27, 5, 3, '#80b953');
      r(22, 28, 4, 2, '#df5630');
      r(4, 32, 5, 4, '#e59d6e');
      r(23, 32, 5, 4, '#e59d6e');
      if (bite) {
        r(22, 20, 5, 8, '#ffad74');
        for (let j = 0; j < 8; j++) r(16 + j, 14 + j, 2, 2, '#c3dbe2');
        r(14, 13, 5, 2, '#fff5da');
      }
    }));
  const makeMeal = (style) => [0, 1].map((bite) => paint(60, 106, ({ ctx, r }) => {
    ctx.drawImage(companionPose('front', 0, style).canvas, 0, 0);
    r(9, 55, 42, 6, '#536780');
    r(8, 54, 44, 3, '#d3e7f5');
    r(13, 50, 13, 4, '#fff3d6');
    r(16, 48, 8, 2, '#fff3d6');
    r(28, 50, 8, 4, '#80b953');
    r(38, 51, 8, 3, '#df5630');
    for (const x of [11, 42]) r(x, 57, 7, 5, '#ffae70');
    if (bite) {
      for (let j = 0; j < 14; j++) r(30 + j, 24 + j, 2, 2, '#dbe5ed');
      r(28, 23, 6, 3, '#fff3d6');
      r(41, 35, 7, 8, '#f7ac70');
      r(41, 43, 8, 10, '#e8672c');
    }
  }));
  const makeHead = (style) => paint(26, 18, ({ r }) => {
    r(0, 13, 26, 5, '#aaa99e');
    r(1, 11, 24, 5, '#e3dcc4');
    r(5, 2, 16, 12, style?.hair || '#302333');
    r(7, 0, 12, 4, style?.curl || '#503744');
    r(7, 4, 13, 10, '#c27854');
    r(8, 4, 12, 8, style?.skin || '#ffbc83');
    r(9, 7, 3, 1, '#392935');
    r(16, 7, 3, 1, '#392935');
    r(13, 10, 3, 1, '#b26a4c');
  });
  const sleepingHead = makeHead(), companionMeal = makeMeal();
  const residents = new Map();
  function resident(id) {
    if (!residents.has(id)) {
      const [hair, curl] = [['#292336','#634650'], ['#663733','#ad6040'],
        ['#797483','#ded7c6'], ['#382532','#754238'], ['#191a2b','#43435b']][id % 5];
      const skin = ['#efaa75', '#c67b53', '#ffd59d', '#db9560', '#ab6248', '#f6bb88', '#c88257'][id % 7];
      const style = { id, hair, curl, skin, number: String(101 + id) };
      residents.set(id, {
        body: poses((view, pose) => companionPose(view, pose, style)),
        meal: makeMeal(style), head: makeHead(style),
      });
    }
    return residents.get(id);
  }
  const covers = ['#df7137', '#47c6ab', '#648888', '#557777'].map((trim) =>
    paint(30, 14, ({ r }) => {
      r(0, 7, 30, 7, '#284856');
      r(2, 4, 26, 8, '#39636b');
      r(4, 2, 22, 7, '#528080');
      r(7, 0, 16, 6, trim);
      r(5, 6, 20, 2, '#86aaa0');
      r(21, 8, 2, 4, '#2d525b');
    }));
  const sleepMark = paint(9, 9, ({ r }) => {
    r(0, 0, 9, 2, '#bbebff');
    r(0, 7, 9, 2, '#bbebff');
    for (let i = 0; i < 6; i++) r(6 - i, 2 + i, 2, 1, '#bbebff');
  });
  const furniture = {
    toilet: [0, 1, 2].map((flow) => paint(36, 46, ({ r }) => {
      // Enamel tank, chrome lever and a recessed porcelain bowl.
      r(4, 1, 28, 24, '#45566b');
      r(6, 3, 24, 19, '#a7bccc');
      r(7, 4, 20, 16, '#d8e4e5');
      r(3, 0, 30, 4, '#8295a6');
      r(4, 0, 28, 2, '#f0f6eb');
      r(8, 6, 7, 3, '#5d6c80');
      r(8, 6, 6, 1, '#fffdf5');
      r(9, 31, 18, 14, '#768da3');
      r(12, 34, 10, 10, '#b4c7cc');
      r(7, 43, 22, 3, '#94aabb');
      r(4, 23, 28, 10, '#73899a');
      r(7, 30, 22, 6, '#a4b9c6');
      r(4, 25, 24, 7, '#cadade');
      r(2, 19, 32, 9, '#8296a8');
      r(1, 19, 34, 6, '#e6eeee');
      r(5, 16, 26, 11, '#f3f5eb');
      r(7, 18, 22, 6, '#435972');
      r(10, 20, 16, 4, flow ? '#6accef' : '#829fae');
      if (flow) {
        r(9 + flow * 3, 20, 7, 1, '#fffdf5');
        r(20 - flow * 2, 22, 6, 1, '#e7ffff');
      }
    })),
    sink: [0, 1, 2].map((flow) => paint(38, 56, ({ r }) => {
      r(5, 0, 28, 25, '#405069');
      r(6, 1, 26, 23, '#b3c5ce');
      r(8, 3, 22, 19, '#63849a');
      for (let n = 0; n < 12; n++) {
        r(10 + n, 14 - n, 3, 1, '#c5e4ed');
        r(14 + n, 15 - n, 1, 1, '#98bbd0');
      }
      r(15, 37, 8, 19, '#536777');
      r(16, 38, 3, 18, '#aec0cf');
      r(5, 32, 28, 9, '#8297a8');
      r(9, 39, 20, 4, '#b6ccd6');
      r(2, 28, 34, 10, '#dce8e9');
      r(0, 28, 38, 6, '#fff9e9');
      r(5, 29, 28, 4, '#7c9baa');
      r(16, 22, 5, 8, '#3b5266');
      r(17, 21, 7, 3, '#c2d4da');
      r(21, 23, 3, 2, '#96a8bc');
      r(8, 26, 5, 3, '#da7257');
      r(26, 26, 5, 3, '#499ed5');
      if (flow) {
        r(21, 25, 3, 7, '#68dbfa');
        r(22, 24 + flow, 1, 5, '#fffdf5');
        r(16 + flow, 31, 9, 1, '#d9ffff');
      }
    })),
    cabinet: [false, true].map((open) => paint(48, 36, ({ r }) => {
      r(10, 0, 36, 36, '#192735');
      r(11, 1, 34, 33, '#637a8e');
      r(11, 1, 34, 2, '#b4c7d1');
      r(14, 4, 28, 27, '#243446');
      if (open) {
        r(0, 1, 12, 34, '#567086');
        r(2, 3, 7, 30, '#334a62');
        r(14, 16, 28, 2, '#9aaec1');
        r(16, 8, 16, 8, '#cad6cd');
        r(16, 11, 16, 2, '#7b999c');
        r(29, 22, 8, 9, '#b56a42');
        r(31, 20, 4, 2, '#e6ce96');
      } else {
        r(15, 5, 26, 25, '#53728a');
        for (const y of [8, 11, 14]) r(20, y, 16, 2, '#283e54');
        r(34, 19, 4, 8, '#24354a');
        r(34, 19, 3, 6, '#ffcb79');
        r(17, 21, 12, 5, '#cddbd6');
        r(19, 23, 8, 1, '#65778a');
      }
    })),
  };
  // A divided steel tray. Each bite clears another part of the meal.
  const meal = [0, 1, 2, 3].map((bite) => paint(76, 42, ({ r }) => {
    r(2, 4, 72, 37, '#28394e');
    r(0, 2, 76, 36, '#8ca2b4');
    r(2, 0, 72, 37, '#d5e6ed');
    r(3, 2, 70, 34, '#8ca5b6');
    for (const [x, y, w, h] of [[5, 4, 19, 10], [26, 4, 19, 10], [5, 16, 40, 18], [47, 4, 24, 30]]) {
      r(x, y, w, h, '#4b6479');
      r(x + 1, y + 2, w - 2, h - 2, '#718da1');
      r(x, y + h, w, 1, '#eefbff');
    }
    if (bite < 3) {
      r(49, 7 + bite * 4, 20, 25 - bite * 4, '#a15425');
      r(50, 8 + bite * 4, 18, 22 - bite * 4, '#e49844');
      r(53, 20, 5, 4, '#fff1b1');
      r(62, 24, 4, 3, '#598638');
      r(58, 17, 5, 2, '#8aad43');
      r(9, 21, 31 - bite * 10, 10, '#d9ceb1');
      r(11, 18, 27 - bite * 10, 11, '#fff9e8');
      for (let x = 12; x < 36 - bite * 10; x += 5) r(x, 22 + x % 4, 2, 1, '#cfc8b6');
    }
    if (bite < 2) {
      r(7, 6, 14, 7, '#659d37');
      r(9, 5, 5, 4, '#b2da53');
      r(29, 6, 14, 7, '#c94825');
      r(32, 7, 7, 2, '#ff9f50');
    }
    if (!bite) {
      r(21, 19, 15, 9, '#fffdf5');
      r(24, 17, 10, 12, '#fffdf5');
      r(26, 20, 7, 6, '#ffc136');
    }
  }));
  const downGuard = paint(64, 20, ({ r }) => {
    r(1, 17, 62, 3, '#13182b');
    r(5, 7, 13, 10, '#c18460');
    r(5, 7, 12, 7, '#f0b185');
    r(8, 10, 3, 1, '#352338');
    r(14, 10, 3, 1, '#352338');
    r(1, 3, 13, 6, '#263b64');
    r(3, 6, 14, 2, '#101a36');
    r(6, 4, 3, 2, '#ffd76a');
    r(18, 5, 20, 12, '#426091');
    r(18, 5, 15, 3, '#6784ac');
    r(35, 6, 4, 11, '#131d35');
    r(39, 7, 18, 10, '#2b3e65');
    r(39, 11, 18, 2, '#17233c');
    r(55, 5, 7, 13, '#10192c');
    r(56, 5, 6, 2, '#52637e');
    r(20, 12, 12, 5, '#294673');
    r(30, 13, 5, 4, '#dd9c78');
  });
  const companionPortrait = paint(80, 80, ({ ctx }) => {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(companionPose('front', 0).canvas, 10, 0, 40, 40, 0, 0, 80, 80);
  });
  const roomWall = (kind) => paint(64, 64, ({ r }) => {
    r(0, 0, 64, 64, '#ffdda1');
    for (let x = 0; x < 64; x += 8) {
      r(x, 0, 2, 64, '#f5cb8f');
      for (let y = 6; y < 44; y += 10) r(x + 4, y, 2, 2, '#eab780');
    }
    r(0, 44, 64, 20, '#955040');
    for (let x = 0; x < 64; x += 8) r(x, 46, 7, 16, '#b76c4f');
    for (const y of [0, 43, 61]) r(0, y, 64, 3, '#713a37');
    if (kind === 'window') {
      r(5, 6, 54, 36, '#643741');
      r(8, 8, 48, 32, '#83cef2');
      r(8, 24, 48, 15, '#ffdeaa');
      r(35, 15, 9, 9, '#fffdf5');
      for (let x = 8; x < 56; x += 4) {
        const y = 26 + Math.round(Math.sin(x / 5) * 4);
        r(x, y, 4, 40 - y, '#579989');
        r(x, y + 6, 4, 34 - y, '#296572');
      }
      r(30, 7, 3, 33, '#fff3d4');
      r(8, 20, 48, 2, '#fff3d4');
      r(3, 40, 58, 3, '#ffefd2');
      for (const x of [3, 50]) {
        r(x, 4, 11, 39, '#ba5048');
        r(x + 3, 4, 4, 38, '#ed8060');
        r(x, 28, 11, 3, '#ffcf67');
      }
    } else if (kind === 'books') {
      r(2, 4, 60, 60, '#703737');
      for (let y = 19; y < 64; y += 14) {
        for (let x = 6; x < 58; x += 5) {
          const h = 7 + (x + y) % 6;
          r(x, y - h, 4, h, ['#cf5541','#69a490','#efb354','#49738c'][(x + y) % 4]);
          r(x, y - 4, 4, 1, '#ffe2a2');
        }
        r(4, y, 56, 2, '#d98554');
      }
    }
  });
  const wood = (color, seam) => paint(64, 64, ({ r }) => {
    r(0, 0, 64, 64, color);
    for (let y = 0; y < 64; y += 8) {
      r(0, y, 64, 1, seam);
      r(y * 3 % 64, y, 1, 8, seam);
      r(y * 7 % 49, y + 3, 13, 1, seam);
    }
  });
  const room = {
    wall: roomWall(), window: roomWall('window'), books: roomWall('books'),
    floor: wood('#db8d53', '#b46a43'), ceiling: wood('#ffebc0', '#f4d6a5'),
    rug: paint(64, 64, ({ r }) => {
      r(0, 0, 64, 64, '#a33e43');
      for (const [size, color] of [[29,'#ffc079'],[26,'#bf5044'],[18,'#f7aa62'],[13,'#277474'],[6,'#ffda87']])
        for (let y = -size; y <= size; y++) {
          const w = size - Math.abs(y);
          r(32 - w, 32 + y, w * 2, 1, color);
        }
    }),
    side: {}, top: {},
    cake: [false, true].map(lit => paint(42, 36, ({ r }) => {
      r(0, 32, 42, 4, '#badade');
      r(4, 17, 34, 15, '#ffac82');
      r(4, 25, 34, 3, '#cf3d51');
      r(4, 16, 34, 6, '#fffce6');
      for (const x of [10, 20, 30]) {
        r(x, 8, 3, 9, '#55b9cb');
        r(x - 4, 15, 4, 4, '#ed4055');
        if (lit) {
          r(x - 1, 3, 5, 5, '#ffb347');
          r(x + 1, 0, 1, 7, '#fffdf5');
        }
      }
    })),
    jiwoo: paint(38, 68, ({ r, shape }) => {
      for (const x of [11, 22]) {
        r(x, 47, 6, 18, '#fff1c8');
        r(x - 1, 62, 8, 6, '#a73952');
      }
      shape([[25,19,6],[32,19,9],[51,19,14]], '#de4760');
      r(6, 48, 26, 3, '#ffae8c');
      r(10, 36, 18, 3, '#ffce89');
      r(4, 7, 30, 25, '#502634');
      r(8, 2, 22, 14, '#502634');
      r(8, 11, 22, 15, '#ffc08d');
      r(12, 24, 14, 5, '#ffc08d');
      for (const x of [9, 14, 23]) r(x, 8, 5, 6, '#502634');
      for (const x of [12, 23]) {
        r(x, 16, 3, 4, '#372237');
        r(x, 16, 1, 1, '#fffdf5');
        r(x - 1, 21, 5, 2, '#f6836a');
      }
      r(17, 23, 5, 2, '#a73343');
      r(24, 4, 9, 4, '#ffce52');
      for (const x of [5, 26]) {
        r(x, 32, 7, 12, '#fa7180');
        r(x, 40, 7, 6, '#ffbd89');
      }
    }),
  };
  for (const c of 'bct') {
    room.top[c] = c === 'b' ? wood('#439b93','#378880') : wood('#c06e41','#994836');
    room.side[c] = paint(64, 32, ({ r }) => {
      r(0, 0, 64, 32, c === 'b' ? '#235866' : '#713939');
      if (c === 'b') {
        r(1, 0, 62, 15, '#52b5a4');
        r(1, 16, 62, 12, '#328884');
      } else for (const y of [2, 17]) {
        r(3, y, 58, 13, '#b35936');
        r(25, y + 4, 14, 3, '#ffcb72');
      }
    });
  }
  room.door = paint(64, 64, ({ r, ctx }) => {
    ctx.drawImage(room.wall.canvas, 0, 0);
    r(9, 3, 46, 61, '#603236');
    r(12, 6, 40, 58, '#ad3536');
    r(17, 10, 30, 23, '#763039');
    r(19, 12, 26, 19, '#97dfed');
    r(31, 11, 2, 21, '#fff1d2');
    r(18, 21, 28, 2, '#fff1d2');
    for (const x of [17, 33]) {
      r(x, 37, 13, 23, '#832632');
      r(x + 1, 38, 11, 20, '#cf4938');
    }
    r(45, 35, 5, 8, '#773232');
    r(40, 36, 10, 3, '#ffd76a');
    r(8, 62, 48, 2, '#edbc84');
  });
  room.grass = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#80bb56');
    specks(125, '#65a455');
    specks(95, '#a6cf61');
    for (let i = 0; i < 12; i++) {
      const x = rnd(60), y = rnd(60);
      r(x, y, 1, 4, '#478f53');
      r(x + 1, y + 2, 1, 2, '#478f53');
    }
  });
  room.path = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#759454');
    for (let i = 0; i < 3; i++) {
      const y = i * 21;
      r(4, y + 2, 56, 19, '#998369');
      r(3, y + 1, 56, 17, '#e8c28f');
      r(6, y, 50, 2, '#ffdfa9');
      specks(16, '#cba879', 6, y + 3, 50, 12);
    }
  });
  room.hedge = paint(64, 64, ({ r, specks }) => {
    r(0, 0, 64, 64, '#3c875f');
    specks(340, '#65a64e');
    specks(100, '#93c954');
    for (const y of [36, 55]) r(0, y, 64, 5, '#985339');
    for (let x = 0; x < 64; x += 8) {
      r(x, 32, 6, 32, '#f5cc89');
      r(x + 1, 30, 4, 3, '#ffe2a1');
      r(x, 37, 2, 2, '#a8754d');
    }
  });
  room.tree = paint(68, 90, ({ r, shape, specks }) => {
    r(28, 36, 12, 54, '#743f35');
    r(30, 52, 4, 36, '#ab6138');
    shape([[2, 33, 9], [14, 34, 23], [40, 34, 33], [52, 34, 28], [62, 34, 12]], '#226754', 2);
    shape([[1, 31, 9], [13, 32, 22], [37, 32, 29], [49, 30, 19]], '#52a44d', 2);
    specks(105, '#91c94b', 14, 12, 34, 28);
    for (const [x,y] of [[14,31],[25,14],[38,38],[46,22],[21,45],[53,42]]) {
      r(x, y, 6, 6, '#d43b37');
      r(x + 1, y, 2, 2, '#ffb347');
      r(x + 3, y - 3, 2, 3, '#684734');
    }
  });
  room.flowers = paint(56, 28, ({ r }) => {
    for (let x = 4; x < 54; x += 7) {
      const y = 4 + rnd(11);
      r(x, y, 2, 28 - y, '#337b43');
      r(x - 3, y + 8, 4, 3, '#489b45');
      const color = ['#ff6570','#fff4da','#ffa731'][x % 3];
      r(x - 3, y - 1, 8, 4, color);
      r(x - 1, y - 3, 4, 8, color);
      r(x, y, 2, 2, '#ffe676');
    }
  });
  room.gate = paint(64, 64, ({ ctx, r }) => {
    ctx.drawImage(room.hedge.canvas, 0, 0);
    for (let x = 4; x < 62; x += 7) {
      const y = 20 + Math.round(Math.abs(30 - x) / 4);
      r(x, y, 7, 64 - y, '#673937');
      r(x, y, 6, 62 - y, '#b84734');
    }
    for (const y of [29, 54]) r(3, y, 58, 4, '#82372d');
    for (const x of [0, 58]) {
      r(x, 13, 6, 51, '#ffeac0');
      r(x, 10, 6, 6, '#ffb347');
    }
    r(22, 35, 20, 17, '#ffe5ac');
    r(30, 39, 4, 10, '#673937');
    for (let i = 0; i < 6; i++) r(31 - i, 37 + i, 2 + i * 2, 1, '#673937');
  });
  room.paving = paint(64, 64, ({r, specks}) => {
    r(0, 0, 64, 64, '#b78e72');
    for (let y = 0; y < 64; y += 16)
      for (let x = -(y % 32); x < 64; x += 32) {
        r(x, y, 31, 15, '#e5bc91');
        r(x, y, 31, 2, '#f3d2a7');
        specks(6, '#d4a783', x, y, 29, 12);
      }
  });
  room.bread = paint(32, 24, ({ r, shape }) => {
    shape([[3,16,7],[9,16,15],[18,16,14],[22,16,10]], '#ae532d');
    shape([[3,16,7],[8,16,14],[15,16,13],[18,16,10]], '#ffaf43');
    for (const x of [7, 14, 21]) for (let i = 0; i < 7; i++) r(x + (i >> 1), 4 + i, 3, 1, '#ffe5a3');
  });
  room.bouquet = paint(32, 32, ({ r, ctx }) => {
    r(11, 17, 10, 15, '#205873');
    r(9, 18, 14, 9, '#3295a1');
    ctx.drawImage(room.flowers.canvas, 0, 1, 32, 18);
  });
  room.fronts = ['#bb4834', '#298278', '#44698a'].map((color, kind) =>
    paint(64, 64, ({ ctx, r }) => {
      ctx.drawImage(room.window.canvas, 0, 0);
      r(0, 0, 64, 16, color);
      for (let x = 0; x < 64; x += 8) {
        r(x, 3, 7, 2, '#ffffff50');
        r(x, 13, 8, 6, x % 16 ? '#fff2cc' : color);
      }
      if (kind === 2) return;
      r(5, 19, 54, 25, '#573643');
      r(8, 21, 48, 21, '#ffdc94');
      for (const x of [9, 32]) ctx.drawImage(kind ? room.bouquet.canvas : room.bread.canvas, x, 23, 22, 18);
      r(1, 43, 62, 4, '#fff3da');
      r(2, 47, 60, 17, color);
      r(7, 50, 50, 11, '#ffe6bd');
      r(9, 52, 46, 7, color);
    }));
  room.basin = paint(64, 32, ({ r }) => {
    r(0, 0, 64, 32, '#617d91');
    for (let x = 0; x < 64; x += 16) r(x, 5, 15, 22, '#99adb6');
    r(0, 0, 64, 5, '#e1d8bf');
  });
  room.pool = paint(64, 64, ({r, specks}) => {
    r(0, 0, 64, 64, '#37bdd1');
    specks(75, '#c2f6ed');
  });
  room.fountain = [0, 1, 2].map(frame => paint(64, 68, ({r}) => {
    r(25, 28, 14, 40, '#52738b');
    r(28, 28, 7, 40, '#bdd6da');
    r(16, 28, 32, 7, '#7d97a5');
    r(12, 24, 40, 5, '#fff2cf');
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 20; i++) {
        const y = 5 + Math.round((i - 9) ** 2 / 5);
        r(30 + i * sign, y, 4, 5, '#65dceb');
        if ((i + frame) % 3 === 0) r(31 + i * sign, y, 2, 2, '#fffdf5');
      }
      for (let i = 0; i < 39; i++) {
        const x = 30 + sign * (19 + Math.round(Math.sqrt(i) * 1.5));
        r(x, 26 + i, 4, 2, '#4bcddd');
        if ((i + frame * 2) % 7 < 3) r(x + 1, 26 + i, 2, 1, '#fffdf5');
      }
    }
  }));
  room.stairs = [1, 2].map(floor => paint(64, 64, ({r, ctx}) => {
    ctx.drawImage(room.wall.canvas, 0, 0);
    r(2, 2, 60, 62, '#693742');
    r(5, 5, 54, 59, '#332339');
    for (let i = 0; i < 8; i++) {
      const w = 12 + 2 * i, y = 24 + i * 5;
      r(32 - w, y, w * 2, 5, floor === 1 ? '#ba6943' : '#754550');
      r(32 - w, y, w * 2, 2, '#ffd48c');
      r(32 - w / 2, y, w, 5, i % 2 ? '#9e3540' : '#b54a49');
      for (const x of [31 - w, 30 + w]) r(x, y - 8, 3, 10, '#f2ae58');
    }
    r(21, 5, 22, 17, '#226466');
    const sign = floor === 1 ? 1 : -1;
    for (let i = 0; i < 7; i++) r(31 - i, 13 + sign * (i - 6), 2 + i * 2, 1, '#ffd76a');
    r(30, floor === 1 ? 13 : 8, 4, 6, '#ffd76a');
  }));
  room.carpet = wood('#6475a9', '#596797');
  room.tiles = paint(64, 64, ({r}) => {
    for (let x = 0; x < 64; x += 16) for (let y = 0; y < 64; y += 16)
      r(x, y, 16, 16, (x + y) % 32 ? '#f9deb6' : '#589899');
  });
  room.runner = paint(64, 64, ({r}) => {
    r(0, 0, 64, 64, '#963843');
    for (const y of [2, 8, 54, 60]) r(0, y, 64, 2, '#ebbc67');
    for (let i = 0; i < 20; i++) {
      const w = 20 - i;
      for (const y of [32 + i, 32 - i]) r(32 - w, y, w * 2, 1, i < 12 ? '#bd634b' : '#fdc96c');
    }
  });
  room.blanket = paint(64, 64, ({r}) => {
    r(0, 0, 64, 64, '#945f9b');
    r(3, 2, 58, 20, '#fff0d6');
    r(0, 22, 64, 6, '#e79aad');
    for (let x = 6; x < 64; x += 16) for (let y = 32; y < 64; y += 16) {
      r(x, y, 2, 8, '#ffc372');
      r(x - 3, y + 3, 8, 2, '#ffc372');
    }
  });
  room.screens = ['sky', 'fish', 'game', 'film'].map(kind => paint(64, 64, ({r, ctx}) => {
    ctx.drawImage(room.wall.canvas, 0, 0);
    r(0, 4, 64, 54, '#392940');
    r(2, 6, 60, 49, kind === 'fish' ? '#166287' : '#192747');
    for (let i = 0; i < 45; i++) r(4 + rnd(54), 8 + rnd(42), 1, 1, '#fffdf5');
    if (kind === 'fish') {
      for (let x = 4; x < 60; x += 4) {
        const h = rnd(17);
        r(x, 54 - h, 3, h, '#3dc496');
      }
      for (const [x, y] of [[9, 14], [37, 19], [19, 33]]) {
        r(x, y, 13, 7, '#ff9950');
        r(x + 4, y, 3, 7, '#ffefba');
        r(x + 10, y + 1, 2, 2, '#2f233b');
        r(x - 4, y - 1, 4, 9, '#ffa63d');
      }
    } else if (kind === 'game') {
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++)
        r(6 + 9 * i, 10 + j * 5, 8, 4, ['#ee5961','#ffb347','#9dffc0','#7fe9ff'][j]);
      r(24, 48, 18, 3, '#fffdf5');
      r(36, 37, 3, 3, '#ffd76a');
    } else {
      r(38, 12, 14, 14, '#ffd76a');
      r(35, 10, 13, 12, '#192747');
      for (let x = 3; x < 61; x += 4) {
        const h = 5 + rnd(14);
        r(x, 55 - h, 4, h, '#101c37');
        r(x, 57 - h, 2, 2, '#ffb347');
      }
      if (kind === 'film') for (const x of [1, 52]) {
        r(x, 5, 11, 51, '#ad3249');
        r(x + 3, 5, 4, 51, '#e35d52');
        r(x, 36, 11, 4, '#ffb347');
      }
    }
  }));
  room.piano = paint(80, 36, ({r}) => {
    r(0, 2, 80, 34, '#472a39');
    r(3, 5, 74, 14, '#271d2d');
    r(26, 0, 28, 16, '#ffefcc');
    for (const y of [3, 7, 11]) r(29, y, 22, 1, '#744744');
    for (let i = 0; i < 18; i++) {
      r(4 + i * 4, 21, 3, 12, '#fff5db');
      if (![2,6].includes(i % 7)) r(6 + i * 4, 21, 2, 7, '#131426');
    }
  });
  // A continuous facade, projected one column at a time onto the garden wall.
  room.mansion = paint(832, 192, ({r, ctx}) => {
    const stone = '#ffebc0', shade = '#bc8461', gold = '#f6b94d', slate = '#263653';
    const column = (x, y, h, w) => {
      r(x-w/2, y, w, h, shade);
      r(x-w/2+2, y, w-4, h, stone);
      r(x-2, y, 3, h, '#fffbe7');
      for (const a of [y, y+h-7]) {
        r(x-w/2-3, a, w+6, 7, '#ddb17b');
        r(x-w/2-4, a+1, w+8, 3, '#fff7cf');
      }
    };
    const pane = (x, y, w, h) => {
      r(x-w/2-5,y-3,w+10,h+7,shade);
      r(x-w/2-3,y-5,w+6,h+7,stone);
      r(x-w/2,y,w,h,slate);
      for (const a of [-1,1]) {
        r(x+(a<0 ? -w/2+2 : 1),y+2,w/2-3,h-4,'#5397b5');
        r(x+(a<0 ? -w/2+2 : 1),y+h/2,w/2-3,h/2-2,'#ffcc75');
      }
      r(x-w/2,y+h/2,w,2,stone);
      r(x-1,y,2,h,stone);
      r(x-w/2-6,y+h,w+12,4,'#fff2c9');
    };
    const roof = (x, w, y, h) => {
      for (let j = 0; j < h; j++) {
        const a = Math.round(w * (0.56 + 0.44*j/h));
        r(x-a,y+j,a*2,1,j % 5 ? slate : '#415778');
      }
      r(x-w,y+h,w*2,5,'#533f4a');
      r(x-w,y+h+4,w*2,3,gold);
    };
    r(0,65,832,127,'#e7af78');
    for (let y=69; y<192; y+=8) r(0,y,832,1,'#d49869');
    roof(416,416,29,35);
    for (const x of [96,736]) {
      r(x-79,48,158,144,'#f5d29b');
      roof(x,91,10,39);
      for (const a of [-67,67]) column(x+a,56,132,12);
    }
    for (const x of [64,128,220,278,554,612,704,768]) {
      for (const y of [80,142]) pane(x,y,28,34);
      r(x-20,175,40,7,'#468960');
      for(let i=-16;i<19;i+=7) r(x+i,174,4,4,'#ed5260');
    }
    for(const y of [122,185]) {
      r(0,y,832,7,shade);
      r(0,y,832,4,stone);
    }
    r(312,61,208,124,'#87514c');
    for(const x of [352,480]) pane(x,142,25,32);
    for(const x of [352,416,480]) pane(x,78,33,36);
    ctx.drawImage(room.door.canvas, 384,128);
    for(const x of [319,380,452,513]) column(x,61,125,16);
    for(let x=306;x<530;x+=8) column(x,105,21,5);
    r(300,103,232,5,gold);
    r(300,125,232,7,stone);
    for(let j=0;j<57;j++) {
      r(416-2*j,3+j,4*j,1,slate);
      if(j>8) r(432-2*j,3+j,4*j-32,1,stone);
      if(j>15) r(446-2*j,3+j,4*j-60,1,'#af654c');
    }
    r(300,59,232,7,stone);
    r(404,30,24,24,gold);
    r(407,33,18,18,slate);
    r(415,35,2,9,stone);
    r(415,42,7,2,stone);
    for (const x of [390,442]) r(x-3,145,6,10,'#ffd76a');
  });
  room.openDrawer = paint(64,32,({r,ctx})=>{
    ctx.drawImage(room.side.c.canvas,0,0);
    r(2,1,60,14,'#402237');
    r(12,6,16,7,'#fff0cb');
    r(32,4,22,10,'#579ea2');
    r(0,11,64,8,'#d88044');
    r(24,12,16,3,'#ffcd68');
  });
  room.lantern = paint(22,78,({r})=>{
    r(9,20,4,58,'#24354b');
    r(5,71,12,7,'#323746');
    r(3,8,16,22,'#27354a');
    r(5,10,12,17,'#ffb347');
    r(7,12,8,12,'#fffdf5');
    r(1,6,20,4,'#3c4559');
    r(6,3,10,4,'#384455');
    r(9,0,4,3,'#ffb347');
  });
  const sleepingDog = paint(52, 22, ({ r, shape }) => {
    shape([[3,31,7],[8,31,16],[18,30,20],[21,29,17]], '#563435');
    r(17, 11, 26, 8, '#ac5833');
    r(18, 9, 4, 10, '#cd3647');
    r(4, 6, 15, 13, '#cf8140');
    r(6, 2, 4, 7, '#673731');
    r(14, 1, 5, 13, '#432734');
    r(2, 15, 10, 5, '#ffcb85');
    r(0, 14, 5, 4, '#291f2b');
    r(7, 12, 5, 2, '#321d26');
    r(12, 18, 16, 3, '#ffbd75');
    r(32, 16, 18, 4, '#75412d');
  });
  const colors = ['#ab4764','#396187','#a76431','#8861aa','#248fa7','#398567','#314077','#b25e52',
    '#c05336','#485cc6','#9b603e','#b17827','#c25881','#b4492b','#27846b','#665997'];
  const citizens = new Map(), storefronts = new Map();
  function citizen(id) {
    const n = id % colors.length;
    if (!citizens.has(n)) {
      const style = {id:n, shirt:colors[n], hair:['#382338','#67372f','#242636','#79616a'][n%4],
        curl:'#a56e50', skin:['#ffbc86','#c88458','#ffd29c'][n%3]};
      citizens.set(n, poses((view,pose) => companionPose(view,pose,style)));
    }
    return citizens.get(n);
  }
  function storefront(shop) {
    if (storefronts.has(shop.id)) return storefronts.get(shop.id);
    const color = colors[shop.id], goods = ({
      bread:room.bread, cook:room.bread, dine:room.bread, cake:room.cake[0], tea:room.cake[0],
      bouquet:room.bouquet, water:room.bouquet, exhibit:room.bouquet, piano:room.piano,
      sky:room.screens[0], fish:room.screens[1], game:room.screens[2], film:room.screens[3],
      books:room.books, paint:room.rug,
    })[shop.action];
    const display = paint(64,64,({ctx,r})=>{
      r(0,0,64,64,color);
      r(4,6,56,42,'#fff0bc');
      r(7,9,50,36,'#473047');
      ctx.drawImage(goods.canvas,14,11,36,31);
      r(2,45,60,4,'#ffdc93');
      r(5,53,54,7,'#ffffff48');
    });
    const front = [false,true].map(door=>paint(64,112,({r,ctx})=>{
      ctx.drawImage(door ? room.door.canvas : display.canvas,0,48);
      r(0,0,64,43,'#473144');
      r(0,4,64,36,'#ffdfa1');
      for(const x of [8,38]){
        r(x,9,18,25,color);
        r(x+2,11,14,20,'#4c7391');
        r(x+8,11,2,20,'#fff4d3');
        r(x+2,18,14,2,'#fff4d3');
      }
      r(0,0,64,7,color);
      r(0,37,64,4,'#71374a');
      for(let x=0;x<64;x+=8) {
        r(x,41,8,14,x%16?color:'#ffebc2');
        r(x+1,55,6,2,x%16?color:'#ffebc2');
      }
    }));
    const sign = paint(144,34,({r,ctx})=>{
      r(0,0,144,34,'#4a2634');r(2,2,140,30,'#ffdb8e');r(4,4,136,26,color);
      ctx.fillStyle='#fffde5';ctx.font='bold 20px sans-serif';ctx.textAlign='center';
      ctx.fillText(shop.name,72,24);
    });
    // Paint the sign directly across the three central wall panels.
    const entrance = [-1,0,1].map(offset => paint(64,112,({ctx})=>{
      ctx.drawImage(front[Number(!offset)].canvas,0,0);
      ctx.drawImage(sign.canvas,-40-64*offset,8,144,34);
    }));
    const result = {front,entrance,display,goods,sign};
    storefronts.set(shop.id,result);
    return result;
  }
  const roads = {};
  for (const tile of ['h0','h1','h2','v0','v1','v2','junction','crossing','parking']) {
    roads[tile] = paint(64,64,({r,specks})=>{
      r(0,0,64,64,tile==='parking'?'#727483':'#444957');
      specks(100,'#555766');
      specks(50,'#363c49');
      if (tile==='crossing') {
        for(let y=2;y<64;y+=12) r(6,y,52,6,'#f8f1dd');
      } else if (tile[0]==='h' || tile[0]==='v') {
        const pos = [3,30,58][Number(tile[1])];
        const stripe = pos===30 ? '#ffcd58' : '#f4f1db';
        const length = pos===30 ? 39 : 64;
        if(tile[0]==='h') r(0,pos,length,3,stripe);
        else r(pos,0,3,length,stripe);
      } else if (tile==='parking') r(1,0,3,64,'#ffd76a');
    });
  }
  const garageWall = paint(64,64,({r})=>{
    r(0,0,64,64,'#313c51');
    for (let y=12;y<62;y+=5) r(0,y,64,4,'#63748b');
    r(0,0,64,9,'#203048');
    r(0,8,64,2,'#ffa638');
    for(const x of [0,58]) {
      r(x,10,6,54,'#233447');
      for(let y=12;y<64;y+=10) r(x,y,6,4,'#eeb34a');
    }
    r(11,3,42,3,'#fffdf5');
  });
  const tunnelSign=paint(150,42,({r,ctx})=>{
    r(0,0,150,42,'#f0fbec');r(2,2,146,38,'#126059');
    ctx.font='bold 20px sans-serif';ctx.fillStyle='#fffdf5';ctx.textAlign='center';
    ctx.fillText('햇살터널',75,23);
    ctx.font='bold 11px monospace';ctx.fillText('TUNNEL   300 m',75,36);
  });
  const highwaySign = paint(178,50,({r,ctx})=>{
    r(0,0,178,50,'#123846');r(2,2,174,46,'#e7f8ee');r(4,4,170,42,'#047452');
    ctx.fillStyle='#fffdf5';ctx.textAlign='center';ctx.font='bold 20px sans-serif';
    ctx.fillText('↑ 무한 고속도로',89,26);
    ctx.font='bold 11px monospace';ctx.fillText('EXPRESSWAY  01',89,40);
  });
  const garageSign = paint(132,29,({r,ctx})=>{
    r(0,0,132,29,'#ffbf48');r(2,2,128,25,'#162f53');
    ctx.font='bold 17px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff3d2';
    ctx.fillText('P   햇살 차고',66,21);
  });
  // The same twin stripes and bevelled lamps run around the coupe.
  const carFace = rear => paint(144,84,({r,shape})=>{
    const band = (y,a,b,h,c) => shape([[y,72,a],[y+h,72,b]],c);
    band(76,61,70,4,'#313045'); band(80,70,52,4,'#313045');
    band(3,40,48,5,'#53152d'); band(3,39,44,3,'#ff8061');
    band(6,46,56,24,'#b71934'); band(7,43,52,22,'#111b33');
    for(let y=9;y<28;y++){
      const w=40+Math.floor((y-9)*0.43);
      r(72-w,y,w*2,1,['#42759a','#558fb4','#7bb8cc','#386183','#253954'][Math.floor((y-9)/4)]);
      r(52-y,y,9,1,'#a3dfe3');r(64-y,y,3,1,'#87c9d8');
      r(103-y,y,16,1,'#669ebc');
    }
    r(70,8,4,5,'#111a2e');r(64,12,16,4,'#172039');
    for(let side=0;side<2;side++){
      const m=(x,y,w,h,c)=>r(side?144-x-w:x,y,w,h,c);
      m(31,19,16,10,'#18243c');m(33,18,12,2,'#304461');
      m(29,24,21,5,'#172036');m(32,20,2,6,'#48607a');
      m(7,25,15,6,'#191832');m(2,21,15,7,'#571631');m(3,21,13,4,'#ed3038');m(5,21,10,1,'#ff9970');
      m(11,58,22,23,'#101321');m(13,71,3,9,'#25283a');m(28,71,2,9,'#25283a');
      m(17,78,10,1,'#303042');
    }
    band(29,55,63,10,'#a01632');band(30,51,60,10,'#ff543e');
    band(37,62,66,6,'#ff8053');band(43,66,65,24,'#d72132');
    band(67,65,60,6,'#6c1730');band(71,63,64,3,'#141827');
    if(rear){r(11,28,122,4,'#242238');r(12,27,120,2,'#ff5140');r(57,25,30,2,'#ff2d3f');}
    for(let side=0;side<2;side++){
      const m=(x,y,w,h,c)=>r(side?144-x-w:x,y,w,h,c);
      m(58,30,11,13,'#ffe1b7');m(58,43,11,3,'#e69984');
      for(let i=0;i<10;i++) {
        m(33+i,30+i,2,1,'#bc2534');m(35+i,30+i,2,1,'#ff9671');
        m(9,43+i,32-i,1,'#42142c');m(11,44+i,29-i,1,'#141a2c');
      }
      m(9,41,30,2,'#ffb17c');m(11,45,3,7,'#ffad31');
      for(let x of [16,26]){
        m(x,45,8,6,rear?'#ff2d3f':'#a4eaff');
        m(x+1,46,6,3,rear?'#ff976d':'#fffdf5');
        m(x+1,50,6,1,rear?'#e31d42':'#fffdf5');
      }
      m(8,55,27,2,'#ff5442');m(12,59,19,9,'#43152e');m(14,60,17,7,'#121827');
      for(let i=0;i<3;i++)m(21,61+i*2,9,1,'#495265');
      m(15,61,5,5,rear?'#8592a0':'#ffe1a2');m(16,62,3,3,rear?'#161424':'#fffdf5');
      m(8,70,29,1,'#ff6044');m(38,72,33,1,'#475369');
    }
    band(46,32,27,10,rear?'#53162b':'#131728');
    if(!rear) for(let i=0;i<4;i++) r(42+i,47+i*2,60-2*i,1,'#425064');
    band(57,31,36,13,'#171629');
    for(let i=0;i<5;i++)r(42-i,59+i*2,60+i*2,1,'#343548');
    band(47,7,2,6,'#ffcc76');band(47,4,1,4,'#a72034');
    r(57,56,30,14,'#080e20');r(59,57,26,11,'#fbebca');r(59,57,3,11,'#4880b6');
    uniformText(r,65,59,'047','#1f2236');
  });
  const carSide = paint(188,84,({r,shape})=>{
    const disc=(x,y,radius,c)=>{
      for(let j=-radius;j<=radius;j++){
        const a=Math.round(Math.sqrt(radius*radius-j*j));r(x-a,y+j,a*2+1,1,c);
      }
    };
    shape([[76,94,80],[80,94,93],[84,94,68]],'#313045');
    shape([[3,84,28],[6,84,36],[29,88,61],[33,91,83],[43,94,91],[67,94,90],[73,94,83]],'#86162e');
    shape([[6,84,30],[28,87,56]],'#151f33');
    shape([[8,84,28],[25,87,48]],'#5294af');
    for(let i=0;i<17;i++)for(let x of [68,107,118])r(x-i,i+8,5,1,'#91ced9');
    r(76,6,6,22,'#181c30');r(5,29,36,4,'#1b1e30');r(5,27,35,2,'#ff6044');
    shape([[31,92,76],[37,94,88],[45,94,91],[65,94,90]],'#e72c33');
    r(9,36,165,3,'#ff7444');r(13,39,159,1,'#ffb17c');r(5,50,179,11,'#c61930');
    r(55,64,77,3,'#ff5342');r(53,70,86,3,'#161727');
    for(let x of [79,128])r(x,31,1,31,'#8a112b');
    r(84,42,12,3,'#89162d');r(85,42,10,1,'#ffc48e');
    r(118,25,14,6,'#61132c');r(119,25,12,3,'#ff6644');
    r(4,41,18,9,'#57132b');r(5,42,14,5,'#ff2d3f');r(167,42,16,6,'#fffdf5');
    for(const x of [35,151]){
      for(const [radius,c] of [[22,'#73152c'],[20,'#111422'],[17,'#25283a'],[14,'#0e1424'],[12,'#c7dce1'],[10,'#263040']])disc(x,61,radius,c);
      for(let i=0;i<8;i++)for(let j=3;j<12;j++)r(x+Math.cos(i*Math.PI/4)*j-1,60+Math.sin(i*Math.PI/4)*j,3,2,'#96adbf');
      disc(x,61,4,'#38445c');disc(x,61,2,'#ffbb63');
    }
  });
  const shadow = paint(96,64,({shape})=>{
    shape([[0,48,30],[7,48,45],[16,48,48],[50,48,48],[63,48,32]],'#534e60');
    shape([[4,48,29],[10,48,42],[54,48,42],[61,48,29]],'#292637');
  });
  const paintwork = paint(96,32,({r})=>{
    r(0,0,96,32,'#ed3334');
    r(0,0,96,3,'#ff8955');
    for(const x of [35,50]) r(x,0,11,32,'#ffe1b7');
  });
  const car = {front:carFace(false),back:carFace(true),side:carSide,shadow,paintwork};
  // Repaint the body panels, leaving the tail lights, glass and tyres intact.
  car.traffic = [[53,144,235],[255,177,35],[87,194,144],[217,225,235],[165,107,207]].map(rgb=>{
    const tint=tex=>paint(tex.w,tex.h,({ctx})=>{
      ctx.drawImage(tex.canvas,0,0);
      const image=ctx.getImageData(0,0,tex.w,tex.h);
      const data=image.data;
      for(let i=0;i<data.length;i+=4){
        const y=Math.floor(i/4/tex.w), x=i/4%tex.w;
        const lamp=tex===car.back && ((y>=45 && y<=51) || (y>=25 && y<=26 && x>=57 && x<87));
        if(lamp || data[i]<data[i+1]*1.6 || data[i]<=data[i+2]) continue;
        const brightness=data[i]/230;
        for(let c=0;c<3;c++) data[i+c]=rgb[c]*brightness;
      }
      ctx.putImageData(image,0,0);
    });
    return {front:tint(car.front),back:tint(car.back),side:tint(car.side),paintwork:tint(paintwork),shadow};
  });
  car.patrol=[0,1].map(phase=>paint(144,94,({ctx,r})=>{
    ctx.drawImage(car.traffic[3].front.canvas,0,10);
    r(44,9,56,5,'#17253d');
    for (const x of [45,73]){
      const lit=(x===45)===!!phase;
      r(x,3,26,7,x===45?(lit?'#ff2d3f':'#82283a'):(lit?'#4dbfff':'#2051aa'));
      if(lit) r(x+3,4,20,3,'#fffdf5');
    }
    r(44,40,56,12,'#1b429a');
    ctx.fillStyle='#fffdf5';ctx.font='bold 12px monospace';ctx.fillText('POLICE',50,50);
  }));
  car.police=car.patrol.map(frame=>({
    ...car.traffic[3],
    front:paint(144,84,({ctx})=>ctx.drawImage(frame.canvas,0,-10)),
    side:paint(188,84,({ctx,r})=>{
      ctx.drawImage(car.traffic[3].side.canvas,0,0);
      r(58,40,70,22,'#183986');r(58,60,70,3,'#ffd76a');
      ctx.font='bold 15px monospace';ctx.fillStyle='#fffdf5';ctx.fillText('POLICE',66,56);
    }),
    beacon:paint(56,9,({ctx})=>ctx.drawImage(frame.canvas,44,3,56,9,0,0,56,9))
  }));
  const bus = {
    bus:true,shadow,
    back:paint(144,112,({r,ctx})=>{
      r(1,1,142,110,'#13335a');r(4,3,136,101,'#1686b5');
      r(5,6,134,55,'#132339');r(10,10,124,45,'#3b6074');
      for(let i=0;i<44;i++)r(80-i,10+i,14,1,'#527a8e');
      r(39,7,66,23,'#122030');
      ctx.font='bold 19px monospace';ctx.fillStyle='#ffd76a';ctx.textAlign='center';ctx.fillText('BUS 7',72,25);
      r(3,60,138,15,'#e9f6ea');r(4,74,136,4,'#ffc43f');
      for(const x of [7,121]){
        r(x,79,16,24,'#15213a');r(x+2,81,12,10,'#ff2d3f');r(x+2,93,12,6,'#ffb347');
        r(x,4,15,3,'#ff2d3f');
      }
      for(let i=0;i<4;i++)r(35,81+i*3,74,2,'#173359');
      r(51,95,42,10,'#ffd76a');uniformText(r,62,97,'0719','#1a2942');
    }),
    side:paint(256,96,({r})=>{
      r(0,0,256,96,'#1785b5');r(0,1,256,6,'#e5eeee');
      r(0,9,256,43,'#122034');
      for(let x=3;x<250;x+=32){
        r(x,11,28,37,'#42657c');r(x,12,28,4,'#90b5bd');
        r(x+4,36,18,12,'#273957');
        for(let i=0;i<20;i++)r(x+20-i,15+i,5,1,'#618b99');
      }
      r(0,52,256,13,'#eff6ec');r(0,65,256,4,'#ffbb40');
      for(const x of [113,226]){
        r(x,10,27,86,'#122337');
        for(const i of [2,15]) r(x+i,15,10,61,'#496b7d');
      }
      for(let i=0;i<5;i++) r(5,74+i*3,21,2,'#183557');
      r(0,91,256,5,'#142944');
    }),
    roof:paint(64,64,({r})=>{r(0,0,64,64,'#a3bac4');r(13,15,38,31,'#e1edea');})
  };
  const cockpit = paint(384,63,({r,shape})=>{
    shape([[3,192,104],[8,192,150],[24,192,192],[63,192,192]],'#ad1730');
    r(86,4,212,2,'#ff8860');r(60,8,264,7,'#ed3935');
    for(const x of [166,196])r(x,3,22,13,'#ffe6bd');
    r(0,15,384,48,'#101626');r(0,17,384,6,'#435267');r(0,23,384,2,'#253246');
    r(0,49,384,3,'#a92b38');
    for(let x=0;x<384;x+=5)r(x,54,3,1,'#a44a4a');
    for(const x of [20,304]){
      r(x,28,60,18,'#8595a2');r(x+1,29,58,16,'#080f1c');
      for(let i=0;i<4;i++) r(x+3,31+i*3,54,1,'#475367');
      r(x+27,34,6,6,'#b3c3cb');
    }
  });
  const fallen = new Map();
  function fallenCitizen(id) {
    const frame = citizen(id).front[0].canvas;
    if (!fallen.has(frame)) fallen.set(frame,paint(64,22,({ctx})=>{
      ctx.imageSmoothingEnabled = false;
      ctx.translate(64,0);
      ctx.rotate(Math.PI/2);
      ctx.drawImage(frame,0,0,22,64);
    }));
    return fallen.get(frame);
  }

  const rubble = paint(64,64,({r})=>{
    r(0,0,64,64,'#796960');
    for(let i=0;i<75;i++){
      const x=(i*47)%64,y=(i*i*3+i*7)%63,w=3+i%9;
      r(x,y,w,5,'#4b4447');
      r(x,y,w,3,['#ae9781','#907e75','#c48561','#665960'][i%4]);
      r(x,y,w-2,1,'#c5ae96');
    }
  });
  const fragments = ['#c27954','#a69485','#e6c595','#70646a'].map(c=>paint(10,9,({r})=>{
    r(1,2,8,6,'#554350');r(0,1,8,5,c);r(2,0,6,2,'#e9cca6');
  }));
  const medical = {
    signs:['응급실','입원 병동','접수처','대기실','출구 ↓'].map((label,i)=>paint(96,30,({ctx,r})=>{
      r(0,0,96,30,'#eaf8f5');r(1,1,94,28,i===4?'#c93644':'#126976');
      ctx.fillStyle='#fffdf5';ctx.textAlign='center';ctx.font='bold 18px sans-serif';
      ctx.fillText(label,48,22);
    })),
    exit:paint(64,64,({r})=>{
      r(0,0,64,64,'#164355');
      for(const x of [2,33]){
        r(x,2,29,61,'#cc4545');r(x+3,6,23,30,'#86c8d4');
        r(x+4,7,21,4,'#d3f5f5');r(x+2,39,25,3,'#eedcc3');
      }
    }),
    van:[0,1].map(frame=>paint(100,96,({r,ctx})=>{
      r(10,65,17,31,'#192331');r(73,65,17,31,'#192331');
      r(6,9,88,78,'#95aeb9');r(8,8,84,75,'#f3f7ee');
      r(17,5,66,5,'#24354b');
      for(const x of [18,62]) r(x,1,20,7,(x===18)===!!frame?'#ff2d3f':'#52ddff');
      r(10,23,80,30,'#1a3146');r(13,25,74,22,'#588496');
      r(48,24,4,26,'#203651');
      for(const x of [16,58]) for(let i=0;i<19;i++) r(x+19-i,25+i,6,1,'#99cdd6');
      for(const x of [1,90])r(x,31,9,14,'#263649');
      r(7,56,86,6,'#ff4a36');r(35,53,30,22,'#fffdf5');
      r(46,54,8,18,'#df2039');r(41,59,18,8,'#df2039');
      r(6,76,88,10,'#2c4050');
      for(const x of [10,70]){r(x,66,20,9,'#384255');r(x+2,67,16,6,'#fffdf5');}
      ctx.fillStyle='#07535c';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText('119 구급대',50,20);
      r(37,78,26,6,'#b7c8cb');
    })),
    wall:paint(64,64,({r})=>{
      r(0,0,64,64,'#e4f3ed');r(0,32,64,32,'#99d4ce');r(0,30,64,4,'#298482');r(0,60,64,4,'#477883');
    }),
    panel:paint(156,42,({r,ctx})=>{
      r(0,0,156,42,'#175069');r(2,2,152,38,'#087d80');r(16,9,8,24,'#fffdf5');r(8,17,24,8,'#fffdf5');
      ctx.fillStyle='#fffdf5';ctx.font='bold 19px sans-serif';ctx.fillText('햇살병원',43,23);
      ctx.font='bold 10px monospace';ctx.fillText('EMERGENCY  01',44,35);
    }),
    monitor:paint(60,66,({r})=>{
      r(26,33,7,33,'#637485');r(10,63,40,3,'#364963');
      r(0,0,60,41,'#bdced0');r(3,3,54,34,'#132e3d');
      for(let x=5;x<54;x++){
        const n=x%22;
        r(x,19+(n===5?-10:n===6?6:n===3?-3:0),1,n===5?11:2,'#9dffc0');
      }
      r(7,30,26,2,'#67bece');r(39,30,12,2,'#ffb347');
    }),
    medic:companionPose('front',0,{id:2,shirt:'#e8ffff',hair:'#332538',curl:'#503035',skin:'#ffbc86'})
  };
  medical.people={};
  for (const [role,id,shirt] of [['doctor',6,'#f7fffb'],['nurse',5,'#28b5b3'],['patient',4,'#b3d8ff']]) {
    const style={id,shirt,hair:id===4?'#716367':'#27223a',curl:'#6b5150',skin:'#ffbc86'};
    medical.people[role]=poses((view,pose)=>paint(60,106,({ctx,r})=>{
      ctx.drawImage(companionPose(view,pose,style).canvas,0,0);
      if (role==='nurse') {
        r(18,3,24,9,'#fbfff5');r(28,3,4,9,'#e03454');r(25,6,10,3,'#e03454');
      }
      if (view==='front') {
        r(21,36,18,12,shirt);
        if (role==='doctor') {
          r(28,35,4,25,'#497998');
          for (const x of [21,35]) r(x,34,2,13,'#22304c');
          r(21,46,16,2,'#22304c');r(24,47,2,6,'#22304c');r(22,51,6,5,'#6f98a8');
        }
        if (role!=='patient') {
          r(34,49,7,8,'#326389');r(35,52,5,4,'#fff9da');
          r(22,22,16,7,'#b9f2eb');r(23,23,14,1,'#ffffff');
        }
      }
      if(role==='patient') for(let x=23;x<40;x+=6)r(x,36,2,25,'#789dcb');
    }));
  }
  medical.gear={};
  for(const kind of ['monitor','iv','cart','chair']){
    medical.gear[kind]=[false,true].map(on=>paint(68,80,({ctx,r})=>{
      const wheel=(x,y,a)=>{
        for(const [size,color] of [[a,'#14233e'],[a-3,'#bbd7de'],[a-5,'#526c80'],[2,'#e0fbff']]){
          if(size<=0)continue;
          ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fill();
        }
      };
      if(kind==='monitor'){
        ctx.drawImage(medical.monitor.canvas,1,3,66,76);
        if(on){
          r(6,9,55,30,'#102f43');r(8,12,2,22,'#4acbbb');
          ctx.fillStyle='#91ffc0';ctx.font='bold 17px monospace';ctx.fillText('72',14,27);
          ctx.font='bold 10px monospace';ctx.fillText('BPM',37,27);r(15,32,35,2,'#74fecd');
        }
      } else if(kind==='iv'){
        const y=on?1:10;
        r(32,y,4,73-y,'#4d6f89');r(33,y,1,73-y,'#fffdf5');r(18,y,33,3,'#547488');
        r(20,y,2,7,'#364967');r(14,y+6,15,21,'#d7f6ff');r(16,y+14,11,11,'#67c7f1');
        r(20,y+27,3,6,'#126c91');r(21,y+33,1,23,'#5c9eb6');r(21,y+56,11,1,'#5c9eb6');
        r(12,71,44,4,'#547488');for(const x of [14,34,54])wheel(x,76,4);
      } else if(kind==='cart'){
        for(const x of [11,57])wheel(x,74,6);
        r(5,18,58,52,'#613144');r(1,15,66,5,'#d3e9ea');
        for(let i=0;i<3;i++){
          const extra=on&&!i?5:0;
          r(7-extra,22+i*15,54+2*extra,13,'#de4840');
          r(25,25+i*15,18,3,'#ebe1dd');
        }
        if(on){r(2,20,64,6,'#28354a');for(let x=6;x<60;x+=10)r(x,21,6,4,'#96e9ec');}
        for(const x of [12,24,44]){r(x,6,8,9,'#e9f9fd');r(x,4,8,3,'#1284a1');}
      } else {
        r(9,9,41,4,'#182a41');r(14,9,4,49,'#638491');r(16,13,26,32,'#215590');
        r(16,43,45,8,'#103c6a');r(54,50,4,17,'#627c91');wheel(57,71,8);
        wheel(24,58,21);r(15,35,42,5,'#182a41');r(45,36,3,10,'#bededd');
        r(40,46,4,11,on?'#ff4939':'#60c5bd');
      }
    }));
  }
  medical.ambulance=[0,1].map(frame=>({
    ambulance:true,front:medical.van[frame],shadow,
    roof:paint(64,64,({r})=>{r(0,0,64,64,'#d6e1e5');r(16,12,32,24,'#94aebb');}),
    side:paint(180,92,({r,ctx})=>{
      r(0,0,180,92,'#eff6f3');r(0,72,180,20,'#ccdce5');r(0,50,180,9,'#ef3d3b');
      r(0,60,180,3,'#ff9959');r(0,86,180,6,'#304459');
      for(const x of [6,65,116,168])r(x,6,2,79,'#92a7ae');
      r(119,11,46,35,'#19334c');r(122,14,40,28,'#518397');
      for(let i=0;i<25;i++)r(150-i,15+i,5,1,'#87c4db');
      r(123,46,12,3,'#1f3451');r(21,24,31,10,'#dc2631');r(31,14,11,31,'#dc2631');
      ctx.font='bold 22px monospace';ctx.fillStyle='#164b62';ctx.fillText('119',71,37);
      for(const x of [10,81,142])r(x,2,25,6,frame?'#ff2d3f':'#57c6ff');
    }),
    beacon:paint(48,8,({r})=>{
      r(0,0,48,8,'#172c4a');r(1,1,21,6,frame?'#ff2d3f':'#942136');r(26,1,21,6,frame?'#235488':'#7fe9ff');
    })
  }));
  // Airframe coordinates are longitudinal, lateral and vertical.
  function policeHelicopter(){
    const faces=[], ink='#132139', blue='#2155af', white='#e4eff2', gold='#ffbf37';
    const face=(color,...points)=>faces.push({color,points});
    const box=(x,y,z,l,w,h,color)=>{
      const ring=t=>[[x-l,y-w,t],[x+l,y-w,t],[x+l,y+w,t],[x-l,y+w,t]];
      const a=ring(z-h), b=ring(z+h);
      face(color,...a);face(color,...b);
      for(let i=0;i<4;i++)face(color,a[i],a[(i+1)%4],b[(i+1)%4],b[i]);
    };
    const tube=(a,b,r,color)=>{
      const d=b.map((v,i)=>v-a[i]);
      const v=Math.abs(d[0])>Math.abs(d[2])?[-d[1],d[0],0]:[0,-d[2],d[1]];
      const u=[d[1]*v[2]-d[2]*v[1],d[2]*v[0]-d[0]*v[2],d[0]*v[1]-d[1]*v[0]];
      const point=(p,i)=>p.map((n,j)=>n+r*(Math.cos(i)*v[j]/Math.hypot(...v)+Math.sin(i)*u[j]/Math.hypot(...u)));
      for(let i=0;i<6;i++){
        const t=i*Math.PI/3, q=t+Math.PI/3;
        face(color,point(a,t),point(a,q),point(b,q),point(b,t));
      }
    };
    const stations=[[-33,5,6,-6],[-19,13,14,-12],[1,15,15,-14],[16,14,14,-13],[28,11,7,-11],[34,6,0,-7]];
    const rings=stations.map(([x,w,top,base])=>[
      [x,-w*.7,top],[x,w*.7,top],[x,w,top*.68],[x,w,0],[x,w*.95,-6],
      [x,w*.65,base],[x,-w*.65,base],[x,-w*.95,-6],[x,-w,0],[x,-w,top*.68]
    ]);
    const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<10;j++){
      const a=rings[i][j],b=rings[i+1][j],c=rings[i+1][(j+1)%10],d=rings[i][(j+1)%10];
      const glass=(j===2||j===8)&&i>0&&i<4 || (j===0&&i>=3);
      if(glass){
        face(ink,a,b,c,d);
        const side=j===2?1:j===8?-1:0;
        const pane=(s,t)=>{
          const p=mix(mix(a,b,s),mix(d,c,s),t);
          p[1]+=side*.38;
          if(!side) {p[2]+=.5;p[0]+=.35;}
          return p;
        };
        for(const [lo,hi] of side?[[.07,.93]]:[[.04,.47],[.53,.96]]){
          face('#387396',pane(.09,lo),pane(.91,lo),pane(.91,hi),pane(.09,hi));
          face('#9ddfe5',pane(.12,lo),pane(.28,lo),pane(.47,hi),pane(.31,hi));
        }
      } else face(j===3||j===7?blue:j===5?ink:white,a,b,c,d);
    }
    face(blue,...rings[5]);
    for(const s of [-1,1]){
      const y=s*12;
      // Paired gun pods with braced mounts, fluted jackets and recessed muzzles.
      // Underwing missile with contrasting nose, bands and tail fins.
      const rail=s*21;
      box(0,rail,-7,8,1,2,ink);
      tube([-16,rail,-11],[17,rail,-11],2.7,white);
      tube([17,rail,-11],[22,rail,-11],2.3,'#d84a36');
      tube([22,rail,-11],[24,rail,-11],1.4,ink);
      for(const x of [-13,10])tube([x,rail,-11],[x+1.6,rail,-11],2.9,gold);
      box(-13,rail,-11,3,5,.45,'#617486');
      box(-13,rail,-11,3,.45,5,ink);
      const gy=s*29,steel='#536272',dark='#212a37',edge='#96a4ae';
      box(0,s*20,-3,5,8,1.15,blue);
      for(const x of [-4,4])tube([x,s*12,-10],[x,s*27,-4],.86,steel);
      box(0,s*25,-4,3,2,2.4,ink);
      tube([-9,gy,-4],[12,gy,-4],4.1,dark);
      box(-4,gy,-4,6,3.25,3.25,steel);
      box(2,gy,-.35,7,2.2,.52,edge);
      box(-3,gy+s*3.4,-4,4.5,.75,2.6,'#485561');
      for(const x of [-6,-3,0])box(x,gy+s*4.2,-4,.45,.14,2,ink);
      for(const x of [4,7,10])box(x,gy+s*3.7,-3,.55,.38,1.2,'#111824');
      for(const x of [-10,11,14])tube([x,gy,-4],[x+1.5,gy,-4],4.25,x===11?edge:ink);
      box(-10.5,gy,-4,.6,3.25,3.25,dark);
      for(const z of [-5.5,-2.5])box(-11.2,gy,z,.15,2,.26,steel);
      const rotating=faces.length;
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3,Y=gy+1.82*Math.cos(angle),Z=-4+1.82*Math.sin(angle);
        tube([13,Y,Z],[43,Y,Z],.76,j<3?steel:dark);
        tube([41,Y,Z],[43,Y,Z],.87,edge);
        box(43,Y,Z,.1,.53,.53,'#090f17');
      }
      for(const x of [17,29,39])tube([x,gy,-4],[x+1.4,gy,-4],2.95,ink);
      box(29.7,gy+2.95,-4,1,.36,.8,gold);
      for(let i=rotating;i<faces.length;i++)faces[i].axis=gy;
      for(const x of [-12,14]) tube([x,y*.65,-9],[x,y,-21],1.15,'#566c81');
      tube([-24,y,-21],[23,y,-21],1.5,ink);
      tube([23,y,-21],[29,y,-17],1.5,ink);
      tube([-17,s*6,14],[6,s*6,14],4.5,'#536983');
      box(-18,s*6,14,1,3.2,2.8,ink);
      tube([-16,s*13,-5.8],[15,s*13.7,-5.8],.65,gold);
      box(-58,s*8,10,4,8,.8,blue);
      box(-58,s*16,10,3,1,1,s>0?'#fb343c':'#69ffc9');
    }
    tube([-23,0,3],[-71,0,12],3.1,blue);
    tube([-23,0,5],[-69,0,14],1.5,white);
    for(const s of [-1,1]){
      face(blue,[-63,s,11],[-72,s,11],[-76,s,30],[-71,s,30]);
      box(-73,s,29,3,1,1.4,'#ff393f');
    }
    tube([-70,-5,15],[-70,5,15],1.7,ink);
    box(0,0,18,8,5,2,ink);
    tube([0,0,17],[0,0,26],2,'#394856');
    box(0,0,26,4,4,1.7,'#677f90');
    box(23,0,-12,4,4,3,ink);
    box(25,0,-15,3,3,1,'#fff9b0');
    return faces;
  }
  const helicopter=policeHelicopter();
  window.PrisonArt = {
    helicopter,
    bus, medical, tunnelSign,
    rubble, fragments,
    fallenCitizen,
    roads, garageWall, garageSign, highwaySign, car, cockpit,
    citizen, storefront,
    room, sleepingDog,
    resident,
    companionPortrait,
    downGuard,
    meal,
    furniture,
    sleepingHead, covers, sleepMark,
    inmate, eating: [eating, companionMeal],
    morningSky,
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
    cellGate,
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
      guard: officer(false),
      companion: poses(companionPose),
      keyed: officer(true),
      dog: { front: pair(dogFront), back: pair(dogBack), side: pair(dogSide) },
    },
    faces,
    hand: hand(true),
    empty: hand(false),
  };
})();
