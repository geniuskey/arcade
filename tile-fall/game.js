'use strict';
// The rules, without any drawing. Lengths are in units of which a tile spans 32 by 27.7.
(() => {
  const maps = typeof module !== 'undefined' ? require('./maps.js') : window.TileMaps;
  const DX = 24,
    DY = 16 * Math.sqrt(3),
    H = 64, // between two storeys
    G = 520,
    SPEED = 80,
    PIT = 44; // the lava lies this far below the lowest floor
  const GONE = 2;
  const levels = {
    easy: { fuse: 0.95, hp: 6, rest: 2.9, bot: 0, foe: 0.8 },
    normal: { fuse: 0.74, hp: 4, rest: 2.3, bot: 1, foe: 1 },
    hard: { fuse: 0.6, hp: 2, rest: 1.8, bot: 2, foe: 1.2 },
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const spot = (c, r) => [c * DX, (r + (c & 1 ? 0.5 : 0)) * DY];
  // The six neighbours, clockwise from the one above
  const around = [
    [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 0], [-1, -1]],
    [[0, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]],
  ];
  const beam = [0, 1, 2, 3, 4, 5].map((d) => {
    const a = (d * Math.PI) / 3 - Math.PI / 2;
    return [Math.cos(a), Math.sin(a)];
  });
  const firm = new Set(['A', 'E', '*', 's']); // no foot and no blow breaks these

  class Fall {
    constructor(spec, { level = 'normal', emit = () => {}, random = Math.random, humans = 1, bots = 0, versus = false } = {}) {
      Object.assign(this, { spec, level, emit, random, versus, L: levels[level], goal: versus ? { kind: 'last' } : spec.goal });
      this.build();
      this.t = 0;
      this.status = 'play';
      this.lit = 0;
      this.got = this.dropped = this.saved = this.lostKids = this.falls = 0;
      this.rainbow = false;
      this.waves = [];
      this.balls = [];
      this.rising = 0;
      this.front = -1e9;
      this.runners = [];
      this.foes = [];
      this.kids = [];
      this.boss = null;
      const hp = this.L.hp;
      const add = (i, at, o) => {
        const a = { i, x: 0, y: 0, f: 0, z: 0, ...at, vx: 0, vy: 0, vz: 0, face: 0, team: i, hp: 1, r: 7.5, ground: true, tile: null, coyote: 0, buffer: 0, wind: 0, cool: 0, stun: 0, safe: 0.6, air: 0, slam: false, out: false, in: { x: 0, y: 0, a: false, b: false }, was: {}, ...o };
        a.full = a.hp;
        this.runners.push(a);
        return a;
      };
      const at = (ch) => this.marks[ch]?.[0];
      if (versus) for (let i = 0; i < humans + bots; i++) add(i, at('@234'[i]), { human: i < humans, face: [0, Math.PI, Math.PI / 2, -Math.PI / 2][i] });
      else {
        add(0, at('@'), { human: true, hp });
        if (at('2')) add(1, at('2'), spec.ally ? { team: 0, hp: 99, ally: true } : { hp: spec.goal.kind === 'duel' ? 2 : 99, rival: true, pace: spec.goal.kind === 'race' ? { easy: 0.74, normal: 0.84, hard: 0.87 }[level] : 1, face: spec.goal.kind === 'duel' ? Math.PI : 0 });
        for (const m of (this.marks.g || []).slice(0, this.goal.first)) this.golem(m, true);
        for (const m of this.marks.k || []) this.kids.push({ ...m, vx: 0, vy: 0, vz: 0, r: 5, state: 'wait', ground: true, face: 0 });
        const b = at('B');
        if (b) this.boss = { ...b, kind: spec.goal.boss, r: 19, state: 'rest', t: 1.6, step: 0, vz: 0, face: Math.PI / 2, wear: 0 };
      }
      this.need = this.goal.need || 0;
      if (this.goal.kind === 'stroke') this.board = -1;
      if (this.goal.kind === 'stroke') this.nextBoard();
      for (const a of this.runners) this.stand(a);
      this.packs = [...(this.goal.packs || [])];
    }
    build() {
      this.floors = [];
      this.tiles = [];
      this.items = [];
      this.marks = {};
      this.spec.floors.forEach((rows, f) => {
        const floor = { f, z: -f * H, rows: rows.length, cols: rows[0].length / 2, map: new Map(), held: false, dirty: false };
        rows.forEach((line, r) => {
          for (let c = 0; c < floor.cols; c++) {
            const type = line[c * 2],
              on = line[c * 2 + 1];
            if (type === ' ') continue;
            const [x, y] = spot(c, r);
            const t = { f, c, r, x, y, z: floor.z, type, state: type === '=' ? GONE : 0, t: 0, all: 1, wear: 0, loose: false, lit: false, back: 0, shown: type === '=' ? 0 : 1, gone: 9 };
            floor.map.set(c + ',' + r, t);
            this.tiles.push(t);
            if (type === 'A') floor.held = true;
            if (on === 'o' || on === 'R') this.items.push({ kind: on === 'o' ? 'seed' : 'rain', x, y, z: floor.z, f, vz: 0 });
            else if (on !== ' ') (this.marks[on] ??= []).push({ x, y, z: floor.z, f });
          }
        });
        this.floors.push(floor);
      });
      this.lava = -(this.floors.length - 1) * H - PIT;
    }

    // ---------- the ground ----------
    cell(f, c, r) {
      return this.floors[f]?.map.get(c + ',' + r);
    }
    next(t, d) {
      const [a, b] = around[t.c & 1][d];
      return this.cell(t.f, t.c + a, t.r + b);
    }
    ring(t) {
      return [0, 1, 2, 3, 4, 5].map((d) => this.next(t, d));
    }
    // The cell around a point, whether or not its tile still stands
    at(f, x, y) {
      const c0 = Math.round(x / DX);
      let best = null,
        near = 1e9;
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        const r = Math.round(y / DY - (c & 1 ? 0.5 : 0)),
          [cx, cy] = spot(c, r),
          d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < near) (near = d), (best = [c, r]);
      }
      return this.cell(f, ...best);
    }
    up(t) {
      return !!t && t.state !== GONE;
    }
    // What carries a foot here: the tile under its middle, or one it still touches with the rim.
    under(f, x, y, rim = 4.5) {
      const t = this.at(f, x, y);
      if (this.up(t)) return t;
      for (let k = 0; k < 6; k++) {
        const n = this.at(f, x + beam[k][0] * rim, y + beam[k][1] * rim);
        if (this.up(n)) return n;
      }
      return null;
    }
    crack(t, wait, loose = false) {
      if (!this.up(t) || firm.has(t.type)) return false;
      if (t.state === 1) t.t = Math.min(t.t, wait);
      else {
        t.state = 1;
        t.t = t.all = wait;
        this.emit('crack', t);
      }
      if (loose) t.loose = true;
      return true;
    }
    drop(t) {
      t.state = GONE;
      t.gone = 0;
      t.shown = 0;
      if (t.type === 'm' && !(this.versus && this.t > 24)) t.back = 3.6; // moss withers when a round drags on
      this.floors[t.f].dirty = true;
      this.emit('drop', t);
      if (t.type === 'b') {
        this.emit('blast', t);
        for (const n of this.ring(t)) n && (n.type === 'r' ? this.chip(n) : this.crack(n, 0.22));
        for (const a of this.bodies()) if (a.f === t.f && Math.abs(a.z - t.z) < 20 && Math.hypot(a.x - t.x, a.y - t.y) < 42) this.toss(a, a.x - t.x, a.y - t.y, 95, 120);
      }
    }
    chip(t) {
      t.wear++;
      this.emit('chip', t);
      if (t.wear > 1) this.crack(t, 0.3);
    }
    grow(t, now = false) {
      if (t.state === 0 && !now) return;
      Object.assign(t, { state: 0, loose: false, wear: 0, back: 0, gone: 9, grown: this.t });
      if (now) t.shown = 1;
    }
    // Ground that no longer hangs together with a pillar comes down in one piece.
    hold(floor) {
      floor.dirty = false;
      if (!floor.held) return;
      const seen = new Set(),
        todo = [];
      for (const t of floor.map.values()) if (t.type === 'A') seen.add(t), todo.push(t);
      while (todo.length) for (const n of this.ring(todo.pop())) if (this.up(n) && !seen.has(n)) seen.add(n), todo.push(n);
      let n = 0,
        x = 0,
        y = 0;
      for (const t of floor.map.values())
        if (this.up(t) && !seen.has(t) && !t.loose && !firm.has(t.type)) {
          this.crack(t, 0.85, true);
          t.t = Math.max(t.t, 0.5);
          (n++, (x += t.x), (y += t.y));
        }
      if (n > 2) this.emit('loose', { n, x: x / n, y: y / n, z: floor.z, f: floor.f });
    }

    // ---------- things that stand and fall ----------
    *bodies() {
      for (const a of this.runners) if (!a.out) yield a;
      yield* this.foes;
      yield* this.kids;
    }
    toss(a, dx, dy, side, up) {
      if (a.safe > 0) return;
      const d = Math.hypot(dx, dy) || 1;
      a.vx = (dx / d) * side;
      a.vy = (dy / d) * side;
      a.vz = Math.max(a.vz, up);
      a.ground = false;
      a.air = 0;
      a.coyote = 0;
      a.stun = 0.16;
      a.wind = 0;
      a.slam = false;
      this.emit('toss', a);
    }
    // Moves a body and lets it land or fall. Returns true on the step it lands.
    carry(a, dt, pull = G) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.ground) {
        const t = this.under(a.f, a.x, a.y);
        if (t) {
          a.z = -a.f * H;
          a.tile = t;
          return false;
        }
        a.ground = false;
        a.vz = 0;
        a.air = 0;
        a.coyote = 0.09;
      }
      a.air += dt;
      const before = a.z;
      a.vz = Math.max(-330, a.vz - pull * dt);
      a.z += a.vz * dt;
      if (a.vz > 0) {
        // floors are open from below
        while (a.f > 0 && a.z > -(a.f - 1) * H + 2) a.f--;
        return false;
      }
      for (let f = 0; f < this.floors.length; f++) {
        const z = -f * H;
        if (before < z || a.z > z) continue;
        a.f = f;
        const t = a.ghost ? null : this.under(f, a.x, a.y);
        if (t) {
          Object.assign(a, { z, vz: 0, ground: true, tile: t });
          return true;
        }
        a.ghost = false;
        if (f < this.floors.length - 1) a.f = f + 1;
        break;
      }
      return false;
    }
    stand(a) {
      a.tile = this.under(a.f, a.x, a.y);
      if (a.tile) this.tread(a, a.tile, true);
    }
    tread(a, t, first) {
      if (t.type === 'c' || t.type === '=') {
        if (!t.lit) {
          t.lit = true;
          this.lit++;
          this.emit('lit', t);
        }
        return;
      }
      if (a.safe > 0 && !first) return;
      if (first) return;
      if (t.type === '*' && !this.bridged) {
        this.bridged = true;
        for (const b of this.tiles) if (b.type === '=') this.grow(b);
        this.emit('bridge', t);
      }
      if (t.type === 'r' || t.state === 1) return;
      this.crack(t, this.L.fuse * (t.type === 'i' ? 1.5 : t.type === 'b' ? 1.15 : 1));
    }
    leave(t) {
      if (t.type === 'c' || t.type === '=') this.crack(t, 0.1);
    }

    // ---------- runners ----------
    // The line of tiles a stomp would break
    aim(a) {
      const t = a.ground ? a.tile : this.at(a.f, a.x, a.y);
      if (!t) return null;
      const fx = a.x + Math.cos(a.face) * DY,
        fy = a.y + Math.sin(a.face) * DY;
      let best = 0,
        near = 1e9;
      beam.forEach(([x, y], d) => {
        const e = Math.hypot(t.x + x * DY - fx, t.y + y * DY - fy);
        if (e < near) (near = e), (best = d);
      });
      return { t, d: best };
    }
    line(a, n = 4) {
      const s = this.aim(a),
        list = [];
      if (!s) return list;
      for (let t = this.next(s.t, s.d); n-- && this.up(t) && t.type !== 'A' && t.type !== 'E'; t = this.next(t, s.d)) {
        list.push(t);
        if (t.type === 'r') break;
      }
      return list;
    }
    stomp(a) {
      const s = this.aim(a);
      a.cool = 1.5;
      if (!s) return;
      const strong = a.slam;
      a.slam = false;
      this.emit('stomp', a);
      if (this.goal.kind === 'stroke') return;
      this.waves.push({ t: s.t, d: s.d, left: strong ? 7 : 4, wait: 0, by: a, team: a.team });
      if (strong) this.tread(a, s.t);
    }
    run(a, dt) {
      const i = a.in,
        L = this.L;
      for (const k of ['cool', 'stun', 'safe', 'coyote', 'buffer']) a[k] = Math.max(0, a[k] - dt);
      if (i.a && !a.was.a) a.buffer = 0.13;
      const push = i.b && !a.was.b;
      a.was = { a: i.a, b: i.b };
      let x = i.x,
        y = i.y;
      const d = Math.hypot(x, y);
      if (d > 1) (x /= d), (y /= d);
      if (a.stun) x = y = 0;
      if (d > 0.2 && !a.stun && !a.wind) a.face = Math.atan2(y, x);
      const ice = a.ground && a.tile?.type === 'i',
        top = SPEED * (a.wind ? 0.25 : !a.ground && a.long ? 1.2 : 1) * (a.pace || 1),
        grip = (a.ground ? (ice ? 210 : 950) : a.stun ? 0 : 520) * dt;
      const wx = x * top - a.vx,
        wy = y * top - a.vy,
        w = Math.hypot(wx, wy);
      if (w > 0) (a.vx += (wx / w) * Math.min(w, grip)), (a.vy += (wy / w) * Math.min(w, grip));
      const old = a.ground ? a.tile : null;
      // jump: a tap hops over one missing tile, a held button carries over two
      if (a.buffer && (a.ground || a.coyote) && !a.stun && !a.wind) {
        a.buffer = a.coyote = 0;
        a.ground = false;
        a.vz = 108;
        a.air = 0;
        a.long = a.sprung = false;
        this.emit('jump', a);
      }
      if (push && !a.cool && !a.stun) {
        if (a.ground) a.wind = 0.17;
        else if (a.vz > -250) {
          a.slam = true;
          a.vz = -300;
          a.vx *= 0.2;
          a.vy *= 0.2;
          this.emit('dive', a);
        }
      }
      if (a.wind && (a.wind -= dt) <= 0) {
        a.wind = 0;
        if (a.ground) this.stomp(a);
      }
      let pull = G;
      if (!a.ground && a.vz > 0 && !a.sprung && !a.stun) {
        if (i.a) (pull = 262), a.air > 0.1 && (a.long = true);
        else if (a.air < 0.3) pull = 640;
      }
      if (a.coyote && a.vz <= 0) pull = 40;
      if (a.safe > 0.2 && a.hung) pull = 90;
      if (this.carry(a, dt, pull)) {
        a.long = a.sprung = a.hung = false;
        this.emit('land', a);
        if (a.slam) this.stomp(a);
        if (a.tile.type === 's') {
          Object.assign(a, { ground: false, vz: 296, air: 0, sprung: true, from: a.f });
          this.emit('spring', a);
        }
      }
      const now = a.ground ? a.tile : null;
      if (now !== old) {
        if (old) this.leave(old);
        if (now) this.emit('step', a);
      }
      if (now) {
        // walking onto a spring works like landing on it
        if (now.type === 's' && now !== old) {
          Object.assign(a, { ground: false, vz: 296, air: 0, sprung: true, from: a.f });
          this.emit('spring', a);
        } else if (now !== old || (now.state === 0 && now.type !== 'c')) this.tread(a, now);
      }
      // no resting place: a pillar grows hot underfoot and a rock wears down
      a.sit = now && now === old ? (a.sit || 0) + dt : 0;
      if (a.sit > 1.7 && !a.safe) {
        a.sit = 0;
        if (now.type === 'A') this.emit('hot', a), this.toss(a, Math.cos(a.face), Math.sin(a.face), 62, 118);
        else if (now.type === 'r') this.chip(now);
      }
      if (a.z < this.floorEnd()) this.burn(a);
    }
    // Beside a boss, only the boss's own floor carries you.
    floorEnd() {
      const b = this.boss;
      if (this.goal.kind === 'stroke') return -this.board * H - PIT;
      return b && this.status === 'play' ? Math.max(this.lava, -(b.f + (b.state === 'fall' ? 1 : 0)) * H - PIT) : this.lava;
    }
    burn(a) {
      this.emit('burn', a);
      if (a.human) this.falls++;
      if (this.goal.kind === 'stroke') return this.again();
      if (--a.hp <= 0) {
        a.out = true;
        a.downAt = this.t;
        this.emit('out', a);
        return;
      }
      this.rescue(a);
    }
    // A bubble lifts the fallen back onto ground that is mended for them.
    rescue(a) {
      const k = this.goal.kind,
        b = this.boss;
      let want = b ? b.f + (b.state === 'fall' ? 1 : 0) : this.floors.length - 1;
      if (k === 'seeds') want = this.items.filter((s) => s.kind === 'seed').reduce((m, s) => Math.max(m, s.f), 0);
      if (k === 'gate' || k === 'race' || k === 'drop' || k === 'kids') want = Math.min(a.f, this.spec.rise || this.spec.start ? Math.max(0, Math.floor(-(this.lava + 40) / H)) : 0);
      want = Math.min(want, this.floors.length - 1);
      let best = null,
        near = 1e9;
      for (const t of this.floors[want].map.values()) {
        if (t.x < this.front + 70 || t.type === 's' || t.type === 'b') continue;
        const d = Math.hypot(t.x - a.x, t.y - a.y) + (this.up(t) ? 0 : 60) + (b && Math.hypot(t.x - b.x, t.y - b.y) < 70 ? 200 : 0) + this.foes.filter((e) => Math.hypot(t.x - e.x, t.y - e.y) < 45).length * 90;
        if (d < near) (near = d), (best = t);
      }
      if (!best) return void ((a.out = true), this.emit('out', a));
      for (const t of [best, ...this.ring(best)]) if (t && t.type !== '=' && (t === best || t.x > this.front + 40)) this.grow(t, true);
      Object.assign(a, { x: best.x, y: best.y, z: best.z + 60, f: want, vx: 0, vy: 0, vz: 0, ground: false, safe: 1.9, hung: true, stun: 0, slam: false, wind: 0, coyote: 0, buffer: 0 });
      if (a.f > 0 && a.z > -(a.f - 1) * H + 2) a.f--;
      this.emit('rescue', a);
    }
    // Each storey of a one-stroke stage is a drawing of its own.
    nextBoard() {
      const first = this.board < 0,
        a = this.runners[0];
      if (!first) for (const t of this.floors[this.board].map.values()) if (this.up(t)) (t.state = 1), (t.t = t.all = 0.15 + this.random() * 0.4);
      this.board++;
      this.lit = 0;
      this.bridged = false;
      this.need = [...this.floors[this.board].map.values()].filter((t) => t.type === 'c' || t.type === '=').length;
      if (first) return;
      Object.assign(a, this.marks['@'][this.board], { z: -this.board * H + 58, vx: 0, vy: 0, vz: 0, ground: false, safe: 1, hung: true, coyote: 0, buffer: 0, slam: false, wind: 0, mind: null });
      this.emit('board', a);
    }
    // A one-stroke floor starts over by itself.
    again() {
      this.lit = 0;
      this.bridged = false;
      for (const t of this.floors[this.board].map.values()) Object.assign(t, { state: t.type === '=' ? GONE : 0, shown: t.type === '=' ? 0 : t.state === GONE ? 0.2 : 1, lit: false, t: 0, gone: 9 });
      const a = this.runners[0];
      Object.assign(a, this.marks['@'][this.board], { vx: 0, vy: 0, vz: 0, ground: true, stun: 0.25, slam: false, wind: 0, coyote: 0, buffer: 0 });
      this.stand(a);
      a.mind = null;
      this.emit('again', a);
    }

    // ---------- the way for those who walk by themselves ----------
    // Steps from one tile to another over standing ground; hops cross a gap of one.
    path(from, goal, { hop = true, long = false, avoid } = {}) {
      if (!from) return null;
      const back = new Map([[from, null]]),
        list = [from];
      for (let n = 0; n < list.length; n++) {
        const t = list[n];
        if (t !== from && goal(t)) {
          let p = t;
          while (back.get(p) !== from) p = back.get(p);
          return { first: p, end: t, far: n };
        }
        for (let d = 0; d < 6; d++) {
          let q = around[t.c & 1][d],
            c = t.c + q[0],
            r = t.r + q[1];
          for (let k = 0; k < (hop ? (long ? 3 : 2) : 1); k++) {
            const m = this.cell(t.f, c, r);
            if (this.up(m)) {
              if (!back.has(m) && !avoid?.(m)) back.set(m, t), list.push(m);
              break;
            }
            q = around[c & 1][d];
            c += q[0];
            r += q[1];
          }
        }
      }
      return null;
    }
    nearest(p, f = p.f) {
      let best = null,
        near = 1e9;
      for (const a of this.runners) {
        if (a.out || (a.team && !this.versus) || a.f !== f) continue;
        const d = Math.hypot(a.x - p.x, a.y - p.y) + (a.ally ? 60 : 0);
        if (d < near) (near = d), (best = a);
      }
      return best;
    }
    golem(m, ground) {
      this.foes.push({ ...m, z: m.z + (ground ? 0 : 150), vx: 0, vy: 0, vz: 0, r: 9, face: Math.PI, state: ground ? 'walk' : 'rest', t: 0.6 + this.random(), think: 0, ground });
    }
    // The next pack drops from the sky onto ground that has closed again.
    pack() {
      const n = this.packs.shift(),
        me = this.runners[0];
      for (const t of this.floors[0].map.values()) if (t.state !== 0) this.grow(t);
      const list = [...this.marks.g].sort((a, b) => Math.hypot(b.x - me.x, b.y - me.y) - Math.hypot(a.x - me.x, a.y - me.y));
      for (const m of list.slice(0, n)) this.golem(m, false);
      this.emit('pack', n);
    }
    foe(e, dt) {
      e.t -= dt;
      e.stun = Math.max(0, (e.stun || 0) - dt);
      const prey = this.nearest(e),
        pace = this.L.foe;
      if (e.ground && !e.stun) {
        if (e.state === 'walk') {
          if ((e.think -= dt) <= 0) {
            e.think = 0.25;
            e.way = prey && prey.tile ? this.path(e.tile, (t) => t === prey.tile, { hop: false, avoid: (t) => t.state === 1 })?.first : null;
          }
          const d = prey ? Math.hypot(prey.x - e.x, prey.y - e.y) : 1e9;
          const to = d < 30 ? prey : e.way;
          let v = 0;
          if (to) {
            e.face = Math.atan2(to.y - e.y, to.x - e.x);
            v = 36 * pace;
          }
          e.vx = Math.cos(e.face) * v;
          e.vy = Math.sin(e.face) * v;
          if (d < 58 && e.t <= 0) {
            e.state = 'warn';
            e.t = 0.6 / pace;
            e.vx = e.vy = 0;
            e.face = Math.atan2(prey.y - e.y, prey.x - e.x);
            this.emit('warn', e);
          }
        } else if (e.state === 'warn') {
          if (e.t <= 0) (e.state = 'dash'), (e.t = 0.42), this.emit('charge', e);
        } else if (e.state === 'dash') {
          e.vx = Math.cos(e.face) * 150;
          e.vy = Math.sin(e.face) * 150;
          if (e.t <= 0) (e.state = 'rest'), (e.t = 1.5 / pace), (e.vx = e.vy = 0);
        } else if (e.t <= 0) (e.state = 'walk'), (e.t = 0.8);
      }
      if (e.state === 'rest' && e.ground) e.vx = e.vy = 0;
      if (this.carry(e, dt)) (e.state = 'rest'), (e.t = 0.5), this.emit('land', e);
      for (const a of this.runners)
        if (!a.out && !a.safe && Math.abs(a.z - e.z) < 14) {
          const dx = a.x - e.x,
            dy = a.y - e.y,
            d = Math.hypot(dx, dy) || 1,
            gap = e.r + a.r - d;
          if (gap <= 0) continue;
          if (e.state === 'dash') this.toss(a, Math.cos(e.face) + dx / d, Math.sin(e.face) + dy / d, 140, 90), (e.state = 'rest'), (e.t = 1.3);
          else (a.x += (dx / d) * gap), (a.y += (dy / d) * gap);
        }
      if (e.z < this.lava) {
        e.dead = true;
        this.dropped++;
        this.emit('sunk', e);
      }
    }
    // No way through: wait on the reachable tile that is closest to the goal.
    refuge(k, goal) {
      let best = null,
        near = k.tile.state ? 1e9 : Math.hypot(k.tile.x - goal.x, k.tile.y - goal.y);
      this.path(k.tile, (t) => {
        const d = Math.hypot(t.x - goal.x, t.y - goal.y) + (t.state ? 200 : 0);
        if (d < near) (near = d), (best = t);
        return false;
      });
      return best && this.path(k.tile, (t) => t === best)?.first;
    }
    kid(k, dt) {
      const lead = this.runners[0];
      if (k.state === 'wait') {
        k.vx = k.vy = 0;
        if (!lead.out && Math.abs(lead.z - k.z) < 12 && Math.hypot(lead.x - k.x, lead.y - k.y) < 30) (k.state = 'follow'), this.emit('found', k);
      } else if (k.ground) {
        k.vx = k.vy = 0;
        const base = lead.ground ? lead.tile : k.goal;
        k.goal = base || k.goal || k.tile;
        let to = null,
          hop = false;
        const d = Math.hypot(lead.x - k.x, lead.y - k.y);
        if (k.goal?.f > k.f) (k.ghost = true), (k.ground = false), (k.vz = 90);
        else if (k.goal?.f < k.f || d > 21) {
          const way = this.path(k.tile, (t) => (k.goal.f < k.f ? t.type === 's' : t === k.goal), {});
          to = way?.first || (k.goal?.f === k.f && k.tile === k.goal ? lead : null) || this.refuge(k, k.goal);
          hop = way && Math.hypot(to.x - k.tile.x, to.y - k.tile.y) > DY * 1.5;
        }
        if (to) {
          const x = to.x - k.x,
            y = to.y - k.y,
            n = Math.hypot(x, y) || 1;
          k.face = Math.atan2(y, x);
          if (hop) {
            k.ground = false;
            k.vz = 120;
            const air = (2 * 120) / G;
            k.vx = x / air;
            k.vy = y / air;
            this.emit('peep', k);
          } else if (n > 2) {
            const v = Math.min(96, n / dt);
            k.vx = (x / n) * v;
            k.vy = (y / n) * v;
          }
        }
      }
      if (this.carry(k, dt) || (k.ground && k.tile?.type === 's')) {
        k.vx = k.vy = 0;
        if (k.tile.type === 's' && k.state === 'follow') {
          // straight up, and over to the closest ground above
          const up = [...(this.floors[k.f - 1]?.map.values() || [])].filter((t) => this.up(t) && t.type !== 's').sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0];
          Object.assign(k, { ground: false, vz: 296 });
          if (up) (k.vx = (up.x - k.x) / 0.85), (k.vy = (up.y - k.y) / 0.85);
          this.emit('spring', k);
        }
      }
      if (k.z < this.lava) {
        k.dead = true;
        this.lostKids++;
        this.emit('lostkid', k);
      }
    }

    // ---------- bosses ----------
    // Of the seven tiles below a boss at least three have to stand.
    feet(b, x = b.x, y = b.y) {
      const t = this.at(b.f, x, y);
      if (!t) return 0;
      return [t, ...this.ring(t)].filter((n) => this.up(n)).length;
    }
    big(dt) {
      const b = this.boss,
        plans = {
          thud: [['slam'], ['slam', 'spit'], ['charge', 'slam']],
          shell: [['charge'], ['charge', 'slam'], ['charge', 'spit']],
          moss: [['slam', 'grow'], ['spit', 'slam', 'grow'], ['charge', 'grow', 'slam']],
          king: [['slam', 'spit'], ['charge', 'slam'], ['rays', 'slam', 'grow'], ['rays', 'charge', 'spit', 'slam']],
        }[b.kind];
      const prey = this.nearest(b) || this.runners[0];
      b.t -= dt;
      if (b.state === 'fall') {
        b.vz = Math.max(-260, b.vz - 300 * dt);
        b.z += b.vz * dt;
        if (b.f === this.floors.length - 1) {
          if (b.z < this.lava) {
            this.boss = null;
            this.bossDown = b;
            this.emit('bossend', b);
          }
        } else if (b.z <= -(b.f + 1) * H) {
          b.f++;
          b.z = -b.f * H;
          Object.assign(b, { state: 'rest', t: 2, step: 0, vz: 0 });
          this.emit('bossland', b);
          for (const a of this.runners) if (!a.out && a.ground && a.f === b.f && Math.hypot(a.x - b.x, a.y - b.y) < 60) this.toss(a, a.x - b.x, a.y - b.y, 130, 120);
        }
        return;
      }
      const plan = plans[Math.min(b.f, plans.length - 1)];
      if (b.state !== 'leap' && this.feet(b) < 3) {
        Object.assign(b, { state: 'fall', vz: 40 });
        this.emit('bossfall', b);
        // the storey it leaves follows it down
        for (const t of this.floors[b.f].map.values()) if (t.type !== 'A') this.crack(t, 0.9 + this.random() * 2.4);
          else t.type = 'p';
        if (b.f < this.floors.length - 1) for (const t of this.floors[b.f].map.values()) this.crack(t, 3.4);
        return;
      }
      const toward = Math.atan2(prey.y - b.y, prey.x - b.x);
      const rest = (s) => ((b.state = 'rest'), (b.t = s * (this.L.rest / 2.3)), (b.rested = b.t));
      if (b.state === 'rest') {
        if (b.t <= 0) (b.state = 'walk'), (b.t = 1.5);
      } else if (b.state === 'walk') {
        const v = 30 * this.L.foe * dt,
          x = b.x + Math.cos(toward) * v,
          y = b.y + Math.sin(toward) * v;
        b.face = toward;
        if (this.feet(b) > 4 && this.feet(b, x + Math.cos(toward) * 6, y + Math.sin(toward) * 6) > 5) (b.x = x), (b.y = y);
        if (b.t <= 0) {
          b.act = plan[b.step++ % plan.length];
          b.state = 'warn';
          b.t = b.act === 'charge' ? 0.8 : 0.9;
          b.face = toward;
          if (b.act === 'slam') {
            // to the player, or as near as there is ground for it
            let best = null,
              near = 1e9;
            for (const t of this.floors[b.f].map.values()) {
              const d = Math.hypot(t.x - prey.x, t.y - prey.y);
              if (d < near && this.feet(b, t.x, t.y) > 5) (near = d), (best = t);
            }
            b.to = best || { x: b.x, y: b.y };
          }
          this.emit('bosswarn', b);
        }
      } else if (b.state === 'warn' && b.t <= 0) {
        this.emit('boss' + b.act, b);
        if (b.act === 'slam') Object.assign(b, { state: 'leap', t: 0.6, all: 0.6, from: { x: b.x, y: b.y } });
        else if (b.act === 'charge') Object.assign(b, { state: 'charge', t: 1.1 });
        else if (b.act === 'grow') {
          for (const t of this.floors[b.f].map.values()) if (t.state === GONE && Math.hypot(t.x - b.x, t.y - b.y) < 84) this.grow(t);
          rest(1.5);
        } else if (b.act === 'spit') {
          for (let k = 0; k < 3; k++) this.lob(prey, b, 0.9 + k * 0.28);
          rest(1.6);
        } else {
          const s = this.at(b.f, b.x, b.y),
            o = b.step & 1;
          for (const d of [o, o + 2, o + 4]) if (s) this.waves.push({ t: this.next(s, d) || s, d, left: 6, wait: 0.05, by: b, team: 9 });
          rest(2);
        }
      } else if (b.state === 'leap') {
        const k = clamp(1 - b.t / b.all, 0, 1);
        b.x = b.from.x + (b.to.x - b.from.x) * k;
        b.y = b.from.y + (b.to.y - b.from.y) * k;
        b.z = -b.f * H + Math.sin(k * Math.PI) * 46;
        if (b.t <= 0) {
          b.z = -b.f * H;
          this.emit('bossthud', b);
          for (const a of this.runners) if (!a.out && a.ground && a.f === b.f && Math.hypot(a.x - b.x, a.y - b.y) < 54) this.toss(a, a.x - b.x, a.y - b.y, 135, 125);
          // it half cuts its own island: five of the twelve tiles around its feet
          const mid = this.at(b.f, b.x, b.y);
          if (mid) {
            const near = new Set([mid, ...this.ring(mid)]),
              far = new Set();
            for (const n of near) if (n) for (const m of this.ring(n)) if (m && this.up(m) && !near.has(m)) far.add(m);
            const list = [...far];
            for (let k = 0; k < 5 && list.length; k++) this.crack(list.splice(Math.floor(this.random() * list.length), 1)[0], 0.55);
          }
          rest(2.3);
        }
      } else if (b.state === 'charge') {
        const v = 165 * dt,
          x = b.x + Math.cos(b.face) * v,
          y = b.y + Math.sin(b.face) * v;
        const s = this.at(b.f, b.x, b.y);
        if (b.t <= 0 || this.feet(b, x + Math.cos(b.face) * 8, y + Math.sin(b.face) * 8) < 5) {
          this.emit(b.t > 0 ? 'teeter' : 'bossstop', b);
          rest(b.t > 0 ? 2.9 : 2.1);
        } else {
          b.x = x;
          b.y = y;
          const n = this.at(b.f, x, y);
          if (s && n !== s) this.crack(s, 0.9);
        }
      }
      for (const a of this.runners)
        if (!a.out && !a.safe && Math.abs(a.z - b.z) < 20) {
          const dx = a.x - b.x,
            dy = a.y - b.y,
            d = Math.hypot(dx, dy) || 1;
          if (d >= b.r + a.r) continue;
          if (b.state === 'charge') this.toss(a, dx, dy, 160, 120);
          else (a.x = b.x + (dx / d) * (b.r + a.r)), (a.y = b.y + (dy / d) * (b.r + a.r));
        }
    }
    lob(prey, from, wait) {
      const f = prey.f,
        list = [...this.floors[f].map.values()].filter((t) => this.up(t) && Math.hypot(t.x - prey.x, t.y - prey.y) < 62);
      const t = list[Math.floor(this.random() * list.length)];
      if (t) this.balls.push({ t: wait + 0.25, all: wait + 0.25, x: t.x, y: t.y, f, z: t.z, from: { x: from.x, y: from.y, z: from.z } });
    }

    // ---------- one step ----------
    update(dt) {
      if (this.status !== 'play') {
        this.settle(dt);
        return;
      }
      this.t += dt;
      const s = this.spec;
      if (!this.versus && s.sweep && this.t > s.sweep.wait) {
        this.front = this.front < -1e8 ? -30 : this.front + s.sweep.speed * dt * (this.level === 'easy' ? 0.8 : this.level === 'hard' ? 1.18 : 1);
        for (const t of this.tiles) if (t.x < this.front && t.state === 0 && t.type !== 'E') t.type === 'r' && !t.swept ? ((t.swept = true), (t.wear = 2), this.crack(t, 0.2)) : this.crack(t, 0.2);
      }
      if (!this.versus && s.rise && this.t > s.rise.wait) {
        this.lava += s.rise.speed * dt * (this.level === 'easy' ? 0.75 : this.level === 'hard' ? 1.15 : 1);
        for (const t of this.tiles) if (this.up(t) && t.z < this.lava - 2) this.drop(t);
      }
      if (!this.versus && s.spit && (this.spitting = (this.spitting ?? 3) - dt) <= 0) {
        this.spitting = (s.spit.every * (1.25 - this.t / 150)) / this.L.foe;
        for (let k = 0; k < s.spit.count; k++) this.lob(this.runners[0], { x: this.runners[0].x + (this.random() - 0.5) * 300, y: this.runners[0].y - 200, z: 160 }, 1.1 + k * 0.2);
      }
      // a round that drags on crumbles from the rim
      if ((this.versus || this.goal.kind === 'duel') && this.t > (this.versus ? 34 : 60) && (this.crumb = (this.crumb ?? 0) - dt) <= 0) {
        this.crumb = 0.42;
        const live = this.runners.filter((a) => !a.out),
          f = Math.min(...live.map((a) => a.f)),
          list = [...this.floors[f].map.values()].filter((t) => this.up(t) && t.state === 0);
        const mx = (this.floors[f].cols - 1) * 12,
          my = this.floors[f].rows * DY * 0.45;
        list.sort((a, b) => Math.hypot(b.x - mx, b.y - my) - Math.hypot(a.x - mx, a.y - my));
        if (list[0]) firm.has(list[0].type) ? ((list[0].type = 'p'), this.crack(list[0], 0.7)) : this.crack(list[0], 0.7);
        if (!this.crumbled) (this.crumbled = true), this.emit('crumble');
      }
      for (const w of this.waves) {
        if ((w.wait -= dt) > 0) continue;
        w.wait = 0.055;
        const t = this.next(w.t, w.d);
        if (!w.left-- || !this.up(t) || t.type === 'A' || t.type === 'E') {
          w.dead = true;
          if (t && this.up(t)) this.emit('clang', t);
          continue;
        }
        w.t = t;
        this.emit('wave', t);
        if (t.type === 'r') this.chip(t), (w.dead = true);
        else if (t.type === 's' || t.type === '*') w.dead = true;
        else this.crack(t, 0.34);
        for (const a of this.bodies()) if (a !== w.by && a.ground && a.tile === t && !(a.team === w.team && w.team !== undefined)) this.toss(a, beam[w.d][0], beam[w.d][1], 45, 112);
      }
      this.waves = this.waves.filter((w) => !w.dead);
      for (const b of this.balls)
        if ((b.t -= dt) <= 0) {
          b.dead = true;
          const t = this.at(b.f, b.x, b.y);
          this.emit('splash', b);
          if (this.up(t)) t.type === 'r' ? this.chip(t) : this.crack(t, 0.18);
          for (const a of this.bodies()) if (Math.abs(a.z - b.z) < 16 && Math.hypot(a.x - b.x, a.y - b.y) < 19) this.toss(a, a.x - b.x, a.y - b.y, 105, 115);
        }
      this.balls = this.balls.filter((b) => !b.dead);
      this.settle(dt);
      for (const a of this.runners) if (!a.out && this.status === 'play') this.run(a, dt);
      this.crowd();
      for (const e of this.foes) this.foe(e, dt);
      this.foes = this.foes.filter((e) => !e.dead);
      if (!this.foes.length && this.packs.length) this.pack();
      for (const k of this.kids) this.kid(k, dt);
      this.kids = this.kids.filter((k) => !k.dead);
      if (this.boss) this.big(dt);
      this.collect(dt);
      this.judge();
    }
    settle(dt) {
      for (const t of this.tiles) {
        if (t.state === GONE) {
          t.gone += dt;
          if (t.back && (t.back -= dt) <= 0) this.grow(t), this.emit('sprout', t);
        } else {
          if (t.shown < 1) t.shown = Math.min(1, t.shown + dt * 3.5);
          if (t.state === 1 && (t.t -= dt) <= 0) this.drop(t);
        }
      }
      for (const f of this.floors) if (f.dirty) this.hold(f);
    }
    // Runners jostle; whoever comes in faster sends the other flying.
    crowd() {
      const list = this.runners.filter((a) => !a.out && !a.safe);
      list.forEach((a, n) => {
        for (const b of list.slice(n + 1)) {
          if (Math.abs(a.z - b.z) > 13) continue;
          const dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy) || 1,
            gap = a.r + b.r - d;
          if (gap <= 0) continue;
          const x = dx / d,
            y = dy / d,
            va = a.vx * x + a.vy * y,
            vb = b.vx * x + b.vy * y;
          a.x -= (x * gap) / 2;
          a.y -= (y * gap) / 2;
          b.x += (x * gap) / 2;
          b.y += (y * gap) / 2;
          if (a.team === b.team || va - vb < 30) continue;
          const hit = 26 + (va - vb) * 0.55;
          a.vx += x * (vb - va) * 0.5 - x * hit * (va > -vb ? 0.25 : 0.9);
          a.vy += y * (vb - va) * 0.5 - y * hit * (va > -vb ? 0.25 : 0.9);
          b.vx += x * (va - vb) * 0.5 + x * hit * (va > -vb ? 0.9 : 0.25);
          b.vy += y * (va - vb) * 0.5 + y * hit * (va > -vb ? 0.9 : 0.25);
          (va > -vb ? b : a).stun = 0.1;
          this.emit('bump', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: a.z, a, b });
        }
      });
    }
    collect(dt) {
      for (const s of this.items) {
        const z = -s.f * H,
          t = this.at(s.f, s.x, s.y);
        if (s.vz || !this.up(t)) {
          // it falls with its tile, until a floor catches it
          s.vz -= 240 * dt;
          s.z += s.vz * dt;
          if (s.f < this.floors.length - 1 && s.z < z) s.f++;
          if (s.z <= -s.f * H && this.up(this.at(s.f, s.x, s.y)) && s.z > -s.f * H - 12) (s.z = -s.f * H), (s.vz = 0);
        }
        for (const a of this.runners)
          if (!a.out && a.team === 0 && !a.ally && Math.abs(a.z + 4 - s.z) < 24 && Math.hypot(a.x - s.x, a.y - s.y) < 15) {
            s.dead = true;
            if (s.kind === 'rain') this.rainbow = true;
            else this.got++;
            this.emit(s.kind, s);
            break;
          }
        if (s.z < this.lava) (s.dead = true), this.emit('ash', s);
      }
      this.items = this.items.filter((s) => !s.dead);
    }
    end(status, why) {
      this.status = status;
      this.why = why;
      this.emit(status, why);
    }
    get progress() {
      const k = this.goal.kind;
      return k === 'seeds' ? [this.got, this.need] : k === 'stroke' ? [this.lit, this.need] : k === 'drop' ? [this.dropped, this.need] : k === 'kids' ? [this.saved, this.need] : k === 'time' ? [Math.min(this.t, this.goal.time), this.goal.time] : k === 'boss' ? [this.boss ? this.boss.f : this.floors.length, this.floors.length] : k === 'duel' ? [2 - this.runners[1].hp, 2] : [0, 1];
    }
    judge() {
      const k = this.goal.kind,
        me = this.runners[0];
      if (this.versus) {
        const live = this.runners.filter((a) => !a.out);
        if (live.length < 2) {
          // two that go down together: the one that left the ground later wins
          const last = [...this.runners].sort((a, b) => a.air - b.air);
          this.winner = live[0] || (last[1].air - last[0].air > 0.02 && last[0].downAt === last[1].downAt ? last[0] : null);
          this.end('over');
        }
        return;
      }
      const home = me.ground && me.tile?.type === 'E';
      if (k === 'seeds' && this.got >= this.need) return this.end('clear');
      if (k === 'stroke' && this.lit >= this.need) return this.board + 1 < this.floors.length ? this.nextBoard() : this.end('clear');
      if (k === 'drop' && this.dropped >= this.need) return this.end('clear');
      if (k === 'time' && this.t >= this.goal.time) return this.end('clear');
      if (k === 'boss' && !this.boss) return this.end('clear');
      if (k === 'duel' && this.runners[1].out) return this.end('clear');
      if ((k === 'gate' || k === 'race') && home) return this.end('clear');
      if (k === 'kids' && home) {
        for (const q of this.kids)
          if (q.state === 'follow' && q.ground && q.f === me.f && Math.hypot(q.x - me.x, q.y - me.y) < 62) {
            q.dead = true;
            this.saved++;
            this.emit('saved', q);
          }
        this.kids = this.kids.filter((q) => !q.dead);
        if (this.saved >= this.need) return this.end('clear');
      }
      if (me.out) return this.end('over', 'lava');
      if (k === 'seeds' && this.got + this.items.filter((s) => s.kind === 'seed').length < this.need) return this.end('over', 'ash');
      if (k === 'kids' && this.saved + this.kids.length < this.need) return this.end('over', 'kids');
      if (k === 'race' && this.runners[1].ground && this.runners[1].tile?.type === 'E') return this.end('over', 'race');
    }
  }
  const api = { Fall, levels, maps, H, DX, DY, PIT, GONE, beam, around, SPEED };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Tiles = api;
})();
