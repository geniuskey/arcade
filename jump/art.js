'use strict';
// Every sprite is drawn here, pixel by pixel. The astronaut matches the arcade cover.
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

  // ---------- the astronaut, facing right ----------
  const suit = { o: '#1c1440', w: '#ffffff', l: '#dcd6f2', m: '#a99fd0', r: '#f0413c', R: '#a8203a', y: '#ffc23c', v: '#1d3fd0', V: '#0c1c78', c: '#6fd0ff', g: '#5b5488' };
  const head = [
    '.......oooooo.......',
    '.....oowwwwwwoo.....',
    '....owwwwlooooooo...',
    '...owwwloovvvvvVoo..',
    '...owwloVvccvvvvVo..',
    '..oywwloVvcwvvvvVo..',
    '..oyylloVvvvvvvvVo..',
    '..omyyloVvvvvvcvVo..',
    '...owlloVVvvvvvVVo..',
    '...ommlloVVVVVVVoo..',
    '....ommlloooooooo...',
    '.....oommmmmmmo.....',
  ];
  const torsos = {
    still: [
      '..oooooolllllwo.....',
      '.orwomowllyywwlo....',
      '.orrorwolyyywowwo...',
      '.owwoorowllwwowlo...',
      '.orrommoggggmoro....',
      '..ooo.ommmlllooo....',
    ],
    swing: [
      '..oooooolllllwoooo..',
      '.orwomowllyywwrwlwo.',
      '.orroorwolyywwrwwlo.',
      '.owwoowwollwwwoooo..',
      '.orroomoggggmo......',
      '..ooooommmlllo......',
    ],
    up: [
      '..oooooolllllwo.oo..',
      '.orwomwwllyywwrowwo.',
      '.orroowlwyyywwwrrwo.',
      '.owwoooollwwwooooo..',
      '.orro.oggggmo.......',
      '..oo..ommmlllo......',
    ],
  };
  const legs = {
    stand: ['.....ommlolwlo......', '.....orrRorrro......', '.....ommlowwlo......', '.....ommlowwwwo.....', '.....oooooooooo.....'],
    run1: ['....ommlloolwwlo....', '..ommmloo.oolwrro...', '.ogRRmo.....orrwwo..', '.oggoo.......owwoo..', '..oo..........oo....'],
    run2: ['.....ommlwlo........', '.....ooRrrwo........', '....oggmowwlo.......', '....oggoowwwwo......', '.....oo.oooooo......'],
    air: ['....ommlloolwlo.....', '...orRmo.oorrwwo....', '..ommmo....owwlgo...', '..oggo......ooggo...', '...oo.........oo....'],
    fall: ['....ommloolwlo......', '....oRmo.orrlo......', '...ommo...owwlo.....', '...ogggo..oggggo....', '....oooo...oooo.....'],
  };
  const hero = {
    stand: grid([...head, ...torsos.still, ...legs.stand], suit),
    run1: grid([...head, ...torsos.swing, ...legs.run1], suit),
    run2: grid([...head, ...torsos.still, ...legs.run2], suit),
    air: grid([...head, ...torsos.up, ...legs.air], suit),
    fall: grid([...head, ...torsos.swing, ...legs.fall], suit),
  };

  // ---------- small things ----------
  const starShape = ['.......o.......', '......oyo......', '......oyo......', '.....oywyo.....', 'ooooooywyoooooo', 'oyyyywwwwwyyyao', '.oyyywwwwwyyao.', '..oyywwwwyyao..', '...oywwwwyao...', '...oyyyyyyao...', '..oyyyyayyyao..', '..oyyaaoaayao..', '.oyaaoo.ooaaao.', '.oaoo.....ooao.', '..o.........o..'];
  const star = grid(starShape, { o: '#8a3a12', y: '#ffd23c', w: '#fff8cc', a: '#ff9f2e' });
  const spin = [15, 11, 5, 11].map((w) => {
    const p = paper(15, 15);
    p.c.imageSmoothingEnabled = false;
    p.c.drawImage(star.canvas, Math.floor((15 - w) / 2), 0, w, 15);
    return p;
  });
  const heart = grid(
    ['.ooo.ooo.', 'orrororro', 'orwrrrrro', 'orrrrrrro', '.orrrrro.', '..orrro..', '...oro...', '....o....'],
    { o: '#5c0f28', r: '#ff4760', w: '#ffd0d0' },
  );
  // A frozen splinter of a comet
  const gem = grid(
    ['.....oo.....', '....owwo....', '...owwpco...', '..owwpppco..', '.owwppppcco.', 'owwwppppccco', 'oppppwpccddo', '.oppppwcddo.', '..opppcddo..', '...oppddo...', '....opdo....', '.....oo.....'],
    { o: '#3d0f5c', w: '#ffffff', p: '#ff8af2', c: '#d04fe0', d: '#8a2fc0' },
  );
  const slug = [0, 1].map((k) =>
    grid(
      [
        '....oo......oo..',
        '...oyyo....oyyo.',
        '....oo......oo..',
        '....oo.oooo.oo..',
        '...oogggggggoo..',
        '..oGgggwewgweo..',
        '.oGGggggeegeego.',
        '.oGGGgggggggggo.',
        k ? 'oGGGGGGGgggGGGo.' : '.oGGGGGGgggGGGGo',
        k ? 'ooooooooooooooo.' : '.ooooooooooooooo',
      ],
      { o: '#2a0f3c', g: '#ff8fb0', G: '#c94a86', y: '#fff07a', w: '#ffffff', e: '#2a0f3c' },
    ),
  );
  const urchin = grid(
    ['.......o.......', '..o...oro...o..', '.oro..oro..oro.', '..orooorooors..', '...oppppppppo..', '...oppppppppo..', 'ooopywppywppooo', 'rrrpyeppyepprrr', 'ooopppppppppooo', '...opwewewppo..', '...oppppppppo..', '..orooorooorro.', '.oro..oro..oro.', '..o...oro...o..', '.......o.......'],
    { o: '#1f0d33', r: '#ff5a4a', s: '#ff5a4a', p: '#6a3fb8', y: '#ffe04a', w: '#ffffff', e: '#1f0d33' },
  );

  // ---------- planets ----------
  // rock and rim, light to dark
  const looks = [
    { rock: ['#d2825a', '#a9583f', '#7a3a3c', '#52263a'], rim: ['#c8fff2', '#4df0e0', '#1fb8c8', '#187a9c'], tuft: 0.55, tall: 6 },
    { rock: ['#7d4a58', '#5c3146', '#411f38', '#2b132b'], rim: ['#e0c0b8', '#b08a90', '#80606e', '#573f54'], tuft: 0.12, tall: 3 },
    { rock: ['#c08a56', '#94603c', '#6a4032', '#452a2c'], rim: ['#fff0b8', '#ffca5c', '#cf8e3c', '#8a5830'], tuft: 0, tall: 0, metal: true },
    { rock: ['#8fa8f0', '#6a7cd2', '#4a55a8', '#333a7e'], rim: ['#ffffff', '#d8f2ff', '#a2cff6', '#6e96dc'], tuft: 0.16, tall: 4, crystal: true },
    { rock: ['#a478e8', '#7a50c4', '#553296', '#38206c'], rim: ['#ffd8fb', '#ff96ec', '#c860d8', '#7e3cb0'], tuft: 0.34, tall: 5, crystal: true },
    { rock: ['#a83a5e', '#7c2450', '#561842', '#380f30'], rim: ['#ff9aa0', '#e0507a', '#a02c60', '#6c1c4c'], tuft: 0, tall: 0, flesh: true }, // the star eater
  ];
  const PAD = 10;
  function planet(kind, r, cracked) {
    const look = looks[kind],
      size = (r + PAD) * 2 + 1,
      p = paper(size, size),
      mid = r + PAD;
    seed = 31 + kind * 971 + r * 53;
    const holes = Array.from({ length: Math.round(r / 6) }, () => {
      const a = rnd() * 7,
        d = Math.sqrt(rnd()) * (r - 13);
      return [Math.cos(a) * d, Math.sin(a) * d, 2.5 + rnd() * r * 0.13];
    });
    const seams = Array.from({ length: 5 }, () => [rnd() * 7, 0.05 + rnd() * 0.09, rnd() * 7]);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = x - mid,
          dy = y - mid,
          d = Math.hypot(dx, dy);
        if (d > r) continue;
        const a = Math.atan2(dy, dx),
          deep = r - d;
        // bands of rock, wavering
        let tone = 1 + Math.sin(dx * 0.16 + Math.sin(dy * 0.13 + kind) * 2) * 0.5 + Math.sin(dy * 0.21 + dx * 0.07) * 0.45 + ((x + y) % 2) * 0.25;
        for (const [hx, hy, hr] of holes) {
          const h = Math.hypot(dx - hx, (dy - hy) * 1.1);
          if (h < hr) tone = dx - hx + (dy - hy) < 0 ? 3 : 2;
          else if (h < hr + 1.3 && dx - hx + (dy - hy) > 0) tone = 0;
        }
        if (look.metal) {
          tone = 1 + (Math.floor(d / 11) % 2) * 0.6 + ((x + y) % 2) * 0.2;
          if (Math.floor(d) % 11 === 0 || Math.abs(Math.sin(a * 5)) * d < 0.7) tone = 3;
          else if (Math.floor(d) % 11 === 1) tone = 0;
        } else if (look.crystal && (Math.floor((dx + dy) / 6) + Math.floor((dx - dy) / 9)) % 3 === 0) tone -= 0.7;
        if (look.flesh && Math.sin(a * 9 + d * 0.16) > 0.86) tone = 0.2;
        let color = look.rock[Math.max(0, Math.min(3, Math.floor(tone)))];
        for (const [sa, w, b] of seams) if (cracked && Math.abs(Math.sin((a - sa) / 2 + Math.sin(d * 0.25 + b) * 0.07)) < w * 0.35) color = '#1d0f26';
        const edge = 5 + Math.sin(a * 13 + kind) * 1.5 + Math.sin(a * 29) * 1.5;
        if (deep < edge && !cracked) color = look.rim[deep < 1.4 ? 0 : deep < 3 ? 1 : deep < edge - 1.2 ? 2 : 3];
        else if (cracked && deep < 2) color = look.rim[deep < 1 ? 0 : 2];
        p.dot(x, y, color);
      }
    // tufts, icicles and sprouts, pointing away from the middle
    if (!cracked)
      for (let i = 0; i < r * 3; i++) {
        if (rnd() > look.tuft) continue;
        const a = rnd() * Math.PI * 2,
          tall = 1 + rnd() * look.tall,
          bend = (rnd() - 0.5) * 0.05;
        for (let k = -1; k < tall; k += 0.6) p.dot(Math.round(mid + Math.cos(a + bend * k) * (r + k)), Math.round(mid + Math.sin(a + bend * k) * (r + k)), look.rim[k > tall * 0.6 ? 0 : k > 0 ? 1 : 2]);
      }
    if (look.metal)
      for (let i = 0; i < Math.round(r / 5); i++) {
        const a = (i / Math.round(r / 5)) * Math.PI * 2;
        for (let k = 0; k < 3; k++) for (const s of [-1, 0, 1]) p.dot(Math.round(mid + Math.cos(a) * (r + k) - Math.sin(a) * s), Math.round(mid + Math.sin(a) * (r + k) + Math.cos(a) * s), look.rim[k ? 1 : 2]);
      }
    return p;
  }
  // Night on the far side. Kept apart from the planet so that it stays put while the planet turns.
  function shade(r) {
    const size = (r + PAD) * 2 + 1,
      p = paper(size, size),
      mid = r + PAD;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = x - mid,
          dy = y - mid;
        if (Math.hypot(dx, dy) > r) continue;
        const k = Math.hypot(dx + r * 0.42, dy + r * 0.42) / r + ((x + y) % 2) * 0.06;
        if (k > 0.98) p.dot(x, y, k > 1.3 ? '#0a0528a0' : k > 1.13 ? '#0a052870' : '#0a052838');
        else if (k < 0.45) p.dot(x, y, '#ffffff18');
      }
    return p;
  }
  const cache = new Map();
  const keep = (id, make) => cache.get(id) || (cache.set(id, make()), cache.get(id));

  // ---------- things that grow and stand on planets ----------
  // Each stands upright on its bottom row.
  const decor = [
    [
      grid(['...ggg...', '.gGGgggg.', 'gGGggtggg', 'GGgggggGg', '.GGtGGGG.', '...bB....', '...bB....', '...bB....', '..bbBB...'], { g: '#7dffe0', G: '#1fb8c8', t: '#e8fff8', b: '#a9583f', B: '#7a3a3c' }),
      grid(['..rrr..', '.rwrrw.', 'rrrrrrr', 'RwRRRwR', '..ll...', '..lm...', '..lm...'], { r: '#ff7a8a', R: '#c8406a', w: '#fff0e0', l: '#fff0d8', m: '#d0a890' }),
      grid(['.w.', 'wyw', '.w.', '.g.', '.g.', 'gg.'], { w: '#ffffff', y: '#ffc23c', g: '#1fb8c8' }),
    ],
    [
      grid(['....o....', '...oyo...', '...oro...', '..bbrBB..', '..bbrBB..', '.bbbbBBB.', 'bbbbbBBBB'], { o: '#ff9a3c', y: '#fff0a0', r: '#ff5a2a', b: '#80606e', B: '#573f54' }),
      grid(['..a...', '..ab..', '.aab..', '.aabb.', 'aaabbb'], { a: '#b08a90', b: '#573f54' }),
    ],
    [
      grid(['...rr..', '...ww..', '...b...', '.bbbbb.', '...b...', '...b...', '..bbb..', '..bbb..', '.bbbbb.'], { r: '#ff5a4a', w: '#ffd0b0', b: '#8a5830' }),
      grid(['.yyyy.', 'yBbbBy', 'yb..by', 'yb..by', 'yBbbBy', '.yyyy.', '..bb..', '.bbbb.'], { y: '#ffca5c', b: '#8a5830', B: '#cf8e3c' }),
    ],
    [
      grid(['....w....', '...wwb...', '...wwb...', '..wwbbb..', '...wbb...', '..wwbbb..', '.wwwbbbb.', '....t....', '....t....'], { w: '#ffffff', b: '#8fc4f0', t: '#4a55a8' }),
      grid(['..w...', '..wc..', '.wcc..', '.wccw.', 'wwccwc', 'wcccwc'], { w: '#ffffff', c: '#7fc8ff' }),
    ],
    [
      grid(['...p....', '..ppP...', '..ppP.p.', 'p.ppPppP', 'pPppPppP', 'pPppPppP'], { p: '#ffd8fb', P: '#c860d8' }),
      grid(['..yy..', '.yyyy.', '.yyyy.', '..yy..', '..g...', '.gg...', '..g...', '..g...'], { y: '#8ff8ff', g: '#7e3cb0' }),
    ],
  ];
  const flag = grid(['orrrrrro', 'orrwrrro', 'orwwwrro', 'orrwrrro', 'orrrrrro', 'oooooooo', 'l.......', 'l.......', 'l.......', 'l.......', 'l.......', 'l.......', 'l.......'], { o: '#7a1430', r: '#f0413c', w: '#fff0b8', l: '#dcd6f2' });
  // The launch star: a hollow star big enough to stand in
  const launch = [0, 1].map((lit) => {
    const p = paper(45, 45);
    for (let y = 0; y < 45; y++)
      for (let x = 0; x < 45; x++) {
        const dx = x - 22,
          dy = y - 23,
          d = Math.hypot(dx, dy),
          a = Math.atan2(dy, dx) + Math.PI / 2;
        const k = Math.abs((((a / (Math.PI * 2)) * 5 + 50.5) % 1) - 0.5) * 2; // 1 at the points
        const edge = 11.5 + 10 * (1 - k) ** 1.1;
        const inner = edge * 0.62;
        if (d > edge || d < inner) continue;
        const rim = d > edge - 1.4 || d < inner + 1;
        p.dot(x, y, lit ? (rim ? '#a4481c' : dx + dy < 0 ? '#fff6c0' : '#ffc93c') : rim ? '#2a2850' : dx + dy < 0 ? '#8d8fc0' : '#5e5f98');
      }
    return p;
  });
  const ring = grid(
    ['....ooooo....', '..oocccccoo..', '.occwooowcco.', '.ocwo...owco.', 'occo.....occo', 'ocwo.....owco', 'ocwo.....owco', 'ocwo.....owco', 'occo.....occo', '.ocwo...owco.', '.occwooowcco.', '..oocccccoo..', '....ooooo....'],
    { o: '#174a8c', c: '#54deff', w: '#e8fdff' },
  );
  // Eyes of the star eater, standing on its skin
  const lid = (open) => {
    const p = paper(31, 20);
    for (let y = 0; y < 20; y++)
      for (let x = 0; x < 31; x++) {
        const dx = (x - 15) / 15,
          dy = (y - 19) / 18;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        let color = d > 0.82 ? '#2b0a28' : dx + dy < -0.6 ? '#e0507a' : '#a02c60';
        if (open) {
          const e = ((x - 15) / 11) ** 2 + ((y - 11) / 7.5) ** 2;
          if (e < 1) color = e > 0.8 ? '#2b0a28' : dy < -0.72 ? '#e8d8a0' : '#fff6d0';
          const i = Math.hypot(x - 15, (y - 11) * 1.05);
          if (i < 5.5) color = i < 2.4 ? '#1a0618' : '#ff7a2a';
          if (Math.hypot(x - 13, y - 9) < 1.5) color = '#ffffff';
        } else if (Math.abs(y - 12 - dx * dx * -4) < 1) color = '#2b0a28';
        p.dot(x, y, color);
      }
    return p;
  };
  const eye = { open: lid(true), shut: lid(false) };
  const scar = grid(['..o.......o..', '...oo...oo...', '.....ooo.....', '...oo.r.oo...', '.oorrrrrrroo.'], { o: '#2b0a28', r: '#6c1c4c' });

  // ---------- pictures for the cards, 80 x 80 ----------
  function scene(draw) {
    const p = paper(80, 80);
    p.c.imageSmoothingEnabled = false;
    draw(p, (s, x, y, k = 1) => p.c.drawImage(s.canvas, x, y, s.w * k, s.h * k));
    return p;
  }
  const ball = (kind, r, cracked) => {
    const p = planet(kind, r, cracked);
    p.c.drawImage(shade(r).canvas, 0, 0);
    return p;
  };
  const faces = {
    hero: scene((p, put) => (put(ball(0, 40), -10, 44), put(hero.air, 20, 4, 2))),
    lava: scene((p, put) => {
      put(ball(1, 40), -10, 34);
      put(hero.fall, 32, 2);
    }),
    gear: scene((p, put) => (put(ball(2, 26), 4, 4), put(urchin, 32, 30))),
    ice: scene((p, put) => (put(ball(3, 22), 12, 34), put(ring, 40, 4, 2), put(hero.air, 4, 8))),
    hole: scene((p, put) => (put(hero.fall, 4, 4), hole(p.c, 46, 46, 22, 1))),
    boss: scene((p, put) => (put(ball(5, 44), -14, 26), put(eye.open, 9, 15, 2))),
    nova: scene((p, put) => {
      for (let y = 40; y < 80; y++) p.dot(0, y, ['#ff5a2a', '#ff9a3c', '#ffd86a', '#fff6d0'][Math.min(3, Math.floor((y - 40) / 10 + ((y % 2) * 0.4)))], 80);
      put(hero.air, 20, 6, 2);
    }),
    star: scene((p, put) => (put(star, 10, 8, 4))),
    gem: scene((p, put) => put(gem, 10, 8, 5)),
  };
  function hole(c, x, y, r, t) {
    for (const [k, color] of [[1, '#3b1a78'], [0.8, '#8a3fd0'], [0.62, '#ff96ec'], [0.5, '#fff0c0'], [0.42, '#04010c']]) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, r * k, r * k * (k > 0.45 ? 0.9 : 1), t, 0, 7);
      c.fill();
    }
  }

  window.GalaxyArt = {
    hero, spin, star, heart, gem, slug, urchin, decor, flag, launch, ring, eye, scar, faces, hole, paper, looks, PAD, mix,
    planet: (kind, r, cracked) => keep(`${kind} ${r} ${!!cracked}`, () => planet(kind, r, cracked)),
    shade: (r) => keep('s' + r, () => shade(r)),
  };
})();
