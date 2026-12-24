'use strict';
// Every sprite is drawn here, pixel by pixel. The climber matches the arcade cover.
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
  const mix = (a, b, t) => {
    const at = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
    return '#' + [0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0')).join('');
  };

  // ---------- the climber: seen from behind, heading up and to the right ----------
  const colors = {
    o: '#24101f', h: '#5b2a18', H: '#8f4a20', g: '#c9762f', s: '#f6bd8d', S: '#cf8658',
    r: '#e02a35', R: '#9d1730', y: '#f7b733', Y: '#c57a1e', b: '#7c4526', B: '#4c2618',
    p: '#e2d3b4', j: '#3a5a92', J: '#263d6b', c: '#cdd8ea', k: '#8a4a22', K: '#532a16', e: '#1a1020',
  };
  const head = [
    '......oo...oo.........',
    '.....oHgo.oHgoo.......',
    '..oo.oHHgoHHHggo......',
    '..oHooHHHHHHHHHgoo....',
    '...oHHHhHHHHHHHHHgo...',
    '..ooHHhHHHHHhHHHHHo...',
    '.oHHHHhHHHhHHHhHHHgo..',
    '..ohHHHHHhHHHhHhHHHo..',
    '...ohhHHHhHHhHhssHHo..',
    '..ohhhHhHHhHhsssesHo..',
    '...ohhhHhhHhSssseso...',
    '....ohhhhhhhSsssso....',
    '.....ohhohhoSSSoo.....',
  ];
  const body = [
    '.....orrrrrrrrrro.....',
    '....oRrrrrrrrrRRo.....',
    '....obBRRRRRRyyyo.....',
    '...obbbbbBoyyyyyyo....',
    '...obpbbpBoyyyyyyyoo..',
    '...obpbbpBoYyyyYyyyso.',
    '...oBbbbbBoYyyyoYyssso',
    '...obbbbbBoYyyYooooSo.',
    '...oBBBBBBoYYYo..oo...',
    '....ooooooJjjjo.......',
  ];
  const legs = {
    stand: [
      '......oJJjojjjo.......',
      '......oJJjojjjo.......',
      '......occcocccco......',
      '......oSSooSSso.......',
      '......oKKkoKkkko......',
      '......oKKKkoKKkko.....',
      '.......ooooo.oooo.....',
    ],
    // the far knee comes up
    reach: [
      '.....oJJjojjjjjjo.....',
      '....oJJjo.oojjjjjo....',
      '...ocJJo....occcco....',
      '...occSo.....oSsso....',
      '..oKSSo......oKkkko...',
      '..oKKKko.....oKKkkko..',
      '...ooooo......ooooo...',
    ],
    // both feet passing
    pass: [
      '......oJJjjjjo........',
      '.......oJJjjjo........',
      '.......oJccccco.......',
      '......oKoSSsso........',
      '.....oKKooKkkko.......',
      '......oKkoKKkkko......',
      '.......oo.ooooo.......',
    ],
    air: [
      '.....oJJjojjjjjo......',
      '....oJJjoojjjjjjo.....',
      '...occcoo.occccoo.....',
      '...oSSo..oSSso........',
      '..oKkko..oKkkko.......',
      '..oKKKo..oKKKko.......',
      '...ooo....oooo........',
    ],
  };
  const hero = {};
  for (const name in legs) hero[name] = grid([...head, ...body, ...legs[name]], colors);

  // ---------- small things ----------
  const starShape = ['.....o.....', '....oyo....', '....oyo....', 'ooooywyoooo', 'oyyywwwyyyo', '.oyywwwyyo.', '..oywwwyo..', '..oyyyyyo..', '.oyyyoyyyo.', '.oyyo.oyyo.', '.ooo...ooo.'];
  const starColors = { o: '#a4481c', y: '#ffc93c', w: '#fff6c4' };
  const star = grid(starShape, starColors);
  // The same star turned: narrower each time.
  const spin = [11, 8, 4, 8].map((w) => {
    const p = paper(11, 11);
    p.c.imageSmoothingEnabled = false;
    p.c.drawImage(star.canvas, Math.floor((11 - w) / 2), 0, w, 11);
    return p;
  });
  const heart = grid(
    ['.ooo.ooo.', 'orrororro', 'orwrrrrro', 'orrrrrrro', '.orrrrro.', '..orrro..', '...oro...', '....o....'],
    { o: '#5c0f28', r: '#ff4760', w: '#ffd0d0' },
  );
  // A splinter of the sun.
  const shard = grid(
    ['.....oo.....', '....owwo....', '....owyo....', '...owwyyo...', '...owyyyo...', '..owwyyaao..', '..owyyyaao..', '.owwyyyaaao.', '.owyyyaaaao.', '..owyyaaao..', '..oyyaaaao..', '...oyaaao...', '...oyaao....', '....oaao....', '....oao.....', '.....o......'],
    { o: '#8c3513', w: '#fffbe0', y: '#ffd84f', a: '#ff9a2e' },
  );
  const thorn = [5, 12].map((h) => {
    const p = paper(48, 30);
    // Back to front, each a small cone
    for (const [x, y] of [[24, 9], [15, 13], [33, 13], [24, 16], [8, 17], [40, 17], [16, 20], [32, 20], [24, 24]]) {
      const top = Math.max(0, Math.round(h * (x % 16 ? 0.85 : 1)));
      for (let k = 0; k < top; k++) {
        const w = Math.max(1, Math.round((k / top) * 4));
        p.dot(x - Math.floor(w / 2) - 1, y - top + k + 4, '#2a0f24');
        p.dot(x - Math.floor(w / 2), y - top + k + 4, k < 2 ? '#fff0d8' : '#e8577a', Math.ceil(w / 2));
        p.dot(x, y - top + k + 4, k < 2 ? '#ffd0c8' : '#8f2450', Math.ceil(w / 2));
        p.dot(x + Math.ceil(w / 2), y - top + k + 4, '#2a0f24');
      }
    }
    return p;
  });

  // ---------- stones ----------
  // top: light to dark; left and right faces; trim hangs over the edge
  const looks = [
    { top: ['#f3dce6', '#d9bcd8', '#b795c4'], left: ['#a583b8', '#7b5c98'], right: ['#75578f', '#543c70'], seam: '#8c6ba4', trim: ['#c4cf3e', '#8fa32c', '#5e7a24'], grow: 0.42 },
    { top: ['#a5e06b', '#74c258', '#4d9c50'], left: ['#a0765a', '#785244'], right: ['#704c42', '#4e3436'], seam: '#5fae52', trim: ['#7dd25c', '#459349', '#2c6b42'], grow: 1, flowers: true },
    { top: ['#8ea6cc', '#6b82ae', '#50658f'], left: ['#4a5c86', '#354468'], right: ['#33416a', '#232d4e'], seam: '#42547e', trim: ['#7fd8ff', '#4b9fd0', '#3a6ea6'], grow: 0.16 },
    { top: ['#f2cf86', '#cf9c54', '#a87238'], left: ['#8d5a38', '#653c30'], right: ['#5e3830', '#40252a'], seam: '#7e5030', trim: ['#ffe6a8', '#c08a45', '#7e5030'], grow: 0, metal: true },
    { top: ['#d8c8ff', '#a690f0', '#7a64d0'], left: ['#6d58c4', '#4c3a9c'], right: ['#4a3896', '#31246e'], seam: '#cdbcff', trim: ['#b6fff4', '#62d6e6', '#3b8fc4'], grow: 0.1, crystal: true },
  ];
  // A block n stones wide. The top is a 2:1 diamond, the underside is broken rock.
  function block(look, n = 1, deep = 13) {
    const W = 48 * n,
      T = 24 * n,
      p = paper(W, T + deep + 16);
    const mid = W / 2;
    let hang = 0;
    for (let x = 0; x < W; x++) {
      const d = Math.abs(x + 0.5 - mid),
        half = Math.floor((mid - d) / 2);
      const y0 = T / 2 - half,
        y1 = T / 2 + half;
      // sides
      const left = x < mid,
        side = left ? look.left : look.right;
      if (x % 3 === 0) hang = rnd();
      const drop = deep + Math.round(hang * 4 + (1 - d / mid) * (look.crystal ? 11 : 6));
      for (let y = y1; y < y1 + drop; y++) {
        const k = y - y1,
          course = Math.floor(k / 6),
          joint = (x + (course % 2) * 6 + (left ? 0 : 5)) % 12 === 0;
        let color = side[k > 6 + hang * 5 ? 1 : 0];
        if (k % 6 === 5 || joint) color = side[1];
        if (k > deep - 1) color = mix(side[1], '#140b26', 0.35);
        if (look.metal && k === 1) color = look.top[0];
        if (look.crystal && (x + k) % 9 === 0) color = mix(color, '#cdbcff', 0.4);
        p.dot(x, y, color);
      }
      // top
      for (let y = y0; y < y1; y++) {
        const u = (x - mid) / 2 + y,
          v = y - (x - mid) / 2; // along the two edges
        const light = (y - y0) / Math.max(1, y1 - y0) + rnd() * 0.24;
        let color = look.top[light < 0.34 ? 0 : light < 0.86 ? 1 : 2];
        if (look.crystal) color = look.top[(Math.floor(u / 5) + Math.floor(v / 7)) % 3];
        if (!look.flowers && !look.crystal && (Math.floor(u) % 12 === 6 || (Math.floor(v) % 12 === 6 && !look.metal))) color = look.seam;
        if (y === y0 || y === y0 + 1) color = look.top[0];
        if (y >= y1 - 1) color = mix(look.top[0], '#ffffff', 0.35);
        p.dot(x, y, color);
      }
    }
    if (look.metal)
      for (const [x, y] of [[mid, 4], [8, T / 2 - 1], [W - 9, T / 2 - 1], [mid, T - 6]]) {
        p.dot(x - 1, y, '#fff2c8', 2);
        p.dot(x - 1, y + 1, '#6f4226', 2);
      }
    // moss, grass and icicles over the front edges
    for (let x = 1; x < W - 1; x++) {
      const edge = T / 2 + Math.floor((mid - Math.abs(x + 0.5 - mid)) / 2);
      if (Math.sin(x * 0.55 + seed) * 0.5 + 0.5 > look.grow) continue;
      const long = 1 + Math.floor(rnd() ** 2 * (look.flowers ? 7 : 9));
      for (let k = -2; k < long; k++) p.dot(x, edge + k, look.trim[k < 0 ? 0 : k < long / 2 ? 1 : 2]);
    }
    if (look.flowers)
      for (let i = 0; i < 3 * n; i++) {
        const x = Math.round(mid + (rnd() - 0.5) * W * 0.6),
          y = Math.round(T / 2 + (rnd() - 0.5) * T * 0.3);
        p.dot(x - 1, y, ['#ffb7d8', '#fff0a8', '#ffffff'][i % 3], 3);
        p.dot(x, y - 1, ['#ffb7d8', '#fff0a8', '#ffffff'][i % 3], 1, 3);
        p.dot(x, y, '#e8883a');
      }
    return p;
  }
  // The same picture in one tone, for mist, burns and glows.
  function tint(from, color, amount) {
    const p = paper(from.w, from.h);
    p.c.drawImage(from.canvas, 0, 0);
    p.c.globalCompositeOperation = 'source-atop';
    p.c.globalAlpha = amount;
    p.dot(0, 0, color, from.w, from.h);
    return p;
  }
  const stones = looks.map((look, i) => {
    seed = 77 + i * 1000;
    const plain = [0, 1, 2, 3].map(() => block(look));
    const base = block(look, 3, 24);
    return {
      plain,
      base,
      dark: plain.map((s) => tint(s, '#0b1230', 0.8)),
      burnt: plain.map((s) => tint(s, '#180d1c', 0.62)),
      thorn: plain.map((s) => tint(s, '#5e1240', 0.42)),
      lit: plain.map((s) => tint(s, '#fff3c0', 0.45)),
    };
  });
  // Swinging stone: brass in every world, with an arrow both ways
  seed = 9;
  const slide = block(looks[3]);
  for (const s of [-1, 1])
    for (let k = 0; k < 5; k++) {
      slide.dot(24 + s * (7 + k) - 1, 12 - (4 - k), '#5a2c22', 2);
      slide.dot(24 + s * (7 + k) - 1, 12 + (4 - k), '#5a2c22', 2);
    }
  slide.dot(21, 11, '#7ff0ff', 6, 3);
  slide.dot(22, 10, '#d8fdff', 4, 5);
  const glass = tint(stones[4].plain[0], '#8ffcff', 0.5);

  // ---------- the gate at the top of every world ----------
  function gate(look, light) {
    const p = paper(104, 118);
    const stone = (x, y, w, h) => {
      p.dot(x, y, look.right[1], w, h);
      p.dot(x + 1, y + 1, look.top[1], w - 2, h - 2);
      p.dot(x + 1, y + 1, look.top[0], 2, h - 2);
      p.dot(x + w - 4, y + 1, look.left[0], 3, h - 2);
    };
    // glow inside
    for (let y = 26; y < 112; y++)
      for (let x = 24; x < 80; x++) {
        const dx = x - 51.5,
          dy = Math.min(0, y - 54);
        if (Math.hypot(dx, dy) > 28) continue;
        const d = Math.hypot(dx, (y - 74) * 0.62) + ((x + y) % 2) * 2.5;
        p.dot(x, y, light[d < 9 ? 0 : d < 17 ? 1 : d < 25 ? 2 : 3]);
      }
    for (const x of [10, 78]) {
      stone(x, 48, 16, 62);
      for (let y = 52; y < 108; y += 1) {
        p.dot(x + 6, y, look.left[0]);
        p.dot(x + 10, y, look.left[0]);
      }
      stone(x - 4, 42, 24, 8);
      stone(x - 4, 108, 24, 9);
    }
    // the arch, stone by stone
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      const x = Math.round(51.5 + Math.cos(a) * 34),
        y = Math.round(46 + Math.sin(a) * 32);
      stone(x - 7, y - 7, 14, 14);
    }
    stone(44, 4, 16, 18);
    p.dot(49, 9, light[1], 6, 6);
    p.dot(50, 8, light[0], 4, 8);
    for (let i = 0; i < 26; i++) {
      const x = [4, 30, 74, 98][i % 4] + Math.round(rnd() * 8 - 4),
        y = 40 + Math.round(rnd() * 6);
      const n = Math.round(rnd() * 16);
      for (let k = 0; k < n; k++) p.dot(x, y + k, look.trim[k < n / 2 ? 0 : 1]);
    }
    return p;
  }
  const blue = ['#ffffff', '#c8fbff', '#74dcf5', '#3f9fd8'],
    gold = ['#ffffff', '#fff6bd', '#ffd45c', '#ff9d3c'];
  const gates = looks.map((l, i) => gate(l, i === 4 ? gold : blue));

  // ---------- clouds and floating ruins ----------
  function cloud(w, h, tones) {
    const p = paper(w, h),
      balls = [];
    for (let i = 0; i < w / 7; i++) {
      const x = w * (0.12 + rnd() * 0.76),
        size = h * (0.16 + rnd() * 0.24) * (1 - Math.abs(x / w - 0.5));
      balls.push([x, h * 0.72 - size * 0.7 - rnd() * h * 0.12 * (1 - Math.abs(x / w - 0.5) * 2), size * 1.25]);
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let best = -1;
        for (const [bx, by, r] of balls) {
          const dx = x - bx,
            dy = (y - by) * (y > by ? 1.5 : 1),
            d = Math.hypot(dx, dy);
          if (d < r) best = Math.max(best, 0.6 - (dy * 0.75 + dx * 0.3) / r / 1.5 + (1 - d / r) * 0.1);
        }
        if (best < 0) continue;
        const k = best + ((x + y) % 2) * 0.07;
        p.dot(x, y, tones[k > 0.92 ? 0 : k > 0.62 ? 1 : k > 0.34 ? 2 : 3]);
      }
    return p;
  }
  const skies = [
    ['#ffe3b8', '#ffa99a', '#d877b4', '#9a59b8'],
    ['#f2ffff', '#a4ecff', '#5cbdf0', '#3487d2'],
    ['#8a9cc8', '#56689c', '#38477a', '#242f5a'],
    ['#d9b8ff', '#a27fe8', '#6c52c0', '#46359a'],
    ['#ff9cf0', '#b85fd8', '#6f36a8', '#3f1f74'],
  ];
  const clouds = skies.map((tones, i) => {
    seed = 500 + i;
    return [cloud(150, 54, tones), cloud(210, 76, tones), cloud(96, 36, tones)];
  });
  // Broken rock with something left standing on it. Seen far off, so it takes the sky's colour.
  function ruin(kind, look, haze) {
    const p = paper(96, 118);
    const c = (color) => mix(color, haze, 0.45);
    const pillar = (x, h, w = 9) => {
      p.dot(x, 70 - h, c(look.top[1]), w, h);
      p.dot(x, 70 - h, c(look.top[0]), 2, h);
      p.dot(x + w - 3, 70 - h, c(look.left[0]), 3, h);
      p.dot(x - 2, 70 - h - 3, c(look.top[0]), w + 4, 4);
      p.dot(x - 2, 67, c(look.left[0]), w + 4, 3);
    };
    for (let x = 6; x < 90; x++) {
      const d = Math.abs(x - 48) / 42,
        deep = Math.round((1 - d ** 1.6) * 34 + Math.sin(x * 0.9) * 4 + rnd() * 3);
      for (let k = 0; k < deep; k++) p.dot(x, 70 + k, c(k < 3 ? look.trim[k < 2 ? 0 : 1] : (x < 48 ? k < 9 : k < 4) || (k % 6 !== 5 && (x + Math.floor(k / 6) * 5) % 13 && x < 48) ? look.left[0] : look.left[1]));
    }
    if (kind === 0) {
      pillar(20, 46);
      pillar(40, 46);
      p.dot(16, 18, c(look.top[1]), 38, 6);
      p.dot(16, 18, c(look.top[0]), 38, 2);
      pillar(66, 22);
    } else if (kind === 1) {
      for (let k = 0; k < 30; k++) p.dot(46 + Math.round(Math.sin(k / 7) * 2), 40 + k, c(look.left[k % 5 ? 0 : 1]), 5);
      const crown = cloud(70, 44, looks[1].trim.concat('#1d4d3c').map(c));
      p.c.drawImage(crown.canvas, 14, 10);
    } else if (kind === 2) {
      pillar(24, 28);
      pillar(58, 52);
      p.dot(60, 6, c('#7fd8ff'), 5, 9);
    } else if (kind === 4) {
      for (const [x, h, w] of [[30, 34, 10], [46, 54, 14], [66, 26, 8]])
        for (let k = 0; k < h; k++) {
          const s = Math.min(w, Math.max(1, Math.round(k * 0.6)));
          p.dot(x - s / 2, 70 - h + k, c(look.top[1]), s / 2);
          p.dot(x, 70 - h + k, c(look.left[0]), s / 2);
        }
    }
    return p;
  }
  function gear(r, teeth, tones) {
    const p = paper(r * 2 + 1, r * 2 + 1);
    for (let y = 0; y <= r * 2; y++)
      for (let x = 0; x <= r * 2; x++) {
        const dx = x - r,
          dy = y - r,
          d = Math.hypot(dx, dy) / r,
          a = Math.atan2(dy, dx);
        const rim = d < 0.86 || (d < 1 && Math.cos(a * teeth) > 0.1);
        const spoke = Math.abs(Math.sin(a * 2.5)) * d < 0.13;
        if (!rim || (d > 0.24 && d < 0.66 && !spoke) || d < 0.1) continue;
        p.dot(x, y, tones[d > 0.82 ? 1 : d > 0.62 || d < 0.2 ? 0 : 2]);
      }
    return p;
  }
  const hazes = ['#b45fae', '#3aa0dc', '#1f2a56', '#4c3aa8', '#3a1a66'];
  const ruins = looks.map((l, i) => ruin(i, l, hazes[i]));
  const gears = [gear(74, 18, ['#8a5f8e', '#a5749a', '#6b4a80']), gear(46, 12, ['#a5749a', '#c08fa2', '#7e588c']), gear(28, 9, ['#c08fa2', '#dcae9e', '#8a5f8e'])];

  // Pictures for the cards, each on the same 80 x 80 sheet
  function scene(draw) {
    const p = paper(80, 80);
    draw(p, (s, x, y) => p.c.drawImage(s.canvas, x, y));
    return p;
  }
  const faces = {
    hero: scene((p, put) => (put(stones[0].plain[1], 16, 40), put(hero.reach, 29, 24))),
    dusk: scene((p, put) => (put(stones[0].plain[0], 30, 6), put(stones[0].plain[1], 2, 36), put(hero.air, 20, 8), put(spin[0], 52, 4))),
    thorn: scene((p, put) => (put(stones[1].thorn[1], 16, 26), put(thorn[1], 16, 17))),
    storm: scene((p, put) => {
      put(stones[2].plain[1], 16, 40);
      let x = 50;
      for (let y = 0; y < 52; y++) {
        // two strokes down to the left, a flat one back between them
        const back = y === 24 ? 12 : 0;
        p.dot(x - 2, y, '#7fd8ff', 6 + back, back ? 3 : 1);
        p.dot(x, y, '#ffffff', 2 + back);
        x += back - (y % 3 ? 1 : 0);
      }
    }),
    slide: scene((p, put) => (put(gears[2], 12, 2), put(slide, 16, 32))),
    faint: scene((p, put) => {
      p.c.globalAlpha = 0.35;
      put(glass, 28, 0);
      p.c.globalAlpha = 0.65;
      put(glass, 4, 18);
      p.c.globalAlpha = 1;
      put(glass, 28, 36);
    }),
    shard: scene((p, put) => {
      p.c.imageSmoothingEnabled = false;
      p.c.drawImage(shard.canvas, 16, 8, 48, 64);
    }),
    gate: scene((p) => p.c.drawImage(gates[4].canvas, 5, 0, 70, 80)),
  };

  window.StairsArt = { hero, spin, heart, shard, thorn, stones, slide, glass, gates, clouds, ruins, gears, faces, skies, paper };
})();
