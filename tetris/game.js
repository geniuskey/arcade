'use strict';
// Rules of the falling crystals, without any DOM.
(() => {
  const COLS = 10,
    ROWS = 24, // the first four are above the screen
    HIDE = 4;
  const DAS = 0.15,
    ARR = 0.032,
    LOCK = 0.5,
    RESETS = 15, // moves that may put off a landing
    FULL = 15; // charge of the nova gauge
  const GARBAGE = 8,
    IRON = 9,
    STAR = 10;

  // ---------- shapes ----------
  // 1..7 = I O T S Z J L, each turned clockwise four times inside its box.
  const base = [
    null,
    ['....', '####', '....', '....'],
    ['##', '##'],
    ['.#.', '###', '...'],
    ['.##', '##.', '...'],
    ['##.', '.##', '...'],
    ['#..', '###', '...'],
    ['..#', '###', '...'],
  ];
  const shapes = base.map((rows) => {
    if (!rows) return null;
    const turns = [];
    let m = rows.map((r) => [...r].map((c) => c === '#'));
    for (let r = 0; r < 4; r++) {
      const cells = [];
      m.forEach((row, y) => row.forEach((on, x) => on && cells.push([x, y])));
      turns.push(cells);
      m = m.map((_, y) => m.map((row, x) => m[m.length - 1 - x][y]));
    }
    return turns;
  });
  // Where a turning piece may slip when it does not fit: x right, y up. Keyed by "from to".
  const kicks = { '01': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '12': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '23': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '30': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]] };
  const longKicks = { '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '12': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '23': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '30': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]] };
  for (const table of [kicks, longKicks]) for (const key of Object.keys(table)) table[key[1] + key[0]] = table[key].map(([x, y]) => [-x, -y]);

  const gravity = (level) => (0.8 - (Math.min(level, 20) - 1) * 0.007) ** (Math.min(level, 20) - 1); // seconds a row

  // ---------- one well ----------
  class Well {
    constructor({ random = Math.random, emit = () => {}, level = 1, onAttack = null } = {}) {
      Object.assign(this, { random, emit, onAttack, level });
      this.reset();
      this.queue = [];
      this.hold = 0;
      this.lines = this.pieces = this.score = this.charge = this.sent = 0;
      this.boost = 1; // how fast the gauge fills
      this.spawn();
    }
    reset() {
      this.rows = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
      this.pending = []; // rubble on its way: { n, t }
      this.alive = true;
      this.combo = -1;
      this.b2b = false;
      this.fx = { fog: 0, ice: null, stolen: null, tilt: null, mirror: 0, calm: 0, twin: 0, frozen: 0 };
      this.dir = this.das = 0;
      this.soft = false;
      this.hammer = false;
    }
    next() {
      while (this.queue.length < 9) {
        const bag = [1, 2, 3, 4, 5, 6, 7];
        for (let i = 6; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        this.queue.push(...bag);
      }
      return this.queue.shift();
    }
    spawn(kind) {
      const k = kind || this.next();
      this.cur = { k, r: 0, x: k === 2 ? 4 : 3, y: HIDE - 2 };
      this.fallT = this.lockT = this.resets = 0;
      this.spun = 0;
      if (!this.fits(this.cur)) return this.die();
      if (this.fits(this.cur, 0, 1)) this.cur.y++;
    }
    die() {
      this.alive = false;
      this.emit('dead');
    }
    solid(x, y) {
      return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && this.rows[y][x] !== 0) || this.fx.ice?.x === x;
    }
    fits(p, dx = 0, dy = 0, r = p.r) {
      return shapes[p.k][r].every(([x, y]) => !this.solid(p.x + dx + x, p.y + dy + y));
    }
    ghost() {
      let d = 0;
      while (this.fits(this.cur, 0, d + 1)) d++;
      return d;
    }

    // ---------- moves ----------
    get busy() {
      return !this.alive || this.fx.frozen > 0;
    }
    touch() {
      if (this.lockT && this.resets < RESETS) (this.lockT = 0), this.resets++;
    }
    shift(dx) {
      if (this.busy || !this.fits(this.cur, dx, 0)) return false;
      this.cur.x += dx;
      this.spun = 0;
      this.touch();
      return true;
    }
    // Held direction. The mirror trick swaps the two.
    steer(dir) {
      this.key = dir;
      const d = this.fx.mirror > 0 ? -dir : dir;
      if (d === this.dir) return;
      this.dir = d;
      this.das = 0;
      if (d && this.shift(d)) this.emit('move');
    }
    turn(by) {
      if (this.busy) return false;
      const p = this.cur,
        to = (p.r + by + 4) % 4;
      if (p.k === 2) return false;
      const table = p.k === 1 ? longKicks : kicks;
      for (const [i, [x, y]] of table[`${p.r}${to}`].entries())
        if (this.fits(p, x, -y, to)) {
          Object.assign(p, { x: p.x + x, y: p.y - y, r: to });
          this.spun = i + 1;
          this.touch();
          this.emit('turn', this.spin() > 0);
          return true;
        }
      return false;
    }
    keep() {
      if (this.busy || this.used || this.hammer || this.fx.stolen) return false;
      const old = this.hold;
      this.hold = this.cur.k;
      this.spawn(old);
      this.used = true;
      this.emit('hold');
      return true;
    }
    drop() {
      if (this.busy) return;
      const d = this.ghost();
      this.cur.y += d;
      if (d) this.spun = 0;
      this.score += d * 2;
      this.emit('drop', { cells: this.cells(), fell: d });
      this.lock(true);
    }
    cells(p = this.cur) {
      return shapes[p.k][p.r].map(([x, y]) => [p.x + x, p.y + y]);
    }

    // 0 none, 1 small, 2 full. A T that turned into a place with three filled corners.
    spin() {
      const p = this.cur;
      if (p.k !== 3 || !this.spun) return 0;
      const at = (x, y) => (this.solid(p.x + x, p.y + y) ? 1 : 0);
      const corners = [at(0, 0), at(2, 0), at(2, 2), at(0, 2)]; // clockwise
      if (corners.reduce((a, b) => a + b) < 3) return 0;
      return corners[p.r] + corners[(p.r + 1) % 4] === 2 || this.spun === 5 ? 2 : 1;
    }
    lock(hard = false) {
      const p = this.cur,
        cells = this.cells(),
        spin = this.spin();
      if (this.hammer) {
        this.hammer = false;
        let broken = 0;
        for (const [x, y] of cells) for (let k = Math.max(0, y); k < ROWS; k++) if (this.rows[k][x]) (this.rows[k][x] = 0), broken++;
        this.emit('smash', { cells, broken });
      } else {
        for (const [x, y] of cells) if (y >= 0) this.rows[y][x] = p.k;
        this.emit('lock', { cells, k: p.k, hard });
        const ice = this.fx.ice;
        if (hard && ice && cells.some(([x]) => Math.abs(x - ice.x) === 1)) {
          this.emit('crack', ice);
          if (++ice.hits >= 3) (this.fx.ice = null), this.emit('thaw');
        }
        if (cells.every(([, y]) => y < HIDE)) return this.die();
      }
      this.pieces++;
      const n = this.clear(spin);
      if (!n) this.rise();
      this.used = false;
      if (this.alive) this.spawn();
    }
    // Takes away full rows and works out what the move was worth.
    clear(spin = 0) {
      const ys = [];
      let iron = 0;
      this.rows.forEach((row, y) => {
        if (!row.every(Boolean)) return;
        // Iron rows only crack the first time.
        if (row.includes(IRON)) {
          iron++;
          this.rows[y] = row.map((c) => (c === IRON ? GARBAGE : c));
          this.emit('dent', y);
        } else ys.push(y);
      });
      const n = ys.length + iron;
      if (!n) {
        this.combo = -1;
        if (spin) this.score += 400 * this.level;
        return 0;
      }
      const gone = ys.map((y) => [y, this.rows[y]]);
      for (const y of ys) {
        this.rows.splice(y, 1);
        this.rows.unshift(Array(COLS).fill(0));
      }
      this.combo++;
      const hard = n === 4 || spin > 0,
        chain = hard && this.b2b;
      if (ys.length) this.b2b = hard;
      let attack = spin === 2 ? n * 2 : [0, 0, 1, 2, 4][n];
      if (spin === 1) attack = n - 1;
      if (chain) attack++;
      attack += [0, 0, 1, 1, 2, 2, 3, 3, 4][Math.min(8, this.combo)];
      const perfect = this.rows.every((row) => !row.some(Boolean));
      if (perfect) attack += 6;
      const worth = spin === 2 ? [0, 800, 1200, 1600][n] : spin ? [0, 200, 400][n] : [0, 100, 300, 500, 800][n];
      this.score += Math.round(((worth * (chain ? 1.5 : 1) + this.combo * 50 + (perfect ? 2000 : 0)) * this.level));
      if (this.fx.twin > 0) attack *= 2;
      this.lines += n;
      this.fx.fog = 0;
      const s = this.fx.stolen;
      if (s && (s.lines -= n) <= 0) (this.fx.stolen = null), (this.hold = s.k), this.emit('returned');
      if (this.fx.mirror) (this.fx.mirror = 0), this.steer(this.key || 0);
      this.fill(n + attack);
      const event = { n, gone, spin, chain, combo: this.combo, attack, perfect };
      this.emit('clear', event);
      this.onAttack?.(attack, event);
      return n;
    }
    fill(by) {
      const was = this.charge;
      this.charge = Math.min(FULL, was + by * this.boost);
      if (was < FULL && this.charge >= FULL) this.emit('ready');
    }
    // Rubble that has arrived pushes up from below, all through one gap.
    rise() {
      let room = 6,
        came = 0;
      for (const g of this.pending) {
        if (g.t > 0 || !room) continue;
        const n = Math.min(room, g.n);
        const gap = (g.gap ??= Math.floor(this.random() * COLS));
        for (let i = 0; i < n; i++) this.push(gap, g.iron ? IRON : GARBAGE);
        g.n -= n;
        room -= n;
        came += n;
      }
      this.pending = this.pending.filter((g) => g.n > 0);
      if (came) this.fill(came * 0.5), this.emit('rise', came);
    }
    push(gap, kind) {
      if (this.rows[0].some(Boolean)) return this.alive && this.die();
      this.rows.shift();
      this.rows.push(Array.from({ length: COLS }, (_, x) => (x === gap ? 0 : kind)));
    }
    get threat() {
      return this.pending.reduce((a, g) => a + g.n, 0);
    }
    heights() {
      return Array.from({ length: COLS }, (_, x) => {
        const y = this.rows.findIndex((r) => r[x]);
        return y < 0 ? 0 : ROWS - y;
      });
    }
    // Loose stars settle into the lowest columns.
    shower(n, places) {
      const cells = [];
      for (let i = 0; i < n; i++) {
        const h = this.heights(),
          x = places ? places[i] : h.indexOf(Math.min(...h)),
          y = ROWS - 1 - h[x];
        if (y < HIDE) continue;
        this.rows[y][x] = STAR;
        cells.push([x, y]);
      }
      this.settle();
      this.emit('shower', cells);
    }
    // Something else changed the pile: the piece in hand must not end up inside it.
    settle() {
      while (this.alive && !this.fits(this.cur)) if (--this.cur.y < -3) return this.die();
    }

    // ---------- time ----------
    update(dt) {
      if (!this.alive) return;
      const fx = this.fx;
      for (const g of this.pending) g.t -= dt;
      for (const k of ['fog', 'mirror', 'calm', 'twin']) {
        if (!fx[k]) continue;
        fx[k] = Math.max(0, fx[k] - dt);
        if (!fx[k]) {
          if (k === 'mirror') this.steer(this.key || 0);
          this.emit('fade', k);
        }
      }
      if (fx.ice && (fx.ice.t -= dt) <= 0) (fx.ice = null), this.emit('thaw');
      if (fx.frozen) {
        fx.frozen = Math.max(0, fx.frozen - dt);
        return;
      }
      if (this.dir) {
        this.das += dt;
        while (this.das >= DAS + ARR) {
          this.das -= ARR;
          if (this.shift(this.dir)) this.emit('move');
          else this.das = DAS; // against the wall
        }
      }
      if (fx.tilt) {
        const t = fx.tilt;
        if ((t.t -= dt) <= 0) (fx.tilt = null), this.emit('fade', 'tilt');
        else if (this.dir !== -t.dir && (t.slide -= dt) <= 0) {
          // Leaning against it holds the piece in place.
          t.slide = 0.62;
          this.shift(t.dir);
        }
      }
      if (this.fits(this.cur, 0, 1)) {
        this.lockT = 0;
        let pace = gravity(this.level);
        if (fx.calm) pace = 1e9;
        if (this.soft) pace = Math.min(pace, 0.04);
        this.fallT += dt;
        while (this.fallT >= pace && this.fits(this.cur, 0, 1)) {
          this.fallT -= pace;
          this.cur.y++;
          this.spun = 0;
          if (this.soft) this.score++, this.emit('soft');
        }
      } else {
        this.fallT = 0;
        this.lockT += dt;
        if (this.lockT > (fx.calm ? 2 : LOCK)) this.lock();
      }
    }
  }

  // ---------- a hand that plays by itself ----------
  // Tries every resting place of the piece in hand and of the one it could swap in.
  function choose(well, { greed = 0, slip = 0, random = Math.random }) {
    const options = [];
    const ice = well.fx.ice?.x;
    const heights = well.heights();
    const seen = [[well.cur.k, false]];
    if (!well.used && !well.fx.stolen && !well.hammer) {
      const other = well.hold || well.queue[0];
      if (other !== well.cur.k) seen.push([other, true]);
    }
    for (const [k, swap] of seen)
      for (let r = 0; r < (k === 2 ? 1 : 4); r++) {
        const cells = shapes[k][r];
        for (let x = -2; x < COLS; x++) {
          if (cells.some(([cx]) => x + cx < 0 || x + cx >= COLS || x + cx === ice)) continue;
          // rest on the highest column under the piece
          let y = Infinity;
          for (const [cx, cy] of cells) y = Math.min(y, ROWS - heights[x + cx] - 1 - cy);
          if (cells.every(([, cy]) => y + cy < HIDE)) continue;
          options.push({ k, swap, r, x, y, v: judge(well.rows, cells, x, y, greed) });
        }
      }
    if (!options.length) return { swap: false, r: 0, x: well.cur.x };
    options.sort((a, b) => b.v - a.v);
    return random() < slip ? options[Math.floor(random() * Math.min(options.length, 7))] : options[0];
  }
  function judge(rows, cells, x, y, greed) {
    const mine = (cx, cy) => cells.some(([a, b]) => x + a === cx && y + b === cy);
    let lines = 0;
    const kept = [];
    for (let cy = 0; cy < ROWS; cy++) {
      const row = rows[cy];
      let full = true,
        any = false;
      const line = [];
      for (let cx = 0; cx < COLS; cx++) {
        const on = row[cx] || (cy >= y && cy < y + 4 && mine(cx, cy));
        line.push(on);
        if (on) any = true;
        else full = false;
      }
      if (full) lines++;
      else if (any) kept.push(line);
    }
    let holes = 0,
      sum = 0,
      rough = 0,
      top = kept.length,
      deep = 0;
    const h = [];
    for (let cx = 0; cx < COLS; cx++) {
      let first = kept.findIndex((l) => l[cx]);
      if (first < 0) first = kept.length;
      h.push(kept.length - first);
      sum += kept.length - first;
      for (let i = first + 1; i < kept.length; i++) if (!kept[i][cx]) holes++, (deep += Math.min(4, i - first) * 0.12);
    }
    const last = greed && top < 13 ? COLS - 1 : COLS; // the greedy keep one column open
    for (let cx = 1; cx < last; cx++) rough += Math.abs(h[cx] - h[cx - 1]);
    for (let cx = 0; cx < last; cx++) {
      const well = Math.min(cx ? h[cx - 1] : 99, cx < COLS - 1 ? h[cx + 1] : 99) - h[cx];
      if (well > 2) rough += (well - 2) * 1.5;
    }
    let v = -0.42 * sum - 3.6 * holes - deep - 0.34 * rough - Math.max(0, top - 13) * 2.2;
    const eager = top < 11 ? greed : 0;
    v += [0, 1.2 - eager * 4, 2.6 - eager * 2, 4.6 - eager, 9 + eager * 6][lines];
    if (eager && !lines) v -= h[COLS - 1] * eager * 1.2;
    return v;
  }
  class Hand {
    constructor(well, { pace, greed = 0, slip = 0, random }) {
      Object.assign(this, { well, pace, greed, slip, random, wait: 0.6, plan: null, steps: 0 });
    }
    update(dt) {
      const w = this.well;
      if (w.busy) return;
      if (this.piece !== w.pieces) (this.piece = w.pieces), (this.plan = null);
      if (!this.plan) {
        const fog = w.fx.fog > 0 ? 0.3 : 0;
        this.plan = choose(w, { greed: this.greed, slip: this.slip + fog, random: this.random });
        this.wait = 1 / this.pace;
        this.step = this.wait * 0.16;
        this.ready = this.step;
      }
      this.wait -= dt;
      if ((this.ready -= dt) > 0) return;
      this.ready = this.step;
      const p = this.plan;
      if (p.swap) (p.swap = false), w.keep();
      else if (w.cur.r !== p.r && !p.stuck) p.stuck = !w.turn(p.r === (w.cur.r + 3) % 4 ? -1 : 1);
      else if (w.cur.x !== p.x && !p.blocked) p.blocked = !w.shift(Math.sign(p.x - w.cur.x));
      else if (this.wait <= 0) w.drop();
    }
  }

  // ---------- the rivals ----------
  // pace: pieces a second. trick: what it does to the player; every: seconds between tricks.
  const rivals = [
    { id: 'kong', name: '콩알', title: '혜성 병아리', trick: 'rain', skill: 'fill', pace: 0.34, slip: 0.36, greed: 0, every: 26, level: 1 },
    { id: 'mong', name: '몽글', title: '잠꾸러기 성운', trick: 'fog', skill: 'fog', pace: 0.44, slip: 0.28, greed: 0, every: 25, level: 2 },
    { id: 'musoe', name: '무쇠', title: '운석 골렘', trick: 'iron', skill: 'hammer', pace: 0.5, slip: 0.22, greed: 0, every: 25, level: 3 },
    { id: 'seori', name: '서리', title: '얼음달 여우', trick: 'ice', skill: 'freeze', pace: 0.58, slip: 0.19, greed: 0.2, every: 23, level: 4 },
    { id: 'kkamak', name: '까막', title: '별 도둑 까마귀', trick: 'steal', skill: 'return', pace: 0.66, slip: 0.16, greed: 0.3, every: 22, level: 4 },
    { id: 'pulse', name: '출렁', title: '맥동 해파리', trick: 'tilt', skill: 'calm', pace: 0.74, slip: 0.13, greed: 0.4, every: 21, level: 5 },
    { id: 'twin', name: '하나와 두나', title: '쌍둥이 별', trick: 'mirror', skill: 'twin', pace: 0.82, slip: 0.1, greed: 0.5, every: 20, level: 6 },
    { id: 'nox', name: '녹스', title: '검은 별', trick: 'all', skill: null, pace: 0.84, slip: 0.09, greed: 0.5, every: 17, level: 6, lives: 2 },
  ];
  const TELL = 4; // seconds of warning before a trick

  class Duel {
    // skill: the player's nova. ease: 0, 1, 2 slows the rival. helped: every rival is a friend.
    constructor({ index, skill = 'clean', ease = 0, helped = false, emit = () => {}, random = Math.random }) {
      const r = (this.rival = rivals[index]);
      Object.assign(this, { index, skill, emit, random, helped, t: 0, status: 'play', broken: 0, tell: null, last: '' });
      this.lives = r.lives || 1;
      this.clock = Math.min(18, r.every * 0.7);
      this.me = new Well({ random, level: r.level, emit: (n, d) => emit(n, d, 'me'), onAttack: (n, e) => this.hit(this.me, this.foe, n, e) });
      this.foe = new Well({ random, level: 1, emit: (n, d) => emit(n, d, 'foe'), onAttack: (n) => this.hit(this.foe, this.me, n) });
      this.hand = new Hand(this.foe, { pace: r.pace * [1, 0.8, 0.62][ease], slip: r.slip + ease * 0.06, greed: r.greed, random });
      this.ease = ease;
    }
    // Lines first cancel what is coming, the rest crosses over.
    hit(from, to, n, event) {
      if (event && this.tell && (event.n >= 2 || event.attack > 0)) this.interrupt();
      const late = Math.max(0, this.t - 45) / 30; // long duels get fiercer
      n = Math.round(n * (1 + late * 0.45));
      while (n > 0 && from.pending.length) {
        const g = from.pending[0],
          k = Math.min(n, g.n);
        g.n -= k;
        n -= k;
        if (!g.n) from.pending.shift();
      }
      if (n <= 0) return;
      from.sent += n;
      to.pending.push({ n, t: 1.1 });
      this.emit('send', n, from === this.me ? 'me' : 'foe');
    }
    interrupt() {
      this.emit('broken', this.tell.trick, 'foe');
      this.tell = null;
      this.broken++;
      this.foe.fx.frozen = Math.max(this.foe.fx.frozen, 2.5);
      this.clock = this.rival.every;
    }
    cast(trick) {
      const w = this.me,
        fx = w.fx;
      if (trick === 'rain') {
        const places = [];
        while (places.length < 3) {
          const x = Math.floor(this.random() * COLS);
          if (!places.includes(x)) places.push(x);
        }
        w.shower(3, places);
        w.clear();
      } else if (trick === 'fog') fx.fog = 14;
      else if (trick === 'iron') w.pending.push({ n: 2, t: 0, iron: true });
      else if (trick === 'ice') {
        // Near a wall, so that it never cuts the well in two.
        const free = [0, 1, COLS - 2, COLS - 1].filter((x) => !w.cells().some(([cx]) => cx === x));
        fx.ice = { x: free[Math.floor(this.random() * free.length)], hits: 0, t: 8 };
      } else if (trick === 'steal') {
        const k = w.hold || w.queue.shift();
        w.hold = 0;
        fx.stolen = { k, lines: 3 };
      } else if (trick === 'tilt') fx.tilt = { dir: this.random() < 0.5 ? -1 : 1, t: 11, slide: 0.6 };
      else if (trick === 'mirror') (fx.mirror = 9), w.steer(w.key || 0);
      this.emit('trick', trick, 'foe');
    }
    // The player's own nova.
    nova() {
      const w = this.me,
        o = this.foe;
      if (this.status !== 'play' || w.busy || w.charge < FULL) return false;
      w.charge = 0;
      this.emit('nova', this.skill, 'me');
      if (this.skill === 'clean') {
        const gone = [];
        for (let i = 0; i < 3; i++) gone.push([ROWS - 1 - i, w.rows.pop()]);
        for (let i = 0; i < 3; i++) w.rows.unshift(Array(COLS).fill(0));
        w.emit('swept', gone);
      } else if (this.skill === 'fill') {
        w.shower(9);
        w.clear();
      } else if (this.skill === 'fog') o.fx.fog = 14;
      else if (this.skill === 'hammer') w.hammer = true;
      else if (this.skill === 'freeze') o.fx.frozen = 6;
      else if (this.skill === 'return') {
        const n = w.threat;
        w.pending = [];
        o.pending.push({ n: n + 3, t: 0.8 });
        this.emit('send', n + 3, 'me');
      } else if (this.skill === 'calm') w.fx.calm = 12;
      else if (this.skill === 'twin') w.fx.twin = 14;
      return true;
    }
    update(dt) {
      if (this.status !== 'play') return;
      this.t += dt;
      this.me.update(dt);
      this.foe.update(dt);
      this.hand.update(dt);
      if (!this.me.alive) return this.finish('lost');
      if (!this.foe.alive) {
        if (--this.lives > 0) {
          this.foe.reset();
          this.foe.spawn();
          this.hand.plan = null;
          this.hand.pace *= 1.08;
          this.tell = null;
          this.clock = 8;
          this.me.pending = [];
          // Friends lend their light for the last stand.
          if (this.helped) (this.me.boost = 2), (this.me.charge = FULL);
          return this.emit('revive', this.helped, 'foe');
        }
        return this.finish('won');
      }
      if (this.foe.fx.frozen > 0) return;
      if (this.tell) {
        if ((this.tell.t -= dt) <= 0) {
          const { trick } = this.tell;
          this.tell = null;
          this.clock = this.rival.every * (1 + this.ease * 0.25);
          this.cast(trick);
        }
      } else if ((this.clock -= dt) <= 0) {
        let trick = this.rival.trick;
        if (trick === 'all') {
          const all = rivals.slice(0, 7).map((r) => r.trick).filter((k) => k !== this.last);
          trick = all[Math.floor(this.random() * all.length)];
        }
        this.last = trick;
        this.tell = { trick, t: TELL };
        this.emit('tell', trick, 'foe');
      }
    }
    finish(status) {
      this.status = status;
      this.emit(status);
    }
  }

  // ---------- alone ----------
  class Solo {
    constructor(mode, emit = () => {}, random = Math.random) {
      Object.assign(this, { mode, emit, t: 0, status: 'play' });
      this.me = new Well({
        random,
        emit: (n, d) => {
          emit(n, d, 'me');
          if (n !== 'clear') return;
          const level = mode === 'marathon' ? 1 + Math.floor(this.me.lines / 10) : 1;
          if (level > this.me.level) (this.me.level = level), emit('level', level, 'me');
        },
      });
    }
    get left() {
      return Math.max(0, 40 - this.me.lines);
    }
    nova() {}
    update(dt) {
      if (this.status !== 'play') return;
      this.t += dt;
      this.me.update(dt);
      if (this.mode === 'sprint' && !this.left) this.status = 'won';
      else if (!this.me.alive) this.status = 'lost';
      if (this.status !== 'play') this.emit(this.status);
    }
  }

  const api = { Well, Hand, Duel, Solo, rivals, shapes, choose, gravity, COLS, ROWS, HIDE, FULL, TELL, GARBAGE, IRON, STAR };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Nova = api;
})();
