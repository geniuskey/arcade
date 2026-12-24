'use strict';
// Every sprite is drawn here, pixel by pixel. The two robots match the arcade cover.
(() => {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(x, y, dx, dy)) };
  };
  const grid = (rows, colors) => {
    const p = paper(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((k, x) => colors[k] && p.dot(x, y, colors[k])));
    return p;
  };

  // ---------- robots ----------
  const heads = {
    down: [
      '....oooooooo....',
      '..oollccccccoo..',
      '.olllccccccccco.',
      '.olccccccccccCo.',
      'oocoooooooooocoo',
      'lcokkkkkkkkkkocC',
      'lcokkekkkkekkocC',
      'lcokkekkkkekkocC',
      'ocockkkkkkkkcoCo',
      '.oCcooooooooCCo.',
      '..ooCCCCCCCCoo..',
    ],
    up: [
      '....oooooooo....',
      '..oollccccccoo..',
      '.olllccccccccco.',
      '.olccccccccccco.',
      'ooccccccccccccoo',
      'lcoccCCCCCCccocC',
      'lcoccccccccccocC',
      'lcoccCCCCCCccocC',
      'ocoCccccccccCoCo',
      '.oCCccccccccCCo.',
      '..ooCCCCCCCCoo..',
    ],
    side: [
      '....oooooooo....',
      '..oollccccccoo..',
      '.olllcccccccccoo',
      '.olccccccccooooo',
      'olccooocccokkkko',
      'olcolcoccokkkkko',
      'occolCoccokkekeo',
      'oCcooCoccokkekeo',
      '.oCcooccCokkkko.',
      '.oCCccccCCooooo.',
      '..ooCCCCCCCCoo..',
    ],
  };
  const bodies = {
    down: ['..olowwwwwwoco..', '..oloWwllwWoCo..', '..oo.oWWWWo.oo..'],
    up: ['..olowWWWWwoco..', '..oloWggggWoCo..', '..oo.oWWWWo.oo..'],
    side: ['....owwwwwwo....', '....oWlcwwwo....', '.....oooWWo.....'],
  };
  // Without the arms, which are holding something over the head
  const bare = { down: ['....owwwwwwo....', '....oWwllwWo....', '.....oWWWWo.....'], up: ['....owWWWWwo....', '....oWggggWo....', '.....oWWWWo.....'], side: ['....owwwwwwo....', '....oWwwwwwo....', '.....oWWWWo.....'] };
  const legs = {
    down: [
      ['....oCCooCCo....', '....owwoowwo....', '....oooooooo....'],
      ['....oCCooCCo....', '....owwoowwo....', '....oWWooooo....', '....oooo........'],
      ['....oCCooCCo....', '....owwoowwo....', '....oooooWWo....', '........oooo....'],
    ],
    side: [
      ['.....oCCCCo.....', '.....owwwwwo....', '.....ooooooo....'],
      ['....oCCooCCo....', '..oowwo.owwwo...', '..oWWo...ooooo..', '..ooo...........'],
      ['.....oCCCo......', '....oWowwwo.....', '....ooooooo.....'],
    ],
  };
  legs.up = legs.down;
  const paints = [
    { c: '#2cc4d8', l: '#8ff4f4', C: '#167a9c' },
    { c: '#9a4fe0', l: '#d8a4ff', C: '#5c2a9c' },
    { c: '#f0873a', l: '#ffcf8a', C: '#a84a24' },
    { c: '#5cc048', l: '#b8f088', C: '#2c7a40' },
  ];
  const suit = { o: '#170e24', k: '#0a0a1a', e: '#f4ffff', w: '#f0ecf4', W: '#a8a0bc', g: '#5a5470' };
  const robots = paints.map((paint) => {
    const colors = { ...suit, ...paint },
      set = {};
    for (const way of ['down', 'up', 'side'])
      for (const f of [0, 1, 2]) {
        set[way + f] = grid([...heads[way], ...bodies[way], ...legs[way][f]], colors);
        const up = grid([...heads[way], ...bare[way], ...legs[way][f]], colors);
        // hands at both sides of the crown
        for (const x of way === 'side' ? [5, 9] : [0, 13]) {
          up.dot(x, 0, colors.o, 3, 5);
          up.dot(x + 1, 0, colors.l, 1, 2);
          up.dot(x + 1, 2, colors.C, 1, 2);
        }
        set[way + f + 'h'] = up;
      }
    set.white = {};
    for (const k in set) {
      if (!set[k].canvas) continue;
      const p = paper(set[k].w, set[k].h);
      p.c.drawImage(set[k].canvas, 0, 0);
      p.c.globalCompositeOperation = 'source-atop';
      p.dot(0, 0, '#ffffff', p.w, p.h);
      set.white[k] = p;
    }
    return set;
  });

  // ---------- bombs ----------
  const shells = {
    bomb: ['#8d84b8', '#4a4270', '#2a2446', '#15102a'],
    cluster: ['#ff9a8a', '#d8443c', '#92263a', '#4c1430'],
    mini: ['#ff9a8a', '#d8443c', '#92263a', '#4c1430'],
    sticky: ['#d8ff8a', '#7cc83c', '#3f8a38', '#1c4a30'],
    ice: ['#ffffff', '#a4e8ff', '#5aa8e8', '#2a5cac'],
    magnet: ['#ffc0f0', '#e04cb0', '#8c2a8c', '#4a1458'],
    big: ['#a094c8', '#4c4474', '#2a2348', '#130e28'],
  };
  function ball(kind, r, hot) {
    const p = paper(r * 2 + 9, r * 2 + 9),
      m = r + 4,
      tones = shells[kind];
    for (let y = -r - 1; y <= r + 1; y++)
      for (let x = -r - 1; x <= r + 1; x++) {
        const d = Math.hypot(x, y);
        if (d > r + 0.9) continue;
        const k = Math.hypot(x + r * 0.4, y + r * 0.45) / r + ((x + y) & 1) * 0.08;
        p.dot(m + x, m + y, d > r - 0.2 ? (hot ? '#fff3a8' : '#0c0818') : tones[k < 0.42 ? 0 : k < 0.85 ? 1 : k < 1.2 ? 2 : 3]);
      }
    if (kind === 'cluster') for (const [x, y] of [[-3, 1], [2, -2], [2, 3]]) p.dot(m + x, m + y, '#ffe08a', 2, 2);
    if (kind === 'sticky') for (const [x, h] of [[-4, 3], [0, 4], [3, 2]]) p.dot(m + x, m + r - 1, '#7cc83c', 2, h), p.dot(m + x, m + r - 1 + h, '#1c4a30', 2);
    if (kind === 'ice') p.dot(m - 1, m - 3, '#ffffff', 1, 7), p.dot(m - 4, m, '#ffffff', 7, 1);
    if (kind === 'magnet') p.dot(m - 4, m - 3, '#ffffff', 2, 6), p.dot(m + 3, m - 3, '#ffffff', 2, 6), p.dot(m - 4, m + 2, '#ffffff', 9, 2);
    if (kind === 'big') for (const [x, y] of [[-4, 2], [3, 2]]) p.dot(m + x, m + y, '#ff5a3a', 3, 3), p.dot(m + x, m + y, '#ffd86a');
    p.dot(m - 2, m - r - 2, '#0c0818', 5, 3);
    p.dot(m - 1, m - r - 2, '#c89a4a', 3, 2);
    p.dot(m, m - r - 4, '#e8d0a0', 1, 2);
    return p;
  }
  const sizes = { bomb: 6, cluster: 6, mini: 3, sticky: 6, ice: 6, magnet: 6, big: 10 };
  const bombs = {};
  for (const k in sizes) bombs[k] = { plain: ball(k, sizes[k]), hot: ball(k, sizes[k], true), r: sizes[k] };

  // One frame of a burst. Noise eats it from the middle, smoke stays longest.
  const fire = ['#ffffff', '#fff0a0', '#ffc23c', '#ff7a24', '#c8341e', '#5a2038', '#30182c'],
    frost = ['#ffffff', '#e0fbff', '#a4e8ff', '#5ab8f0', '#3a78c8', '#2a4a90', '#202c60'],
    pull = ['#ffffff', '#ffd8fb', '#ff96ec', '#d04cc8', '#8a2a9c', '#4a1a60', '#2a1040'];
  const cache = new Map();
  function burst(r, frame, kind) {
    const id = r + ' ' + frame + ' ' + kind;
    if (cache.has(id)) return cache.get(id);
    const tones = kind === 'ice' ? frost : kind === 'magnet' ? pull : fire,
      t = (frame + 1) / 8,
      R = r * (0.55 + 0.5 * Math.min(1, t * 2.4)),
      p = paper(r * 2 + 12, r * 2 + 12),
      m = r + 6;
    for (let y = -m; y < m; y++)
      for (let x = -m; x < m; x++) {
        const a = Math.atan2(y, x),
          d = Math.hypot(x, y * 1.08) / R;
        const puff = 0.88 + 0.12 * Math.sin(a * 7 + r) + 0.07 * Math.sin(a * 13 + frame);
        if (d > puff) continue;
        const n = Math.sin(x * 0.42 + frame) * Math.cos(y * 0.38 - frame * 0.6) + Math.sin((x + y) * 0.21) * 0.6;
        if (t > 0.45 && d * 0.7 + n * 0.45 < (t - 0.45) * 1.7) continue; // eaten away
        const heat = t * 4.6 + d * 2.6 + n * 0.7 - 0.9 + ((x + y) & 1) * 0.3;
        p.dot(m + x, m + y, tones[Math.max(0, Math.min(6, Math.floor(heat)))]);
      }
    cache.set(id, p);
    return p;
  }

  // ---------- the floor: 16 x 16 ----------
  const plate = (base, light, dark, bolts) => {
    const p = paper(16, 16);
    p.dot(0, 0, base, 16, 16);
    for (let i = 0; i < 22; i++) p.dot(Math.floor(rnd() * 15), Math.floor(rnd() * 15), rnd() < 0.5 ? light : dark, 1 + Math.floor(rnd() * 2), 1);
    p.dot(0, 0, light, 16);
    p.dot(0, 0, light, 1, 16);
    p.dot(0, 15, dark, 16);
    p.dot(15, 0, dark, 1, 16);
    if (bolts) for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]]) p.dot(x, y, light, 2), p.dot(x, y + 1, dark, 2);
    return p;
  };
  seed = 5;
  const floors = [0, 1, 2, 3].map((i) => plate(['#6c5068', '#684c62', '#70546c', '#644a60'][i], '#83647c', '#4e3850', i === 0));
  const ices = [0, 1].map((i) => {
    const p = plate(['#8ac4e8', '#7cb6e0'][i], '#c4ecff', '#5a94c8');
    p.dot(3 + i * 4, 4, '#ffffff', 5);
    p.dot(5 + i * 4, 5, '#ffffff', 5);
    return p;
  });
  // Belts run to the right; the picture is turned for the other ways.
  const belts = [0, 1, 2, 3].map((f) => {
    const p = paper(16, 16);
    p.dot(0, 0, '#2c2638', 16, 16);
    for (let x = 0; x < 16; x++)
      for (let y = 2; y < 14; y++) {
        const k = (((x - f * 2 + Math.abs(y - 7.5) + 32) | 0) % 8);
        if (k < 3) p.dot(x, y, k ? '#c8842a' : '#ffc04a');
      }
    p.dot(0, 0, '#7a7090', 16, 1);
    p.dot(0, 1, '#4a4260', 16, 1);
    p.dot(0, 14, '#4a4260', 16, 1);
    p.dot(0, 15, '#17121f', 16, 1);
    return p;
  });
  const lavas = [0, 1, 2, 3].map((f) => {
    const p = paper(16, 16);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const a = (f / 4) * Math.PI * 2,
          k = Math.PI / 8;
        const n = Math.sin(x * k + a) + Math.sin(y * k * 2 + x * k - a) + Math.sin((x + y) * k + a);
        p.dot(x, y, n > 1.7 ? '#ffb03a' : n > 1 ? '#f0601e' : n > -0.4 ? '#a82a20' : '#701a26');
      }
    return p;
  });
  const cracked = (() => {
    const p = paper(16, 16);
    for (const [x, y, w, h] of [[2, 3, 4, 1], [5, 4, 1, 4], [6, 7, 5, 1], [10, 8, 1, 5], [11, 3, 1, 5], [12, 3, 3, 1], [3, 11, 4, 1], [6, 8, 1, 4]]) p.dot(x, y, '#ff9a3a', w, h);
    return p;
  })();
  // Things with a height: 16 wide, the block stands 12 above its tile.
  const wall = [0, 1].map((i) => {
    const p = paper(16, 28);
    p.dot(0, 0, '#a08aa8', 16, 16);
    p.dot(1, 1, '#7c6888', 14, 14);
    p.dot(1, 1, '#94809e', 14, 1);
    if (i) p.dot(4, 4, '#5e4c6c', 8, 8), p.dot(5, 5, '#6c5a7a', 6, 6);
    else for (const [x, y] of [[3, 3], [11, 3], [3, 11], [11, 11]]) p.dot(x, y, '#b8a4c0', 2, 2), p.dot(x, y + 1, '#5e4c6c', 2);
    p.dot(0, 16, '#4c3a58', 16, 12);
    for (let x = 0; x < 16; x++) for (let y = 19; y < 25; y++) p.dot(x, y, (x + y) % 16 < 8 ? '#e89a2c' : '#2a1c34');
    p.dot(0, 16, '#c0a8c8', 16);
    p.dot(0, 27, '#1c1226', 16);
    return p;
  });
  const crate = (() => {
    const p = paper(16, 26);
    p.dot(0, 0, '#2c1420', 16, 26);
    p.dot(1, 1, '#d8925a', 14, 13);
    for (const x of [5, 10]) p.dot(x, 1, '#9c5a38', 1, 13);
    p.dot(1, 1, '#f0b47a', 14);
    p.dot(1, 15, '#a8623c', 14, 10);
    p.dot(1, 15, '#c87c4a', 14, 2);
    p.dot(1, 23, '#7c4430', 14, 2);
    for (let k = 0; k < 7; k++) p.dot(3 + k, 16 + k, '#7c4430', 3);
    return p;
  })();

  // ---------- machines ----------
  const boiler = (tone, dark, light, face) => {
    const p = paper(32, 44);
    p.dot(1, 6, '#170e24', 30, 38);
    p.dot(2, 7, tone, 28, 36);
    p.dot(2, 7, light, 28, 3);
    p.dot(2, 7, light, 2, 34);
    p.dot(26, 10, dark, 4, 33);
    p.dot(2, 38, dark, 28, 5);
    for (let y = 12; y < 38; y += 8) for (const x of [4, 26]) p.dot(x, y, light, 2, 1), p.dot(x, y + 1, '#170e24', 2, 1);
    face(p);
    return p;
  };
  const machines = {
    M: boiler('#b05a48', '#6c2c38', '#e8946c', (p) => {
      p.dot(6, 0, '#170e24', 6, 8);
      p.dot(7, 1, '#8a7a94', 4, 7);
      p.dot(20, 2, '#170e24', 6, 6);
      p.dot(21, 3, '#8a7a94', 4, 5);
      p.dot(9, 14, '#170e24', 14, 14);
      p.dot(10, 15, '#f4ecd8', 12, 12);
      p.dot(15, 17, '#d8341e', 2, 6);
      p.dot(12, 24, '#5a4a5c', 8, 1);
      p.dot(8, 31, '#170e24', 16, 6);
      for (let x = 9; x < 23; x += 3) p.dot(x, 32, '#ff9a3a', 2, 4);
    }),
    T: boiler('#5c6a9c', '#343c6c', '#98a8d8', (p) => {
      p.dot(8, 0, '#170e24', 16, 16);
      p.dot(9, 1, '#3c4474', 14, 14);
      p.dot(11, 3, '#0c0818', 10, 8);
      p.dot(9, 1, '#98a8d8', 14, 1);
      p.dot(8, 21, '#170e24', 16, 7);
      p.dot(10, 23, '#ff4a3a', 4, 3);
      p.dot(18, 23, '#ff4a3a', 4, 3);
      p.dot(9, 32, '#e89a2c', 14, 3);
    }),
    G: boiler('#4c8a94', '#28505e', '#9ce0d8', (p) => {
      p.dot(7, 11, '#170e24', 18, 22);
      p.dot(8, 12, '#12304c', 16, 20);
      p.dot(11, 14, '#3cc8f0', 10, 16);
      p.dot(13, 16, '#d8fcff', 6, 12);
      p.dot(8, 18, '#170e24', 16, 1);
      p.dot(8, 25, '#170e24', 16, 1);
      p.dot(10, 1, '#170e24', 4, 6);
      p.dot(18, 1, '#170e24', 4, 6);
      p.dot(11, 2, '#ffd23c', 2, 5);
      p.dot(19, 2, '#ffd23c', 2, 5);
    }),
  };
  const rubble = grid(['............oo..', '...oo......obbo.', '..obBo..oo.obBo.', '.obbBBoobbooBBo.', 'obBBBBoobBBooBBo', '.oooooo.oooo.oo.'], { o: '#170e24', b: '#8a7a94', B: '#4c3a58' });
  const press = (() => {
    const p = paper(34, 44);
    p.dot(0, 0, '#170e24', 34, 44);
    p.dot(1, 1, '#c8bcd0', 32, 30);
    p.dot(3, 3, '#988aa4', 28, 26);
    p.dot(12, 9, '#170e24', 10, 14);
    p.dot(13, 10, '#e8dcf0', 8, 12);
    for (let x = 1; x < 33; x++) for (let y = 32; y < 43; y++) p.dot(x, y, (x + y) % 12 < 6 ? '#ffc23c' : '#2a1c34');
    return p;
  })();
  const crab = [0, 1].map((k) =>
    grid(
      ['.oo..........oo.', 'oRRo.oooooo.oRRo', 'oRo.oyyyyyyo.oRo', '.oooyyyyyyyyooo.', '..oyyeoyyeoyyo..', '..oYyooyyooyYo..', '..oYYrrrrrrYYo..', '.ooYYYYYYYYYYoo.', k ? 'oRo.oooooooo.oRo' : '.oRooooooooooRo.', k ? 'oo..oRo..oRo..oo' : 'ooooRo....oRoooo'],
      { o: '#170e24', y: '#d8d0dc', Y: '#8c809c', R: '#e8543c', r: '#e8543c', e: '#ffffff' },
    ),
  );
  const heart = grid(['.ooo.ooo.', 'orrororro', 'orwrrrrro', 'orrrrrrro', '.orrrrro.', '..orrro..', '...oro...', '....o....'], { o: '#5c0f28', r: '#ff4760', w: '#ffd0d0' });
  const cog = (tones) => {
    const p = paper(17, 17);
    for (let y = 0; y < 17; y++)
      for (let x = 0; x < 17; x++) {
        const d = Math.hypot(x - 8, y - 8),
          a = Math.atan2(y - 8, x - 8),
          edge = Math.cos(a * 8) > 0 ? 8.3 : 6.4;
        if (d > edge || d < 2.4) continue;
        p.dot(x, y, d > edge - 1.2 || d < 3.4 ? tones[2] : x + y < 15 ? tones[0] : tones[1]);
      }
    return p;
  };
  const cogs = { gold: cog(['#fff0a0', '#ffc23c', '#8a4a12']), dull: cog(['#6a6480', '#4a4460', '#241c34']) };

  // ---------- bosses ----------
  const claw = [0, 1].map((shut) => {
    const p = paper(46, 40);
    p.dot(17, 0, '#170e24', 12, 10);
    p.dot(18, 0, '#8a7a94', 10, 9);
    p.dot(9, 8, '#170e24', 28, 14);
    p.dot(10, 9, '#e8a02c', 26, 12);
    p.dot(10, 9, '#ffd86a', 26, 2);
    p.dot(10, 18, '#a8601c', 26, 3);
    p.dot(15, 12, '#170e24', 6, 5);
    p.dot(25, 12, '#170e24', 6, 5);
    p.dot(17, 13, '#ff4a3a', 3, 3);
    p.dot(26, 13, '#ff4a3a', 3, 3);
    for (const s of [-1, 1])
      for (let k = 0; k < 18; k++) {
        const out = shut ? 13 - Math.max(0, k - 6) * 0.9 : 13 + Math.min(k, 8) * 0.8 - Math.max(0, k - 11) * 0.8;
        const x = Math.round(23 + s * out - 3);
        p.dot(x, 21 + k, '#170e24', 6);
        p.dot(x + 1, 21 + k, k > 12 ? '#f0ecf4' : '#a8a0bc', 4);
      }
    return p;
  });
  function furnace(open, hurt) {
    const p = paper(84, 50);
    p.dot(0, 0, '#170e24', 84, 50);
    p.dot(1, 1, '#7c3a3c', 82, 48);
    for (let y = 1; y < 48; y += 8) for (let x = (y % 16 < 8 ? 1 : 9); x < 82; x += 16) p.dot(x, y, '#9c4c44', Math.min(14, 83 - x), 6), p.dot(x, y, '#c06850', Math.min(14, 83 - x), 1);
    p.dot(1, 45, '#4c2030', 82, 4);
    // brows and eyes
    for (const [x, s] of [[14, 1], [54, -1]]) {
      p.dot(x, 8, '#170e24', 16, 11);
      p.dot(x + 1, 9, hurt ? '#ffffff' : '#ffb03a', 14, 9);
      p.dot(x + (s > 0 ? 8 : 4), 12, '#a81e14', 4, 5);
      for (let k = 0; k < 16; k++) p.dot(x + k, 5 + (s > 0 ? k >> 2 : (15 - k) >> 2), '#170e24', 1, 4);
    }
    const h = open ? 24 : 9;
    p.dot(20, 45 - h, '#170e24', 44, h + 2);
    if (open)
      for (let y = 0; y < h - 2; y++)
        for (let x = 0; x < 40; x++) {
          const n = y / h + Math.sin(x * 0.7) * 0.12 + Math.abs(x - 20) * -0.006;
          p.dot(22 + x, 46 - h + y, n < 0.25 ? '#5a1420' : n < 0.45 ? '#c8341e' : n < 0.7 ? '#ff7a24' : '#ffd86a');
        }
    for (let x = 22; x < 62; x += 8) {
      p.dot(x, 45 - h, '#e8dcf0', 5, open ? 5 : 4);
      p.dot(x + 4, 41, '#e8dcf0', 5, open ? 5 : 4);
    }
    return p;
  }
  const mouths = { open: furnace(true), shut: furnace(false), hurt: furnace(true, true) };
  const chiefHead = ['.......oooooooooooo.......', '.....ooyyyyyyyyyyyyoo.....', '....oyyYyyywwyyyyYyyyo....', '....oyyYyyyyyyyyyYyyyo....', '...oyyyYyyyyyyyyyYyyyyo...', '..oooooooooooooooooooooo..', '..orrrrrrrrrrrrrrrrrrRRo..', 'ooorroooooooooooooooorRooo', 'orrorokkkkkkkkkkkkkkoRoRRo', 'orrorokkoekkkkkkeokkoRoRRo', 'orrorokkeeekkkkeeekkoRoRRo', 'orrorokkeeeekkeeeekkoRoRRo', 'oRRorokkkkkkkkkkkkkkoRoRRo', 'oooorroooooooooooooorRoooo', '..oRRRrwowowowowowrRRRRo..', '...oRRRooooooooooooRRRo...', '....oooooooooooooooooo....'];
  const chiefBody = ['...oooooowwwwwwwwooooooo..', '..orrrroWwwwbbwwwWorrrro..', '.orrrRoWWwwwbbwwwWWoRrrro.', '.orrRRoWWWwwbbwwWWWoRRrro.', '.oRRRo.oWWWWbBWWWWo.oRRRo.', '..ooo..ogggggggggggo.ooo..'];
  const chiefLegs = [
    ['.......oRRRRooRRRRo.......', '......orrrrRoorrrrRo......', '......oWWWWWooWWWWWo......', '......oooooooooooooo......'],
    ['.......oRRRRooRRRRo.......', '......orrrrRoorrrrRo......', '......oWWWWWoooooooo......', '......ooooooo.............'],
    ['.......oRRRRooRRRRo.......', '......orrrrRoorrrrRo......', '......ooooooooWWWWWo......', '.............ooooooo......'],
  ];
  const chiefPaint = { o: '#170e24', y: '#ffc23c', Y: '#c87c1c', w: '#f4eef8', W: '#a8a0bc', r: '#d83c44', R: '#8c1e3c', k: '#0a0a1a', e: '#ffe04a', b: '#3c2a6c', B: '#241844', g: '#4a4460' };
  const chief = chiefLegs.map((l) => grid([...chiefHead, ...chiefBody, ...l], chiefPaint));

  // ---------- pictures for the cards, 80 x 80 ----------
  function scene(draw) {
    const p = paper(80, 80);
    p.c.imageSmoothingEnabled = false;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) p.c.drawImage(floors[(x * 3 + y) % 4].canvas, x * 16, y * 16);
    draw(p, (s, x, y, k = 1) => p.c.drawImage(s.canvas, x, y, s.w * k, s.h * k));
    return p;
  }
  const faces = {
    cyan: scene((p, put) => (put(bombs.bomb.plain, 21, -4, 2), put(robots[0].down0h, 24, 32, 2))),
    pair: scene((p, put) => (put(burst(36, 3, 'bomb'), 18, -14), put(robots[0].side1, 2, 30, 2), put(robots[1].side2, 42, 36, 2))),
    belt: scene((p, put) => {
      for (let x = 0; x < 5; x++) put(belts[1], x * 16, 44), put(belts[1], x * 16, 60);
      put(bombs.cluster.plain, 6, 34, 2);
      put(robots[0].side1, 42, 22, 2);
    }),
    crab: scene((p, put) => (put(crab[0], 24, 14, 3), put(crab[1], 2, 54, 2))),
    crane: scene((p, put) => put(claw[1], 3, 6, 1.6)),
    gen: scene((p, put) => (put(machines.G, 14, 0, 1.6), put(crab[0], 48, 52, 2))),
    mauve: scene((p, put) => (put(bombs.bomb.hot, 21, -4, 2), put(robots[1].down0h, 24, 32, 2))),
    ice: scene((p, put) => {
      for (let i = 0; i < 25; i++) put(ices[i % 2], (i % 5) * 16, Math.floor(i / 5) * 16);
      put(bombs.ice.plain, 4, 22, 2.4);
      put(robots[1].side1, 44, 32, 2);
    }),
    furnace: scene((p, put) => put(mouths.open, -2, 14)),
    lava: scene((p, put) => {
      for (let i = 0; i < 25; i++) if (i % 5 > 2 || i > 14) put(lavas[1], (i % 5) * 16, Math.floor(i / 5) * 16);
      put(robots[0].side1, 8, 6, 2);
    }),
    press: scene((p, put) => (put(press, 18, 2, 1.3), put(robots[2].side1, 0, 44, 2), put(robots[3].down1, 50, 44, 2))),
    chief: scene((p, put) => put(chief[0], 1, 10, 3)),
    dawn: scene((p, put) => {
      ['#ff9a5a', '#ffb870', '#ffd890', '#fff0b8', '#7ac0b0'].forEach((c, i) => p.dot(0, i * 16, c, 80, 16));
      put(robots[0].up0, 8, 34, 2);
      put(robots[1].up0, 42, 34, 2);
    }),
    brawl: scene((p, put) => robots.forEach((r, i) => put(r.down0, 4 + (i % 2) * 38, 2 + (i >> 1) * 38, 2))),
  };

  window.BombArt = { robots, paints, bombs, burst, floors, ices, belts, lavas, cracked, wall, crate, machines, rubble, press, crab, heart, cogs, claw, mouths, chief, faces, paper };
})();
