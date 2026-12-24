'use strict';
// Rules of the climb. No DOM here, so game.test.cjs can run whole climbs in Node.
//
// The stairway is a list of rows. A stone in row i sits at column x, and the next
// stone is one row up and one column to the left or right. A row can be empty (a gap)
// or hold two stones (a fork).
(() => {
  // chunks: how often each piece of stairway turns up. speed: rows a second that the
  // dark swallows, at the bottom and at the top of the world.
  const worlds = [
    { name: '황혼의 신전', rows: 120, speed: [2.5, 3.3], chunks: { walk: 5, gap: 4 }, forks: [0.35, 0.72] },
    { name: '가시 정원', rows: 130, speed: [2.5, 3.3], chunks: { walk: 4, gap: 2, thorn: 4, thorns: 2 }, forks: [0.3, 0.7] },
    { name: '폭풍의 계단', rows: 140, speed: [2.7, 3.6], chunks: { walk: 6, gap: 4 }, forks: [0.4, 0.75], storm: true },
    { name: '태엽 천문대', rows: 140, speed: [2.7, 3.6], chunks: { walk: 4, gap: 2, slide: 6 }, forks: [0.3, 0.66] },
    { name: '별의 바다', rows: 170, speed: [2.8, 3.8], chunks: { walk: 4, gap: 2, thorn: 1, slide: 2, faint: 5 }, forks: [0.25, 0.6], sprint: 34 },
  ];
  const levels = {
    easy: { hearts: 5, pace: 0.72, bolts: 3.6 },
    normal: { hearts: 3, pace: 1, bolts: 2.5 },
    endless: { hearts: 3, pace: 1, bolts: 2.5 },
  };
  const SECTOR = 70; // rows of one world in the endless climb
  const LEAD = 12; // the dark is never further behind than this
  const GAUGE = 12; // stars that call the wind
  const WIND = 4;
  const THORN = { cycle: 2.2, up: 1.15 }; // seconds
  const SLIDE = 0.95;

  class Climb {
    constructor(level = 'normal', emit = () => {}, random = Math.random) {
      this.mode = level;
      this.level = levels[level];
      this.endless = level === 'endless';
      this.emit = emit;
      this.random = random;
      this.time = 0;
      this.shards = 0; // one bit for each world
      this.falls = 0;
      this.load(0);
    }

    load(index) {
      this.index = index;
      this.world = worlds[index];
      this.t = 0;
      this.rows = [];
      this.x = 0; // where the next piece starts
      this.first = 0; // rows below this have been dropped (endless)
      this.shards &= ~(1 << index);
      this.addRow({ x: 0, type: 'altar' });
      this.walk(6);
      if (this.endless) {
        this.top = Infinity;
        this.nextFork = 30;
        this.nextHeart = 60;
        this.extend(60);
      } else this.build();
      this.hearts = this.level.hearts;
      this.row = 0;
      this.stone = this.rows[0].stones[0];
      this.at = 0; // column of the climber
      this.facing = this.rows[1].stones[0].x;
      this.move = { kind: 'stand', row: 0, x: 0, t: 1, time: 1 };
      this.fall = -5;
      this.started = false;
      this.combo = this.best = 0;
      this.gauge = 0;
      this.wind = this.calm = this.safe = this.stun = this.wait = this.idle = 0;
      this.queue = [];
      this.pace = 3;
      this.bolt = null;
      this.nextBolt = 2.5;
      this.sprinting = false;
      this.status = 'play'; // play | clear | over
    }

    // ---------- building ----------
    theme(i) {
      return this.endless ? Math.floor(Math.max(0, i - 1) / SECTOR) % worlds.length : this.index;
    }
    addRow(...stones) {
      const i = this.rows.length;
      for (const s of stones) {
        s.row = i;
        s.type ??= 'stone';
        s.look = Math.floor(this.random() * 4);
      }
      this.rows.push({ i, stones, theme: this.theme(i) });
      return stones[0];
    }
    turn() {
      if (this.x > 6) return -1;
      if (this.x < -6) return 1;
      return this.random() < 0.5 ? -1 : 1;
    }
    walk(n, type) {
      const style = this.random();
      let dir = this.turn();
      const out = [];
      for (let k = 0; k < n; k++) {
        // Long runs, zigzags or no pattern at all.
        if (k && style < 0.3) dir = -dir;
        else if (k && (style > 0.6 || k % 3 === 0)) dir = this.turn();
        if (Math.abs(this.x) > 6) dir = this.turn();
        this.x += dir;
        out.push(this.addRow({ x: this.x, type }));
      }
      return out;
    }
    piece(kind) {
      const r = this.random;
      if (kind === 'walk') {
        const steps = this.walk(4 + Math.floor(r() * 5));
        if (r() < 0.62) for (const s of steps.slice(-3 - Math.floor(r() * 3))) s.item = 'star';
      } else if (kind === 'gap') {
        this.walk(1 + Math.floor(r() * 3));
        this.addRow();
        const lean = r() < 0.4 ? 0 : 2 * this.turn();
        this.x += lean;
        const land = this.addRow({ x: this.x });
        if (r() < 0.45) land.item = 'star';
      } else if (kind === 'thorn' || kind === 'thorns') {
        // One is a jump. Two in a row have to be timed.
        this.walk(1 + Math.floor(r() * 2));
        const phase = r() * THORN.cycle;
        for (const s of this.walk(kind === 'thorn' ? 1 : 2, 'thorn')) s.phase = phase;
        this.walk(2);
      } else if (kind === 'slide') {
        // The stone swings to either side; the one after it is always back in the middle.
        const n = 1 + Math.floor(r() * 3);
        this.walk(1);
        for (let k = 0; k < n; k++) {
          const s = this.addRow({ x: this.x, base: this.x, type: 'slide', phase: r() * 2 * SLIDE });
          s.x = this.slideX(s, 0);
          const back = this.addRow({ x: this.x });
          if (r() < 0.4) back.item = 'star';
        }
      } else if (kind === 'faint') {
        this.walk(1);
        this.walk(4 + Math.floor(r() * 4), 'faint');
        this.walk(1);
      }
    }
    // Two ways up that meet again. The hard side holds the prize.
    fork(prize, theme) {
      this.walk(1);
      const x = this.x,
        side = this.random() < 0.5 ? -1 : 1;
      const hazard = ['gap', 'thorn', 'gap', 'gap', 'faint'][theme];
      const phase = this.random() * THORN.cycle;
      [1, 2, 3, 2, 1].forEach((out, k) => {
        const easy = { x: x - side * out },
          hard = { x: x + side * out };
        hard.item = k === 2 ? prize : 'star';
        if (hazard === 'faint') hard.type = 'faint';
        if (hazard === 'thorn' && k % 2) Object.assign(hard, { type: 'thorn', phase, item: undefined });
        if (hazard === 'gap' && (k === 1 || (k === 3 && prize === 'shard'))) this.addRow(easy);
        else this.addRow(easy, hard);
      });
      this.addRow({ x });
      this.walk(1);
    }
    pick(chunks) {
      let left = this.random() * Object.values(chunks).reduce((a, b) => a + b);
      for (const kind in chunks) if ((left -= chunks[kind]) < 0) return kind;
      return 'walk';
    }
    build() {
      const { rows, chunks, forks, sprint = 6 } = this.world,
        end = rows - sprint;
      const at = forks.map((f) => Math.round(f * rows));
      const shard = Math.floor(this.random() * 2);
      let heart = this.random() < 0.8 ? rows * 0.55 : Infinity,
        made = 0;
      while (this.rows.length < end) {
        const n = this.rows.length;
        if (n >= at[made]) this.fork(made++ === shard ? 'shard' : 'heart', this.index);
        else if (n > heart) {
          this.walk(3)[1].item = 'heart';
          heart = Infinity;
        } else this.piece(n < 14 ? 'walk' : this.pick(chunks));
      }
      this.sprintAt = this.world.sprint ? this.rows.length : Infinity;
      this.walk(Math.max(3, rows - this.rows.length));
      this.addRow({ x: (this.x += this.turn()), type: 'gate' });
      this.top = this.rows.length - 1;
    }
    extend(to) {
      while (this.rows.length < to) {
        const n = this.rows.length,
          theme = this.theme(n);
        if (n >= this.nextFork) {
          this.fork(n > this.nextHeart ? 'heart' : 'star', theme);
          if (n > this.nextHeart) this.nextHeart = n + 90;
          this.nextFork = n + 38 + Math.floor(this.random() * 20);
        } else {
          // The further up, the more the worlds run together.
          const own = worlds[theme].chunks,
            other = worlds[Math.floor(this.random() * Math.min(5, 1 + Math.floor(n / SECTOR)))].chunks;
          this.piece(this.pick(this.random() < 0.7 ? own : other));
        }
      }
    }

    // ---------- the state of a stone ----------
    slideX(s, ahead = 0) {
      if (s.held !== undefined) return s.held;
      return s.base + (Math.floor((this.t + ahead + s.phase) / SLIDE) % 2 ? 1 : -1);
    }
    // 0 while the thorns are in, 1 while they are out, in between just before they rise.
    thorns(s) {
      const p = (this.t + s.phase) % THORN.cycle;
      if (p < THORN.up) return 1;
      return p > THORN.cycle - 0.4 ? 0.4 : 0;
    }
    // Seconds until the thorns are out.
    thornsIn(s) {
      const p = (this.t + s.phase) % THORN.cycle;
      return p < THORN.up ? 0 : THORN.cycle - p;
    }
    // Faint stones go out two steps ahead of the climber, and glimmer again if one waits.
    lit(s) {
      return s.type !== 'faint' || s.row <= this.row || s.row > this.row + 2 || this.idle > 1 || this.wind > 0;
    }
    around(row, x, reach) {
      return (this.rows[row]?.stones || []).filter((s) => Math.abs(this.column(s) - x) === reach);
    }
    column(s) {
      return s.type === 'slide' ? this.slideX(s) : s.x;
    }

    // ---------- climbing ----------
    // kind: -1 left, 1 right, 0 jump
    act(kind) {
      if (this.status !== 'play' || this.stun > 0) return;
      if (this.wait > 0) {
        if (this.queue.length < 2) this.queue.push(kind);
        return;
      }
      if (kind) this.facing = kind;
      if (this.wind > 0) return this.fly(kind);
      if (kind) return this.step(kind);
      const next = this.around(this.row + 1, this.at, 1);
      if (next.some((s) => s.type !== 'thorn')) return this.hop();
      const land = this.landing();
      if (land) this.go(land, 'leap');
      else this.hop();
    }
    step(dir) {
      const next = (this.rows[this.row + 1]?.stones || []).find((s) => {
        // A swinging stone still counts for a moment around the swing.
        if (s.type === 'slide') return [0, -0.13, 0.08].some((d) => this.slideX(s, d) === this.at + dir);
        return s.x === this.at + dir;
      });
      if (!next) {
        this.move = { kind: 'slip', row: this.row, x: this.at, dir, t: 0, time: 0.45 };
        return this.hurt('slip', 0.45);
      }
      if (next.type === 'slide') next.held = this.at + dir;
      this.go(next, 'step');
      if (next.type === 'thorn' && this.thorns(next) === 1) this.hurt('thorn', 0.3);
    }
    landing() {
      const two = this.rows[this.row + 2]?.stones || [];
      return two
        .filter((s) => Math.abs(this.column(s) - this.at) <= 2)
        .sort((a, b) => Math.abs(this.column(a) - this.at - this.facing) - Math.abs(this.column(b) - this.at - this.facing))[0];
    }
    hop() {
      this.move = { kind: 'hop', row: this.row, x: this.at, t: 0, time: 0.24 };
      this.wait = 0.24;
      this.emit('hop');
    }
    // On the wind every key goes the right way.
    fly(kind) {
      const next = this.around(this.row + 1, this.at, 1);
      const s = next.find((s) => this.column(s) === this.at + kind) || next[0];
      const to = s || this.landing();
      if (to) this.go(to, s ? 'step' : 'leap');
    }
    go(stone, kind) {
      const x = this.column(stone);
      if (stone.type === 'slide') stone.held = x;
      const leap = kind === 'leap';
      this.move = { kind, row: this.row, x: this.at, t: 0, time: leap ? 0.24 : 0.11 };
      this.wait = leap ? 0.2 : 0.07;
      if (x !== this.at) this.facing = Math.sign(x - this.at);
      this.pace += (Math.min(8, 1 / Math.max(0.1, this.idle)) - this.pace) * 0.25;
      this.idle = 0;
      this.started = true;
      this.row = stone.row;
      this.at = x;
      this.stone = stone;
      this.combo++;
      this.best = Math.max(this.best, this.combo);
      this.emit('step', { kind, stone });
      if (stone.item) this.take(stone);
      if (this.combo % 30 === 0 && !this.wind) {
        this.calm = 1.6;
        this.emit('calm', this.combo);
      }
      if (leap && stone.type === 'thorn' && this.thorns(stone) === 1) this.hurt('thorn', 0.3);
      if (this.endless) {
        if (this.row % 50 === 0 || (leap && this.row % 50 === 1)) this.emit('height', Math.floor(this.row / 50) * 50);
        this.extend(this.row + 50);
        while (this.first < this.row - 30) this.rows[this.first++] = { stones: [], theme: 0 };
      } else if (this.row >= this.sprintAt && !this.sprinting) {
        this.sprinting = true;
        this.emit('sprint');
      }
      if (this.row === this.top && this.status === 'play') {
        this.status = 'clear';
        this.emit('clear');
      }
    }
    take(stone) {
      const item = stone.item;
      stone.item = null;
      if (item === 'heart') this.hearts = Math.min(this.level.hearts, this.hearts + 1);
      if (item === 'shard') this.shards |= 1 << this.index;
      if (item === 'star' && !this.wind) this.gauge++;
      this.emit(item, stone);
      if (this.gauge >= GAUGE) {
        this.gauge = 0;
        this.wind = WIND;
        this.queue.length = 0;
        this.emit('wind');
      }
    }
    hurt(why, stun) {
      if (this.wind > 0) return;
      this.stun = stun;
      this.queue.length = 0;
      if (this.safe > 0) return this.emit('stumble');
      this.combo = 0;
      this.hearts--;
      this.safe = 1.1;
      this.emit('hurt', why);
      if (this.hearts <= 0) this.end(why);
    }
    end(why) {
      this.status = 'over';
      this.killer = why;
      this.falls++;
      this.emit('over', why);
    }

    // ---------- time ----------
    speed() {
      if (this.endless) return Math.min(5.4, 2.4 + this.row / 170);
      const [a, b] = this.world.speed;
      return (a + (b - a) * (this.row / this.top)) * this.level.pace * (this.sprinting ? 1.2 : 1);
    }
    // 0 far from the dark, 1 as it takes the stone underfoot
    get danger() {
      return this.started ? Math.max(0, Math.min(1, 1 - (this.row - this.fall) / 6)) : 0;
    }
    get lives() {
      return this.hearts;
    }

    update(dt, held = 0) {
      if (this.status !== 'play') return;
      const before = this.stone.type === 'thorn' && this.thorns(this.stone);
      this.t += dt;
      if (this.started) this.time += dt;
      for (const k of ['calm', 'safe', 'stun', 'wait']) this[k] = Math.max(0, this[k] - dt);
      this.idle += dt;
      this.move.t = Math.min(1, this.move.t + dt / this.move.time);
      if (this.wind > 0) {
        this.wind -= dt;
        // A held key keeps climbing on the wind.
        if (held && !this.wait && !this.queue.length) this.act(held);
        if (this.wind <= 0) {
          this.wind = 0;
          this.safe = 1;
          this.stun = 0.18; // swallows the last of the mashing
          this.queue.length = 0;
          this.emit('windEnd');
        }
      }
      if (!this.wait && this.queue.length) this.act(this.queue.shift());
      if (this.status !== 'play') return;
      if (this.stone.type === 'thorn' && before < 1 && this.thorns(this.stone) === 1) this.hurt('thorn', 0.3);
      this.storm(dt);
      if (this.status !== 'play' || !this.started) return;
      if (!this.calm && !this.wind) this.fall += this.speed() * dt;
      this.fall = Math.max(this.fall, this.row - LEAD);
      if (this.fall >= this.row) this.end('dark');
    }
    // Lightning marks a stone a second before it strikes, about where the climber will be.
    storm(dt) {
      if (this.bolt) {
        this.bolt.t -= dt;
        if (this.bolt.t > 0) return;
        const { stone } = this.bolt;
        this.bolt = null;
        stone.burnt = this.t;
        this.emit('bolt', stone);
        if (this.stone === stone) this.hurt('bolt', 0.35);
        return;
      }
      if (!worlds[this.theme(this.row)].storm || !this.started) return;
      if ((this.nextBolt -= dt) > 0) return;
      const ahead = Math.round(Math.max(2, Math.min(5, this.pace)));
      const row = this.rows[this.row + ahead],
        stone = row?.stones[Math.floor(this.random() * row.stones.length)];
      if (!stone || stone.type !== 'stone' || stone.row >= this.top - 1) return;
      this.bolt = { stone, t: 1 };
      this.nextBolt = this.level.bolts * (0.7 + this.random() * 0.6);
      this.emit('warn', stone);
    }
  }

  const api = { Climb, worlds, levels, GAUGE, WIND, LEAD, SECTOR, SLIDE };
  if (typeof module === 'object') module.exports = api;
  else window.Stairs = api;
})();
