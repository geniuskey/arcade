'use strict';
// Rules of the race, without any DOM. Metres and seconds; a car is a place along the road (s), across it (x) and above it (y).
(() => {
  const SEG = 5, // length of one piece of road
    G = 24,
    TOP = 56, // m/s with no upgrades
    TURN = 13, // sideways speed the tyres can give
    SLIDE = 20, // and while drifting
    PUSH = 0.5; // how hard a bend throws the car out
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mod = (a, n) => ((a % n) + n) % n;

  // ---------- roads ----------
  // Ground under the tyres: how much grip and top speed is left.
  const ground = {
    dirt: { grip: 1, top: 1 },
    off: { grip: 0.8, top: 0.55 },
    mud: { grip: 0.6, top: 0.66 },
    water: { grip: 0.75, top: 0.72 },
    sand: { grip: 0.85, top: 0.7 },
    ice: { grip: 0.3, top: 1 },
    lava: { grip: 1, top: 1 },
  };
  class Road {
    constructor() {
      this.h = [0];
      this.slopes = {}; // nodes whose slope is not the average of their neighbours
      this.segs = [];
      this.rocks = [];
      this.kicks = [];
    }
    get end() {
      return this.h[this.h.length - 1];
    }
    // n pieces of road, bending with radius r (right is positive), rising by dy. zones: [kind, left, right] as shares of the width.
    go(n, { r = 0, dy = 0, zones = [], w = 7, fork = 0, gap = false } = {}) {
      const from = this.end;
      for (let i = 0; i < n; i++) {
        const u = (i + 1) / n,
          ease = Math.min(1, ((i + 0.5) / n) * 4, (1 - (i + 0.5) / n) * 4);
        this.segs.push({ curve: r ? ease / r : 0, w: fork ? 7 + 6.5 * Math.min(1, ((i + 0.5) / n) * 6, (1 - (i + 0.5) / n) * 6) : w, zones, fork: fork && u > 0.17 && u < 0.86 ? fork : 0, gap });
        this.h.push(from + (dy * (1 - Math.cos(Math.PI * u))) / 2);
      }
      return this;
    }
    // A hill: at speed the car leaves the ground on its far side.
    crest(n, high, o = {}) {
      return this.go(n, { ...o, dy: high }).go(n, { ...o, dy: -high });
    }
    // A ramp with a clean edge. gap: pieces of nothing behind it. down: the landing slopes away by this much.
    kick(high, gap = 0, down = 0, o = {}) {
      const base = this.end,
        at = this.h.length - 1;
      for (let i = 1; i <= 5; i++) {
        this.segs.push({ curve: 0, w: 7, zones: [], fork: 0, ramp: true });
        this.h.push(base + high * (i / 5) ** 1.6);
      }
      this.slopes[at + 5] = (high * 1.6) / 25;
      this.kicks.push(at + 5);
      this.segs.push({ curve: 0, w: 7, zones: [], fork: 0, gap: gap > 0 });
      this.h.push(base);
      this.slopes[at + 6] = 0;
      if (gap) this.go(gap, { gap: true });
      return this.go(12, { ...o, dy: -down });
    }
    // The way parts. The inside (side) is shorter but rough.
    fork(n, side, o) {
      return this.go(n, { ...o, fork: side });
    }
    rock(back, ...xs) {
      for (const x of xs) this.rocks.push({ s: (this.segs.length - back) * SEG, x });
      return this;
    }
    close() {
      const N = this.segs.length,
        off = this.end;
      this.h = this.h.slice(0, N).map((h, i) => h - (off * i) / N);
      this.slope = this.h.map((_, i) => this.slopes[i] ?? (this.h[(i + 1) % N] - this.h[mod(i - 1, N)]) / (2 * SEG));
      this.length = N * SEG;
      return this;
    }
    seg(s) {
      return this.segs[Math.floor(mod(s, this.length) / SEG)];
    }
    // Smooth height and slope between the nodes
    at(s) {
      const N = this.segs.length,
        p = mod(s, this.length) / SEG,
        i = Math.floor(p) % N,
        j = (i + 1) % N,
        u = p - Math.floor(p);
      const a = this.h[i],
        b = this.h[j],
        m = this.slope[i] * SEG,
        n = this.slope[j] * SEG;
      const y = a * (2 * u ** 3 - 3 * u * u + 1) + m * (u ** 3 - 2 * u * u + u) + b * (3 * u * u - 2 * u ** 3) + n * (u ** 3 - u * u);
      const dy = a * (6 * u * u - 6 * u) + m * (3 * u * u - 4 * u + 1) + b * (6 * u - 6 * u * u) + n * (3 * u * u - 2 * u);
      return { y, slope: dy / SEG };
    }
    under(s, x) {
      const g = this.seg(s);
      if (Math.abs(x) > g.w) return 'off';
      for (const [kind, a, b] of g.zones) if (x >= a * g.w && x <= b * g.w) return kind;
      return 'dirt';
    }
  }
  const tracks = [
    {
      id: 'canyon', name: '붉은 협곡', laps: 3, note: '완만한 언덕과 넓은 길. 날아오른 뒤 코를 땅의 기울기에 맞추는 법을 익히세요.',
      build: (r) => r.go(26).crest(9, 5).go(8).go(26, { r: 170 }).go(10).kick(3, 0, 5).go(14, { dy: 5 }).go(30, { r: -115 }).go(8).crest(10, 7).go(8)
        .fork(34, 1, { r: 260, zones: [['sand', 0.3, 0.7]] }).go(10).go(26, { r: -210, dy: 6 }).kick(3, 0, 6).go(26, { r: 105 }).go(12, { zones: [['sand', -1, -0.2]] }).go(24, { r: -240 }).go(14),
    },
    {
      id: 'dunes', name: '노을 사막', laps: 3, note: '모래 언덕이 줄지어 있습니다. 부드러운 모래에 바퀴가 빠지면 속도가 뚝 떨어집니다.',
      build: (r) => r.go(24).crest(8, 6).crest(8, 6).go(10, { zones: [['sand', 0.1, 1]] }).go(26, { r: -130 }).go(8).crest(10, 9).go(8).go(24, { r: 150, zones: [['sand', -1, -0.35]] })
        .fork(34, -1, { r: -230, zones: [['sand', -0.75, -0.45]] }).go(8).kick(3.4, 3, 7).go(18, { dy: 7 }).go(30, { r: 100 }).go(8, { zones: [['sand', -0.4, 0.5]] }).crest(8, 6).crest(8, 7).go(26, { r: -170 }).go(16),
    },
    {
      id: 'jungle', name: '진흙 밀림', laps: 3, note: '개울과 진흙탕이 길을 막습니다. 마른 쪽을 골라 달리거나, 아예 날아서 넘어가세요.',
      build: (r) => r.go(24).go(24, { r: 120 }).go(12, { zones: [['mud', -1, 0]] }).kick(2.8, 0, 3, { zones: [['water', -1, 1]] }).go(8).go(28, { r: -105 }).go(8, { zones: [['mud', 0.1, 1]] }).crest(9, 6)
        .go(20, { r: 160, zones: [['mud', -0.3, 0.25]] }).fork(36, 1, { r: 230, zones: [['mud', 0.25, 0.6]] }).go(8).go(12, { zones: [['water', -1, 1]] }).go(24, { r: -140, dy: 8 }).kick(3.2, 4, 8).go(26, { r: 110 }).go(10, { zones: [['mud', -1, -0.1]] }).crest(9, 7).go(22, { r: -190 }).go(14),
    },
    {
      id: 'snow', name: '눈보라 고개', laps: 3, note: '푸른 얼음 위에서는 거의 꺾이지 않습니다. 얼음에 들어서기 전에 방향을 잡아 두세요.',
      build: (r) => r.go(24, { dy: 4 }).go(26, { r: -140, dy: 8 }).go(8, { zones: [['ice', -0.6, 0.6]] }).crest(9, 7).go(28, { r: 105 }).go(10).kick(3.4, 4, 9).go(10).go(22, { r: 190, zones: [['ice', -1, -0.1]] })
        .crest(10, 9).fork(36, -1, { r: -240, zones: [['ice', -0.85, -0.4]] }).go(8).go(28, { r: 100, dy: 5 }).go(8).crest(8, 6).crest(8, 6).go(26, { r: -115 }).go(12, { zones: [['ice', 0, 1]] }).go(12),
    },
    {
      id: 'volcano', name: '용암 고원', laps: 3, note: '갈라진 틈에서 용암이 샙니다. 밟으면 차가 튀어 오르고 속도를 잃습니다.',
      build: (r) => r.go(24).go(26, { r: 125 }).go(8, { zones: [['lava', -0.9, -0.4]] }).kick(3.6, 5, 8).go(18, { dy: 8 }).go(30, { r: -95 }).go(8, { zones: [['lava', 0.3, 0.8]] }).crest(9, 8).crest(9, 8)
        .fork(38, 1, { r: 220, zones: [['lava', 0.45, 0.6]] }).go(8).go(28, { r: 98, dy: 6 }).go(8, { zones: [['lava', -0.25, 0.25]] }).kick(3.4, 4, 6).go(28, { r: -110 }).go(8).crest(10, 9).go(22, { r: 180 }).go(12),
    },
    {
      id: 'night', name: '별밤 결승', laps: 3, note: '전조등이 닿는 곳만 보입니다. 길가의 반사판이 다음 굽이를 알려 줍니다.',
      build: (r) => r.go(24).crest(9, 7).go(28, { r: -100 }).go(8).kick(3.6, 5, 9).go(16, { dy: 9 }).go(26, { r: 110, zones: [['mud', -0.3, 0.1]] }).go(8).crest(8, 7).crest(8, 7).go(30, { r: 92 }).go(8, { zones: [['water', -1, 0.1]] })
        .fork(38, -1, { r: -220, zones: [['sand', -0.65, -0.4]] }).go(8).crest(10, 10).go(28, { r: -96 }).go(10).kick(3.6, 5, 7).go(18, { dy: 5 }).go(26, { r: 130 }).go(14),
    },
  ];
  const roads = {};
  const road = (i) => (roads[i] ||= tracks[i].build(new Road()).close());

  // ---------- drivers ----------
  // drift, land: how well (0..1). line: how close to the best line. bold: takes the short way, uses nitro early.
  const rivals = [
    { id: 'rock', name: '바위', color: 'red', motto: '비켜서지 않는다', pace: 0.955, drift: 0.55, land: 0.5, line: 0.5, bold: 0.2, mass: 1.8 },
    { id: 'fox', name: '모래여우', color: 'orange', motto: '굽이가 많을수록 좋다', pace: 0.955, drift: 1, land: 0.55, line: 0.9, bold: 0.7, mass: 0.9 },
    { id: 'glider', name: '날다람쥐', color: 'green', motto: '땅보다 하늘이 편하다', pace: 0.96, drift: 0.6, land: 1, line: 0.6, bold: 0.6, mass: 0.8 },
    { id: 'bolt', name: '번개', color: 'blue', motto: '일단 밟고 본다', pace: 0.985, drift: 0.5, land: 0.45, line: 0.5, bold: 1, mass: 1 },
    { id: 'moss', name: '이끼', color: 'teal', motto: '서두르면 넘어진다', pace: 0.94, drift: 0.7, land: 0.75, line: 0.8, bold: 0, mass: 1.1 },
    { id: 'shade', name: '그림자', color: 'purple', motto: '지난 시즌 우승자', pace: 0.99, drift: 0.95, land: 0.9, line: 0.9, bold: 0.8, mass: 1 },
  ];
  const levels = { easy: { pace: 0.9 }, normal: { pace: 0.985 }, hard: { pace: 1.03 } };
  const parts = {
    engine: { name: '엔진', note: '최고 속도와 가속' },
    tyres: { name: '타이어', note: '굽이를 버티는 힘' },
    springs: { name: '완충기', note: '착지가 너그러워짐' },
    tank: { name: '니트로 통', note: '더 많이, 더 오래' },
  };
  const PRICES = [300, 600, 1000];
  const POINTS = [10, 8, 6, 4, 3, 2, 1];
  const PRIZE = [700, 550, 450, 350, 280, 220, 180];

  class Race {
    constructor({ track = 0, level = 'normal', players = 1, solo = false, up = {}, round = 0, laps, emit = () => {}, random = Math.random }) {
      this.track = track;
      this.road = road(track);
      this.laps = laps || tracks[track].laps;
      this.goal = solo ? Infinity : this.laps * this.road.length;
      this.level = level;
      this.emit = emit;
      this.random = random;
      this.t = -3;
      this.over = false;
      const field = solo ? [] : players > 1 ? rivals.slice(1, 5) : rivals;
      this.cars = [
        ...field.map((r, i) => this.car({ ...r, rival: true, up: { engine: Math.min(3, round * 0.6), tyres: Math.min(3, round * 0.5), springs: Math.min(3, 1 + round * 0.2), tank: Math.min(3, round * 0.4) } }, i)),
        ...Array.from({ length: players }, (_, i) => this.car({ id: 'p' + (i + 1), name: players > 1 ? `${i + 1}P` : '나', color: i ? 'pink' : 'yellow', pace: 1, mass: 1, player: i, up }, field.length + i)),
      ];
      this.players = this.cars.filter((c) => c.player !== undefined);
      this.sort();
    }
    car(who, i) {
      const up = { engine: 0, tyres: 0, springs: 0, tank: 0, ...who.up };
      return {
        ...who, skill: who, up, s: -7 - Math.floor(i / 2) * 9 - (i % 2) * 4, x: i % 2 ? 3 : -3, y: 0, v: 0, vx: 0, vy: 0, slope: 0,
        air: false, flown: 0, pitch: 0, drift: 0, slid: 0, loose: 0, nitro: 0.35, burn: false, stun: 0, scorch: 0, wobble: 0,
        lap: 0, lapAt: 0, best: Infinity, done: 0, place: 1, perfects: 0, boost: 0, on: 'dirt', mind: { x: 0, wait: 0, err: 0 },
      };
    }
    sort() {
      this.order = [...this.cars].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.s - a.s);
      this.order.forEach((c, i) => (c.place = i + 1));
    }
    update(dt, inputs = []) {
      if (this.over) return;
      const was = this.t;
      this.t += dt;
      if (this.t < 0) {
        if (Math.floor(was) !== Math.floor(this.t)) this.emit('count', -Math.floor(this.t));
        for (const c of this.cars) c.y = this.road.at(c.s).y;
        return;
      }
      if (was < 0) this.emit('go');
      for (const c of this.cars) {
        const mine = c.player !== undefined && !c.done;
        this.drive(c, mine ? inputs[c.player] || {} : this.think(c, c.player !== undefined ? rivals[4] : c.skill, dt), dt);
      }
      this.bump(dt);
      this.sort();
      if (this.players.every((c) => c.done && this.t > c.done + 1.6)) this.over = true;
    }

    // ---------- one car ----------
    drive(c, input, dt) {
      const R = this.road,
        seg = R.seg(c.s),
        k = seg.curve;
      c.stun = Math.max(0, c.stun - dt);
      c.scorch = Math.max(0, c.scorch - dt);
      c.boost = Math.max(0, c.boost - dt);
      const steer = c.stun ? 0 : clamp(input.steer || 0, -1, 1),
        gas = input.gas && !c.stun,
        brake = input.brake && !c.stun;
      c.steer = steer;
      const chase = c.rival ? this.chase(c) : 1;
      const top = (TOP + c.up.engine * 1.5) * c.pace * (c.rival ? levels[this.level].pace * chase : 1);
      const push = k * c.v * c.v * PUSH;
      if (c.air) {
        // Nose up with the brake, down with gas or nitro.
        const turn = c.auto ? (input.nitro ? -1 : 0) + (brake ? 1 : 0) : (gas || input.nitro ? -1 : 0) + (brake ? 1 : 0);
        c.pitch = clamp(c.pitch + turn * 0.95 * dt, -0.9, 0.9);
        c.vx += (steer * 5 - push * 0.6 - c.vx) * Math.min(1, dt * 1.6);
        c.vy -= G * dt;
        c.y += c.vy * dt;
        c.flown += dt;
        c.burn = false;
        c.v -= c.v * 0.02 * dt;
      } else {
        const on = (c.on = R.under(c.s, c.x)),
          soil = ground[on];
        const hard = (1 + c.up.tyres * 0.05) * soil.grip;
        // drifting
        if (!c.drift && brake && steer && c.v > 24 && on !== 'off') (c.drift = Math.sign(steer)), (c.slid = 0), (c.loose = 0), this.emit('drift', c);
        if (c.drift) {
          c.loose = steer * c.drift > 0 ? 0 : c.loose + dt;
          c.slid += dt;
          c.nitro = Math.min(this.tank(c), c.nitro + dt * 0.24 * clamp(Math.max(0, push * c.drift) / 12, 0, 1.3));
          if (steer * c.drift < 0 || c.loose > 0.28 || c.v < 18 || on === 'off') {
            if (c.slid > 0.9 && c.v > 18 && on !== 'off') this.kick(c, 3, 0.5);
            c.drift = 0;
          }
        }
        const hold = c.drift ? c.drift * (steer * c.drift > 0 ? 1 : 0.45) * SLIDE : steer * TURN;
        const want = hold * hard * Math.min(1, c.v / 22) - push;
        c.vx += (want - c.vx) * Math.min(1, dt * 8 * soil.grip);
        // speed
        c.burn = !!input.nitro && c.nitro > 0 && !c.stun && !brake;
        if (c.burn) c.nitro = Math.max(0, c.nitro - dt * 0.4);
        const limit = top * soil.top * (c.burn ? 1.27 : 1) * (c.drift ? 0.965 : 1);
        if (c.v > limit) c.v += (limit - c.v) * Math.min(1, dt * (soil.top < 1 ? 2.4 : 0.9));
        else if (gas || c.burn) c.v += (c.burn ? 26 : 17 + c.up.engine) * (1.06 - c.v / limit) * dt;
        else c.v -= 5 * dt;
        if (brake && !c.drift) c.v -= 30 * dt;
        c.v = Math.max(0, c.v - c.slope * G * 0.3 * dt);
        if (on === 'lava' && !c.scorch) {
          c.scorch = 1.2;
          c.v *= 0.6;
          c.drift = 0;
          Object.assign(c, { air: true, vy: 7, flown: 0, pitch: 0.25 });
          this.emit('burn', c);
        }
      }
      // The short side of a fork really is shorter.
      const cut = seg.fork && c.x * seg.fork > 0 ? 1.2 : 1;
      const from = c.s;
      c.s += c.v * cut * dt;
      c.x += c.vx * dt;
      c.wobble += (c.vx - c.wobble) * Math.min(1, dt * 9);
      this.walls(c);
      const here = R.at(c.s);
      if (c.air) {
        if (c.y <= here.y && c.vy < c.v * here.slope + 1) this.land(c, here);
      } else {
        // The road falls away faster than gravity can pull.
        if (c.v > 12 && (c.slope - here.slope) * c.v > G * dt * 1.25) Object.assign(c, { air: true, flown: 0, vy: c.v * c.slope, pitch: Math.atan(c.slope), drift: 0 });
        else c.y = here.y;
        if (!c.air) c.pitch += (Math.atan(here.slope) - c.pitch) * Math.min(1, dt * 14);
      }
      c.slope = here.slope;
      if (Math.floor(from / R.length) < Math.floor(c.s / R.length)) this.crossed(c);
    }
    tank(c) {
      return 1 + c.up.tank * 0.2;
    }
    kick(c, dv, time) {
      c.v += dv;
      c.boost = Math.max(c.boost, time);
    }
    walls(c) {
      const g = this.road.seg(c.s);
      if (g.fork && Math.abs(c.x) < 1.6 && !(c.air && c.y - this.road.at(c.s).y > 1.6)) {
        c.x = c.x < 0 ? -1.6 : 1.6;
        c.vx = c.x * 2;
        c.v *= 0.985;
      }
      const edge = g.w + 9;
      if (Math.abs(c.x) > edge) {
        c.x = Math.sign(c.x) * edge;
        c.vx *= -0.3;
        if (c.v > 22) (c.v *= 0.6), (c.stun = 0.4), this.emit('crash', c);
      }
    }
    land(c, here) {
      c.air = false;
      c.y = here.y;
      const gap = this.road.seg(c.s).gap;
      if (gap) {
        // Into the hole: set down again behind it.
        while (this.road.seg(c.s).gap) c.s += SEG;
        Object.assign(c, { v: 12, vx: 0, x: clamp(c.x, -3, 3), stun: 0.9, pitch: 0, y: this.road.at(c.s).y });
        return this.emit('fall', c);
      }
      if (c.flown < 0.32) return;
      const off = Math.abs(c.pitch - Math.atan(here.slope)),
        soft = 1 + c.up.springs * 0.14;
      const hop = c.flown;
      if (off < 0.11 * soft) {
        c.perfects++;
        c.nitro = Math.min(this.tank(c), c.nitro + 0.16 + Math.min(0.14, hop * 0.08));
        this.kick(c, 5 + Math.min(4, hop * 3), 0.9);
        this.emit('perfect', c);
      } else if (off < 0.2 * soft) (c.v *= 0.94), this.emit('land', c);
      else if (off < 0.62 * soft) (c.v *= 0.72), (c.stun = 0.15), this.emit('rough', c);
      else (c.v *= 0.35), (c.stun = 0.9), this.emit('crash', c);
    }
    crossed(c) {
      const lap = Math.floor(c.s / this.road.length);
      if (lap > c.lap) {
        if (lap > 0) {
          const time = this.t - c.lapAt;
          c.last = time;
          c.best = Math.min(c.best, time);
          this.emit('lap', c);
        }
        c.lap = lap;
        c.lapAt = this.t;
        if (c.s >= this.goal && !c.done) (c.done = this.t), this.emit('finish', c);
      }
    }
    // Rivals ease off far ahead and press on far behind.
    chase(c) {
      const lead = Math.max(...this.players.map((p) => p.s));
      return clamp(1 - (c.s - lead) * (c.s > lead ? 0.0003 : 0.0002), 0.93, 1.03);
    }
    bump() {
      const L = this.cars;
      for (let i = 0; i < L.length; i++)
        for (let j = i + 1; j < L.length; j++) {
          const a = L[i],
            b = L[j],
            ds = b.s - a.s,
            dx = b.x - a.x;
          if (Math.abs(ds) > 3.6 || Math.abs(dx) > 2 || Math.abs(a.y - b.y) > 1.4) continue;
          const share = b.mass / (a.mass + b.mass);
          if (Math.abs(dx) > 1.1 || Math.abs(ds) < 1.8) {
            const side = dx >= 0 ? 1 : -1,
              hit = Math.max(3, Math.abs(a.vx - b.vx));
            a.vx -= side * hit * share;
            b.vx += side * hit * (1 - share);
            a.x -= side * (2 - Math.abs(dx)) * share;
            b.x += side * (2 - Math.abs(dx)) * (1 - share);
          } else {
            const [back, front] = ds > 0 ? [a, b] : [b, a],
              v = back.v;
            if (v > front.v) (back.v = front.v * 0.96), (front.v += (v - front.v) * 0.5);
            back.s = Math.min(back.s, front.s - 3.6);
          }
          if (!a.hitAt || this.t - a.hitAt > 0.5) (a.hitAt = this.t), this.emit('bump', a, b);
        }
    }

    // ---------- the mind of a rival ----------
    // Uses the same pedals as a player.
    think(c, skill, dt) {
      const R = this.road,
        m = c.mind,
        out = { gas: true, brake: false, steer: 0, nitro: false };
      const seg = R.seg(c.s);
      if (c.air) {
        if (!m.flying) (m.flying = true), (m.err = (this.random() - 0.5) * 1.1 * (1 - skill.land) ** 1.2);
        const off = c.pitch - Math.atan(this.touchdown(c).slope) - m.err;
        out.gas = off > 0.03;
        out.brake = off < -0.03;
        return out;
      }
      m.flying = false;
      let bend = 0;
      for (let i = 1; i <= 7; i++) bend += R.seg(c.s + i * SEG).curve / 7;
      if ((m.wait -= dt) <= 0) {
        m.wait = 0.16;
        const w = R.seg(c.s + 25).w;
        const line = clamp(bend * 90, -0.6, 0.6) * skill.line;
        let least = Infinity;
        for (const f of [-0.78, -0.55, -0.3, 0, 0.3, 0.55, 0.78]) {
          let cost = Math.abs(f - line) * 2 + Math.abs(f * w - c.x) * 0.06;
          for (let i = 1; i <= 14; i++) {
            const g = R.seg(c.s + i * SEG);
            for (const [kind, a, b] of g.zones) if (f > a - 0.13 && f < b + 0.13) cost += kind === 'lava' ? 1.2 : 0.32;
            if (g.fork) cost += f * g.fork > 0 ? (skill.bold > 0.4 ? -0.25 : 0.4) : 0;
            if (g.fork && Math.abs(f * g.w) < 2.4) cost += 1;
          }
          for (const o of this.cars) if (o !== c && o.s > c.s && o.s - c.s < 22 && o.v < c.v + 1 && Math.abs(o.x - f * w) < 2.6) cost += 1.3 / skill.mass || 1.3;
          if (cost < least) (least = cost), (m.x = f * w);
        }
      }
      const soil = ground[c.on] || ground.dirt,
        hard = (1 + c.up.tyres * 0.05) * soil.grip;
      const push = Math.max(...[0, 10, 22].map((d) => Math.abs(R.seg(c.s + d).curve))) * c.v * c.v * PUSH;
      const now = seg.curve * c.v * c.v * PUSH;
      const want = (m.x - c.x) * 2.6 + now; // sideways speed needed from the tyres
      if (c.drift) {
        out.steer = want * c.drift > SLIDE * 0.62 * hard ? c.drift : 0;
        if (Math.abs(now) < 5 && want * c.drift < 4) out.steer = -c.drift;
      } else {
        out.steer = Math.abs(want) < 1.5 ? 0 : clamp(want / (TURN * hard), -1, 1);
        const too = push > TURN * hard * 0.92;
        if (too && Math.abs(now) > 6 && skill.drift > 0.3) {
          if (m.slip !== seg) (m.slip = seg), (m.dare = this.random() < skill.drift);
          if (m.dare) (out.steer = Math.sign(now)), (out.brake = true);
          else (out.brake = push > TURN * hard * 1.05), (out.gas = false);
        } else if (too && push > (skill.drift > 0.3 ? SLIDE : TURN) * hard * 0.98) (out.brake = true), (out.gas = false), (out.steer = 0);
      }
      out.nitro = Math.abs(bend) < 0.0035 && !c.drift && (c.nitro > (skill.bold > 0.6 ? 0.25 : 0.5) || c.burn) && c.on === 'dirt';
      return out;
    }
    // Where and on what slope a flying car will come down
    touchdown(c) {
      let { s, y, vy } = c;
      for (let i = 0; i < 90; i++) {
        s += c.v / 30;
        vy -= G / 30;
        y += vy / 30;
        const g = this.road.at(s);
        if (y <= g.y) return { s, ...g };
      }
      return { s, ...this.road.at(s) };
    }
  }

  // ---------- the season ----------
  const newSeason = () => ({ round: 0, money: 0, up: { engine: 0, tyres: 0, springs: 0, tank: 0 }, points: Object.fromEntries([...rivals.map((r) => r.id), 'p1'].map((id) => [id, 0])), wins: 0 });
  function score(season, order) {
    order.forEach((c, i) => {
      season.points[c.id] += POINTS[i];
      if (c.id === 'p1') (season.money += PRIZE[i] + c.perfects * 15), (season.wins += i === 0 ? 1 : 0);
    });
    season.round++;
    return season;
  }
  const table = (season) => Object.entries(season.points).sort((a, b) => b[1] - a[1] || (a[0] === 'p1' ? -1 : 1));
  function buy(season, part) {
    const level = season.up[part];
    if (level >= PRICES.length || season.money < PRICES[level]) return false;
    season.money -= PRICES[level];
    season.up[part]++;
    return true;
  }

  const api = { Race, Road, road, tracks, rivals, levels, parts, PRICES, POINTS, PRIZE, SEG, G, TOP, ground, clamp, mod, newSeason, score, table, buy };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Offroad = api;
})();
