'use strict';
// Rules of the siege, without any DOM. Distances are in tiles, time in seconds.
(() => {
  const { islands, storm, rows } = typeof module !== 'undefined' ? require('./maps.js') : window.IslandMaps;
  const N = 18;
  const levels = { easy: { hp: 0.64, castle: 30, gold: 1.15 }, normal: { hp: 1, castle: 20, gold: 1 }, endless: { hp: 1, castle: 20, gold: 1 } };

  // Four steps each: first, better, and one of two masters.
  const towers = {
    ballista: { name: '쇠뇌', about: '빠르고 정확합니다. 배와 해적 모두 쏩니다.', steps: [
      { cost: 60, dmg: 10, every: 0.9, range: 3.5 },
      { cost: 55, dmg: 18, every: 0.8, range: 3.9 },
      { cost: 130, dmg: 62, every: 1.7, range: 4.8, ships: 1.5, hold: 0.9, name: '작살포', about: '배에 큰 피해를 주고 잠시 붙들어 둡니다.' },
      { cost: 125, dmg: 17, every: 0.75, range: 4, shots: 3, name: '연노', about: '한 번에 세 표적을 쏩니다.' }] },
    cannon: { name: '대포', about: '느리지만 떨어진 자리 둘레를 함께 부숩니다.', steps: [
      { cost: 95, dmg: 24, every: 1.9, range: 3.3, blast: 0.95 },
      { cost: 85, dmg: 42, every: 1.8, range: 3.6, blast: 1 },
      { cost: 170, dmg: 105, every: 3, range: 5.6, min: 1.6, blast: 1.6, name: '구포', about: '아주 멀리, 아주 크게. 가까운 적은 못 쏩니다.' },
      { cost: 165, dmg: 38, every: 0.75, range: 3.8, blast: 0.85, name: '연발포', about: '쉬지 않고 쏘아 댑니다.' }] },
    tavern: { name: '주막', about: '민병이 가까운 길목을 막아섭니다.', steps: [
      { cost: 75, men: 2, hp: 45, dmg: 5, range: 2.6 },
      { cost: 65, men: 3, hp: 65, dmg: 8, range: 2.6 },
      { cost: 135, men: 3, hp: 190, dmg: 19, range: 2.8, knight: true, name: '기사단', about: '여간해선 물러서지 않습니다.' },
      { cost: 125, men: 3, hp: 75, dmg: 13, range: 2.8, bow: 2.4, name: '사냥꾼', about: '길목을 막으면서 활로도 쏩니다.' }] },
    light: { name: '등대', about: '안개 배를 드러내고, 비춘 적을 늦춥니다. 비춘 적은 더 아파합니다.', steps: [
      { cost: 70, range: 3.6, slow: 0.2, mark: 0.15 },
      { cost: 60, range: 4.1, slow: 0.28, mark: 0.2 },
      { cost: 140, range: 4.3, slow: 0.28, mark: 0.2, ray: 44, name: '거울 등대', about: '모은 빛으로 한 적을 태웁니다. 오래 비출수록 뜨겁습니다.' },
      { cost: 115, range: 5.6, slow: 0.4, mark: 0.32, name: '큰 안개등', about: '훨씬 넓게, 훨씬 강하게 비춥니다.' }] },
    oil: { name: '기름 솥', about: '길과 갯벌에 불붙은 기름을 끼얹습니다. 좌초한 배도 탑니다.', steps: [
      { cost: 85, every: 3, range: 2.8, pool: 0.95, last: 3, burn: 15 },
      { cost: 75, every: 2.8, range: 3, pool: 1.05, last: 3.2, burn: 26 },
      { cost: 150, every: 2.8, range: 3.4, pool: 1.5, last: 3.6, burn: 46, name: '불바다', about: '넓게 번져 오래 탑니다.' },
      { cost: 125, every: 2.6, range: 3.3, pool: 1.25, last: 4.5, burn: 24, mire: 0.55, name: '끈끈한 기름', about: '타면서 발을 묶고 갑옷을 벗깁니다.' }] },
    whirl: { name: '소용돌이', about: '바다에만 놓습니다. 지나는 배를 붙잡고 갉아먹습니다.', sea: true, steps: [
      { cost: 80, range: 1.7, slow: 0.38, grind: 11 },
      { cost: 70, range: 1.85, slow: 0.46, grind: 20 },
      { cost: 150, range: 2, slow: 0.46, grind: 24, gulp: 170, every: 8, name: '바다의 입', about: '8초마다 약해진 배 하나를 통째로 삼킵니다.' },
      { cost: 130, range: 2.1, slow: 0.5, grind: 22, freeze: 1.7, every: 5.5, name: '서리 소용돌이', about: '둘레의 배를 되풀이해 얼립니다.' }] },
    bell: { name: '종탑', about: '둘레의 탑이 더 빨리 쏘고, 멈춘 탑은 금세 깨어납니다.', steps: [
      { cost: 90, range: 2.4, haste: 0.16 },
      { cost: 80, range: 2.7, haste: 0.26 },
      { cost: 150, range: 2.9, haste: 0.32, might: 0.25, name: '전쟁의 종', about: '둘레의 탑이 더 세게 쏩니다.' },
      { cost: 130, range: 3, haste: 0.28, toll: 1.5, every: 7, tax: 18, name: '새벽 종', about: '울릴 때마다 해적을 얼어붙게 하고, 물결마다 금을 모읍니다.' }] },
  };
  // load: who comes ashore. pay: gold for sinking it.
  const ships = {
    s: { name: '돛단배', hp: 62, speed: 0.85, pay: 9, load: ['raider', 'raider', 'raider'], gap: 2.4 },
    l: { name: '쾌속정', hp: 42, speed: 1.45, pay: 7, load: ['runner', 'runner'], gap: 1.6 },
    g: { name: '범선', hp: 270, speed: 0.55, pay: 24, load: ['brute', 'raider', 'raider', 'brute', 'raider'], gap: 4.5 },
    f: { name: '안개 배', hp: 95, speed: 0.8, pay: 13, load: ['raider', 'runner', 'raider'], gap: 2.6, fog: true },
    u: { name: '포함', hp: 230, armor: 6, speed: 0.55, pay: 26, load: ['raider', 'raider'], gap: 5, guns: 5 },
    b: { name: '불배', hp: 90, speed: 1.15, pay: 11, load: [], gap: 2.6, fire: true },
    I: { name: '철갑함', hp: 1250, armor: 7, speed: 0.34, pay: 150, load: ['brute', 'raider', 'raider', 'brute', 'raider', 'raider', 'brute'], gap: 9, guns: 3.4, boss: true },
    K: { name: '크라켄 범선', hp: 2100, armor: 3, speed: 0.36, pay: 170, load: Array(12).fill('raider'), gap: 9, arms: 6, boss: true },
    G: { name: '유령선', hp: 2200, armor: 3, speed: 0.38, pay: 200, load: Array(10).fill('runner'), gap: 9, fog: true, haunt: true, boss: true },
  };
  const men = {
    raider: { hp: 24, speed: 0.62, bite: 1, pay: 2, dmg: 5 },
    runner: { hp: 16, speed: 1.15, bite: 1, pay: 2, dmg: 4 },
    brute: { hp: 105, armor: 4, speed: 0.42, bite: 3, pay: 6, dmg: 14 },
  };
  // Bought with medals, one medal a step.
  const works = {
    gun: { name: '성의 대포', steps: 4, about: '손으로 쏘는 대포의 위력 +25%' },
    crew: { name: '숙련 포수', steps: 3, about: '성의 대포 장전 시간 -12%' },
    chest: { name: '두둑한 금고', steps: 4, about: '시작할 때 금 +25' },
    wall: { name: '두꺼운 성벽', steps: 3, about: '성벽 +3' },
    craft: { name: '솜씨 좋은 목수', steps: 4, about: '탑 짓는 값 -4%' },
    sky: { name: '폭풍과 달', steps: 3, about: '폭풍과 달의 부름 대기 시간 -12%' },
  };
  const parse = (text) => text.split(' ').map((s) => {
    const m = /^(\w)(\d+)(\w)(?::(\d+))?$/.exec(s);
    return { kind: m[1], n: +m[2], lane: m[3].charCodeAt(0) - 97, wait: +(m[4] || 0) };
  });
  const key = (x, y) => y * N + x;
  const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  class Siege {
    constructor(index, { mode = 'normal', perks = {}, emit = () => {}, random = Math.random } = {}) {
      this.island = index < 0 ? storm : islands[index];
      this.index = index;
      this.level = levels[index < 0 ? 'endless' : mode];
      this.perks = perks;
      this.emit = emit;
      this.random = random;
      this.endless = index < 0;
      this.grid = rows(this.island.map);
      this.gold = Math.round(this.island.gold * this.level.gold) + 25 * (perks.chest || 0);
      this.max = this.castle = this.level.castle + 3 * (perks.wall || 0);
      this.t = this.time = 0;
      this.status = 'play';
      this.tide = 'high'; // which map the sea follows; level is what is drawn
      this.water = 1;
      this.turn = this.island.tide[0]; // seconds to the next tide
      this.wave = 0; // waves called so far
      this.rest = Infinity; // the first wave waits for the player
      this.queue = [];
      this.foes = [];
      this.men = [];
      this.shots = [];
      this.pools = [];
      this.reload = this.stormWait = this.moonWait = 0;
      this.count = { drown: 0, strand: 0, hero: 0, early: 0, ashore: 0, sunk: 0 };
      this.spots = [];
      this.grid.forEach((row, y) => [...row].forEach((c, x) => {
        if ('oTrwW'.includes(c)) this.spots.push({ x, y, kind: c, sea: c === 'w' || c === 'W', tower: null });
      }));
      const open = index < 0 ? islands : islands.slice(0, index + 1);
      this.kinds = open.flatMap((i) => i.towers);
      this.storms = index < 0 || index >= 1;
      this.moon = index < 0 || index >= 3;
      this.map();
    }
    at(x, y) {
      return this.grid[y]?.[x] ?? '-';
    }
    wet(x, y, tide = this.tide) {
      const c = this.at(x, y);
      return c === '-' || c === 'w' || ((c === ',' || c === 'W') && tide === 'high');
    }
    firm(x, y, tide = this.tide) {
      const c = this.at(x, y);
      return c === '.' || c === 'p' || c === 'C' || ((c === ',' || c === 'W') && tide === 'low');
    }
    // Distance fields: every ship and man simply walks downhill.
    field(goals, open) {
      const d = new Float32Array(N * N).fill(Infinity),
        list = [];
      for (const [x, y] of goals) (d[key(x, y)] = 0), list.push([x, y]);
      while (list.length) {
        const [x, y] = list.shift();
        for (const [dx, dy] of AROUND) {
          const a = x + dx, b = y + dy;
          if (a < 0 || b < 0 || a >= N || b >= N || !open(a, b)) continue;
          if (dx && dy && !(open(a, y) && open(x, b))) continue;
          const c = d[key(x, y)] + (dx && dy ? 1.414 : 1);
          if (c < d[key(a, b)] - 0.001) (d[key(a, b)] = c), list.push([a, b]);
        }
      }
      return d;
    }
    map() {
      this.land = {};
      this.lanes = this.island.lanes.map((l) => ({ from: l.from, sea: {}, shore: { high: l.high, low: l.low } }));
      const castle = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (this.at(x, y) === 'C') castle.push([x, y]);
      this.keep = { x: castle.reduce((s, c) => s + c[0], 0) / 9, y: castle.reduce((s, c) => s + c[1], 0) / 9 };
      for (const tide of ['high', 'low']) {
        this.land[tide] = this.field(castle, (x, y) => this.firm(x, y, tide));
        for (const l of this.lanes) {
          const [x, y] = l.shore[tide];
          const berths = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => this.wet(a, b, tide));
          l.sea[tide] = this.field(berths, (a, b) => this.wet(a, b, tide));
        }
      }
    }
    down(d, x, y) {
      let best = null, least = d[key(x, y)];
      for (const [dx, dy] of AROUND) {
        const a = x + dx, b = y + dy;
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        if (dx && dy && !(d[key(a, y)] < Infinity && d[key(x, b)] < Infinity)) continue;
        if (d[key(a, b)] < least - 0.001) (least = d[key(a, b)]), (best = [a, b]);
      }
      return best;
    }
    // The way a ship would take now, and the way its crew would walk.
    route(lane, tide = this.tide) {
      const l = this.lanes[lane], sea = [], land = [];
      for (let c = l.from; c; c = this.down(l.sea[tide], ...c)) sea.push(c);
      for (let c = l.shore[tide]; c; c = this.down(this.land[tide], ...c)) land.push(c);
      return { sea, land };
    }

    // ---------- the player ----------
    cost(kind, step) {
      return Math.round(towers[kind].steps[step].cost * (1 - 0.04 * (this.perks.craft || 0)));
    }
    build(spot, kind) {
      const def = towers[kind];
      if (spot.tower || !this.kinds.includes(kind) || !!def.sea !== spot.sea) return false;
      const cost = this.cost(kind, 0);
      if (cost > this.gold) return false;
      this.gold -= cost;
      spot.tower = { kind, step: 0, paid: cost, wait: 0.4, stun: 0, spot, x: spot.x, y: spot.y, aim: 0, heat: 0 };
      this.built = (this.built || 0) + 1;
      this.muster(spot.tower);
      this.emit('build', spot);
      return true;
    }
    // step 1, then 2 or 3
    upgrade(spot, step) {
      const t = spot.tower;
      if (!t || !(step === 1 ? t.step === 0 : step < 4 && step > 1 && t.step === 1)) return false;
      const cost = this.cost(t.kind, step);
      if (cost > this.gold) return false;
      this.gold -= cost;
      t.paid += cost;
      t.step = step;
      this.muster(t);
      this.emit('upgrade', spot);
      return true;
    }
    sell(spot) {
      if (!spot.tower) return;
      this.gold += this.price(spot);
      this.men = this.men.filter((m) => m.home !== spot.tower);
      spot.tower = null;
      this.built--;
      this.emit('sell', spot);
    }
    price(spot) {
      return Math.round(spot.tower.paid * 0.7);
    }
    stats(t) {
      const s = towers[t.kind].steps[t.step];
      // High ground sees further.
      return t.spot.kind === 'T' ? { ...s, range: s.range * 1.12 } : s;
    }
    muster(t) {
      const s = this.stats(t);
      if (!s.men) return;
      // The stretch of path nearest to the tavern, on either tide.
      let best = null, least = Infinity;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const c = this.at(x, y);
        if (c !== 'p' && c !== '.') continue;
        if (this.land.high[key(x, y)] === Infinity) continue;
        const d = Math.hypot(x - t.x, y - t.y) + (c === '.' ? 0.6 : 0) - 0.02 * this.land.high[key(x, y)];
        if (d < least) (least = d), (best = { x, y });
      }
      t.post = best;
      this.men = this.men.filter((m) => m.home !== t);
      for (let i = 0; i < s.men; i++) this.recruit(t, i);
    }
    recruit(t, i) {
      const s = this.stats(t), a = (i / s.men) * 6.283 + 0.6;
      const m = { home: t, i, x: t.x, y: t.y, px: t.post.x + Math.cos(a) * 0.32, py: t.post.y + Math.sin(a) * 0.32, hp: s.hp, max: s.hp, dmg: s.dmg, bow: s.bow, knight: s.knight, wait: 0, foe: null, face: 1 };
      this.men.push(m);
    }
    call() {
      if (this.status !== 'play' || (!this.endless && this.wave >= this.island.waves.length)) return false;
      if (this.wave) {
        const early = this.rest > 3 ? Math.round(this.rest) : 0;
        if (early) this.count.early++;
        this.gold += this.wage() + early;
        this.emit(early ? 'early' : 'wage', this.wage() + early);
      }
      for (const g of this.plan(this.wave)) for (let i = 0; i < g.n; i++) this.queue.push({ at: this.t + g.wait + i * ships[g.kind].gap, kind: g.kind, lane: g.lane, wave: this.wave });
      this.queue.sort((a, b) => a.at - b.at);
      this.wave++;
      const last = !this.endless && this.wave >= this.island.waves.length;
      this.rest = last ? Infinity : 30;
      this.emit('wave', this.wave);
      return true;
    }
    // Supplies from the mainland with every new wave.
    wage() {
      return Math.round((16 + 6 * this.wave + 8 * (this.endless ? 5 : this.index)) * this.level.gold);
    }
    plan(w) {
      if (!this.endless) return this.island.waves[w] ? parse(this.island.waves[w]) : [];
      // Drawn from the wave number alone, so the preview is always right.
      const roll = (k) => {
        const v = Math.sin((w + 1) * 91.7 + k * 37.3) * 9301.7;
        return v - Math.floor(v);
      };
      const list = [], pool = 'slgfub'.slice(0, Math.min(6, 2 + Math.floor(w / 2)));
      for (let i = 0; i < Math.min(4, 1 + Math.floor(w / 3)); i++) {
        const kind = pool[Math.floor(roll(i) * pool.length)];
        list.push({ kind, n: Math.ceil((3 + w * 0.28) * { s: 1, l: 1.3, g: 0.5, f: 0.9, u: 0.4, b: 0.7 }[kind]), lane: Math.floor(roll(i + 9) * 3), wait: i * 5 });
      }
      if (w % 6 === 5) list.push({ kind: 'IKG'[Math.floor(w / 6) % 3], n: 1, lane: w % 3, wait: 6 });
      return list;
    }
    fire(x, y) {
      if (this.reload > 0 || this.status !== 'play') return false;
      const d = Math.hypot(x - this.keep.x, y - this.keep.y);
      this.reload = 0.95 * (1 - 0.12 * (this.perks.crew || 0));
      this.shots.push({ hero: true, x: this.keep.x, y: this.keep.y, fx: this.keep.x, fy: this.keep.y, tx: x, ty: y, t: 0, last: 0.32 + d * 0.055, dmg: 20 * (1 + 0.25 * (this.perks.gun || 0)), blast: 0.9 });
      this.emit('herofire', { x, y });
      return true;
    }
    thunder(x, y) {
      if (!this.storms || this.stormWait > 0 || this.status !== 'play') return false;
      this.stormWait = 48 * (1 - 0.12 * (this.perks.sky || 0));
      const near = this.foes.filter((f) => Math.hypot(f.x - x, f.y - y) < 2.3);
      for (const f of near) {
        this.harm(f, f.ship ? 75 * this.island.power : 60, { pierce: true });
        f.held = Math.max(f.held, f.boss ? 0.6 : 1.6);
        if (f.fog) f.seen = 4;
      }
      this.emit('storm', { x, y, near });
      return true;
    }
    pull() {
      if (!this.moon || this.moonWait > 0 || this.status !== 'play') return false;
      this.moonWait = 60 * (1 - 0.12 * (this.perks.sky || 0));
      this.emit('moon');
      this.ebb();
      return true;
    }
    ebb() {
      this.tide = this.tide === 'high' ? 'low' : 'high';
      this.turn = this.island.tide[this.tide === 'high' ? 0 : 1];
      this.emit('tide', this.tide);
      for (const f of this.foes) {
        const c = this.at(f.cx, f.cy);
        if (f.ship) {
          f.goal = null;
          if (f.haunt && !f.landed) this.drift(f);
          else if (this.tide === 'low' && !this.wet(f.cx, f.cy) && !f.stuck) {
            f.stuck = true;
            if (!f.boss) this.count.strand++;
            this.emit('strand', f);
          } else if (this.tide === 'high') f.stuck = false;
        } else {
          f.goal = null;
          if (this.tide === 'high' && (c === ',' || c === 'W')) {
            this.count.drown++;
            f.drowned = true;
            this.kill(f);
          }
        }
      }
    }
    // The ghost ship comes back out of the mist on another lane.
    drift(f) {
      f.lane = (f.lane + 1) % this.lanes.length;
      const { sea } = this.route(f.lane);
      const c = sea[Math.min(sea.length - 1, Math.floor(sea.length * 0.35))];
      Object.assign(f, { x: c[0], y: c[1], cx: c[0], cy: c[1], seen: 0, stuck: false });
      this.emit('haunt', f);
    }

    // ---------- time ----------
    update(dt) {
      if (this.status !== 'play') return;
      this.t += dt;
      this.time += dt;
      for (const k of ['reload', 'stormWait', 'moonWait']) this[k] = Math.max(0, this[k] - dt);
      if (this.wave) {
        if ((this.turn -= dt) <= 0) this.ebb();
        // The next wave waits while a boss is still afloat.
        if (this.rest < Infinity && !this.queue.length && (this.rest -= dt * (this.foes.length ? 1 : 2.2)) <= 0) this.call();
      }
      this.water += Math.sign((this.tide === 'high' ? 1 : 0) - this.water) * Math.min(Math.abs((this.tide === 'high' ? 1 : 0) - this.water), dt * 0.7);
      while (this.queue.length && this.queue[0].at <= this.t) this.launch(this.queue.shift());
      for (const f of this.foes) (f.slow = 0), (f.mark = 0);
      this.pools = this.pools.filter((p) => (p.t -= dt) > 0);
      for (const s of this.spots) if (s.tower) this.work(s.tower, dt);
      for (const m of this.men) this.guard(m, dt);
      for (const f of this.foes) if (f.hp > 0) f.ship ? this.sail(f, dt) : this.march(f, dt);
      this.fly(dt);
      this.foes = this.foes.filter((f) => f.hp > 0 && !f.gone);
      this.men = this.men.filter((m) => m.hp > 0);
      if (this.status === 'play' && !this.endless && this.wave >= this.island.waves.length && !this.queue.length && !this.foes.length) {
        this.status = 'clear';
        this.emit('clear');
      }
    }
    strength(wave) {
      const w = this.endless ? 1 + wave * 0.09 + Math.max(0, wave - 10) ** 1.7 * 0.02 : 1 + wave * 0.065;
      return this.island.power * this.level.hp * w;
    }
    launch({ kind, lane, wave }) {
      const d = ships[kind], l = this.lanes[lane], [x, y] = l.from;
      const hp = d.hp * this.strength(d.boss ? 0 : wave) * (d.boss && this.endless ? 0.5 + wave * 0.08 : 1);
      const out = [x === 0 ? -1 : x === N - 1 ? 1 : 0, y === 0 ? -1 : y === N - 1 ? 1 : 0];
      this.foes.push({ ...d, kind, ship: true, lane, wave, hp, max: hp, load: [...d.load], x: x + out[0] * 4, y: y + out[1] * 4, cx: x, cy: y, goal: [x, y], off: (this.random() - 0.5) * 0.5, dir: Math.atan2(-out[1], -out[0]), held: 0, seen: 0, slow: 0, mark: 0, wait: d.guns || d.arms || 0, drop: 0.4, armor: d.armor || 0, bare: 0 });
      this.emit('launch', this.foes[this.foes.length - 1]);
    }
    step(f, dt, field) {
      if (!f.goal) f.goal = this.down(field, f.cx, f.cy);
      if (!f.goal) return field[key(f.cx, f.cy)] === 0 ? 'there' : 'closed';
      const tx = f.goal[0] + (f.off || 0) * 0.5, ty = f.goal[1] + (f.off || 0) * -0.5;
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy), go = f.speed * (1 - f.slow) * dt;
      if (d > 0.02) {
        const a = Math.atan2(dy, dx), turn = Math.atan2(Math.sin(a - f.dir), Math.cos(a - f.dir));
        f.dir += turn * Math.min(1, dt * 5);
      }
      if (d <= go) {
        [f.x, f.y] = [tx, ty];
        [f.cx, f.cy] = f.goal;
        f.goal = null;
      } else (f.x += (dx / d) * go), (f.y += (dy / d) * go);
      return 'on';
    }
    sail(f, dt) {
      f.seen = Math.max(0, f.seen - dt);
      f.bare = Math.max(0, f.bare - dt);
      this.scorch(f, dt);
      if (f.hp <= 0) return;
      if (f.guns || f.arms) this.bombard(f, dt);
      if (f.held > 0) return void (f.held -= dt);
      if (f.stuck) return this.unload(f, dt, 1.1, [f.cx, f.cy]);
      if (f.landed) return this.unload(f, dt, 0.55, this.lanes[f.lane].shore[this.tide]);
      const res = this.step(f, dt, this.lanes[f.lane].sea[this.tide]);
      if (f.fire) {
        const t = this.spots.find((s) => s.tower && !s.sea && Math.hypot(s.x - f.x, s.y - f.y) < 1.7);
        if (t || res === 'there') return this.ignite(f);
      }
      if (res === 'there') {
        f.landed = true;
        this.emit('landing', f);
      }
    }
    unload(f, dt, gap, [x, y]) {
      if ((f.drop -= dt) > 0) return;
      f.drop = gap;
      const kind = f.load.shift();
      if (kind) {
        if (!this.firm(x, y)) [x, y] = this.lanes[f.lane].shore[this.tide];
        this.ashore(kind, x, y, f);
      } else if (f.boss) {
        // An emptied flagship keeps firing on the castle.
        f.drop = 4;
        this.wound(1, f);
      } else if (!f.stuck) {
        f.gone = true;
        this.emit('leave', f);
      }
    }
    ashore(kind, x, y, ship) {
      const d = men[kind], hp = d.hp * this.strength(ship.wave);
      this.count.ashore++;
      this.foes.push({ ...d, kind, hp, max: hp, x: ship.x + (x - ship.x) * 0.5, y: ship.y + (y - ship.y) * 0.5, cx: x, cy: y, goal: [x, y], off: (this.random() - 0.5) * 0.7, dir: 0, held: 0, slow: 0, mark: 0, armor: d.armor || 0, bare: 0, wait: 0 });
      this.emit('ashore', this.foes[this.foes.length - 1]);
    }
    ignite(f) {
      f.hp = 0;
      f.gone = true;
      let hit = false;
      for (const s of this.spots) if (s.tower && !s.sea && Math.hypot(s.x - f.x, s.y - f.y) < 2.1) hit = true, this.daze(s.tower, 6);
      if (!hit) this.wound(2, f);
      this.emit('blast', f);
    }
    daze(t, time) {
      if (this.spots.some((s) => s.tower?.kind === 'bell' && !s.tower.stun && s.tower !== t && Math.hypot(s.x - t.x, s.y - t.y) <= this.stats(s.tower).range)) time *= 0.35;
      t.stun = Math.max(t.stun, time);
      this.emit('stun', t);
    }
    bombard(f, dt) {
      if ((f.wait -= dt) > 0) return;
      const reach = f.arms ? 3.2 : 3.6;
      const near = this.spots.filter((s) => s.tower && !s.tower.stun && Math.hypot(s.x - f.x, s.y - f.y) < reach);
      if (!near.length) return void (f.wait = 0.5);
      f.wait = f.arms || f.guns;
      for (let i = 0; i < (f.arms ? 2 : 1) && near.length; i++) {
        const [s] = near.splice(Math.floor(this.random() * near.length), 1);
        this.emit(f.arms ? 'tentacle' : 'broadside', { from: f, to: s });
        this.daze(s.tower, f.arms ? 4.5 : 2.6);
      }
    }
    march(f, dt) {
      f.bare = Math.max(0, f.bare - dt);
      this.scorch(f, dt);
      if (f.hp <= 0) return;
      if (f.held > 0) return void (f.held -= dt);
      if (f.foe && f.foe.hp > 0) {
        if ((f.wait -= dt) <= 0) (f.wait = 1), (f.foe.hp -= f.dmg * this.island.power), this.emit('clash', f);
        return;
      }
      f.foe = null;
      this.step(f, dt, this.land[this.tide]);
      if (this.at(f.cx, f.cy) === 'C') {
        f.gone = true;
        this.wound(f.bite, f);
      }
    }
    scorch(f, dt) {
      for (const p of this.pools) {
        if (Math.hypot(p.x - f.x, p.y - f.y) > p.r || (f.ship && !f.stuck)) continue;
        if (p.mire) (f.slow = Math.max(f.slow, p.mire)), (f.bare = 0.5);
        this.harm(f, p.burn * dt, { pierce: true, quiet: true });
        f.burning = 0.3;
      }
      if (f.burning) f.burning = Math.max(0, f.burning - dt);
    }
    wound(n, f) {
      this.castle = Math.max(0, this.castle - n);
      this.emit('wound', f);
      if (!this.castle && this.status === 'play') {
        this.status = 'over';
        this.emit('over');
      }
    }
    harm(f, dmg, { pierce, hero, quiet, ships: bonus } = {}) {
      if (f.hp <= 0) return;
      if (f.stuck) dmg *= 1.5;
      if (f.ship && bonus) dmg *= bonus;
      dmg *= 1 + f.mark;
      if (!pierce && !f.bare) dmg = Math.max(dmg * 0.25, dmg - f.armor);
      f.hp -= dmg;
      if (!quiet) f.flash = 0.1;
      if (f.hp <= 0) {
        if (hero) this.count.hero++;
        this.kill(f);
      }
    }
    kill(f) {
      f.hp = 0;
      f.gone = true;
      this.gold += f.pay;
      if (f.ship) this.count.sunk++;
      this.emit(f.ship ? 'sink' : 'fall', f);
    }

    // ---------- towers ----------
    visible(f) {
      return !f.fog || f.seen > 0;
    }
    // How far this enemy still has to go; the least comes first.
    left(f) {
      return f.ship ? 20 + (this.lanes[f.lane].sea[this.tide][key(f.cx, f.cy)] || 0) : this.land[this.tide][key(f.cx, f.cy)];
    }
    aims(t, range, test = () => true) {
      return this.foes.filter((f) => f.hp > 0 && this.visible(f) && test(f) && Math.hypot(f.x - t.x, f.y - t.y) <= range).sort((a, b) => this.left(a) - this.left(b));
    }
    work(t, dt) {
      const s = this.stats(t);
      if (t.stun > 0) return void (t.stun = Math.max(0, t.stun - dt));
      let haste = 1, might = 1;
      for (const o of this.spots) if (o.tower?.kind === 'bell' && !o.tower.stun && o.tower !== t) {
        const b = this.stats(o.tower);
        if (Math.hypot(o.x - t.x, o.y - t.y) <= b.range) (haste = Math.max(haste, 1 + b.haste)), (might = Math.max(might, 1 + (b.might || 0)));
      }
      t.wait -= dt * haste;
      const point = (f) => (t.aim = Math.atan2(f.y - t.y, f.x - t.x));
      if (t.kind === 'ballista') {
        if (t.wait > 0) return;
        const list = this.aims(t, s.range);
        if (s.ships) list.sort((a, b) => !!b.ship - !!a.ship || this.left(a) - this.left(b));
        if (!list.length) return;
        t.wait = s.every;
        point(list[0]);
        for (const f of list.slice(0, s.shots || 1)) this.shots.push({ bolt: true, big: !!s.hold, x: t.x, y: t.y, to: f, t: 0, dmg: s.dmg * might, hold: s.hold, ships: s.ships });
        this.emit('bolt', t);
      } else if (t.kind === 'cannon') {
        if (t.wait > 0) return;
        const f = this.aims(t, s.range, (o) => !s.min || Math.hypot(o.x - t.x, o.y - t.y) > s.min)[0];
        if (!f) return;
        t.wait = s.every;
        point(f);
        const last = 0.35 + Math.hypot(f.x - t.x, f.y - t.y) * 0.07, lead = f.goal && !f.stuck && !f.landed && !f.held && !f.foe ? f.speed * (1 - f.slow) * last : 0;
        this.shots.push({ x: t.x, y: t.y, fx: t.x, fy: t.y, tx: f.x + Math.cos(f.dir) * lead, ty: f.y + Math.sin(f.dir) * lead, t: 0, last, dmg: s.dmg * might, blast: s.blast, big: !!s.min });
        this.emit('boom', t);
      } else if (t.kind === 'light') {
        for (const f of this.foes) if (Math.hypot(f.x - t.x, f.y - t.y) <= s.range) {
          f.seen = 0.4;
          f.slow = Math.max(f.slow, s.slow);
          f.mark = Math.max(f.mark, s.mark);
        }
        if (s.ray) {
          const f = (t.lit && t.lit.hp > 0 && Math.hypot(t.lit.x - t.x, t.lit.y - t.y) <= s.range && t.lit) || this.aims(t, s.range)[0] || null;
          t.heat = f && f === t.lit ? Math.min(2.4, t.heat + dt * 0.7) : 0.6;
          t.lit = f;
          if (f) point(f), this.harm(f, s.ray * t.heat * might * haste * dt, { pierce: true, quiet: true });
        }
      } else if (t.kind === 'oil') {
        if (t.wait > 0) return;
        const f = this.aims(t, s.range, (o) => !o.ship || o.stuck)[0];
        if (!f) return;
        t.wait = s.every;
        point(f);
        this.shots.push({ oil: true, x: t.x, y: t.y, fx: t.x, fy: t.y, tx: f.x + Math.cos(f.dir) * f.speed * 0.4, ty: f.y + Math.sin(f.dir) * f.speed * 0.4, t: 0, last: 0.5, pool: { r: s.pool, t: s.last, burn: s.burn * might, mire: s.mire } });
        this.emit('pour', t);
      } else if (t.kind === 'whirl') {
        t.dry = !this.wet(t.x, t.y);
        if (t.dry) return;
        const list = this.foes.filter((f) => f.ship && f.hp > 0 && Math.hypot(f.x - t.x, f.y - t.y) <= s.range);
        for (const f of list) (f.slow = Math.max(f.slow, f.boss ? s.slow * 0.6 : s.slow)), this.harm(f, s.grind * might * dt, { pierce: true, quiet: true });
        if (!s.every || t.wait > 0 || !list.length) return;
        if (s.gulp) {
          const f = list.filter((o) => !o.boss && o.hp > 0).sort((a, b) => b.hp - a.hp).find((o) => o.hp < s.gulp);
          if (!f) return;
          t.wait = s.every;
          this.emit('gulp', { t, f });
          this.kill(f);
        } else {
          t.wait = s.every;
          for (const f of list) f.held = Math.max(f.held, f.boss ? 0.5 : s.freeze);
          this.emit('freeze', { t, list });
        }
      } else if (t.kind === 'bell') {
        if (s.tax && t.taxed !== this.wave) {
          if (t.taxed !== undefined) (this.gold += s.tax), this.emit('tax', t);
          t.taxed = this.wave;
        }
        if (!s.toll || t.wait > 0) return;
        const list = this.aims(t, s.range, (f) => !f.ship);
        if (!list.length) return;
        t.wait = s.every;
        for (const f of list) f.held = Math.max(f.held, s.toll);
        this.emit('toll', t);
      } else if (t.kind === 'tavern') {
        // One recruit at a time takes an empty place.
        const mine = this.men.filter((m) => m.home === t && m.hp > 0);
        if (mine.length >= s.men) t.wait = 7;
        else if (t.wait <= 0) {
          t.wait = 7;
          this.recruit(t, [0, 1, 2].find((i) => !mine.some((m) => m.i === i)));
        }
      }
    }
    guard(m, dt) {
      if (m.hp <= 0) return;
      const near = (f, r) => Math.hypot(f.x - m.x, f.y - m.y) < r;
      if (!m.foe || m.foe.hp <= 0 || m.foe.gone) {
        m.foe = null;
        const free = this.foes.filter((f) => !f.ship && f.hp > 0 && Math.hypot(f.x - m.px, f.y - m.py) < 1.35);
        m.foe = free.find((f) => !f.foe) || free[0] || null;
      }
      m.wait -= dt;
      const f = m.foe;
      const go = (x, y) => {
        const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy), v = 1.3 * dt;
        if (d > 0.03) (m.x += (dx / d) * Math.min(d, v)), (m.y += (dy / d) * Math.min(d, v)), (m.face = dx - dy < 0 ? -1 : 1), (m.moving = true);
        else m.moving = false;
      };
      if (f) {
        if (near(f, 0.45)) {
          m.moving = false;
          if (!f.foe) f.foe = m;
          if (m.wait <= 0) (m.wait = 0.8), this.harm(f, m.dmg), this.emit('clash', m);
        } else go(f.x, f.y);
      } else {
        go(m.px, m.py);
        m.hp = Math.min(m.max, m.hp + dt * m.max * 0.05);
        if (m.bow && m.wait <= 0) {
          const far = this.aims(m, m.bow, (o) => !o.ship)[0];
          if (far) (m.wait = 1.1), this.shots.push({ bolt: true, x: m.x, y: m.y, to: far, t: 0, dmg: m.dmg });
        }
      }
    }
    fly(dt) {
      this.shots = this.shots.filter((s) => {
        s.t += dt;
        if (s.bolt) {
          const f = s.to, dx = f.x - s.x, dy = f.y - s.y, d = Math.hypot(dx, dy), go = 9 * dt;
          s.dir = Math.atan2(dy, dx);
          if (f.gone) return false;
          if (d > go) return (s.x += (dx / d) * go), (s.y += (dy / d) * go), true;
          if (s.hold) f.held = Math.max(f.held, f.boss ? 0.15 : s.hold);
          this.harm(f, s.dmg, { ships: s.ships });
          this.emit('hit', f);
          return false;
        }
        const u = Math.min(1, s.t / s.last);
        s.x = s.fx + (s.tx - s.fx) * u;
        s.y = s.fy + (s.ty - s.fy) * u;
        if (u < 1) return true;
        if (s.oil) {
          this.pools.push({ x: s.tx, y: s.ty, full: s.pool.t, ...s.pool });
          this.emit('fire', s);
          return false;
        }
        for (const f of this.foes) {
          const d = Math.hypot(f.x - s.tx, f.y - s.ty) - (f.ship ? 0.25 : 0);
          if (d > s.blast || f.hp <= 0) continue;
          if (f.fog && s.hero) f.seen = 3;
          this.harm(f, s.dmg * (d < s.blast * 0.5 ? 1 : 0.6), { hero: s.hero });
        }
        this.emit('burst', s);
        return false;
      });
    }

    // Medals: held at all, three quarters of the wall, and the island's own dare.
    medals() {
      if (this.endless) return [];
      const [what, n] = this.island.goal, c = this.count;
      const dare = what === 'towers' ? (this.built || 0) <= n : what === 'ashore' ? c.ashore <= n : c[what] >= n;
      return [true, this.castle >= this.max * 0.75, dare];
    }
  }
  const api = { Siege, islands, storm, towers, ships, men, works, levels, parse, N };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Island = api;
})();
