'use strict';
// Every sprite and every rock is drawn here. The red robot matches the arcade cover.
(() => {
  const TAU = Math.PI * 2;
  const hash = (x, y = 0) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + 7.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingEnabled = false;
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(x, y, dx, dy)) };
  };
  const grid = (rows, colors) => {
    const p = paper(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((k, x) => colors[k] && p.dot(x, y, colors[k])));
    return p;
  };
  const white = (s, color = '#ffffff') => {
    const p = paper(s.w, s.h);
    p.c.drawImage(s.canvas, 0, 0);
    p.c.globalCompositeOperation = 'source-atop';
    p.dot(0, 0, color, p.w, p.h);
    return p;
  };
  // Paints smooth shapes, then cuts them to hard pixels with a dark edge.
  const sculpt = (w, h, paint, edge = '#150922') => {
    const p = paper(w, h),
      c = p.c;
    const tools = {
      c,
      oval(x, y, rx, ry, color, turn = 0) {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, rx, ry, turn, 0, TAU);
        c.fill();
      },
      ball(x, y, rx, ry, [dark, mid, light]) {
        this.oval(x, y, rx, ry, dark);
        this.oval(x - rx * 0.08, y - ry * 0.14, rx * 0.86, ry * 0.82, mid);
        this.oval(x - rx * 0.28, y - ry * 0.42, rx * 0.42, ry * 0.32, light);
      },
      shape(color, ...xy) {
        c.fillStyle = color;
        c.beginPath();
        for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
        c.fill();
      },
      line(color, width, ...xy) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.lineJoin = c.lineCap = 'round';
        c.beginPath();
        for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
        c.stroke();
      },
    };
    paint(tools);
    const img = c.getImageData(0, 0, w, h),
      d = img.data,
      solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      solid[i] = d[i * 4 + 3] > 120 ? 1 : 0;
      d[i * 4 + 3] = solid[i] * 255;
    }
    const [r, g, b] = [1, 3, 5].map((k) => parseInt(edge.slice(k, k + 2), 16));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i]) continue;
        if ((x && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y && solid[i - w]) || (y < h - 1 && solid[i + w])) d.set([r, g, b, 255], i * 4);
      }
    c.putImageData(img, 0, 0);
    return p;
  };

  // ---------- the robots ----------
  const paints = [
    { r: '#e5333f', l: '#ff8f7e', R: '#9a1738', y: '#ffc23c', Y: '#c47a1c' },
    { r: '#3b8df2', l: '#9fd8ff', R: '#214fa8', y: '#e8f0ff', Y: '#93a3cc' },
    { r: '#f3b22c', l: '#ffe89a', R: '#b06a1c', y: '#8a5cf0', Y: '#54329c' },
    { r: '#b35cf0', l: '#e6b8ff', R: '#6c2da8', y: '#ff9ad0', Y: '#b0508c' },
  ];
  const suit = { o: '#170a22', k: '#130d20', K: '#2b2340', e: '#fff0b4', w: '#f4eef4', W: '#a99cbc' };
  const head = [
    '.....oooooo.....',
    '...oollrrrroo...',
    '..olllrrrrrrro..',
    '.ollrrrrrrrrrRo.',
    '.olrroooooooooo.',
    'oyoroKkkkkkkkkko',
    'ylyrokkkekkkekko',
    'yyyrokkkekkkekko',
    'yyYrokkkekkkekko',
    'oYoRokkkkkkkkkko',
    '.oRRRoooooooooo.',
    '..ooRRRRRRRRoo..',
  ];
  const chest = {
    rest: ['...orrrryyrro...', '..owrrrryyrrwo..', '..owRRRRRRRRwo..'],
    up: ['...orrrryyrro...', '....orrryyrro...', '....oRRRRRRo....'],
    push: ['...orrrryyrrooo.', '...orrrryyrrrwwo', '...oRRRRRRRRooo.'],
  };
  const legs = {
    stand: ['....orroorro....', '...olrRoolrRo...', '...orRRoorRRo...', '...oooooooooo...'],
    run0: ['....orroorro....', '..olrRo.olrRo...', '.olrRo...orRRo..', '.oooo....ooooo..'],
    run1: ['....oorrrro.....', '....orlrrRo.....', '....orRRRoo.....', '....ooooooo.....'],
    run2: ['....orroorro....', '...olrRoolrRo...', '...orRo..olrRo..', '...ooo....oooo..'],
    air: ['...orroorro.....', '..olrRolrRo.....', '..orRRorRRo.....', '..ooooooooo.....'],
  };
  const robots = paints.map((paint) => {
    const colors = { ...suit, ...paint },
      set = { white: {} };
    const poses = { stand: ['rest', 'stand'], run0: ['rest', 'run0'], run1: ['rest', 'run1'], run2: ['rest', 'run2'], air: ['rest', 'air'], hold: ['up', 'stand'], hold0: ['up', 'run0'], hold1: ['up', 'run1'], hold2: ['up', 'run2'], holdair: ['up', 'air'], push: ['push', 'stand'], blink: ['rest', 'stand'], hurt: ['up', 'air'] };
    for (const [name, [c, l]] of Object.entries(poses)) {
      let top = head;
      if (name === 'blink') top = head.map((s, y) => (y === 6 || y === 7 ? s.replaceAll('e', 'k') : s));
      if (name === 'hurt') top = head.map((s, y) => (y === 6 || y === 8 ? s.replace('kkkekkkekko', 'kkekekekeko') : s));
      const p = grid([...top, ...chest[c], ...legs[l]], colors);
      if (c === 'up')
        for (const x of [0, 13]) {
          p.dot(x, 1, suit.o, 3, 6);
          p.dot(x + 1, 1, suit.w, 1, 2);
          p.dot(x + 1, 3, paint.r, 1, 3);
        }
      set[name] = p;
      set.white[name] = white(p);
    }
    return set;
  });

  // ---------- the small ones ----------
  const coats = [
    ['#f6ead0', '#c9a884', '#ff9a4a'],
    ['#a8e4f0', '#5a9cc0', '#ffe070'],
    ['#ffc0cc', '#c87898', '#fff0a0'],
    ['#d0c4ff', '#8a78cc', '#ffb0e0'],
    ['#ffe08a', '#c89040', '#ff7a6a'],
  ];
  const tot = (eyes, step) => ['.....t.....', '.....o.....', '...ooooo...', '..obbbbbo..', '.obkkkkkbo.', `.ob${eyes}bo.`, '.obkkkkkbo.', '..oBBBBBo..', '..obbbbBo..', step ? '..oo.obo...' : '..obo.obo..', step ? '.....ooo...' : '..ooo.ooo..'];
  const kids = coats.map(([b, B, t]) => {
    const make = (eyes, step, over) => grid(tot(eyes, step), { ...suit, b, B, t, e: '#c8fff0', ...over });
    return { walk0: make('kekek', 0), walk1: make('kekek', 1), sleep: make('ooooo', 0, { t: '#5a4a6a', o: suit.o }), off: grid(tot('kKkKk', 0), { ...suit, K: '#6a5a78', b: '#8a8296', B: '#5c5468', t: '#4a4256' }) };
  });

  // ---------- small foes ----------
  const beetle = [0, 1].map((f) =>
    sculpt(20, 13, (s) => {
      for (const x of [4, 10, 15]) s.line('#3a2048', 2, x, 9, x + (f ? 1.5 : -1), 12);
      s.ball(10, 7, 8, 5, ['#4a1f66', '#7a3aa0', '#c68af0']);
      s.line('#2a1038', 1, 10, 3, 11, 11);
      s.ball(3.5, 8, 3, 2.8, ['#2a1038', '#4a1f66', '#7a3aa0']);
      s.c.fillStyle = '#ffdf5a';
      s.c.fillRect(2, 7, 2, 1);
    }),
  );
  const thief = [0, 1].map((f) =>
    sculpt(22, 17, (s) => {
      s.line('#c8d4e8', 1.4, f ? 3 : 7, 2, f ? 19 : 15, 2);
      s.line('#6a7894', 1.6, 11, 2, 11, 5);
      s.ball(11, 8, 7, 4.6, ['#34406a', '#5a6ea8', '#a8bce8']);
      s.oval(11, 8.6, 3, 2.4, '#170a22');
      s.oval(11, 8.6, 1.4, 1.3, '#ff5a6a');
      s.line('#8a98b8', 1.4, 7, 11, 5.4, 14, 7.6, 15.4);
      s.line('#8a98b8', 1.4, 15, 11, 16.6, 14, 14.4, 15.4);
    }),
  );
  const moth = [0, 1].map((f) =>
    sculpt(20, 15, (s) => {
      const y = f ? 9 : 5;
      s.shape('#6a3cc0', 10, 7, 1, y - 4, 3, y + 4);
      s.shape('#6a3cc0', 10, 7, 19, y - 4, 17, y + 4);
      s.shape('#b88af8', 9, 7, 4, y - 1, 5, y + 2);
      s.shape('#b88af8', 11, 7, 16, y - 1, 15, y + 2);
      s.ball(10, 8, 2, 4, ['#3a2060', '#7a5ab0', '#e0c8ff']);
      s.c.fillStyle = '#7ff75e';
      s.c.fillRect(8, 6, 1, 1);
      s.c.fillRect(11, 6, 1, 1);
    }),
  );

  // ---------- things ----------
  const beacon = grid(
    ['...oooo...', '..ogGGgo..', '..oGwwGo..', '..oGGGGo..', '...oooo...', '...oyYo...', '..oyyYYo..', '.osssSSSo.', 'osssSSSSSo', 'oooooooooo'],
    { ...suit, g: '#d8ffc0', G: '#7ff75e', w: '#ffffff', y: '#ffc23c', Y: '#c47a1c', s: '#8a7ab0', S: '#544a7c' },
  );
  const spent = grid(
    ['...oooo...', '..ogGGgo..', '..oGGGGo..', '..oGGGGo..', '...oooo...', '...oyYo...', '..oyyYYo..', '.osssSSSo.', 'osssSSSSSo', 'oooooooooo'],
    { ...suit, g: '#6a6484', G: '#3f3a58', y: '#8a7050', Y: '#5a4838', s: '#6a6088', S: '#453d66' },
  );
  const battery = grid(['...oooo...', '.oowwwwoo.', '.oGGGGGGo.', '.oGgkkGGo.', '.oGkkGGGo.', '.oGGkkGGo.', '.oGkkGGGo.', '.oGGGGGGo.', '.ooWWWWoo.', '..oooooo..'], { ...suit, G: '#58d858', g: '#c8ffb0' });
  const heart = grid(['.oo...oo.', 'orlo.orro', 'olrrorrro', 'orrrrrrro', '.orrrrRo.', '..orrRo..', '...oRo...', '....o....'], { ...suit, ...paints[0], r: '#ff4760', R: '#b81c48' });
  const icicle = sculpt(13, 24, (s) => {
    s.shape('#5aa8e0', 1, 0, 12, 0, 6.5, 23);
    s.shape('#b8f0ff', 3, 0, 7, 0, 6, 17);
    s.shape('#ffffff', 4, 0, 5.4, 0, 5, 9);
  }, '#1a2458');
  const hook = grid(['.ww..', 'w..w.', '...ww', 'w..w.', '.ww..'], { w: '#e8f4ff' });
  const plume = sculpt(13, 6, (s) => (s.oval(6, 3, 5.5, 2, '#e8d8ff'), s.line('#8a5cc8', 1, 1, 3, 12, 3)));
  const shard = sculpt(12, 8, (s) => (s.shape('#8ae0ff', 1, 4, 6, 1, 11, 4, 6, 7), s.shape('#ffffff', 4, 3.6, 6, 2, 9, 3.6)), '#1a2458');

  // ---------- guardians ----------
  const turtle = [0, 1, 2].map((f) =>
    sculpt(56, 38, (s) => {
      const step = [0, 2, -2][f];
      for (const [x, k] of [[14, step], [40, -step]]) s.ball(x + k, 32, 6, 5, ['#3a2848', '#5e4470', '#8a6a9c']);
      s.ball(7, 24, 7, 6, ['#4a3458', '#7a5a8c', '#b494c4']);
      s.oval(4.5, 22.5, 1.6, 1.4, '#ffdf5a');
      s.line('#241430', 1.2, 0, 27, 5, 28);
      s.shape('#3a1f52', 8, 30, 12, 14, 26, 6, 42, 9, 51, 20, 53, 30);
      s.shape('#6a3a88', 11, 28, 15, 16, 26, 9, 39, 11, 47, 20, 49, 27);
      s.shape('#9a62b8', 16, 18, 26, 10, 34, 11, 28, 18);
      s.line('#ff8a2a', 1.4, 14, 28, 20, 22, 18, 17);
      s.line('#ff8a2a', 1.4, 34, 28, 36, 20, 44, 18);
      s.line('#ffd25a', 0.9, 20, 22, 28, 24, 36, 20);
      s.shape('#b88af0', 41, 11, 45, 4, 47, 14);
      s.shape('#b88af0', 13, 15, 13, 7, 19, 12);
    }),
  );
  const crystal = sculpt(18, 20, (s) => {
    s.shape('#3cb84a', 3, 19, 1, 10, 6, 6, 9, 0, 13, 6, 17, 11, 15, 19);
    s.shape('#9cff7a', 6, 18, 5, 9, 9, 2, 10, 18);
    s.shape('#f0ffe0', 7, 13, 7, 8, 9, 4);
  }, '#0f3a28');
  const hawk = [-1, 0, 1].map((f) =>
    sculpt(66, 40, (s) => {
      const y = 18 + f * 12;
      for (const d of [-1, 1]) {
        s.shape('#3a2a78', 33 + d * 4, 15, 33 + d * 20, y - 6, 33 + d * 32, y, 33 + d * 24, y + 5, 33 + d * 14, y + 8, 33 + d * 5, 24);
        s.shape('#6a56c0', 33 + d * 4, 15, 33 + d * 20, y - 5, 33 + d * 27, y - 1, 33 + d * 12, y + 3);
        s.line('#ffd25a', 1, 33 + d * 6, 17, 33 + d * 20, y - 3);
      }
      s.ball(33, 22, 7, 9, ['#33246c', '#5a48ac', '#a898f0']);
      s.shape('#3a2a78', 29, 29, 37, 29, 40, 37, 33, 34, 26, 37);
      s.ball(38, 12, 6, 5.5, ['#4a3890', '#8070d8', '#d0c4ff']);
      s.shape('#ffc23c', 43, 10, 50, 14, 42, 15);
      s.oval(39.6, 11, 1.5, 1.5, '#ff5a6a');
      s.shape('#d0c4ff', 32, 8, 29, 2, 37, 7);
    }),
  );
  const orb = sculpt(15, 15, (s) => s.ball(7.5, 7.5, 6, 6, ['#38a048', '#7ff75e', '#f0ffe0']), '#0f3a28');
  const worm = [0, 1].map((f) =>
    sculpt(44, 48, (s) => {
      const k = f ? 2 : 0;
      s.ball(24, 42, 14, 6, ['#28549c', '#4c8cd0', '#8cd0f4']);
      s.ball(28 - k, 33, 11, 7, ['#28549c', '#5a9cdc', '#a8e4ff']);
      s.ball(26 + k, 23, 10, 7, ['#28549c', '#4c8cd0', '#a8e4ff']);
      s.ball(18, 13, 11, 9, ['#2c5cac', '#6ab4ec', '#d8f8ff']);
      s.shape('#e8fcff', 20, 5, 25, -1, 26, 9);
      s.shape('#e8fcff', 12, 5, 11, -1, 17, 5);
      s.shape('#d8f8ff', 34, 28, 42, 24, 38, 33);
      s.shape('#d8f8ff', 34, 19, 41, 14, 36, 24);
      s.oval(8, 16, 4, f ? 4 : 2.4, '#170a22');
      s.shape('#ffffff', 5, 13, 7, 13, 6, 16);
      s.shape('#ffffff', 9, 13, 11, 13, 10, 16);
      s.oval(14, 10, 1.9, 1.9, '#170a22');
      s.oval(13.4, 9.8, 1, 1, '#ff7ad0');
    }, '#141c4c'),
  );
  // Five stages of an opening mouth
  const core = [0, 1, 2, 3, 4].map((f) =>
    sculpt(76, 76, (s) => {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + 0.2,
          r = 31 + hash(i, 3) * 6;
        s.shape('#4a1f5c', 38 + Math.cos(a - 0.26) * 24, 38 + Math.sin(a - 0.26) * 24, 38 + Math.cos(a) * r, 38 + Math.sin(a) * r, 38 + Math.cos(a + 0.26) * 24, 38 + Math.sin(a + 0.26) * 24);
      }
      s.ball(38, 38, 28, 28, ['#4a1440', '#8a2458', '#d8507a']);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.4;
        s.line('#ffb04a', 1.6, 38 + Math.cos(a) * 14, 38 + Math.sin(a) * 14, 38 + Math.cos(a + 0.2) * 21, 38 + Math.sin(a + 0.2) * 21, 38 + Math.cos(a) * 27, 38 + Math.sin(a) * 27);
      }
      s.oval(26, 24, 5, 4, '#170a22');
      s.oval(50, 24, 5, 4, '#170a22');
      s.oval(27, 24.6, 2.4, 2.4, '#fff0a0');
      s.oval(49, 24.6, 2.4, 2.4, '#fff0a0');
      s.shape('#4a1440', 19, 17, 32, 21, 31, 24, 19, 21);
      s.shape('#4a1440', 57, 17, 44, 21, 45, 24, 57, 21);
      const o = f * 3.2;
      s.oval(38, 44, 15, 2.2 + o, '#170a22');
      if (f) s.oval(38, 45 + o * 0.2, 11, o * 0.8, '#ff6a2a'), s.oval(38, 46 + o * 0.3, 7, o * 0.5, '#ffe07a');
      for (const x of [28, 34, 40, 46]) {
        s.shape('#ffe8d8', x, 42.4 - o, x + 4, 42.4 - o, x + 2, 46.4 - o);
        if (f) s.shape('#ffe8d8', x, 46 + o, x + 4, 46 + o, x + 2, 42 + o);
      }
    }),
  );
  const fist = sculpt(34, 28, (s) => {
    s.ball(17, 13, 14, 11, ['#4a1440', '#8a2458', '#d8507a']);
    for (const x of [7, 14, 21, 28]) s.ball(x, 21, 4, 5, ['#3a1034', '#74204c', '#b83c68']);
    s.line('#ffb04a', 1.6, 9, 9, 16, 12, 24, 7);
  });

  // ---------- the ground ----------
  // seams, body from dark to light, lit edge, glow underneath
  const lands = [
    { seam: '#24123c', body: ['#3c2358', '#4c2f6c', '#5c3b80'], top: ['#b592d8', '#8a66b4'], glow: '#c8482c', sea: ['#ffe07a', '#ff8a2a', '#d23c1c', '#7a1a2c'] },
    { seam: '#1c1a44', body: ['#33306a', '#424082', '#545499'], top: ['#b8bcf0', '#8086cc'], glow: '#5a58b0', sea: ['#d8d0ff', '#7a6cc8', '#463c90', '#262058'] },
    { seam: '#123058', body: ['#1f4a84', '#2a62a0', '#3a80bc'], top: ['#f0ffff', '#9ce4f8'], glow: '#58c8f0', sea: ['#c8fbff', '#3ca0d8', '#1c5ca0', '#102c60'] },
    { seam: '#2a0c2a', body: ['#4a1838', '#5e2142', '#742c4c'], top: ['#f0a08c', '#b85c64'], glow: '#ff7a2a', sea: ['#fff0a0', '#ffa03a', '#e84a1c', '#8a1a2c'] },
  ];
  function ground(w) {
    const T = 16,
      spec = w.spec,
      land = lands[spec.area],
      p = paper(w.wide, w.tall),
      seed = spec.w * 3 + spec.area;
    // Cracked slabs: which of the scattered stones is nearest
    const stone = (x, y) => {
      const cx = Math.floor(x / 13),
        cy = Math.floor(y / 9);
      let a = 1e9,
        b = 1e9,
        id = 0;
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const gx = cx + i,
            gy = cy + j,
            d = Math.hypot((gx + 0.15 + hash(gx, gy + seed) * 0.7) * 13 - x, ((gy + 0.15 + hash(gx + 40, gy + seed) * 0.7) * 9 - y) * 1.3);
          if (d < a) (b = a), (a = d), (id = hash(gx + 9, gy + 5));
          else if (d < b) b = d;
        }
      return { edge: b - a, id };
    };
    const solid = (tx, ty) => tx >= 0 && tx < spec.w && ty >= 0 && [1, 2].includes(w.at(tx, ty));
    for (let ty = 0; ty < spec.h; ty++)
      for (let tx = 0; tx < spec.w; tx++) {
        const v = w.at(tx, ty),
          X = tx * T,
          Y = ty * T;
        if (v === 3) {
          // floating walkways with a jet below
          p.dot(X, Y, land.seam, T, 6);
          p.dot(X, Y, land.top[0], T, 1);
          p.dot(X, Y + 1, land.top[1], T, 1);
          p.dot(X, Y + 2, land.body[2], T, 2);
          p.dot(X + 3, Y + 3, land.seam, 1, 1);
          p.dot(X + 12, Y + 3, land.seam, 1, 1);
          if (w.at(tx - 1, ty) !== 3) p.dot(X, Y, land.seam, 1, 6);
          if (w.at(tx + 1, ty) !== 3) p.dot(X + T - 1, Y, land.seam, 1, 6);
          if (tx % 3 === 1) p.dot(X + 5, Y + 6, land.seam, 6, 2), p.dot(X + 6, Y + 6, land.body[1], 4, 1);
          continue;
        }
        if (!solid(tx, ty)) continue;
        const open = { u: !solid(tx, ty - 1), l: !solid(tx - 1, ty) && tx > 0, r: !solid(tx + 1, ty) && tx < spec.w - 1 };
        let deep = 0;
        while (deep < 4 && solid(tx, ty - deep - 1)) deep++;
        for (let y = 0; y < T; y++)
          for (let x = 0; x < T; x++) {
            const s = stone(X + x, Y + y),
              d = deep * T + y;
            let color = s.edge < 1.3 ? land.seam : land.body[Math.max(0, Math.min(2, Math.floor(s.id * 2.4 + 1.1 - d / 26)))];
            if (open.u) {
              const lip = 2 + (hash(X + x, 4) > 0.6 ? 1 : 0);
              if (y === 0) color = land.top[0];
              else if (y <= lip) color = s.edge < 1 ? land.body[2] : land.top[1];
              else if (y === lip + 1) color = land.seam;
            }
            if ((open.l && x === 0) || (open.r && x === T - 1)) color = y ? land.seam : land.top[1];
            p.dot(X + x, Y + y, color);
          }
      }
    // Floating islands taper to hanging points.
    for (let ty = 0; ty < spec.h - 1; ty++)
      for (let tx = 0; tx < spec.w; tx++) {
        if (!solid(tx, ty) || solid(tx, ty + 1) || (solid(tx - 1, ty) && !solid(tx - 1, ty + 1))) continue;
        let end = tx;
        while (solid(end, ty) && !solid(end, ty + 1)) end++;
        const from = tx * T,
          wide = (end - tx) * T,
          low = (ty + 1) * T,
          most = Math.min(34, 7 + wide * 0.17);
        for (let x = 0; x < wide; x++) {
          const u = (x + 0.5) / wide,
            n = Math.floor((from + x) / 9),
            f = (from + x) / 9 - n,
            jag = (hash(n, ty) * (1 - f) + hash(n + 1, ty) * f) * 0.75 + hash(Math.floor((from + x) / 2), ty) * 0.08,
            len = Math.floor(most * Math.sin(Math.PI * u) ** 0.6 * (0.45 + jag));
          for (let y = 0; y < len; y++) {
            const s = stone(from + x, low + y);
            p.dot(from + x, low + y, y === len - 1 ? land.glow : s.edge < 1.2 ? land.seam : land.body[y < 5 ? 1 : 0]);
          }
        }
      }
    return p;
  }

  // ---------- caverns behind the later areas ----------
  function cavern(kind) {
    const W = 460,
      H = 270,
      p = paper(W, H),
      ice = kind === 'ice',
      tones = ice ? ['#0c1638', '#12265a', '#1a3a7c', '#2a5ca4', '#58a8d8'] : ['#1c0820', '#340f30', '#521a3c', '#7c2844', '#c8502c'];
    const g = p.c.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, W * 0.6);
    g.addColorStop(0, ice ? '#2c5c9c' : '#a83a2c');
    g.addColorStop(0.4, tones[2]);
    g.addColorStop(1, tones[0]);
    p.c.fillStyle = g;
    p.c.fillRect(0, 0, W, H);
    // three curtains of rock, the nearest the darkest
    for (let k = 0; k < 3; k++) {
      const color = tones[2 - k];
      for (let x = 0; x < W; x++) {
        const s = 26 - k * 5,
          i = Math.floor(x / s),
          f = Math.abs((x / s - i) * 2 - 1),
          u = Math.abs(x / W - 0.5) * 2;
        const top = (18 + hash(i, k) * 62) * (1 - f * (0.5 + hash(i, k + 9) * 0.4)) + u * (54 - k * 16) + 10 - k * 6,
          low = (12 + hash(i + 50, k) * 46) * (1 - f * 0.7) + u * (40 - k * 10);
        p.dot(x, 0, color, 1, top);
        p.dot(x, H - low, color, 1, low);
        if (hash(x, k) > 0.72) p.dot(x, top - 9, tones[3 - k], 1, 7), p.dot(x, H - low, tones[3 - k], 1, 3);
      }
    }
    for (let i = 0; i < (ice ? 46 : 26); i++) {
      const x = hash(i, 71) * W,
        y = hash(i, 72) * H,
        r = 1 + hash(i, 73) * 2.4;
      if (ice) p.dot(x, y - r * 2, tones[4], 1, r * 4), p.dot(x - r, y, tones[4], r * 2 + 1, 1);
      else {
        // veins that run to the middle
        let vx = x < W / 2 ? 0 : W,
          vy = y;
        for (let n = 0; n < 60; n++) {
          p.dot(vx, vy, n % 9 < 6 ? tones[4] : tones[3], 2, n < 20 ? 2 : 1);
          vx += (W / 2 - vx) * 0.03 + (hash(i, n) - 0.5) * 6;
          vy += (H * 0.5 - vy) * 0.03 + (hash(n, i) - 0.5) * 6;
        }
      }
    }
    return p;
  }
  const load = (name) => Object.assign(new Image(), { src: `../assets/arcade/${name}.webp` });
  const walls = [load('crater'), load('sky'), cavern('ice'), cavern('core')];
  const space = load('galaxy'),
    dawn = load('stairway');

  // ---------- pictures on the cards ----------
  function face(canvas, name) {
    const c = canvas.getContext('2d'),
      S = canvas.width;
    c.imageSmoothingEnabled = false;
    const back = (img, x = 0.5) => {
      const w = img.naturalWidth || img.w || 1,
        h = img.naturalHeight || img.h || 1,
        side = Math.min(w, h);
      c.drawImage(img.canvas || img, (w - side) * x, 0, side, side, 0, 0, S, S);
    };
    const put = (s, x, y, k = 2, flip = false) => {
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.scale(flip ? -k : k, k);
      c.drawImage(s.canvas, -Math.round(s.w / 2), -s.h);
      c.restore();
    };
    const ring = (x, y, rx, half) => {
      c.strokeStyle = '#7ff75e';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(x, y, rx, rx * 0.25, 0, half ? 0 : Math.PI, half ? Math.PI : TAU);
      c.stroke();
      if (half) return;
      const g = c.createLinearGradient(0, y - rx, 0, y);
      g.addColorStop(0, '#7ff75e00');
      g.addColorStop(1, '#7ff75e66');
      c.fillStyle = g;
      c.fillRect(x - rx, y - rx * 1.2, rx * 2, rx * 1.2);
    };
    const shade = (color) => ((c.fillStyle = color), c.fillRect(0, 0, S, S));
    const m = S / 2,
      red = robots[0];
    const scenes = {
      hero: () => (back(walls[0], 0.1), shade('#2a0c4a77'), ring(m, 84, 34), put(red.air, m, 76, 3), ring(m, 84, 34, true)),
      carry: () => (back(walls[0], 0.8), shade('#2a0c4a77'), put(red.hold, m - 8, 90, 3), put(beacon, m - 8, 34, 3), put(kids[1].walk0, 82, 90, 2, true)),
      turtle: () => (back(walls[0], 0.5), shade('#2a0c4a88'), put(turtle[0], m + 4, 90, 1.6), put(crystal, m + 6, 42, 1.6), put(red.stand, 14, 90, 1)),
      storm: () => (back(walls[1], 0.3), shade('#2a1858aa'), put(red.air, 36, 66, 3), put(kids[2].walk0, 76, 88, 2, true)),
      thief: () => (back(walls[1], 0.8), shade('#2a1858aa'), put(thief[0], m, 52, 3), put(beacon, m, 76, 2)),
      hawk: () => (back(walls[1], 0.5), shade('#2a1858aa'), put(hawk[0], m, 66, 1.5), put(orb, m, 86, 1.5)),
      ice: () => (back(walls[2], 0.5), ring(m, 86, 34), put(red.stand, 38, 88, 3), put(kids[3].sleep, 76, 88, 2, true), ring(m, 86, 34, true)),
      moth: () => (back(walls[2], 0.5), ring(m, 86, 22), put(moth[0], m, 50, 3), put(kids[0].walk0, m, 87, 2), ring(m, 86, 22, true)),
      worm: () => (back(walls[2], 0.5), put(worm[1], m, 96, 1.9)),
      core: () => (back(walls[3], 0.5), put(red.run0, 38, 88, 3), put(kids[4].walk0, 72, 88, 2), put(kids[1].walk1, 88, 88, 2)),
      road: () => (back(walls[3], 0.5), ring(m, 88, 40), put(red.hold, m, 90, 3), put(beacon, m, 34, 3), ring(m, 88, 40, true)),
      heart: () => (back(walls[3], 0.5), put(core[3], m, 88, 1.15)),
      lost: () => (back(walls[0], 0.5), shade('#3a0838bb'), put(red.hurt, m, 82, 3)),
      party: () => {
        back(walls[0], 0.5);
        shade('#2a0c4a88');
        ring(m, 80, 26);
        put(robots[0].push, 34, 82, 2);
        put(robots[1].hurt, 66, 74, 2, true);
        put(robots[2].stand, 14, 94, 1.5);
        put(robots[3].stand, 86, 94, 1.5, true);
        ring(m, 80, 26, true);
      },
      away: () => (back(space, 0.9), planet(false), put(red.stand, 28, 92, 2)),
      home: () => {
        back(space, 0.9);
        planet(true);
        put(red.stand, m, 94, 2);
        for (let i = 0; i < 5; i++) put(kids[i].walk0, [10, 27, 70, 86, 97][i], 95, 1.3, i > 1);
      },
    };
    function planet(calmed) {
      c.fillStyle = '#3c1c60';
      c.beginPath();
      c.arc(m, 40, 26, 0, TAU);
      c.fill();
      c.fillStyle = '#5c2f88';
      c.beginPath();
      c.arc(m - 5, 35, 19, 0, TAU);
      c.fill();
      for (let i = 0; i < 12; i++) {
        c.fillStyle = calmed ? '#a8ff88' : i % 3 ? '#ff7a3a' : '#7ff75e';
        c.fillRect(m - 18 + hash(i, 2) * 36, 22 + hash(i, 3) * 34, 2, 2);
      }
      if (calmed) {
        c.strokeStyle = '#7ff75e';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(m, 40, 42, 9, -0.25, 0, TAU);
        c.stroke();
        c.fillStyle = '#5c2f88';
        c.beginPath();
        c.arc(m, 38, 24, Math.PI, TAU);
        c.fill();
      }
    }
    c.clearRect(0, 0, S, S);
    scenes[name]?.();
  }

  // Numbers above the head
  const digits = [3, 2, 1].reduce((all, n) => {
    const rows = { 3: ['wwww.', '...ww', '.www.', '...ww', 'wwww.'], 2: ['wwww.', '...ww', '.www.', 'ww...', 'wwwww'], 1: ['.ww..', 'www..', '.ww..', '.ww..', 'wwww.'] }[n];
    const body = grid(rows, { w: '#ffffff' }),
      p = paper(16, 16);
    const edge = white(body, '#5c0c50');
    for (const [x, y] of [[0, 2], [4, 2], [2, 0], [2, 4], [0, 0], [4, 4], [0, 4], [4, 0]]) p.c.drawImage(edge.canvas, x, y, 10, 10);
    p.c.drawImage(body.canvas, 2, 2, 10, 10);
    p.c.globalCompositeOperation = 'source-over';
    all[n] = p;
    return all;
  }, {});

  window.SafeArt = { paper, white, hash, paints, coats, robots, kids, beetle, thief, moth, beacon, spent, battery, heart, icicle, hook, plume, shard, turtle, crystal, hawk, orb, worm, core, fist, lands, ground, walls, space, dawn, face, digits };
})();
