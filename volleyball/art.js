'use strict';
// People and things, all drawn here pixel by pixel. The red player with the ribbon comes from the arcade cover.
(() => {
  const paper = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    return { canvas, w, h, c, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(x, y, dx, dy)) };
  };
  const mix = (a, b, k) => {
    const n = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    const [p, q] = [n(a), n(b)];
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };
  const dark = (c, k = 0.3) => mix(c, '#2a1040', k),
    light = (c, k = 0.3) => mix(c, '#fff4d8', k);
  const INK = '#2a1430';

  // ---------- shapes without soft edges ----------
  const disc = (p, cx, cy, rx, ry, color) => {
    p.c.fillStyle = color;
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) {
      const w = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
      const a = Math.round(cx - w),
        b = Math.round(cx + w);
      p.c.fillRect(a, y, b - a, 1);
    }
  };
  const poly = (p, pts, color) => {
    p.c.fillStyle = color;
    const ys = pts.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach(([x1, y1], i) => {
        const [x2, y2] = pts[(i + 1) % pts.length],
          at = y + 0.5;
        if (y1 <= at !== y2 <= at) xs.push(x1 + ((at - y1) / (y2 - y1)) * (x2 - x1));
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const a = Math.round(xs[i]),
          b = Math.round(xs[i + 1]);
        if (b > a) p.c.fillRect(a, y, b - a, 1);
      }
    }
  };
  const limb = (c, x0, y0, x1, y1, w0, w1, color, shade) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (const [tint, less] of [[shade, 0], [color, 1]]) {
      c.fillStyle = tint;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          w = Math.max(1, Math.round(w0 + (w1 - w0) * t) - less);
        c.fillRect(Math.round(x0 + (x1 - x0) * t - w / 2 + less * 0.5), Math.round(y0 + (y1 - y0) * t - w / 2 - less * 0.4), w, w);
      }
    }
  };

  // ---------- heads of the small figures, facing right ----------
  const face = [
    '',
    '',
    '',
    '...sssssssss.....',
    '..sssssssssss....',
    '..ssssssssssss...',
    '..ssssssssssss...',
    '..sssswksswkss...',
    '..sssswksswkss...',
    '..ssssssssssss...',
    '..sspssssssmps...',
    '...Sssssssmss....',
    '....SSsssss......',
    '.....SSSS........',
  ];
  const hairs = {
    pony: ['....hhhhhhh......', '..hhLLLhhhhhh....', '.hhLhhhhhhhhhh...', 'hhhhhhhhhhhhhhh..', 'hhhhhhhhhshhhhh..', 'hhhhhhhsshsshsh..', 'hhhhhhssssssss...', 'hhhhH............', '.hhH.............', '.hhH.............', '..hH.............'],
    long: ['....hhhhhhh......', '..hhLLLhhhhhh....', '.hhLhhhhhhhhhh...', 'hhhhhhhhhhhhhhh..', 'hhhhhhhsshhsshh..', 'hhhhhhhsssssssh..', 'hhhhhh...........', 'hhhhH............', 'hhhhH............', 'hhhhH............', 'hhhhH............', 'hhhhHH...........', 'hhhhHHH..........', '.hhhHHH..........', '..hHHH...........'],
    bob: ['....hhhhhhh......', '..hhLLLhhhhhh....', '.hhLhhhhhhhhhh...', '.hhhhhhhhhhhhhh..', 'hhhhhhhhhhhhhhh..', 'hhhhhhhhhhhhhhh..', 'hhhhhhsssshsshh..', 'hhhhh............', 'hhhhh............', 'hhhhH............', 'hhhhH............', '.hhHH............', '..HH.............'],
    bowl: ['....hhhhhhh......', '..hhLLLhhhhhh....', '.hhLhhhhhhhhhh...', '.hhhhhhhhhhhhhh..', '.hhhhhhhhhhhhhh..', '.hhhhhhhhhhhhhh..', '.hhhh............', '.hhH.............', '..hH.............'],
    crop: ['....hhhhhhh......', '..hhLLhhhhhhh....', '.hhhhhhhhhhhhh...', '.hhhhhhhhhhhhh...', '.hhhhhhssshsss...', '.hhhh............', '.hhH.............', '..hH.............'],
    spike: ['..h..hh..hh......', '.hhhhhhLhhhhh.h..', 'hhhhLLhhhhhhhhh..', '.hhhhhhhhhhhhhhh.', 'hhhhhhhhhhhhhhh..', '.hhhhhhhsshhshh..', 'hhhhhh..s..h.....', '.hhhH............', 'hhhH.............', '..hH.............'],
    swept: ['......hhhhhhh....', '...hhhLLLhhhhhh..', '..hhhLhhhhhhhhhh.', '.hhhhhhhhhhhhhhh.', '.hhhhhhhhhhhssh..', '.hhhhhhhsssss....', '.hhhhh...........', '.hhhH............', '..hH.............'],
    braid: ['....hhhhhhh......', '..hhLLLhhhhhh....', '.hhLhhhhhhhhhh...', '.hhhhhhhhhhhhhh..', 'hhhhhhhhshhhhhh..', 'hhhhhhhsssshhs...', 'hhhhhh...........', '.hhhH............', '.hhH.............', '.hhH.............'],
    buns: ['.hh........hh....', 'hhhhhhhhhhhhhh...', 'hhhhLLLhhhhhhh...', '.hhLhhhhhhhhhhh..', '.hhhhhhhhhhhhhh..', '.hhhhhhsshhsshh..', '.hhhhhs..........', '.hhhH............', '..hH.............'],
    bun: ['...hhhh..........', '..hhLhhh.........', '..hhhhhhhhhh.....', '.hhhLLLhhhhhhh...', '.hhhhhhhhhhhhhh..', '.hhhhhhhsssshhh..', '.hhhhh...........', '.hhhH............', '..hH.............'],
    perm: ['...hhhhhhhhh.....', '.hhhLhhLhhLhhh...', 'hhLhhhhhhhhhLhh..', 'hhhhhLhhhLhhhhhh.', 'hLhhhhhhhhhhhhhh.', 'hhhhhhhhsshhsshh.', 'hhLhhhh..........', 'hhhhhH...........', 'hhLhH............', '.hhhH............', '..hH.............'],
    curly: ['..hhh.hhhh.hhh...', '.hLLhhhLLhhhLhh..', 'hhhhhhhhhhhhhhhh.', 'hhLhhhhhhhhhhhLh.', 'hhhhhhhhhhhhhhhh.', 'hhhhhhhhsshhsshh.', 'hhLhhhh......hhh.', 'hhhhhhH......hh..', 'hhLhhH...........', 'hhhhhH...........', '.hhhH............'],
    bald: ['', '....sssssss......', '..ssllssssssss...', '..slssssssssss...'],
  };
  // On top of the hair
  const wear = {
    band: { 3: '.iiiiiiiiiiiii...', 4: '.IIIIIIIIIIIII...' },
    visor: { 3: '.iiiiiiiiiiiiiii.', 4: '.IIIIIIIIIIIIIIII' },
    hood: { 0: '....iiiiiiii.....', 1: '..iiIIiiiiiiii...', 2: '.iiiiiiiiiiiiii..', 3: '.iiiiiiiiiiiiiii.', 4: 'iiiiii...........', 5: 'iiiii............', 6: 'iiiii............', 7: 'iiii.............', 8: 'iiii.............', 9: 'iiii.............', 10: 'iiii.............', 11: '.iii.............', 12: '..iii............' },
    goggles: { 3: '.kkkkkkaakkaak...', 4: '.kkkkkkaakkaak...' },
    glasses: { 7: '......k..k..k....', 8: '....kkk..k..k....', 9: '......kkk.kk.....' },
    ears: { '-6': '...ww...ww.......', '-5': '..wwpw..wwpw.....', '-4': '..wwpw..wwpw.....', '-3': '..wwpw..wwpw.....', '-2': '...wpw...wpw.....', '-1': '...www...www.....', 0: '....ww....ww.....' },
    nose: { 9: '..........rr.....', 10: '..........rr.....' },
    mustache: { 10: '........kkkk.....', 11: '.......kk..kk....' },
    pin: { 3: '...ii............', 4: '...ii............' },
    flower: { 2: '..ii.............', 3: '.iyyi............', 4: '..ii.............' },
    plaster: { 9: '..........ww.....' },
    scarf: {},
    ribbon: {},
  };
  function head(look, trim, mood) {
    const up = look.item === 'ears' ? 6 : 0,
      p = paper(17, 16 + up),
      colors = { s: look.skin, S: dark(look.skin, 0.22), l: light(look.skin, 0.5), h: look.hair, H: dark(look.hair, 0.35), L: light(look.hair, 0.35), w: '#ffffff', k: INK, p: mix(look.skin, '#ff6a5a', 0.45), m: '#b03a3a', i: trim, I: dark(trim, 0.25), a: '#8ff0ff', r: '#ff4a3a', y: '#fff07a' };
    const lay = (rows) => {
      for (const y in rows) [...rows[y]].forEach((k, x) => colors[k] && p.dot(x, +y + up, colors[k]));
    };
    lay(face);
    if (mood === 'shut') for (const y of [7, 8]) p.dot(6, y + up, y === 7 ? look.skin : INK, 2, 1), p.dot(10, y + up, y === 7 ? look.skin : INK, 2, 1);
    if (mood === 'shout') p.dot(9, 10 + up, '#8a1c2c', 3, 2), p.dot(9, 10 + up, '#ffffff', 3, 1);
    lay(hairs[look.style]);
    lay(wear[look.item] || {});
    p.up = up;
    return p;
  }

  // ---------- the moving figure ----------
  // Every angle is measured from straight down and grows towards the front; "lean" from straight up.
  const poses = {
    idle: { hip: 20, lean: 0.08, aF: [0.3, 0.6], aB: [-0.2, 0.4], lF: [0.14, 0], lB: [-0.16, -0.1] },
    ready: { hip: 17, lean: 0.42, aF: [0.75, 1.5], aB: [0.55, 1.35], lF: [0.72, -0.3], lB: [0.02, -0.75] },
    dig: { hip: 15, lean: 0.4, aF: [1.02, 1.12], aB: [0.98, 1.08], lF: [0.95, -0.25], lB: [0.1, -1] },
    bumped: { hip: 19, lean: 0.12, aF: [1.5, 1.6], aB: [1.45, 1.55], lF: [0.5, -0.15], lB: [-0.15, -0.5] },
    set: { hip: 17, lean: -0.05, aF: [2.2, 3.3], aB: [2.4, 3.4], lF: [0.6, -0.3], lB: [0, -0.7] },
    pushed: { hip: 21, lean: -0.05, aF: [2.85, 2.95], aB: [2.95, 3.05], lF: [0.1, 0], lB: [-0.2, -0.15] },
    wind: { hip: 20, lean: -0.32, aF: [2.3, 2.5], aB: [-1.75, -3.3], lF: [0.1, -1.25], lB: [-0.55, -1.75] },
    hit: { hip: 20, lean: 0.35, aF: [0.5, -0.3], aB: [2.65, 2.3], lF: [0.55, -0.2], lB: [-0.2, -0.9] },
    after: { hip: 20, lean: 0.5, aF: [-0.5, -0.9], aB: [1.2, 0.7], lF: [0.5, 0.1], lB: [-0.1, -0.5] },
    wall: { hip: 20, lean: 0.06, aF: [2.95, 3.0], aB: [3.05, 3.1], lF: [0.15, -0.5], lB: [-0.1, -0.8] },
    dive: { hip: 9, lean: 1.42, aF: [1.75, 1.62], aB: [1.6, 1.5], lF: [-1.35, -1.6], lB: [-1.15, -1.9] },
    lie: { hip: 4, lean: 1.5, aF: [1.7, 1.55], aB: [1.5, 1.5], lF: [-1.5, -1.55], lB: [-1.4, -1.7] },
    hold: { hip: 20, lean: 0.05, aF: [0.9, 1.7], aB: [0.6, 1.5], lF: [0.2, 0], lB: [-0.2, -0.1] },
    throw: { hip: 19, lean: -0.15, aF: [2.6, 2.75], aB: [-0.7, -0.4], lF: [0.35, 0], lB: [-0.25, -0.4] },
    cheer: { hip: 21, lean: -0.1, aF: [2.6, 3], aB: [-2.6, -3], lF: [0.35, -0.2], lB: [-0.35, -0.6] },
    sad: { hip: 16, lean: 0.75, aF: [0.5, 0.1], aB: [0.3, 0], lF: [0.6, -0.35], lB: [0.25, -0.6] },
  };
  const runAt = (t) => {
    const a = Math.sin(t),
      b = Math.cos(t);
    const leg = (s, c) => [s * 0.95 + 0.1, s * 0.95 - 0.35 - Math.max(0, c) * 1.25];
    return { hip: 19 + Math.abs(b) * 1.6, lean: 0.3, aF: [-a * 0.9, -a * 0.9 + 1.3], aB: [a * 0.9, a * 0.9 + 1.3], lF: leg(a, b), lB: leg(-a, -b) };
  };
  const blend = (a, b, k) => {
    const n = (x, y) => x + (y - x) * k;
    const o = { hip: n(a.hip, b.hip), lean: n(a.lean, b.lean) };
    for (const j of ['aF', 'aB', 'lF', 'lB']) o[j] = [n(a[j][0], b[j][0]), n(a[j][1], b[j][1])];
    return o;
  };
  const SIZE = 112,
    MID = 56,
    FLOOR = 92; // where the feet stand on the scratch paper
  const raw = paper(SIZE, SIZE),
    ink = paper(SIZE, SIZE);
  const joint = (x, y, a, l) => [x + Math.sin(a) * l, y + Math.cos(a) * l];

  // Clothes and heads are made once per player.
  function dress(person, colors) {
    const l = person.look;
    return {
      look: l,
      shirt: colors[0],
      shirtS: dark(colors[0], 0.32),
      trim: colors[1],
      skin: l.skin,
      skinS: dark(l.skin, 0.25),
      far: dark(l.skin, 0.38),
      heads: Object.fromEntries(['', 'shut', 'shout'].map((m) => [m, head(l, l.item === 'flower' ? '#ff7a9c' : l.item === 'pin' ? '#ff7a5a' : l.item === 'visor' || l.item === 'hood' ? colors[0] : colors[1], m)])),
      tail: l.style === 'pony' ? 6 : l.style === 'braid' ? 7 : 0,
      hair: l.hair,
      hairS: dark(l.hair, 0.35),
      hairL: light(l.hair, 0.3),
      ribbon: l.item === 'ribbon' ? '#ff3b30' : l.item === 'flower' ? '#ff7a9c' : colors[1],
      scarf: l.item === 'scarf',
      heavy: person.reach > 2 && person.speed < 1,
    };
  }
  // Draws on ctx with the feet at x, y. "swing" holds the points of a pony tail between frames.
  function figure(ctx, x, y, pose, kit, facing, { mood = '', tail, glow = '' } = {}) {
    const c = raw.c;
    c.clearRect(0, 0, SIZE, SIZE);
    const hx = MID,
      hy = FLOOR - pose.hip,
      sx = hx + Math.sin(pose.lean) * 13,
      sy = hy - Math.cos(pose.lean) * 13;
    const leg = ([a, b], far) => {
      const [kx, ky] = joint(hx + (far ? -1 : 1), hy, a, 10),
        [fx, fy] = joint(kx, ky, b, 9);
      const skin = far ? kit.far : kit.skin;
      limb(c, kx, ky, fx, fy, 4, 3, skin, far ? kit.far : kit.skinS);
      limb(c, hx + (far ? -1 : 1), hy, kx, ky, 6, 4, skin, far ? kit.far : kit.skinS);
      limb(c, kx, ky, kx + (fx - kx) * 0.12, ky + (fy - ky) * 0.12, 5, 5, far ? '#241a3a' : '#3a2c50', '#241a3a');
      // shoe, pointing on from the shin
      const f = b * 0.5 + 1.45;
      const [tx, ty] = joint(fx, fy, f, 4);
      limb(c, fx, fy, tx, ty, 4, 3, far ? '#c8c0d8' : '#ffffff', far ? '#9a90b4' : '#c8c0d8');
      // shorts
      const [ox, oy] = joint(hx, hy, a, 5);
      limb(c, hx, hy, ox, oy, 7, 6, far ? kit.shirtS : kit.trim === '#ffffff' ? kit.shirt : kit.shirt, kit.shirtS);
    };
    const arm = ([a, b], far) => {
      const ax = sx + (far ? 2 : -1),
        up = Math.abs(a) > 1.6 ? 1 : 0, // the shoulder lifts with the arm
        [ex, ey] = joint(ax, sy + 2 - up * 2, a, 9),
        [wx, wy] = joint(ex, ey, b, 9);
      limb(c, ax, sy + 2 - up, ex, ey, 4, 3, far ? kit.far : kit.skin, far ? kit.far : kit.skinS);
      limb(c, ex, ey, wx, wy, 3, 3, far ? kit.far : kit.skin, far ? kit.far : kit.skinS);
      const [bx, by] = joint(ex, ey, b, 7);
      c.fillStyle = far ? kit.shirtS : kit.trim;
      c.fillRect(Math.round(bx) - 2, Math.round(by) - 1, 3, 2);
      limb(c, wx, wy, wx, wy, 4, 4, far ? kit.far : kit.skin, far ? kit.far : kit.skinS);
    };
    arm(pose.aF, true);
    leg(pose.lB, true);
    leg(pose.lF, false);
    limb(c, hx, hy, sx, sy + 1, 8, kit.heavy ? 11 : 9, kit.shirt, kit.shirtS);
    // a stripe down the side, the number, and the neck
    limb(c, hx - 1, hy - 3, sx - 2, sy + 3, 2, 2, kit.trim, kit.trim);
    const hdx = sx + Math.sin(pose.lean) * 4,
      hdy = sy - Math.cos(pose.lean) * 4;
    limb(c, sx, sy, hdx, hdy, 4, 4, kit.skin, kit.skinS);
    const h = kit.heads[mood] || kit.heads[''];
    const tilt = Math.min(1, Math.abs(pose.lean) / 1.4);
    const left = Math.round(hdx - 7 + Math.sin(pose.lean) * 6),
      top = Math.round(hdy - 13 + (1 - Math.cos(pose.lean)) * 7) - h.up;
    if (kit.tail) {
      const rx = left + 1,
        ry = top + h.up + 5;
      let px = rx,
        py = ry;
      const pull = tail || { x: -1, y: 0.4 };
      for (let i = 1; i <= kit.tail; i++) {
        const k = i / kit.tail,
          nx = px + (pull.x * 2.4 - 0.4) * (1 - k * 0.2),
          ny = py + pull.y * 2.2 * (0.55 + k) + Math.sin((pull.t || 0) * 9 - i * 0.9) * 0.7;
        const w = kit.look.style === 'braid' ? (i % 2 ? 4 : 3) : i === kit.tail ? 3 : 6 - Math.abs(k - 0.45) * 4;
        limb(c, px, py, nx, ny, w, w, i % 2 && kit.look.style === 'braid' ? kit.hairL : kit.hair, kit.hairS);
        (px = nx), (py = ny);
      }
      c.fillStyle = kit.ribbon;
      c.fillRect(rx - 2, ry - 3, 3, 6);
      if (kit.look.item === 'ribbon') {
        limb(c, rx - 1, ry - 2, rx - 4 + pull.x, ry - 5 + pull.y * 2, 3, 2, kit.ribbon, '#a81c24');
        limb(c, rx - 1, ry + 1, rx - 5 + pull.x * 3, ry + 3 + pull.y * 3, 2, 3, kit.ribbon, '#a81c24');
      }
    }
    // a raised arm passes behind the head, so that the face stays visible
    const raised = Math.abs(pose.aB[0]) > 1.6;
    if (raised) arm(pose.aB, false);
    c.drawImage(h.canvas, left, top);
    if (kit.scarf) {
      limb(c, hdx - 4, hdy + 2, hdx + 3, hdy + 2, 4, 3, kit.trim, kit.shirtS);
      const t = tail || { x: -1, y: 0.4, t: 0 };
      limb(c, hdx - 4, hdy + 2, hdx - 9 + t.x * 4, hdy + 3 + t.y * 4 + Math.sin((t.t || 0) * 8) * 2, 3, 4, kit.trim, kit.shirtS);
    }
    if (!raised) arm(pose.aB, false);
    // the outline
    const o = ink.c;
    o.globalCompositeOperation = 'copy';
    o.drawImage(raw.canvas, 0, 0);
    o.globalCompositeOperation = 'source-in';
    o.fillStyle = glow || INK;
    o.fillRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (facing < 0) ctx.scale(-1, 1);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(ink.canvas, dx - MID, dy - FLOOR);
    ctx.drawImage(raw.canvas, -MID, -FLOOR);
    ctx.restore();
  }

  // ---------- portraits for the cards ----------
  function portrait(p, look, colors, ox, oy, mood = 'smile') {
    const s = look.skin,
      S = dark(s, 0.2),
      h = look.hair,
      H = dark(h, 0.35),
      L = light(h, 0.32),
      X = (v) => v + ox,
      Y = (v) => v + oy;
    const D = (x, y, a, b, c) => disc(p, X(x), Y(y), a, b, c),
      P = (pts, c) => poly(p, pts.map(([x, y]) => [X(x), Y(y)]), c),
      R = (x, y, w, t, c) => p.dot(X(x), Y(y), c, w, t);
    const st = look.style,
      it = look.item;
    const old = it === 'glasses';
    // behind the head
    if (st === 'pony') P([[8, 22], [-2, 12], [-10, 20], [-13, 38], [-8, 50], [-6, 40], [0, 34], [8, 34]], INK), P([[8, 23], [-1, 14], [-8, 21], [-11, 37], [-8, 45], [-5, 37], [1, 31], [8, 32]], h), P([[-2, 18], [-8, 24], [-9, 34], [-5, 28]], L);
    if (st === 'braid') for (let i = 0; i < 5; i++) D(5 - (i % 2) * 2, 44 + i * 8, 6, 5.5, INK), D(5 - (i % 2) * 2, 44 + i * 8, 5, 4.5, i % 2 ? L : h);
    if (st === 'long') P([[8, 20], [48, 20], [54, 66], [40, 72], [14, 72], [2, 66]], INK), P([[9, 21], [47, 21], [52, 65], [40, 70], [15, 70], [4, 65]], h), P([[10, 40], [14, 70], [8, 66]], H);
    if (st === 'bob') D(28, 32, 23, 24, INK), D(28, 32, 22, 23, h);
    if (st === 'perm' || st === 'curly') for (let i = 0; i < 11; i++) { const a = 2.6 + (i / 10) * 4.2; D(28 + Math.cos(a) * 19, 28 + Math.sin(a) * 18, 8.5, 8.5, INK); }
    if (st === 'perm' || st === 'curly') for (let i = 0; i < 11; i++) { const a = 2.6 + (i / 10) * 4.2; D(28 + Math.cos(a) * 19, 28 + Math.sin(a) * 18, 7.5, 7.5, h); D(26 + Math.cos(a) * 19, 26 + Math.sin(a) * 18, 3, 2.4, L); }
    if (st === 'buns') for (const x of [9, 47]) D(x, 12, 9, 9, INK), D(x, 12, 8, 8, h), D(x - 2, 9, 3, 2.4, L);
    if (st === 'bun') D(28, 5, 11, 9, INK), D(28, 5, 10, 8, h), D(25, 2, 4, 2.5, L);
    if (it === 'ears') for (const x of [18, 38]) D(x, -6, 6, 17, INK), D(x, -6, 5, 16, '#ffffff'), D(x, -5, 2.4, 12, '#ffb0c4');
    if (it === 'ribbon') P([[6, 16], [-6, 6], [-9, 17], [2, 21]], INK), P([[5, 16], [-5, 8], [-7, 16], [2, 20]], '#ff3b30'), P([[6, 20], [-7, 24], [-3, 34], [6, 26]], INK), P([[5, 21], [-5, 25], [-2, 32], [5, 25]], '#d8241c');
    // shoulders, shirt, neck
    P([[4, 80], [8, 66], [20, 60], [36, 60], [48, 66], [52, 80]], INK);
    P([[5, 80], [9, 67], [20, 61], [36, 61], [47, 67], [51, 80]], s);
    P([[14, 80], [15, 64], [21, 61], [28, 68], [35, 61], [41, 64], [42, 80]], colors[0]);
    P([[36, 80], [37, 64], [41, 64], [42, 80]], dark(colors[0]));
    P([[15, 64], [21, 61], [28, 68], [28, 71], [18, 65]], colors[1]);
    P([[41, 64], [35, 61], [28, 68], [28, 71], [38, 65]], colors[1]);
    R(23, 50, 10, 13, S);
    if (it === 'scarf') D(28, 60, 15, 6, INK), D(28, 60, 14, 5, colors[1]), R(17, 61, 22, 2, dark(colors[1], 0.2));
    // face
    D(28, 34, 19, 20, INK);
    D(10, 36, 4, 5, INK), D(46, 36, 4, 5, INK), D(10, 36, 3, 4, S), D(46, 36, 3, 4, S);
    D(28, 34, 18, 19, s);
    P([[14, 46], [42, 46], [34, 54], [22, 54]], S);
    D(28, 44, 14, 7.5, s);
    D(16, 41, 4, 2.4, mix(s, '#ff6a5a', 0.38)), D(40, 41, 4, 2.4, mix(s, '#ff6a5a', 0.38));
    // eyes
    for (const x of [20, 36]) {
      if (old || mood === 'joy') {
        for (let i = -3; i <= 3; i++) R(x + i, 35 - Math.round(2.4 * Math.cos(i / 2.4)) + (old && mood !== 'joy' ? 1 : 0), 1, 2, INK);
      } else {
        D(x, 35, 4.6, 5.4, INK), D(x, 36, 3.7, 4.2, '#ffffff'), D(x + 0.5, 36, 2.8, 4, look.eye), D(x + 0.5, 37, 1.6, 2, INK), R(x - 1, 33, 2, 2, '#ffffff');
      }
      R(x - 4, mood === 'proud' ? 27 : 26, 8, 2, H);
    }
    if (mood === 'proud') R(24, 28, 2, 2, H), R(30, 28, 2, 2, H);
    R(28, 40, 2, 1, S);
    if (mood === 'proud') R(25, 46, 7, 1, '#8a2c34'), R(31, 45, 2, 1, '#8a2c34');
    else if (mood === 'sad') R(25, 46, 6, 1, '#8a2c34');
    else D(28, 45.5, 5, 3, '#8a1c2c'), R(24, 43, 9, 2, '#ffffff'), R(23, 42, 11, 1, s);
    // hair in front
    const fringe = {
      pony: [[9, 32], [8, 20], [16, 11], [30, 9], [42, 14], [48, 24], [47, 34], [43, 26], [40, 30], [36, 22], [31, 28], [27, 20], [20, 29], [18, 22], [13, 32]],
      long: [[8, 40], [8, 20], [16, 11], [30, 9], [42, 13], [48, 22], [48, 40], [44, 28], [30, 14], [24, 24], [14, 30]],
      bob: [[7, 38], [7, 20], [16, 10], [30, 8], [42, 12], [49, 22], [49, 38], [45, 27], [38, 28], [28, 25], [18, 28], [11, 27]],
      bowl: [[9, 32], [8, 20], [15, 11], [28, 8], [41, 11], [48, 20], [47, 32], [43, 26], [13, 26]],
      crop: [[10, 30], [9, 20], [16, 12], [28, 9], [40, 12], [47, 20], [46, 30], [43, 22], [30, 19], [14, 22]],
      spike: [[9, 34], [4, 24], [9, 22], [5, 12], [14, 15], [14, 4], [23, 11], [29, 0], [34, 10], [44, 4], [43, 14], [52, 14], [47, 22], [51, 28], [46, 34], [43, 25], [38, 29], [34, 21], [28, 28], [24, 20], [18, 28], [14, 24]],
      swept: [[9, 34], [8, 20], [18, 9], [34, 6], [50, 8], [54, 14], [48, 20], [47, 30], [42, 20], [28, 24], [14, 25]],
      braid: [[9, 36], [8, 20], [16, 11], [30, 9], [42, 13], [48, 24], [47, 34], [42, 24], [28, 17], [18, 26], [13, 36]],
      buns: [[9, 34], [8, 20], [16, 11], [28, 9], [40, 11], [48, 20], [47, 34], [43, 25], [36, 28], [28, 21], [20, 28], [13, 25]],
      bun: [[9, 34], [8, 20], [16, 11], [28, 9], [40, 11], [48, 20], [47, 34], [42, 22], [28, 15], [14, 22]],
      perm: [[8, 30], [9, 18], [18, 11], [38, 11], [47, 18], [48, 30], [42, 22], [34, 24], [28, 20], [21, 24], [14, 22]],
      curly: [[8, 30], [9, 18], [18, 11], [38, 11], [47, 18], [48, 30], [42, 24], [35, 27], [28, 22], [21, 27], [14, 24]],
    }[st];
    if (fringe) {
      const grow = fringe.map(([x, y]) => [x + Math.sign(x - 28) * 1.2, y - (y < 20 ? 1.4 : -0.6)]);
      st === 'perm' || st === 'curly' || P(grow, INK), P(fringe, h);
      P([[14, 17], [20, 12], [31, 11], [28, 14], [19, 16]], L);
      if (st === 'long' || st === 'bob') R(8, 30, 3, 14, H), R(46, 30, 2, 14, H);
    } else D(22, 20, 5, 2.5, light(s, 0.5));
    // things worn
    if (it === 'band') P([[8, 21], [48, 21], [48, 26], [8, 26]], colors[1]), R(8, 25, 40, 1, dark(colors[1], 0.3));
    if (it === 'visor') P([[8, 19], [48, 19], [56, 26], [48, 27], [8, 25]], INK), P([[9, 20], [47, 20], [54, 25], [9, 24]], colors[0]);
    if (it === 'hood') { P([[4, 62], [2, 26], [12, 6], [28, 0], [44, 6], [54, 26], [52, 62], [46, 58], [48, 28], [40, 15], [28, 11], [16, 15], [8, 28], [10, 58]], INK); P([[6, 60], [4, 26], [13, 8], [28, 2], [43, 8], [52, 26], [50, 60], [48, 56], [50, 28], [41, 13], [28, 9], [15, 13], [6, 28], [8, 56]], colors[0]); }
    if (it === 'goggles') { R(8, 18, 40, 4, INK); for (const x of [19, 37]) D(x, 20, 7.5, 5.5, INK), D(x, 20, 6, 4, '#7fe0f4'), D(x - 2, 18.5, 2, 1.2, '#ffffff'); }
    if (it === 'glasses') { for (const x of [20, 36]) for (let a = 0; a < 40; a++) R(Math.round(x + Math.cos(a / 6.36) * 6.4), Math.round(35 + Math.sin(a / 6.36) * 6), 1, 1, '#6a3a4a'); R(26, 34, 4, 1, '#6a3a4a'); }
    if (it === 'nose') D(28, 40, 4, 4, INK), D(28, 40, 3.2, 3.2, '#ff4a3a'), R(26, 38, 2, 1, '#ffd0c0');
    if (it === 'mustache') P([[28, 41], [18, 44], [12, 41], [18, 48], [28, 45], [38, 48], [44, 41], [38, 44]], '#2a1a14');
    if (it === 'pin') P([[11, 18], [18, 14], [20, 17], [13, 21]], '#ff7a5a'), R(14, 17, 2, 1, '#ffe0d0');
    if (it === 'flower') { for (let i = 0; i < 5; i++) D(13 + Math.cos(i * 1.257) * 4, 18 + Math.sin(i * 1.257) * 4, 3, 3, '#ff7a9c'); D(13, 18, 2.2, 2.2, '#fff07a'); }
    if (it === 'plaster') P([[34, 40], [44, 37], [45, 40], [35, 43]], '#fff0d8');
    if (it === 'ribbon') P([[8, 22], [48, 15], [48, 18], [9, 26]], '#ff3b30');
  }
  // Two people side by side on a card
  function pair(canvas, two, colors, sky, mood) {
    const p = paper(112, 84),
      far = paper(112, 84),
      [a, z] = two;
    const g = p.c.createLinearGradient(0, 0, 0, 84);
    sky.forEach((k, i) => g.addColorStop(i / (sky.length - 1), k));
    p.c.fillStyle = g;
    p.c.fillRect(0, 0, 112, 84);
    p.dot(0, 62, 'rgba(255,255,255,0.25)', 112, 1);
    portrait(far, z.look, colors, 52, 9, mood);
    p.c.drawImage(far.canvas, 0, 0);
    portrait(p, a.look, colors, 4, 6, mood);
    canvas.width = 112;
    canvas.height = 84;
    canvas.getContext('2d').drawImage(p.canvas, 0, 0);
  }

  // ---------- things ----------
  const balls = {};
  // Turning panels in yellow, blue and white, like the one on the cover
  for (const [kind, r, tones] of [['ball', 6, ['#ffd23c', '#2f6fd8', '#ffffff']], ['beach', 9, ['#ff5a5a', '#ffffff', '#3cc4e8', '#ffd84f']]]) {
    balls[kind] = Array.from({ length: 16 }, (_, k) => {
      const n = r * 2 + 3,
        p = paper(n, n),
        m = n / 2;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const dx = x + 0.5 - m,
            dy = y + 0.5 - m,
            d = Math.hypot(dx, dy);
          if (d > r + 1) continue;
          if (d > r) {
            p.dot(x, y, INK);
            continue;
          }
          const a = Math.atan2(dy, dx) + (k / 16) * Math.PI * 2 + d * 0.13,
            i = Math.floor(((a / (Math.PI * 2)) * (kind === 'ball' ? 6 : 8)) % 60 + 60);
          let col = tones[i % tones.length];
          if (dx + dy > r * 0.75) col = dark(col, 0.25);
          if (dx + dy < -r * 0.85) col = light(col, 0.5);
          p.dot(x, y, col);
        }
      return p;
    });
  }
  const grid = (rows, colors) => {
    const p = paper(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((k, x) => colors[k] && p.dot(x, y, colors[k])));
    return p;
  };
  const crabTones = { o: INK, r: '#ff6a3c', R: '#c43a2c', w: '#ffffff', k: INK, l: '#ffb07a' };
  const crabs = [
    ['.oo..........oo.', 'orro..o..o..orro', 'orRo.owoowo.oRro', '.oro.okooko.oro.', '..oooorrrroooo..', '...orllrrrrro...', '..oorrrrrrrRoo..', '.o.oRRrrrRRo.o..', '...o.oo..oo.o...'],
    ['................', '.oo...o..o...oo.', 'orro.owoowo.orro', 'orRo.okooko.oRro', '.ooooorrrrooooo.', '...orllrrrrro...', '.ooorrrrrrrRooo.', '...oRRrrrRRo....', '..o.oo..oo.o....'],
  ].map((g) => grid(g, crabTones));
  const cart = grid(
    [
      '......oooooooooooooooooo......',
      '....oorrwwrrwwrrwwrrwwrroo....',
      '...orrrwwrrrwwrrwwrrrwwrrro...',
      '..orrrwwrrrwwwrrwwwrrrwwrrro..',
      '..ooooooooooooooooooooooooo...',
      '....obo................obo....',
      '....obo....www.........obo....',
      '....obo...wccww........obo....',
      '....obo..wwccccw..pp...obo....',
      '....obo..ooooooo.oooo..obo....',
      '....obo...ogggo..oyyo..obo....',
      '..ooooooooooooooooooooooooo...',
      '..obBBbbbbbbbbbbbbbbbbbbBBo...',
      '..obbbbwwwwwwwwwwwwwwwbbbbo...',
      '..obbbbwkwkkwkwkwkkkwwbbbbo...',
      '..obbbbwwwwwwwwwwwwwwwbbbbo...',
      '..oBBBBBBBBBBBBBBBBBBBBBBBo...',
      '...ooooooooooooooooooooooo....',
      '.....owwo...........owwo......',
      '....owkkwo.........owkkwo.....',
      '....owkkwo.........owkkwo.....',
      '.....oooo...........oooo......',
    ],
    { o: INK, r: '#ff5a5a', w: '#fff6e8', b: '#c8844a', B: '#94562e', c: '#9ce8ff', g: '#5cb0d8', p: '#ff9cb8', y: '#ffd84f', k: '#7a3a4a' },
  );

  window.VolleyArt = { paper, mix, dark, light, disc, poly, limb, grid, poses, runAt, blend, dress, figure, portrait, pair, balls, crabs, cart, INK };
})();
