'use strict';
// The city: one fixed map, built the same way every time. No DOM.
(() => {
  const W = 4640,
    H = 3600,
    LANE = 22,
    WALK = 14; // pavement
  const xs = [200, 640, 1080, 1520, 1960, 2680, 3120, 3560, 4000, 4440],
    ys = [200, 600, 1000, 1400, 1800, 2200, 2600, 3000, 3400];
  // Roads between neighbouring crossings: # highway, = street, - alley, b bridge, t tunnel, . nothing
  const across = ['#########', '====.-===', '====b====', '=-==.=-==', '====b====', '==-=.==-=', '====t====', '=.==.-=.=', '#########'];
  const down = ['########', '==-=====', '===-=.==', '=-====-=', '========', '========', '=-==-===', '===t====', '==-==.==', '########'];
  const HALF = { '#': 66, '=': 44, '-': 24, b: 44, t: 44 };
  const RIVER = [2120, 2520];

  let seed = 20;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (a, b) => a + (b - a) * rnd();
  const one = (list) => list[Math.floor(rnd() * list.length)];

  // ---------- roads ----------
  const nodes = [];
  ys.forEach((y, r) => xs.forEach((x, c) => nodes.push({ id: nodes.length, x, y, r, c, hx: 0, hy: 0, arms: [], light: false })));
  const edges = [];
  function road(a, b, kind, dir) {
    if (kind === '.') return;
    const e = { id: edges.length, a, b, kind, dir, half: HALF[kind], x1: a.x, y1: a.y, x2: b.x, y2: b.y, len: Math.hypot(b.x - a.x, b.y - a.y) };
    e.lanes = kind === '#' ? 3 : kind === '-' ? 1 : 2;
    edges.push(e);
    for (const n of [a, b]) {
      n.arms.push(e);
      if (dir === 'h') n.hy = Math.max(n.hy, e.half);
      else n.hx = Math.max(n.hx, e.half);
    }
  }
  across.forEach((row, r) => [...row].forEach((k, c) => road(nodes[r * 10 + c], nodes[r * 10 + c + 1], k, 'h')));
  down.forEach((col, c) => [...col].forEach((k, r) => road(nodes[r * 10 + c], nodes[r * 10 + c + 10], k, 'v')));
  for (const n of nodes) n.light = n.arms.length > 2 && n.arms.every((e) => e.kind !== '#') && n.arms.filter((e) => e.kind === '-').length < 2;

  const districts = [
    { id: 'neon', name: '네온 거리' },
    { id: 'hill', name: '달빛 언덕' },
    { id: 'port', name: '남쪽 부두' },
    { id: 'old', name: '시장 골목' },
  ];
  const district = (x, y) => districts[(x < 2320 ? 0 : 1) + (y < 1900 ? 0 : 2)];

  // ---------- blocks and what stands on them ----------
  const solids = [], // {x, y, w, h, z, style, seed}; z = height
    parks = [], // {x, y, w, h, kind}: ground that is not paved
    trees = [],
    nooks = [];
  const add = (x, y, w, h, z, style, more = {}) => solids.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), z: Math.round(z), style, seed: Math.floor(rnd() * 1e6), ...more });
  const seg = (list, i, j) => HALF[list[i][j]] || 0;
  const owner = Array.from({ length: 72 }, (_, i) => i);
  const root = (i) => (owner[i] === i ? i : root(owner[i]));
  const cell = (c, r) => r * 9 + c;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 9; c++) {
      if (c === 4) continue;
      if (c < 8 && c !== 3 && down[c + 1][r] === '.') owner[root(cell(c + 1, r))] = root(cell(c, r));
      if (r < 7 && across[r + 1][c] === '.') owner[root(cell(c, r + 1))] = root(cell(c, r));
    }
  const blocks = [];
  for (let i = 0; i < 72; i++) {
    if (root(i) !== i || i % 9 === 4) continue;
    const mine = owner.map((_, k) => k).filter((k) => root(k) === i);
    const cs = mine.map((k) => k % 9),
      rs = mine.map((k) => Math.floor(k / 9));
    const c1 = Math.min(...cs), c2 = Math.max(...cs), r1 = Math.min(...rs), r2 = Math.max(...rs);
    const all = (list, k, a, b) => Math.max(...Array.from({ length: b - a + 1 }, (_, q) => seg(list, k, a + q)));
    const x = xs[c1] + all(down, c1, r1, r2),
      y = ys[r1] + all(across, r1, c1, c2);
    blocks.push({ c: c1, r: r1, x, y, w: xs[c2 + 1] - all(down, c2 + 1, r1, r2) - x, h: ys[r2 + 1] - all(across, r2 + 1, c1, c2) - y });
  }
  // Cuts a block into lots with lanes a car can use between them.
  function lots(b, n, m, gap, make) {
    const x = b.x + WALK, y = b.y + WALK,
      w = (b.w - WALK * 2 - gap * (n - 1)) / n,
      h = (b.h - WALK * 2 - gap * (m - 1)) / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) make(x + i * (w + gap), y + j * (h + gap), w, h, i, j);
    nooks.push([x + w + gap / 2, y + (m > 1 ? h + gap / 2 : h / 2)]);
  }
  const special = { '2,1': 'tower', '1,4': 'garage', '7,1': 'park', '3,5': 'yard', '1,2': 'plaza', '6,6': 'park', '1,6': 'basin', '5,4': 'plaza', '2,3': 'yard' };
  for (const b of blocks) {
    const d = district(b.x + b.w / 2, b.y + b.h / 2).id,
      kind = special[b.c + ',' + b.r];
    b.district = d;
    const x = b.x + WALK, y = b.y + WALK, w = b.w - WALK * 2, h = b.h - WALK * 2;
    if (kind === 'park') {
      parks.push({ x, y, w, h, kind: 'grass' });
      add(x + w * 0.3, y + h * 0.36, w * 0.4, h * 0.28, 0, 'pond');
      for (let i = 0; i < 26; i++) {
        const tx = x + pick(12, w - 12), ty = y + pick(12, h - 12);
        if (Math.abs(tx - x - w / 2) > w * 0.24 || Math.abs(ty - y - h / 2) > h * 0.2) trees.push([tx, ty, pick(8, 13)]);
      }
      nooks.push([x + w / 2, y + h * 0.18]);
    } else if (kind === 'tower') {
      parks.push({ x, y, w, h, kind: 'tiles' });
      add(x + w / 2 - 44, y + h / 2 - 44, 88, 88, 190, 'mast', { name: '방송탑' });
      for (const i of [0, 1]) for (const j of [0, 1]) add(x + i * (w - 62), y + j * (h - 62), 62, 62, 46, 'block');
      nooks.push([x + w / 2, y + 22]);
    } else if (kind === 'plaza') {
      parks.push({ x, y, w, h, kind: 'tiles' });
      add(x + w / 2 - 26, y + h / 2 - 26, 52, 52, 8, 'fountain');
      add(x, y, w * 0.34, h, 74, 'tower');
      add(x + w * 0.78, y, w * 0.22, h * 0.4, 40, 'block');
      add(x + w * 0.78, y + h * 0.6, w * 0.22, h * 0.4, 40, 'block');
      nooks.push([x + w * 0.88, y + h * 0.5]);
    } else if (kind === 'yard') {
      parks.push({ x, y, w, h, kind: 'lot' });
      add(x, y, w, h * 0.3, 34, 'ware');
      add(x, y + h * 0.72, w * 0.36, h * 0.28, 30, 'ware');
      nooks.push([x + w * 0.2, y + h * 0.5]);
    } else if (kind === 'basin') {
      parks.push({ x, y, w, h, kind: 'lot' });
      add(x + 62, y + 70, w - 62, h * 0.52, 0, 'water');
      add(x + 100, y + 110, w - 160, 74, 40, 'ship');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) add(x + 66 + i * 54, y + h * 0.52 + 118 + j * 74, 46, 24, one([14, 28]), 'box');
      nooks.push([x + 30, y + h * 0.4]);
    } else if (kind === 'garage') {
      lots(b, 2, 2, 42, (lx, ly, lw, lh, i, j) => add(lx, ly, lw, lh, i + j ? pick(44, 80) : 30, i + j ? 'block' : 'garage'));
    } else if (d === 'neon') {
      const n = b.w > 200 ? 2 : 1, m = b.h > 200 ? 2 : 1;
      lots(b, n, m, one([38, 46]), (lx, ly, lw, lh) => add(lx, ly, lw, lh, pick(58, 124), rnd() < 0.7 ? 'tower' : 'block'));
    } else if (d === 'old') {
      lots(b, Math.max(2, Math.round(b.w / 120)), Math.max(2, Math.round(b.h / 120)), 34, (lx, ly, lw, lh) => add(lx, ly, lw, lh, pick(20, 46), 'shop'));
    } else if (d === 'hill') {
      parks.push({ x, y, w, h, kind: 'grass' });
      lots(b, Math.max(2, Math.round(b.w / 140)), Math.max(2, Math.round(b.h / 140)), 40, (lx, ly, lw, lh) => {
        const s = 14;
        add(lx + s, ly + s * 0.6, lw - s * 2, lh - s * 1.6, pick(20, 30), 'house');
        trees.push([lx + 6, ly + lh - 4, pick(7, 11)]);
        if (rnd() < 0.6) trees.push([lx + lw - 6, ly + lh - 4, pick(7, 11)]);
      });
    } else {
      parks.push({ x, y, w, h, kind: 'lot' });
      add(x, y, w, h * 0.32, pick(30, 44), 'ware');
      const n = Math.floor(w / 62);
      for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) if (rnd() < 0.72) add(x + 4 + i * 62, y + h * 0.32 + 38 + j * ((h * 0.68 - 38) / 3), 54, 24, one([14, 28, 28]), 'box');
      nooks.push([x + w / 2, y + h * 0.32 + 19]);
    }
  }
  // The river, open only where roads cross it. The tunnel runs through it in a glass tube.
  const crossings = [0, 2, 4, 6, 8];
  for (let i = 0; i < 4; i++) {
    const y1 = ys[crossings[i]] + (crossings[i] ? 44 : 66),
      y2 = ys[crossings[i + 1]] - (crossings[i + 1] === 8 ? 66 : 44);
    add(RIVER[0], y1, RIVER[1] - RIVER[0], y2 - y1, 0, 'water');
    for (const [x, w] of [[2004, 116], [2520, 116]]) {
      parks.push({ x, y: y1, w, h: y2 - y1, kind: 'grass' });
      for (let y = y1 + 26; y < y2 - 20; y += 58) if (!ys.some((q) => Math.abs(q - y) < 52)) trees.push([x + 58 + pick(-30, 30), y, pick(8, 12)]);
    }
  }
  // The edge of the world
  const EDGE = 66 + 34;
  const L = xs[0] - EDGE, T = ys[0] - EDGE, R = xs[9] + EDGE, B = ys[8] + EDGE;
  for (const [x, y, w, h] of [[-400, -400, L + 400, H + 800], [R, -400, 900, H + 800], [L, -400, R - L, T + 400], [L, B, R - L, 900]]) add(x, y, w, h, 0, 'edge');

  // ---------- looking things up ----------
  const SIZE = 200,
    table = new Map();
  const keys = (x1, y1, x2, y2) => {
    const list = [];
    for (let i = Math.floor(x1 / SIZE); i <= Math.floor(x2 / SIZE); i++) for (let j = Math.floor(y1 / SIZE); j <= Math.floor(y2 / SIZE); j++) list.push(i * 1000 + j);
    return list;
  };
  solids.forEach((s, i) => {
    s.id = i;
    for (const k of keys(Math.max(-400, s.x), Math.max(-400, s.y), Math.min(W + 400, s.x + s.w), Math.min(H + 400, s.y + s.h))) table.has(k) ? table.get(k).push(s) : table.set(k, [s]);
  });
  const near = (x, y, r) => {
    const found = new Set();
    for (const k of keys(x - r, y - r, x + r, y + r)) for (const s of table.get(k) || []) if (s.x < x + r && s.x + s.w > x - r && s.y < y + r && s.y + s.h > y - r) found.add(s);
    return found;
  };
  // Does a wall stand between two points? Water does not hide anyone.
  function blocked(x1, y1, x2, y2) {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 14);
    for (let i = 1; i < n; i++) {
      const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n;
      for (const s of table.get(Math.floor(x / SIZE) * 1000 + Math.floor(y / SIZE)) || []) if (s.z > 12 && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return true;
    }
    return false;
  }
  const tunnels = edges.filter((e) => e.kind === 't').map((e) => (e.dir === 'h' ? { x: RIVER[0] - 30, y: e.y1 - 44, w: RIVER[1] - RIVER[0] + 60, h: 88, glass: true } : { x: e.x1 - 44, y: e.y1 + 80, w: 88, h: e.len - 160 }));
  const covered = (x, y) => tunnels.find((t) => x > t.x && x < t.x + t.w && y > t.y && y < t.y + t.h);

  function nearestEdge(x, y) {
    let best = null, least = Infinity;
    for (const e of edges) {
      const px = Math.max(e.x1, Math.min(e.x2, x)), py = Math.max(e.y1, Math.min(e.y2, y)),
        d = Math.hypot(px - x, py - y);
      if (d < least) (least = d), (best = { e, x: px, y: py, d });
    }
    return best;
  }
  // Shortest way by road: a list of points from here to there.
  function route(x1, y1, x2, y2) {
    const from = nearestEdge(x1, y1), to = nearestEdge(x2, y2);
    const straight = Math.hypot(from.x - to.x, from.y - to.y);
    if (from.e === to.e) return [{ x: from.x, y: from.y }, { x: to.x, y: to.y }, { x: x2, y: y2 }];
    const cost = new Array(nodes.length).fill(Infinity), back = [], done = [];
    for (const n of [from.e.a, from.e.b]) cost[n.id] = Math.hypot(n.x - from.x, n.y - from.y);
    for (;;) {
      let n = -1;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (n < 0 || cost[i] < cost[n])) n = i;
      if (n < 0) break;
      done[n] = true;
      for (const e of nodes[n].arms) {
        const m = (e.a.id === n ? e.b : e.a).id, c = cost[n] + e.len * (e.kind === '-' ? 1.25 : e.kind === '#' ? 0.85 : 1);
        if (c < cost[m]) (cost[m] = c), (back[m] = n);
      }
    }
    const end = [to.e.a, to.e.b].sort((a, b) => cost[a.id] + Math.hypot(a.x - to.x, a.y - to.y) - cost[b.id] - Math.hypot(b.x - to.x, b.y - to.y))[0];
    const list = [];
    for (let n = end.id; n !== undefined; n = back[n]) list.unshift({ x: nodes[n].x, y: nodes[n].y });
    return [{ x: from.x, y: from.y }, ...list, { x: to.x, y: to.y }, { x: x2, y: y2 }].filter((p, i, all) => !i || Math.hypot(p.x - all[i - 1].x, p.y - all[i - 1].y) > 1 || !straight);
  }
  const length = (list) => list.reduce((s, p, i) => (i ? s + Math.hypot(p.x - list[i - 1].x, p.y - list[i - 1].y) : 0), 0);

  // ---------- places ----------
  // A spot at the kerb halfway along a road: [row or column, which stretch]
  const kerb = (dir, line, k) => {
    const e = edges.find((q) => q.dir === dir && (dir === 'h' ? q.a.r === line && q.a.c === k : q.a.c === line && q.a.r === k));
    if (!e) throw new Error('no road ' + dir + line + k);
    const x = (e.x1 + e.x2) / 2, y = (e.y1 + e.y2) / 2;
    return dir === 'h' ? { x, y: y + e.half - 16, a: 0 } : { x: x - e.half + 16, y, a: Math.PI / 2 };
  };
  const places = {
    garage: { name: '차고', ...kerb('h', 4, 1) },
    bakery: { name: '새벽 빵집', ...kerb('h', 1, 2) },
    clinic: { name: '언덕 병원', ...kerb('v', 6, 2) },
    noodle: { name: '골목 국숫집', ...kerb('h', 5, 6) },
    dock: { name: '7번 부두', ...kerb('v', 1, 6) },
    tower: { name: '방송탑', ...kerb('h', 2, 2) },
    house: { name: '모란의 집', ...kerb('h', 1, 7) },
    arcade: { name: '오락실', ...kerb('v', 3, 2) },
    hotel: { name: '호텔 오닉스', ...kerb('h', 3, 0) },
    market: { name: '밤시장', ...kerb('v', 6, 6) },
    gallery: { name: '유리 공방', ...kerb('h', 4, 7) },
    cold: { name: '냉동 창고', ...kerb('h', 6, 2) },
    station: { name: '옛 기차역', ...kerb('v', 8, 6) },
    office: { name: '오닉스 본사', ...kerb('v', 2, 0) },
    north: { name: '북쪽 다리', ...kerb('h', 0, 4) },
    south: { name: '남쪽 다리', ...kerb('h', 8, 4) },
    ferry: { name: '강변 선착장', ...kerb('v', 5, 4) },
    school: { name: '언덕 학교', ...kerb('v', 8, 0) },
  };
  // Letters blown into the back lanes: twenty, well spread
  const letters = [];
  const rest = nooks.map((p) => p.map(Math.round));
  while (letters.length < 20) {
    rest.sort((p, q) => Math.min(...letters.map((l) => Math.hypot(l[0] - q[0], l[1] - q[1]))) - Math.min(...letters.map((l) => Math.hypot(l[0] - p[0], l[1] - p[1]))));
    letters.push(rest.shift());
  }

  const api = { W, H, LANE, WALK, xs, ys, nodes, edges, blocks, solids, parks, trees, tunnels, RIVER, places, letters, near, blocked, covered, nearestEdge, route, length, district, bounds: { L, T, R, B } };
  if (typeof module !== 'undefined') module.exports = api;
  else window.CityMap = api;
})();
