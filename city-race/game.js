'use strict';
// The rules of the night: cars, traffic, police and jobs. No DOM.
(() => {
  const node = typeof module !== 'undefined';
  const city = node ? require('./city.js') : window.CityMap;
  const { jobs } = node ? require('./story.js') : window.CityStory;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // The shorter way round from one heading to another
  const swing = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

  // l, w: size. soft: how much of a knock reaches the cargo.
  const cars = {
    coupe: { name: '홍련', note: '무엇이든 고르게 잘합니다', price: 0, accel: 200, top: 240, turn: 3.4, grip: 6.4, mass: 1, soft: 1, l: 30, w: 14 },
    pebble: { name: '조약돌', note: '작고 가벼워 골목에서 가장 빠릅니다', price: 1400, accel: 240, top: 226, turn: 4, grip: 7.6, mass: 0.75, soft: 1, l: 25, w: 13 },
    tofu: { name: '두부', note: '무겁고 튼튼해 짐이 덜 상합니다', price: 2200, accel: 176, top: 228, turn: 3.1, grip: 7.4, mass: 1.9, soft: 0.4, l: 33, w: 16 },
    sweet: { name: '은어', note: '길게 미끄러지며 열기를 올립니다', price: 3600, accel: 222, top: 246, turn: 3.9, grip: 4.4, mass: 0.9, soft: 1, l: 30, w: 14 },
    cloud: { name: '먹구름', note: '곧은 길에서는 아무도 못 따라옵니다', price: 6000, accel: 214, top: 268, turn: 3.2, grip: 6.8, mass: 1.25, soft: 0.9, l: 32, w: 15 },
  };
  const parts = {
    engine: { name: '엔진', note: '더 빨리, 더 세게' },
    tyres: { name: '빗길 타이어', note: '잘 돌고 덜 밀립니다' },
    bumper: { name: '완충 범퍼', note: '짐이 덜 상하고 잘 버팁니다' },
    radio: { name: '무전 교란기', note: '경찰이 더 빨리 놓칩니다' },
  };
  const PRICES = [400, 900, 1800];
  const others = {
    sedan: { accel: 150, top: 200, turn: 3.4, grip: 8, mass: 0.9, l: 29, w: 14 },
    taxi: { accel: 160, top: 200, turn: 3.4, grip: 8, mass: 0.9, l: 29, w: 14 },
    van: { accel: 130, top: 180, turn: 3.2, grip: 8, mass: 1.3, l: 32, w: 16 },
    truck: { accel: 110, top: 160, turn: 2.9, grip: 8, mass: 2.6, l: 44, w: 18 },
    police: { accel: 200, top: 214, turn: 3.7, grip: 6.6, mass: 1.15, l: 30, w: 14 },
    yuri: { accel: 200, top: 232, turn: 3.7, grip: 7, mass: 0.95, l: 30, w: 14 },
    hammer: { accel: 186, top: 230, turn: 3.3, grip: 7.6, mass: 3, l: 42, w: 18 },
    zero: { accel: 210, top: 240, turn: 3.6, grip: 7, mass: 1.1, l: 31, w: 15 },
    shady: { accel: 180, top: 210, turn: 3.4, grip: 8, mass: 1.4, l: 34, w: 16 },
  };
  const LEVELS = {
    easy: { time: 1.4, cop: 0.9, hold: 3, cool: 0.75, knock: 0.6, rival: 0.92 },
    normal: { time: 1, cop: 1, hold: 2, cool: 1, knock: 1, rival: 0.97 },
  };
  const newSave = () => ({ job: 0, money: 0, own: ['coupe'], car: 'coupe', paint: {}, up: { engine: 0, tyres: 0, bumper: 0, radio: 0 }, letters: [], best: {}, done: false });
  function buyCar(save, id) {
    if (save.own.includes(id) || save.money < cars[id].price) return false;
    save.money -= cars[id].price;
    save.own.push(id);
    save.car = id;
    return true;
  }
  function buyPart(save, id) {
    const price = PRICES[save.up[id]];
    if (!price || save.money < price) return false;
    save.money -= price;
    save.up[id]++;
    return true;
  }

  // ---------- how a car moves ----------
  function body(kind, model, x, y, a, more) {
    const n = Math.max(2, Math.round(model.l / model.w)),
      r = model.w / 2 + 0.5,
      reach = model.l / 2 - r;
    const rings = Array.from({ length: n }, (_, i) => -reach + (2 * reach * i) / (n - 1));
    return { kind, model, x, y, a, vx: 0, vy: 0, wheel: 0, slide: 0, r, rings, power: 1, limit: model.top, flat: 0, dazed: 0, stuck: 0, back: 0, ...more };
  }
  const speed = (c) => Math.hypot(c.vx, c.vy);
  const ahead = (c) => c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a);
  function roll(c, i, dt) {
    const m = c.model;
    c.wheel += clamp((i.steer || 0) - c.wheel, -9 * dt, 9 * dt);
    const before = ahead(c);
    const bite = clamp(Math.abs(before) / 70, 0, 1) * (1 - 0.36 * clamp(before / 300, 0, 1));
    c.a = swing(c.a + m.turn * c.wheel * bite * Math.sign(before) * (i.hand ? 1.4 : 1) * dt);
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    let f = c.vx * cos + c.vy * sin,
      l = c.vy * cos - c.vx * sin;
    const top = c.limit * (c.flat > 0 ? 0.62 : 1);
    if (i.gas) f += f < 0 ? 480 * dt : m.accel * c.power * i.gas * Math.max(0, 1 - (f / top) ** 2) * dt;
    if (i.brake) f = f > 0 ? Math.max(0, f - 430 * dt) : Math.max(-100, f - 170 * dt);
    if (!i.gas && !i.brake) f -= clamp(f, -45 * dt, 45 * dt);
    if (i.hand) f *= Math.exp(-0.6 * dt);
    if (f > top) f -= (f - top) * 1.6 * dt;
    // Tyres pull the slide back into forward speed, so a good drift costs little.
    const grip = i.hand ? 1.25 : c.flat > 0 ? 2.4 : m.grip * (Math.abs(l) > 60 ? 0.42 : 1);
    const kept = l * Math.exp(-grip * dt),
      whole = Math.hypot(f, l);
    f = Math.sign(f) * Math.min(Math.abs(f) + (Math.abs(l) - Math.abs(kept)) * 0.6, Math.sqrt(Math.max(0, whole ** 2 - kept ** 2)));
    l = kept;
    c.slide = l;
    c.vx = f * cos - l * sin;
    c.vy = f * sin + l * cos;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.flat = Math.max(0, c.flat - dt);
    c.dazed = Math.max(0, c.dazed - dt);
  }
  // Pushes a car out of walls. Returns how hard it hit.
  function walls(c) {
    let worst = 0;
    for (const o of c.rings) {
      const x = c.x + Math.cos(c.a) * o, y = c.y + Math.sin(c.a) * o;
      for (const s of city.near(x, y, c.r)) {
        const px = clamp(x, s.x, s.x + s.w), py = clamp(y, s.y, s.y + s.h);
        let nx = x - px, ny = y - py, d = Math.hypot(nx, ny);
        if (d >= c.r) continue;
        if (d < 0.01) {
          // The middle is inside: leave by the nearest side.
          const sides = [[x - s.x, -1, 0], [s.x + s.w - x, 1, 0], [y - s.y, 0, -1], [s.y + s.h - y, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          [d, nx, ny] = [-sides[0], sides[1], sides[2]];
        } else (nx /= d), (ny /= d);
        c.x += nx * (c.r - d);
        c.y += ny * (c.r - d);
        const v = c.vx * nx + c.vy * ny;
        if (v < 0) {
          worst = Math.max(worst, -v);
          c.vx = (c.vx - nx * v * 1.25) * 0.99;
          c.vy = (c.vy - ny * v * 1.25) * 0.99;
          // A glancing blow turns the nose along the wall.
          const along = Math.atan2(c.vy, c.vx);
          if (Math.abs(swing(along - c.a)) < 1) c.a += swing(along - c.a) * 0.12;
        }
      }
    }
    return worst;
  }
  function bump(a, b) {
    if (Math.abs(a.x - b.x) > 60 || Math.abs(a.y - b.y) > 60) return 0;
    let hit = 0;
    for (const p of a.rings)
      for (const q of b.rings) {
        const ax = a.x + Math.cos(a.a) * p, ay = a.y + Math.sin(a.a) * p,
          bx = b.x + Math.cos(b.a) * q, by = b.y + Math.sin(b.a) * q;
        const d = Math.hypot(bx - ax, by - ay) || 0.01, over = a.r + b.r - d;
        if (over <= 0) continue;
        const nx = (bx - ax) / d, ny = (by - ay) / d,
          ma = 1 / a.model.mass, mb = 1 / b.model.mass, sum = ma + mb;
        a.x -= (nx * over * ma) / sum;
        a.y -= (ny * over * ma) / sum;
        b.x += (nx * over * mb) / sum;
        b.y += (ny * over * mb) / sum;
        const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (v <= 0) continue;
        const j = (1.3 * v) / sum;
        a.vx -= nx * j * ma;
        a.vy -= ny * j * ma;
        b.vx += nx * j * mb;
        b.vy += ny * j * mb;
        const kick = (c, o, k) => (c.a += clamp((Math.cos(c.a) * o * ny - Math.sin(c.a) * o * nx) * k * 0.0004, -0.12, 0.12));
        kick(a, p, -j * ma);
        kick(b, q, j * mb);
        hit = Math.max(hit, v);
      }
    return hit;
  }

  // ---------- drivers ----------
  // Moves a line of road points to the right-hand side.
  function lane(points, off) {
    const list = points.filter((p, i) => !i || far(p, points[i - 1]) > 2);
    return list.map((p, i) => {
      const sides = [list[i - 1] && [list[i - 1], p], list[i + 1] && [p, list[i + 1]]].filter(Boolean).map(([a, b]) => {
        const d = far(a, b);
        return [-(b.y - a.y) / d, (b.x - a.x) / d];
      });
      const [s, t = s] = sides,
        same = s[0] * t[0] + s[1] * t[1] > 0.5;
      // The last point is a spot by the kerb, not a line to be kept.
      if (i === list.length - 1) return p;
      return same ? { x: p.x + s[0] * off, y: p.y + s[1] * off } : { x: p.x + (s[0] + t[0]) * off, y: p.y + (s[1] + t[1]) * off };
    });
  }
  // Steers along a path the way a person would: look ahead, brake for corners, go round what is in the way.
  // skill: { pace, corner, dodge }
  function pilot(c, path, dt, { pace = 400, corner = 150, dodge = [], hand = false, stop = false } = {}) {
    c.leg = clamp(c.leg || 0, 0, path.length - 1);
    const v = ahead(c);
    if (c.back > 0) {
      c.back -= dt;
      return { brake: 1, steer: c.backTurn };
    }
    c.stuck = speed(c) < 14 && pace > 0 && !(stop && far(c, path.at(-1)) < 60) ? c.stuck + dt : 0;
    if (c.stuck > 0.9) (c.back = 0.75), (c.stuck = 0), (c.backTurn = c.turnLast > 0 ? -1 : 1);
    const at = (i) => path[Math.min(i, path.length - 1)];
    // Pass on to the next stretch once this corner is reached or behind us.
    while (c.leg < path.length - 1) {
      const p = path[c.leg], q = path[c.leg + 1], d = far(p, q) || 1;
      const along = ((c.x - p.x) * (q.x - p.x) + (c.y - p.y) * (q.y - p.y)) / d;
      if (far(c, p) < 34 + Math.abs(v) * 0.13 || (along > 0 && far(c, { x: p.x + ((q.x - p.x) * along) / d, y: p.y + ((q.y - p.y) * along) / d }) < 40)) c.leg++;
      else break;
    }
    let goal = at(c.leg);
    const from = c.leg ? path[c.leg - 1] : c;
    const reach = 42 + Math.abs(v) * 0.24,
      left = far(c, goal);
    if (left > reach && c.leg) {
      // A point on the line itself, so that the car returns to its lane
      const d = far(from, goal), ux = (goal.x - from.x) / d, uy = (goal.y - from.y) / d;
      const s = clamp((c.x - from.x) * ux + (c.y - from.y) * uy + reach, 0, d);
      goal = { x: from.x + ux * s, y: from.y + uy * s };
    }
    let wish = pace;
    // Corners still to come
    let run = left,
      heading = Math.atan2(at(c.leg).y - c.y, at(c.leg).x - c.x);
    for (let i = c.leg; i < path.length - 1 && run < 420; i++) {
      const next = Math.atan2(path[i + 1].y - path[i].y, path[i + 1].x - path[i].x),
        bend = Math.abs(swing(next - heading));
      if (bend > 0.5) wish = Math.min(wish, Math.sqrt(corner ** 2 * (bend > 2 ? 0.2 : 1) + 2 * 300 * Math.max(0, run - 26)));
      run += far(path[i], path[i + 1]);
      heading = next;
    }
    if (stop && run < 420) wish = Math.min(wish, Math.sqrt(110 ** 2 + 2 * 300 * Math.max(0, run - 20)));
    // Cars in the way
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    let side = 0;
    for (const o of dodge) {
      if (o === c || Math.abs(o.x - c.x) > 240 || Math.abs(o.y - c.y) > 240) continue;
      const dx = o.x - c.x, dy = o.y - c.y,
        close = v - (o.vx * cos + o.vy * sin),
        t = clamp((dx * cos + dy * sin) / Math.max(60, close), 0, 0.8);
      const fx = dx * cos + dy * sin, fy = dy * cos - dx * sin + (o.vy * cos - o.vx * sin) * t;
      if (fx < 6 || fx > 46 + Math.max(0, close) * 0.75 || Math.abs(fy) > 25 || close < 8) continue;
      side += (fy > 0 ? -1 : 1) * (27 - Math.abs(fy)) * (fx < 90 ? 1.5 : 1);
      if (fx < 60 && Math.abs(fy) < 12) wish = Math.min(wish, Math.max(60, v - close * 0.6));
    }
    side = clamp(side, -40, 40);
    const off = swing(Math.atan2(goal.y + cos * side - c.y, goal.x - sin * side - c.x) - c.a);
    // No full throttle until the nose points down the road
    wish = Math.min(wish, corner * (Math.abs(off) > 1.2 ? 0.65 : 1) + 260 * Math.max(0, 1 - Math.abs(off) / 0.5));
    const steer = clamp(off * 2.6, -1, 1);
    c.turnLast = steer || c.turnLast;
    return { steer, gas: v < wish ? 1 : 0, brake: v > wish + 12 ? 1 : 0, hand: hand && Math.abs(off) > 0.75 && v > 120 };
  }
  // The heading of a road seen from one of its ends
  const heading = (e, dir) => (e.dir === 'h' ? 0 : Math.PI / 2) + (dir > 0 ? 0 : Math.PI);
  function spot(e, dir, line, s) {
    const a = heading(e, dir), off = e.kind === '-' ? 11 : 11 + 22 * line;
    const n = dir > 0 ? e.a : e.b;
    return { x: n.x + Math.cos(a) * s - Math.sin(a) * off, y: n.y + Math.sin(a) * s + Math.cos(a) * off, a };
  }
  const CYCLE = 17;
  // g, a or r for cars coming along this kind of road
  function light(n, dir, t) {
    const p = (t + n.id * 3.7) % CYCLE,
      q = dir === 'h' ? p : (p + CYCLE / 2) % CYCLE;
    return q < 6.6 ? 'g' : q < 8 ? 'a' : 'r';
  }

  const CROWD = 26,
    OUT = 440, // nothing appears nearer than this
    GONE = 980;

  class Night {
    constructor({ level = 'normal', save = newSave(), emit = () => {}, random = Math.random, crowd = CROWD } = {}) {
      Object.assign(this, { level, rule: LEVELS[level] || LEVELS.normal, save, emit, random, crowd });
      this.t = 0;
      this.cars = [];
      this.mode = 'free';
      this.reset(city.places.garage);
    }
    reset(at) {
      const up = this.save.up,
        base = cars[this.save.car];
      const model = { ...base, accel: base.accel * (1 + 0.06 * up.engine), turn: base.turn * (1 + 0.04 * up.tyres), grip: base.grip * (1 + 0.07 * up.tyres), mass: base.mass * (1 + 0.12 * up.bumper), soft: base.soft * (1 - 0.18 * up.bumper) };
      this.top = base.top * (1 + 0.025 * up.engine);
      this.me = body('me', model, at.x, at.y, at.a || 0, { car: this.save.car });
      this.cars = this.cars.filter((c) => c.role === 'traffic' && far(c, this.me) > 90);
      Object.assign(this, { heat: 0, calm: 0, chain: null, drift: 0, stars: 0, cap: 3, cool: 0, bust: 0, alarm: 0, chase: 0, seen: false, last: null, spikes: [], blocks: 0, way: null, wayAge: 0, hurt: 0, tips: 0, near: new Map() });
      this.spawnAge = this.spikeAge = this.blockAge = 0;
      while (this.cars.filter((c) => c.role === 'traffic').length < this.crowd) if (!this.traffic(130)) break;
    }
    get all() {
      return [this.me, ...this.cars];
    }

    // ---------- free driving and jobs ----------
    free(at = this.me) {
      this.mode = 'free';
      this.over = null;
      this.reset(at);
      this.goal = this.save.job < jobs.length ? { ...city.places[jobs[this.save.job].from], offer: this.save.job } : null;
      this.held = true; // rings do nothing until we have left them once
    }
    start(index, from = 0) {
      this.mode = 'job';
      this.index = index;
      this.job = jobs[index];
      this.over = null;
      this.kept = 0;
      // Starting in the middle: at the last place the job has been to
      const before = this.job.steps.slice(0, from).filter((s) => s.go).at(-1);
      this.mark = city.places[before ? before.go : this.job.from];
      this.begin(from, true);
    }
    // Everything a step needs. `fresh` puts the car back where the step starts.
    begin(k, fresh) {
      const job = this.job,
        step = job.steps[k];
      const at = k ? this.mark : city.places[job.from];
      if (fresh) this.reset(at), k && (this.tips = this.kept || 0);
      this.mark = { x: this.me.x, y: this.me.y, a: this.me.a };
      this.kept = this.tips;
      Object.assign(this, { k, step, goal: null, clock: null, cargo: null, rivals: null, van: null, stage: null, count: 0, cap: Math.max(step.stars || step.lose || 0, this.index < 3 || step.race || step.cargo || step.tail ? 0 : 2) });
      this.cars = this.cars.filter((c) => c.role !== 'rival' && c.role !== 'van');
      if (step.go) {
        this.goal = { ...city.places[step.go], stop: true };
        const length = city.length(city.route(this.me.x, this.me.y, this.goal.x, this.goal.y));
        if (!step.free) this.clock = this.allowed = Math.round((length / (step.cargo ? 135 : 156) + 6) * this.rule.time);
        if (step.cargo) this.cargo = 100;
      }
      if (step.race) this.lineUp(step);
      if (step.tail) this.tail(step);
      if (step.decoy) this.clock = this.allowed = step.decoy;
      if (step.stars || step.lose) {
        this.wanted(step.stars || step.lose);
        for (let i = this.cars.filter((c) => c.role === 'cop').length; i < Math.min(2, this.stars); i++) this.summon();
      }
      this.emit('step', step);
    }
    // A road path through a list of crossings
    course(from, crossings) {
      let at = from;
      const points = [];
      for (const [c, r] of crossings) {
        const n = city.nodes[r * 10 + c];
        points.push(...city.route(at.x, at.y, n.x, n.y));
        at = n;
      }
      return points.filter((p, i) => !i || far(p, points[i - 1]) > 2);
    }
    lineUp(step) {
      this.gates = step.race.map(([c, r]) => city.nodes[r * 10 + c]);
      this.rivals = step.rivals.map((id, i) => {
        const a = this.me.a, back = -46 * (i + 1) + 46, side = i ? 0 : -24;
        const c = body(id, others[id], this.me.x + Math.cos(a) * back - Math.sin(a) * side, this.me.y + Math.sin(a) * back + Math.cos(a) * side, a, { role: 'rival', name: id, gate: 0 });
        c.path = lane(this.course(c, step.race), 14 + i * 14);
        return c;
      });
      this.cars = this.cars.filter((c) => far(c, this.me) > 150);
      this.cars.push(...this.rivals);
      this.me.gate = 0;
      this.count = 3;
      this.aimGate();
    }
    aimGate() {
      const n = this.gates[this.me.gate];
      this.goal = n && { x: n.x, y: n.y, gate: true, last: this.me.gate === this.gates.length - 1 };
      this.way = null;
    }
    tail(step) {
      const [c, r] = step.tail[0],
        n = city.nodes[r * 10 + c],
        path = lane(this.course(this.me, step.tail), 22);
      // It starts a little ahead of us on the way to the first crossing.
      const d = far(this.me, n), a = Math.atan2(n.y - this.me.y, n.x - this.me.x), s = Math.min(170, d * 0.8);
      const p = city.nearestEdge(this.me.x + Math.cos(a) * s, this.me.y + Math.sin(a) * s);
      this.van = body('shady', others.shady, p.x - Math.sin(a) * 22, p.y + Math.cos(a) * 22, a, { role: 'van', path, leg: 1 });
      this.cars = this.cars.filter((o) => far(o, this.van) > 80);
      this.cars.push(this.van);
      this.notice = this.lost = 0;
      this.count = 0;
    }
    done() {
      if (this.k + 1 < this.job.steps.length) {
        this.emit('part', this.step);
        this.begin(this.k + 1);
        return;
      }
      this.bank();
      const left = Math.max(0, Math.floor(this.clock || 0)),
        care = this.cargo === null ? 0 : Math.round(this.job.pay * 0.3 * (this.cargo / 100));
      const pay = { base: this.job.pay, time: this.step.decoy ? 0 : left * 6, care, tips: Math.round(this.tips) };
      pay.sum = pay.base + pay.time + pay.care + pay.tips;
      this.save.money += pay.sum;
      const old = this.save.best[this.index] || 0;
      pay.best = pay.sum > old;
      this.save.best[this.index] = Math.max(old, pay.sum);
      if (this.index === this.save.job) this.save.job++;
      if (this.job.last) this.save.done = true;
      this.end('won', pay);
    }
    end(how, why) {
      this.over = how;
      this.emit(how, why);
    }
    fail(why) {
      if (this.over) return;
      if (this.mode === 'free') {
        const fine = Math.min(this.save.money, 150);
        this.save.money -= fine;
        return this.end('fined', fine);
      }
      if (this.mode === 'endless') {
        this.bank();
        return this.end('finished', { why, count: this.drops, sum: Math.round(this.earned + this.tips) });
      }
      this.end('failed', why);
    }
    retry() {
      this.over = null;
      if (this.mode === 'endless') this.endless();
      else this.begin(this.k, true);
    }
    // Deliveries without end, against a clock that every drop winds up a little less.
    endless() {
      this.mode = 'endless';
      this.over = null;
      this.reset(city.places.garage);
      Object.assign(this, { drops: 0, earned: 0, clock: 32, cap: 1, goal: null });
      this.order();
    }
    order() {
      const all = Object.entries(city.places).map(([id, p]) => ({ id, ...p, length: city.length(city.route(this.me.x, this.me.y, p.x, p.y)) }));
      const near = all.filter((p) => p.id !== this.goal?.id && p.length > 700 && p.length < 1500 + this.drops * 120);
      const p = near[Math.floor(this.random() * near.length)];
      this.goal = { ...p, stop: true };
      this.worth = Math.round(p.length / 12);
      this.gain = Math.round((p.length / 150) * Math.max(0.6, 1.12 - this.drops * 0.03) + 2);
      this.clock += this.gain;
      this.way = null;
      this.cap = Math.min(5, 1 + Math.floor(this.drops / 3));
      this.emit('order', this.goal);
    }

    // ---------- each moment ----------
    update(dt, input) {
      if (this.over) return;
      this.t += dt;
      const me = this.me;
      if (this.count > 0) {
        const before = Math.ceil(this.count);
        this.count -= dt;
        if (Math.ceil(this.count) !== before) this.emit('count', Math.ceil(this.count));
        input = {};
      }
      const hot = this.heat / 100;
      me.limit = this.top * (1 + 0.2 * hot);
      me.power = 1 + 0.4 * hot;
      roll(me, input, dt);
      for (const c of this.cars) roll(c, this.count > 0 && c.role === 'rival' ? {} : this.think(c, dt), dt);
      this.crash(dt);
      this.tricks(dt, input);
      this.people(dt);
      this.law(dt);
      this.rules(dt);
      if ((this.wayAge -= dt) <= 0) this.steerBy();
    }
    think(c, dt) {
      if (c.dazed > 0) return { brake: 1 };
      if (c.role === 'cop') return this.cop(c, dt);
      if (c.role === 'block') return {};
      if (c.role === 'rival') {
        const v = this.rule.rival,
          lead = this.standing(c) - this.standing(this.me);
        // They ease off when well ahead and find a little more when far behind.
        c.limit = c.model.top * v * (1 - clamp(lead / 9000, -0.05, 0.09));
        const last = this.step.race[c.gate];
        if (last && far(c, this.gates[c.gate]) < 90 && ++c.gate === this.gates.length) this.rivalDone = c;
        return pilot(c, c.path, dt, { corner: 158 * v, dodge: this.all, hand: true });
      }
      if (c.role === 'van') return pilot(c, c.path, dt, { pace: 132 + 14 * Math.sin(this.t * 0.35), corner: 95, dodge: this.cars });
      return this.commute(c);
    }
    // ---------- traffic ----------
    traffic(least = OUT) {
      const e = city.edges[Math.floor(this.random() * city.edges.length)],
        dir = this.random() < 0.5 ? 1 : -1,
        line = Math.floor(this.random() * e.lanes);
      const a = dir > 0 ? e.a : e.b, b = dir > 0 ? e.b : e.a, half = (n) => (e.dir === 'h' ? n.hx : n.hy);
      const s = half(a) + this.random() * (e.len - half(a) - half(b)),
        p = spot(e, dir, line, s);
      const d = far(p, this.me);
      if (d < least || d > GONE - 60 || this.all.some((c) => far(c, p) < 62)) return (this.misses = (this.misses || 0) + 1) % 200 !== 0;
      const patrols = this.cars.filter((c) => c.role === 'traffic' && c.kind === 'police').length;
      const roll = this.random();
      const kind = patrols < 2 && !this.stars ? 'police' : roll < 0.22 ? 'taxi' : roll < 0.36 ? 'van' : roll < 0.44 && e.kind !== '-' ? 'truck' : 'sedan';
      const c = body(kind, others[kind], p.x, p.y, p.a, { role: 'traffic', e, dir, line, cruise: 88 + this.random() * 30, paint: Math.floor(this.random() * 6), wait: 0 });
      c.next = this.turnOff(c);
      c.vx = Math.cos(p.a) * 80;
      c.vy = Math.sin(p.a) * 80;
      this.cars.push(c);
      return true;
    }
    turnOff(c) {
      const n = c.dir > 0 ? c.e.b : c.e.a,
        ways = n.arms.filter((e) => e !== c.e),
        e = ways[Math.floor(this.random() * ways.length)] || c.e,
        dir = e.a === n ? 1 : -1;
      const bend = swing(heading(e, dir) - heading(c.e, c.dir));
      c.line = clamp(bend > 0.5 ? 9 : bend < -0.5 ? 0 : c.line, 0, c.e.lanes - 1);
      return { e, dir, line: clamp(c.line, 0, e.lanes - 1), bend: Math.abs(bend) > 0.5 };
    }
    commute(c) {
      const n = c.dir > 0 ? c.e.b : c.e.a, a = heading(c.e, c.dir), begin = c.dir > 0 ? c.e.a : c.e.b;
      const s = (c.x - begin.x) * Math.cos(a) + (c.y - begin.y) * Math.sin(a),
        end = c.e.len - (c.e.dir === 'h' ? n.hx : n.hy),
        v = ahead(c);
      if (s > end + 4) {
        Object.assign(c, c.next);
        c.next = this.turnOff(c);
        return { gas: v < 60 ? 1 : 0, steer: c.wheel };
      }
      const reach = 30 + v * 0.22,
        start = (c.next.dir > 0 ? c.next.e.a : c.next.e.b)[c.next.e.dir === 'h' ? 'hx' : 'hy'];
      const goal = s + reach < end + 6 ? spot(c.e, c.dir, c.line, Math.max(s + reach, 20)) : spot(c.next.e, c.next.dir, c.next.line, start + Math.max(4, s + reach - end - 30));
      let wish = c.cruise * (c.e.kind === '#' ? 1.5 : 1);
      if (c.next.bend) wish = Math.min(wish, Math.sqrt(62 ** 2 + 2 * 160 * Math.max(0, end - s - 10)));
      c.red = false;
      if (n.light && s < end - 4 && end - s < 150) {
        const now = light(n, c.e.dir, this.t);
        if (now === 'r' || (now === 'a' && end - s > 45)) (wish = Math.min(wish, Math.sqrt(2 * 170 * Math.max(0, end - s - 24)))), (c.red = true);
      }
      if (c.pushy > 0) c.pushy -= 1 / 60;
      const cos = Math.cos(c.a), sin = Math.sin(c.a);
      for (const o of this.all) {
        if (o === c) continue;
        const dx = o.x - c.x, dy = o.y - c.y;
        if (Math.abs(dx) > 120 || Math.abs(dy) > 120) continue;
        const fx = dx * cos + dy * sin, fy = Math.abs(dy * cos - dx * sin);
        if (fx < 8 || fx > 40 + v * 0.5 || fy > 14 + fx * 0.05) continue;
        if (c.pushy > 0 && o.role === 'traffic') continue;
        const his = o.vx * cos + o.vy * sin;
        wish = Math.min(wish, Math.max(0, his + (fx - c.model.l / 2 - o.model.l / 2 - 8) * 2));
        if (o === this.me && !c.honked && v > 40 && his < 20) (c.honked = 6), this.emit('honk', c);
      }
      if (c.honked) c.honked = Math.max(0, c.honked - 1 / 60);
      c.wait = v < 6 && !c.red ? c.wait + 1 / 60 : 0;
      if (c.wait > 4) (c.pushy = 2), (c.wait = 0);
      const off = swing(Math.atan2(goal.y - c.y, goal.x - c.x) - c.a);
      return { steer: clamp(off * 2.6, -1, 1), gas: v < wish ? 0.8 : 0, brake: v > wish + 6 ? 1 : 0 };
    }
    people(dt) {
      this.cars = this.cars.filter((c) => {
        const d = far(c, this.me);
        if (c.role === 'traffic') return d < GONE && !(c.wait > 3 && d > OUT);
        if (c.role === 'cop') return this.stars ? d < 1250 : d < OUT + 80;
        return c.role !== 'block' || d < 900;
      });
      if (this.cars.filter((c) => c.role === 'traffic').length < this.crowd) this.traffic();
    }

    // ---------- bumps, tricks and heat ----------
    crash(dt) {
      const me = this.me;
      this.hurt = Math.max(0, this.hurt - dt);
      const hit = walls(me);
      if (hit > 40) this.knock(hit, null);
      const list = this.cars;
      for (const c of list) {
        const w = walls(c);
        if (w > 110 && c.role === 'cop') this.emit('thud', c);
      }
      for (let i = 0; i < list.length; i++) {
        const h = bump(me, list[i]);
        if (h > 28) this.knock(h, list[i]);
        if (h > 0) this.near.set(list[i], -1.5);
        for (let j = i + 1; j < list.length; j++) {
          const k = bump(list[i], list[j]);
          if (k > 60) for (const c of [list[i], list[j]]) if (c.role === 'traffic') c.dazed = 0.7;
        }
      }
    }
    knock(power, other) {
      if (this.hurt > 0 && power < 120) return;
      this.hurt = 0.35;
      if (other?.role === 'traffic') other.dazed = 1;
      this.emit('hit', { power, x: this.me.x, y: this.me.y, other });
      if (this.cargo !== null && this.cargo > 0) {
        this.cargo = Math.max(0, this.cargo - (power - 24) * 0.19 * this.me.model.soft * this.rule.knock);
        this.emit('crack', this.cargo);
        if (!this.cargo) return this.fail('cargo');
      }
      if (other === this.van) this.notice += 0.4;
      if (power < 60) return;
      this.heat = Math.max(0, this.heat - power * 0.12);
      if (this.chain) this.emit('drop', this.chain), (this.chain = null);
      this.drift = 0;
      if (other?.kind === 'police') this.alarm += 1;
      else if (other?.role === 'traffic') this.alarm += 0.22;
    }
    tricks(dt, input) {
      const me = this.me, v = speed(me);
      if (Math.abs(me.slide) > 52 && ahead(me) > 90) {
        this.drift += dt;
        this.heat = Math.min(100, this.heat + 15 * dt);
        this.calm = 0;
        if (this.chain) this.chain.t = 3;
      } else if (this.drift > 0) {
        if (this.drift > 0.45) this.trick('drift', this.drift);
        this.drift = 0;
      }
      if (v > 130)
        for (const c of this.cars) {
          const d = far(c, me);
          if (d > 60) {
            // Past it without a scratch
            if (this.near.get(c) > 0) {
              const facing = Math.cos(c.a) * me.vx + Math.sin(c.a) * me.vy < 0;
              this.trick(c.role === 'cop' ? 'cop' : facing ? 'facing' : 'near', 1);
            }
            this.near.delete(c);
            continue;
          }
          const cos = Math.cos(me.a), sin = Math.sin(me.a),
            fx = (c.x - me.x) * cos + (c.y - me.y) * sin, fy = Math.abs((c.y - me.y) * cos - (c.x - me.x) * sin);
          const quick = Math.hypot(me.vx - c.vx, me.vy - c.vy);
          if (Math.abs(fx) < 18 && fy < me.r + c.r + 13 && quick > 100 && !(this.near.get(c) < 0)) this.near.set(c, 1);
        }
      else this.near.clear();
      this.calm += dt;
      if (this.calm > 2.5) this.heat = Math.max(0, this.heat - 5 * dt);
      if (this.chain && (this.chain.t -= dt) <= 0) this.bank();
    }
    trick(kind, size) {
      const chain = (this.chain ||= { n: 0, money: 0, t: 0 });
      chain.n++;
      chain.t = 3;
      const times = Math.min(4, 1 + (chain.n - 1) * 0.25);
      const worth = { drift: 9 * size, near: 8, facing: 14, cop: 18 }[kind];
      chain.money += worth * times * (1 + this.heat / 100);
      if (kind !== 'drift') this.heat = Math.min(100, this.heat + (kind === 'near' ? 8 : 12));
      this.calm = 0;
      this.emit('trick', kind, chain);
    }
    bank() {
      if (!this.chain) return;
      const money = Math.round(this.chain.money);
      this.tips += money;
      if (this.mode === 'free') this.save.money += money;
      this.emit('bank', money, this.chain.n);
      this.chain = null;
    }

    // ---------- police ----------
    wanted(n) {
      n = Math.min(5, n);
      if (n <= this.stars) return;
      this.stars = n;
      this.cool = this.chase = 0;
      this.last = { x: this.me.x, y: this.me.y };
      this.emit('star', n);
    }
    sees(c) {
      const me = this.me, d = far(c, me);
      if (d > 380) return false;
      const roof = city.covered(me.x, me.y);
      if (roof && roof !== city.covered(c.x, c.y)) return false;
      return d < 60 || !city.blocked(c.x, c.y, me.x, me.y);
    }
    law(dt) {
      this.strips(dt);
      const me = this.me,
        patrols = this.cars.filter((c) => c.kind === 'police' && c.role === 'traffic');
      if (this.alarm >= 1) (this.alarm = 0), this.stars < this.cap && this.wanted(this.stars + 1);
      this.alarm = Math.max(0, this.alarm - 0.02 * dt);
      if (!this.stars) {
        // A quiet patrol notices hot driving when it can see it.
        const eye = this.heat > 55 && this.cap && patrols.find((c) => far(c, me) < 300 && this.sees(c));
        this.eyed = eye ? (this.eyed || 0) + dt : 0;
        if (this.eyed > 0.6) this.wanted(1);
        for (const c of this.cars) if (c.role === 'cop' || c.role === 'block') Object.assign(c, { role: 'cop', idle: true });
        return;
      }
      const cops = this.cars.filter((c) => c.role === 'cop'),
        force = this.stars + (this.stars > 3 ? 1 : 0);
      for (const c of patrols) if (far(c, me) < 420 && cops.length < force) cops.push(Object.assign(c, { role: 'cop', idle: false }));
      this.spawnAge -= dt;
      if (cops.length < force && this.spawnAge <= 0 && this.summon()) this.spawnAge = 2.2;
      this.seen = false;
      for (const c of [...cops, ...this.cars.filter((q) => q.role === 'block')]) if ((c.sees = this.sees(c))) this.seen = true;
      if (this.seen) {
        this.last = { x: me.x + me.vx * 0.5, y: me.y + me.vy * 0.5 };
        this.cool = Math.max(0, this.cool - dt * 0.6);
        if ((this.chase += dt) > 24 && this.stars < this.cap) this.wanted(this.stars + 1);
      } else if (!this.step?.decoy) this.cool += dt / ((5 + 1.6 * this.stars) * this.rule.cool * (1 - 0.15 * this.save.up.radio));
      if (this.cool >= 1) {
        this.stars = this.cool = this.alarm = 0;
        this.seen = false;
        this.emit('lost');
        return;
      }
      const held = speed(me) < 28 && cops.some((c) => far(c, me) < 46);
      const before = this.bust;
      this.bust = held ? this.bust + dt : Math.max(0, this.bust - dt * 1.5);
      if (this.bust > 0.25 && before <= 0.25) this.emit('held');
      if (this.bust > this.rule.hold) return this.fail('caught');
      this.traps(dt);
    }
    summon() {
      for (let i = 0; i < 12; i++) {
        const e = city.edges[Math.floor(this.random() * city.edges.length)],
          dir = this.random() < 0.5 ? 1 : -1,
          p = spot(e, dir, 0, e.len * (0.3 + 0.4 * this.random())),
          d = far(p, this.last);
        if (d < OUT || d > 800 || far(p, this.me) < OUT || this.cars.some((c) => far(c, p) < 60)) continue;
        this.cars.push(body('police', others.police, p.x, p.y, p.a, { role: 'cop', off: this.random() * 20 - 10 }));
        return true;
      }
    }
    cop(c, dt) {
      if (c.idle) return pilot(c, (c.path ||= lane(city.route(c.x, c.y, c.x < 2300 ? 200 : 4440, c.y), 11)), dt, { pace: 110, dodge: this.cars });
      const me = this.me, d = far(c, me);
      c.limit = (c.model.top + this.stars * 4) * this.rule.cop;
      if (c.sees && d < 250) {
        c.path = null;
        // Beside a stopped car they stop as well, which leaves a way out.
        if (d < 62 && speed(me) < 45) return { brake: ahead(c) > 5 ? 1 : 0 };
        const t = clamp(d / 420, 0.05, 0.5),
          v = ahead(c);
        if (c.back > 0) {
          c.back -= dt;
          return { brake: 1, steer: c.backTurn };
        }
        const off = swing(Math.atan2(me.y + me.vy * t - c.y, me.x + me.vx * t - c.x) - c.a);
        c.stuck = Math.abs(v) < 12 && d > 44 ? c.stuck + dt : 0;
        if (c.stuck > 0.8) (c.stuck = 0), (c.back = 0.7), (c.backTurn = off > 0 ? -1 : 1);
        const slow = Math.abs(off) > 0.9 && v > 110;
        // They hang back a little rather than ram at full speed.
        const pace = d < 70 ? speed(me) + 70 : 400;
        return { steer: clamp(off * 2.6, -1, 1), gas: slow || v > pace ? 0 : 1, brake: slow || v > pace + 40 ? 1 : 0, hand: Math.abs(off) > 1.3 && v > 130 };
      }
      if (!c.path || (c.think = (c.think || 0) - dt) <= 0) {
        c.think = 0.8 + this.random() * 0.5;
        let to = this.last;
        if (!this.seen && far(c, to) < 130) {
          // Nobody here: look down one of the roads around.
          const a = this.random() * 6.3;
          to = city.nearestEdge(to.x + Math.cos(a) * 420, to.y + Math.sin(a) * 420);
          c.think = 3;
        }
        c.path = lane(city.route(c.x, c.y, to.x, to.y), 11);
        c.leg = c.path.length > 1 ? 1 : 0;
      }
      return pilot(c, c.path, dt, { corner: 150, dodge: this.cars, pace: this.seen ? 400 : 215 });
    }
    // The stretch of road the player is about to reach, out of sight
    onward(d) {
      const me = this.me,
        flat = Math.abs(me.vx) > Math.abs(me.vy),
        sign = Math.sign(flat ? me.vx : me.vy);
      const p = city.nearestEdge(me.x + (flat ? sign * d : 0), me.y + (flat ? 0 : sign * d));
      if (p.d > 60 || (p.e.dir === 'h') !== flat || p.e.kind === '-') return null;
      if ([p.e.a, p.e.b].some((n) => far(n, p) < 90)) return null;
      return { x: p.x, y: p.y, e: p.e, flat, sign };
    }
    traps(dt) {
      const me = this.me, v = speed(me);
      this.spikeAge += dt;
      this.blockAge += dt;
      if (this.stars > 2 && this.spikeAge > 8 && v > 130) {
        const p = this.onward(OUT + 20);
        if (p) {
          // One side of the road stays open.
          const side = this.random() < 0.65 ? 1 : -1, half = p.e.half / 2, o = side * p.sign * (p.flat ? 1 : -1) * half;
          this.spikes.push({ x: p.x + (p.flat ? 0 : o), y: p.y + (p.flat ? o : 0), w: p.flat ? 9 : p.e.half - 4, h: p.flat ? p.e.half - 4 : 9, t: 14 });
          this.spikeAge = 0;
        }
      }
      if (this.stars > 3 && this.blockAge > 13 && v > 130) {
        const p = this.onward(OUT + 90);
        if (p) {
          const gap = this.random() < 0.5 ? -1 : 1;
          for (const k of [0, 1]) {
            const o = gap * (k * 33 - p.e.half + 16);
            this.cars.push(body('police', { ...others.police, mass: 2.2 }, p.x + (p.flat ? 0 : o), p.y + (p.flat ? o : 0), p.flat ? Math.PI / 2 : 0, { role: 'block', off: 0 }));
          }
          this.blockAge = 0;
          this.emit('block');
        }
      }
      for (const c of this.cars) if (c.role === 'block' && ((c.x - me.x) * me.vx + (c.y - me.y) * me.vy < 0 || speed(c) > 30)) (c.role = 'cop'), (c.model = others.police);
    }
    strips(dt) {
      const { me } = this;
      this.spikes = this.spikes.filter((s) => {
        s.t -= dt;
        if (Math.abs(me.x - s.x) < s.w / 2 + 9 && Math.abs(me.y - s.y) < s.h / 2 + 5) {
          me.flat = 5;
          this.emit('flat');
          return false;
        }
        return s.t > 0;
      });
    }

    // ---------- what the jobs ask ----------
    standing(c) {
      const n = this.gates[c.gate];
      return c.gate * 3000 - (n ? far(c, n) : 0);
    }
    get place() {
      return 1 + this.rivals.filter((c) => this.standing(c) > this.standing(this.me)).length;
    }
    rules(dt) {
      if (this.over) return;
      const me = this.me, v = speed(me);
      const index = city.letters.findIndex(([x, y], i) => Math.abs(x - me.x) < 26 && Math.abs(y - me.y) < 26 && !this.save.letters.includes(i));
      if (index >= 0) this.save.letters.push(index), (this.save.money += 60), this.emit('letter', index);
      if (this.clock !== null && this.clock !== undefined && this.mode !== 'free') {
        const before = this.clock;
        this.clock -= dt;
        if (before > 10 !== this.clock > 10) this.emit('hurry');
        if (this.clock <= 0) return this.step?.decoy && this.mode === 'job' ? ((this.clock = 0), this.done()) : this.fail('time');
      }
      if (this.mode === 'free') return this.rings(v);
      const inside = this.goal?.stop && far(me, this.goal) < 48 && v < 150;
      if (this.mode === 'endless') {
        if (!inside) return;
        this.drops++;
        const pay = Math.round(this.worth * (1 + this.heat / 100));
        this.earned += pay;
        this.emit('drop off', pay);
        return this.order();
      }
      const step = this.step;
      if (step.go && inside) return this.done();
      if (step.lose && !this.stars) return this.done();
      if (this.rivals) {
        if (far(me, this.goal) < 84) {
          this.emit('gate', me.gate);
          if (++me.gate === this.gates.length) return this.done();
          this.aimGate();
        }
        if (this.rivalDone) (this.rivalDone = null), this.fail('beaten');
      }
      if (this.van) {
        const d = far(me, this.van);
        const close = d < 88, away = d > 430;
        this.notice = clamp(this.notice + (close ? 0.42 : -0.1) * dt, 0, 1);
        this.lost = clamp(this.lost + (away ? 0.22 : -0.3) * dt, 0, 1);
        this.goal = { x: this.van.x, y: this.van.y, van: true };
        if (this.notice >= 1) return this.fail('noticed');
        if (this.lost >= 1) return this.fail('gone');
        if (far(this.van, this.van.path.at(-1)) < 60) return this.done();
      }
    }
    rings(v) {
      const me = this.me,
        garage = far(me, city.places.garage) < 48,
        offer = this.goal && far(me, this.goal) < 48;
      if (this.held) {
        if (!garage && !offer) this.held = false;
        return;
      }
      if (v > 150 || (!garage && !offer)) return;
      if (this.stars && this.seen) return;
      this.held = true;
      if (this.stars) (this.stars = 0), this.emit('lost');
      this.bank();
      this.emit(offer ? 'offer' : 'garage', this.goal?.offer);
    }
    // The line on the road that shows the way
    steerBy() {
      this.wayAge = 0.4;
      const g = this.goal;
      this.way = g && !g.van ? city.route(this.me.x, this.me.y, g.x, g.y) : null;
    }
  }

  const api = { Night, cars, parts, PRICES, others, newSave, buyCar, buyPart, pilot, lane, roll, body, walls, light, speed, ahead, swing, far, clamp, CYCLE };
  if (node) module.exports = api;
  else window.CityRace = api;
})();
