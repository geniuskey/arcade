'use strict';
// Rules of the star serpent. No drawing and no DOM here, so that node can test them.
// The body is a list of kinds, front first: beads lead, plain scales follow. Its length is its life.
(() => {
  const node = typeof module !== 'undefined';
  const { skies, night } = node ? require('./maps.js') : window.SerpentMaps;
  const TAU = Math.PI * 2;
  const HEAD = 6, // radius of the head
    BODY = 5,
    GAP = 8, // between two body parts
    SPEED = 84,
    TURN = 4.6,
    START = 18,
    MAX = 60,
    BEADS = 12, // beads that fit behind the head
    NEAR = 11, // body parts too close behind the head to close a loop with
    AREA = 520, // a smaller loop holds nothing
    CELL = 10,
    KEEP = 6; // what a bite always leaves
  const kinds = ['spark', 'shield', 'thorn', 'wing', 'bell'];
  const levels = {
    easy: { hurt: 2, pace: 0.8, rest: 3.4, apples: 2, most: 5 },
    normal: { hurt: 3, pace: 1, rest: 2.4, apples: 0, most: 10 },
    endless: { hurt: 3, pace: 1, rest: 2.2, apples: 0, most: 10 },
  };
  const turn = (a) => a - TAU * Math.round(a / TAU);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const spot = ([x, y]) => ({ x, y });

  // Closest point of a wall's spine.
  function onto(w, x, y) {
    const dx = w[2] - w[0],
      dy = w[3] - w[1],
      l = dx * dx + dy * dy;
    const t = l ? clamp(((x - w[0]) * dx + (y - w[1]) * dy) / l, 0, 1) : 0;
    return { x: w[0] + dx * t, y: w[1] + dy * t };
  }
  function area(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i],
        q = poly[(i + 1) % poly.length];
      a += p.x * q.y - q.x * p.y;
    }
    return Math.abs(a / 2);
  }
  // Winding, so that a loop drawn over itself still counts as one loop.
  function inside(poly, p) {
    let n = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        side = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
      if (a.y <= p.y) n += b.y > p.y && side > 0 ? 1 : 0;
      else n -= b.y <= p.y && side < 0 ? 1 : 0;
    }
    return n !== 0;
  }
  function edge(poly, p) {
    let d = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        q = onto([a.x, a.y, b.x, b.y], p.x, p.y);
      d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y));
    }
    return d;
  }

  // Anything that crawls after its own track: the hero, the adders, the rival.
  class Trail {
    constructor(x, y, a, length) {
      this.z = 0; // counts wormholes, for a loop cannot reach through one
      this.points = [];
      const n = Math.ceil((length + 4) * GAP);
      for (let s = -n; s <= 0; s += 2) this.points.push({ x: x + Math.cos(a) * s, y: y + Math.sin(a) * s, s, z: 0 });
      this.s = 0;
    }
    push(x, y, warp) {
      const last = this.points.at(-1),
        d = warp ? 0 : Math.hypot(x - last.x, y - last.y);
      if (!warp && d < 1.5) return;
      if (warp) this.z++;
      this.s += d;
      this.points.push({ x, y, s: this.s, z: this.z });
    }
    lay(head, n, out, first = 1, gap = GAP) {
      const P = this.points;
      let i = P.length - 1;
      const lead = Math.hypot(head.x - P[i].x, head.y - P[i].y);
      out.length = n;
      for (let k = 0; k < n; k++) {
        const s = this.s + lead - (k + first) * gap;
        while (i > 0 && P[i].s > s) i--;
        const a = P[i],
          b = P[i + 1] || { ...head, s: this.s + lead, z: this.z },
          t = b.z !== a.z ? 0 : clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
        const o = (out[k] ||= {});
        o.x = a.x + (b.x - a.x) * t;
        o.y = a.y + (b.y - a.y) * t;
        o.z = a.z;
        const front = k ? out[k - 1] : head;
        if (o.z === (front.z ?? this.z)) o.a = Math.atan2(front.y - o.y, front.x - o.x);
        else o.a = front.a;
      }
      const need = this.s - (n + 6) * gap - 60;
      if (P.length > 700) while (P.length > 60 && P[1].s < need) P.shift();
      return out;
    }
  }

  class Game {
    constructor(mode = 'normal', emit = () => {}, random = Math.random) {
      this.mode = mode;
      this.rule = levels[mode];
      this.emit = emit;
      this.random = random;
      this.input = { aim: null, turn: 0, dash: false };
      this.kinds = Array(START).fill('');
      this.time = this.cuts = this.score = this.secrets = 0;
      this.best = 0; // most caught in one loop
    }
    get endless() {
      return this.mode === 'endless';
    }
    get len() {
      return this.kinds.length;
    }
    get region() {
      return Math.floor(this.index / 3);
    }
    get last() {
      return !this.endless && this.index === skies.length * 3 - 1;
    }

    // ---------- rooms ----------
    load(index) {
      this.index = index;
      this.sky = this.endless ? night : skies[Math.floor(index / 3)];
      const m = (this.room = this.endless ? night.room : this.sky.rooms[index % 3]);
      [this.w, this.h] = m.size;
      const [x, y, a] = m.start;
      while (this.len < START) this.kinds.push('');
      this.head = { x, y, a, z: 0 };
      this.trail = new Trail(x, y, a, MAX);
      this.body = [];
      this.status = 'play';
      this.t = 0;
      this.safe = 1.5;
      this.whole = this.dash = this.rest = this.shield = this.thorn = this.ember = this.bumped = this.warped = 0;
      this.dashed = this.loops = this.ate = 0;
      this.killer = '';
      this.stars = (m.stars || []).map((p) => ({ ...spot(p), lit: false }));
      this.faint = (m.faint || []).map((p) => ({ ...spot(p), found: !!(this.secrets & (1 << this.region)) }));
      this.exit = m.exit && { ...spot(m.exit), open: false };
      this.walls = m.walls || [];
      this.gates = m.gates || [];
      this.seals = (m.seals || []).map((p) => ({ ...spot(p), broken: false }));
      this.change(m);
      this.dark = !!this.sky.dark;
      this.foes = [];
      this.shots = [];
      this.sparks = [];
      this.apples = [];
      this.beads = [];
      this.waves = [];
      this.turnNo = 0;
      this.pace = this.rule.pace * (1 + (this.endless ? 0 : this.region * 0.03));
      this.trail.lay(this.head, this.len, this.body);
      this.sort(true);
      this.boss = m.boss ? this.bosses.make(this, m.boss) : null;
      this.stock = this.beadIn = 0;
      while (this.apples.length < m.apples + this.rule.apples) this.apple();
      for (const [type, n] of Object.entries(m.mix)) for (let k = 0; k < n; k++) this.foe(type);
      this.arrive = 0;
    }
    // Wormholes and black holes; the endless night swaps them as it goes.
    change(m) {
      this.portals = (m.portals || []).flatMap(([a, b, c, d]) => [{ x: a, y: b, to: { x: c, y: d } }, { x: c, y: d, to: { x: a, y: b } }]);
      this.holes = (m.holes || []).map((p) => ({ ...spot(p), shut: false }));
      this.flood();
    }
    // Which cells can be reached from the head, wormholes included.
    flood() {
      const W = Math.ceil(this.w / CELL),
        H = Math.ceil(this.h / CELL),
        reach = (this.reach = new Uint8Array(W * H));
      this.cols = W;
      const at = (p) => clamp(Math.floor(p.x / CELL), 0, W - 1) + W * clamp(Math.floor(p.y / CELL), 0, H - 1);
      const open = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) open[i] = this.clear((i % W) * CELL + CELL / 2, Math.floor(i / W) * CELL + CELL / 2, HEAD) ? 1 : 0;
      this.free = open;
      const todo = [at(this.head)];
      reach[todo[0]] = 1;
      while (todo.length) {
        const i = todo.pop(),
          x = i % W,
          go = [x > 0 && i - 1, x < W - 1 && i + 1, i >= W && i - W, i < W * (H - 1) && i + W];
        for (const p of this.portals) if (at(p) === i) go.push(at(p.to));
        for (const n of go) if (n !== false && open[n] && !reach[n]) (reach[n] = 1), todo.push(n);
      }
      this.cell = at;
    }
    clear(x, y, r) {
      if (x < r || y < r || x > this.w - r || y > this.h - r) return false;
      for (const list of [this.walls, this.gates])
        for (const w of list) {
          const q = onto(w, x, y);
          if (Math.hypot(q.x - x, q.y - y) < w[4] + r) return false;
        }
      return true;
    }
    // A free place that the serpent can reach.
    place(r = 12, away = 60) {
      let p;
      for (let k = 0; k < 200; k++) {
        p = { x: r + this.random() * (this.w - 2 * r), y: r + this.random() * (this.h - 2 * r) };
        if (far(p, this.head) < away * (k < 120 ? 1 : 0.5) || !this.clear(p.x, p.y, r) || !this.reach[this.cell(p)]) continue;
        if (this.portals.some((q) => far(q, p) < 26) || this.holes.some((q) => !q.shut && far(q, p) < 40)) continue;
        return p;
      }
      return p;
    }
    apple(p = this.place(14)) {
      this.apples.push({ ...p, t: 0 });
    }
    foe(type, p = this.place(14, 150)) {
      const bead = this.random() < 0.65 ? this.sky.beads[Math.floor(this.random() * this.sky.beads.length)] : '';
      const f = this.foeKinds.make(this, type, p, bead);
      this.foes.push(f);
      return f;
    }

    // ---------- the body ----------
    grow(n = 1) {
      for (let i = 0; i < n && this.len < MAX; i++) this.kinds.push('');
    }
    bead(kind) {
      this.kinds.unshift(kind);
      let n = 0;
      this.kinds.forEach((k, i) => k && ++n > BEADS && (this.kinds[i] = ''));
      if (this.len > MAX) this.kinds.pop();
      this.sort();
    }
    // Three alike in a row wake up. Remembers which parts glow and how strong each power is.
    sort(quiet) {
      const old = this.power || {};
      const power = (this.power = { spark: 0, shield: 0, thorn: 0, wing: 0, bell: 0 });
      this.awake = [];
      for (let i = 0; i < this.len; ) {
        const k = this.kinds[i];
        if (k && this.kinds[i + 1] === k && this.kinds[i + 2] === k) {
          power[k]++;
          for (let j = 0; j < 3; j++) this.awake[i + j] = true;
          i += 3;
        } else i++;
      }
      if (!quiet) for (const k of kinds) if (power[k] > (old[k] || 0)) this.emit('awake', { kind: k, level: power[k] });
    }
    hurt(by) {
      if (this.safe > 0 || this.dash > 0 || this.status !== 'play') return false;
      if (this.power.shield && this.shield <= 0) {
        this.shield = 14 / this.power.shield;
        this.safe = 1;
        this.emit('block', this.head);
        return false;
      }
      this.safe = 1.5;
      this.killer = by;
      this.kinds.length = Math.max(0, this.len - this.rule.hurt);
      this.sort(true);
      this.cuts++;
      if (this.len < KEEP - 1) {
        this.status = 'over';
        this.emit('over', by);
      } else this.emit('hurt', by);
      return true;
    }
    // Hit in the body: what is behind the wound falls off and can be eaten again.
    cut(k, by) {
      if (this.whole > 0 || this.safe > 0 || this.status !== 'play') return false;
      this.whole = 1.4;
      if (this.power.thorn && this.thorn <= 0) {
        this.thorn = 6 / this.power.thorn;
        this.emit('prick', this.body[k]);
        return 'prick';
      }
      const from = Math.max(KEEP, k, this.len - this.rule.most);
      if (from >= this.len) return false;
      for (let i = from; i < this.len && this.body[i]; i++) this.beads.push({ x: this.body[i].x, y: this.body[i].y, kind: this.kinds[i], life: 9, t: 0 });
      const lost = this.len - from;
      this.kinds.length = from;
      this.body.length = Math.min(this.body.length, from);
      this.sort(true);
      this.cuts++;
      this.emit('cut', { ...this.body[k], lost, by });
      return true;
    }

    // ---------- the loop ----------
    // The body part that the head would close a loop with.
    meet(reach) {
      const h = this.head;
      let best = -1,
        d = reach;
      for (let k = NEAR; k < this.body.length; k++) {
        const b = this.body[k];
        if (b.z !== h.z) break;
        const q = far(b, h);
        if (q < d) (d = q), (best = k);
      }
      return best;
    }
    ring(k) {
      return [{ x: this.head.x, y: this.head.y }, ...this.body.slice(0, k + 1).map((b) => ({ x: b.x, y: b.y }))];
    }
    holds(poly) {
      const more = this.power.bell ? 12 + 12 * this.power.bell : 0;
      return (p) => inside(poly, p) || (more > 0 && edge(poly, p) < more);
    }
    close(k) {
      const poly = this.ring(k);
      if (area(poly) < AREA) return;
      const has = this.holds(poly);
      this.rest = 0.45;
      this.loops++;
      let n = 0;
      const got = [];
      for (const s of this.stars)
        if (!s.lit && has(s)) {
          s.lit = true;
          n++;
          this.grow(1);
          this.emit('star', s);
        }
      for (const s of this.faint)
        if (!s.found && has(s)) {
          s.found = true;
          n++;
          this.emit('faint', s);
        }
      if (this.faint.length && this.faint.every((s) => s.found) && !(this.secrets & (1 << this.region))) {
        this.secrets |= 1 << this.region;
        this.emit('secret', this.region);
      }
      for (const s of this.seals)
        if (!s.broken && has(s)) {
          s.broken = true;
          n++;
          this.emit('seal', s);
          if (this.seals.every((q) => q.broken)) {
            this.gates = [];
            this.flood();
            this.emit('gates');
          }
        }
      for (const o of this.holes)
        if (!o.shut && has(o)) {
          o.shut = true;
          n++;
          this.emit('shut', o);
        }
      let felled = 0;
      for (const f of this.foes)
        // whatever clings to the ring itself is caught as well
        if (has(f) || f.on <= k) {
          n++;
          f.on = undefined;
          if (f.shell) {
            f.shell = false;
            f.daze = 2.5;
            this.emit('crack', f);
            continue;
          }
          f.dead = true;
          felled++;
          got.push(f.bead);
          this.emit('catch', f);
        }
      this.beads = this.beads.filter((b) => !has(b) || (got.push(b.kind), this.emit('sip', b), false));
      let ripe = 0;
      this.apples = this.apples.filter((a) => !has(a) || (ripe++, this.emit('bite', a), false));
      this.grow(ripe * 2 + felled + got.filter((b) => !b).length);
      this.ate += ripe;
      // What one loop gathers joins the body sorted by kind.
      for (const kind of kinds) for (const b of got) if (b === kind) this.bead(kind);
      this.shots = this.shots.filter((s) => !has(s));
      if (this.boss) n += this.bosses.caught(this, this.boss, has);
      this.best = Math.max(this.best, n);
      const gain = 10 * n * n + ripe * 5;
      this.score += gain;
      this.emit('loop', { poly, n, ripe, gain });
      if (this.stars.length && !this.exit.open && this.stars.every((s) => s.lit)) {
        this.exit.open = true;
        this.emit('figure');
      }
    }

    // ---------- one step ----------
    update(dt) {
      if (this.status !== 'play') return;
      const h = this.head,
        i = this.input,
        p = this.power;
      this.t += dt;
      this.time += dt;
      for (const k of ['safe', 'whole', 'rest', 'shield', 'thorn', 'bumped', 'dash']) this[k] = Math.max(0, this[k] - dt);
      // steering
      const rate = TURN * (1 + 0.12 * Math.min(2, p.wing)) * (this.dash > 0 ? 0.55 : 1);
      if (i.turn) h.a += i.turn * rate * dt;
      else if (i.aim !== null) h.a += clamp(turn(i.aim - h.a), -rate * dt, rate * dt);
      h.a = turn(h.a);
      if (i.dash) {
        i.dash = false;
        const cost = p.wing ? 1 : 2;
        if (this.dash <= 0 && this.len - cost >= KEEP + 2) {
          this.kinds.length -= cost;
          this.sort(true);
          this.dash = 0.34;
          this.dashed++;
          for (const f of this.foes) if (f.on !== undefined) this.foeKinds.shake(this, f);
          this.emit('dash', this.body.at(-1));
        } else if (this.dash <= 0) this.emit('dry');
      }
      const v = SPEED * (1 + 0.1 * Math.min(2, p.wing)) * (this.dash > 0 ? 2.5 : 1);
      let vx = Math.cos(h.a) * v,
        vy = Math.sin(h.a) * v;
      for (const o of this.holes) {
        const d = far(o, h);
        if (o.shut || d > 105) continue;
        const f = (this.dash > 0 ? 18 : 58) * (1 - d / 105) ** 0.7;
        vx += ((o.x - h.x) / (d || 1)) * f;
        vy += ((o.y - h.y) / (d || 1)) * f;
        if (d < 9) this.hurt('hole');
      }
      if (this.boss?.pull) {
        const d = far(this.boss, h) || 1;
        vx += ((this.boss.x - h.x) / d) * this.boss.pull;
        vy += ((this.boss.y - h.y) / d) * this.boss.pull;
      }
      h.x += vx * dt;
      h.y += vy * dt;
      this.slide(h);
      this.warp(h);
      this.trail.push(h.x, h.y);
      h.z = this.trail.z;
      this.trail.lay(h, this.len, this.body);

      if (this.rest <= 0) {
        const k = this.meet(HEAD + BODY - 3);
        if (k >= 0) this.close(k);
      }
      this.eat(dt);
      this.foeKinds.update(this, dt);
      if (this.boss && this.status === 'play') this.bosses.update(this, this.boss, dt);
      this.fly(dt);
      if (this.endless) this.wander();
      if (this.exit?.open && far(this.exit, h) < 16) this.finish();
    }
    finish() {
      if (this.status !== 'play') return;
      this.status = 'clear';
      this.emit('clear');
    }
    // Along walls the head slides instead of dying.
    slide(h) {
      const push = (nx, ny) => {
        const vx = Math.cos(h.a),
          vy = Math.sin(h.a),
          into = vx * nx + vy * ny;
        if (into > -0.02) return;
        const side = -vx * ny + vy * nx || this.input.turn || 1; // which way along the wall
        const along = Math.atan2(Math.sign(side) * nx, -Math.sign(side) * ny);
        h.a += turn(along - h.a) * 0.35;
        if (into < -0.45 && !this.bumped) this.emit('bump', h), (this.bumped = 0.5);
      };
      if (h.x < HEAD) (h.x = HEAD), push(1, 0);
      if (h.x > this.w - HEAD) (h.x = this.w - HEAD), push(-1, 0);
      if (h.y < HEAD) (h.y = HEAD), push(0, 1);
      if (h.y > this.h - HEAD) (h.y = this.h - HEAD), push(0, -1);
      for (const list of [this.walls, this.gates])
        for (const w of list) {
          const q = onto(w, h.x, h.y),
            dx = h.x - q.x,
            dy = h.y - q.y,
            d = Math.hypot(dx, dy) || 0.01;
          if (d >= w[4] + HEAD) continue;
          h.x = q.x + (dx / d) * (w[4] + HEAD);
          h.y = q.y + (dy / d) * (w[4] + HEAD);
          push(dx / d, dy / d);
        }
    }
    warp(h) {
      const at = this.portals.find((p) => far(p, h) < 11);
      if (!at) return (this.warped = 0);
      if (this.warped) return;
      this.warped = 1;
      this.trail.push(h.x, h.y);
      Object.assign(h, { x: at.to.x + Math.cos(h.a) * 4, y: at.to.y + Math.sin(h.a) * 4 });
      this.trail.push(h.x, h.y, true);
      this.emit('warp', at);
    }
    eat(dt) {
      const h = this.head;
      this.apples = this.apples.filter((a) => {
        a.t += dt;
        if (far(a, h) > HEAD + 8) return true;
        this.grow(2);
        this.ate++;
        this.score += 5;
        this.emit('bite', a);
        return false;
      });
      this.beads = this.beads.filter((b) => {
        b.t += dt;
        if (b.life && (b.life -= dt) <= 0) return false;
        if (far(b, h) > HEAD + 7 || (b.life && b.t < 0.35)) return true;
        if (b.kind) this.bead(b.kind);
        else this.grow(1);
        this.emit('sip', b);
        return false;
      });
      const want = this.room.apples + this.rule.apples;
      if (this.apples.length < want && (this.stock += dt) > (this.len < 14 ? 0.9 : 1.8)) (this.stock = 0), this.apple();
      if ((this.beadIn += dt) > 9 && this.beads.filter((b) => !b.life).length < 3) {
        this.beadIn = 0;
        this.beads.push({ ...this.place(12, 70), kind: this.sky.beads[Math.floor(this.random() * this.sky.beads.length)], t: 0 });
      }
    }
    shoot(x, y, a, v = 70, extra = {}) {
      this.shots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3, t: 0, ...extra });
    }
    fly(dt) {
      const h = this.head;
      this.shots = this.shots.filter((s) => {
        s.t += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.t > 7 || !this.clear(s.x, s.y, 1)) return false;
        if (far(s, h) < HEAD + s.r - 1) return this.hurt('shot'), false;
        // The body is a wall against spores.
        if (this.body.some((b, k) => k > 1 && Math.abs(b.x - s.x) < 7 && far(b, s) < BODY + s.r)) return this.emit('pop', s), false;
        return true;
      });
      const p = this.power.spark;
      if (p && (this.ember -= dt) <= 0) {
        const f = this.foes.filter((q) => !q.dead && !q.shell && far(q, h) < 130).sort((a, b) => far(a, h) - far(b, h))[0];
        if (f) (this.ember = 3.4 / p), this.sparks.push({ x: h.x, y: h.y, f, t: 0 }), this.emit('ember', h);
      }
      this.sparks = this.sparks.filter((s) => {
        s.t += dt;
        if (s.f.dead || s.t > 2) return false;
        const a = Math.atan2(s.f.y - s.y, s.f.x - s.x);
        s.x += Math.cos(a) * 190 * dt;
        s.y += Math.sin(a) * 190 * dt;
        if (far(s, s.f) > 6) return true;
        this.slay(s.f);
        return false;
      });
      // Foes come back after a while, somewhere else.
      const mix = Object.entries(this.mix || this.room.mix);
      if ((this.arrive += dt) > this.rule.rest * (this.endless ? 1 : 2.2)) {
        this.arrive = 0;
        const short = mix.filter(([type, n]) => this.foes.filter((f) => f.type === type).length < n);
        if (short.length && !this.exit?.open) this.foe(short[Math.floor(this.random() * short.length)][0]);
      }
      this.foes = this.foes.filter((f) => !f.dead);
    }
    // Killed without a loop: the bead falls to the ground.
    slay(f) {
      if (f.dead) return;
      f.dead = true;
      this.score += 5;
      if (f.bead) this.beads.push({ x: f.x, y: f.y, kind: f.bead, life: 9, t: 0 });
      this.emit('slay', f);
    }
    wander() {
      const n = Math.floor(this.t / 40);
      if (n === this.turnNo && this.mix) return;
      this.turnNo = n;
      const round = Math.floor(n / night.turns.length),
        m = night.turns[n % night.turns.length];
      this.mix = {};
      for (const [k, c] of Object.entries(m.mix)) this.mix[k] = c + Math.min(4, round * 2);
      this.pace = 1 + n * 0.035;
      this.dark = !!m.dark;
      this.change(m);
      this.emit('turn', { n: n + 1, name: m.name });
    }
  }

  const api = { Game, Trail, skies, night, kinds, levels, turn, clamp, far, onto, area, inside, edge, HEAD, BODY, GAP, SPEED, TURN, START, MAX, KEEP, BEADS, CELL, TAU };
  if (node) module.exports = api;
  else window.Serpent = api;
  // The foes and bosses need the helpers above, and the game needs them.
  if (node) {
    Game.prototype.foeKinds = require('./foes.js');
    Game.prototype.bosses = require('./bosses.js');
  }
})();
