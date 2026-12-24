'use strict';
// Air hockey without a screen: pucks, mallets, tables and charged shots.
// The table lies along x. Side 0 plays from the left, side 1 from the right.
(() => {
  const L = 384,
    W = 200,
    PUCK = 10,
    MOUTH = 90, // width of a goal
    STEP = 1 / 240,
    FAST = 880,
    BEAT = 0.38, // time a caught puck needs to load
    COST = 45;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const near = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

  // follow: how tightly it sticks to the hand. window: patience of the steal.
  const mallets = {
    blue: { name: '푸른 말렛', about: '할머니의 말렛. 모자란 데가 없습니다', r: 17, follow: 46, power: 1, gain: 1, window: 1, cost: 1 },
    feather: { name: '깃털 말렛', about: '손에 착 붙지만 가볍게 맞습니다', r: 16, follow: 64, power: 0.84, gain: 1.15, window: 1, cost: 1 },
    iron: { name: '무쇠 말렛', about: '세게 치지만 손보다 늦게 옵니다', r: 18, follow: 22, power: 1.3, gain: 1, window: 0.85, cost: 1 },
    wide: { name: '접시 말렛', about: '넓게 막지만 기운이 더디 찹니다', r: 23, follow: 34, power: 0.94, gain: 0.55, window: 1, cost: 1 },
    glass: { name: '유리 말렛', about: '작지만 기운이 빨리 찹니다', r: 13, follow: 50, power: 1, gain: 1.9, window: 1, cost: 1 },
    star: { name: '별 말렛', about: '뺏기가 쉽지만 샷에 기운이 더 듭니다', r: 16, follow: 44, power: 0.95, gain: 1, window: 1.7, cost: 1.35 },
  };
  const shots = {
    curve: { name: '휘는 샷', about: '놓을 때 밀던 쪽으로 크게 휩니다', color: '#ffe14a' },
    heavy: { name: '무쇠 샷', about: '빠르고, 막은 상대를 밀쳐 냅니다', color: '#ff7a2e' },
    split: { name: '갈래 샷', about: '셋으로 갈라지고 진짜는 하나뿐입니다', color: '#7dff6a' },
    ghost: { name: '유령 샷', about: '가운데를 넘으면 골 앞까지 보이지 않습니다', color: '#c79bff' },
  };

  class Match {
    // sides: [{ mallet, shot }, …]; table: see league.js
    constructor({ sides, table = {}, to = 7, phases = null, emit = () => {}, random = Math.random }) {
      Object.assign(this, { to, phases, emit, random, t: 0, score: [0, 0], rally: 0, best: 0, steals: [0, 0], loaded: [0, 0], over: null, stop: 0, phase: 0 });
      this.sides = sides.map((s, i) => {
        const kind = mallets[s.mallet];
        return { i, mallet: s.mallet, shot: s.shot, kind, r: kind.r, x: i ? L - 60 : 60, y: W / 2, vx: 0, vy: 0, energy: 30, press: -9, act: false, grip: null, charge: 0, angle: 0, held: 0, swing: 0, stun: 0, fed: 0, in: { aim: null, dir: { x: 0, y: 0 }, act: false }, pace: s.pace || 430 };
      });
      this.pucks = [];
      this.lay(phases ? phases[0].table : table);
      this.left = 0;
    }
    lay(table) {
      this.table = table;
      this.bricks = (table.bricks || []).map((b) => ({ ...b, up: true }));
      const n = table.pucks || 1;
      this.pucks = this.pucks.filter((q) => !q.decoy).slice(0, n);
      for (const s of this.sides) if (s.grip && !this.pucks.includes(s.grip)) s.grip = null;
      while (this.pucks.length < n) {
        const q = { id: this.pucks.length, x: 0, y: 0, vx: 0, vy: 0, spin: 0, load: null, wait: 1.5, idle: 0, warp: 0, by: -1 };
        this.pucks.push(q);
        this.spot(q, n > 1 ? q.id % 2 : this.random() < 0.5 ? 0 : 1);
      }
    }
    // The puck comes back on the side that conceded.
    spot(q, side) {
      const x = L * 0.3;
      Object.assign(q, { x: side ? L - x : x, y: W / 2 + (this.random() - 0.5) * 30, vx: 0, vy: 0, spin: 0, load: null, idle: 0, by: -1 });
    }
    mouth(side) {
      const m = this.table.slide;
      return W / 2 + (m ? Math.sin(this.t * m.rate + side * Math.PI) * m.reach : 0);
    }

    update(dt) {
      if (this.stop > 0) {
        this.stop -= dt;
        return;
      }
      this.left += Math.min(dt, 0.1);
      while (this.left >= STEP) {
        this.left -= STEP;
        this.step(STEP);
        if (this.stop > 0) break;
      }
    }
    step(dt) {
      this.t += dt;
      for (const s of this.sides) this.hand(s, dt);
      for (const q of [...this.pucks]) {
        if (q.gone) continue;
        if (q.wait > 0) {
          q.wait -= dt;
          if (q.wait <= 0) this.emit('drop', q);
          continue;
        }
        if (q.held) continue;
        this.glide(q, dt);
      }
      this.pucks = this.pucks.filter((q) => !q.gone);
      for (const s of this.sides) {
        s.x += s.dx;
        s.y += s.dy;
        if (s.grip) this.carry(s, dt);
      }
      for (const b of this.bricks) if (b.pop > 0) b.pop -= dt;
    }

    // ---------- hands ----------
    hand(s, dt) {
      const i = s.in;
      s.stun = Math.max(0, s.stun - dt);
      let vx, vy;
      const lag = s.stun ? 0.12 : 1;
      if (i.aim) {
        const k = s.kind.follow * lag;
        const a = this.reach(s, i.aim.x, i.aim.y);
        vx = (a.x - s.x) * k;
        vy = (a.y - s.y) * k;
      } else {
        const d = Math.hypot(i.dir.x, i.dir.y) || 1,
          top = s.pace * lag * (s.grip ? 0.6 : 1);
        const ease = 1 - Math.exp(-dt * (9 + s.kind.follow * 0.16));
        vx = s.vx + ((i.dir.x / d) * top - s.vx) * ease;
        vy = s.vy + ((i.dir.y / d) * top - s.vy) * ease;
      }
      const v = Math.hypot(vx, vy),
        k = v > 1500 ? 1500 / v : 1;
      const ease = i.aim ? 1 - Math.exp(-dt * 120) : 1;
      s.vx += (vx * k - s.vx) * ease;
      s.vy += (vy * k - s.vy) * ease;
      const to = this.reach(s, s.x + s.vx * dt, s.y + s.vy * dt);
      s.dx = to.x - s.x;
      s.dy = to.y - s.y;
      s.vx = s.dx / dt;
      s.vy = s.dy / dt;
      if (i.act && !s.act && this.t - s.press > 0.28) (s.press = this.t), this.emit('open', s);
      s.act = i.act;
      s.energy = Math.min(100, s.energy + 3.5 * s.kind.gain * dt);
    }
    reach(s, x, y) {
      return { x: s.i ? clamp(x, L / 2 + s.r, L - s.r) : clamp(x, s.r, L / 2 - s.r), y: clamp(y, s.r, W - s.r) };
    }
    // A long rally warms the puck: it loses less speed and comes off the mallets harder.
    get heat() {
      return clamp((this.rally - 4) / 14, 0, 1);
    }
    get open() {
      return this.sides.map((s) => s.act && this.t - s.press < 0.6);
    }

    // ---------- the puck in flight ----------
    glide(q, dt) {
      const T = this.table;
      q.idle += dt;
      q.warp = Math.max(0, q.warp - dt);
      if (q.load) {
        q.load.t += dt;
        if (q.load.t > 2.6 || q.load.rails > 4) (q.load = null), q.decoy && (q.gone = true);
      }
      if (q.gone) return;
      const heavy = q.load?.kind === 'heavy';
      // spin bends the path
      const turn = q.spin * dt,
        c = Math.cos(turn),
        sn = Math.sin(turn);
      [q.vx, q.vy] = [q.vx * c - q.vy * sn, q.vx * sn + q.vy * c];
      q.spin *= Math.exp(-dt * 0.75);
      let drag = heavy ? 0.08 : 0.24 - this.heat * 0.16;
      for (const z of T.zones || []) {
        if (q.x < z.x || q.x > z.x + z.w || q.y < z.y || q.y > z.y + z.h) continue;
        if (z.kind === 'slow') (drag = heavy ? 0.5 : 2.4), (q.spin *= Math.exp(-dt * 3));
        else if (Math.hypot(q.vx, q.vy) < 560) drag = -1.5;
      }
      if (!heavy)
        for (const w of T.wells || []) {
          const dx = w.x - q.x,
            dy = w.y - q.y,
            d = Math.hypot(dx, dy);
          if (d > w.r || d < 4) continue;
          const pull = w.pull * (1 - d / w.r) * (1 + 0.4 * (d < 24)) * dt;
          q.vx += (dx / d) * pull;
          q.vy += (dy / d) * pull;
        }
      const slow = Math.exp(-dt * drag);
      q.vx *= slow;
      q.vy *= slow;
      const v = Math.hypot(q.vx, q.vy);
      if (v > FAST) (q.vx *= FAST / v), (q.vy *= FAST / v);
      this.travel(q, dt);
      this.rails(q);
      if (q.gone || q.wait > 0) return;
      for (const b of T.bumpers || []) this.post(q, b.x, b.y, b.r, () => !heavy && (this.kick(q, b.x, b.y, 330), this.emit('bump', { x: b.x, y: b.y, r: b.r, b })));
      for (const b of this.bricks) if (b.up) this.brick(q, b, heavy);
      if (!q.warp)
        for (const pair of T.gates || [])
          for (let k = 0; k < 2; k++) {
            const a = pair[k],
              z = pair[1 - k];
            if (Math.hypot(q.x - a.x, q.y - a.y) > 11) continue;
            this.emit('warp', { from: a, to: z, q });
            q.x = z.x;
            q.y = z.y;
            q.warp = 0.35;
            q.jumped = true;
            return;
          }
      // A puck nobody can or will play is blown to the other side.
      if (v < 8 && q.idle > 4) {
        const to = q.x < L / 2 ? 1 : -1;
        q.idle = 0;
        q.vx = to * 190;
        q.vy = (this.random() - 0.5) * 120;
        this.emit('puff', q);
      }
      // …and one that circles in a well for long is thrown out.
      if (q.idle > 5 && (T.wells || []).some((w) => Math.hypot(q.x - w.x, q.y - w.y) < w.r)) (q.idle = 0), this.kick(q, T.wells[0].x + (this.random() - 0.5), T.wells[0].y + (this.random() - 0.5), 380);
    }
    // Moves the puck and both mallets through the step, stopping at the exact moment they meet.
    travel(q, dt) {
      let rest = 1;
      for (let k = 0; k < 4 && rest > 0; k++) {
        let hit = null,
          at = rest;
        for (const s of this.sides) {
          const R = s.r + PUCK,
            px = q.x - s.x - s.dx * (1 - rest),
            py = q.y - s.y - s.dy * (1 - rest),
            dx = q.vx * dt - s.dx,
            dy = q.vy * dt - s.dy;
          const a = dx * dx + dy * dy,
            b = px * dx + py * dy,
            c = px * px + py * py - R * R;
          if (b >= 0 || a === 0) continue; // moving apart
          const f = c <= 0 ? 0 : (-b - Math.sqrt(Math.max(-1, b * b - a * c))) / a;
          if (f >= 0 && f <= at) (hit = s), (at = f);
        }
        q.x += q.vx * dt * at;
        q.y += q.vy * dt * at;
        rest -= at;
        if (!hit) break;
        const mx = hit.x + hit.dx * (1 - rest),
          my = hit.y + hit.dy * (1 - rest);
        this.meet(q, hit, mx, my);
        if (q.held || q.gone) return;
      }
      // Squeezed against a rail: the mallet is the one that gives way.
      for (const s of this.sides) {
        const mx = s.x + s.dx,
          my = s.y + s.dy,
          d = Math.hypot(q.x - mx, q.y - my) || 0.01,
          gap = s.r + PUCK - d;
        if (gap <= 0) continue;
        const nx = (q.x - mx) / d,
          ny = (q.y - my) / d;
        q.x += nx * gap;
        q.y += ny * gap;
        const y = clamp(q.y, PUCK, W - PUCK),
          inMouth = Math.abs(q.y - this.mouth(s.i)) < MOUTH / 2 - 4,
          x = inMouth ? q.x : clamp(q.x, PUCK, L - PUCK),
          ox = q.x - x,
          oy = q.y - y;
        if (ox || oy) {
          const push = ox * nx + oy * ny;
          s.dx -= nx * push;
          s.dy -= ny * push;
          q.x = x;
          q.y = y;
          // and the puck squirts out along the rail
          if (oy) q.vx += Math.sign(nx || (s.i ? -1 : 1)) * 6;
          if (ox) q.vy += Math.sign(ny || 1) * 6;
        }
      }
    }
    meet(q, s, mx, my) {
      const d = Math.hypot(q.x - mx, q.y - my) || 1,
        nx = (q.x - mx) / d,
        ny = (q.y - my) / d,
        tx = -ny,
        ty = nx;
      const rvx = q.vx - s.vx,
        rvy = q.vy - s.vy,
        vn = rvx * nx + rvy * ny,
        vt = rvx * tx + rvy * ty;
      const load = q.load,
        foe = load && load.by !== s.i,
        since = this.t - s.press;
      if (q.decoy) {
        if (foe) (q.gone = true), this.emit('decoy', q);
        return;
      }
      const fresh = q.by !== s.i || q.idle > 0.25;
      if (fresh) {
        this.rally = q.by === 1 - s.i ? this.rally + 1 : Math.max(1, this.rally);
        this.best = Math.max(this.best, this.rally);
        s.energy = Math.min(100, s.energy + 11 * s.kind.gain);
      }
      if (foe && since <= 0.17 * s.kind.window * 0.88 ** load.swaps) return this.steal(q, s, nx, ny);
      if (!load && s.act && since < 0.6 && !s.grip && -vn < 560) {
        q.held = true;
        q.by = s.i;
        q.idle = 0;
        q.vx = q.vy = q.spin = 0;
        Object.assign(s, { grip: q, charge: 0, held: 0, angle: Math.atan2(ny, nx) });
        return this.emit('catch', s);
      }
      let bounce = s.act && since < 0.6 ? 0.25 : 0.86 + this.heat * 0.3;
      if (foe) {
        this.emit('block', { q, s, kind: load.kind });
        if (load.kind === 'heavy') {
          s.stun = 0.38;
          s.vx -= nx * 340;
          s.vy -= ny * 340;
          s.dx = s.vx * STEP;
          s.dy = s.vy * STEP;
          bounce = 0.35;
        }
        this.unload(q);
      } else if (load && load.t > 0.12) this.unload(q);
      // the part of the blow that comes from the hand is scaled by the mallet
      const hand = Math.max(0, s.vx * nx + s.vy * ny) * (s.kind.power - 1);
      const j = -(1 + bounce) * vn + hand;
      q.vx += nx * j - tx * vt * 0.16;
      q.vy += ny * j - ty * vt * 0.16;
      q.spin = clamp(q.spin * 0.4 + vt * 0.0021, -1.25, 1.25);
      q.by = s.i;
      if (fresh || j > 120) {
        q.idle = 0;
        const v = Math.hypot(q.vx, q.vy);
        this.emit('hit', { q, s, v, x: q.x - nx * PUCK, y: q.y - ny * PUCK, slice: Math.abs(q.spin) > 0.55 });
        if (v > 560 && fresh) this.stop = 0.035;
      }
    }
    unload(q) {
      if (q.load) for (const o of this.pucks) if (o.decoy && o.of === q) o.gone = true;
      q.load = null;
    }
    steal(q, s, nx, ny) {
      const load = q.load,
        f = s.i ? -1 : 1;
      for (const o of this.pucks) if (o.decoy && o.of === q) o.gone = true;
      const v = clamp(Math.hypot(q.vx, q.vy) * 1.1, 560, FAST);
      // back where the mallet pushes it, always towards the other goal
      let dx = nx + (s.vx / 900) * 0.8,
        dy = ny + (s.vy / 900) * 0.8;
      dx = f * Math.max(0.45, dx * f);
      const d = Math.hypot(dx, dy);
      Object.assign(q, { vx: (dx / d) * v, vy: (dy / d) * v, spin: 0, by: s.i, idle: 0 });
      q.load = { kind: load.kind, by: s.i, t: 0, rails: 0, swaps: load.swaps + 1 };
      if (load.kind === 'curve') q.spin = Math.sign(this.sides[1 - s.i].y - q.y || 1) * -f * 1.5;
      if (load.kind === 'split') this.fan(q);
      s.energy = Math.min(100, s.energy + 32);
      s.press = -9;
      this.steals[s.i]++;
      this.stop = 0.09;
      this.emit('steal', { q, s, swaps: q.load.swaps });
    }

    // ---------- a caught puck ----------
    carry(s, dt) {
      const q = s.grip,
        f = s.i ? Math.PI : 0,
        v = Math.hypot(s.vx, s.vy);
      s.held += dt;
      if (v > 45) s.angle += clamp(near(Math.atan2(s.vy, s.vx), s.angle), -8 * dt, 8 * dt);
      s.angle = f + clamp(near(s.angle, f), -1.2, 1.2);
      if (Math.abs(s.vy) > 40) s.swing = Math.sign(s.vy);
      const R = s.r + PUCK + 0.5;
      let x = s.x + Math.cos(s.angle) * R,
        y = s.y + Math.sin(s.angle) * R;
      const cy = clamp(y, PUCK, W - PUCK);
      s.y += cy - y;
      q.x = x;
      q.y = cy;
      const can = s.energy >= COST * s.kind.cost;
      if (can && s.charge < 1) {
        s.charge = Math.min(1, s.charge + dt / BEAT);
        if (s.charge === 1) this.emit('ready', s);
      }
      if (!s.act || s.held > 1.6) this.launch(s);
    }
    // Where a launch would go now: also drawn as the dotted line.
    plan(s) {
      const loaded = s.charge >= 1,
        kind = loaded ? s.shot : null,
        push = Math.max(0, s.vx * Math.cos(s.angle) + s.vy * Math.sin(s.angle));
      let v = loaded ? (570 + this.heat * 90) * Math.sqrt(s.kind.power) + push * 0.3 : 215 + push * 0.55;
      if (kind === 'heavy') v = v * 1.1 + 60;
      let a = s.angle,
        spin = 0;
      if (kind === 'curve') {
        const f = s.i ? -1 : 1,
          side = s.swing || Math.sign(W / 2 - this.sides[1 - s.i].y) || 1;
        spin = side * f * 2.1;
        a -= side * f * 0.42;
      }
      return { x: s.x + Math.cos(s.angle) * (s.r + PUCK + 0.5), y: s.y + Math.sin(s.angle) * (s.r + PUCK + 0.5), vx: Math.cos(a) * Math.min(v, FAST), vy: Math.sin(a) * Math.min(v, FAST), spin, kind };
    }
    launch(s) {
      const q = s.grip,
        p = this.plan(s);
      Object.assign(q, { held: false, vx: p.vx, vy: p.vy, spin: p.spin, by: s.i, idle: 0, load: null });
      s.grip = null;
      if (p.kind) {
        q.load = { kind: p.kind, by: s.i, t: 0, rails: 0, swaps: 0 };
        s.energy -= COST * s.kind.cost;
        this.loaded[s.i]++;
        if (p.kind === 'split') this.fan(q);
        this.stop = 0.05;
        this.emit('shoot', { q, s, kind: p.kind });
      } else this.emit('hit', { q, s, v: Math.hypot(q.vx, q.vy), x: q.x, y: q.y });
      s.charge = s.swing = 0;
      s.press = -9;
    }
    fan(q) {
      // The real puck keeps its aim, but it may be any of the three.
      const turns = [-0.24, 0, 0.24],
        k = Math.floor(this.random() * 3),
        aim = Math.atan2(q.vy, q.vx),
        v = Math.hypot(q.vx, q.vy);
      turns.forEach((a, i) => {
        if (i === k) return;
        const b = aim + a - turns[k];
        this.pucks.push({ id: 10 + i, decoy: true, of: q, x: q.x, y: q.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, spin: 0, load: { ...q.load }, wait: 0, idle: 0, warp: 0, by: q.by });
      });
    }

    // ---------- what stands on the table ----------
    kick(q, x, y, least) {
      const d = Math.hypot(q.x - x, q.y - y) || 1,
        v = Math.max(least, Math.hypot(q.vx, q.vy));
      q.vx = ((q.x - x) / d) * v * 0.6 + q.vx * 0.4;
      q.vy = ((q.y - y) / d) * v * 0.6 + q.vy * 0.4;
    }
    // A round thing that does not move. A goal post is one of radius 0.
    post(q, x, y, r, then) {
      const dx = q.x - x,
        dy = q.y - y,
        d = Math.hypot(dx, dy) || 0.01;
      if (d >= r + PUCK) return false;
      const nx = dx / d,
        ny = dy / d,
        vn = q.vx * nx + q.vy * ny;
      q.x = x + nx * (r + PUCK);
      q.y = y + ny * (r + PUCK);
      if (vn < 0) {
        q.vx -= 1.88 * vn * nx;
        q.vy -= 1.88 * vn * ny;
        if (q.load) q.load.rails++;
        then?.();
      }
      return true;
    }
    brick(q, b, heavy) {
      const px = clamp(q.x, b.x, b.x + b.w),
        py = clamp(q.y, b.y, b.y + b.h);
      if (Math.hypot(q.x - px, q.y - py) >= PUCK) return;
      if (!q.decoy) {
        b.up = false;
        b.pop = 0.3;
        this.emit('brick', b);
      }
      if (heavy) return;
      this.post(q, px, py, 0);
    }
    rails(q) {
      const v = Math.hypot(q.vx, q.vy);
      const touch = (x, y) => {
        q.spin *= 0.55;
        if (q.load) q.load.rails++;
        if (v > 60) this.emit('rail', { x, y, v, q });
      };
      if (q.y < PUCK || q.y > W - PUCK) {
        const top = q.y < PUCK;
        q.y = top ? PUCK : W - PUCK;
        if (top ? q.vy < 0 : q.vy > 0) {
          q.vy *= -0.93;
          q.vx += (top ? -1 : 1) * q.spin * 16; // a spinning puck grips the rail
          touch(q.x, top ? 0 : W);
        }
      }
      for (const side of [0, 1]) {
        const out = side ? q.x - L : -q.x; // how far past the end rail
        if (out < -PUCK) continue;
        const gy = this.mouth(side),
          off = q.y - gy,
          half = MOUTH / 2;
        if (Math.abs(off) < half) {
          const wall = side ? L : 0;
          if (out > 0) {
            // between the posts and beyond the line
            const y = clamp(q.y, gy - half + PUCK, gy + half - PUCK);
            if (y !== q.y) (q.y = y), (q.vy *= -0.4);
          } else if (this.post(q, wall, gy - half, 0) || this.post(q, wall, gy + half, 0)) touch(wall, gy + Math.sign(off) * half);
          if (out > PUCK * 0.9) return this.goal(q, 1 - side);
        } else {
          q.x = side ? L - PUCK : PUCK;
          if (side ? q.vx > 0 : q.vx < 0) {
            q.vx *= -0.93;
            q.vy += (side ? 1 : -1) * -q.spin * 16;
            touch(side ? L : 0, q.y);
          }
        }
      }
    }
    goal(q, by) {
      if (q.decoy) {
        q.gone = true;
        return this.emit('decoy', q);
      }
      if (this.over !== null) return;
      const load = q.load,
        rally = this.rally;
      this.unload(q);
      this.score[by]++;
      this.rally = 0;
      const x = q.x,
        y = q.y;
      q.wait = 1.5;
      this.spot(q, 1 - by);
      // broken walls come back for the side that conceded
      for (const b of this.bricks) if (!b.up && (b.x < L / 2 ? 0 : 1) === 1 - by) (b.up = true), (b.pop = 0.3);
      if (this.score[by] >= this.to) this.over = by;
      this.emit('goal', { by, x, y, load: load && load.by === by ? load.kind : null, stolen: load?.swaps, rally });
      if (this.over !== null) return this.emit('over', by);
      const next = this.phases?.findLastIndex((p) => this.score[0] >= p.at);
      if (next > this.phase) {
        this.phase = next;
        this.lay(this.phases[next].table);
        for (const o of this.pucks) o.wait = Math.max(o.wait, 2.4);
        this.emit('phase', this.phases[next]);
      }
    }
    // The coming path of a puck past rails and through zones, as points. Mallets are ignored.
    path(p, time = 0.8, every = 0.025) {
      const ghost = Object.create(Match.prototype);
      Object.assign(ghost, { t: this.t, rally: this.rally, table: { ...this.table, gates: null }, sides: [], bricks: [], pucks: [], emit() {}, random: () => 0.5, over: 0, score: [0, 0], steals: [0, 0] });
      const q = { ...p, load: p.kind ? { kind: p.kind, by: 0, t: 0, rails: 0, swaps: 0 } : null, idle: 0, warp: 0, wait: 0 },
        list = [];
      const dt = 1 / 120;
      for (let t = 0, n = 0; t < time; t += dt) {
        ghost.t += dt;
        ghost.glide(q, dt);
        if (q.x < 0 || q.x > L || q.wait) break;
        if (t >= n * every) list.push({ x: q.x, y: q.y }), n++;
      }
      return list;
    }
  }

  const api = { Match, mallets, shots, L, W, PUCK, MOUTH, COST, BEAT };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Hockey = api;
})();
