'use strict';
// Rules of the flight, without any DOM. Screen units: x from 0 to `wide`, y from 0 to 216.
(() => {
  const node = typeof module !== 'undefined';
  const { stages } = node ? require('./stages.js') : window.NebulaStages;
  const { bosses } = node ? require('./bosses.js') : window.NebulaBosses;
  const HIGH = 216,
    SPEED = 128,
    FOCUS = 58,
    CORE = 2.6, // what must not be hit
    SPARK = 25; // flow needed to light the burner
  const modes = {
    easy: { hull: 5, pace: 0.74, rate: 1.4 },
    normal: { hull: 3, pace: 1, rate: 1 },
    rush: { hull: 4, pace: 1, rate: 1 },
  };
  const rush = ['scout', 'gate', 'crab', 'whale', 'walker', 'fort', 'eel', 'dragon', 'rival', 'heart', 'sun'];
  // Everything a supply ship can fit. Three levels each.
  const parts = {
    spread: ['갈래포', '위아래로 벌어지는 포를 답니다'],
    laser: ['관통 광선', '모두 꿰뚫는 광선이 때때로 나갑니다'],
    homing: ['추적탄', '적을 스스로 쫓는 탄을 쏩니다'],
    drone: ['호위기', '곁을 돌며 함께 쏩니다'],
    burner: ['연소실', '불꽃이 더 길고 넓게 타오릅니다'],
    skin: ['감응 장갑', '더 먼 탄에도 흐름이 차오릅니다'],
    hull: ['덧댄 선체', '선체가 한 칸 늘고 모두 고쳐집니다'],
  };
  const foes = {
    dart: { hp: 2, r: 7, score: 100 },
    wing: { hp: 5, r: 8, score: 200 },
    turret: { hp: 7, r: 8, score: 200, fixed: true },
    mine: { hp: 3, r: 7, score: 150 },
    ram: { hp: 6, r: 8, score: 250 },
    spin: { hp: 30, r: 13, score: 800 },
    shield: { hp: 14, r: 12, score: 500 },
    snake: { hp: 16, r: 8, score: 700 },
    rock: { hp: 12, r: 15, score: 80 },
    chip: { hp: 3, r: 7, score: 60 },
    snipe: { hp: 9, r: 8, score: 300 },
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hyp = Math.hypot;

  class Flight {
    constructor(mode, emit = () => {}, random = Math.random, wide = 384) {
      Object.assign(this, { mode, level: modes[mode], emit, random, wide, mods: {}, cores: 0, score: 0, time: 0, retries: 0, grazes: 0 });
    }
    lv(name) {
      return this.mods[name] || 0;
    }
    get hullMax() {
      return this.level.hull + this.lv('hull');
    }
    get reach() {
      return 13 + this.lv('skin') * 3;
    }
    get flame() {
      return 15 + this.lv('burner') * 3;
    }
    // part 0: from the start, 1: behind the middle boss, 2: the boss itself. Stage 5 is the hidden sun.
    load(index, part = 0) {
      const s = this.mode === 'rush' ? { name: '보스 연속전', sky: ['observatory', 'galaxy', 'factory', 'sky', 'crater', 'galaxy'][index >> 1], speed: 80, boss: rush[index], end: 0, land: [[0, -14, 230]] } : stages[index] || { name: '빛이 없는 곳', sky: 'galaxy', speed: 100, boss: 'sun', end: 0, land: [[0, -14, 230]] };
      Object.assign(this, {
        index, part, stage: s, status: 'play', t: 0, fly: 0,
        s: part === 2 ? s.end : part ? s.mid + 40 : 0,
        shots: [], bolts: [], foes: [], beams: [], strikes: [], rays: [], missiles: [], bits: [], boss: null, ending: 0,
        ship: { x: this.wide * 0.2, y: HIGH / 2, vx: 0, vy: 0, tilt: 0 },
        hull: this.hullMax, flow: 40, burn: 0, safe: 1.5, combo: 1, comboT: 0, focus: false, gun: 0, laserT: 1, homeT: 0.6, droneT: 0,
        stageScore: this.score, stageHits: 0, stageGraze: 0, stageBurns: 0, killer: '', wind: 0,
      });
      this.drag = { x: 0, y: 0 };
      this.input = { x: 0, y: 0, focus: false };
      const ahead = (x) => x >= this.s + (part ? 300 : 0);
      this.queue = (s.foes || []).filter((e) => ahead(e[0])).sort((a, b) => a[0] - b[0]);
      this.stormy = (s.bolts || []).filter(ahead);
      this.isles = (s.isles || []).map(([x, y, w, h]) => ({ x, y, w, h }));
      this.press = [...(s.press || []).map((p) => [...p, 'press']), ...(s.jets || []).map((p) => [...p, 'jet'])].map(([x, side, w, reach, period, phase, kind]) => ({ x, side, w, reach, period, phase, kind, out: 0 }));
      // A dull crystal that only the burner opens; the core is inside.
      this.seal = s.core && !(this.cores & (1 << index)) && s.core[0] > this.s ? { x: s.core[0], y: s.core[1], r: 13, hp: 0.25 } : null;
      this.gem = null;
      if (!s.end || part === 2) this.meet(s.boss, false);
    }
    meet(kind, mid) {
      const d = bosses[kind],
        easy = this.mode === 'easy' ? 0.7 : 1;
      const b = (this.boss = { kind, mid, name: d.name, t: 0, clock: {}, x: this.wide + 70, y: HIGH / 2, dying: 0, parts: [], body: d.long ? [] : null });
      b.parts = d.parts.map(([name, dx, dy, r, hp, after]) => ({ name, dx, dy, r, hp: hp * easy, max: hp * easy, after: after || [], x: b.x + dx, y: b.y + dy, hurt: 0 }));
      b.trail = [];
      this.emit('boss', b);
    }

    // ---------- the canyon ----------
    land(screenX) {
      const x = this.s + screenX,
        l = this.stage.land;
      let i = 1;
      if (x <= l[0][0]) return [l[0][1], l[0][2]];
      while (i < l.length && l[i][0] < x) i++;
      if (i === l.length) return [l[i - 1][1], l[i - 1][2]];
      const [x0, a0, b0] = l[i - 1],
        [x1, a1, b1] = l[i];
      let k = (x - x0) / (x1 - x0);
      if (this.stage.square) k = clamp(Math.floor(k * 5) / 4, 0, 1);
      else k = k * k * (3 - 2 * k);
      const rough = this.stage.square ? 0 : Math.sin(x * 0.11) * 2.5 + Math.sin(x * 0.047 + 2) * 3;
      return [a0 + (a1 - a0) * k + rough, b0 + (b1 - b0) * k - rough * 0.8];
    }
    // Distance from a point to the nearest rock; negative inside.
    room(x, y) {
      let d = 99;
      for (const k of [-5, 0, 5]) {
        const [a, b] = this.land(x + k);
        d = Math.min(d, y - a, b - y);
      }
      for (const o of this.isles) {
        const dx = (this.s + x - o.x) / o.w,
          dy = (y - o.y) / o.h;
        const q = hyp(dx, dy);
        if (q < 3) d = Math.min(d, (q - 1) * Math.min(o.w, o.h) * (1 + Math.abs(dx) * 0.4));
      }
      for (const p of this.press) {
        if (p.kind === 'jet' && p.out < 0.3) continue;
        const dx = Math.abs(this.s + x - p.x) - p.w / 2;
        if (dx > 20) continue;
        const [a, b] = this.land(p.x - this.s),
          tip = p.side < 0 ? a + p.reach * p.out : b - p.reach * p.out;
        const dy = p.side < 0 ? y - tip : tip - y;
        d = Math.min(d, dx > 0 && dy > 0 ? hyp(dx, dy) : Math.max(dx, dy));
      }
      return d;
    }

    // ---------- enemy fire ----------
    shot(x, y, vx, vy, kind = 0, g = 0) {
      if (this.ending || this.shots.length > 420) return;
      const p = this.level.pace;
      this.shots.push({ x, y, vx: vx * p, vy: vy * p, g: g * p * p, kind, r: kind === 2 ? 4.5 : 3, t: 0 });
    }
    aim(x, y, speed, off = 0, kind = 0) {
      const a = Math.atan2(this.ship.y - y, this.ship.x - x) + off;
      this.shot(x, y, Math.cos(a) * speed, Math.sin(a) * speed, kind);
    }
    fan(x, y, n, spread, speed, kind) {
      for (let i = 0; i < n; i++) this.aim(x, y, speed, n > 1 ? (i / (n - 1) - 0.5) * spread : 0, kind);
      this.emit('fire');
    }
    ring(x, y, n, speed, turn, kind) {
      if (this.mode === 'easy') n = Math.round(n * 0.7);
      for (let i = 0; i < n; i++) this.shot(x, y, Math.cos(turn + (i / n) * 6.2832) * speed, Math.sin(turn + (i / n) * 6.2832) * speed, kind);
      this.emit('fire');
    }
    // A line that warns before it burns. Follows `from` until it fires.
    beam(x, y, h, warn, hold, from) {
      this.beams.push({ x, y, h, warn: warn * (this.mode === 'easy' ? 1.3 : 1), hold, t: 0, from, dx: from ? x - from.x : 0 });
      this.emit('warn');
    }
    bolt(x) {
      this.strikes.push({ x: clamp(x, 14, this.wide - 14), t: 0 });
      this.emit('warn');
    }

    // ---------- the player ----------
    ignite() {
      if (this.status !== 'play' || this.burn || this.flow < SPARK) return false;
      this.burn = 0.001;
      this.stageBurns++;
      this.emit('burn');
      return true;
    }
    fuel(n) {
      const was = this.flow;
      this.flow = Math.min(100, this.flow + n);
      if (was < 100 && this.flow === 100) this.emit('full');
    }
    chain(n) {
      this.combo = Math.min(9.9, this.combo + n);
      this.comboT = 3.2;
    }
    gain(n) {
      this.score += Math.round((n * Math.floor(this.combo)) / 10) * 10;
    }
    hurt(why) {
      if (this.safe > 0 || this.burn || this.status !== 'play' || this.ending) return;
      this.hull--;
      this.stageHits++;
      this.safe = 2.2;
      this.combo = 1;
      this.shots = this.shots.filter((b) => hyp(b.x - this.ship.x, b.y - this.ship.y) > 70);
      this.emit('hurt', why);
      if (this.hull <= 0) {
        this.status = 'over';
        this.killer = why;
        this.emit('over');
      }
    }
    steer(dt) {
      const p = this.ship,
        i = this.input;
      this.focus = i.focus;
      const v = this.burn ? SPEED * 1.65 : i.focus ? FOCUS : SPEED;
      const n = hyp(i.x, i.y) || 1;
      const ox = p.x,
        oy = p.y;
      p.x += (i.x / Math.max(1, n)) * v * dt;
      p.y += (i.y / Math.max(1, n)) * v * dt;
      // A finger drags the ship, no faster than it can fly.
      const far = hyp(this.drag.x, this.drag.y),
        top = (this.burn ? 420 : 270) * dt;
      if (far > 0) {
        const k = Math.min(1, top / far);
        p.x += this.drag.x * k;
        p.y += this.drag.y * k;
        this.drag.x *= 1 - k;
        this.drag.y *= 1 - k;
      }
      if (this.stage.wind && !this.boss) {
        this.wind = Math.sin(this.s / 210) * this.stage.wind;
        p.y += this.wind * dt * (i.focus ? 0.5 : 1);
      } else this.wind = 0;
      p.x = clamp(p.x, 12, this.wide - 16);
      p.y = clamp(p.y, 7, HIGH - 7);
      p.vx = (p.x - ox) / dt;
      p.vy = (p.y - oy) / dt;
      p.tilt += (clamp(p.vy / SPEED, -1, 1) - p.tilt) * Math.min(1, dt * 12);
    }
    shoot(dt) {
      const p = this.ship;
      if (this.burn || this.ending) return;
      if ((this.gun -= dt) <= 0) {
        this.gun += 0.105;
        this.round = (this.round || 0) + 1;
        const gap = this.focus ? 2.5 : 5;
        for (const k of [-gap, gap]) this.bolts.push({ x: p.x + 14, y: p.y + k, vx: 430, vy: 0, dmg: this.focus ? 1.3 : 1 });
        const s = this.lv('spread');
        if (s && this.round % 2) for (let i = 1; i <= s; i++) for (const k of [-1, 1]) this.bolts.push({ x: p.x + 8, y: p.y + k * 6, vx: 400, vy: k * i * (this.focus ? 26 : 74), dmg: 0.8, side: true });
        this.emit('gun');
      }
      if (this.lv('laser') && (this.laserT -= dt) <= 0) {
        this.laserT = 1.75 - this.lv('laser') * 0.3;
        const y = p.y;
        this.rays.push({ x: p.x + 14, y, t: 0, h: 3 + this.lv('laser') });
        for (const f of this.foes) if (f.x > p.x && Math.abs(f.y - y) < f.r + 5) this.hit(f, 6 + this.lv('laser') * 4);
        if (this.boss) for (const q of this.boss.parts) if (!q.dead && Math.abs(q.y - y) < q.r + 4) this.wound(q, 6 + this.lv('laser') * 4);
        this.emit('laser');
      }
      if (this.lv('homing') && (this.homeT -= dt) <= 0) {
        this.homeT = 0.95;
        for (let i = 0; i < this.lv('homing'); i++) this.missiles.push({ x: p.x - 4, y: p.y, vx: -30, vy: (i % 2 ? 1 : -1) * (70 + i * 22), t: 0 });
      }
      const d = this.lv('drone');
      if (d && (this.droneT -= dt) <= 0) {
        this.droneT = 0.27;
        for (let i = 0; i < d; i++) {
          const [x, y] = this.drone(i);
          this.bolts.push({ x: x + 5, y, vx: 430, vy: 0, dmg: 0.75, side: true });
        }
      }
    }
    drone(i) {
      const n = this.lv('drone'),
        a = this.t * 2.6 + (i / n) * 6.2832,
        r = this.focus ? 12 : 23;
      return [this.ship.x + Math.cos(a) * r * 0.6, this.ship.y + Math.sin(a) * r];
    }

    // ---------- damage ----------
    hit(f, dmg, flame) {
      if (f.dead) return;
      f.hp -= dmg;
      f.hurt = 0.08;
      if (f.hp > 0) return;
      f.dead = true;
      this.gain(foes[f.kind].score);
      this.fuel(flame ? 7 : f.kind === 'spin' ? 12 : 1.6);
      this.chain(flame ? 0.5 : 0.1);
      this.emit('kill', f);
      if (f.kind === 'rock') for (const k of [-1, 0, 1]) this.add('chip', f.x, f.y + k * 6, { vx: -40 - this.random() * 40, vy: k * 34 });
      if (f.kind === 'mine' && !flame) this.ring(f.x, f.y, 8, 62, this.random() * 6, 1);
    }
    wound(p, dmg, flame) {
      const b = this.boss;
      if (p.dead || b.dying || b.t < 1.4) return false;
      if (p.shut || p.after.some((n) => b.parts.some((q) => q.name === n && !q.dead))) return false;
      p.hp -= dmg;
      p.hurt = 0.08;
      if (p.hp > 0) return true;
      p.dead = true;
      this.gain(1500);
      this.fuel(flame ? 20 : 12);
      this.chain(1);
      this.emit('part', p);
      if (p.name === 'core') {
        b.dying = 0.001;
        this.ending = 1;
        for (const s of this.shots) this.gain(10);
        this.emit('fall', b);
        this.shots = [];
        this.beams = [];
        this.strikes = [];
        for (const f of this.foes) this.emit('kill', f);
        this.foes = [];
      }
      return true;
    }

    // ---------- enemies ----------
    add(kind, x, y, o = {}) {
      const d = foes[kind];
      const f = { kind, x, y, r: d.r, hp: d.hp, t: 0, hurt: 0, y0: y, seed: this.random() * 6, ...o };
      if (kind === 'snake') f.trail = [];
      this.foes.push(f);
      return f;
    }
    spawn() {
      while (this.queue.length && this.queue[0][0] <= this.s + this.wide + 20) {
        const [x, kind, h, o = {}] = this.queue.shift();
        const sx = x - this.s,
          [a, b] = this.land(sx).map((v, i) => (i ? Math.min(v, HIGH - 6) : Math.max(v, 6)));
        const side = foes[kind].fixed ? Math.sign(h) : 0;
        const y = side ? this.land(sx)[side < 0 ? 0 : 1] - side * 5 : (a + b) / 2 + (h * (b - a - 30)) / 2;
        for (let i = 0; i < (o.n || 1); i++) this.add(kind, sx + i * 19, y, { side, i });
      }
      while (this.stormy.length && this.stormy[0] <= this.s + this.wide * 0.6) this.stormy.shift(), this.bolt(this.wide * (0.15 + this.random() * 0.6));
    }
    move(f, dt) {
      const v = this.stage.speed,
        p = this.ship,
        rate = this.level.rate,
        t = (f.t += dt);
      f.hurt = Math.max(0, f.hurt - dt);
      const lane = (y) => {
        // Flyers keep clear of the rock ahead of them.
        const [a, b] = this.land(f.x - 12);
        return clamp(y, a + f.r + 5, b - f.r - 5);
      };
      const each = (period, first) => {
        f.next ??= first;
        if (t < f.next) return false;
        f.next += period * rate;
        return f.x < this.wide - 4 && f.x > 30;
      };
      switch (f.kind) {
        case 'dart':
          f.x -= (v + 38) * dt;
          f.y += (lane(f.y0 + Math.sin(t * 2.4 + f.i * 0.1) * 24) - f.y) * Math.min(1, 8 * dt);
          if (f.i % 4 === 1 && each(9, 1.2)) this.aim(f.x, f.y, 76);
          break;
        case 'wing': {
          const stay = t < 5;
          f.x += ((stay ? this.wide * 0.76 : -60) - f.x) * Math.min(1, (stay ? 1.6 : 0.8) * dt) - (stay ? 0 : 60 * dt);
          f.y += (lane(f.y0 + Math.sin(t * 1.6 + f.seed) * 20) - f.y) * Math.min(1, 4 * dt);
          if (stay && each(1.7, 1.3)) this.fan(f.x - 6, f.y, 3, 0.42, 84, 1);
          break;
        }
        case 'turret':
          f.x -= v * dt;
          if (each(1.9, 0.9 + (f.seed % 1)) && f.x > p.x - 20) this.aim(f.x, f.y - f.side * 5, 80);
          break;
        case 'mine':
          f.x -= (v * 0.7 + 14) * dt;
          f.y = lane(f.y0 + Math.sin(t * 1.3 + f.seed) * 9);
          break;
        case 'ram':
          if (t < 1.5) (f.x += (this.wide * 0.86 - f.x) * 2.4 * dt), (f.y += (lane(p.y) - f.y) * 2.6 * dt);
          else if (t < 2.1) f.x += 14 * dt;
          else f.x -= 330 * this.level.pace * dt;
          f.warn = t > 1.4 && t < 2.1;
          break;
        case 'spin':
          f.x += ((t < 7.5 ? this.wide * 0.74 : -80) - f.x) * Math.min(1, dt * (t < 7.5 ? 1.2 : 0.6));
          f.y += (lane(f.y0 + Math.sin(t * 0.9) * 16) - f.y) * Math.min(1, 3 * dt);
          if (t > 1.2 && t < 7.2 && each(0.2, 1.2)) for (const k of [0, Math.PI]) this.shot(f.x, f.y, Math.cos(t * 2.1 + k) * 72, Math.sin(t * 2.1 + k) * 72, 0);
          break;
        case 'shield':
          f.x -= (t < 1.6 ? 90 : 16) * dt;
          f.y += (lane(f.y0 + clamp(p.y - f.y0, -26, 26)) - f.y) * dt * 0.8;
          if (each(2.3, 1.7)) this.fan(f.x - 12, f.y, 5, 0.9, 78, 0);
          break;
        case 'snake': {
          f.x -= 62 * dt;
          f.y += (lane(f.y0 + Math.sin(t * 2) * 44) - f.y) * Math.min(1, 5 * dt);
          f.trail.unshift([f.x, f.y]);
          f.trail.length = Math.min(f.trail.length, Math.round(0.16 / dt) * 7 + 1);
          f.gap = Math.round(0.16 / dt);
          if (each(1.4, 1)) this.aim(f.x, f.y, 90, 0, 1);
          break;
        }
        case 'rock':
          f.x -= (v + 6 + (f.seed % 1) * 30) * dt;
          f.y += Math.sin(f.seed) * 8 * dt;
          break;
        case 'chip':
          f.x += (f.vx - v * 0.6) * dt;
          f.y += f.vy * dt;
          break;
        case 'snipe': {
          const c = t % 3.4;
          if (t > 8.4) f.x += 80 * dt;
          else f.x += (this.wide * 0.88 - f.x) * Math.min(1, 2 * dt);
          if (c < 1.3) f.y += (lane(p.y) - f.y) * Math.min(1, 2 * dt);
          else if (t > 1 && !f.lit) (f.lit = true), t < 8 && this.beam(f.x - 8, f.y, 5, 0.85, 0.35, f);
          if (c < 1) f.lit = false;
          break;
        }
      }
    }

    // ---------- time ----------
    update(dt) {
      if (this.status !== 'play') return;
      const p = this.ship,
        g = this;
      this.t += dt;
      this.time += dt;
      this.safe = Math.max(0, this.safe - dt);
      if (this.comboT > 0) this.comboT -= dt;
      else this.combo = Math.max(1, this.combo - dt * 1.4);
      const hold = !!this.boss;
      const v = hold ? 0 : this.stage.speed;
      this.fly += (this.burn ? 2.6 : 1) * this.stage.speed * dt;
      if (!hold) this.s += v * dt;
      if (!this.boss && this.stage.end) {
        if (this.part === 0 && this.s >= this.stage.mid) this.meet(this.stage.midBoss, true);
        else if (this.s >= this.stage.end) (this.part = 2), this.meet(this.stage.boss, false);
        else this.spawn();
      }
      this.steer(dt);
      this.shoot(dt);

      for (const q of this.press) {
        const c = (this.t + q.phase) % q.period;
        const want = c < 0.7 ? 0.12 : c < q.period * 0.62 ? 1 : 0;
        q.warn = c < 0.7;
        q.out += clamp(want - q.out, -dt * 2.4, dt * (q.kind === 'jet' ? 7 : 5));
      }
      for (const f of this.foes) this.move(f, dt);
      if (this.boss) this.fight(dt);

      // our fire
      for (const b of this.bolts) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        this.strike(b, b.dmg, 4);
        if (this.room(b.x, b.y) < 0) (b.dead = true), this.emit('chipwall', b);
      }
      this.bolts = this.bolts.filter((b) => !b.dead && b.x < this.wide + 20 && b.y > -10 && b.y < HIGH + 10);
      for (const m of this.missiles) {
        m.t += dt;
        let to = null,
          best = 1e9;
        for (const f of [...this.foes, ...(this.boss ? this.boss.parts.filter((q) => !q.dead && !q.shut) : [])]) {
          const d = hyp(f.x - m.x, f.y - m.y) - (f.x > m.x ? 60 : 0);
          if (f.x < this.wide + 10 && f.x > 10 && d < best) (best = d), (to = f);
        }
        const a = to && m.t > 0.18 ? Math.atan2(to.y - m.y, to.x - m.x) : 0,
          k = Math.min(1, dt * 7);
        m.vx += (Math.cos(a) * 260 - m.vx) * k;
        m.vy += (Math.sin(a) * 260 - m.vy) * k;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        this.strike(m, 3.5, 5);
        if (m.t > 3 || m.x > this.wide + 20) m.dead = true;
      }
      this.missiles = this.missiles.filter((m) => !m.dead);
      for (const r of this.rays) r.t += dt;
      this.rays = this.rays.filter((r) => r.t < 0.16);

      if (this.burn) this.blaze(dt);
      const wall = this.room(p.x, p.y);
      if (wall < 11 && wall > 0 && !this.burn) {
        this.fuel(17 * (1 + this.lv('skin') * 0.25) * dt);
        this.skim = true;
      } else this.skim = false;
      if (wall < CORE) this.shove();

      for (const b of this.shots) {
        b.t += dt;
        b.vy += b.g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const d = hyp(b.x - p.x, b.y - p.y);
        if (this.burn) {
          if (hyp(clamp(b.x - p.x, 0, 30) - (b.x - p.x), b.y - p.y) < this.flame + 3) {
            b.dead = true;
            this.fuel(1.7);
            this.chain(0.06);
            this.gain(10);
            this.emit('eat', b);
          }
        } else if (d < b.r + CORE - 1) {
          if (!this.safe) b.dead = true;
          this.hurt('shot');
        } else if (!b.near && d < this.reach + b.r && this.safe <= 0.6) {
          b.near = true;
          this.grazes++;
          this.stageGraze++;
          this.fuel(4.4 * (1 + this.lv('skin') * 0.25));
          this.chain(0.12);
          this.gain(20);
          this.emit('graze', b);
        }
        if (!b.dead && b.t > 0.1 && this.room(b.x, b.y) < -2) b.dead = true;
      }
      this.shots = this.shots.filter((b) => !b.dead && b.x > -12 && b.x < g.wide + 40 && b.y > -30 && b.y < HIGH + 14);

      for (const b of this.beams) {
        const was = b.t;
        b.t += dt;
        if (b.from) {
          if (b.from.dead) b.t = 99;
          if (b.t < b.warn) (b.x = b.from.x + b.dx), (b.y += (b.from.y - b.y) * Math.min(1, dt * 9));
        }
        if (was < b.warn && b.t >= b.warn) this.emit('beam', b);
        if (b.t > b.warn && b.t < b.warn + b.hold && p.x < b.x && Math.abs(p.y - b.y) < b.h / 2 + CORE) this.hurt('beam');
      }
      this.beams = this.beams.filter((b) => b.t < b.warn + b.hold + 0.12);
      for (const b of this.strikes) {
        const was = b.t;
        b.t += dt;
        if (was < 1.05 && b.t >= 1.05) this.emit('bolt', b);
        if (b.t > 1.05 && b.t < 1.3 && Math.abs(p.x - b.x) < 9) this.hurt('bolt');
      }
      this.strikes = this.strikes.filter((b) => b.t < 1.4);

      if (!this.burn) for (const f of this.foes) if (hyp(f.x - p.x, f.y - p.y) < f.r + 3 || (f.trail && this.coils(f).some(([x, y]) => hyp(x - p.x, y - p.y) < 8))) this.hurt('crash');
      this.foes = this.foes.filter((f) => !f.dead && f.x > -70 && f.x < this.wide + 200 && f.y > -50 && f.y < HIGH + 50);

      if (this.seal && this.seal.x < this.s - 20) this.seal = null;
      if (this.gem) {
        const q = this.gem;
        q.t += dt;
        q.x -= v * dt * 0.4;
        q.x += (p.x - q.x) * dt * 2.4;
        q.y += (p.y - q.y) * dt * 2.4;
        if (hyp(q.x - p.x, q.y - p.y) < 15) {
          this.cores |= 1 << this.index;
          this.gem = null;
          this.gain(3000);
          this.emit('core', p);
        }
      }
    }
    // Trailing pieces of a snake.
    coils(f) {
      const list = [];
      for (let i = f.gap; i < f.trail.length; i += f.gap) list.push(f.trail[i]);
      return list;
    }
    strike(b, dmg, r) {
      for (const f of this.foes) {
        if (f.dead || f.x > this.wide + 14) continue;
        if (hyp(f.x - b.x, f.y - b.y) < f.r + r) {
          b.dead = true;
          if (f.kind === 'shield' && b.x < f.x - 2 && b.vx > 0) return this.emit('block', b);
          return this.hit(f, dmg);
        }
        if (f.trail && this.coils(f).some(([x, y]) => hyp(x - b.x, y - b.y) < 6 + r)) {
          b.dead = true;
          return this.hit(f, dmg * 0.5);
        }
      }
      if (this.seal && hyp(this.seal.x - this.s - b.x, this.seal.y - b.y) < this.seal.r + r) return (b.dead = true), this.emit('block', b);
      if (!this.boss || this.boss.dying) return;
      for (const p of this.boss.parts)
        if (!p.dead && hyp(p.x - b.x, p.y - b.y) < p.r + r) {
          b.dead = true;
          if (!this.wound(p, dmg)) this.emit('block', b);
          return;
        }
      if (this.boss.body) for (const s of this.boss.body) if (hyp(s.x - b.x, s.y - b.y) < 8 + r) return (b.dead = true), this.emit('block', b);
    }
    blaze(dt) {
      const p = this.ship,
        R = this.flame;
      this.burn += dt;
      this.flow -= [58, 48, 40, 33][this.lv('burner')] * dt;
      const touch = (o, r) => hyp(clamp(o.x - p.x, 0, 32) - (o.x - p.x), o.y - p.y) < R + r;
      for (const f of this.foes) if (touch(f, f.r) || (f.trail && this.coils(f).some(([x, y]) => touch({ x, y }, 5)))) this.hit(f, 95 * dt, true);
      if (this.boss && !this.boss.dying) for (const q of this.boss.parts) if (!q.dead && touch(q, q.r) && this.wound(q, 95 * dt, true)) break;
      if (this.seal && touch({ x: this.seal.x - this.s, y: this.seal.y }, this.seal.r) && (this.seal.hp -= dt) <= 0) {
        this.gem = { x: this.seal.x - this.s, y: this.seal.y, t: 0 };
        this.emit('open', this.gem);
        this.seal = null;
      }
      if (this.flow <= 0) {
        this.flow = 0;
        this.burn = 0;
        this.safe = Math.max(this.safe, 0.7);
        this.emit('burnt');
      }
    }
    // Out of the rock, by the shortest way.
    shove() {
      const p = this.ship;
      this.hurt('wall');
      let best = null;
      for (let r = 2; r < 90 && !best; r += 2)
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6,
            x = clamp(p.x + Math.cos(a) * r, 12, this.wide - 16),
            y = p.y + Math.sin(a) * r;
          const q = this.room(x, y);
          if (q >= 4 && y > 6 && y < HIGH - 6 && (!best || q > best.q)) best = { x, y, q };
        }
      if (best) (p.x = best.x), (p.y = best.y);
    }
    fight(dt) {
      const b = this.boss;
      b.t += dt;
      for (const p of b.parts) p.hurt = Math.max(0, p.hurt - dt);
      if (b.dying) {
        b.dying += dt;
        b.y += 7 * dt;
        this.place(b);
        if (b.dying < 1.9) return;
        this.boss = null;
        this.ending = 0;
        if (b.mid) {
          this.part = 1;
          this.s += 1;
          this.status = 'supply';
          this.emit('supply');
        } else {
          this.gain(Math.max(0, this.hull) * 1000);
          this.status = 'clear';
          this.emit('clear');
        }
        return;
      }
      const d = bosses[b.kind];
      if (b.t < 1.4) b.x += (this.wide * 0.82 - b.x) * Math.min(1, 2.6 * dt);
      else d.act(this, b, dt);
      b.y = clamp(b.y, 24, HIGH - 24);
      this.place(b);
      if (!this.burn) {
        const p = this.ship;
        for (const q of b.parts) if (!q.dead && hyp(q.x - p.x, q.y - p.y) < q.r + 3) this.hurt('crash');
        if (b.body) for (const s of b.body) if (hyp(s.x - p.x, s.y - p.y) < 10) this.hurt('crash');
      }
    }
    place(b) {
      const long = bosses[b.kind].long;
      if (long) {
        b.trail.unshift({ x: b.x, y: b.y });
        // Body pieces sit a fixed way apart along the path of the head.
        b.body = [];
        let run = 0;
        for (let i = 1; i < b.trail.length && b.body.length < long; i++) {
          run += hyp(b.trail[i].x - b.trail[i - 1].x, b.trail[i].y - b.trail[i - 1].y);
          if (run >= (b.body.length + 1) * 15) b.body.push(b.trail[i]);
        }
        if (b.body.length === long) b.trail.length = Math.min(b.trail.length, 1400);
        const tail = b.parts.find((p) => p.name === 'tail'),
          last = b.body[b.body.length - 1] || b;
        if (tail) (tail.dx = last.x - b.x), (tail.dy = last.y - b.y);
      }
      for (const p of b.parts) (p.x = b.x + p.dx), (p.y = b.y + p.dy);
    }
    onward() {
      this.status = 'play';
      this.hull = Math.min(this.hullMax, this.hull + 1);
      this.safe = 1.5;
    }

    // ---------- supplies ----------
    offer() {
      const open = Object.keys(parts).filter((k) => this.lv(k) < 3);
      const list = [];
      while (list.length < 3 && open.length) list.push(open.splice(Math.floor(this.random() * open.length), 1)[0]);
      return list;
    }
    fit(name) {
      this.mods[name] = this.lv(name) + 1;
      if (name === 'hull') this.hull = this.hullMax;
    }
    // How a stage was flown: S to C.
    get rank() {
      const p = 3 - this.stageHits + Math.min(2, this.stageGraze / 60);
      return p >= 4 ? 'S' : p >= 2.5 ? 'A' : p >= 0.5 ? 'B' : 'C';
    }
  }
  const api = { Flight, stages, bosses, rush, parts, foes, HIGH, SPARK, CORE };
  if (node) module.exports = api;
  else window.Nebula = api;
})();
