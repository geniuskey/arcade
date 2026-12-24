'use strict';
// Every picture is drawn here, pixel by pixel, in the colours of the arcade cover.
// Ships are drawn round their middle at the waterline; `ox`, `oy` say where that is on the paper.
(() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paper = (w, h, ox = 0, oy = 0) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    return { canvas, w, h, c, ox, oy, dot: (x, y, color, dx = 1, dy = 1) => ((c.fillStyle = color), c.fillRect(Math.round(x + ox), Math.round(y + oy), dx, dy)) };
  };
  const grid = (rows, colors) => {
    const p = paper(Math.max(...rows.map((r) => r.length)), rows.length);
    rows.forEach((row, y) => [...row].forEach((k, x) => colors[k] && p.dot(x, y, colors[k])));
    return p;
  };
  const line = (p, x0, y0, x1, y1, color, w = 1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) p.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, color, w, w);
  };

  // ---------- people, 12 wide and 17 high ----------
  const hats = {
    me: ['....ooooo...', '..ooNNNNNoo.', '.ogNNNNNNNgo', 'oNNggggggNNo', '.oohhsssso..'],
    green: ['............', '...ooooo....', '..oGGGGGo...', '.oGGGGGGGo..', '.oGGsssssoo.'],
    yellow: ['...oooooo...', '..oYYYYYYo..', '.oYYYYYYYYo.', 'oyyyyyyyyyyo', '.ohhsssso...'],
    blue: ['............', '..oooooo....', '.oBBBBBBo...', '.oBBBBBBBBo.', '.ohhssssoo..'],
    pirate: ['....oooo....', '...oPPPPo...', '..oPPPPPPo..', '.oPPPPPPPPo.', '.oPPkkkkko..'],
  };
  const faces = {
    me: ['..ohsseseo..', '..ohsssss o.'.replace(' ', 's'), '...osssmo...'],
    green: ['..osseseso..', '..osssssso..', '...ossmso...'],
    yellow: ['..ohsseseo..', '..ohssssso..', '...ossmso...'],
    blue: ['..ohsseseo..', '..owwwwwwo..', '...owwwwo...'],
    pirate: ['..oPkrkrko..', '..oPkkkkko..', '...oPPPPo...'],
  };
  const bodies = {
    stand: ['..otttttto..', '.ottttgttto.', '.osttttttso.', '..obbbbbbo..', '..opppppo...'],
    work: ['..otttttooo.', '.ottttgtttso', '..otttttooo.', '..obbbbbbo..', '..opppppo...'],
    climb: ['.osttttttso.', '.ottttttt o.'.replace(' ', 't'), '..otttttto..', '..obbbbbbo..', '..opppppo...'],
  };
  const legs = {
    a: ['..oppoppo...', '..oppoppo...', '..okkokko...', '..oooooooo..'],
    b: ['..opppppo...', '.oppoopppo..', '.okko.okko..', '.oooo.oooo..'],
    c: ['..opppppo...', '...oppppo...', '...okkko....', '...ooooo....'],
  };
  const skin = { o: '#1d1028', s: '#f4b98a', m: '#c8674e', e: '#241326', h: '#d8662a' };
  const looks = {
    me: { ...skin, N: '#23306e', g: '#ffcf57', t: '#1fa0a0', b: '#7a3a20', p: '#f3e6cc', k: '#3a2030' },
    green: { ...skin, G: '#4fae4a', t: '#f0e8d6', g: '#d8c9a8', b: '#5a3a24', p: '#5b6fae', k: '#3a2430' },
    yellow: { ...skin, Y: '#ffd75e', y: '#d99a34', t: '#e0603f', g: '#ffd75e', b: '#5a3a24', p: '#4a5a86', k: '#3a2430', h: '#5a3020' },
    blue: { ...skin, B: '#3b7fd4', w: '#eee6da', t: '#3a5f9a', g: '#ffe9b0', b: '#5a3a24', p: '#7d6a58', k: '#3a2430', h: '#d8d0c8', s: '#c98a62' },
    pirate: { ...skin, P: '#5d3c86', k: '#1a0f26', r: '#ff5a4e', t: '#3f2a62', g: '#9a74c8', b: '#8a2f3e', p: '#33264e', s: '#a68cc0' },
  };
  const people = {};
  for (const id in looks) {
    const make = (body, leg) => grid([...hats[id], ...faces[id], ...bodies[body], ...legs[leg]], looks[id]);
    people[id] = { stand: make('stand', 'a'), walk1: make('stand', 'b'), walk2: make('stand', 'c'), work: make('work', 'a'), work2: make('stand', 'a'), climb1: make('climb', 'b'), climb2: make('climb', 'c') };
  }
  const crewOf = ['green', 'yellow', 'blue'];

  // ---------- our ship ----------
  const wood = { edge: '#2a1118', dark: '#5a2a1a', mid: '#8a4724', light: '#b56a34', gold: '#f0b042', goldDark: '#a8661e' };
  const top = (x) => (x < -56 ? -40 : x > 72 ? -36 - ((x - 72) / 26) * 7 : -35);
  const bottom = (x) => (x > 58 ? 26 - ((x - 58) / 42) ** 2 * 62 : x < -68 ? 26 - ((-68 - x) / 27) ** 2 * 58 : 26);
  const L = -94,
    R = 98;
  const inside = [
    [-84, -28, -28, -8], [-26, -28, 26, -8], [28, -28, 84, -8], // gun deck
    [-72, -4, -28, 17], [-26, -4, 26, 17], [28, -4, 72, 17], // hold
  ];
  function planks(p, fit) {
    for (let x = L; x <= R; x++) {
      const a = Math.round(top(x)),
        b = Math.round(bottom(x));
      if (b <= a) continue;
      for (let y = a; y <= b; y++) {
        const row = (y + 60) % 5,
          joint = (x + 200 + Math.floor((y + 60) / 5) * 17) % 34 === 0;
        p.dot(x, y, y === a || y === b ? wood.edge : row === 0 || joint ? wood.dark : row === 1 ? wood.light : wood.mid);
      }
      // gold rail, and a dark tarred bottom
      p.dot(x, a + 1, wood.gold);
      p.dot(x, a + 2, wood.goldDark);
      for (let y = Math.max(19, a); y < b; y++) p.dot(x, y, (x + y) % 7 ? '#3d2236' : '#52304a');
      p.dot(x, b, wood.edge);
    }
    for (const [x, d] of [[L, 1], [R, -1]]) for (let y = Math.round(top(x)); y < bottom(x); y++) p.dot(x, y, wood.edge), p.dot(x + d, y, wood.dark);
    if (fit.plate) {
      for (let x = -78; x < 88; x += 13)
        for (let k = 0; k < Math.min(2, fit.plate); k++) {
          const y = k ? 19 : -7,
            wide = 12;
          if (y + 4 > bottom(x + wide) || y + 4 > bottom(x)) continue;
          p.dot(x, y, '#2b3146', wide, 5);
          p.dot(x, y, '#9fb0c8', wide, 1);
          p.dot(x + 1, y + 1, '#64748f', wide - 2, 3);
          p.dot(x + 1, y + 2, '#c8d6e8');
          p.dot(x + wide - 2, y + 2, '#c8d6e8');
        }
    }
  }
  function ship(fit = {}) {
    const p = paper(244, 190, 112, 132);
    // figurehead and bowsprit
    line(p, 86, -38, 124, -60, wood.edge, 4);
    line(p, 87, -38, 124, -59, wood.light, 2);
    planks(p, fit);
    for (const [r, a0, a1] of [[7, 0, 5.2], [4, 0.6, 6]]) for (let a = a0; a < a1; a += 0.12) p.dot(94 + Math.cos(a) * r, -30 + Math.sin(a) * r, a < 2 ? '#ffe08a' : wood.gold, 2, 2);
    // stern lantern
    p.dot(-95, -52, wood.edge, 1, 12);
    p.dot(-98, -60, wood.edge, 7, 9);
    p.dot(-97, -59, '#ffd86a', 5, 7);
    p.dot(-96, -58, '#fff6c8', 2, 4);
    // rooms, cut open
    inside.forEach(([x0, y0, x1, y1], i) => {
      p.dot(x0 - 1, y0 - 1, wood.edge, x1 - x0 + 2, y1 - y0 + 2);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const warm = Math.max(0, 1 - Math.hypot((x - (x0 + x1) / 2) / 26, (y - y0 - 4) / 17));
        const tones = i === 1 ? ['#3a2030', '#472636', '#58303a', '#6b3c3e'] : i < 3 ? ['#3f2630', '#4e2e34', '#643c38', '#7c4e40'] : ['#2f2338', '#3a2a40', '#4a3546', '#5c444c'];
        const n = Math.min(3, Math.floor(warm * 3.4 + ((x + y) % 2) * 0.35));
        p.dot(x, y, (x - x0) % 9 === 0 ? tones[Math.max(0, n - 1)] : tones[n]);
      }
      p.dot(x0, y1, '#d89850', x1 - x0, 1); // lit floor edge
      if (i !== 1) {
        const m = (x0 + x1) >> 1;
        p.dot(m, y0, wood.edge, 1, 3);
        p.dot(m - 1, y0 + 3, '#ffb84a', 3, 3);
        p.dot(m, y0 + 4, '#fff2b8');
      }
    });
    // openings between the rooms
    for (const [y0, y1] of [[-28, -8], [-4, 17]]) for (const x of [-28, 26]) {
      p.dot(x - 1, y0 + 2, '#33202c', 4, y1 - y0 - 2);
      p.dot(x - 1, y1, '#d89850', 4, 1);
      if (fit.walls) p.dot(x - 2, y0, '#8fa0ba', 6, 3), p.dot(x - 2, y0 + 3, '#4c5872', 6, 1), p.dot(x - 2, y0, '#2b3146', 1, 6), p.dot(x + 3, y0, '#2b3146', 1, 6);
    }
    // ladders, all the way from the deck down
    for (const x of [-33, 33]) {
      p.dot(x - 5, -34, '#33202c', 11, 6);
      p.dot(x - 5, -8, '#33202c', 11, 5);
      for (let y = -36; y < 17; y++) p.dot(x - 4, y, '#e0a860'), p.dot(x + 4, y, '#e0a860');
      for (let y = -33; y < 17; y += 4) p.dot(x - 3, y, '#b57a3c', 7, 1);
    }
    // galley
    p.dot(-78, -17, '#2a2a38', 14, 9);
    p.dot(-77, -16, '#54586e', 12, 2);
    p.dot(-74, -12, '#ff8a3a', 6, 3);
    p.dot(-73, -11, '#ffe07a', 3, 2);
    p.dot(-75, -22, '#3a3f56', 9, 5);
    p.dot(-75, -22, '#ffcf86', 9, 1);
    p.dot(-59, -26, '#c86a50', 4, 6);
    p.dot(-52, -26, '#e8b060', 3, 5);
    p.dot(-54, -12, '#a8662e', 14, 2);
    p.dot(-52, -10, '#6a3a1e', 2, 2);
    p.dot(-44, -10, '#6a3a1e', 2, 2);
    p.dot(-50, -14, '#e8f0f4', 4, 2);
    // powder
    for (const [x, y] of [[-22, -18], [-12, -18], [-17, -27], [14, -18]]) {
      p.dot(x, y, wood.edge, 9, 10);
      p.dot(x + 1, y, '#96522a', 7, 10);
      p.dot(x + 1, y + 2, '#3a2030', 7, 1);
      p.dot(x + 1, y + 7, '#3a2030', 7, 1);
      p.dot(x + 3, y + 3, '#ff5a3e', 3, 3);
      p.dot(x + 2, y, '#c87a40', 1, 10);
    }
    // gun room: a pile of balls
    for (const [x, y] of [[42, -11], [46, -11], [50, -11], [44, -14], [48, -14], [46, -17]]) p.dot(x, y, '#1a1626', 4, 4), p.dot(x + 1, y + 1, '#5a6078'), p.dot(x + 1, y, '#3a3f56', 2, 1);
    // timber
    for (let i = 0; i < 4; i++) p.dot(-68 + i * 2, 13 - i * 4, wood.edge, 26 - i * 3, 4), p.dot(-67 + i * 2, 13 - i * 4, ['#d89850', '#c07c3c', '#e0a860', '#b87234'][i], 24 - i * 3, 3);
    // pump
    for (const x of fit.pump ? [-13, 11] : [-2]) {
      const m = x + (fit.pump ? 0 : 0);
      p.dot(m - 3, 1, '#23304a', 8, 16);
      p.dot(m - 2, 1, '#4d8ab8', 6, 16);
      p.dot(m - 1, 1, '#a8dcf0', 1, 16);
      p.dot(m - 5, 13, '#23304a', 12, 4);
      p.dot(m + 4, 4, '#e8b04a', 7, 2);
    }
    // special shot
    for (let i = 0; i < 2 + 2 * Math.min(1, fit.crate || 0); i++) {
      const x = 44 + (i % 2) * 13,
        y = i > 1 ? -2 : 8;
      p.dot(x, y, wood.edge, 12, 9);
      p.dot(x + 1, y + 1, '#a8662e', 10, 7);
      p.dot(x + 1, y + 1, '#d89850', 10, 1);
      p.dot(x + 3, y + 3, ['#dfe6f0', '#ff8a3a', '#ffd75e', '#dfe6f0'][i], 6, 3);
    }
    // the bow gun's port
    for (let x = 83; x < 98; x++) {
      const n = Math.min(-8, Math.round(bottom(x)) - 1) + 20;
      if (n > 0) p.dot(x, -20, x === 83 ? wood.edge : '#1a0f1c', 1, n), p.dot(x, -21, wood.gold);
    }
    // helm, rope and rail
    const wheel = (x, y) => {
      for (let a = 0; a < 6.28; a += 0.2) p.dot(x + Math.cos(a) * 6, y + Math.sin(a) * 6, wood.edge, 2, 2);
      for (let a = 0; a < 6.28; a += 0.785) line(p, x, y, x + Math.cos(a) * 8, y + Math.sin(a) * 8, '#e8a85a');
      p.dot(x - 1, y - 1, wood.gold, 3, 3);
    };
    p.dot(-81, -40, wood.edge, 5, 10);
    wheel(-79, -45);
    for (let i = 0; i < 3; i++) p.dot(84, -39 + i * 3, '#e8d0a0', 7, 2), p.dot(84, -37 + i * 3, '#a8824e', 7, 1);
    return p;
  }
  function rig(fit = {}) {
    const p = paper(244, 190, 112, 132);
    const cloth = fit.sails ? ['#7a1626', '#b82a34', '#e2503f', '#ff8a5e'] : ['#9a6a72', '#d8b08e', '#f3dcb4', '#fff3d6'];
    const mast = (x, up) => {
      p.dot(x - 2, up, wood.edge, 5, -30 - up);
      p.dot(x - 1, up, wood.light, 3, -30 - up);
      p.dot(x - 1, up, '#d89850', 1, -30 - up);
    };
    const sail = (x, y0, y1, a, b) => {
      for (let y = y0; y <= y1; y++) {
        const t = (y - y0) / (y1 - y0),
          half = a + (b - a) * t,
          belly = Math.sin(t * Math.PI) * 7;
        const from = Math.round(x - half + belly * 0.4),
          to = Math.round(x + half + belly * 1.2);
        for (let q = from; q <= to; q++) {
          const u = (q - from) / (to - from),
            seam = Math.floor(u * 4) !== Math.floor((u * (to - from) - 1) / (to - from) * 4);
          const tone = u < 0.1 ? 0 : u < 0.3 ? 1 : u < 0.8 ? 2 : 3;
          p.dot(q, y, t > 0.94 ? cloth[0] : seam && tone > 1 ? cloth[1] : cloth[tone]);
        }
      }
      p.dot(x - a - 2, y0 - 2, wood.edge, a * 2 + 5, 3);
      p.dot(x - a - 1, y0 - 2, wood.light, a * 2 + 3, 1);
    };
    line(p, 122, -59, 16, -121, '#4a2a34');
    line(p, -44, -108, -90, -42, '#4a2a34');
    line(p, 18, -118, -44, -100, '#4a2a34');
    mast(-44, -112);
    mast(16, -124);
    sail(-44, -106, -80, 15, 19);
    sail(-44, -76, -52, 20, 23);
    sail(16, -118, -90, 17, 22);
    sail(16, -86, -56, 24, 28);
    // jib
    for (let x = 50; x <= 112; x++) {
      const v = (x - 50) / 62,
        up = Math.round(-95 + v * 37),
        low = Math.round(-50 - Math.sin(v * Math.PI) * 5 - v * 8);
      for (let y = up; y <= low; y++) p.dot(x, y, y === up || y === low ? cloth[0] : (x + y) % 17 === 0 ? cloth[1] : y - up < 6 ? cloth[3] : low - y < 5 ? cloth[1] : cloth[2]);
    }
    if (fit.lamp) {
      p.dot(9, -132, wood.edge, 15, 10);
      p.dot(11, -130, '#ffd86a', 11, 6);
      p.dot(13, -129, '#fffbe0', 6, 4);
    }
    return p;
  }

  // ---------- guns ----------
  const barrel = (big) => {
    const h = big ? 9 : 7,
      p = paper(24, h);
    p.dot(0, 1, '#120e1c', 23, h - 2);
    p.dot(1, 0, '#120e1c', 6, h);
    p.dot(18, 0, '#120e1c', 5, h);
    p.dot(1, 1, '#4a5068', 21, h - 2);
    p.dot(2, 1, '#8c96b0', 20, 1);
    p.dot(2, 2, '#6a7390', 20, 1);
    p.dot(6, 1, '#f0b042', 1, h - 2);
    p.dot(18, 1, big ? '#f0b042' : '#5b637e', 2, h - 2);
    p.dot(22, 2, '#05030a', 2, h - 4);
    return p;
  };
  const carriage = grid(['..oooooooooo..', '.olllllllllmo.', 'ommmmmmmmmmmmo', 'omooommmmooomo', '.okko.oookko..', '.okko....kko..'], { o: '#1d1028', l: '#d89850', m: '#96522a', k: '#54586e' });

  // ---------- enemy ships, bow to the left ----------
  const schemes = {
    scout: { hull: ['#241420', '#4c2f3a', '#6e4a4c', '#94695a'], sail: ['#6a5468', '#a08a8c', '#cdb8a4', '#ead9bc'], mark: '#4a2c44', trim: '#c08a4a' },
    swift: { hull: ['#0f1c34', '#1f3f62', '#2f6384', '#5a9ab0'], sail: ['#1d5a78', '#3f9ab0', '#7fd0d4', '#c4f4ec'], mark: '#10405e', trim: '#e8f0e0' },
    ram: { hull: ['#26100e', '#5c2620', '#86402c', '#b0643a'], sail: ['#5a1a22', '#96342e', '#c4583c', '#e88a56'], mark: '#3a0f18', trim: '#d8dce8', ram: true },
    torch: { hull: ['#120a10', '#33202a', '#4a2e34', '#6c4440'], sail: ['#2a1620', '#4a2630', '#7a3a30', '#c05a30'], mark: '#ffb43c', trim: '#ff8a3a' },
    ghost: { hull: ['#0f2a34', '#235560', '#3f8a8c', '#7ac8bc'], sail: ['#2d6470', '#5aa0a0', '#94d6c8', '#d4fff0'], mark: '#0f3a44', trim: '#d4fff0', torn: true },
    twin: { hull: ['#14200f', '#33492a', '#4f6e38', '#7e9c50'], sail: ['#3f4a24', '#75803a', '#aab458', '#dce08c'], mark: '#2c3a18', trim: '#e8c860' },
    flag: { hull: ['#0a0812', '#1c1a2c', '#2e2c44', '#4c4a66'], sail: ['#0c0a14', '#1f1a2e', '#332a46', '#54446a'], mark: '#ffb43c', trim: '#f0b042', big: true },
  };
  const emblems = {
    scout: ['.##...##.', '#..###..#', '#.#.#.#.#', '#..###..#', '.##.#.##.'],
    swift: ['##......#', '.###..###', '..######.', '...###...', '....#....'],
    ram: ['#.......#', '##.....##', '.#######.', '..#.#.#..', '...###...'],
    torch: ['....#....', '...##....', '..###.#..', '.#####...', '..###....'],
    ghost: ['..#####..', '.#..#..#.', '.#######.', '..#.#.#..', '.........'],
    twin: ['....##...', '...#..#..', '......#..', '..#..##..', '...###...'],
    flag: ['...###...', '..#####..', '#.#####.#', '..#####..', '...###...'],
  };
  function enemy(id, len) {
    const s = schemes[id],
      half = len / 2,
      p = paper(len + 40, 130, half + 24, 108),
      q = paper(len + 40, 130, half + 24, 108),
      m = paper(len + 40, 130, half + 24, 108);
    const deep = (x) => 11 - Math.max(0, (Math.abs(x) - half * 0.62) / (half * 0.38)) ** 2 * (x < 0 ? 24 : 16);
    for (let x = -half; x <= half; x++) {
      const a = x > half * 0.55 ? -30 : x < -half * 0.8 ? -26 : -22,
        b = Math.round(deep(x));
      for (let y = a; y <= b; y++) p.dot(x, y, y === a || y === b || Math.abs(x) > half - 1 ? s.hull[0] : (y + 40) % 5 === 0 ? s.hull[1] : (y + 40) % 5 === 1 ? s.hull[3] : s.hull[2]);
      p.dot(x, a + 1, s.trim);
      for (let y = 5; y < b; y++) p.dot(x, y, s.hull[1]);
    }
    line(p, -half + 4, -26, -half - 18, -38, s.hull[0], 3);
    line(p, -half + 4, -25, -half - 17, -37, s.hull[3]);
    if (s.ram) {
      for (let i = 0; i < 20; i++) p.dot(-half - 18 + i, 1 - i * 0.2, '#2b3146', 1, 3 + i * 0.5), p.dot(-half - 18 + i, 1 - i * 0.2, '#dfe8f4');
    }
    for (let x = half * 0.55; x < half - 6; x += 9) p.dot(x, -26, '#1a0f1c', 6, 6), p.dot(x + 1, -25, '#ffc45a', 4, 4);
    const masts = s.big ? [[-34, -98], [8, -104], [44, -90]] : len < 90 ? [[0, -94]] : [[-18, -96], [22, -92]];
    masts.forEach(([x, up], k) => {
      m.dot(x - 1, up, s.hull[0], 4, -22 - up);
      m.dot(x, up, s.hull[3], 1, -22 - up);
      const w = s.big ? 17 : len < 90 ? 21 : 17;
      for (const [y0, y1, a, b] of [[up + 5, -74, w - 4, w], [-69, -44, w, w + 3]])
        for (let y = y0; y <= y1; y++) {
          const t = (y - y0) / (y1 - y0),
            r = a + (b - a) * t,
            belly = -Math.sin(t * Math.PI) * 6;
          const from = Math.round(x - r + belly * 1.2),
            to = Math.round(x + r + belly * 0.4);
          for (let d = from; d <= to; d++) {
            const u = (d - from) / (to - from);
            if (s.torn && (rnd() < 0.02 || (t > 0.8 && (d + 60) % 7 < 3))) continue;
            q.dot(d, y, t > 0.95 ? s.sail[0] : u < 0.2 ? s.sail[3] : u < 0.62 ? s.sail[2] : u < 0.88 ? s.sail[1] : s.sail[0]);
          }
        }
      if (k === 0 || s.big) emblems[id].forEach((row, y) => [...row].forEach((h, i) => h === '#' && q.dot(x - 14 + i * 2, -64 + y * 3, s.mark, 2, 3)));
      // pennant
      m.dot(x + 2, up, s.sail[1], 9, 4);
      m.dot(x + 2, up, s.sail[2], 6, 2);
    });
    // a torn copy of the sails for when they are nearly gone
    const rags = paper(len + 40, 130, half + 24, 108);
    rags.c.drawImage(q.canvas, 0, 0);
    rags.c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 26; i++) {
      const x = -half * 0.7 + rnd() * half * 1.4,
        y = -92 + rnd() * 48;
      for (let k = 0; k < 7; k++) rags.dot(x - k / 2, y + k * 1.6, '#000', 2 + k, 3);
    }
    let armour;
    if (id === 'flag') {
      armour = paper(len + 40, 130, half + 24, 108);
      for (let x = -half + 2; x < half - 4; x += 14) for (const y of [-19, -8, 2]) {
        if (y + 8 > deep(x) || y + 8 > deep(x + 13)) continue;
        armour.dot(x, y, '#0d0c18', 14, 10);
        armour.dot(x + 1, y + 1, '#565e78', 12, 8);
        armour.dot(x + 1, y + 1, '#a4b0c8', 12, 1);
        armour.dot(x + 2, y + 3, '#d8e2f0');
        armour.dot(x + 11, y + 3, '#d8e2f0');
        armour.dot(x + 1, y + 8, '#363c52', 12, 1);
      }
    }
    return { hull: p, sails: q, rags, masts: m, armour };
  }
  const port = (open, gone) => {
    const p = paper(16, 13);
    p.dot(0, 0, '#0a0610', 16, 13);
    p.dot(1, 1, gone ? '#1a0c14' : open ? '#ff7a3a' : '#39415a', 14, 11);
    if (gone) p.dot(3, 3, '#ff5a2e', 2, 2), p.dot(9, 7, '#ff9a3e', 3, 2);
    else if (open) p.dot(3, 3, '#ffd86a', 10, 7), p.dot(0, 5, '#1a1626', 9, 4), p.dot(0, 5, '#6a7390', 9, 1);
    else p.dot(1, 1, '#8c96b0', 14, 1), p.dot(7, 6, '#0a0610', 2, 2);
    return p;
  };
  const sub = (() => {
    const p = paper(140, 80, 70, 56),
      c = ['#101624', '#2c3a50', '#4a6078', '#7c98a8', '#b8d4d4'];
    for (let x = -46; x <= 46; x++) {
      const r = 11 * Math.sqrt(1 - (x / 47) ** 2);
      for (let y = Math.round(2 - r); y <= 2 + r; y++) {
        const u = (y - 2 + r) / (2 * r);
        p.dot(x, y, u < 0.08 || u > 0.93 ? c[0] : u < 0.24 ? c[4] : u < 0.45 ? c[3] : u < 0.72 ? c[2] : c[1]);
      }
      if ((x + 46) % 12 === 0) p.dot(x, -4, c[1], 1, 14), p.dot(x + 2, 0, c[4]);
    }
    p.dot(-18, -22, c[0], 28, 15);
    p.dot(-17, -21, c[2], 26, 14);
    p.dot(-17, -21, c[4], 26, 1);
    p.dot(-12, -16, '#ffd86a', 5, 5);
    p.dot(-2, -16, '#ffd86a', 5, 5);
    p.dot(-8, -44, c[0], 5, 23);
    p.dot(-7, -43, c[3], 3, 22);
    p.dot(-13, -44, c[0], 10, 7);
    p.dot(-12, -43, '#ff5a4e', 3, 5);
    p.dot(-9, -43, c[3], 5, 5);
    // manta fins and tail
    for (let i = 0; i < 20; i++) p.dot(-10 + i, 6 + i * 0.35, i % 5 ? c[2] : c[1], 14 - i * 0.4, 2);
    for (let i = 0; i < 16; i++) p.dot(42 + i, 1 - i * 0.6, c[1], 2, 4 + i * 0.7);
    return p;
  })();
  const octopus = (dizzy) => {
    const p = paper(120, 90, 60, 66),
      c = ['#2a0f34', '#6a2458', '#a83a68', '#dc6474', '#ff9c8a'];
    for (let y = -46; y <= 20; y++) for (let x = -42; x <= 42; x++) {
      const d = (x / 42) ** 2 + ((y + 14) / 32) ** 2;
      if (d > 1) continue;
      const light = -x * 0.012 - (y + 14) * 0.022 + ((x + y) % 2) * 0.12;
      p.dot(x, y, d > 0.92 ? c[0] : c[Math.max(1, Math.min(4, Math.round(2.1 + light * 2)))]);
    }
    for (const [x, y, r] of [[8, -34, 4], [20, -26, 3], [26, -12, 4], [-2, -40, 2], [14, -14, 2]]) for (let a = 0; a < 6.3; a += 0.25) p.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, c[1]);
    for (const x of [-28, -8]) {
      for (let y = -8; y <= 8; y++) for (let q = -8; q <= 8; q++) if (q * q + y * y < 66) p.dot(x + q, -14 + y, q * q + y * y > 48 ? c[0] : '#ffe9a0');
      if (dizzy) for (let a = 0; a < 14; a += 0.2) p.dot(x + Math.cos(a) * a * 0.45, -14 + Math.sin(a) * a * 0.45, c[0]);
      else p.dot(x - 5, -17, c[0], 5, 7), p.dot(x - 4, -16, '#fff', 2, 2), line(p, x - 8, x < -20 ? -26 : -22, x + 6, x < -20 ? -21 : -25, c[0], 3);
    }
    p.dot(-24, 0, c[0], 12, 4);
    p.dot(-22, 1, '#ff5a4e', 8, 2);
    return p;
  };
  const lifeboat = (() => {
    const p = paper(48, 34, 24, 24);
    for (let x = -20; x <= 20; x++) {
      const b = 6 - Math.max(0, (Math.abs(x) - 12) / 8) ** 2 * 7;
      for (let y = -4; y <= b; y++) p.dot(x, y, y === -4 ? '#ffd890' : y > b - 1 ? '#2a1118' : y % 3 === 0 ? '#8a4724' : '#c07c3c');
    }
    [[-13, '#e0603f', '#5a3020'], [-3, '#58b06a', '#e8e0d0'], [8, '#5b8fe0', '#d8662a']].forEach(([x, t, h], i) => {
      p.dot(x, -11, '#1d1028', 8, 8);
      p.dot(x + 1, -10, t, 6, 6);
      p.dot(x, -18 + (i % 2), '#1d1028', 8, 8);
      p.dot(x + 1, -17 + (i % 2), h, 6, 3);
      p.dot(x + 1, -14 + (i % 2), '#f4b98a', 6, 3);
      p.dot(x + 2, -14 + (i % 2), '#241326');
      p.dot(x + 5, -14 + (i % 2), '#241326');
    });
    p.dot(17, -22, '#e8e0d0', 1, 18);
    p.dot(18, -22, '#fff', 6, 5);
    return p;
  })();

  // ---------- small icons ----------
  const pal = { o: '#1d1028', w: '#fff6dc', g: '#ffcf57', G: '#b87420', r: '#ff5a3e', R: '#a02a34', b: '#54b8e8', B: '#23608e', k: '#3a3f56', K: '#7c88a4', n: '#96522a', N: '#d89850', l: '#6fd46a' };
  const icon = (rows) => grid(rows, pal);
  const icons = {
    ball: icon(['....oooo....', '..ookkkkoo..', '.okKKkkkkko.', '.oKwKkkkkko.', 'okKKkkkkkkko', 'okkkkkkkkkko', 'okkkkkkkkkko', 'okkkkkkkkkko', '.okkkkkkkko.', '.okkkkkkkko.', '..ookkkkoo..', '....oooo....']),
    chain: icon(['............', '.ooo........', 'okKko.......', 'okkkooo.....', '.oooKoKo....', '....oKoKo...', '...oKoKoo...', '....oKoKooo.', '.....oookKko', '.......okkko', '........ooo.', '............']),
    grape: icon(['..oo....oo..', '.okKo..okKo.', '.okko..okko.', '..oo.oo.oo..', '....okKo....', 'ooo.okko.ooo', 'KKko.oo.okKk', 'kkko....okkk', 'ooo.oooo.ooo', '...okKKko...', '...okkkko...', '....oooo....']),
    fire: icon(['.....o......', '....oro.....', '....orro.o..', '..o.orro.ro.', '.oroorgroro.', '.orrrrgrrro.', 'orrrgggrrrro', 'orrggwggrrro', 'orrgwwwggrro', '.orgwwwgrro.', '..orgwggro..', '...oooooo...']),
    gun: icon(['............', '......oooooo', '.ooooo KKKKo'.replace(' ', 'k'), 'okKKKKKkkkko', 'okkkkkkkkkko', '.oooookkkooo', '.oNNNooooo..', 'oNnnnnNNo...', 'onoonnooo...', '.okko.okko..', '.okko.okko..', '..oo...oo...']),
    fix: icon(['.oooooo.....', 'oKKKKKKo....', 'oKkkkkko....', '.ooNnooo....', '..oNno......', '...oNno.....', '....oNno....', '.....oNno...', '......oNno..', '.......oNno.', '........ono.', '.........o..']),
    plate: icon(['oooooooooooo', 'oKKKKKKKKKKo', 'oKwkkkkkkwko', 'oKkkkkkkkkko', 'oKkkkkkkkkko', 'oooooooooooo', 'oKKKKKKKKKKo', 'oKwkkkkkkwko', 'oKkkkkkkkkko', 'oKkkkkkkkkko', 'oooooooooooo', '............']),
    bore: icon(['............', '...ooooooooo', '.ookKKKKKKKo', 'okKKwwwwwwKo', 'okkkkkkkkkko', 'okkkkkkkkkgo', '.ookkkkkkkgo', '...ooooooooo', '..oNNNNo....', '.onnoonno...', '.okko.kko...', '..oo..oo....']),
    stern: icon(['.......oooo.', '....oooKKKo.', '..ooKKKkkko.', '.oKKkkkkoo..', '.okkkkoo....', '..oooo......', '..oNNNo.....', '.oNnnnNo....', '.okkokko....', 'gggggggggggg', 'GGGGGGGGGGGG', 'oooooooooooo']),
    pump: icon(['....oo......', '...oggo.....', '..ogooo.....', '.obBo..obBo.', '.obBo..obBo.', '.obBo..obBo.', '.obBo..obBo.', '.obBo..obBo.', 'obbBBoobbBBo', 'obbBBoobbBBo', 'oooooooooooo', '.b...b..b...']),
    sails: icon(['.....o......', '....oNo.....', '..ooorooo...', '.orrrrrrro..', '.orrrrrrRro.', '..orrrrrRRo.', '..orrrrrRRo.', '.orrrrrrRro.', 'orrrrrrRRo..', 'oooooooooo..', '....oNo.....', '....oNo.....']),
    lamp: icon(['....oooo....', '...o....o...', '...oooooo...', '..onnnnnno..', '..ogwwwggo..', '..ogwwwggo..', '..ogwwwggo..', '..ogwwwggo..', '..oggwgggo..', '..onnnnnno..', '...oooooo...', '............']),
    walls: icon(['oooooooooooo', 'oKKKKoobbbbo', 'oKkkkoobBBbo', 'oKkkkoobbbbo', 'oKkgkoobBBbo', 'oKkgkoobbbbo', 'oKkkkoobBBbo', 'oKkkkoobbbbo', 'oKkkkoobBBbo', 'oKkkkoobbbbo', 'oooooooooooo', '............']),
    crate: icon(['............', '.oooooooooo.', '.oNNNNNNNNo.', '.onnnnnnnno.', '.onowwwwono.', '.onorrrrono.', '.onowwwwono.', '.onnnnnnnno.', '.oNNNNNNNNo.', '.onnnnnnnno.', '.oooooooooo.', '............']),
    drill: icon(['.....oooooo.', '.....oggggo.', '.....ogooooo', '.....og...go', '.....og...go', '.....og...go', '..oooog.oogo', '.oggggoogggo', 'ogggggoggggo', 'oggggo.oggo.', '.oooo...oo..', '............']),
    quick: icon(['......oooo..', '..oo.okKKko.', '.ogo.okkkko.', 'oggo.okkkko.', '.oggo.oooo..', '..oggo......', 'oooggo.oooo.', 'ogggo.okKKko', '.oggo.okkkko', '..oggookkkko', '...oo..oooo.', '............']),
    boat: icon(['............', '.......oo...', '...ooo.owwo.', '..orrro.owo.', '..orrro.oo..', '..osso..o...'.replace(/s/g, 'w'), 'oooooooooooo', 'oNNNNNNNNNNo', '.onnnnnnnno.', '..oooooooo..', 'b.bb.bb.bb.b', '.b..b..b..b.']),
    hull: icon(['.....o......', '....owo.....', '...owwo.....', '..owwwo.....', '..ooooo.....', '....o.......', 'oooooooooooo', 'oNNNNNNNNNNo', '.onnnnnnnno.', '..oooooooo..', 'bb.bb.bb.bb.', '..b..b..b..b']),
    turn: icon(['....oooo....', '..ooNNNNoo..', '.oNogggogNo.'.replace('ogggo', 'ogngo'), '.oNngGgnnNo.', 'oNggGgGggGNo', 'oNnGgwgGnnNo', 'oNggGgGggGNo', '.oNngGgnnNo.', '.oNogngogNo.', '..ooNNNNoo..', '....oooo....', '............']),
  };

  // ---------- sky and sea ----------
  const seas = {
    dusk: { sky: ['#2c1760', '#5a2482', '#9a3490', '#e2558a', '#ff8a5e', '#ffc46a'], cloud: ['#c84a94', '#ff8a86', '#ffc49a'], sun: [0.55, '#ffe07a', '#fff6c8', 15], sea: ['#0f8f9e', '#0b6a86', '#0b4a70', '#0a2f56'], foam: '#d8fff0', isle: '#54246e' },
    noon: { sky: ['#1f5fc0', '#3a86dc', '#64aeee', '#96d2f4', '#c4ecf4', '#f0fae0'], cloud: ['#a8c8ec', '#e4f2ff', '#ffffff'], sun: [0.78, '#fff3b0', '#ffffff', 13], sea: ['#18a8a8', '#0f8496', '#0c6080', '#0b4264'], foam: '#f0fff8', isle: '#3a7ab4' },
    night: { sky: ['#0a0a2a', '#141440', '#22225c', '#3a3278', '#5a4490', '#8a5a9c'], cloud: ['#241f58', '#3a3478', '#5c4e98'], sun: [0.3, '#dfe8ff', '#ffffff', 11], stars: true, sea: ['#1c5a86', '#154470', '#102f58', '#0b1f40'], foam: '#b8dcf4', isle: '#1c1846' },
    fog: { sky: ['#24343e', '#38505a', '#527078', '#749494', '#9cb8b0', '#c4d8c8'], cloud: ['#5c7c80', '#86a4a2', '#b0c8c0'], sun: [0.4, '#dcecd8', '#f4fff0', 12], sea: ['#3a7a7e', '#2d626c', '#224c5a', '#193846'], foam: '#d4ece0', isle: '#4c6a70' },
    deep: { sky: ['#0f2050', '#1a3c74', '#2c6494', '#4c94a8', '#8cc4a8', '#e8e0a0'], cloud: ['#2c5c88', '#5c94a4', '#a8d0b0'], sun: [0.66, '#fff0a0', '#ffffe0', 13], sea: ['#128a94', '#0c6880', '#0a4a6c', '#083054'], foam: '#d0fff0', isle: '#24507c' },
    storm: { sky: ['#0c0e1e', '#1a1c34', '#2a2a48', '#40385c', '#5c4a6c', '#80607a'], cloud: ['#1c1c34', '#302e4c', '#4c4668'], sun: null, rain: true, sea: ['#23606e', '#1a4a5e', '#13364c', '#0c2438'], foam: '#c4dce4', isle: '#1a1a30' },
    dawn: { sky: ['#201a50', '#4a2a78', '#8a3c80', '#d85a6a', '#ff9450', '#ffd860'], cloud: ['#8a3a78', '#e06a70', '#ffb478'], sun: [0.8, '#ffe89a', '#fffbe0', 18], sea: ['#1a8a96', '#176a82', '#144c6c', '#0f3054'], foam: '#fff0d0', isle: '#4a2664' },
  };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function sky(id, w, h, level) {
    const s = seas[id],
      p = paper(w, h);
    const n = s.sky.length;
    for (let y = 0; y < h; y++) {
      const v = Math.min(n - 1.001, (Math.min(y, level) / level) ** 1.15 * (n - 1)),
        i = Math.floor(v),
        f = v - i;
      p.dot(0, y, s.sky[i], w, 1);
      // ordered dither into the next colour
      p.c.fillStyle = s.sky[i + 1];
      for (let x = 0; x < w; x++) if (f * 16 > bayer[(x % 4) + (y % 4) * 4] + 0.5) p.c.fillRect(x, y, 1, 1);
    }
    if (s.stars) for (let i = 0; i < w / 5; i++) p.dot(rnd() * w, rnd() * level * 0.7, rnd() < 0.3 ? '#fff' : '#9aa0d8');
    if (s.sun) {
      const [at, a, b, r] = s.sun,
        x0 = Math.round(w * at),
        y0 = Math.round(level - r * 1.9);
      p.c.globalAlpha = 0.16;
      for (const q of [2.6, 1.8]) for (let y = -r * q; y < r * q; y++) p.dot(x0 - Math.sqrt(r * r * q * q - y * y), y0 + y, a, 2 * Math.sqrt(r * r * q * q - y * y), 1);
      p.c.globalAlpha = 1;
      for (let y = -r; y <= r; y++) p.dot(x0 - Math.sqrt(r * r - y * y), y0 + y, y < 0 ? b : a, 2 * Math.sqrt(r * r - y * y), 1);
    }
    for (let i = 0; i < 3; i++) {
      const x0 = w * [0.1, 0.42, 0.9][i],
        big = [34, 20, 46][i];
      for (let x = -big; x < big; x++) {
        const y = (1 - (x / big) ** 2) * big * 0.32 * (0.7 + 0.3 * Math.sin(x * 0.3 + i));
        p.dot(x0 + x, level - y, s.isle, 1, y + 2);
      }
    }
    return p;
  }
  function clouds(id, w, h) {
    const s = seas[id],
      p = paper(w, h);
    for (let i = 0; i < w / 36; i++) {
      const x = rnd() * w,
        y = 8 + rnd() * h * 0.72,
        n = 4 + rnd() * 8;
      for (let k = 0; k < n; k++) {
        const r = 3 + Math.sin((k / n) * Math.PI) * 7 * (0.6 + rnd() * 0.5),
          q = x + k * 7;
        for (let d = -r; d <= 2; d++) {
          const half = Math.sqrt(r * r - d * d) || 1;
          for (const o of [0, -w]) p.dot(q - half + o, y + d, d < -r * 0.4 ? s.cloud[2] : d < 0 ? s.cloud[1] : s.cloud[0], half * 2, 1);
        }
      }
    }
    return p;
  }

  // ---------- pictures for the cards ----------
  const enemies = {};
  for (const [id, f] of Object.entries(window.SeaFoes.foes)) if (schemes[id]) enemies[id] = enemy(id, f.len);
  const kraken = [octopus(false), octopus(true)];
  function scene(c, id, sea) {
    const w = c.canvas.width,
      h = c.canvas.height,
      level = Math.round(h * 0.76);
    c.imageSmoothingEnabled = false;
    c.drawImage(sky(sea, w, h, level).canvas, 0, 0);
    const put = (p, x, y) => c.drawImage(p.canvas, Math.round(x - p.ox), Math.round(y - p.oy));
    if (id === 'sub') put(sub, w * 0.52, level + 1);
    else if (id === 'kraken') put(kraken[0], w * 0.55, level + 8);
    else if (id === 'home' || id === 'dawn') {
      c.fillStyle = '#2c7a4c';
      for (let x = 0; x < w; x++) {
        const y = Math.sin((x / w) * Math.PI) * 26 + Math.sin(x * 0.2) * 3;
        c.fillStyle = '#e8c078';
        c.fillRect(x, level - 4, 1, 6);
        c.fillStyle = x % 5 ? '#2c7a4c' : '#46a05a';
        c.fillRect(x, Math.round(level - 4 - y), 1, y);
      }
      [[26, 14], [48, 22], [70, 26], [92, 18]].forEach(([x, y], i) => {
        c.fillStyle = '#1d1028';
        c.fillRect(x - 1, level - y - 11, 12, 11);
        c.fillStyle = ['#e0603f', '#f0b042', '#5b8fe0', '#e0603f'][i];
        c.fillRect(x, level - y - 10, 10, 4);
        c.fillStyle = '#fff0d0';
        c.fillRect(x, level - y - 6, 10, 6);
        c.fillStyle = '#ffb43c';
        c.fillRect(x + 4, level - y - 4, 3, 4);
      });
      if (id === 'home') for (let i = 0; i < 5; i++) c.drawImage(lifeboat.canvas, -2 + i * 27, level - 25 + (i % 2) * 5);
    } else if (id === 'raft') {
      put(lifeboat, w * 0.5, level + 2);
      c.drawImage(people.blue.stand.canvas, w * 0.5 - 28, level - 17);
    } else if (id === 'light') {
      for (let y = 0; y < 54; y++) (c.fillStyle = (y >> 3) % 2 ? '#fff6dc' : '#e0503f'), c.fillRect(w * 0.5 - 6 - y * 0.12, level - 54 + y, 12 + y * 0.24, 1);
      c.fillStyle = '#1d1028';
      c.fillRect(w * 0.5 - 8, level - 66, 16, 12);
      c.fillStyle = '#ffe07a';
      c.fillRect(w * 0.5 - 6, level - 64, 12, 9);
      c.globalAlpha = 0.3;
      for (let i = 0; i < 50; i++) c.fillRect(w * 0.5 + 6 + i, level - 61 - i * 0.2, 1, 4 + i * 0.4);
      c.globalAlpha = 1;
      c.fillStyle = '#4a3a54';
      c.fillRect(w * 0.5 - 24, level - 3, 48, 8);
    } else if (id === 'me') c.drawImage(people.me.stand.canvas, w / 2 - 30, level - 82, 60, 85);
    else if (id === 'wreck') {
      c.save();
      c.translate(w * 0.5, level + 14);
      c.rotate(-0.5);
      c.drawImage(ship().canvas, -112, -132);
      c.restore();
    } else {
      const e = enemies[id],
        k = id === 'flag' ? 0.74 : 0.82;
      c.save();
      for (const [x, z] of id === 'twin' ? [[0.76, 0.6], [0.36, k]] : [[0.54, k]]) {
        c.setTransform(z, 0, 0, z, w * x, level + 2 - (1 - z) * 6);
        for (const p of [e.masts, e.sails, e.hull, e.armour]) if (p) c.drawImage(p.canvas, -p.ox, -p.oy);
      }
      c.restore();
    }
    c.fillStyle = seas[sea].sea[0];
    c.fillRect(0, level + 3, w, h);
    c.fillStyle = seas[sea].sea[1];
    c.fillRect(0, level + 9, w, h);
    c.fillStyle = seas[sea].foam;
    for (let x = 0; x < w; x += 1) if (Math.sin(x * 0.5) + Math.sin(x * 0.17) > 0.5) c.fillRect(x, level + 3 + Math.round(Math.sin(x * 0.3)), 1, 1);
  }
  // The way to the island, with a flag on every stop.
  function chart(c, at, boats, stops) {
    const w = c.canvas.width,
      h = c.canvas.height;
    c.fillStyle = '#0d3a5c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#134c70';
    for (let y = 3; y < h; y += 7) for (let x = (y * 5) % 17; x < w; x += 17) c.fillRect(x, y, 5, 1);
    const spot = (s) => [Math.round((s.at[0] / 100) * w), Math.round((s.at[1] / 100) * (h - 14)) + 5];
    // the island at the end
    for (let x = -20; x <= 14; x++) {
      const y = Math.sqrt(Math.max(0, 1 - ((x + 3) / 17) ** 2)) * 13;
      c.fillStyle = '#e8c078';
      c.fillRect(w - 12 + x, h * 0.62 - y * 0.6, 1, y * 1.3);
      c.fillStyle = '#3f9a56';
      c.fillRect(w - 12 + x, h * 0.62 - y * 0.6, 1, Math.max(0, y * 1.3 - 4));
    }
    let old;
    stops.forEach((s, i) => {
      const [x, y] = spot(s);
      if (old) for (let k = 0; k < 1; k += 0.14) (c.fillStyle = i <= at ? '#ffd86a' : '#5a88a8'), c.fillRect(Math.round(old[0] + (x - old[0]) * k), Math.round(old[1] + (y - old[1]) * k), 2, 1);
      old = [x, y];
    });
    stops.forEach((s, i) => {
      const [x, y] = spot(s);
      c.fillStyle = '#071c30';
      c.fillRect(x - 4, y - 4, 9, 9);
      c.fillStyle = i < at ? '#ffcf57' : i === at ? '#fff6dc' : s.meet ? '#58b8a8' : '#c8504a';
      c.fillRect(x - 3, y - 3, 7, 7);
      if (s.boat) {
        c.fillStyle = '#071c30';
        c.fillRect(x - 3, y + 6, 7, 4);
        c.fillStyle = i < at ? (boats & (1 << i) ? '#7af0a0' : '#5a5a70') : '#9ad8ff';
        c.fillRect(x - 2, y + 7, 5, 2);
      }
    });
    if (stops[at]) {
      const [x, y] = spot(stops[at]);
      c.drawImage(icons.hull.canvas, x - 6, y - 17);
    }
  }

  window.SeaArt = { paper, line, people, crewOf, ship, rig, barrels: [barrel(false), barrel(true)], carriage, enemies, ports: { shut: port(false), open: port(true), gone: port(false, true) }, sub, kraken, lifeboat, icons, seas, sky, clouds, scene, chart, wood };
})();
