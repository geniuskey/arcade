'use strict';
// The rules of a two-a-side beach match, seen from the side. No DOM.
// Lengths are pixels of the small canvas; the net stands at x = 0 and y counts up from the sand.
(() => {
  const NET = 60, // top of the net
    HALF = 200, // net to back line
    PULL = 620; // gravity on players
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // The five touches of a rally's timing, best first
  const PERFECT = 1,
    GOOD = 0.65,
    POOR = 0.3;
  const windows = { easy: 0.14, normal: 0.095, hard: 0.075 };
  const FULL = 5; // team rhythm needed for a combination

  const plain = { speed: 1, jump: 1, power: 1, touch: 1, reach: 0 };

  class Match {
    // sides: [{ players: [{...stats, human}], level, trick, style }, ...]
    constructor({ sides, rule = '', mode = 'normal', goal = 7 }, hear = () => {}, random = Math.random) {
      Object.assign(this, { rule, mode, goal, hear, random, t: 0, wind: 0, gust: { next: 0, at: 6 }, half: HALF, rally: 0, status: 'serve', clock: 0, winner: null, crossings: 0 });
      this.pull = rule === 'moon' ? 370 : PULL;
      this.teams = sides.map((d, i) => {
        const team = { i, side: i ? 1 : -1, score: 0, touches: 0, last: null, taker: null, rhythm: 0, trick: d.trick || '', style: d.style || {}, turn: 0, stats: { perfect: 0, ace: 0, dive: 0, block: 0, combo: 0, tip: 0 } };
        team.players = d.players.map((spec, n) => ({
          ...plain,
          ...spec,
          team,
          n,
          human: !!spec.human,
          x: team.side * (n ? 150 : 80),
          y: 0,
          vx: 0,
          vy: 0,
          face: -team.side,
          state: 'run', // run | jump | dive | lie
          clock: 0,
          swing: 9, // seconds since the button went down
          in: { x: 0, y: 0, act: false, jump: false },
          was: {},
          mind: { id: -1, wait: 0 },
          skill: skill(spec.level ?? d.level ?? 0.5),
        }));
        return team;
      });
      this.players = this.teams.flatMap((t) => t.players);
      this.ball = { x: 0, y: 0, vx: 0, vy: 0, r: 6, g: 330, drag: 0, combo: '', wobble: 0 };
      this.flight = { id: 0 };
      this.crabs = rule === 'crabs' ? [-150, -60, 70, 160].map((x, i) => ({ x, v: i % 2 ? 14 : -14, hide: 0 })) : [];
      this.puddles = [];
      this.weather();
      this.serveBy(this.teams[0]);
    }
    emit(name, data) {
      this.hear(name, data);
    }
    gauss() {
      return (this.random() + this.random() + this.random() - 1.5) / 0.75; // about -2 … 2
    }
    other(team) {
      return this.teams[1 - team.i];
    }
    mate(p) {
      return p.team.players[1 - p.n];
    }

    // ---------- between rallies ----------
    // What each beach changes. The final goes through several kinds of weather.
    weather() {
      const points = this.teams[0].score + this.teams[1].score;
      let now = this.rule;
      if (now === 'fickle') now = ['gust', 'wet', 'tide'][Math.floor(points / 3) % 3];
      if (now !== this.now) this.wind = this.gust.next = 0;
      this.now = now;
      this.half = now === 'tide' ? HALF - [0, 15, 30, 45, 30, 15][points % 6] : HALF;
      this.puddles = now === 'wet' ? [-1, 1].map((s) => ({ x: s * (60 + this.random() * 90), w: 34 })) : [];
      const light = now === 'beachball' && points % 2 === 1;
      Object.assign(this.ball, { kind: light ? 'beach' : 'ball', r: light ? 9 : 6, g: now === 'moon' ? 225 : light ? 190 : 330, drag: light ? 0.55 : 0 });
    }
    serveBy(team) {
      this.serving = team;
      this.server = team.players[team.turn % 2];
      this.status = 'serve';
      this.clock = 0;
      this.crossings = 0;
      this.rally++;
      for (const t of this.teams) Object.assign(t, { touches: 0, last: null, taker: null });
      Object.assign(this.ball, { vx: 0, vy: 0, combo: '', wobble: 0 });
      for (const p of this.players) {
        p.home = p === this.server ? p.team.side * (this.half - 8) : this.homeOf(p);
        p.swing = 9;
        p.mind.serve = 0.7 + this.random() * 0.5;
      }
      this.emit('serve', this.server);
    }
    homeOf(p) {
      return p.team.side * (this.serving === p.team ? (p.n === this.server?.n ? 150 : 60) : p.n ? 145 : 72);
    }
    point(team, why, by) {
      if (this.status === 'point' || this.status === 'over') return;
      const foe = this.other(team),
        tally = team.stats;
      team.score++;
      foe.rhythm *= 0.5;
      this.why = why;
      this.scorer = team;
      if (why === 'ace') tally.ace++;
      if (why === 'block') tally.block++;
      if (why === 'combo') tally.combo++;
      if (why === 'tip') tally.tip++;
      // machines that keep being tipped over stay down more often
      if (why === 'tip') foe.wary = Math.min(3, (foe.wary || 0) + 1);
      else if (why === 'kill') foe.wary = Math.max(0, (foe.wary || 0) - 1);
      const won = team.score >= this.goal && team.score - foe.score >= 2;
      this.status = won ? 'over' : 'point';
      if (won) this.winner = team;
      this.clock = 0;
      if (this.serving !== team) team.turn++;
      this.emit('point', { team, why, by, won });
    }

    // ---------- frame ----------
    update(dt) {
      this.t += dt;
      this.clock += dt;
      this.nature(dt);
      for (const p of this.players) if (!p.human || p.robot) this.think(p, dt); // robot: a person's seat played by the tests
      for (const p of this.players) this.control(p, dt);
      const b = this.ball;
      if (this.status === 'serve') {
        const p = this.server;
        b.x = p.x - p.team.side * 7;
        b.y = p.y + 30;
        // nobody has to wait for ever
        if (p.human && this.clock > 9) this.toss(p);
      } else this.fly(dt);
      if (this.status === 'point' && this.clock > 1.9) {
        this.weather();
        this.serveBy(this.scorer);
      }
    }
    nature(dt) {
      if (this.now === 'gust') {
        this.gust.at -= dt;
        if (this.gust.at < 1.2 && !this.gust.told) {
          this.gust.told = true;
          this.gust.next = (this.random() < 0.5 ? -1 : 1) * (35 + this.random() * 45) * (this.random() < 0.2 ? 0 : 1);
          this.emit('gust', this.gust.next);
        }
        if (this.gust.at <= 0) Object.assign(this.gust, { at: 5 + this.random() * 4, told: false });
        else if (!this.gust.told) this.wind += clamp(this.gust.next - this.wind, -90 * dt, 90 * dt);
      }
      for (const c of this.crabs) {
        c.hide = Math.max(0, c.hide - dt);
        c.x += c.v * dt;
        if (Math.abs(c.x) < 30 || Math.abs(c.x) > 185) c.v = Math.sign(c.x) * (Math.abs(c.x) < 30 ? 14 : -14);
      }
    }

    // ---------- the ball ----------
    pushed(b, dt) {
      b.vy -= b.g * dt;
      b.vx += this.wind * dt;
      if (b.drag) (b.vx *= 1 - b.drag * dt), (b.vy *= 1 - b.drag * dt * 0.6);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    fly(dt) {
      const b = this.ball,
        x0 = b.x;
      this.pushed(b, dt);
      if (b.wobble) b.x += Math.cos(this.t * 13) * b.wobble * dt;
      b.turn = (b.turn || 0) + b.vx * dt * 0.05;
      if (this.status === 'point' || this.status === 'over') {
        if (b.y < b.r) (b.y = b.r), (b.vy = Math.abs(b.vy) * 0.5), (b.vx *= 0.6);
        if (Math.abs(b.x) < b.r + 1 && b.y < NET) (b.x = Math.sign(x0 || 1) * (b.r + 1)), (b.vx *= -0.2);
        return;
      }
      this.net(b, x0);
      if (this.status === 'toss') {
        // a forgotten toss turns into a harmless underarm serve
        if (b.vy < 0 && b.y < 34) this.serveHit(this.server, POOR, true);
      } else for (const p of this.players) if (this.meet(p, dt)) break;
      const side = b.x < 0 ? 0 : 1;
      if (side !== b.side && Math.abs(b.x) > 2) {
        b.side = side;
        if (this.status === 'rally') {
          Object.assign(this.teams[side], { touches: 0, last: null, taker: null });
          this.crossings++;
          this.emit('cross', this.crossings);
        }
      }
      if (b.y <= b.r) this.landed(b);
    }
    net(b, x0) {
      if (Math.abs(b.x) >= b.r && x0 * b.x > 0) return;
      const from = Math.sign(x0) || 1;
      if (this.wall(b, from)) return;
      if (b.y >= NET + b.r * 0.8) return;
      if (b.y > NET - 5 && b.vy < 60) {
        // on the tape: it hangs for a moment and may fall on either side
        b.y = NET + b.r;
        b.vy = 70 + this.random() * 40;
        b.vx = b.vx * 0.22 + (this.random() - 0.4) * 30 * -from;
        this.emit('tape');
      } else if (x0 * from >= b.r * 0.5 || Math.abs(b.x) < b.r) {
        if (Math.sign(b.vx) === from) return; // already on its way back
        b.x = from * (b.r + 0.5);
        b.vx = from * Math.min(40, Math.abs(b.vx) * 0.12);
        b.vy *= 0.5;
        this.emit('net');
      }
      this.launch();
    }
    // Raised hands at the net. True if they met the ball.
    wall(b, from) {
      if (this.status !== 'rally') return false;
      const team = this.teams[from < 0 ? 1 : 0]; // the ball comes from the other side
      if (Math.sign(b.vx) === from || this.hitter?.team === team) return false;
      if (this.shot === 'tip') return false; // that is what a tip is for
      for (const p of team.players) {
        if (p.state !== 'jump' || Math.abs(p.x) > 32) continue;
        const top = p.y + 47 + p.reach + (team.trick === 'wall' ? 5 : 0);
        if (b.y > top + b.r || b.y < p.y + 24) continue;
        this.striker = this.hitter = p;
        b.wobble = 0;
        b.side = undefined;
        if (b.y <= top - 5 && !b.combo) {
          b.x = from * (b.r + 1);
          b.vx = from * clamp(Math.abs(b.vx) * 0.3, 45, 130);
          b.vy = -130;
          this.shot = 'block';
          this.emit('stuff', p);
        } else {
          b.x = team.side * 12;
          b.vx = team.side * clamp(Math.abs(b.vx) * 0.25, 20, 75);
          b.vy = 175;
          this.shot = '';
          this.emit('graze', p);
        }
        b.combo = '';
        this.launch();
        return true;
      }
      return false;
    }
    landed(b) {
      const crab = this.crabs.find((c) => !c.hide && Math.abs(c.x - b.x) < 13);
      if (crab) {
        crab.hide = 7;
        b.y = b.r + 4;
        b.vy = 270;
        b.vx = clamp(b.vx * 0.2, -40, 40);
        b.combo = '';
        for (const t of this.teams) t.last = null;
        this.emit('crab', crab);
        return this.launch();
      }
      b.y = b.r;
      const side = this.teams[b.x < 0 ? 0 : 1],
        hitter = this.hitter?.team,
        out = Math.abs(b.x) > this.half + b.r * 0.6;
      this.emit('land', { x: b.x, out, v: Math.hypot(b.vx, b.vy) });
      if (out) return this.point(this.other(hitter || side), hitter === side ? 'lost' : 'out', this.hitter);
      const team = this.other(side);
      const clean = hitter === team;
      this.point(team, clean ? (this.shot === 'serve' ? 'ace' : this.shot || 'kill') : 'lost', clean ? this.hitter : null);
    }
    // A new path for the ball: everybody has to look again.
    launch() {
      this.flight = { id: this.flight.id + 1, at: this.t };
      this.paths = {};
      this.emit('flight');
    }
    // When and where the ball comes down to a height, or null
    drop(h) {
      const key = h | 0,
        old = this.paths?.[key];
      if (old && this.t - old.at < (this.wind || this.ball.drag ? 0.1 : 9)) return old.found && { x: old.found.x, t: old.found.t - (this.t - old.at) };
      const b = { ...this.ball },
        step = 1 / 90;
      let found = null;
      if (b.y > h || b.vy > 0)
        for (let t = 0; t < 4; t += step) {
          const x0 = b.x;
          this.pushed(b, step);
          if (x0 * b.x <= 0 && b.y < NET + b.r * 0.6) (b.x = x0), (b.vx *= -0.12);
          if (b.vy < 0 && b.y <= h) {
            found = { x: b.x, t: t + step };
            break;
          }
          if (b.y < 0) break;
        }
      (this.paths ||= {})[key] = { at: this.t, found };
      return found && { ...found };
    }

    // ---------- shots ----------
    // An arc through a given height that comes down at tx (at hand height)
    loft(tx, apex, end = 32) {
      const b = this.ball;
      apex = Math.max(apex, b.y + 12, end + 8);
      const slow = 1 + b.drag * 0.45;
      b.vy = Math.sqrt(2 * b.g * (apex - b.y)) * slow;
      const t = b.vy / b.g + Math.sqrt((2 * (apex - end)) / b.g);
      b.vx = ((tx - b.x) / t) * slow - (this.wind * t) / 2;
      this.launch();
    }
    // The straightest path to tx at this speed that still clears the net
    drive(tx, speed, spare = 5) {
      const b = this.ball,
        far = tx - b.x;
      let t = Math.abs(far) / speed;
      for (let n = 0; n < 60; n++) {
        b.vy = (b.r - b.y) / t + (b.g * t) / 2;
        const at = (Math.abs(b.x) / Math.abs(far)) * t;
        if (b.y + b.vy * at - (b.g * at * at) / 2 >= NET + b.r + spare) break;
        t *= 1.05;
      }
      b.vx = (far / t - (this.wind * t) / 2) * (1 + b.drag * t * 0.5);
      this.launch();
    }
    canTouch(p) {
      const t = p.team;
      return this.status === 'rally' && this.ball.x * t.side > -5 && t.touches < 3 && t.last !== p;
    }
    grade(p, lag) {
      const w = p.human ? windows[this.mode] : 0.095;
      return lag <= w ? PERFECT : lag <= w + 0.12 ? GOOD : POOR;
    }
    // Is the ball in this player's hands now, and does the player do something with it?
    meet(p, dt) {
      const b = this.ball,
        f = -p.team.side;
      if (p.state === 'lie' || p.stun > 0 || !this.canTouch(p)) return false;
      const age = p.swing;
      if (p.state === 'jump') {
        const d = Math.hypot(b.x - (p.x + f * 7), b.y - (p.y + 57)),
          before = p.gap ?? 99;
        p.gap = d;
        if (age > 0.2 || d > 25 + p.reach) return false;
        // The hand waits for the ball while it is still coming nearer.
        if (d > 7 && d < before && age < 0.17) return false;
        const lag = Math.max(age * 0.8, (d - 6) / 130);
        p.slip = age * 0.8 > (d - 6) / 130 ? 'early' : 'late';
        this.attack(p, this.grade(p, lag));
        return true;
      }
      const dive = p.state === 'dive',
        soft = Math.hypot(b.vx, b.vy) < 330,
        over = !dive && soft && p.team.touches > 0,
        top = over ? 54 : 30,
        gap = Math.abs(b.x - (dive ? p.x + p.face * 15 : p.x)),
        reach = (dive ? 24 : 19) + p.reach;
      if (gap > reach || b.y > top || b.vy > 90) return false;
      const late = (top - b.y) / Math.max(120, -b.vy);
      if (dive) return this.bump(p, 0.5, 'dive'), true;
      p.slip = age <= 0.3 && age > late ? 'early' : 'late';
      if (age <= 0.3) return this.bump(p, this.grade(p, Math.max(age, late)), over ? 'set' : 'dig'), true;
      // Standing under it is enough to keep it alive, but no more.
      if (b.y < 19 && gap < 15) return this.bump(p, p.human && this.mode === 'easy' ? 0.5 : POOR, over ? 'set' : 'dig'), true;
      return false;
    }
    // Everything played from the sand: dig, set, and the third touch over the net
    bump(p, q, how) {
      const b = this.ball,
        team = p.team,
        s = team.side,
        speed = Math.hypot(b.vx, b.vy),
        n = team.touches;
      p.swing = 9;
      const shown = q;
      if (n === 0) {
        const hard = clamp((speed - 250) / 260, 0, 1) * (2 - p.touch);
        q -= hard * (q < PERFECT ? 0.35 : 0.12);
        if (b.combo) q -= 0.28;
      }
      const miss = clamp(1 - q * (0.85 + p.touch * 0.15), 0, 1),
        stray = this.gauss() * miss;
      team.touches++;
      team.last = p;
      this.hitter = p;
      b.wobble = 0;
      b.combo = '';
      this.shot = '';
      const hold = this.now === 'moon' ? 1.32 : 1;
      let kind = how;
      if (n === 0) {
        this.loft(s * 46 + stray * 62 - s * Math.max(0, miss - 0.6) * 30, (118 + q * 16) * hold);
      } else if (n === 1) {
        // in: forward = quick, back = back row, otherwise a high ball at the net
        const dir = p.in.x * -s,
          want = dir > 0.4 ? 'quick' : dir < -0.4 ? 'pipe' : 'high';
        const ready = team.rhythm >= FULL && q >= 0.6;
        const x = want === 'pipe' ? 78 : 26,
          apex = { quick: 116, pipe: 142, high: 150 }[want] * hold;
        if (ready) {
          b.combo = want;
          this.emit('combo', { p, want });
        }
        this.set = want;
        this.loft(s * clamp(x + (ready ? 0 : stray * 34), 10, 170), apex + (ready ? 6 : stray * 12), 60);
        kind = 'set';
        p.decoy = ready ? 1 : 0;
      } else {
        const dir = p.in.x * -s;
        this.loft(-s * clamp(((p.in.y > 0.4 ? 60 : dir > 0.4 ? 168 : 128) * this.half) / HALF + stray * 55, -20, 235), (NET + 62 + q * 14) * (hold > 1 ? 1.2 : 1));
        kind = 'over';
      }
      this.feel(p, shown, kind);
    }
    // Hit in the air. in: forward = deep, down or back = steep, up = a tip over the block
    attack(p, q) {
      const b = this.ball,
        team = p.team,
        f = -team.side,
        combo = q >= GOOD ? b.combo : '';
      p.swing = 9;
      p.hit = 0.28;
      team.touches++;
      team.last = p;
      this.hitter = p;
      b.wobble = 0;
      const back = p.in.x * f,
        kind = p.in.y < -0.4 ? 'tip' : p.in.y > 0.4 || back < -0.4 ? 'sharp' : back > 0.4 ? 'deep' : 'mid';
      const stray = this.gauss() * (1 - q) * (1.2 - p.touch * 0.2);
      b.combo = combo;
      const steep = this.now === 'moon' ? 1.06 : 1;
      if (kind === 'tip') {
        b.combo = '';
        // pushed down just behind the block: quick to land, easy for anyone waiting there
        this.drive(f * clamp(43 + stray * 24, 16, 90), 130, 3);
        this.shot = 'tip';
      } else {
        const power = 475 * p.power * steep * (0.72 + q * 0.3) * (combo ? 1.28 : 1),
          tx = ({ deep: 176, mid: 118, sharp: 66 }[kind] * this.half) / HALF + stray * 46;
        this.drive(f * clamp(tx, 30, 250), power, 4 + stray * 9 * (q < GOOD ? 1.4 : 0.5));
        this.shot = combo ? 'combo' : 'kill';
      }
      if (combo) team.rhythm = 0;
      this.emit(combo ? 'signature' : 'spike', { p, q, kind, combo });
      this.feel(p, q, kind);
    }
    // Rhythm grows with clean touches and is shared by the pair.
    feel(p, q, kind) {
      const team = p.team,
        was = team.rhythm;
      if (q === PERFECT) team.stats.perfect++;
      if (kind === 'dive') team.stats.dive++;
      if (!this.ball.combo && this.shot !== 'combo') team.rhythm = clamp(was + (q === PERFECT ? 1 : q >= GOOD ? 0.4 : -0.5) * (team.trick === 'rhythm' ? 1.2 : team.players.some((q) => q.human) ? 1 : 0.65), 0, FULL);
      p.act = kind;
      p.since = 0;
      this.emit('touch', { p, q, kind });
      if (was < FULL && team.rhythm >= FULL) this.emit('ready', team);
    }
    toss(p) {
      const b = this.ball;
      this.status = 'toss';
      this.clock = 0;
      b.x = p.x - p.team.side * 9;
      b.y = p.y + 44;
      b.vx = -p.team.side * 16;
      b.vy = Math.sqrt(2 * b.g * (this.now === 'moon' ? 160 : 100)) * (1 + b.drag * 0.4);
      b.side = p.team.i;
      p.swing = 9;
      p.gap = 99;
      this.hitter = p;
      this.launch();
      this.emit('toss', p);
    }
    serveHit(p, q, under = false) {
      const b = this.ball,
        f = -p.team.side,
        air = p.state === 'jump',
        back = p.in.x * f,
        stray = this.gauss() * (1 - q);
      p.swing = 9;
      p.hit = 0.28;
      p.act = 'serve';
      p.since = 0;
      this.status = 'rally';
      this.hitter = p;
      this.shot = 'serve';
      p.team.last = p;
      p.team.touches = 1;
      const tx = ((under ? 110 : back > 0.4 ? 172 : back < -0.4 || p.in.y > 0.4 ? 66 : 124) * this.half) / HALF + stray * 38;
      this.drive(f * clamp(tx, 25, 230), under ? 150 : (air ? 345 : 240) * p.power * (0.75 + q * 0.27), under ? 18 : 4 + (1 - q) * 9);
      b.wobble = p.team.trick === 'float' ? 95 : 0;
      this.emit('served', { p, q, air });
      if (!under) this.feel(p, q, 'serve');
    }

    // ---------- players ----------
    leapSpeed(p) {
      return 228 * Math.sqrt(p.jump) * (this.wet(p) ? 0.88 : 1);
    }
    rise(p) {
      return this.leapSpeed(p) ** 2 / 2 / this.pull;
    }
    wet(p) {
      return this.puddles.some((q) => Math.abs(q.x - p.x) < q.w);
    }
    jump(p) {
      if (p.state !== 'run' || p.y > 0) return;
      p.state = 'jump';
      p.vy = this.leapSpeed(p);
      p.gap = 99;
      this.emit('jump', p);
    }
    control(p, dt) {
      const i = p.in,
        s = p.team.side,
        b = this.ball;
      p.swing += dt;
      p.since = (p.since ?? 9) + dt;
      p.hit = Math.max(0, (p.hit || 0) - dt);
      p.stun = Math.max(0, (p.stun || 0) - dt);
      const press = i.act && !p.was.act,
        leap = i.jump && !p.was.jump;
      p.was.act = i.act;
      p.was.jump = i.jump;
      const live = this.status === 'rally',
        tossing = this.status === 'toss' && this.server === p;
      if (this.status === 'serve' && this.server === p) {
        if (press && this.clock > 0.25 && p.state === 'run') this.toss(p);
      } else if (press && (live || tossing)) this.press(p, tossing);
      if (leap && (live || tossing)) this.jump(p);
      // the setter of a combination jumps too, and takes the block along
      if (p.decoy && live && p.team.touches === 2) {
        const c = this.drop(92);
        if (c && c.t < 0.42) (p.decoy = 0), this.jump(p);
      } else if (p.team.touches !== 2) p.decoy = 0;

      if (p.state === 'run') {
        let want = clamp(i.x, -1, 1) * 152 * p.speed;
        if (this.status === 'serve' || this.status === 'toss') {
          if (p === this.server || !p.human || !i.x) want = clamp((p.home - p.x) * 7, -170, 170) * (Math.abs(p.home - p.x) > 1 ? 1 : 0);
          if (tossing) want = clamp((b.x + s * 7 - p.x) * 6, -60, 60);
        } else if (!live) want = 0;
        if (this.wet(p)) want *= 0.68;
        if (Math.abs(p.x) > this.half + 12 && this.now === 'tide') want *= 0.7;
        p.vx += clamp(want - p.vx, -1100 * dt, 1100 * dt);
        if (Math.abs(p.vx) > 12) p.face = Math.sign(p.vx);
        else if (live || this.status !== 'point') p.face = -s;
      } else if (p.state === 'jump') {
        p.vy -= this.pull * dt;
        p.y += p.vy * dt;
        p.face = -s;
        let want = i.x * 60;
        // A hand's breadth of help towards a ball that is there to be hit
        if ((this.canTouch(p) || tossing) && Math.abs(b.x - s * -7 - p.x) < 34) want = clamp((b.x + s * 7 - p.x) * 9, -95, 95);
        p.vx += clamp(want - p.vx, -500 * dt, 500 * dt);
        if (p.y <= 0) {
          Object.assign(p, { y: 0, vy: 0, state: 'run' });
          // a blocker who has been tipped over needs a moment to turn round
          if (this.shot === 'tip' && this.hitter.team !== p.team) p.stun = 0.28;
          this.emit('step', p);
        }
      } else {
        p.clock += dt;
        if (p.state === 'dive') {
          p.y = Math.max(0, p.y + p.vy * dt);
          p.vy -= 700 * dt;
          if (p.clock > 0.34) (p.state = 'lie'), (p.clock = 0), this.emit('slide', p);
        } else {
          p.vx *= Math.exp(-dt * 9);
          if (p.clock > 0.42) p.state = 'run';
        }
      }
      p.x = clamp(p.x + p.vx * dt, s < 0 ? -262 : 9, s < 0 ? -9 : 262);
      if (tossing && p.swing < 0.22) {
        const h = p.state === 'jump' ? 57 : 54,
          d = Math.hypot(b.x + s * 7 - p.x, b.y - p.y - h),
          before = p.gap ?? 99;
        p.gap = d;
        if (d < 26 && !(d > 7 && d < before && p.swing < 0.18)) this.serveHit(p, this.grade(p, Math.max(p.swing * 0.8, (d - 6) / 130)));
      }
    }
    // One button: it swings, jumps or dives, whatever the moment asks for.
    press(p, tossing) {
      if (p.state === 'dive' || p.state === 'lie') return;
      const b = this.ball,
        s = p.team.side;
      if (p.state === 'run') {
        const mine = this.canTouch(p);
        if (tossing || (mine && p.team.touches === 2)) {
          const high = this.drop(57 + this.rise(p) * 0.85);
          const low = this.drop(54);
          if (high && high.t > 0.1 && high.t < 0.62 && Math.abs(high.x + s * 7 - p.x) < 46 && !(low && low.t < 0.3)) return this.jump(p);
        }
        // hands up at the net while the others attack
        if (!mine && b.x * s < 0 && Math.abs(p.x) < 50 && this.other(p.team).touches >= 1) return this.jump(p);
        if (mine) {
          const c = this.drop(22);
          if (c && c.t < 0.46) {
            const gap = c.x - p.x;
            if (Math.abs(gap) > 22 + p.reach && Math.abs(gap) < 125) {
              p.state = 'dive';
              p.clock = 0;
              p.face = Math.sign(gap);
              p.vx = p.face * clamp(Math.abs(gap) / Math.max(0.16, c.t), 150, 235 + p.reach * 8);
              p.vy = 95;
              p.swing = 0;
              return this.emit('dive', p);
            }
          }
        }
      }
      p.swing = 0;
      this.emit('swing', p);
    }

    // ---------- machine players ----------
    // Who of the pair goes for the ball
    taker(team) {
      if (team.touches) return team.players.find((p) => p !== team.last) || null;
      const f = team.call;
      if (f && f.id === this.flight.id && this.t - f.at < 0.25) return f.p;
      const c = this.drop(30);
      let best = null;
      if (c && c.x * team.side > 0) {
        const need = (p) => Math.max(0, Math.abs(p.x - c.x) - 16) / (152 * p.speed) + (p.state === 'run' ? 0 : 0.3) - (p.human ? 0.1 : 0) - (f?.id === this.flight.id && f.p === p ? 0.15 : 0);
        const [a, z] = team.players;
        best = team.last === a ? z : team.last === z ? a : need(a) <= need(z) ? a : z;
      }
      const fresh = !f || f.id !== this.flight.id || f.p !== best;
      team.call = { id: this.flight.id, at: this.t, p: best };
      if (fresh && best && c.t > 0.4 && team.players.some((p) => p.human)) this.emit('call', { p: best, mate: this.mate(best) });
      return best;
    }
    think(p, dt) {
      const i = p.in,
        m = p.mind,
        k = p.skill,
        team = p.team,
        s = team.side,
        b = this.ball;
      i.x = i.y = 0;
      i.act = i.jump = false;
      if (this.server === p && this.status === 'serve') {
        i.act = this.clock > m.serve && Math.abs(p.x - p.home) < 4;
        m.leap = this.random() < (team.style.jumpServe ?? 0.3 + k.level * 0.5);
        m.err = Math.abs(this.gauss()) * k.err;
        m.aim = this.random();
        return;
      }
      if (this.server === p && this.status === 'toss') return this.thinkServe(p, i, m);
      if (this.status !== 'rally') return;
      if (m.id !== this.flight.id) {
        if (m.next !== this.flight.id) {
          m.next = this.flight.id;
          m.wait = k.react * (0.7 + this.random() * 0.6) * (this.hitter?.team === team ? 0.35 : b.combo ? 1.35 : this.shot === 'tip' ? 1.2 : 1);
        }
        if ((m.wait -= dt) > 0) return void this.walk(p, m.to ?? p.x);
        m.id = this.flight.id;
        const hard = team.touches === 0 && this.hitter?.team !== team ? clamp(Math.hypot(b.vx, b.vy) / 260, 1, 2.2) : 1;
        m.err = Math.abs(this.gauss()) * k.err * hard;
        m.off = this.gauss() * k.off * hard;
        m.leapt = false;
        m.pressed = false;
        m.pick = null;
        m.guard = s * (this.half - 78 + this.gauss() * 18 + (k.level - 0.5) * 10);
        m.lazy = this.random();
      }
      const c = this.drop(30),
        ours = c ? c.x * s > 0 : b.x * s > 0;
      let to = p.home;
      if (ours && (b.x * s > -4 || b.vx * s > 0)) {
        const who = this.taker(team);
        // let a ball go that will land outside
        const out = c && team.touches === 0 && this.hitter?.team !== team && Math.abs(this.drop(b.r)?.x ?? 0) > this.half + 7 && m.lazy < k.judge;
        if (out) {
          if (who === p && !m.told) (m.told = this.flight.id), this.emit('leave', p);
          to = p.x;
        } else if (who === p) return this.play(p, i, m, k);
        else to = team.touches === 0 ? s * 50 : team.touches === 1 ? s * 82 : s * 74;
      } else to = this.defend(p, i, m, k);
      m.to = to;
      this.walk(p, to);
    }
    walk(p, to) {
      const gap = to - p.x;
      p.in.x = Math.abs(gap) < 3 ? 0 : clamp(gap / 10, -1, 1) * p.skill.move;
    }
    // My ball: get there, and swing in time
    play(p, i, m, k) {
      const team = p.team,
        s = team.side,
        b = this.ball;
      if (team.touches === 2) {
        const reach = 57 + this.rise(p) * 0.9;
        let c = this.drop(reach);
        if (!c || p.state === 'jump') {
          const near = this.drop(NET + 22);
          c = c || near;
        }
        if (c && c.x * s > 0 && Math.abs(c.x) < 125) {
          const up = this.leapSpeed(p) / this.pull;
          const h = clamp(reach - 57, 6, 200),
            need = Math.min(up, (this.leapSpeed(p) - Math.sqrt(Math.max(0, this.leapSpeed(p) ** 2 - 2 * this.pull * Math.min(h, this.rise(p) * 0.9)))) / this.pull);
          const x = c.x + s * 7 + m.off * 0.3;
          m.to = x;
          if (p.state === 'run') {
            // a short run-up, not standing under the ball
            this.walk(p, c.t > need + 0.35 ? x + s * 22 : x);
            if (c.t <= need + 0.03 && Math.abs(p.x - x) < 34 && !m.leapt) (m.leapt = true), (i.jump = true);
            if (!m.leapt || p.state !== 'run') return;
          } else if (p.state === 'jump') {
            const d = Math.hypot(b.x - (p.x - s * 7), b.y - p.y - 57);
            this.aim(p, m, k);
            i.x = m.pick.x;
            i.y = m.pick.y;
            if (!m.pressed && (d < 8 + m.err * 110 || (p.vy < 0 && b.y < p.y + 60 && d < 24))) (m.pressed = true), (i.act = true);
            return;
          }
        }
      }
      if (p.state !== 'run') return;
      const soft = Math.hypot(b.vx, b.vy) < 330 || b.vy > 0,
        top = team.touches > 0 && soft ? 54 : 30,
        c = this.drop(top);
      if (!c) return this.walk(p, b.x);
      const x = c.x + m.off * (team.touches ? 0.4 : 1);
      m.to = x;
      this.walk(p, x);
      const gap = Math.abs(c.x - p.x),
        run = 152 * p.speed * k.move * c.t;
      if (c.t < 0.36 && gap > run + 17 + p.reach && m.lazy < k.dive) return void (i.act = !p.was.act);
      if (c.t <= m.err + 0.02 && gap < 19 + p.reach && !m.pressed) {
        m.pressed = true;
        i.act = true;
        if (team.touches === 1) {
          const st = team.style,
            r = this.random();
          i.x = r < (st.quick ?? 0.12 + k.level * 0.12) ? -s : r > 1 - (st.pipe ?? 0.1) ? s : 0;
        } else if (team.touches === 2) i.x = this.random() < 0.6 ? -s : 0;
      }
    }
    // Where to put it: into the gap if this player can see it
    aim(p, m, k) {
      if (m.pick) return;
      const foes = this.other(p.team).players,
        s = p.team.side,
        st = p.team.style,
        wall = foes.some((q) => Math.abs(q.x) < 36 && (q.state === 'jump' || Math.abs(q.x) < 22));
      const spots = [
        { kind: 'deep', at: 176, x: -s, y: 0 },
        { kind: 'mid', at: 118, x: 0, y: 0 },
        { kind: 'sharp', at: 66, x: 0, y: 1 },
        { kind: 'tip', at: 40, x: 0, y: -1 },
      ];
      let best = null;
      for (const o of spots) {
        const open = Math.min(...foes.map((q) => (q.state === 'jump' && Math.abs(q.x) < 36 ? 90 : Math.abs(Math.abs(q.x) - o.at))));
        let v = this.random() * 60 * (1.4 - k.level) + open * (0.25 + k.level * 0.6) + (st[o.kind] || 0) * 60;
        if (o.kind === 'tip') v += wall ? 2 + k.level * 9 : -34;
        if (o.kind === 'sharp' && wall) v -= 18 * k.level;
        if (!best || v > best.v) best = { ...o, v };
      }
      m.pick = best;
    }
    defend(p, i, m, k) {
      const team = p.team,
        s = team.side,
        foe = this.other(team),
        b = this.ball,
        mate = this.mate(p);
      if (foe.touches >= 1 && b.x * s < 0) {
        // one goes up at the net, the other stays back; with a person beside us, take what is left
        const mateNear = Math.abs(mate.x) < 55,
          front = mate.human ? !mateNear && Math.abs(p.x) < Math.abs(mate.x) + 30 : (p.block || 0) + (p.n ? 0 : 0.1) >= (mate.block || 0) + (mate.n ? 0 : 0.1);
        const setAt = this.drop(80);
        if (front && foe.touches === 2 && setAt && Math.abs(setAt.x) < 70) {
          if (p.state === 'run') {
            const up = foe.players.find((q) => q.state === 'jump' && Math.abs(q.x) < 95);
            m.watch = up ? (m.watch || 0) + 1 / 120 : 0;
            if (up && m.watch > k.block && Math.abs(p.x) < 28 && m.lazy < k.commit * (1 - 0.22 * (team.wary || 0))) i.jump = true;
          }
          return s * 15;
        }
        if (front) return s * 42;
        return m.guard || s * 125;
      }
      const net = mate.human ? Math.abs(mate.x) > Math.abs(p.x) : !p.n;
      return s * (net ? 74 : 142);
    }
    thinkServe(p, i, m) {
      const s = p.team.side;
      i.x = m.aim < 0.4 ? -s : m.aim > 0.85 ? s : 0;
      const c = this.drop(57 + this.rise(p) * 0.9);
      if (m.leap && p.state === 'run') {
        const up = (this.leapSpeed(p) / this.pull) * 0.72;
        if (c && c.t <= up && this.ball.vy < 0) i.jump = true;
        if (!c && this.ball.vy < 0) m.leap = false;
        return;
      }
      if (p.state === 'jump') {
        const d = Math.hypot(this.ball.x + s * 7 - p.x, this.ball.y - p.y - 57);
        if (d < 9 + m.err * 150) i.act = !p.was.act;
      } else {
        const low = this.drop(54);
        if (low && low.t < m.err) i.act = !p.was.act;
      }
    }
  }
  // From 0 (first day on the sand) to 1 (champion)
  function skill(level) {
    return {
      level,
      react: 0.44 - level * 0.17, // seconds before a new flight is read
      err: 0.17 - level * 0.13, // how early the hands come
      off: 13 - level * 11, // how far beside the ball the feet stop
      move: 0.8 + level * 0.2,
      dive: 0.25 + level * 0.75,
      judge: level * 1.1 - 0.15, // sees that a ball goes out
      block: 0.17 - level * 0.12,
      commit: 0.4 + level * 0.35, // goes up at all
    };
  }

  const api = { Match, NET, HALF, FULL, PERFECT, GOOD, POOR, clamp };
  if (typeof module === 'object') module.exports = api;
  else window.Volley = api;
})();
