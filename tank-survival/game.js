'use strict';
// One battle, without any DOM. Distances in pixels, 16 to a tile, angles in radians.
(() => {
  const TILE = 16;
  const FLOOR = 0,
    STEEL = 1, // shells bounce off it
    BRICK = 2,
    HOUSE = 3,
    RUBBLE = 4, // slow going
    BARREL = 5;
  const TOUGH = { [BRICK]: 36, [HOUSE]: 80, [BARREL]: 1 };
  const PI = Math.PI,
    TAU = PI * 2;
  const turn = (a) => ((((a + PI) % TAU) + TAU) % TAU) - PI; // to -π..π
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toward = (a, b, step) => (Math.abs(b - a) <= step ? b : a + Math.sign(b - a) * step);

  const modes = {
    easy: { hp: 0.75, dmg: 0.45, fire: 1.35 },
    normal: { hp: 0.95, dmg: 0.72, fire: 1.05 },
    hard: { hp: 1.15, dmg: 1, fire: 0.9 },
  };
  // front and rear multiply damage. wind: warning before a shot. gap: distance it likes to keep.
  const types = {
    scout: { r: 8, hp: 24, speed: 88, turn: 6, front: 0.8, rear: 1.6, dmg: 7, cool: 1.5, wind: 0.2, shell: 190, gap: 80, burst: 2, scrap: 3, cost: 1 },
    gunner: { r: 11, hp: 46, speed: 46, turn: 2.4, front: 0.45, rear: 2, dmg: 14, cool: 2, wind: 0.32, shell: 170, gap: 120, scrap: 5, cost: 2, bounce: 1 },
    sniper: { r: 10, hp: 30, speed: 42, turn: 2.6, front: 0.7, rear: 2, dmg: 26, cool: 3, wind: 1, shell: 420, gap: 200, scrap: 6, cost: 2 },
    mortar: { r: 11, hp: 42, speed: 34, turn: 2.2, front: 0.6, rear: 2, dmg: 22, cool: 3, wind: 0.3, gap: 170, scrap: 6, cost: 2 },
    drone: { r: 8, hp: 15, speed: 82, turn: 5, fly: true, dmg: 6, cool: 1.7, wind: 0.25, shell: 150, gap: 70, scrap: 2, cost: 1 },
    miner: { r: 9, hp: 38, speed: 76, turn: 4, front: 0.8, rear: 1.8, gap: 150, scrap: 5, cost: 2 },
    heavy: { r: 14, hp: 120, speed: 30, turn: 1.3, front: 0.1, rear: 2.2, dmg: 26, cool: 2.6, wind: 0.5, shell: 160, gap: 100, scrap: 10, cost: 4, blast: 20 },
    turret: { r: 10, hp: 52, speed: 0, turn: 0, dmg: 12, cool: 1.7, wind: 0.3, shell: 180, gap: 0, scrap: 5, still: true },
    core: { r: 16, hp: 190, speed: 0, turn: 0, scrap: 20, still: true },
    truck: { r: 11, hp: 130, speed: 19, turn: 2.4, front: 0.8, rear: 1 },
    dozer: { r: 23, hp: 700, speed: 34, turn: 1.5, front: 0, rear: 2, dmg: 12, cool: 2.4, wind: 0.4, shell: 160, scrap: 40, boss: true },
    queen: { r: 25, hp: 1000, speed: 60, turn: 2, fly: true, dmg: 11, scrap: 50, boss: true },
    heart: { r: 28, hp: 900, speed: 22, turn: 0.9, front: 0.5, rear: 1.8, dmg: 14, scrap: 80, boss: true },
  };
  const bosses = ['dozer', 'queen', 'heart'];
  const SPAWN = 0.9; // seconds a beacon burns before its tank appears
  const START = { hp: 100, speed: 66, turn: 3.8, dmg: 20, cool: 0.5, shell: 250, bounce: 1, count: 1, front: 0.5, rear: 1.5, energy: 100, window: 0.24, mirror: 2, heat: 0, blast: 0, burn: 0, pierce: 0, ram: 0, drones: 0, mines: 0, heal: 0, chain: 0, charge: 0, home: 0, boom: 1, wave: 0, aim: 0 };

  class Battle {
    // plan: { kind, depth 0..11, mode, stats, hp }
    constructor(plan, emit = () => {}, random = Math.random) {
      Object.assign(this, { kind: 'fight', depth: 0, mode: 'normal', stats: START, ...plan });
      this.emit = emit;
      this.random = random;
      this.level = modes[this.mode];
      this.act = Math.floor(this.depth / 4);
      Object.assign(this, { t: 0, status: 'play', tanks: [], shells: [], lobs: [], mines: [], bits: [], beacons: [], waves: [], scrap: 0, reflects: 0, kills: 0, boss: null, truck: null, core: null, lost: false, killer: '' });
      this.build();
      const s = this.stats;
      const [x, y] = this.home;
      this.me = { type: 'me', team: 0, x, y, r: 11, hull: 0, gun: 0, v: 0, kx: 0, ky: 0, hp: Math.min(this.hp ?? s.hp, s.hp), max: s.hp, speed: s.speed, turn: s.turn, front: s.front, rear: s.rear, cool: 0, shield: { on: false, t: 9, energy: s.energy, broken: 0, rest: 0 }, drop: 3, wing: 0 };
      this.tanks.push(this.me);
      this.input = { x: 0, y: 0, aim: 0, fire: false, shield: false };
      this.fields = new Map();
      this.enlist();
    }

    // ---------- the ground ----------
    at(x, y) {
      const i = Math.floor(x / TILE),
        j = Math.floor(y / TILE);
      return i < 0 || j < 0 || i >= this.W || j >= this.H ? STEEL : this.tiles[j * this.W + i];
    }
    solid(x, y) {
      const k = this.at(x, y);
      return k !== FLOOR && k !== RUBBLE;
    }
    put(i, j, w, h, kind) {
      for (let y = j; y < j + h; y++)
        for (let x = i; x < i + w; x++) if (x > 0 && y > 0 && x < this.W - 1 && y < this.H - 1) this.tiles[y * this.W + x] = kind;
    }
    build() {
      const rnd = (a, b) => a + Math.floor(this.random() * (b - a + 1));
      const boss = this.kind === 'boss',
        fort = this.kind === 'fortress';
      this.W = boss ? 34 : 40;
      this.H = boss ? 24 : 27;
      const { W, H } = this;
      this.tiles = new Uint8Array(W * H);
      this.tiles.fill(STEEL);
      this.put(1, 1, W - 2, H - 2, FLOOR);
      const mid = Math.floor(H / 2);
      if (boss) {
        for (const [i, j] of [[8, 5], [16, 4], [24, 5], [8, 17], [16, 18], [24, 17]]) this.put(i, j, 2, 2, STEEL);
        for (const [i, j] of [[12, 9], [20, 9], [12, 14], [20, 14]]) this.put(i, j, 2, 2, BRICK);
        for (const [i, j] of [[5, 2], [28, 2], [5, 21], [28, 21]]) this.put(i, j, 1, 1, BARREL);
      } else {
        // City blocks with streets three tiles wide, so any tank can get round.
        for (let j = 4; j < H - 5; j += 8)
          for (let i = 4; i < W - 5; ) {
            const w = rnd(4, 6);
            if (!(fort && i + w > W - 17)) this.block(i, j, Math.min(w, W - 4 - i), 5, rnd);
            i += w + 3;
          }
      }
      if (fort) {
        const x = W - 15,
          y = mid - 6;
        this.put(x - 2, 1, 16, H - 2, FLOOR);
        this.put(x, y, 12, 13, BRICK);
        this.put(x + 1, y + 1, 10, 11, FLOOR);
        for (const [i, j] of [[0, 0], [10, 0], [0, 11], [10, 11]]) this.put(x + i, y + j, 2, 2, STEEL);
        for (const [i, j] of [[3, 3], [3, 9], [8, 3], [8, 9]]) this.put(x + i, y + j, 1, 1, BARREL);
        this.fort = [(x + 7) * TILE, (mid + 0.5) * TILE];
      }
      if (this.kind === 'convoy') this.put(1, mid - 1, W - 2, 3, FLOOR);
      this.put(1, mid - 2, 5, 5, FLOOR);
      this.home = [3.5 * TILE, (mid + 0.5) * TILE];
      this.wear = Float32Array.from(this.tiles, (k) => TOUGH[k] || 0);
      this.spread();
    }
    block(i, j, w, h, rnd) {
      const kind = rnd(0, 5);
      if (kind === 0) this.put(i, j, w, h, HOUSE);
      else if (kind === 1) {
        this.put(i, j, w, h, HOUSE);
        this.put(i + 1, j + 1, w - 2, h - 2, RUBBLE);
        this.put(i + rnd(1, w - 2), j + (rnd(0, 1) ? 0 : h - 1), 1, 1, RUBBLE);
      } else if (kind === 2) {
        this.put(i, j, 2, h, BRICK);
        this.put(i, j + h - 2, w, 2, BRICK);
        this.put(i + w - 1, j, 1, 2, STEEL);
      } else if (kind === 3) {
        for (let k = 0; k < 9; k++) this.put(i + rnd(0, w - 1), j + rnd(0, h - 1), 1, 1, [BRICK, RUBBLE, BRICK, STEEL][k % 4]);
      } else if (kind === 4) {
        this.put(i, j, 2, 2, STEEL);
        this.put(i + w - 2, j + h - 2, 2, 2, STEEL);
        this.put(i + rnd(0, w - 1), j + 2, 1, 1, BARREL);
        this.put(i + w - 1, j, 1, 1, BARREL);
      } else {
        this.put(i, j + 2, w, 1, STEEL);
        this.put(i + rnd(0, w - 2), j, 2, 2, HOUSE);
        this.put(i + 1, j + 4, 2, 1, BRICK);
      }
    }
    damage(i, j, amount) {
      if (i < 1 || j < 1 || i >= this.W - 1 || j >= this.H - 1) return;
      const n = j * this.W + i,
        kind = this.tiles[n];
      if (!TOUGH[kind] || (this.wear[n] -= amount) > 0) return;
      this.tiles[n] = kind === BARREL ? FLOOR : RUBBLE;
      this.dirty = true;
      const x = (i + 0.5) * TILE,
        y = (j + 0.5) * TILE;
      this.emit('break', { x, y, kind });
      if (kind === BARREL) this.boom(x, y, 40, 34, -1);
    }

    // ---------- finding the way ----------
    // Tanks travel between tile corners: free if the four tiles around are free, which leaves room for any hull.
    spread() {
      const { W, H } = this;
      this.open = new Uint8Array((W + 1) * (H + 1));
      const ok = (i, j) => this.tiles[j * W + i] === FLOOR || this.tiles[j * W + i] === RUBBLE;
      for (let j = 1; j < H; j++) for (let i = 1; i < W; i++) this.open[j * (W + 1) + i] = ok(i, j) && ok(i - 1, j) && ok(i, j - 1) && ok(i - 1, j - 1) ? 1 : 0;
      this.dirty = false;
      this.fields?.clear();
    }
    node(x, y) {
      const w = this.W + 1;
      let best = -1,
        least = 1e9;
      const ci = Math.round(x / TILE),
        cj = Math.round(y / TILE);
      for (let j = cj - 2; j <= cj + 2; j++)
        for (let i = ci - 2; i <= ci + 2; i++) {
          if (i < 0 || j < 0 || i > this.W || j > this.H || !this.open[j * w + i]) continue;
          const d = (i * TILE - x) ** 2 + (j * TILE - y) ** 2;
          if (d < least) (least = d), (best = j * w + i);
        }
      return best;
    }
    // Steps to the target from everywhere, remembered for as long as the target stays near.
    field(target) {
      const goal = this.node(target.x, target.y);
      const old = this.fields.get(target);
      if (old && (old.goal === goal || this.t - old.t < 0.35)) return old.steps;
      const w = this.W + 1,
        steps = new Int16Array(this.open.length).fill(-1),
        queue = [goal];
      if (goal >= 0) steps[goal] = 0;
      for (let k = 0; goal >= 0 && k < queue.length; k++) {
        const n = queue[k];
        for (const m of [n - 1, n + 1, n - w, n + w]) if (this.open[m] && steps[m] < 0) (steps[m] = steps[n] + 1), queue.push(m);
      }
      this.fields.set(target, { goal, steps, t: this.t });
      return steps;
    }
    route(tank, target) {
      const steps = this.field(target),
        w = this.W + 1,
        n = this.node(tank.x, tank.y);
      if (n < 0 || steps[n] < 0) return Math.atan2(target.y - tank.y, target.x - tank.x);
      let best = n;
      for (const dj of [-1, 0, 1])
        for (const di of [-1, 0, 1]) {
          const m = n + dj * w + di;
          if (steps[m] < 0 || steps[m] === undefined) continue;
          if (di && dj && (steps[n + di] < 0 || steps[n + dj * w] < 0)) continue;
          if (steps[m] < steps[best]) best = m;
        }
      return Math.atan2(Math.floor(best / w) * TILE - tank.y, (best % w) * TILE - tank.x);
    }
    sees(a, b, wide = 0) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy) || 1,
        n = Math.ceil(d / 5);
      for (let k = 1; k < n; k++) {
        const x = a.x + (dx * k) / n,
          y = a.y + (dy * k) / n;
        if (this.solid(x, y)) return false;
        if (wide && (this.solid(x - (dy / d) * wide, y + (dx / d) * wide) || this.solid(x + (dy / d) * wide, y - (dx / d) * wide))) return false;
      }
      return true;
    }
    // A free place at least `far` from the player that can be driven to.
    place(far, right = false) {
      const steps = this.field(this.me || { x: this.home[0], y: this.home[1] }),
        w = this.W + 1,
        p = this.me;
      for (let k = 0; k < 400; k++) {
        const n = Math.floor(this.random() * steps.length),
          x = (n % w) * TILE,
          y = Math.floor(n / w) * TILE;
        const need = k > 200 ? far * 0.6 : far;
        if (steps[n] > 0 && Math.hypot(x - p.x, y - p.y) > need && (!right || x > this.W * TILE * 0.45)) return [x, y];
      }
      return [this.W * TILE - 40, this.home[1]];
    }

    // ---------- who comes ----------
    enlist() {
      const d = this.depth,
        a = this.act;
      const pool = [['scout', 3], ['gunner', 4], ...(d > 0 ? [['drone', 3]] : []), ...(d > 1 ? [['sniper', 2]] : []), ...(a > 0 ? [['mortar', 2], ['miner', 2]] : []), ...(a > 1 ? [['heavy', 3]] : [])];
      const total = pool.reduce((s, p) => s + p[1], 0);
      const crew = (budget) => {
        const list = [];
        while (budget >= 1) {
          let k = this.random() * total;
          const [name] = pool.find((p) => (k -= p[1]) < 0);
          if (types[name].cost > budget) continue;
          budget -= types[name].cost;
          list.push(name);
        }
        return list;
      };
      const size = 3.2 + d * 0.62;
      if (this.kind === 'boss') this.beacon(bosses[a], this.W * TILE * 0.72, this.H * TILE * 0.5);
      else if (this.kind === 'convoy') {
        this.waves = [0, 1, 2, 3].map(() => crew(size * 0.72));
        this.truck = this.add('truck', 1.5 * TILE + 40, this.home[1], 0);
        this.me.y -= 34;
        this.goal = { x: (this.W - 2) * TILE, y: this.home[1] };
      } else if (this.kind === 'fortress') {
        const [x, y] = this.fort;
        this.core = this.add('core', x, y);
        for (const [i, j] of [[-52, -56], [-52, 56], [44, 0], ...(a ? [[0, -60]] : []), ...(a > 1 ? [[0, 60]] : [])]) this.add('turret', x + i, y + j);
        this.waves = [crew(size * 0.6), crew(size * 0.6)];
      } else if (this.kind === 'elite') {
        this.waves = [[...crew(size * 0.55), 'elite'], crew(size * 0.8)];
      } else this.waves = Array.from({ length: d < 1 ? 2 : 3 }, () => crew(size));
      this.next = 1.2;
    }
    beacon(type, x, y, extra) {
      this.beacons.push({ type, x, y, t: 0, extra });
      this.emit('beacon', { x, y });
    }
    call(list) {
      for (const name of list) {
        const [x, y] = this.place(170, this.kind === 'fortress');
        if (name === 'elite') {
          const type = [['gunner', 'scout'], ['heavy', 'sniper'], ['heavy', 'mortar']][this.act][Math.floor(this.random() * 2)];
          this.beacon(type, x, y, ['swift', 'thorn', 'plated'][Math.floor(this.random() * 3)]);
        } else this.beacon(name, x, y);
      }
    }
    add(type, x, y, team = 1, elite) {
      const k = types[type],
        grow = team ? this.level.hp * (1 + this.depth * 0.065) * (elite ? 2.2 : 1) * (k.boss ? 1 / (1 + this.depth * 0.065) : 1) : 1;
      const t = { ...k, type, team, x, y, hull: team ? PI : 0, gun: team ? PI : 0, v: 0, kx: 0, ky: 0, hp: k.hp * grow, max: k.hp * grow, front: k.front ?? 1, rear: k.rear ?? 1, cool: 0.8 + this.random() * 1.2, windup: 0, side: this.random() < 0.5 ? -1 : 1, mood: 0, elite, state: 'go', clock: 2, plate: elite === 'plated' ? 1 : 0 };
      if (team) t.dmg = (k.dmg || 0) * this.level.dmg * (1 + this.depth * 0.03);
      if (elite === 'swift') (t.speed *= 1.45), (t.cool0 = 0.55);
      if (type === 'heart') t.sides = [-1, 1].map((s) => ({ s, hp: 120 * this.level.hp, max: 120 * this.level.hp, gun: PI, cool: 1 + s * 0.4, x, y }));
      this.tanks.push(t);
      if (k.boss) this.boss = t;
      return t;
    }

    // ---------- time ----------
    update(dt) {
      if (this.status !== 'play') return;
      this.t += dt;
      if (this.dirty) this.spread();
      this.player(dt);
      for (const t of this.tanks) if (t !== this.me && t.hp > 0) this.think(t, dt);
      this.crowd();
      for (let k = 0; k < 2; k++) this.fly(dt / 2);
      this.fall(dt);
      this.tread(dt);
      for (const b of this.beacons) if ((b.t += dt) >= SPAWN) this.emit('spawn', this.add(b.type, b.x, b.y, 1, b.extra));
      this.beacons = this.beacons.filter((b) => b.t < SPAWN);
      for (const t of this.tanks) if (t.fire > 0) (t.fire -= dt), this.wound(t, t.heat0 * dt, 'fire');
      this.tanks = this.tanks.filter((t) => t.hp > 0);
      this.collect(dt);
      this.judge(dt);
    }
    judge(dt) {
      if (this.me.hp <= 0) return;
      const foes = this.tanks.filter((t) => t.team && t.type !== 'core').length + this.beacons.length;
      if (this.waves.length && ((this.next -= dt) <= 0 || (foes <= 1 && this.t > 2 && this.kind !== 'convoy'))) {
        this.call(this.waves.shift());
        this.next = this.kind === 'convoy' ? 8 : this.kind === 'fortress' ? 14 : 17;
        this.emit('wave', this.waves.length);
      }
      let done = false;
      if (this.kind === 'convoy') {
        if (this.truck.hp > 0) done = this.truck.x > this.goal.x - 30;
        else {
          if (!this.lost) (this.lost = true), this.emit('truckdown');
          done = !foes && !this.waves.length;
        }
      } else if (this.kind === 'fortress') done = this.core.hp <= 0;
      else if (this.kind === 'boss') done = this.boss && this.boss.hp <= 0;
      else done = !this.waves.length && !foes;
      if (!done) return;
      this.status = 'clear';
      for (const b of this.bits) if (b.kind === 'scrap') this.scrap += b.n;
      for (const t of this.tanks) if (t.team) this.emit('boom', { x: t.x, y: t.y, r: 24 });
      this.tanks = this.tanks.filter((t) => !t.team);
      this.bits = [];
      this.shells = [];
      this.lobs = [];
      this.emit('clear');
    }

    // ---------- driving ----------
    // Goes toward (dx, dy). Backs away when that is opposite to the aim, so the thick front keeps facing the enemy.
    drive(t, dx, dy, dt, aim) {
      const push = Math.min(1, Math.hypot(dx, dy));
      let want = 0;
      if (push > 0.05) {
        const way = Math.atan2(dy, dx),
          back = aim !== undefined && Math.cos(way - aim) < -0.35;
        const off = turn((back ? way + PI : way) - t.hull);
        t.hull += clamp(off, -t.turn * dt, t.turn * dt);
        want = t.speed * push * Math.max(0, Math.cos(off)) ** 2 * (back ? -0.8 : 1);
      }
      if (this.at(t.x, t.y) === RUBBLE) want *= 0.72;
      t.v = toward(t.v, want, (want ? 170 : 260) * dt);
      const calm = Math.exp(-dt * 7);
      t.kx *= calm;
      t.ky *= calm;
      this.slide(t, (Math.cos(t.hull) * t.v + t.kx) * dt, (Math.sin(t.hull) * t.v + t.ky) * dt);
    }
    slide(t, dx, dy) {
      t.x += dx;
      t.y += dy;
      if (t.fly) {
        t.x = clamp(t.x, 20, this.W * TILE - 20);
        t.y = clamp(t.y, 20, this.H * TILE - 20);
        return false;
      }
      let hit = false;
      const r = t.r;
      for (let j = Math.floor((t.y - r) / TILE); j <= Math.floor((t.y + r) / TILE); j++)
        for (let i = Math.floor((t.x - r) / TILE); i <= Math.floor((t.x + r) / TILE); i++) {
          const kind = this.at(i * TILE + 1, j * TILE + 1);
          if (kind === FLOOR || kind === RUBBLE) continue;
          if (t.boss || (t === this.me && this.stats.ram && Math.abs(t.v) > 50)) {
            this.damage(i, j, t.boss ? 99 : 30 * this.stats.ram * (1 / 60) * 20);
            if (kind !== STEEL && t.boss) continue;
          }
          const px = clamp(t.x, i * TILE, (i + 1) * TILE),
            py = clamp(t.y, j * TILE, (j + 1) * TILE);
          const ox = t.x - px,
            oy = t.y - py,
            d = Math.hypot(ox, oy);
          if (d >= r) continue;
          hit = kind === STEEL ? 'steel' : hit || 'wall';
          if (d > 0.01) (t.x = px + (ox / d) * r), (t.y = py + (oy / d) * r);
          else t.x -= dx || 1;
        }
      return hit;
    }
    crowd() {
      const list = this.tanks;
      for (let a = 0; a < list.length; a++)
        for (let b = a + 1; b < list.length; b++) {
          const p = list[a],
            q = list[b];
          if (!!p.fly !== !!q.fly) continue;
          const dx = q.x - p.x,
            dy = q.y - p.y,
            d = Math.hypot(dx, dy) || 1,
            deep = p.r + q.r - d;
          if (deep <= 0) continue;
          const heavy = (t) => (t.still ? 1e4 : t.r * t.r * (t.type === 'truck' ? 6 : 1));
          const k = heavy(q) / (heavy(p) + heavy(q));
          this.slide(p, (-dx / d) * deep * k, (-dy / d) * deep * k);
          this.slide(q, (dx / d) * deep * (1 - k), (dy / d) * deep * (1 - k));
          const me = p === this.me ? p : null;
          if (me && q.team && this.stats.ram && Math.abs(me.v) > 45 && !((q.rammed || 0) > this.t)) {
            q.rammed = this.t + 0.6;
            q.kx += (dx / d) * 150;
            q.ky += (dy / d) * 150;
            this.wound(q, 24 * this.stats.ram, 'ram');
            this.emit('ram', q);
          }
        }
    }

    // ---------- the player ----------
    player(dt) {
      const p = this.me,
        s = this.stats,
        i = this.input,
        h = p.shield;
      h.t += dt;
      h.rest = Math.max(0, h.rest - dt);
      if (h.broken && (h.broken = Math.max(0, h.broken - dt)) === 0) h.energy = s.energy * 0.4;
      if (!i.shield) h.spent = false;
      if (i.shield && !h.on && !h.broken && !h.spent && !h.rest && h.energy > 12) {
        h.on = true;
        h.t = 0;
        h.energy -= 7;
        this.emit('raise');
      } else if (h.on && !i.shield && h.t > 0.12) (h.on = false), (h.rest = 0.22), (h.t = 0);
      if (h.on) {
        h.energy -= 24 * dt;
        if (h.energy <= 0) this.crack();
      } else if (!h.broken && h.t > 0.7) h.energy = Math.min(s.energy, h.energy + 19 * dt);
      p.gun += clamp(turn(i.aim - p.gun), -11 * dt, 11 * dt);
      this.drive(p, i.x * (h.on ? 0.7 : 1), i.y * (h.on ? 0.7 : 1), dt, i.aim);
      p.cool = Math.max(0, p.cool - dt);
      if (i.fire && !h.on && !p.cool && Math.abs(turn(i.aim - p.gun)) < 0.5) this.shoot();
      if (s.drones) {
        p.wing = (p.wing || 0) + dt;
        for (let k = 0; k < s.drones; k++) {
          const a = this.t * 1.7 + (k * TAU) / s.drones,
            w = { x: p.x + Math.cos(a) * 27, y: p.y + Math.sin(a) * 27 };
          if ((this.t + k * 0.45) % 0.95 < (this.t - dt + k * 0.45) % 0.95) {
            const foe = this.closest(w, 150);
            if (foe) this.shell(w.x, w.y, Math.atan2(foe.y - w.y, foe.x - w.x), 230, { team: 0, dmg: 7, r: 2, small: true, bounce: s.bounce - 1 }), this.emit('pew', w);
          }
        }
      }
      if (s.mines && (p.drop -= dt) <= 0) {
        p.drop = 4.2 / s.mines;
        this.mines.push({ x: p.x - Math.cos(p.hull) * 12, y: p.y - Math.sin(p.hull) * 12, team: 0, t: 0, dmg: 34 });
      }
    }
    closest(from, reach, skip) {
      let best = null;
      for (const t of this.tanks) {
        if (!t.team || t.hp <= 0 || skip?.includes(t)) continue;
        const d = Math.hypot(t.x - from.x, t.y - from.y);
        if (d < reach && this.sees(from, t)) (reach = d), (best = t);
      }
      return best;
    }
    shoot() {
      const p = this.me,
        s = this.stats;
      let dmg = s.dmg * [1, 1, 0.68, 0.55, 0.48][Math.min(4, s.count)];
      const full = s.charge && p.shield.energy >= s.energy - 1;
      if (full) (dmg *= 1 + 0.6 * s.charge), (p.shield.energy -= 16), (p.shield.t = 0);
      for (let k = 0; k < s.count; k++) {
        const o = k - (s.count - 1) / 2;
        this.muzzle(p, p.gun + o * 0.07, 16, o * 5, s.shell, { team: 0, dmg, r: 3, bounce: s.bounce, mine: true, hot: full });
      }
      p.cool = s.cool;
      p.kx -= Math.cos(p.gun) * 34;
      p.ky -= Math.sin(p.gun) * 34;
      this.emit('fire', p);
    }
    crack() {
      const h = this.me.shield;
      // it needs a fresh press, or a held button would raise the weak shield just to lose it again
      Object.assign(h, { on: false, energy: 0, broken: 2.6, t: 0, spent: true });
      this.emit('crack');
    }
    // What a raised shield does with a blow. Returns true if nothing gets through.
    guard(dmg) {
      const p = this.me,
        h = p.shield;
      if (!h.on) return false;
      if (h.t < this.stats.window) {
        h.energy = Math.min(this.stats.energy, h.energy + 22);
        this.reflects++;
        if (this.stats.wave) {
          this.emit('shock', p);
          for (const t of this.tanks) {
            const d = Math.hypot(t.x - p.x, t.y - p.y);
            if (t.team && d < 85) (t.kx += ((t.x - p.x) / d) * 190), (t.ky += ((t.y - p.y) / d) * 190), this.wound(t, 16 * this.stats.wave, 'shock');
          }
        }
        return 'perfect';
      }
      h.energy -= dmg * 1.1;
      this.emit('block', p);
      if (h.energy <= 0) this.crack();
      return true;
    }

    // ---------- shells ----------
    shell(x, y, a, speed, o) {
      const s = { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, team: 1, dmg: 10, r: 2.5, bounce: 0, life: 3.4, hits: [], ...o };
      this.shells.push(s);
      return s;
    }
    muzzle(t, a, ahead, side, speed, o) {
      let x = t.x - Math.sin(a) * side,
        y = t.y + Math.cos(a) * side;
      for (let k = 0; k < ahead; k += 2) {
        const nx = x + Math.cos(a) * 2,
          ny = y + Math.sin(a) * 2;
        if (this.solid(nx, ny) && !t.fly) break;
        x = nx;
        y = ny;
      }
      return this.shell(x, y, a, speed, o);
    }
    fly(dt) {
      for (const s of this.shells) {
        s.life -= dt;
        if (s.mine && this.stats.home) {
          const foe = this.closest(s, 90, s.hits);
          if (foe) {
            const v = Math.hypot(s.vx, s.vy),
              a = Math.atan2(s.vy, s.vx),
              b = a + clamp(turn(Math.atan2(foe.y - s.y, foe.x - s.x) - a), -2 * this.stats.home * dt, 2 * this.stats.home * dt);
            s.vx = Math.cos(b) * v;
            s.vy = Math.sin(b) * v;
          }
        }
        const nx = s.x + s.vx * dt,
          ny = s.y + s.vy * dt;
        if (!s.high && this.solid(nx, ny)) {
          this.strike(s, nx, ny);
          if (s.life <= 0) continue;
        } else (s.x = nx), (s.y = ny);
        if (s.high && (nx < 0 || ny < 0 || nx > this.W * TILE || ny > this.H * TILE)) s.life = 0;
        this.touch(s);
        for (const m of this.mines) if (m.team !== s.team && Math.hypot(m.x - s.x, m.y - s.y) < 7) (m.t = 99), (s.life = 0);
      }
      this.shells = this.shells.filter((s) => s.life > 0);
    }
    strike(s, nx, ny) {
      const kind = this.at(nx, ny);
      if (kind !== STEEL) {
        this.damage(Math.floor(nx / TILE), Math.floor(ny / TILE), s.dmg);
        this.emit('chip', s);
        return this.burst(s);
      }
      if (s.bounce <= 0) {
        this.emit('chip', s);
        return this.burst(s);
      }
      s.bounce--;
      const flat = this.solid(nx, s.y),
        tall = this.solid(s.x, ny);
      if (flat || !tall) s.vx *= -1;
      if (tall || !flat) s.vy *= -1;
      if (s.mine) s.dmg *= 1 + 0.4 * this.stats.heat;
      s.turned = (s.turned || 0) + 1;
      s.hits = [];
      this.emit('bounce', s);
    }
    burst(s) {
      s.life = 0;
      const r = s.mine ? this.stats.blast : s.blast;
      if (r) this.boom(s.x, s.y, r, s.dmg * 0.55, s.team);
    }
    touch(s) {
      const p = this.me;
      if (s.team && p.shield.on && p.hp > 0 && Math.hypot(s.x - p.x, s.y - p.y) < 21) {
        const how = this.guard(s.dmg);
        if (how === 'perfect') {
          // Thrown back along the player's own aim.
          const v = Math.max(260, Math.hypot(s.vx, s.vy) * 1.25);
          Object.assign(s, { team: 0, vx: Math.cos(p.gun) * v, vy: Math.sin(p.gun) * v, dmg: s.dmg * this.stats.mirror + 8, bounce: s.bounce + 1 + this.stats.bounce, mine: true, back: true, life: 3, hits: [], r: s.r + 1, high: false });
          this.emit('reflect', s);
        } else (s.life = 0), (s.blast = 0);
        return;
      }
      for (const t of this.tanks) {
        if (t.team === s.team || t.hp <= 0 || s.hits.includes(t)) continue;
        if (t.sides && this.sideHit(t, s)) return;
        if ((t.x - s.x) ** 2 + (t.y - s.y) ** 2 > (t.r + s.r) ** 2) continue;
        const along = Math.cos(Math.atan2(s.vy, s.vx) - t.hull); // 1: from behind, -1: head on
        if (t.plate > 0 && along < -0.2) {
          // Its own shield throws shells back.
          const v = Math.hypot(s.vx, s.vy);
          const a = Math.atan2(s.y - t.y, s.x - t.x);
          Object.assign(s, { team: t.team, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: Math.min(s.dmg, 9), mine: false, back: false, hits: [], x: t.x + Math.cos(a) * (t.r + 5), y: t.y + Math.sin(a) * (t.r + 5) });
          this.emit('plate', t);
          return;
        }
        let armour = 1,
          spot = '';
        if (along < -0.55) (armour = s.mine ? t.front + (1 - t.front) * Math.min(0.9, 0.5 * this.stats.pierce) : t.front), (spot = 'front');
        else if (along > 0.5) (armour = t.rear + (s.mine ? 0.5 * this.stats.aim : 0)), (spot = 'rear');
        if (t.stun > 0) armour = Math.max(armour, 1.2);
        const dmg = s.dmg * armour;
        t.kx += s.vx * 0.12;
        t.ky += s.vy * 0.12;
        this.emit('hit', { t, x: s.x, y: s.y, dmg, spot, s });
        if (s.mine) {
          if (this.stats.burn) (t.fire = 3), (t.heat0 = 5 * this.stats.burn);
          this.leap(s, t, dmg);
        }
        this.wound(t, dmg, s.back ? 'reflect' : 'shell');
        s.hits.push(t);
        if (s.mine && s.hits.length <= this.stats.pierce) continue;
        this.burst(s);
        return;
      }
    }
    // Lightning goes on from the struck tank.
    leap(s, from, dmg) {
      const done = [from];
      let at = from;
      for (let k = 0; k < this.stats.chain; k++) {
        const next = this.closest(at, 95, done);
        if (!next) return;
        this.emit('arc', { a: at, b: next });
        this.wound(next, Math.max(5, dmg * 0.4), 'arc');
        done.push((at = next));
      }
    }
    sideHit(t, s) {
      for (const g of t.sides)
        if (g.hp > 0 && Math.hypot(g.x - s.x, g.y - s.y) < 11) {
          g.hp -= s.dmg;
          this.emit('hit', { t, x: s.x, y: s.y, dmg: s.dmg, spot: '', s });
          this.burst(s);
          if (g.hp <= 0) this.emit('boom', { x: g.x, y: g.y, r: 30 }), this.wound(t, 90, 'part');
          return true;
        }
      return false;
    }
    boom(x, y, r, dmg, team) {
      if (team <= 0) (r *= this.stats.boom), (dmg *= this.stats.boom);
      this.emit('boom', { x, y, r });
      for (const t of this.tanks) {
        if (t.team === team || t.hp <= 0) continue;
        const d = Math.hypot(t.x - x, t.y - y) - t.r;
        if (d > r) continue;
        const hurt = dmg * (d < r * 0.5 ? 1 : 0.6) * (t === this.me && team < 0 ? 0.5 : 1);
        if (t === this.me && this.guard(hurt)) continue;
        t.kx += ((t.x - x) / (d + t.r || 1)) * 120;
        t.ky += ((t.y - y) / (d + t.r || 1)) * 120;
        this.wound(t, hurt, 'boom');
      }
      for (let j = Math.floor((y - r) / TILE); j <= Math.floor((y + r) / TILE); j++)
        for (let i = Math.floor((x - r) / TILE); i <= Math.floor((x + r) / TILE); i++) if (Math.hypot((i + 0.5) * TILE - x, (j + 0.5) * TILE - y) < r + 4) this.damage(i, j, dmg * 1.1);
    }
    wound(t, dmg, why) {
      if (t.hp <= 0 || dmg <= 0) return;
      t.hp -= dmg;
      if (t === this.me) {
        this.emit('hurt', dmg);
        if (t.hp <= 0) (this.status = 'over'), (this.killer = why), this.emit('over');
        return;
      }
      if (t.hp > 0) return;
      this.emit('die', t);
      if (!t.team) return;
      this.kills++;
      for (let n = Math.round(t.scrap * (t.elite ? 3 : 1)); n > 0; n -= 3) this.bits.push({ kind: 'scrap', n: Math.min(3, n), x: t.x, y: t.y, vx: (this.random() - 0.5) * 120, vy: (this.random() - 0.5) * 120 });
      if (this.random() < (t.elite ? 1 : 0.1)) this.bits.push({ kind: 'kit', x: t.x, y: t.y, vx: 0, vy: 0 });
      if (this.stats.heal) this.mend(2.5 * this.stats.heal);
      if (t.elite === 'thorn') for (let k = 0; k < 12; k++) this.shell(t.x, t.y, (k * TAU) / 12, 120, { dmg: 9 });
    }
    mend(n) {
      const p = this.me;
      if (p.hp < p.max) (p.hp = Math.min(p.max, p.hp + n)), this.emit('mend', n);
    }

    // ---------- lobbed bombs, mines and scrap ----------
    lob(x, y, tx, ty, time, r, dmg) {
      this.lobs.push({ x, y, tx, ty, t: 0, time, r, dmg });
    }
    fall(dt) {
      for (const l of this.lobs) if ((l.t += dt) >= l.time) this.boom(l.tx, l.ty, l.r, l.dmg, 1);
      this.lobs = this.lobs.filter((l) => l.t < l.time);
    }
    tread(dt) {
      for (const m of this.mines) {
        m.t += dt;
        if (m.t > 0.8 && m.t < 90 && this.tanks.some((t) => t.team !== m.team && !t.fly && Math.hypot(t.x - m.x, t.y - m.y) < t.r + 5)) m.t = 99;
        if (m.t >= 99) this.boom(m.x, m.y, 26, m.dmg, m.team);
      }
      this.mines = this.mines.filter((m) => m.t < 60);
    }
    collect(dt) {
      const p = this.me;
      this.bits = this.bits.filter((b) => {
        const dx = p.x - b.x,
          dy = p.y - b.y,
          d = Math.hypot(dx, dy),
          calm = Math.exp(-dt * 4);
        b.vx *= calm;
        b.vy *= calm;
        if (d < 75) (b.vx += (dx / d) * 900 * dt), (b.vy += (dy / d) * 900 * dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (d > 15) return true;
        if (b.kind === 'kit') this.mend(16);
        else this.scrap += b.n;
        this.emit(b.kind === 'kit' ? 'kit' : 'scrap', b);
        return false;
      });
    }

    // ---------- the other side ----------
    think(t, dt) {
      if (t.type === 'core') return;
      if (t.type === 'truck') {
        const a = this.route(t, this.goal);
        return this.drive(t, Math.cos(a), Math.sin(a), dt);
      }
      if (t.boss) return this[t.type](t, dt);
      const p = this.me,
        w = this.truck;
      const aimAt = w && w.hp > 0 && Math.hypot(w.x - t.x, w.y - t.y) < Math.hypot(p.x - t.x, p.y - t.y) ? w : p;
      const dx = aimAt.x - t.x,
        dy = aimAt.y - t.y,
        d = Math.hypot(dx, dy) || 1,
        sees = t.fly || this.sees(t, aimAt),
        clear = t.fly || (sees && this.sees(t, aimAt, 3));
      const a = Math.atan2(dy, dx);
      if ((t.mood -= dt) <= 0) (t.mood = 1.2 + this.random() * 1.8), (t.side = this.random() < 0.5 ? -1 : 1);
      if (t.elite === 'plated') t.plate = this.t % 5 < 3.2 ? 1 : 0;
      // movement
      if (!t.still && t.windup <= 0) {
        if (t.type === 'miner') {
          const away = d < t.gap ? a + PI + t.side * 0.9 : sees ? a + t.side * 1.4 : this.route(t, aimAt);
          this.steer(t, away, dt);
          if ((t.cool -= dt) <= 0) {
            t.cool = 2.3;
            if (this.mines.filter((m) => m.team).length < 14) this.mines.push({ x: t.x, y: t.y, team: 1, t: 0, dmg: 20 * this.level.dmg }), this.emit('mine', t);
          }
        } else if (t.fly) {
          const go = d > t.gap ? a + t.side * 0.5 : a + PI * 0.5 * t.side;
          this.drive(t, Math.cos(go), Math.sin(go), dt);
        } else if (!sees || d > t.gap * 1.25) this.steer(t, this.route(t, aimAt), dt, a);
        else if (d < t.gap * 0.6) this.steer(t, a + PI, dt, a);
        else this.steer(t, a + t.side * (t.type === 'scout' ? 1.25 : 1.57), dt, t.type === 'scout' ? undefined : a);
      } else if (!t.still) this.drive(t, 0, 0, dt);
      if (t.type === 'miner') return void (t.gun = t.hull);
      // gun
      const lead = t.shell ? Math.min(0.5, d / t.shell) * 0.55 : 0;
      const at = Math.atan2(dy + Math.sin(aimAt.hull) * aimAt.v * lead, dx + Math.cos(aimAt.hull) * aimAt.v * lead);
      const locked = t.type === 'sniper' && t.windup > 0 && t.windup < 0.28;
      if (!locked) t.gun += clamp(turn(at - t.gun), -(t.type === 'sniper' ? 2 : 3.6) * dt, (t.type === 'sniper' ? 2 : 3.6) * dt);
      t.cool -= dt;
      if (t.windup > 0) {
        if ((t.windup -= dt) <= 0) this.enemyFire(t, aimAt, d);
      } else if (t.cool <= 0 && t.type === 'mortar' ? d < 270 : t.cool <= 0 && clear && d < 260 && Math.abs(turn(at - t.gun)) < 0.12) {
        t.windup = t.wind;
        this.emit('aim', t);
      }
    }
    // Drives along an angle, sliding aside when a wall is right ahead.
    steer(t, a, dt, aim) {
      for (const o of [0, 0.6 * t.side, -0.6 * t.side, 1.2 * t.side, -1.2 * t.side]) {
        const x = t.x + Math.cos(a + o) * (t.r + 9),
          y = t.y + Math.sin(a + o) * (t.r + 9);
        if (!this.solid(x, y)) {
          if (o && Math.abs(o) > 1) t.mood = 0.5;
          return this.drive(t, Math.cos(a + o), Math.sin(a + o), dt, aim);
        }
      }
      t.side *= -1;
      this.drive(t, Math.cos(a), Math.sin(a), dt, aim);
    }
    enemyFire(t, target, d) {
      const pace = this.level.fire * (t.cool0 || 1) * (0.85 + this.random() * 0.3);
      if (t.type === 'mortar') {
        const time = 1.25,
          s = this.random() * 0.5;
        this.lob(t.x, t.y, target.x + Math.cos(target.hull) * target.v * s, target.y + Math.sin(target.hull) * target.v * s, time, 27, t.dmg);
        t.cool = types.mortar.cool * pace;
      } else {
        this.muzzle(t, t.gun, t.r + 5, 0, t.shell, { dmg: t.dmg, bounce: t.bounce || 0, high: t.fly, blast: t.blast, r: t.type === 'heavy' ? 4 : 2.5, long: t.type === 'sniper' });
        t.kx -= Math.cos(t.gun) * 25;
        t.ky -= Math.sin(t.gun) * 25;
        t.shots = (t.shots || 0) + 1;
        t.cool = t.burst && t.shots % t.burst ? 0.16 : types[t.type].cool * pace;
      }
      this.emit('foefire', t);
    }
    ring(t, n, speed, shift = 0, gap = -1) {
      for (let k = 0; k < n; k++) {
        if (gap >= 0 && (k - gap + n) % n < 3) continue;
        this.shell(t.x, t.y, shift + (k * TAU) / n, speed, { dmg: t.dmg, high: t.fly, r: 3 });
      }
      this.emit('foefire', t);
    }

    // Bulldozer: its blade stops everything. Make it ram steel, then shoot its back.
    dozer(t, dt) {
      const p = this.me,
        a = Math.atan2(p.y - t.y, p.x - t.x),
        angry = t.hp < t.max / 2;
      t.clock -= dt;
      t.stun = Math.max(0, (t.stun || 0) - dt);
      t.gun += clamp(turn(a - t.gun), -3 * dt, 3 * dt);
      if (t.state === 'go') {
        this.drive(t, Math.cos(a), Math.sin(a), dt);
        if ((t.cool -= dt) <= 0) {
          t.cool = angry ? 1.5 : 2;
          for (const o of angry ? [-0.3, 0, 0.3] : [-0.12, 0.12]) this.muzzle(t, t.gun + o, 20, 0, 150, { dmg: t.dmg, bounce: 1 });
          this.emit('foefire', t);
        }
        if (t.clock <= 0 && Math.abs(turn(a - t.hull)) < 0.2) (t.state = 'warn'), (t.clock = 0.75), this.emit('charge', t);
      } else if (t.state === 'warn') {
        t.v = 0;
        t.hull += clamp(turn(a - t.hull), -1.1 * dt, 1.1 * dt);
        if (t.clock <= 0) (t.state = 'charge'), (t.clock = 2.6);
      } else if (t.state === 'charge') {
        t.v = Math.min(270, t.v + 600 * dt);
        const hit = this.slide(t, Math.cos(t.hull) * t.v * dt, Math.sin(t.hull) * t.v * dt);
        if (angry && (t.lay = (t.lay || 0) - dt) <= 0) (t.lay = 0.28), this.mines.push({ x: t.x - Math.cos(t.hull) * 22, y: t.y - Math.sin(t.hull) * 22, team: 1, t: 0, dmg: 16 * this.level.dmg });
        if (Math.hypot(p.x - t.x, p.y - t.y) < t.r + p.r + 3 && !(t.bump > this.t)) {
          t.bump = this.t + 1;
          p.kx += Math.cos(a) * 300;
          p.ky += Math.sin(a) * 300;
          if (!this.guard(24)) this.wound(p, 24 * this.level.dmg, 'ram');
          this.emit('ram', p);
        }
        if (hit === 'steel' && t.v > 120) {
          Object.assign(t, { state: 'stun', clock: 2.6, stun: 2.6, v: 0 });
          this.emit('stun', t);
          if (angry) this.call(['scout']);
        } else if (t.clock <= 0) (t.state = 'go'), (t.clock = 2);
      } else if (t.clock <= 0) (t.state = 'go'), (t.clock = angry ? 1.6 : 2.4);
    }
    // Wasp queen: flies over everything. Rings to slip through, fans to reflect, broods and bombing runs.
    queen(t, dt) {
      const p = this.me,
        a = Math.atan2(p.y - t.y, p.x - t.x),
        d = Math.hypot(p.x - t.x, p.y - t.y),
        angry = t.hp < t.max * 0.5;
      t.clock -= dt;
      t.gun = a;
      if (t.state === 'dive') {
        t.x += Math.cos(t.way) * 190 * dt;
        t.y += Math.sin(t.way) * 190 * dt;
        t.hull = t.way;
        this.slide(t, 0, 0);
        if ((t.lay -= dt) <= 0) (t.lay = 0.17), this.lob(t.x, t.y, t.x, t.y, 0.95, 24, t.dmg * 1.5);
        if (t.clock <= 0) (t.state = 'go'), (t.clock = 1.4);
        return;
      }
      const go = d > 130 ? a : d < 90 ? a + PI : a + PI * 0.5 * t.side;
      t.hull += clamp(turn(a - t.hull), -2 * dt, 2 * dt);
      t.vx = (t.vx || 0) + (Math.cos(go) * t.speed - (t.vx || 0)) * dt * 2;
      t.vy = (t.vy || 0) + (Math.sin(go) * t.speed - (t.vy || 0)) * dt * 2;
      this.slide(t, t.vx * dt, t.vy * dt);
      if (t.volley > 0 && (t.beat -= dt) <= 0) {
        t.beat = 0.34;
        t.volley--;
        for (const o of angry ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.25, 0, 0.25]) this.shell(t.x, t.y, a + o, 150, { dmg: t.dmg, high: true });
        this.emit('foefire', t);
      }
      if (t.clock > 0) return;
      t.side *= -1;
      t.turnNo = (t.turnNo || 0) + 1;
      const act = ['ring', 'fan', 'brood', 'ring', 'dive'][t.turnNo % 5];
      t.clock = angry ? 2 : 2.6;
      if (act === 'ring') this.ring(t, angry ? 22 : 17, 88, this.random(), Math.floor(this.random() * 17));
      else if (act === 'fan') (t.volley = 3), (t.beat = 0.3), this.emit('aim', t);
      else if (act === 'brood') {
        const n = this.tanks.filter((o) => o.type === 'drone').length;
        for (let k = n; k < (angry ? 4 : 3); k++) this.emit('spawn', this.add('drone', t.x + (k - 1) * 20, t.y + 14));
      } else Object.assign(t, { state: 'dive', way: a, clock: 1.5, lay: 0.1 }), this.emit('charge', t);
    }
    // Steel heart: side guns first, then the back. In front it carries the same shield as the player.
    heart(t, dt) {
      const p = this.me,
        a = Math.atan2(p.y - t.y, p.x - t.x),
        bare = t.sides.every((g) => g.hp <= 0),
        angry = t.hp < t.max * 0.45;
      t.plate = this.t % 7 < (angry ? 2.6 : 3.2) ? 1 : 0;
      this.drive(t, Math.cos(a), Math.sin(a), dt * (angry ? 1.5 : 1));
      t.gun += clamp(turn(a - t.gun), -1.8 * dt, 1.8 * dt);
      for (const g of t.sides) {
        const c = Math.cos(t.hull),
          s = Math.sin(t.hull);
        g.x = t.x - s * 23 * g.s - c * 8;
        g.y = t.y + c * 23 * g.s - s * 8;
        if (g.hp <= 0) continue;
        g.gun = Math.atan2(p.y - g.y, p.x - g.x);
        if ((g.cool -= dt) <= 0) {
          g.shots = (g.shots || 0) + 1;
          g.cool = g.shots % 3 ? 0.24 : 2.6;
          this.shell(g.x, g.y, g.gun, 140, { dmg: 6 * this.level.dmg });
          this.emit('foefire', g);
        }
      }
      if (t.windup > 0) {
        if ((t.windup -= dt) <= 0) this.muzzle(t, t.gun, 32, 0, 200, { dmg: t.dmg, blast: 26, r: 5, bounce: 1 }), this.emit('foefire', t);
      } else if ((t.cool -= dt) <= 0) (t.cool = bare ? 2.5 : 3.4), (t.windup = 0.6), this.emit('aim', t);
      if ((t.clock -= dt) > 0) return;
      t.clock = angry ? 3.2 : 4.4;
      t.turnNo = (t.turnNo || 0) + 1;
      if (t.turnNo % 2) for (let k = 0; k < (angry ? 6 : 4); k++) this.lob(t.x, t.y, p.x + (this.random() - 0.5) * 130, p.y + (this.random() - 0.5) * 130, 1.2 + k * 0.12, 25, t.dmg * 0.9);
      else if (bare) this.ring(t, 18, 95, this.random(), Math.floor(this.random() * 18));
      else if (this.tanks.filter((o) => o.team).length < 3) this.call(['scout', 'drone']);
    }

    // The bouncing line of a shot fired now.
    sight(length) {
      const p = this.me,
        list = [[p.x, p.y]];
      let { x, y } = p,
        vx = Math.cos(p.gun) * 4,
        vy = Math.sin(p.gun) * 4,
        left = this.stats.bounce;
      for (let k = 0; k < length / 4; k++) {
        const nx = x + vx,
          ny = y + vy;
        if (this.solid(nx, ny)) {
          list.push([x, y]);
          if (this.at(nx, ny) !== STEEL || left-- <= 0) return list;
          const flat = this.solid(nx, y),
            tall = this.solid(x, ny);
          if (flat || !tall) vx *= -1;
          if (tall || !flat) vy *= -1;
        } else (x = nx), (y = ny);
      }
      list.push([x, y]);
      return list;
    }
  }

  const api = { Battle, types, bosses, modes, START, TILE, FLOOR, STEEL, BRICK, HOUSE, RUBBLE, BARREL, SPAWN, turn };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Tank = api;
})();
