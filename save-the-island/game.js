'use strict';
// The rules of a battle. No DOM here: the page and the tests both drive it through `input`.
(() => {
  const { foes, stops, BOATS } = typeof module === 'object' ? require('./foes.js') : window.SeaFoes;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const GRAVITY = 120,
    POWER = 206, // speed of a ball leaving the gun
    SINK = 3.6, // rooms full of water that pull the ship under
    DEPTH = 9, // how far one full room pushes it down
    REACH = 9;

  // ---------- the ship, cut open ----------
  // Levels: 0 open deck, 1 gun deck, 2 hold. Rooms 0-5 can flood; 6-8 are stretches of the open deck.
  const FLOOR = [-30, -6, 18];
  const LADDERS = [-33, 33];
  const rooms = [
    { id: 'galley', name: '식당', level: 1, x0: -84, x1: -28 },
    { id: 'powder', name: '화약고', level: 1, x0: -28, x1: 28 },
    { id: 'guns', name: '포실', level: 1, x0: 28, x1: 84 },
    { id: 'wood', name: '목재 창고', level: 2, x0: -72, x1: -28 },
    { id: 'pump', name: '펌프실', level: 2, x0: -28, x1: 28 },
    { id: 'shot', name: '탄약 창고', level: 2, x0: 28, x1: 72 },
    { id: 'stern', name: '뒤 갑판', level: 0, x0: -88, x1: -28 },
    { id: 'middle', name: '가운데 갑판', level: 0, x0: -28, x1: 28 },
    { id: 'bow', name: '앞 갑판', level: 0, x0: 28, x1: 88 },
  ];
  const middle = (r) => (r.x0 + r.x1) / 2;
  const zoneAt = (level, x) => rooms.findIndex((r) => r.level === level && x >= r.x0 && x <= r.x1);
  const HELM = { level: 0, x: -76 },
    PUMP = { level: 2, x: 0 },
    ROPE = { level: 0, x: 80 };
  const GUNS = [
    { level: 1, x: 62, mx: 88, my: -15, low: -0.12, high: 0.72 },
    { level: 0, x: 54, mx: 70, my: -39, low: -0.05, high: 1.25 },
    { level: 0, x: -52, mx: -38, my: -41, low: 0.12, high: 1.25 },
  ];

  const shots = {
    ball: { name: '쇠공', hull: 11, sail: 3, crew: 4 },
    chain: { name: '사슬', hull: 3, sail: 30, crew: 3, stock: 4 },
    grape: { name: '산탄', hull: 1.4, sail: 1, crew: 5, stock: 4, pellets: 6 },
    fire: { name: '불꽃', hull: 4, sail: 8, crew: 4, stock: 3 },
  };
  const KINDS = Object.keys(shots);

  const refits = {
    plate: { name: '철판 선체', text: '싸움마다 적의 포탄을 2번 튕겨 냅니다', most: 2 },
    bore: { name: '굵은 대포', text: '쇠공의 위력이 35% 세집니다', most: 2 },
    stern: { name: '뒤 갑판 대포', text: '대포가 한 문 늘어납니다', most: 1 },
    pump: { name: '쌍둥이 펌프', text: '물을 70% 빨리 퍼냅니다', most: 1 },
    sails: { name: '붉은 새 돛', text: '급선회를 더 자주 할 수 있습니다', most: 1 },
    lamp: { name: '돛대 등불', text: '포물선이 끝까지 보이고 안개를 비춥니다', most: 1 },
    walls: { name: '물막이 문', text: '물이 옆방으로 잘 번지지 않습니다', most: 1 },
    crate: { name: '특수탄 상자', text: '사슬·산탄·불꽃을 3발씩 더 싣습니다', most: 2 },
    drill: { name: '뱃노래', text: '선원들이 45% 빨리 일합니다', most: 1 },
    quick: { name: '빠른 장전대', text: '장전이 30% 빨라집니다', most: 2 },
  };
  const levels = {
    easy: { slow: 1.35, leak: 0.62, hit: 1.25, arc: 1 },
    normal: { slow: 1, leak: 1, hit: 1, arc: 0.6 },
    endless: { slow: 1, leak: 1, hit: 1, arc: 0.6 },
  };

  // Where a ball fired with elevation `e` is when it has gone `dx` sideways.
  function fall(e, dx, wind) {
    const v = Math.cos(e) * POWER,
      q = v * v + 2 * wind * dx;
    if (q < 0) return Infinity;
    const t = Math.abs(wind) < 0.01 ? dx / v : (-v + Math.sqrt(q)) / wind;
    return t < 0 ? Infinity : -Math.sin(e) * POWER * t + (GRAVITY * t * t) / 2;
  }
  // The flatter elevation that passes through a point, or the best one there is.
  function solve(dx, dy, wind) {
    if (dx < 4) return dy < 0 ? 1.2 : 0;
    let best = 0.75,
      off = Infinity;
    for (let e = -0.35; e < 1.35; e += 0.02) {
      const d = fall(e, dx, wind) - dy;
      if (d <= 0) {
        let a = e - 0.02,
          b = e;
        for (let i = 0; i < 12; i++) {
          const m = (a + b) / 2;
          if (fall(m, dx, wind) > dy) a = m;
          else b = m;
        }
        return b;
      }
      if (d < off) (off = d), (best = e);
    }
    return best;
  }

  class Battle {
    constructor({ stop = stops[0], mode = 'normal', fit = {}, mates = [{}, {}], scale = 1, help = false }, emit = () => {}, random = Math.random) {
      Object.assign(this, { stop, mode, fit, emit, random, help, level: levels[mode], scale });
      this.t = 0;
      this.status = 'play'; // play | clear | over
      this.input = { x: 0, y: 0, act: false, press: false, at: null };
      this.ship = { x: 0, y: 0, vy: 0, a: 0, va: 0 };
      this.water = [0, 0, 0, 0, 0, 0];
      this.fire = Array(9).fill(0);
      this.holes = [];
      this.plates = (fit.plate || 0) * 2;
      this.guns = GUNS.filter((_, i) => i < 2 || fit.stern).map((g) => ({ ...g, load: 0, aim: 0.36, kick: 0 }));
      this.kind = 'ball';
      this.stock = Object.fromEntries(KINDS.map((k) => [k, shots[k].stock ? shots[k].stock + 3 * (fit.crate || 0) : Infinity]));
      const man = (who, level, x, o) => ({ who, level, x, y: FLOOR[level], climb: null, stun: 0, face: 1, walk: 0, work: '', cool: 0, ...o });
      this.me = man('me', 0, 20);
      this.mates = mates.map((m, i) => man('mate', i ? 2 : 1, i ? -14 : 14, { n: i, job: i ? 'fix' : 'gun', skill: m.skill }));
      this.pirates = [];
      this.arms = [];
      this.shots = [];
      this.dodge = this.rest = 0; // seconds left of a sharp turn, and until the next one
      this.boom = 0; // how long the powder has been burning
      this.ink = 0;
      this.boat = stop.boat ? { x: 420, state: 'wait', t: 0, pull: 0 } : null;
      this.wind = stop.wind;
      this.score = { shots: 0, hits: 0, fixed: 0 };
      this.beacon = 12;
      this.foes = stop.foe.map((id, n) => this.enemy(id, n));
    }
    enemy(id, n) {
      const d = foes[id],
        s = this.scale;
      const f = { state: 'cruise', ...d, id, n, d, t: 0, hurt: 0, x: d.home + (n ? 84 : 0) + (d.fog || d.beast ? 0 : 130), y: 0, a: 0, burn: 0, round: 0, max: d.hull * s, hull: d.hull * s, sail: d.sail, crew: d.crew, sinking: 0 };
      f.home += n * 84;
      f.guns = d.guns.map(([x, y], i) => ({ x, y, n: i, wait: 4.5 + i * 2.6 + n * 2.2, mark: null, open: 0 }));
      return f;
    }

    // ---------- places ----------
    sea(x) {
      const w = this.stop.wave;
      return w * (0.65 * Math.sin(x * 0.028 + this.t * 1.15) + 0.35 * Math.sin(x * 0.047 - this.t * 0.8));
    }
    // A point on a ship, in the world.
    out(o, x, y) {
      const c = Math.cos(o.a),
        s = Math.sin(o.a);
      return { x: o.x + x * c - y * s, y: o.y + x * s + y * c };
    }
    into(o, x, y) {
      const c = Math.cos(o.a),
        s = Math.sin(o.a);
      x -= o.x;
      y -= o.y;
      return { x: x * c + y * s, y: y * c - x * s };
    }
    get load() {
      return this.water.reduce((a, b) => a + b, 0);
    }
    float(o, extra, lean, dt) {
      const y = this.sea(o.x) + extra,
        a = ((this.sea(o.x + 50) - this.sea(o.x - 50)) / 100) * 0.9 + lean;
      o.vy = (o.vy || 0) + ((y - o.y) * 9 - (o.vy || 0) * 4) * dt;
      o.va = (o.va || 0) + ((a - o.a) * 8 - (o.va || 0) * 3.4) * dt;
      o.y += o.vy * dt;
      o.a += o.va * dt;
    }

    update(dt) {
      this.t += dt;
      this.buoyancy(dt);
      if (this.status !== 'play') return this.fly(dt);
      this.burn(dt);
      this.crew(dt);
      this.player(dt);
      for (const g of this.guns) g.kick = Math.max(0, g.kick - dt * 3);
      this.dodge = Math.max(0, this.dodge - dt);
      this.rest = Math.max(0, this.rest - dt);
      this.ink = Math.max(0, this.ink - dt);
      this.enemies(dt);
      this.fly(dt);
      this.hands(dt);
      if (this.boat) this.lifeboat(dt);
      this.input.press = false;
      if (this.load >= SINK) {
        this.status = 'over';
        this.emit('over');
      } else if (this.foes.every((f) => f.gone) && !this.pirates.length && !(this.boat && this.boat.state !== 'done' && this.boat.state !== 'lost')) {
        this.status = 'clear';
        this.emit('clear');
      }
    }

    // ---------- water, weight and fire ----------
    depth(h) {
      const p = this.out(this.ship, h.x, h.y);
      return p.y - this.sea(p.x);
    }
    buoyancy(dt) {
      const w = this.water,
        gone = this.status === 'over';
      let lean = 0;
      w.forEach((v, i) => (lean += v * middle(rooms[i]) * 0.0021));
      for (const a of this.arms) if (a.t > 0.6) lean += a.x * 0.0009;
      this.float(this.ship, (gone ? 60 : this.load * DEPTH) + this.arms.length * 1.6, lean, dt * (gone ? 0.35 : 1));
      if (gone) return;
      const seal = this.fit.walls ? 0.2 : 1;
      for (const h of this.holes) {
        const d = this.depth(h);
        h.wet = h.zone < 6 && d > 0;
        if (!h.wet) continue;
        const into = w[h.zone] >= 1 && h.zone > 2 ? h.zone - 3 : h.zone;
        w[into] = Math.min(1, w[into] + 0.024 * Math.sqrt(d) * this.level.leak * dt);
      }
      for (let i = 0; i < 3; i++) {
        const q = Math.min(w[i], 0.14 * dt, 1 - w[i + 3]);
        w[i] -= q;
        w[i + 3] += q;
      }
      for (const [a, b] of [[3, 4], [4, 5], [0, 1], [1, 2]]) {
        // water runs towards the lower end
        const q = clamp((w[a] - w[b] + this.ship.a * 1.6 * (w[a] + w[b] > 0.02 ? 1 : 0)) * 0.12 * seal * dt, -w[b], w[a]);
        const k = q > 0 ? Math.min(q, 1 - w[b]) : -Math.min(-q, 1 - w[a]);
        w[a] -= k;
        w[b] += k;
      }
    }
    burn(dt) {
      this.fire.forEach((v, i) => {
        if (!v) return;
        if (i < 6 && this.water[i] > 0.3) return (this.fire[i] = 0), this.emit('hiss', i);
        this.fire[i] = Math.min(1, v + 0.075 * this.level.leak * dt);
        if (v >= 1 && this.random() < dt * 0.11) {
          const near = [[1, 6], [0, 2, 7], [1, 8], [0], [1], [2], [0, 7], [6, 8], [2, 7]][i].filter((n) => !this.fire[n]);
          if (near.length) this.fire[near[Math.floor(this.random() * near.length)]] = 0.2;
          else if (i < 6) this.breach(i);
        }
      });
      if (this.fire[1] >= 0.55) {
        if (!this.boom) this.emit('warn', 'powder');
        this.boom += dt;
        if (this.boom > 8) {
          this.boom = 0;
          this.fire[1] = 0;
          for (const z of [1, 4, 2]) this.breach(z);
          this.knock(1, 0, 60);
          this.emit('blast', { x: 0, y: -14 });
        }
      } else this.boom = 0;
    }
    breach(zone, x) {
      const r = rooms[zone];
      if (zone > 5) {
        // On deck a shot wrecks what stands there.
        const at = zone === 6 ? HELM.x : zone === 8 ? GUNS[1].x : null;
        if (at !== null && !this.holes.some((h) => h.zone === zone)) this.holes.push({ zone, x: at, y: FLOOR[0] - 8, fix: 0 });
        return;
      }
      if (this.holes.filter((h) => h.zone === zone).length >= 3) return;
      const busy = [...(zone === 2 ? [62] : zone === 4 ? [0] : []), ...LADDERS, ...this.holes.filter((h) => h.zone === zone).map((h) => h.x)];
      const free = [];
      for (let q = r.x0 + 8; q <= r.x1 - 8; q += 2) if (busy.every((b) => Math.abs(b - q) > 10)) free.push(q);
      if (!free.length) return;
      x = x === undefined ? free[Math.floor(this.random() * free.length)] : free.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
      const h = { zone, x, y: FLOOR[r.level] - 9, fix: 0 };
      this.holes.push(h);
      this.emit('hole', h);
    }
    knock(zone, x, wide) {
      const { level } = rooms[zone];
      for (const p of [this.me, ...this.mates]) if (p.level === level && Math.abs(p.x - x) < wide && !p.safe) (p.stun = p === this.me ? 0.8 : 2), (p.safe = 2.5), (p.climb = null), (p.y = FLOOR[p.level]), this.emit('stun', p);
    }
    // A shot lands on our ship.
    struck(zone, x, kind) {
      const p = this.out(this.ship, x, FLOOR[rooms[zone].level] - 9);
      if (this.plates > 0 && zone < 6) return this.plates--, this.emit('clang', p);
      this.emit('struck', p);
      this.ship.va += 0.0016 * x;
      this.ship.vy += 9;
      this.breach(zone, x);
      if (kind === 'fire' && !(this.water[zone] > 0.3)) this.fire[zone] = Math.max(this.fire[zone], 0.3);
      this.knock(zone, x, 15);
    }
    rammed(f, holes, men) {
      for (let i = 0; i < holes; i++) this.breach(i ? 2 : 5);
      this.ship.va -= 0.2;
      this.ship.vy += 20;
      this.knock(8, 60, 40);
      for (let i = 0; i < men; i++) this.pirates.push({ who: 'pirate', level: 0, x: 80 - i * 9, y: FLOOR[0], climb: null, stun: 0.5 + i * 0.3, face: -1, walk: 0, work: '', cool: 1.2, hp: 3, goal: null, t: 0 });
      this.emit('rammed', f);
    }
    blast() {
      for (const z of [5, 2, 5]) this.breach(z);
      this.fire[8] = this.fire[2] = 0.4;
      this.knock(8, 56, 50);
      this.emit('blast', { x: 96, y: -10 });
    }
    spit(f) {
      this.ink = 5;
      this.emit('ink', f);
      this.struck(7, 0, 'ink');
    }

    // ---------- people ----------
    walk(p, ix, iy, dt, speed) {
      p.safe = Math.max(0, (p.safe || 0) - dt);
      p.cool = Math.max(0, p.cool - dt);
      p.moving = false;
      if (p.stun > 0) return void ((p.stun -= dt), (p.work = ''));
      if (p.climb) {
        const to = FLOOR[p.climb.to],
          d = to - p.y;
        p.y += clamp(d, -78 * dt, 78 * dt);
        p.moving = true;
        p.walk += dt;
        if (Math.abs(to - p.y) < 0.5) (p.level = p.climb.to), (p.y = to), (p.climb = null);
        return;
      }
      if (iy && !(p === this.me && this.gunAt(p))) {
        const to = p.level + Math.sign(iy),
          l = LADDERS.reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a));
        if (to >= 0 && to <= 2 && Math.abs(l - p.x) < 26) {
          // A step to the side is taken for you when the ladder is near.
          if (Math.abs(l - p.x) < 3) return void ((p.x = l), (p.climb = { to }));
          ix = Math.sign(l - p.x);
        }
      }
      if (!ix) return;
      const zone = zoneAt(p.level, p.x),
        wade = zone >= 0 && zone < 6 && this.water[zone] > 0.45 ? 0.6 : 1,
        end = p.level === 2 ? 68 : 82;
      p.x = clamp(p.x + ix * speed * wade * dt, -end, end);
      p.face = Math.sign(ix);
      p.moving = true;
      p.walk += dt;
    }
    // Which way to walk to get somewhere. Used by the crew, the pirates and the tests.
    route(p, to) {
      if (p.level === to.level) return { x: Math.abs(to.x - p.x) < 2.5 ? 0 : Math.sign(to.x - p.x), y: 0 };
      const l = LADDERS.reduce((a, b) => (Math.abs(b - p.x) + Math.abs(b - to.x) < Math.abs(a - p.x) + Math.abs(a - to.x) ? b : a));
      return Math.abs(l - p.x) < 3 ? { x: 0, y: Math.sign(to.level - p.level) } : { x: Math.sign(l - p.x), y: 0 };
    }
    gunAt(p) {
      return !p.climb && this.guns.find((g) => g.level === p.level && Math.abs(g.x - p.x) < REACH);
    }
    works(g) {
      const zone = zoneAt(g.level, g.x);
      return !this.fire[zone] && !(this.water[zone] > 0.7) && !this.holes.some((h) => h.zone === zone && zone > 5 && Math.abs(h.x - g.x) < 4);
    }
    // What the action button does here and now.
    context() {
      const p = this.me;
      if (p.stun > 0 || p.climb) return null;
      const zone = zoneAt(p.level, p.x);
      const foe = this.pirates.find((q) => q.level === p.level && Math.abs(q.x - p.x) < 17) || (p.level === 0 && this.arms.find((a) => Math.abs(a.x - p.x) < 17 && a.t > 0.5));
      if (foe) return { type: 'swing', it: foe };
      if (this.fire[zone]) return { type: 'douse', zone, done: 1 - this.fire[zone] };
      const hole = this.holes.filter((h) => h.zone === zone && Math.abs(h.x - p.x) < REACH + 2).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      if (hole) return { type: 'fix', it: hole, done: hole.fix };
      if (this.boat?.state === 'near' && p.level === 0 && p.x > ROPE.x - 14) return { type: 'rope', done: this.boat.pull };
      const gun = this.gunAt(p);
      if (gun) return { type: 'gun', it: gun, done: gun.load, ok: this.works(gun) };
      if (p.level === 2 && Math.abs(p.x - PUMP.x) < REACH) return { type: 'pump', done: null };
      if (p.level === 0 && Math.abs(p.x - HELM.x) < REACH) return { type: 'helm', done: 1 - this.rest / this.turnRest };
      return null;
    }
    get turnRest() {
      return this.fit.sails ? 8.5 : 13;
    }
    repair(h, amount) {
      h.fix += amount * (this.water[3] > 0.6 ? 0.6 : 1); // wet timber is slow to work
      if (h.fix < 1) return;
      this.holes.splice(this.holes.indexOf(h), 1);
      this.score.fixed++;
      this.emit('fixed', h);
    }
    douse(zone, amount) {
      this.fire[zone] = Math.max(0, this.fire[zone] - amount);
      if (!this.fire[zone]) this.emit('doused', zone);
    }
    drain(amount) {
      if (this.fire[4]) return;
      amount *= this.fit.pump ? 1.7 : 1;
      const w = this.water,
        all = w[3] + w[4] + w[5];
      if (all < 0.001) return;
      for (const i of [3, 4, 5]) w[i] = Math.max(0, w[i] - (amount * w[i]) / all);
    }
    turnAway() {
      if (this.rest > 0 || this.holes.some((h) => h.zone === 6)) return this.emit('no');
      this.rest = this.turnRest;
      this.dodge = 2.6;
      // From where we stand the shots fall short: they drift out over open water.
      for (const s of this.shots) if (s.side && s.kind !== 'torp') this.short(s);
      this.emit('turn');
    }
    short(s) {
      s.miss = true;
      const left = Math.max(0.25, s.T - s.t);
      s.vx = (104 + this.random() * 26 - s.x) / left;
    }
    player(dt) {
      const p = this.me,
        i = this.input,
        c = this.context();
      const gun = c?.type === 'gun' ? c.it : null;
      this.walk(p, i.x, i.y, dt, 74);
      p.work = '';
      if (gun) {
        if (i.at) {
          // The hand aims as if the ship lay level: list and swell are for the gunner to correct.
          const want = clamp(solve(i.at.x - gun.mx, i.at.y - gun.my, this.wind), gun.low, gun.high);
          gun.aim += clamp(want - gun.aim, -1.3 * dt, 1.3 * dt);
        }
        if (i.y) {
          // a tap moves the barrel a little, holding it speeds up
          this.sweep = Math.min(1, (this.sweep || 0) + dt * 2.4);
          gun.aim = clamp(gun.aim - i.y * (0.16 + 0.75 * this.sweep) * dt, gun.low, gun.high);
        } else this.sweep = 0;
        this.stuff(gun, dt / 2.5);
        if (gun.load < 1) p.work = 'load';
        if (i.press) gun.load >= 1 && c.ok ? this.shoot(gun, this.kind) : this.emit('no');
        return;
      }
      if (!c || (!i.act && !i.press)) return;
      if (c.type === 'swing') {
        if (!i.press || p.cool) return;
        p.cool = 0.28;
        p.work = 'swing';
        p.swing = 0.2;
        this.hit(c.it, p);
      } else if (c.type === 'helm') i.press && this.turnAway();
      else {
        p.work = c.type;
        if (c.type === 'douse') this.douse(c.zone, dt * 1.05);
        else if (c.type === 'fix') this.repair(c.it, dt / 1.35);
        else if (c.type === 'pump') this.drain(dt * 0.115);
        else if (c.type === 'rope') {
          this.boat.pull += dt / 1.7;
          if (this.boat.pull >= 1) (this.boat.state = 'done'), this.emit('saved');
        }
      }
    }
    hit(q, p) {
      q.hp--;
      if (q.who) (q.stun = 0.35), (q.x = clamp(q.x + Math.sign(q.x - p.x || 1) * 9, -82, 82)), (q.climb = null), (q.y = FLOOR[q.level]);
      this.emit('swing', { x: q.x, level: p.level, dead: q.hp <= 0 });
      if (q.hp > 0) return;
      if (q.who) this.pirates.splice(this.pirates.indexOf(q), 1);
      else this.arms.splice(this.arms.indexOf(q), 1);
    }
    stuff(gun, amount) {
      if (gun.load >= 1 || !this.works(gun)) return;
      gun.load += amount * (1 + 0.3 * (this.fit.quick || 0)) * (this.water[1] > 0.5 ? 0.5 : 1); // damp powder
      if (gun.load >= 1) (gun.load = 1), this.emit('loaded', gun);
    }
    shoot(gun, kind, by = 'me') {
      if (this.stock[kind] < 1 || (kind !== 'ball' && this.water[5] > 0.6)) kind = 'ball';
      this.stock[kind]--;
      if (this.stock[this.kind] < 1) this.kind = 'ball';
      const m = this.out(this.ship, gun.mx, gun.my),
        e = gun.aim - this.ship.a,
        n = shots[kind].pellets || 1;
      const load = { hits: 0 };
      for (let k = 0; k < n; k++) {
        const a = e + (n > 1 ? (k - (n - 1) / 2) * 0.022 : 0),
          v = POWER * (n > 1 ? 0.97 + this.random() * 0.06 : 1);
        this.shots.push({ side: 0, kind, x: m.x, y: m.y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, t: 0, by, load });
      }
      gun.load = 0;
      gun.kick = 1;
      this.ship.va += 0.05;
      if (by === 'me') this.score.shots++;
      this.emit('fire', { ...m, e, kind, by });
      for (const f of this.foes) if (!f.gone && f.d.shot) f.d.shot(f, this);
    }
    order(n) {
      const m = this.mates[n];
      if (!m) return;
      m.job = m.job === 'gun' ? 'fix' : 'gun';
      m.gun = null;
      this.emit('order', m);
    }
    crew(dt) {
      const pace = (this.fit.drill ? 1.45 : 1) * (this.water[0] > 0.5 || this.fire[0] ? 0.7 : 1); // nobody works well without soup
      for (const m of this.mates) {
        m.work = '';
        const near = this.pirates.find((q) => q.level === m.level && Math.abs(q.x - m.x) < 16) || (m.level === 0 && this.arms.find((a) => a.t > 0.5 && Math.abs(a.x - m.x) < 16));
        if (near && m.stun <= 0) {
          this.walk(m, 0, 0, dt, 0);
          if (!m.cool) (m.cool = 1.1), (m.swing = 0.2), this.hit(near, m);
          m.work = 'swing';
          continue;
        }
        const job = this.task(m);
        const way = job ? this.route(m, job.at) : { x: 0, y: 0 };
        this.walk(m, way.x, way.y, dt, 54 * (this.fit.drill ? 1.2 : 1));
        if (!job || way.x || way.y || m.stun > 0 || m.climb) continue;
        m.work = job.type;
        if (job.type === 'douse') this.douse(job.zone, dt * 0.3 * pace);
        else if (job.type === 'fix') this.repair(job.it, (dt / 4.4) * pace * (m.skill === 'wood' ? 1.8 : 1));
        else if (job.type === 'pump') this.drain(dt * 0.055 * pace);
        else if (job.type === 'load') {
          const g = job.it;
          if (g.load < 1) this.stuff(g, (dt / 5.6) * pace);
          else if (this.gunAt(this.me) !== g) this.volley(g, m, dt);
          m.face = 1;
        }
      }
    }
    // The crew decide for themselves within the job they were given.
    task(m) {
      const mine = (it) => !this.mates.some((o) => o !== m && o.it === it);
      const cost = (at) => Math.abs(at.x - m.x) + Math.abs(at.level - m.level) * 50;
      m.it = null;
      if (m.job === 'gun') {
        const free = this.guns.filter((g) => this.works(g) && mine(g) && this.gunAt(this.me) !== g);
        // With no gun to spare the gunner helps load the captain's.
        const g = free.includes(m.gun) ? m.gun : free.sort((a, b) => cost(a) - cost(b))[0] || this.guns.find((q) => this.works(q));
        if (!g) return this.chore(m, mine, cost);
        m.it = m.gun = g;
        return { type: 'load', it: g, at: { level: g.level, x: g.x - (this.gunAt(this.me) === g ? 13 : 5) } };
      }
      return this.chore(m, mine, cost);
    }
    chore(m, mine, cost) {
      const jobs = [];
      this.fire.forEach((v, zone) => v && mine(zone + 100) && jobs.push({ type: 'douse', zone, key: zone + 100, at: { level: rooms[zone].level, x: clamp(m.x, rooms[zone].x0 + 12, rooms[zone].x1 - 12) }, worth: zone === 1 ? 150 : 40 }));
      for (const h of this.holes) if (mine(h)) jobs.push({ type: 'fix', it: h, key: h, at: { level: rooms[h.zone].level, x: h.x }, worth: h.zone > 5 ? 0 : h.wet ? 90 : 20 });
      // Bail first when the ship is already heavy and only one hole is left to somebody else.
      if (this.water[3] + this.water[4] + this.water[5] > 0.05 && mine('pump')) jobs.push({ type: 'pump', key: 'pump', at: { level: 2, x: 0 }, worth: this.load * 45 - 30 });
      const best = jobs.sort((a, b) => b.worth - cost(b.at) * 0.6 - (a.worth - cost(a.at) * 0.6))[0];
      if (best) m.it = best.key;
      return best;
    }
    volley(g, m, dt) {
      const f = this.foes.find((q) => !q.gone && this.shown(q) > 0.4 && (q.sunk || 0) < 12);
      if (!f) return;
      m.ready = (m.ready || 0) + dt;
      if (m.ready < 0.5) return;
      m.ready = 0;
      const at = this.out(this.ship, g.mx, g.my);
      const sway = m.skill === 'gun' ? 0.03 : 0.075;
      g.aim = clamp(solve(f.x - at.x, f.y - 6 - at.y, this.wind) + this.ship.a + (this.random() - 0.5) * 2 * sway, g.low, g.high);
      this.shoot(g, 'ball', 'mate');
    }
    // ---------- those who come aboard ----------
    hands(dt) {
      for (const q of [...this.pirates]) {
        q.t += dt;
        const prey = [this.me, ...this.mates].find((p) => p.level === q.level && Math.abs(p.x - q.x) < 13 && p.stun <= 0);
        if (prey) {
          this.walk(q, 0, 0, dt, 0);
          q.face = Math.sign(prey.x - q.x) || 1;
          if (q.stun <= 0 && !q.cool && !prey.safe) (q.cool = 1.7), (q.swing = 0.2), (prey.stun = prey === this.me ? 0.6 : 1.4), (prey.safe = 1.6), (prey.climb = null), (prey.y = FLOOR[prey.level]), this.emit('stun', prey);
          continue;
        }
        q.goal ??= [{ level: 1, x: 8 }, { level: 2, x: 48 }, { level: 1, x: -56 }, { level: 0, x: -76 }][Math.floor(this.random() * 4)];
        const way = this.route(q, q.goal);
        this.walk(q, way.x, way.y, dt, 40);
        if (way.x || way.y || q.climb || q.stun > 0) continue;
        q.work = 'smash';
        if ((q.saw = (q.saw || 0) + dt) > 3.2) (q.saw = 0), this.breach(zoneAt(q.level, q.x), q.x), (q.goal = null), this.emit('smash', q);
      }
      for (const a of this.arms) {
        a.t += dt;
        if (a.t > a.crush) (a.crush += 5.5), this.breach(a.x < -28 ? 0 : a.x < 28 ? 1 : 2, a.x), this.emit('crush', a);
      }
      for (const p of [this.me, ...this.mates, ...this.pirates]) p.swing = Math.max(0, (p.swing || 0) - dt);
    }
    lifeboat(dt) {
      const b = this.boat,
        calm = this.foes.every((f) => f.gone);
      b.t += dt;
      if (b.state === 'wait' && (b.t > 15 || calm)) (b.state = 'come'), this.emit('boat');
      else if (b.state === 'come') {
        b.x -= (calm ? 60 : 34) * dt;
        if (b.x <= 130) (b.state = 'near'), (b.t = 0), this.emit('near');
      } else if (b.state === 'near' && b.t > (calm ? 60 : 17)) (b.state = 'lost'), this.emit('lost');
      else if (b.state === 'lost' || b.state === 'done') b.x -= b.state === 'lost' ? 26 * dt : 0;
    }

    // ---------- the enemy ----------
    // How well a ship can be seen, 0 to 1.
    shown(f) {
      if (!f.fog) return 1;
      return clamp((f.seen || 0) * 1.6 + (this.fit.lamp ? 0.45 : 0) + (f.burn > 0 ? 0.6 : 0), 0.06, 1);
    }
    enemies(dt) {
      for (const f of this.foes) {
        if (f.gone) {
          f.sinking += dt;
          this.float(f, f.taken ? 0 : f.sinking * 13, f.taken ? 0 : f.sinking * 0.06 * (f.n ? -1 : 1), dt);
          if (f.taken) f.x += 24 * dt;
          continue;
        }
        f.t += dt;
        if (this.dodge > 1.4) f.x += 26 * dt;
        f.brain(f, this, dt);
        this.float(f, (f.sunk || 0) + (1 - f.hull / f.max) * (f.beast || f.low ? 0 : 7), 0, dt);
        if (f.burn > 0) {
          f.burn = Math.max(0, f.burn - dt);
          this.wound(f, 2.3 * dt, 'burn');
          f.sail = Math.max(0, f.sail - 2.5 * dt);
        }
        if (f.hull <= 0 || (f.d.crew && f.crew <= 0)) {
          this.fallen(f);
          continue;
        }
        const zeal = (f.d.crew ? 0.5 + (0.5 * f.crew) / f.d.crew : 1) * (f.id === 'twin' && this.foes.some((o) => o.gone) ? 1.5 : 1) * (f.last ? 1.25 : 1);
        for (const g of f.guns) if (!g.gone) this.gunner(f, g, dt * zeal, dt);
      }
      if (this.help && (this.beacon -= dt) <= 0) {
        // The island's own battery joins in.
        this.beacon = 11;
        const f = this.foes.find((q) => !q.gone);
        if (f) {
          this.emit('beacon');
          this.shots.push({ side: 0, kind: 'fire', x: f.x + 150, y: -120, vx: -150 / 1.6, vy: (f.y - 20 + 120) / 1.6 - 96, t: 0, by: 'shore', load: { hits: 0 }, still: true });
        }
      }
    }
    gunner(f, g, dt, real) {
      g.wait -= dt;
      g.open = clamp(g.open + (g.mark ? 4 : -2) * real, 0, 1);
      if (!g.mark) {
        if (g.wait > 0 || f.quiet || f.state === 'charge' || f.x > 345) return;
        const pick = [0, 1, 2, 3, 4, 5, 2, 4, 6, 8, 7].filter((z) => z > 5 || this.holes.filter((h) => h.zone === z).length < 2);
        const zone = pick[Math.floor(this.random() * pick.length)] ?? 7,
          r = rooms[zone];
        g.mark = { zone, x: r.x0 + 10 + this.random() * (r.x1 - r.x0 - 20), y: FLOOR[r.level] - 9, t: 0 };
        g.wait = 1.5;
        this.emit('mark', g.mark);
        return;
      }
      g.mark.t += real;
      if (g.wait > 0) return;
      const m = this.out(f, g.x, g.y),
        T = 1.15 + (f.x - 200) / 300,
        to = this.out(this.ship, g.mark.x, g.mark.y);
      const s = { side: 1, kind: f.load || 'ball', x: m.x, y: m.y, vx: (to.x - m.x) / T, vy: (to.y - m.y) / T - (GRAVITY * T) / 2, t: 0, T, zone: g.mark.zone, tx: g.mark.x, mark: g.mark, still: true };
      this.shots.push(s);
      if (this.dodge > 0) this.short(s);
      g.mark = null;
      g.wait = f.every * this.level.slow * (0.85 + this.random() * 0.3) * (1 - clamp((this.scale - 1) * 0.16, 0, 0.55));
      f.seen = 2.2;
      this.emit('shot', { ...m, f });
    }
    wound(f, n, how) {
      n *= how === 'burn' ? 1 : this.level.hit;
      if (f.state === 'dizzy') n *= 1.6;
      f.hull -= n;
      f.hurt += n;
      if (how !== 'burn') (f.flash = 0.12), (f.seen = Math.max(f.seen || 0, 1.4));
    }
    fallen(f) {
      f.gone = true;
      f.taken = f.hull > 0;
      f.guns.forEach((g) => (g.mark = null));
      this.arms = f.beast ? [] : this.arms;
      this.emit(f.taken ? 'taken' : 'sunk', f);
    }
    // Our shot against one enemy. Says whether it stops there.
    meets(s, f) {
      const p = this.into(f, s.x, s.y),
        L = f.len / 2,
        k = shots[s.kind],
        strong = s.kind === 'ball' ? 1 + 0.35 * (this.fit.bore || 0) : 1;
      const score = (what, n) => {
        if (s.by === 'me' && !s.load.hits++) this.score.hits++;
        this.emit('hit', { x: s.x, y: s.y, what, n: Math.round(n), kind: s.kind, f });
        return true;
      };
      if (f.low) {
        // submarine: the tower, and the periscope when it is down
        const scope = Math.abs(p.x + 6) < 5 && p.y > -44 && p.y < -20,
          hull = (Math.abs(p.x) < L && p.y > -8 && p.y < 12) || (Math.abs(p.x + 4) < 14 && p.y > -22 && p.y <= -8);
        if (!scope && !hull) return false;
        if (f.state === 'under' && !scope && f.sunk > 14) return false;
        const n = k.hull * strong * (scope && f.state === 'under' ? 0.8 : 1);
        this.wound(f, n);
        return score(scope ? 'scope' : 'hull', n);
      }
      if (f.beast) {
        if ((p.x * p.x) / (L * L) + ((p.y + 14) * (p.y + 14)) / 1050 > 1 || s.y > this.sea(s.x) + 4) return false;
        const eye = p.x < 4 && p.y > -26 && p.y < -4,
          n = k.hull * strong * (eye ? 1.5 : 1) * (s.kind === 'grape' ? 1.6 : 1);
        this.wound(f, n);
        if (s.kind === 'fire') f.burn = 3;
        return score(eye ? 'weak' : 'hull', n);
      }
      if (f.sail > 0 && Math.abs(p.x) < L * 0.62 && p.y > -96 && p.y < -44) {
        if (s.torn !== f) {
          s.torn = f;
          f.sail = Math.max(0, f.sail - k.sail);
          f.flash = 0.08;
          this.emit('rip', { x: s.x, y: s.y, f });
          if (!f.sail) this.emit('bare', f);
          if (s.kind === 'chain') return score('sail', k.sail);
        }
        return false;
      }
      if (Math.abs(p.x) < L * 0.88 && p.y > -36 && p.y < -20 && s.vy > 0 && k.crew && !s.swept) {
        s.swept = true;
        f.crew = Math.max(0, f.crew - k.crew);
        if (s.kind !== 'grape') this.emit('scream', f);
      }
      if (Math.abs(p.x) > L || p.y < -21 || p.y > 11) return false;
      if (f.plated) {
        const port = f.guns.find((g) => !g.gone && g.open > 0.3 && Math.abs(g.x - p.x) < 13);
        if (!port) return this.emit('clang', { x: s.x, y: s.y }), s.by === 'me' && this.emit('armour'), true;
        port.gone = true;
        port.mark = null;
        return score('port', 0);
      }
      const low = p.y > -5, // holed at the waterline
        n = k.hull * strong * (low ? 1.4 : 1);
      this.wound(f, n);
      if (s.kind === 'fire') f.burn = Math.max(f.burn, 5);
      return score(low ? 'weak' : 'hull', n);
    }
    fly(dt) {
      for (const s of this.shots) {
        s.t += dt;
        s.x += s.vx * dt;
        if (s.kind === 'torp') {
          s.y = this.sea(s.x) + 13;
          const nose = this.out(this.ship, 74, 12).x;
          if (s.x < nose) {
            s.dead = true;
            // A turn at the right moment lets it slip past the bow.
            if (this.dodge > 0) this.emit('past');
            else if (this.status === 'play') this.struck(s.zone, 0), this.breach(5);
          }
          continue;
        }
        s.vy += GRAVITY * dt;
        if (!s.still) s.vx += this.wind * dt;
        s.y += s.vy * dt;
        if (s.side) {
          if (s.miss ? s.y > this.sea(s.x) && s.vy > 0 : s.t >= s.T) {
            s.dead = true;
            if (s.miss) this.emit('splash', s);
            else if (this.status === 'play') this.struck(s.zone, s.tx, s.kind);
          }
          continue;
        }
        for (const f of this.foes) {
          if (f.gone || !this.meets(s, f)) continue;
          s.dead = true;
          break;
        }
        if (!s.dead && s.y > this.sea(s.x) + 3) {
          s.dead = true;
          this.emit('splash', s);
          const torp = this.shots.find((q) => q.kind === 'torp' && !q.dead && Math.abs(q.x - s.x) < 17);
          if (torp) (torp.dead = true), this.emit('burst', torp);
        }
        if (s.x > 520 || s.x < -200) s.dead = true;
      }
      if (this.shots.some((s) => s.dead)) this.shots = this.shots.filter((s) => !s.dead);
    }
  }

  // ---------- the voyage from fight to fight ----------
  class Voyage {
    constructor(mode, random = Math.random) {
      Object.assign(this, { mode, random, at: 0, fit: {}, boats: 0, third: null, help: false, sunk: 0, time: 0, falls: 0 });
    }
    get stop() {
      if (this.mode !== 'endless') return stops[this.at];
      if (this.next?.n !== this.at) {
        const all = ['scout', 'swift', 'ram', 'torch', 'ghost', 'twin', 'sub', 'kraken'],
          pool = all.slice(0, 2 + this.at).filter((id) => id !== this.next?.foe[0]),
          id = this.at && this.at % 8 === 7 ? 'flag' : pool[Math.floor(this.random() * pool.length)];
        const seas = ['dusk', 'noon', 'night', 'dawn', 'storm'];
        this.next = { n: this.at, foe: id === 'twin' ? ['twin', 'twin'] : [id], sea: id === 'ghost' ? 'fog' : id === 'sub' ? 'deep' : seas[Math.floor(this.random() * 5)], wave: 2.4 + this.random() * 2.6, wind: Math.round((this.random() - 0.5) * 22) };
      }
      return this.next;
    }
    battle(emit, random = this.random) {
      const mates = [{}, {}];
      if (this.third) mates.push({ skill: this.third });
      return new Battle({ stop: this.stop, mode: this.mode, fit: this.fit, mates, help: this.help && this.stop.foe[0] === 'flag', scale: this.mode === 'endless' ? 0.9 + this.at * 0.1 + this.at ** 2 * 0.007 : 1 }, emit, random);
    }
    won(g) {
      this.time += g.t;
      if (g.boat?.state === 'done') this.boats |= 1 << this.at;
      this.sunk++;
      this.at++;
    }
    get saved() {
      return this.boats.toString(2).replaceAll('0', '').length;
    }
    offer(n = 3) {
      const pool = Object.keys(refits).filter((id) => (this.fit[id] || 0) < refits[id].most),
        out = [];
      while (out.length < n && pool.length) out.push(pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
      return out;
    }
    mount(id) {
      this.fit = { ...this.fit, [id]: (this.fit[id] || 0) + 1 };
    }
    meet(choice) {
      if (choice === 'gun' || choice === 'wood') this.third = choice;
      else if (choice === 'beacon') this.help = true;
      else this.mount('crate'), this.mount('plate');
      this.at++;
    }
    get data() {
      const { mode, at, fit, boats, third, help, sunk, time, falls } = this;
      return { mode, at, fit, boats, third, help, sunk, time, falls };
    }
    static from(data, random) {
      return Object.assign(new Voyage(data.mode, random), data);
    }
  }

  const api = { Battle, Voyage, stops, foes, rooms, refits, shots, KINDS, FLOOR, LADDERS, HELM, PUMP, ROPE, GUNS, SINK, BOATS, GRAVITY, POWER, fall, solve, zoneAt };
  if (typeof module === 'object') module.exports = api;
  else window.Seafight = api;
})();
