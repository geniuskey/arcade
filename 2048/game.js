'use strict';
// The rules: a sliding board, a guardian beside it, and a journey of such fights. No DOM.
(() => {
  // Directions and sides share their numbers: 0 up, 1 right, 2 down, 3 left.
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const SQUARE = ['....', '....', '....', '....'];
  const LIGHT = 9;

  class Board {
    constructor({ rows = SQUARE, seed = 1, rules = {} } = {}) {
      this.w = rows[0].length;
      this.h = rows.length;
      this.rows = rows;
      this.open = [...rows.join('')].map((c) => c !== '#');
      this.cells = this.open.map(() => null);
      this.pits = this.open.map(() => null); // holes for a while: { t, kept }
      this.rules = rules;
      this.seed = seed >>> 0 || 1;
      this.id = 1;
    }
    // The state of the dice is part of the board, so an undone move meets the same tile again.
    random() {
      let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    pick(list) {
      return list[Math.floor(this.random() * list.length)];
    }
    put(i, v, more = {}) {
      return (this.cells[i] = { id: this.id++, v, ...more });
    }
    free() {
      return this.cells.flatMap((t, i) => (this.open[i] && !t && !this.pits[i] ? [i] : []));
    }
    lanes(dir) {
      this.table ??= DIRS.map(([dx, dy]) => {
        const out = [];
        for (let a = 0; a < (dx ? this.h : this.w); a++) {
          const lane = [];
          for (let b = 0; b < (dx ? this.w : this.h); b++) {
            const n = dx + dy > 0 ? (dx ? this.w : this.h) - 1 - b : b;
            lane.push(dx ? a * this.w + n : n * this.w + a);
          }
          out.push(lane);
        }
        return out;
      });
      return this.table[dir];
    }
    // Does tile t go into the piece p that lies in front of it?
    fits(p, t) {
      const { chain, triple, low } = this.rules,
        q = p.t;
      if (q.rock || t.rock) return false;
      if (p.n > 1 && !chain) return !!triple && p.n === 2 && p.v0 === t.v && !t.wild;
      if (triple && p.n === 2 && p.v0 === t.v && !t.wild) return true;
      return q.v === t.v || !!q.wild || !!t.wild || (!!low && q.v + t.v === 6);
    }
    // Everything slides as far as it can. Returns what went where and what became one.
    slide(dir) {
      const out = { dir, moved: false, steps: [], merges: [] };
      for (const lane of this.lanes(dir)) {
        let spot = 0,
          row = [];
        const settle = () => {
          for (const p of row) {
            this.cells[p.at] = p.t;
            for (const [id, from] of p.from) if (from !== p.at) (out.moved = true), out.steps.push({ id, from, to: p.at });
          }
          row = [];
        };
        const join = (p, q) => {
          const triple = p.n === 2 && !!this.rules.triple && p.v0 === q.t.v && p.t.v !== q.t.v;
          const v = triple ? p.t.v * 2 : p.t.wild || q.t.wild ? Math.max(p.t.wild ? 0 : p.t.v, q.t.wild ? 0 : q.t.v, 4) * 2 : p.t.v === q.t.v ? p.t.v * 2 : 8;
          const els = [...(p.els || [p.t.el]), ...(q.els || [q.t.el])].filter(Boolean);
          const el = p.t.el && p.t.el === q.t.el ? p.t.el : null;
          p.v0 = p.n === 1 && !p.t.wild && v === p.t.v * 2 ? p.t.v : 0;
          p.n += q.n;
          p.from.push(...q.from);
          p.els = els;
          p.t = { id: this.id++, v, ...(el && { el }) };
          p.merged = true;
          out.moved = true;
        };
        for (let k = 0; k < lane.length; k++) {
          const i = lane[k],
            t = this.cells[i];
          if (!this.open[i] || this.pits[i]) {
            settle();
            spot = k + 1;
            continue;
          }
          if (!t) continue;
          const p = { t, n: 1, at: i, from: [[t.id, i]] };
          if (t.ice) {
            // held in place, but an equal tile may still be pushed into it
            settle();
            row.push(p);
            spot = k + 1;
            continue;
          }
          this.cells[i] = null;
          const front = row.at(-1);
          if (front && this.fits(front, p.t)) {
            join(front, p);
            while (this.rules.chain && row.length > 1 && this.fits(row.at(-2), row.at(-1).t)) {
              const last = row.pop();
              join(row.at(-1), last);
              spot--;
            }
          } else {
            p.at = lane[spot++];
            row.push(p);
          }
          for (const q of row) if (q.merged && !out.merges.includes(q)) out.merges.push(q);
        }
        settle();
      }
      // a piece that went into another one in the same move is no merge of its own
      out.merges = out.merges.filter((p) => this.cells[p.at] === p.t).map((p) => ({ at: p.at, id: p.t.id, v: p.t.v, n: p.n, els: p.els, el: p.t.el || null }));
      return out;
    }
    copy() {
      const b = Object.create(Object.getPrototypeOf(this));
      Object.assign(b, this);
      b.cells = this.cells.map((t) => t && { ...t });
      b.pits = this.pits.map((p) => p && { ...p });
      return b;
    }
    can(dir) {
      return Board.prototype.copy.call(this).slide(dir).moved;
    }
    get stuck() {
      return ![0, 1, 2, 3].some((d) => this.can(d));
    }
    get top() {
      return Math.max(0, ...this.cells.map((t) => (t && !t.rock && !t.wild ? t.v : 0)));
    }
    beside(i) {
      const x = i % this.w,
        y = Math.floor(i / this.w);
      return DIRS.flatMap(([a, b]) => (x + a >= 0 && x + a < this.w && y + b >= 0 && y + b < this.h ? [i + a + b * this.w] : []));
    }
    get corners() {
      return [0, this.w - 1, this.w * (this.h - 1), this.w * this.h - 1];
    }
  }

  // ---------- the classic game: two tiles to begin with, one in ten new tiles is a 4 ----------
  class Classic extends Board {
    constructor(seed, saved) {
      super({ seed });
      this.score = 0;
      this.over = this.done = false;
      this.last = null;
      if (saved) {
        this.seed = saved.seed;
        this.score = saved.score;
        this.done = saved.done;
        saved.cells.forEach((v, i) => v && this.put(i, v));
        this.over = this.stuck;
      } else this.spawn(), this.spawn();
    }
    spawn() {
      const i = this.pick(this.free());
      return { at: i, id: this.put(i, this.random() < 0.9 ? 2 : 4).id };
    }
    save() {
      return { seed: this.seed, score: this.score, done: this.done, cells: this.cells.map((t) => t?.v || 0) };
    }
    move(dir) {
      if (this.over) return null;
      const before = this.save(),
        r = this.slide(dir);
      if (!r.moved) return null;
      this.last = before;
      r.gain = r.merges.reduce((s, m) => s + m.v, 0);
      this.score += r.gain;
      r.spawn = this.spawn();
      if (!this.done && this.top >= 2048) this.done = r.won = true;
      this.over = this.stuck;
      return r;
    }
    undo() {
      return this.last && new Classic(1, this.last);
    }
  }

  // ---------- riddles: no new tiles; make everything one within a number of moves ----------
  // A riddle is rows of signs: . empty, # no floor, R rock, 1-9 a power of two, a-i the same frozen.
  class Riddle extends Board {
    constructor({ rows, moves }) {
      super({ rows });
      this.moves = moves;
      this.used = 0;
      this.past = [];
      [...rows.join('')].forEach((c, i) => {
        if (c === 'R') this.put(i, 0, { rock: true });
        else if (/[1-9]/.test(c)) this.put(i, 2 ** c);
        else if (/[a-i]/.test(c)) this.put(i, 2 ** (c.charCodeAt(0) - 96), { ice: 99 });
      });
    }
    get left() {
      return this.cells.filter((t) => t && !t.rock).length;
    }
    get goal() {
      return this.cells.reduce((s, t) => s + (t && !t.rock ? t.v : 0), 0);
    }
    get key() {
      return this.cells.map((t) => (t ? (t.rock ? 'R' : t.v + (t.ice ? 'i' : '')) : '')).join();
    }
    move(dir) {
      if (this.solved || this.used >= this.moves) return null;
      const cells = this.cells.map((t) => t && { ...t }),
        r = this.slide(dir);
      if (!r.moved) return null;
      this.past.push(cells);
      this.used++;
      r.broken = shatter(this, r.merges);
      this.solved = this.left === 1;
      return r;
    }
    undo() {
      if (!this.past.length) return false;
      this.cells = this.past.pop();
      this.used--;
      this.solved = false;
      return true;
    }
  }
  // Rocks and ice break when something is merged right beside them.
  function shatter(b, merges) {
    const out = [];
    for (const m of merges)
      for (const i of b.beside(m.at)) {
        const t = b.cells[i];
        if (t?.rock) out.push({ at: i, what: 'rock' }), (b.cells[i] = null);
        else if (t?.ice) out.push({ at: i, what: 'ice' }), delete t.ice;
      }
    return out;
  }
  // The fewest moves that solve a riddle (or null), and in how many ways.
  function solve(riddle, limit = riddle.moves) {
    let now = new Map([[riddle.key, { b: riddle, ways: 1, path: '' }]]);
    const seen = new Set(now.keys());
    for (let n = 1; n <= limit; n++) {
      const next = new Map();
      let ways = 0,
        path;
      for (const { b, ways: w, path: p } of now.values())
        for (let d = 0; d < 4; d++) {
          const c = Board.prototype.copy.call(b),
            r = c.slide(d);
          if (!r.moved) continue;
          shatter(c, r.merges);
          if (c.left === 1) {
            ways += w;
            path ??= p + d;
            continue;
          }
          const k = c.key;
          if (seen.has(k)) continue;
          const old = next.get(k);
          if (old) old.ways += w;
          else next.set(k, { b: c, ways: w, path: p + d });
        }
      if (ways) return { moves: n, ways, path, seen: seen.size };
      for (const k of next.keys()) seen.add(k);
      now = next;
    }
    return null;
  }

  // ---------- a fight ----------
  class Fight extends Board {
    constructor({ foe, own = {}, spark = 'sun', hearts = 3, power = 1, slow = 0, seed = 1 }) {
      super({ rows: foe.rows || SQUARE, seed, rules: { chain: own.chain, triple: own.triple, low: own.low } });
      Object.assign(this, { foe, own, spark, hearts, power, slow });
      this.max = this.hp = Math.round(foe.hp * power);
      this.sides = foe.pair ? [3, 1] : [foe.side ?? 0];
      this.light = Math.min(this.cap, 2 + 2 * (own.bowl || 0) + (own.glow || 0));
      this.turn = this.step = this.wait = 0;
      this.lock = this.shield = null;
      this.breath = own.breath || 0;
      this.gifts = 3 * (own.sand || 0); // free undos
      this.status = 'play';
      this.past = [];
      const seeds = [2, 2, ...Array(own.first || 0).fill(32)];
      for (const v of seeds) this.put(this.pick(this.free()), v);
      this.plan();
    }
    get cap() {
      return LIGHT + 3 * (this.own.bowl || 0);
    }
    has(id) {
      return this.own[id] || 0;
    }
    // ---------- what the guardian means to do ----------
    get pattern() {
      return this.foe.late && this.hp < this.max / 2 ? this.foe.late : this.foe.plan;
    }
    plan() {
      const p = this.pattern[this.step++ % this.pattern.length];
      const [kind, count, n = 1] = p;
      const i = (this.intent = { kind, n, count: Math.max(2, count + this.slow + this.has('clock') - (this.turn > (this.foe.boss ? 170 : 110) ? 1 : 0)) });
      const tiles = this.cells.flatMap((t, k) => (t && !t.rock && !t.ice ? [k] : [])).sort((a, b) => this.cells[b].v - this.cells[a].v);
      const floor = this.open.flatMap((o, k) => (o && !this.pits[k] ? [k] : []));
      const some = (list, count) => {
        const rest = [...list],
          out = [];
        while (out.length < count && rest.length) out.push(...rest.splice(Math.floor(this.random() * rest.length), 1));
        return out;
      };
      if (kind === 'freeze') i.cells = some(tiles.slice(0, n + 3), n);
      else if (kind === 'rock') i.cells = some(floor.filter((k) => !this.cells[k]?.rock), n);
      else if (kind === 'pit') i.cells = some(n > 1 || this.random() < 0.4 ? floor : floor.filter((k) => this.corners.includes(k)), n);
      else if (kind === 'swap') {
        const a = tiles[Math.floor(this.random() * Math.min(2, tiles.length))];
        i.cells = [a, ...some(floor.filter((k) => k !== a && !this.beside(a).includes(k)), 1)];
      } else if (kind === 'pull') i.dir = this.pick([0, 1, 2, 3].filter((d) => !this.sides.includes(d)));
      else if (kind === 'lock') i.dir = this.pick([this.sides[0], (this.sides[0] + 1) % 4, (this.sides[0] + 3) % 4]);
      else if (kind === 'walk') i.sides = this.foe.pair ? this.sides.map((s) => (s + 1) % 4) : [this.pick([1, 2, 3].map((k) => (this.sides[0] + k) % 4))];
      else if (kind === 'roar') i.need = i.left = Math.round((this.max * (this.foe.boss ? 3 : 6)) / 100);
      if (i.cells && !i.cells.length) (i.kind = 'walk'), (i.sides = [(this.sides[0] + 1) % 4]);
    }
    act() {
      const { kind, cells = [], n, dir } = this.intent,
        e = { type: 'act', kind, cells, dir, marks: [] };
      if (kind === 'freeze') for (const i of cells) {
        const t = this.cells[i];
        if (t && !t.rock) (t.ice = this.has('warm') ? 2 : 7), e.marks.push(i);
      }
      if (kind === 'rock') for (const i of cells) {
        const t = this.cells[i];
        if (this.pits[i]) continue;
        // whatever lies there is crushed
        if (t && !t.rock) (e.crushed ??= []).push(i);
        e.marks.push(i);
        this.put(i, 0, { rock: true });
      }
      if (kind === 'pit') for (const i of cells) if (!this.pits[i]) (this.pits[i] = { t: 6, kept: this.cells[i] }), (this.cells[i] = null), e.marks.push(i);
      if (kind === 'swap' && cells.length === 2 && !cells.some((i) => this.pits[i])) {
        const [a, b] = cells;
        [this.cells[a], this.cells[b]] = [this.cells[b], this.cells[a]];
        e.marks.push(a, b);
      }
      if (kind === 'pull') {
        e.slide = this.slide(dir);
        e.hits = this.strike(e.slide);
      }
      if (kind === 'lock') this.lock = { dir, t: 4 };
      if (kind === 'shield') this.shield = { need: n, t: 7 };
      if (kind === 'walk') this.sides = e.sides = this.intent.sides;
      if (kind === 'roar') this.hearts--;
      return e;
    }
    // ---------- light out of merges ----------
    strike(r) {
      const { own, sides } = this,
        hit = sides.includes(r.dir),
        out = { hit, list: [], broken: [], eaten: [], light: 0, total: 0, delay: 0 };
      const strong = 1 + 0.25 * (1 + this.has('twin')) * (r.merges.length - 1),
        room = this.has('room') ? 1 + 0.05 * this.has('room') * this.free().length : 1;
      let blocked = 0;
      for (const m of r.merges) {
        const wide = m.els.length > 1 && m.els[0] === m.els[1] ? 1 + this.has('echo') : 1;
        let d = m.v;
        if (own.small && m.v <= 8) d += 6 * own.small;
        if (own.heavy && m.v >= 32) d *= 1 + 0.5 * own.heavy;
        if (own.corner && this.corners.includes(m.at)) d *= 1 + own.corner;
        for (const el of m.els) {
          if (el === 'sun') d *= 1 + wide;
          if (el === 'ice') out.delay += wide;
          if (el === 'stone') this.quake(m.at, out);
          if (el === 'void') for (let k = 0; k < wide; k++) d += this.eat(m.at, out);
        }
        d *= strong * room * (1 + 0.15 * this.wait * this.has('wait'));
        out.broken.push(...shatter(this, [m]));
        if (hit) {
          if (this.shield) {
            if (m.v < this.shield.need && !m.els.includes('stone')) {
              blocked++;
              out.list.push({ at: m.at, v: m.v, d: 0, els: m.els });
              continue;
            }
            this.shield = null;
            out.crack = true;
          }
        } else {
          out.light += m.v >= 32 ? 2 : 1;
          d *= 0.35 * this.has('mirror');
        }
        d = Math.round(d);
        out.total += d;
        out.list.push({ at: m.at, v: m.v, d, els: m.els });
      }
      if (own.crush) for (const b of out.broken) (out.total += 14 * own.crush), (out.light += 1);
      if (r.merges.length) this.wait = hit && blocked < r.merges.length ? 0 : Math.min(10, this.wait + 1);
      else this.wait = Math.min(10, this.wait + 1);
      this.light = Math.min(this.cap, this.light + out.light);
      this.hp = Math.max(0, this.hp - out.total);
      if (this.intent.kind === 'roar') this.intent.left -= out.total;
      return out;
    }
    quake(at, out) {
      const x = at % this.w,
        y = Math.floor(at / this.w);
      this.cells.forEach((t, i) => {
        if (!t || Math.abs((i % this.w) - x) > 1 || Math.abs(Math.floor(i / this.w) - y) > 1) return;
        if (t.rock) (this.cells[i] = null), out.broken.push({ at: i, what: 'rock' });
        else if (t.ice) delete t.ice, out.broken.push({ at: i, what: 'ice' });
      });
      if (this.shield && this.sides.length) (this.shield = null), (out.crack = true);
    }
    eat(at, out) {
      let best = -1;
      this.cells.forEach((t, i) => {
        if (t && !t.rock && !t.wild && i !== at && (best < 0 || t.v < this.cells[best].v)) best = i;
      });
      if (best < 0 || this.cells[best].v > 16) return 0;
      const v = this.cells[best].v;
      out.eaten.push(best);
      this.cells[best] = null;
      return v * 2;
    }
    spawn() {
      const list = this.free();
      if (!list.length) return null;
      const i = this.pick(list),
        four = this.random() < 0.1 + 0.25 * this.has('seed');
      if (this.has('wild') && this.random() < 0.06 * this.has('wild')) return { at: i, id: this.put(i, 2, { wild: true }).id };
      // the spark you set out with, and whatever pouches you have found
      const pouch = { sun: 0, ice: 0, stone: 0, void: 0 };
      pouch[this.spark] += 0.12;
      for (const el in pouch) pouch[el] += 0.09 * this.has('p' + el);
      let q = this.random();
      const el = Object.keys(pouch).find((k) => (q -= pouch[k]) < 0);
      return { at: i, id: this.put(i, four ? 4 : 2, el && { el }).id };
    }
    // A list of events. While somebody is watching, each one remembers what the board looked like.
    log() {
      const out = [];
      if (this.watch) out.push = (e) => Array.prototype.push.call(out, { ...e, view: this.view() });
      return out;
    }
    view() {
      return {
        cells: this.cells.map((t) => t && { ...t }), pits: this.pits.map((p) => p && p.t), sides: [...this.sides], lock: this.lock && { ...this.lock }, shield: this.shield && { ...this.shield }, intent: { ...this.intent }, hp: this.hp, light: this.light, hearts: this.hearts,
      };
    }
    // ---------- one move of the player ----------
    blocked(dir) {
      return this.lock?.dir === dir && [0, 1, 2, 3].some((d) => d !== dir && this.can(d));
    }
    note() {
      const { past, foe, own, table, ...rest } = this;
      this.past.push({ ...rest, cells: this.cells.map((t) => t && { ...t }), pits: this.pits.map((p) => p && { ...p, kept: p.kept && { ...p.kept } }), lock: this.lock && { ...this.lock }, shield: this.shield && { ...this.shield }, intent: { ...this.intent } });
      if (this.past.length > 12) this.past.shift();
    }
    move(dir) {
      if (this.status !== 'play') return null;
      if (this.blocked(dir)) return [{ type: 'locked', dir }];
      this.note();
      const r = this.slide(dir);
      if (!r.moved) return this.past.pop(), null;
      const out = this.log();
      out.push({ type: 'slide', ...r });
      const hits = this.strike(r);
      out.push({ type: 'hit', dir, ...hits });
      if (this.won(out)) return out;
      out.push({ type: 'spawn', ...this.spawn() });
      this.turn++;
      // time passes for everything that lasts
      const melted = [],
        back = [];
      this.cells.forEach((t, i) => t?.ice && --t.ice <= 0 && (delete t.ice, melted.push(i)));
      this.pits.forEach((p, i) => p && --p.t <= 0 && ((this.pits[i] = null), (this.cells[i] = p.kept), back.push(i)));
      if (melted.length || back.length) out.push({ type: 'time', melted, back });
      if (this.lock && --this.lock.t <= 0) this.lock = null;
      if (this.shield && --this.shield.t <= 0) this.shield = null;
      this.intent.count = Math.min(9, this.intent.count + hits.delay);
      if (this.intent.kind === 'roar' && this.intent.left <= 0) {
        out.push({ type: 'hushed' });
        this.plan();
      } else if (--this.intent.count <= 0) {
        out.push(this.act());
        if (this.won(out)) return out;
        if (this.hearts <= 0) {
          this.status = 'lost';
          out.push({ type: 'lost' });
          return out;
        }
        this.plan();
      }
      this.rescue(out);
      return out;
    }
    won(out) {
      const seen = this.foe.memory && this.top >= this.foe.memory;
      if (this.hp > 0 && !seen) return false;
      this.status = 'won';
      this.memory = !!seen;
      out.push({ type: 'won', memory: this.memory });
      return true;
    }
    // No move left: a heart breaks and takes the small half of the board with it.
    rescue(out) {
      if (this.status !== 'play' || !this.stuck) return;
      // Held by ice alone, with room to spare: it cracks, and that costs nothing.
      const held = this.cells.flatMap((t, i) => (t?.ice ? [i] : []));
      if (held.length && this.free().length) {
        for (const i of held) delete this.cells[i].ice;
        out.push({ type: 'time', melted: held, back: [] });
        if (!this.stuck) return;
      }
      const saved = this.breath > 0;
      if (saved) this.breath--;
      else this.hearts--;
      if (this.hearts <= 0) {
        this.status = 'lost';
        out.push({ type: 'lost' });
        return;
      }
      const gone = [];
      this.pits.forEach((p, i) => p && ((this.cells[i] = p.kept), (this.pits[i] = null)));
      this.cells.forEach((t, i) => t?.ice && delete t.ice);
      const order = this.cells.flatMap((t, i) => (t ? [i] : [])).sort((a, b) => (this.cells[a].rock ? -1 : this.cells[a].v) - (this.cells[b].rock ? -1 : this.cells[b].v));
      for (const i of order.slice(0, Math.ceil(order.length * 0.6))) gone.push(i), (this.cells[i] = null);
      this.lock = null;
      this.past = [];
      this.plan();
      out.push({ type: 'broke', gone, saved });
    }
    // ---------- tools ----------
    cost(tool) {
      if (tool === 'undo') return this.gifts > 0 ? 0 : 1;
      return Math.max(1, { swap: 4, hammer: 3 }[tool] - this.has('cheap'));
    }
    ready(tool) {
      return this.status === 'play' && this.light >= this.cost(tool) && (tool !== 'undo' || this.past.length > 0);
    }
    undo() {
      if (!this.ready('undo')) return false;
      const price = this.cost('undo'),
        free = this.gifts - (price ? 0 : 1),
        { foe, own, past, table } = this,
        old = past.pop();
      Object.assign(this, old, { foe, own, past, table });
      this.light = Math.max(0, this.light - price);
      this.gifts = free;
      return true;
    }
    // hammer: one cell. swap: two cells, each holding something or nothing.
    use(tool, cells) {
      if (!this.ready(tool) || cells.some((i) => !this.open[i] || this.pits[i])) return null;
      if (!cells.some((i) => this.cells[i]) || (tool === 'swap' && cells[0] === cells[1])) return null;
      this.note();
      this.light -= this.cost(tool);
      if (tool === 'hammer') this.cells[cells[0]] = null;
      else {
        const [a, b] = cells;
        [this.cells[a], this.cells[b]] = [this.cells[b], this.cells[a]];
        for (const i of cells) if (this.cells[i]?.ice) delete this.cells[i].ice;
      }
      const out = this.log();
      out.push({ type: 'tool', tool, cells });
      this.rescue(out);
      return out;
    }
  }

  const api = { Board, Classic, Riddle, Fight, solve, shatter, DIRS, SQUARE, LIGHT };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Cosmic = api;
})();
