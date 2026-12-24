'use strict';
// Rules of the bomb brawl, without any DOM. Nobody plants a bomb here: they fall, and get caught, kicked and thrown.
(() => {
  const maps = typeof module !== 'undefined' ? require('./maps.js') : window.BombMaps;
  const T = 16, // tile
    COLS = 25,
    ROWS = 14,
    G = 420,
    RUN = 92,
    CHARGE = 0.45, // seconds to a full throw
    REACH = 21,
    HIGH = 34, // the highest catch
    SWEET = 20; // below this a catch is perfect
  const kinds = {
    bomb: { fuse: 4.2, r: 36 },
    cluster: { fuse: 4, r: 30 },
    mini: { fuse: 0.8, r: 22 },
    sticky: { fuse: 4, r: 34 },
    ice: { fuse: 4, r: 44 },
    magnet: { fuse: 4.4, r: 42 },
    big: { fuse: 5.4, r: 60, slow: 0.62 },
  };
  const levels = { easy: { hp: 5, ai: 0 }, normal: { hp: 4, ai: 1 }, hard: { hp: 3, ai: 2 } };
  // How a machine mind plays: time between thoughts, throwing error in px, how early it sees danger, how long it dares to hold.
  const minds = [
    { think: 0.42, miss: 34, see: 0.75, hold: 2.2, nerve: 0.35 },
    { think: 0.22, miss: 17, see: 1.05, hold: 1.4, nerve: 0.7 },
    { think: 0.1, miss: 6, see: 1.35, hold: 0.95, nerve: 1 },
  ];
  const names = ['cyan', 'mauve', 'ember', 'moss'];
  const flight = (c) => ({ range: 50 + 130 * c, time: 0.42 + 0.28 * c });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Brawl {
    constructor(level = 'normal', emit = () => {}, random = Math.random) {
      this.level = level;
      this.emit = emit;
      this.random = random;
    }
    // people: a list of { human, name, team, hp }
    load(spec, people, versus = false) {
      Object.assign(this, {
        spec, versus, t: 0, status: 'play', robots: [], bombs: [], foes: [], machines: [], presses: [], items: [], fires: [], waves: [], blasts: [], warned: new Map(), slick: new Map(),
        gen: null, boss: null, drop: 0.7, ring: 0, burn: spec.burn ?? (versus ? 38 : Infinity), killed: 0, hatch: 1, hurts: 0, winner: null, quiet: 0, fields: new Map(), perfects: 0, gift: 18,
      });
      const starts = {};
      this.grid = spec.map.map((row) => [...row]);
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const c = spec.map[y][x],
            at = { x: (x + 1) * T, y: (y + 1) * T };
          if (/[1-4]/.test(c)) (starts[c] = { x: (x + 0.5) * T, y: (y + 0.5) * T }), (this.grid[y][x] = '.');
          else if (/[MTG]/.test(c)) {
            const m = { ...at, kind: c, hp: c === 'G' ? 18 : 3, tx: x, ty: y, load: 2 + (x % 3), hit: 0 };
            m.full = m.hp;
            this.machines.push(m);
            if (c === 'G') this.gen = m;
            for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.grid[y + j][x + i] = '@';
          } else if (c === 'P') {
            this.presses.push({ ...at, t: (x * 0.37 + y * 0.21) % 3.4 });
            this.grid[y][x] = '.';
          }
        }
      people.forEach((p, i) => {
        const s = starts[p.start || i + 1];
        this.robots.push({
          ...s, i, r: 6, name: names[i], team: i, human: false, vx: 0, vy: 0, dx: i % 2 ? -1 : 1, dy: 0, full: p.hp ?? 3, hp: p.hp ?? 3, carry: null, aim: -1, dash: 0, cool: 0, stun: 0, ice: 0, safe: 1, reach: 0,
          fall: 0, out: false, back: 0, walk: 0, home: { ...s }, in: { x: 0, y: 0, a: false, b: false }, was: { a: false, b: false }, mind: { next: 0, x: 0, y: 0 }, ...p,
        });
      });
      const g = spec.goal || {};
      this.left = g.time || 0;
      if (g.boss) this.boss = this.raise(g.boss);
    }
    raise(kind) {
      const hp = { crane: 9, furnace: 20, chief: 23 }[kind] + (this.level === 'hard' ? 2 : this.level === 'easy' ? -2 : 0);
      return { kind, hp, full: hp, hit: 0, t: 0, state: 'wait', x: 200, y: kind === 'furnace' ? 26 : 60, z: 0, r: kind === 'chief' ? 14 : 13, clock: 2, ice: 0, vx: 0, vy: 0, carry: null, feed: 2 };
    }

    // ---------- the floor ----------
    tile(x, y) {
      return this.grid[Math.floor(y / T)]?.[Math.floor(x / T)] ?? ' ';
    }
    solid(x, y) {
      const c = this.tile(x, y);
      return c === '#' || c === 'x' || c === '@';
    }
    pit(x, y) {
      return this.tile(x, y) === ' ';
    }
    slippery(x, y) {
      return this.tile(x, y) === '*' || this.slick.has(Math.floor(y / T) * COLS + Math.floor(x / T));
    }
    // Moves a round thing, stopped by walls. True where it bumped.
    shift(o, dx, dy, r) {
      const free = (x, y) => !this.solid(x - r, y - r) && !this.solid(x + r, y - r) && !this.solid(x - r, y + r) && !this.solid(x + r, y + r);
      let bump = '';
      if (free(o.x + dx, o.y)) o.x += dx;
      else bump = 'x';
      if (free(o.x, o.y + dy)) o.y += dy;
      else bump += 'y';
      return bump;
    }
    clear(a, b) {
      const n = Math.ceil(dist(a, b) / 5);
      for (let i = 1; i < n; i++) if (this.tile(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n) === '#') return false;
      return true;
    }
    ground(margin = 1) {
      for (let k = 0; k < 60; k++) {
        const x = margin + Math.floor(this.random() * (COLS - margin * 2)),
          y = margin + Math.floor(this.random() * (ROWS - margin * 2));
        if ('.*<>^v'.includes(this.grid[y][x]) && !this.warned.has(y * COLS + x)) return { x: (x + 0.5) * T, y: (y + 0.5) * T };
      }
      return { x: 200, y: 112 };
    }
    // Steps to a place for every tile: a map to walk by.
    field(to) {
      const key = Math.floor(to.y / T) * COLS + Math.floor(to.x / T),
        old = this.fields.get(key);
      if (old && this.t - old.t < 0.6) return old.d;
      const d = new Int16Array(COLS * ROWS).fill(999),
        list = [key];
      d[key] = 0;
      for (let i = 0; i < list.length; i++) {
        const k = list[i],
          x = k % COLS,
          y = Math.floor(k / COLS);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const c = this.grid[y + b]?.[x + a],
            n = k + a + b * COLS;
          if (c === undefined || d[n] < 999 || '#x@ '.includes(c)) continue;
          d[n] = d[k] + 1;
          list.push(n);
        }
      }
      if (this.fields.size > 40) this.fields.clear();
      this.fields.set(key, { t: this.t, d });
      return d;
    }
    // The direction from a place toward another, around walls and pits.
    way(from, to) {
      if (dist(from, to) < T * 1.2) return [to.x - from.x, to.y - from.y];
      const d = this.field(to),
        x = Math.floor(from.x / T),
        y = Math.floor(from.y / T);
      let best = null,
        least = d[y * COLS + x] ?? 999;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const v = d[(y + b) * COLS + x + a];
          if (v === undefined || v >= least || (a && b && (d[y * COLS + x + a] >= 999 || d[(y + b) * COLS + x] >= 999))) continue;
          least = v;
          best = [(x + a + 0.5) * T - from.x, (y + b + 0.5) * T - from.y];
        }
      return best || [0, 0];
    }

    // ---------- bombs ----------
    bomb(kind, x, y, more) {
      const b = { kind, x, y, z: 0, vx: 0, vy: 0, vz: 0, fuse: kinds[kind].fuse, state: 'lie', by: null, on: null, hot: false, age: 0, ...more };
      this.bombs.push(b);
      return b;
    }
    supply(dt) {
      if ((this.drop -= dt) > 0) return;
      this.drop = this.spec.rate * (0.75 + this.random() * 0.5);
      if (this.bombs.filter((b) => b.kind !== 'mini').length >= this.spec.cap) return;
      const all = Object.entries(this.spec.bombs);
      let k = this.random() * all.reduce((s, [, n]) => s + n, 0);
      const [kind] = all.find(([, n]) => (k -= n) < 0) || all[0];
      this.bomb(kind, 0, 0, { ...this.ground(2), z: 150, state: 'fall' });
      this.emit('drop');
    }
    fly(b, dt) {
      b.age += dt;
      if (b.state === 'held') {
        const r = b.by;
        (b.x = r.x), (b.y = r.y), (b.z = r.r > 9 ? 34 : 19);
      } else if (b.on) {
        if (b.on.out || b.on.hp <= 0) b.on = null;
        else (b.x = b.on.x + b.ox), (b.y = b.on.y + b.oy);
      } else if (b.state === 'fall') {
        if ((b.z -= 98 * dt) <= 0) (b.z = 0), (b.state = 'lie'), this.emit('thud', b);
        return; // the fuse is lit when it lands
      } else {
        const air = b.z > 0 || b.vz > 0;
        if (air) {
          b.vz -= G * dt;
          b.z += b.vz * dt;
          if (b.z <= 0) {
            b.z = 0;
            b.vz = b.vz < -90 ? -b.vz * 0.3 : 0;
            b.vx *= 0.55;
            b.vy *= 0.55;
            this.emit('thud', b);
          }
        } else {
          const f = Math.exp(-dt * (this.slippery(b.x, b.y) ? 0.3 : 1.5));
          b.vx *= f;
          b.vy *= f;
          const [cx, cy] = this.belt(b);
          this.shift(b, cx * dt, cy * dt, 4);
        }
        if (b.z > 14) (b.x += b.vx * dt), (b.y += b.vy * dt);
        else {
          const bump = this.solid(b.x, b.y) ? '' : this.shift(b, b.vx * dt, b.vy * dt, 4);
          if (this.solid(b.x, b.y)) {
            // came down on top of something: roll off along its way
            b.x += (b.vx || 20) * dt * 2;
            b.y += (b.vy || 20) * dt * 2;
            b.z = Math.max(b.z, 9);
          }
          if (bump) this.touch(b);
          if (bump.includes('x')) b.vx *= -0.6;
          if (bump.includes('y')) b.vy *= -0.6;
        }
        b.x = clamp(b.x, 5, COLS * T - 5);
        b.y = clamp(b.y, 5, ROWS * T - 5);
        if (Math.hypot(b.vx, b.vy) > 55 && b.z < 24) this.strike(b);
        if (b.z <= 0 && this.pit(b.x, b.y)) {
          b.gone = true;
          return this.emit('lost', b);
        }
      }
      b.fuse -= dt;
      if (b.kind === 'magnet' && b.fuse < 1.3) {
        for (const o of [...this.robots, ...this.foes, ...this.bombs]) {
          const d = dist(o, b);
          if (o === b || d > 80 || d < 4 || o.out || o.dash > 0 || o.state === 'held' || o.state === 'fall') continue;
          const f = (o.fuse ? 260 : 330) * dt;
          o.vx += ((b.x - o.x) / d) * f;
          o.vy += ((b.y - o.y) / d) * f;
        }
      }
      if (b.fuse <= 0) this.boom(b);
    }
    // A moving bomb against a machine it rolled into.
    touch(b) {
      const m = this.machines.find((m) => m.hp > 0 && Math.abs(m.x - b.x) < 24 && Math.abs(m.y - b.y) < 24);
      if (m && b.by && (m.kind !== 'G' || b.by.team !== 0)) this.meet(b, m);
    }
    strike(b) {
      for (const r of this.robots) {
        if (r.out || r.fall || r.dash > 0 || (r === b.by && b.age < 0.35) || r.carry === b || dist(r, b) > r.r + 6) continue;
        if (r.reach > 0 && this.take(r, b)) return;
        if (r.safe > 0) continue;
        return this.meet(b, r);
      }
      for (const f of this.foes) if (dist(f, b) < 13) return this.meet(b, f);
      const o = this.boss;
      if (o && b.by?.kind !== 'chief' && this.open(o) && dist(o, b) < o.r + 8) {
        if (o.kind !== 'furnace') return this.meet(b, o);
        // Straight down the throat.
        b.gone = true;
        this.hurtBoss(b.kind === 'big' || b.hot ? 3 : 2);
        this.emit('gulp', b);
      } else if (o?.kind === 'furnace' && !this.open(o) && dist(o, b) < 20) (b.vy = Math.abs(b.vy) + 60), (b.y += 3), this.emit('clang', b);
    }
    // What a bomb does to the thing it hits: stick, burst or shorten its own fuse.
    meet(b, o) {
      if (o.in) this.daze(o, 0.35), this.emit('bonk', o);
      if (b.hot) return (b.fuse = 0);
      if (b.kind === 'sticky') {
        Object.assign(b, { on: o, ox: clamp(b.x - o.x, -9, 9), oy: clamp(b.y - o.y, -9, 9), vx: 0, vy: 0, vz: 0, z: 8 });
        b.fuse = Math.min(b.fuse, o.in ? 2 : 0.6);
        return this.emit('stick', b);
      }
      b.fuse = Math.min(b.fuse, 0.42);
      b.vx *= -0.15;
      b.vy *= -0.15;
    }
    boom(b) {
      if (b.gone) return;
      b.gone = true;
      if (b.state === 'held') (b.by.carry = null), (b.by.aim = -1), b.by.in && this.emit('dropped');
      const k = kinds[b.kind],
        R = k.r,
        at = { x: b.x, y: b.y };
      this.blasts.push({ ...at, r: R, kind: b.kind, t: 0 });
      this.emit('boom', b);
      if (b.kind === 'cluster')
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.6 + this.random() * 0.4;
          this.bomb('mini', b.x, b.y, { z: 6, vx: Math.cos(a) * 75, vy: Math.sin(a) * 75, vz: 130, by: b.by, state: 'air', fuse: 0.75 + i * 0.1 });
        }
      const force = b.kind === 'big' ? 2 : 1,
        near = (o, r) => dist(o, at) < R + r && this.clear(at, o);
      for (const r of this.robots) {
        if (r.out || r.fall || !near(r, r.r - 3) || (b.by && b.by !== r && b.by.team === r.team)) continue;
        if (b.kind === 'ice') this.freeze(r);
        else this.hurt(r, force, at);
      }
      for (const f of this.foes) if (near(f, 6)) b.kind === 'ice' ? (f.ice = 2.5) : (f.dead = true);
      for (const m of this.machines) {
        if (m.hp <= 0 || dist(m, at) > R + 14 || (m.kind === 'G' && b.by?.team === 0)) continue;
        this.wreck(m, b.kind === 'ice' ? 1 : force + (b.hot ? 1 : 0));
      }
      const o = this.boss;
      if (o && near(o, o.r) && b.by !== o) {
        if (b.kind === 'ice' && o.kind === 'chief') o.ice = 2.4;
        if (this.open(o)) this.hurtBoss(force + (b.hot ? 1 : 0) + (o.kind === 'chief' && (o.state === 'daze' || o.ice > 0) ? 1 : 0));
      }
      for (const c of this.bombs) if (c !== b && !c.gone && c.state !== 'fall' && dist(c, at) < R) c.fuse = Math.min(c.fuse, 0.12);
      for (let y = Math.floor((at.y - R) / T); y <= (at.y + R) / T; y++)
        for (let x = Math.floor((at.x - R) / T); x <= (at.x + R) / T; x++) {
          const c = this.grid[y]?.[x],
            d = Math.hypot((x + 0.5) * T - at.x, (y + 0.5) * T - at.y),
            key = y * COLS + x;
          if (c === undefined || d > R) continue;
          if (c === 'x') {
            this.grid[y][x] = '.';
            this.emit('crate', { x: (x + 0.5) * T, y: (y + 0.5) * T });
            if (this.random() < (this.versus ? 0.16 : 0.22)) this.items.push({ x: (x + 0.5) * T, y: (y + 0.5) * T, t: 9 });
          } else if (b.kind === 'ice' && c !== ' ' && c !== '#') this.slick.set(key, 5);
          else if (this.spec.crack && d < R * 0.55 && '.*'.includes(c)) this.warn(key, 1.3);
        }
    }
    warn(key, t) {
      if (!this.warned.has(key)) this.warned.set(key, t);
    }
    wreck(m, n) {
      m.hp -= n;
      m.hit = 0.3;
      this.emit(m.kind === 'G' ? 'alarm' : 'clang', m);
      if (m.hp > 0) return;
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.grid[m.ty + j][m.tx + i] = '.';
      this.fields.clear();
      this.emit('wreck', m);
    }

    // ---------- robots ----------
    take(r, b) {
      const sweet = b.state !== 'lie' && b.z <= SWEET && b.z > 0.5 && !b.on;
      Object.assign(b, { by: r, state: 'held', on: null, vx: 0, vy: 0, vz: 0, hot: false });
      r.carry = b;
      r.reach = 0;
      r.aim = -1;
      if (sweet) {
        b.hot = true;
        b.fuse = Math.min(kinds[b.kind].fuse + 0.6, b.fuse + 1.2);
        if (r.human) this.perfects++;
        this.emit('perfect', r);
      } else this.emit('grab', r);
      return true;
    }
    grab(r) {
      let best = null,
        least = REACH;
      for (const b of this.bombs) {
        if (b.state === 'held' || b.gone || b.z > HIGH || (b.on && b.on === r)) continue;
        // Something in the air is wanted more than something on the floor.
        const d = dist(b, r) - (b.z > 1 ? 6 : 0);
        if (d < least) (least = d), (best = b);
      }
      return best && this.take(r, best);
    }
    // Where a throw would land, with a little help toward whatever stands in that direction.
    target(r, c) {
      const f = flight(c),
        n = Math.hypot(r.dx, r.dy) || 1;
      let a = Math.atan2(r.dy / n, r.dx / n),
        range = f.range,
        best = 0.42;
      if (r.human)
        for (const o of this.marks(r)) {
          const d = dist(o, r);
          let off = Math.atan2(o.y - r.y, o.x - r.x) - a;
          off = Math.abs(((off + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (off < best && d < 195) (best = off), (a = Math.atan2(o.y - r.y, o.x - r.x)), (range = Math.abs(d - f.range) < 30 ? d : f.range);
        }
      return { a, range, time: f.time, x: r.x + Math.cos(a) * range, y: r.y + Math.sin(a) * range };
    }
    toss(r, c, to) {
      const b = r.carry,
        p = to || this.target(r, c);
      const v = p.range / p.time,
        z = b.z;
      Object.assign(b, { state: 'air', vx: Math.cos(p.a) * v, vy: Math.sin(p.a) * v, vz: (0.5 * G * p.time ** 2 - z) / p.time, age: 0 });
      r.carry = null;
      r.aim = -1;
      if (r.in) (r.dx = Math.cos(p.a)), (r.dy = Math.sin(p.a));
      this.emit('throw', r);
    }
    letGo(r) {
      const b = r.carry;
      if (!b) return;
      Object.assign(b, { state: 'air', vz: 40, vx: r.vx * 0.3, vy: r.vy * 0.3, age: 0 });
      r.carry = null;
      r.aim = -1;
    }
    daze(r, t) {
      if (r.safe > 0 || r.dash > 0) return;
      r.stun = Math.max(r.stun, t);
      this.letGo(r);
    }
    freeze(r) {
      if (r.safe > 0) return;
      this.letGo(r);
      r.ice = 1.5;
      this.emit('freeze', r);
    }
    hurt(r, n, from) {
      if (r.safe > 0 || r.out || this.status !== 'play') return;
      this.letGo(r);
      r.hp -= n;
      r.safe = 1.6;
      r.ice = 0;
      r.stun = 0.25;
      if (r.human) this.hurts++;
      if (from) {
        const d = dist(r, from) || 1;
        r.vx = ((r.x - from.x) / d) * 190;
        r.vy = ((r.y - from.y) / d) * 190;
      }
      this.emit('hurt', r);
      if (r.hp > 0) return;
      r.out = true;
      r.back = 7;
      this.emit('out', r);
    }
    belt(o) {
      const c = this.tile(o.x, o.y);
      return [c === '>' ? 40 : c === '<' ? -40 : 0, c === 'v' ? 40 : c === '^' ? -40 : 0];
    }
    act(r, dt) {
      for (const k of ['safe', 'cool', 'reach']) r[k] = Math.max(0, r[k] - dt);
      if (r.out) {
        // A fallen partner is back after a repair.
        if (!this.versus && r.team === 0 && !r.human && (r.back -= dt) <= 0) Object.assign(r, { out: false, hp: 2, safe: 2, fall: 0, ...this.ground(4), vx: 0, vy: 0 });
        return;
      }
      if (r.fall > 0) {
        if ((r.fall -= dt) > 0) return;
        r.fall = 0;
        const g = this.tile(r.home.x, r.home.y) === ' ' ? this.ground(5) : r.home;
        Object.assign(r, { x: g.x, y: g.y, vx: 0, vy: 0, safe: 0 });
        return this.hurt(r, 1);
      }
      const { in: i, was } = r;
      let { x, y } = i;
      const n = Math.hypot(x, y);
      if (n > 1) (x /= n), (y /= n);
      const awake = r.stun <= 0 && r.ice <= 0;
      r.stun = Math.max(0, r.stun - dt);
      r.ice = Math.max(0, r.ice - dt);
      if (awake) {
        if (n > 0.2 && r.dash <= 0) (r.dx = x), (r.dy = y);
        if (i.a && !was.a) {
          if (r.carry) r.aim = 0;
          else if (!this.grab(r)) {
            r.reach = 0.16;
            this.shove(r);
          }
        } else if (r.reach > 0 && !r.carry) this.grab(r);
        if (r.aim >= 0 && r.carry) {
          r.aim = Math.min(1, r.aim + dt / CHARGE);
          if (!i.a) this.toss(r, r.aim);
        }
        if (i.b && !was.b && r.cool <= 0) {
          const d = Math.hypot(r.dx, r.dy) || 1;
          r.dash = 0.17;
          r.cool = 0.85;
          r.vx = (r.dx / d) * 270;
          r.vy = (r.dy / d) * 270;
          for (const b of this.bombs) if (b.on === r) (b.on = null), (b.state = 'lie'), (b.z = 0), (b.age = 0), (b.by = r);
          this.emit('dash', r);
        }
      }
      was.a = i.a;
      was.b = i.b;
      if (r.dash > 0) {
        r.dash -= dt;
        for (const b of this.bombs) {
          if (b.state === 'held' || b.state === 'fall' || b.on || b.z > 14 || dist(b, r) > 14 || Math.hypot(b.vx, b.vy) > 150) continue;
          // A kick: the bomb runs along the floor.
          const v = 225 / 270;
          Object.assign(b, { vx: r.vx * v, vy: r.vy * v, vz: 0, by: r, age: 0, state: 'roll' });
          this.emit('kick', b);
        }
        for (const o of this.robots) if (o !== r && !o.out && o.team !== r.team && o.dash <= 0 && dist(o, r) < 14) this.push(o, r.vx, r.vy);
        if (r.dash <= 0) (r.vx *= 0.35), (r.vy *= 0.35);
      } else {
        const speed = RUN * (r.speed || 1) * (r.carry ? kinds[r.carry.kind].slow || 0.86 : 1) * (r.aim >= 0 ? 0.7 : 1),
          grip = 1 - Math.exp(-dt * (this.slippery(r.x, r.y) ? 1.6 : awake ? 13 : 4));
        r.vx += ((awake ? x * speed : 0) - r.vx) * grip;
        r.vy += ((awake ? y * speed : 0) - r.vy) * grip;
      }
      const [cx, cy] = r.dash > 0 ? [0, 0] : this.belt(r);
      this.shift(r, (r.vx + cx) * dt, (r.vy + cy) * dt, r.r - 1);
      r.x = clamp(r.x, 4, COLS * T - 4);
      r.y = clamp(r.y, 4, ROWS * T - 4);
      if (n > 0.2 && awake) r.walk += dt;
      else r.walk = 0;
      if (r.dash <= 0) {
        if (this.pit(r.x, r.y)) {
          this.letGo(r);
          r.fall = 0.7;
          this.emit('fall', r);
        } else if (this.random() < 0.2 && !this.warned.has(Math.floor(r.y / T) * COLS + Math.floor(r.x / T))) r.home = { x: r.x, y: r.y };
      }
      this.items = this.items.filter((o) => {
        if (dist(o, r) > 14 || r.hp >= r.full) return true;
        r.hp++;
        this.emit('mend', r);
        return false;
      });
    }
    shove(r) {
      const n = Math.hypot(r.dx, r.dy) || 1,
        p = { x: r.x + (r.dx / n) * 12, y: r.y + (r.dy / n) * 12 };
      for (const o of this.robots) if (o !== r && !o.out && !o.fall && o.team !== r.team && dist(o, p) < 14) this.push(o, (r.dx / n) * 200, (r.dy / n) * 200);
      this.emit('swing', r);
    }
    push(o, vx, vy) {
      if (o.safe > 0 || o.stun > 0) return;
      this.daze(o, 0.3);
      const n = Math.hypot(vx, vy) || 1;
      o.vx = (vx / n) * 170;
      o.vy = (vy / n) * 170;
      this.emit('bonk', o);
    }

    // ---------- the factory ----------
    marks(r) {
      const list = this.robots.filter((o) => o.team !== r.team && !o.out && !o.fall);
      if (this.versus || r.team !== 0) return list;
      list.push(...this.machines.filter((m) => m.hp > 0 && m.kind !== 'G'), ...this.foes);
      if (this.boss && this.open(this.boss)) list.push(this.boss);
      return list;
    }
    works(dt) {
      for (const p of this.presses) {
        const was = p.t;
        p.t = (p.t + dt) % 3.4;
        // 2.4 s up, a trembling warning, then down
        if (was < 2.9 && p.t >= 2.9) {
          this.emit('press', p);
          const under = (o) => Math.abs(o.x - p.x) < 19 && Math.abs(o.y - p.y) < 19;
          for (const r of this.robots) if (!r.fall && r.dash <= 0 && under(r)) this.hurt(r, 1, p);
          for (const f of this.foes) if (under(f)) f.dead = true;
          for (const b of this.bombs) if (under(b) && b.state !== 'fall' && b.state !== 'held') b.fuse = Math.min(b.fuse, 0.1);
        }
      }
      for (const m of this.machines) {
        m.hit = Math.max(0, m.hit - dt);
        if (m.kind !== 'T' || m.hp <= 0 || (m.load -= dt) > 0) continue;
        m.load = 3.4;
        const to = this.robots.find((r) => r.human && !r.out) || this.robots[0];
        this.lob('bomb', m, { x: to.x + (this.random() - 0.5) * 50, y: to.y + (this.random() - 0.5) * 50 }, m, 1.5);
      }
      for (const f of this.foes) {
        if (f.ice > 0) {
          f.ice -= dt;
          continue;
        }
        const to = f.to === 'G' && this.gen?.hp > 0 ? this.gen : this.robots.filter((r) => r.team === 0 && !r.out).sort((a, b) => dist(a, f) - dist(b, f))[0];
        if (!to) continue;
        if (to === this.gen && dist(f, to) < 26) {
          if ((f.bite = (f.bite || 1.2) - dt) <= 0) (f.bite = 1.6), this.wreck(to, 1);
          continue;
        }
        const goal = to === this.gen ? this.beside(to, f) : to,
          [x, y] = this.way(f, goal),
          n = Math.hypot(x, y) || 1;
        f.vx = f.vx * 0.9 + (x / n) * f.speed * 0.1;
        f.vy = f.vy * 0.9 + (y / n) * f.speed * 0.1;
        this.shift(f, f.vx * dt, f.vy * dt, 5);
        for (const r of this.robots) if (r.team === 0 && !r.out && !r.fall && r.dash <= 0 && dist(r, f) < 12) this.hurt(r, 1, f);
      }
      this.killed += this.foes.filter((f) => f.dead).length;
      for (const f of this.foes) if (f.dead) this.emit('squash', f);
      this.foes = this.foes.filter((f) => !f.dead);
      for (const f of this.fires) {
        const was = f.t;
        f.t += dt;
        if (was < 1 && f.t >= 1) this.emit('flame', f);
        if (f.t > 1 && f.t < 1.6) {
          for (const r of this.robots) if (!r.out && !r.fall && r.dash <= 0 && Math.abs(r.x - f.x) < 14) this.hurt(r, 1, { x: f.x, y: r.y });
        }
      }
      this.fires = this.fires.filter((f) => f.t < 1.7);
      for (const w of this.waves) {
        w.r += 105 * dt;
        for (const r of this.robots) if (!r.out && !r.fall && r.dash <= 0 && Math.abs(dist(r, w) - w.r) < 5) this.hurt(r, 1, w);
      }
      this.waves = this.waves.filter((w) => w.r < 105);
      for (const [k, t] of this.slick) t <= dt ? this.slick.delete(k) : this.slick.set(k, t - dt);
      for (const [k, t] of this.warned) {
        if (t > dt) this.warned.set(k, t - dt);
        else {
          this.warned.delete(k);
          this.grid[Math.floor(k / COLS)][k % COLS] = ' ';
          this.fields.clear();
          this.emit('crumble', { x: ((k % COLS) + 0.5) * T, y: (Math.floor(k / COLS) + 0.5) * T });
        }
      }
      // Outer rows burn away one after another.
      if (this.t > this.burn && this.ring < 4) {
        const n = this.ring++;
        this.burn = this.t + (this.versus ? 9 : 11);
        for (let y = n; y < ROWS - n; y++) for (let x = n; x < COLS - n; x++) if ((y === n || x === n || y === ROWS - n - 1 || x === COLS - n - 1) && this.grid[y][x] !== '@') this.warn(y * COLS + x, 1.8 + this.random() * 1.2);
        this.emit('burn');
      }
      // A long shift brings a repair kit now and then.
      if (!this.versus && (this.gift -= dt) <= 0) {
        this.gift = 18;
        if (this.robots[0].hp < this.robots[0].full) this.items.push({ ...this.ground(4), t: 10 });
      }
      this.items = this.items.filter((o) => (o.t -= dt) > 0 && !this.pit(o.x, o.y));
    }
    beside(m, f) {
      const a = Math.atan2(f.y - m.y, f.x - m.x),
        k = 24 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      return { x: m.x + Math.cos(a) * k, y: m.y + Math.sin(a) * k };
    }
    lob(kind, from, to, by, fuse) {
      const time = 0.95,
        b = this.bomb(kind, from.x, from.y, { z: 22, state: 'air', by, fuse: fuse + time });
      b.vx = (to.x - b.x) / time;
      b.vy = (to.y - b.y) / time;
      b.vz = (0.5 * G * time ** 2 - 22) / time;
      this.emit('lob', b);
      return b;
    }
    crab(to) {
      const spots = [[24, 24], [376, 24], [24, 200], [376, 200]];
      const me = this.robots[0],
        [x, y] = spots.sort((a, b) => Math.hypot(b[0] - me.x, b[1] - me.y) - Math.hypot(a[0] - me.x, a[1] - me.y))[Math.floor(this.random() * 3)];
      this.foes.push({ x, y, vx: 0, vy: 0, to, speed: 40 + this.random() * 14, ice: 0 });
      this.emit('crab');
    }

    // ---------- bosses ----------
    open(o) {
      return o.kind === 'chief' || (o.kind === 'crane' ? o.state === 'down' : o.state === 'open');
    }
    hurtBoss(n) {
      const o = this.boss;
      if (o.hit > 0 || o.hp <= 0) return;
      o.hp -= n;
      o.hit = 0.45;
      this.emit('bosshit', o);
      if (o.hp > 0) return;
      if (o.carry) (o.carry.gone = true), (o.carry = null);
      this.win();
    }
    crane(o, dt) {
      const me = this.robots[0],
        rage = 1 - o.hp / o.full;
      o.clock -= dt;
      if (o.state === 'wait') {
        o.z = Math.min(90, o.z + 160 * dt);
        const k = 1 - Math.exp(-dt * (2 + rage * 1.5));
        o.x += (me.x - o.x) * k;
        o.y += (me.y - o.y) * k;
        if (o.clock <= 0) (o.state = 'aim'), (o.clock = 0.62 - rage * 0.15), this.emit('warn');
      } else if (o.state === 'aim') {
        if (o.clock <= 0) {
          o.state = 'down';
          o.z = 0;
          o.clock = 3.1 - rage * 0.7;
          this.emit('slam', o);
          for (const r of this.robots) if (!r.fall && r.dash <= 0 && dist(r, o) < 23) this.hurt(r, 1, o);
          if (rage > 0.45) this.waves.push({ x: o.x, y: o.y, r: 14 });
        }
      } else if (o.clock <= 0) {
        (o.state = 'wait'), (o.clock = 1.9 - rage * 0.6);
        if (rage > 0.3) this.bomb('cluster', o.x, o.y, { z: 60, state: 'fall' });
      }
    }
    furnace(o, dt) {
      const rage = 1 - o.hp / o.full;
      o.clock -= dt;
      if (o.state === 'open') {
        for (const r of this.robots) {
          const d = dist(r, o);
          if (r.out || r.fall || r.dash > 0 || d > 120) continue;
          r.vx += ((o.x - r.x) / d) * 150 * dt;
          r.vy += ((o.y - r.y) / d) * 150 * dt;
          if (d < 20) this.hurt(r, 1, { x: o.x, y: o.y - 20 });
        }
        if (o.clock <= 0) (o.state = 'wait'), (o.clock = 3.6 - rage), (o.spat = 0), this.emit('clang', o);
        return;
      }
      if (o.clock <= 0) return (o.state = 'open'), (o.clock = 3.4), this.emit('roar', o);
      if (!o.spat && o.clock < 2.4) {
        o.spat = 1;
        if (this.random() < 0.55) for (let i = 0; i < 2 + Math.round(rage * 2); i++) this.lob(rage > 0.5 && i === 0 ? 'cluster' : 'bomb', o, this.ground(3), o, 1.4);
        else {
          const me = this.robots[0];
          for (const k of rage > 0.5 ? [-2, 0, 2] : [-1, 1]) this.fires.push({ x: clamp(me.x + k * 34, 30, 370), t: 0 });
          this.emit('warn');
        }
      }
    }
    chief(o, dt) {
      const me = this.robots.filter((r) => r.team === 0 && !r.out).sort((a, b) => dist(a, o) - dist(b, o))[0] || this.robots[0],
        rage = 1 - o.hp / o.full;
      if (o.ice > 0) return void (o.ice -= dt);
      o.clock -= dt;
      const walk = (to, v) => {
        const [x, y] = this.way(o, to),
          n = Math.hypot(x, y) || 1;
        o.vx += ((x / n) * v - o.vx) * Math.min(1, dt * 6);
        o.vy += ((y / n) * v - o.vy) * Math.min(1, dt * 6);
        this.shift(o, o.vx * dt, o.vy * dt, 7);
      };
      if (o.state === 'wait') {
        // Looks for a bomb to throw, otherwise comes closer.
        const b = this.bombs.filter((b) => b.state !== 'held' && b.state !== 'fall' && b.z < 8 && b.fuse > 1.1 && !b.on && dist(b, o) < 120).sort((a, c) => dist(a, o) - dist(c, o))[0];
        walk(b || me, 34 + rage * 22);
        if (b && dist(b, o) < 20) {
          Object.assign(b, { state: 'held', by: o, hot: false });
          o.carry = b;
          o.state = 'throw';
          o.clock = 0.75;
          this.emit('grab', o);
        } else if (o.clock <= 0) {
          const rush = rage > 0.3 && this.random() < 0.55;
          o.state = rush ? 'aim' : 'lift';
          o.clock = rush ? 0.8 : 0.6;
          this.emit('warn');
        }
        for (const r of this.robots) if (!r.out && !r.fall && r.dash <= 0 && dist(r, o) < 18) this.hurt(r, 1, o);
      } else if (o.state === 'throw') {
        if (o.clock > 0) return;
        if (o.carry && !o.carry.gone) {
          const d = clamp(dist(me, o), 40, 230);
          this.toss(o, 1, { a: Math.atan2(me.y + me.vy * 0.4 - o.y, me.x + me.vx * 0.4 - o.x), range: d, time: 0.62 });
        }
        o.carry = null;
        (o.state = 'wait'), (o.clock = 1.4 - rage * 0.4);
      } else if (o.state === 'lift') {
        if (o.clock > 0) return;
        this.waves.push({ x: o.x, y: o.y, r: 12 });
        if (rage > 0.6) this.waves.push({ x: o.x, y: o.y, r: -28 });
        this.emit('slam', o);
        (o.state = 'wait'), (o.clock = 2.3 - rage * 0.8);
      } else if (o.state === 'aim') {
        if (o.clock > 0) return;
        const d = dist(me, o) || 1;
        o.vx = ((me.x - o.x) / d) * 235;
        o.vy = ((me.y - o.y) / d) * 235;
        (o.state = 'rush'), (o.clock = 1.1);
        this.emit('dash', o);
      } else if (o.state === 'rush') {
        const bump = this.shift(o, o.vx * dt, o.vy * dt, 9);
        for (const r of this.robots) if (!r.out && !r.fall && r.dash <= 0 && dist(r, o) < 20) this.hurt(r, 1, o);
        if (bump) (o.state = 'daze'), (o.clock = 2.4), (o.vx = o.vy = 0), this.emit('slam', o);
        else if (o.clock <= 0) (o.state = 'wait'), (o.clock = 1.2);
      } else if (o.clock <= 0) (o.state = 'wait'), (o.clock = 1.2);
      if (rage > 0.5 && (o.feed -= dt) <= 0) (o.feed = 8), this.foes.length < 2 && this.crab();
    }

    // ---------- time ----------
    update(dt) {
      if (this.status !== 'play') return;
      this.t += dt;
      this.supply(dt);
      for (const r of this.robots) {
        if (!r.human && !r.out && !r.fall) this.think(r, dt);
        this.act(r, dt);
      }
      for (const b of [...this.bombs]) if (!b.gone) this.fly(b, dt);
      this.bombs = this.bombs.filter((b) => !b.gone);
      for (const b of this.blasts) b.t += dt;
      this.blasts = this.blasts.filter((b) => b.t < 0.5);
      this.works(dt);
      if (this.boss) {
        this.boss.t += dt;
        this.boss.hit = Math.max(0, this.boss.hit - dt);
        if (this.status === 'play') this[this.boss.kind](this.boss, dt);
      }
      this.judge(dt);
    }
    win() {
      if (this.status !== 'play') return;
      this.status = 'clear';
      this.emit('clear');
    }
    judge(dt) {
      if (this.status !== 'play') return;
      if (this.versus) {
        const up = this.robots.filter((r) => !r.out);
        // A moment's grace, so that one blast can still take both.
        if (up.length < 2 && (this.quiet += dt) > 0.7) {
          this.winner = up[0] || null;
          this.status = 'clear';
          this.emit('clear');
        }
        return;
      }
      const g = this.spec.goal;
      if (this.robots[0].out || (this.gen && this.gen.hp <= 0)) {
        this.status = 'over';
        this.killer = this.robots[0].out ? 'out' : 'gen';
        return this.emit('over');
      }
      if (g.time && (this.left -= dt) <= 0) return this.win();
      if (g.kind === 'wreck' && this.machines.every((m) => m.hp <= 0)) return this.win();
      if (g.kind === 'duel' && this.robots.every((r) => r.team === 0 || r.out)) return this.win();
      if (g.kind === 'foes' || g.kind === 'guard') {
        if (g.kind === 'foes' && this.killed >= g.n) return this.win();
        const most = g.kind === 'foes' ? Math.min(g.at, g.n - this.killed) : 2 + Math.floor((g.time - this.left) / 20);
        if (this.foes.length < most && (this.hatch -= dt) <= 0) (this.hatch = g.kind === 'guard' ? 2.3 : 1.5), this.crab(g.kind === 'guard' && this.random() < 0.75 ? 'G' : '');
      }
    }
    // What is left to do, for the reading on the screen: [done, all]
    get progress() {
      const g = this.spec.goal;
      if (!g) return [0, 1];
      if (g.time) return [g.time - this.left, g.time];
      if (g.kind === 'wreck') return [this.machines.filter((m) => m.hp <= 0).length, this.machines.length];
      if (g.kind === 'foes') return [Math.min(g.n, this.killed), g.n];
      if (g.kind === 'boss') return [Math.max(0, this.boss.hp), this.boss.full];
      return [this.robots.filter((r) => r.team && r.out).length, this.robots.filter((r) => r.team).length];
    }

    // ---------- machine minds ----------
    peril(x, y, me, see) {
      if (this.solid(x, y)) return 9;
      if (this.pit(x, y) || this.warned.has(Math.floor(y / T) * COLS + Math.floor(x / T))) return 8;
      let sum = 0;
      const p = { x, y };
      const zone = (o, r, w) => {
        const d = dist(p, o);
        if (d < r) sum += w * (1.2 - d / r);
      };
      for (const b of this.bombs) {
        if (b.state === 'fall' || b === me.carry || (b.by && b.by !== me && b.by.team === me.team)) continue;
        const R = kinds[b.kind].r + 9;
        if (b.fuse < see + (b.kind === 'big' ? 0.5 : 0) || b.on) zone(b, R, 3);
        else if (b.state === 'air' && b.by !== me && b.z > 1) zone({ x: b.x + b.vx * 0.3, y: b.y + b.vy * 0.3 }, 24, 2);
      }
      for (const q of this.presses) if (q.t > 1.9 && q.t < 3) zone(q, 28, 3);
      for (const f of this.fires) if (f.t < 1.6 && Math.abs(f.x - x) < 20) sum += 3;
      if (me.team === 0) for (const f of this.foes) if (f.ice <= 0) zone(f, 34, 2.5);
      for (const w of this.waves) if (Math.abs(dist(p, w) - w.r - 7) < 11) sum += 2;
      const o = this.boss;
      if (o && me.team === 0 && (o.kind !== 'crane' || o.state !== 'down')) zone(o, o.kind === 'crane' ? 32 : o.kind === 'chief' ? 48 : 40, 3);
      return sum;
    }
    think(r, dt) {
      const m = r.mind,
        q = minds[r.ai ?? levels[this.level].ai];
      r.in.b = false;
      if (r.carry && r.aim >= 0 && m.power !== undefined) {
        // drawing back for a throw
        if (r.aim >= m.power || r.carry.fuse < 0.3) (r.in.a = false), (m.power = undefined);
        return;
      }
      if ((m.next -= dt) > 0) return;
      m.next = q.think * (0.8 + this.random() * 0.4);
      r.in.a = false;
      let gx = 0,
        gy = 0;
      const foes = this.marks(r);
      const near = (l) => l.reduce((a, b) => (!a || dist(b, r) < dist(a, r) ? b : a), null);
      const foe = near(foes);
      const catchable = this.bombs.find((b) => b.state !== 'held' && b.by !== r && b.z > 0 && b.z < (q.nerve > 0.9 ? SWEET : HIGH) && dist(b, r) < REACH - 2 && b.fuse > 0.9);
      if (r.carry) {
        const b = r.carry,
          to = foe || { x: 200, y: 112, vx: 0, vy: 0 },
          d = dist(to, r),
          c = clamp((d - 50) / 130, 0, 1),
          f = flight(c),
          spent = b.fuse < f.time + 0.55;
        // Cook it a little, so that it cannot be thrown back.
        if (spent || (foe && d < 190 && b.fuse < f.time + q.hold) || (foe && b.hot && d < 185) || (foe && d < 185 && foe.kind)) {
          if (r.was.a) return void (m.next = 0.03); // the button has to come up first
          const wide = q.miss * (this.random() - 0.5) * 2,
            tx = to.x + (to.vx || 0) * f.time * 0.6 + wide,
            ty = to.y + (to.vy || 0) * f.time * 0.6 + wide * 0.6;
          r.dx = tx - r.x;
          r.dy = ty - r.y;
          m.power = clamp((Math.hypot(r.dx, r.dy) - 50) / 130, 0, 1);
          r.in.x = r.in.y = 0;
          r.in.a = true;
          return;
        }
        if (foe) [gx, gy] = d < 80 && !foe.kind ? [r.x - to.x, r.y - to.y] : d > 120 ? this.way(r, to.kind === 'M' || to.kind === 'T' ? this.beside(to, r) : to) : [0, 0];
      } else if (catchable && this.random() < q.nerve) return void (r.in.a = !r.was.a);
      else {
        const spare = this.bombs.filter((b) => b.state !== 'held' && !b.on && !(b.by && b.by.team === r.team && b.by !== r && b.age < 1) && (b.state === 'fall' ? b.z < 110 : b.fuse > 1.5 && b.z < 30)),
          b = near(spare);
        if (b && dist(b, r) < REACH - 5 && b.z < (q.nerve > 0.9 ? SWEET : HIGH)) return void (r.in.a = !r.was.a);
        if (b) [gx, gy] = dist(b, r) < 7 ? [0, 0] : this.way(r, b);
        else if (this.boss || this.gen || !foe) [gx, gy] = dist(r, { x: 200, y: 130 }) > 40 ? this.way(r, { x: 200, y: 130 }) : [0, 0];
        if (foe && foe.in && dist(foe, r) < 20 && foe.carry && this.random() < q.nerve * 0.6) {
          r.dx = foe.x - r.x;
          r.dy = foe.y - r.y;
          r.in.a = true;
          return;
        }
      }
      // Choose the step that leads where it wants to go and away from harm.
      const here = this.peril(r.x, r.y, r, q.see),
        n = Math.hypot(gx, gy) || 1;
      let best = null;
      for (let i = -1; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2,
          x = i < 0 ? 0 : Math.cos(a),
          y = i < 0 ? 0 : Math.sin(a);
        const v = this.peril(r.x + x * 11, r.y + y * 11, r, q.see) * 1.6 + this.peril(r.x + x * 26, r.y + y * 26, r, q.see) + this.peril(r.x + x * 44, r.y + y * 44, r, q.see) * (here ? 0.8 : 0.15) - (x * gx + y * gy) / n - (i < 0 ? 0.05 : 0);
        if (!best || v < best.v) best = { v, x, y };
      }
      r.in.x = best.x;
      r.in.y = best.y;
      if (best.x || best.y) (r.dx = best.x), (r.dy = best.y);
      const stuck = this.bombs.some((b) => b.on === r);
      if ((stuck || here > 1.4) && r.cool <= 0 && this.random() < q.nerve) {
        const sound = (k) => !this.pit(r.x + best.x * k, r.y + best.y * k) && !this.solid(r.x + best.x * k, r.y + best.y * k);
        if (sound(40) && sound(50) && sound(60)) r.in.b = !r.was.b;
      }
    }
  }
  const api = { Brawl, kinds, levels, minds, names, flight, T, COLS, ROWS, HIGH, SWEET, REACH, ...maps };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Bombs = api;
})();
