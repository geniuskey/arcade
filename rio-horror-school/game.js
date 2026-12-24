'use strict';
// Rules of the night. No DOM here, so game.test.cjs can play whole floors in Node.
(() => {
  // # wall  , classroom  . corridor  d desk  K shelf  P pillar  D door
  // H cabinet to hide in, set from `hides`
  // S start  X stairs  i possible item spot  g/h ghost spawns
  const floors = [
    {
      name: '4층',
      rule: '눈을 떼지 마',
      ghosts: ['yuri'],
      item: { id: 'fuse', name: '퓨즈', left: '퓨즈가' },
      angle: 0,
      lamps: [[4, 7, 'cold'], [13, 8, 'flick'], [21, 7, 'flick'], [12, 3, 'flick'], [21, 12, 'cold']],
      hides: [[4, 6], [12, 6], [21, 6], [4, 9], [12, 9], [21, 9]],
      map: [
        '###########################',
        '#i,,,,,,#,,,,,,,,#,,,,,,,i#',
        '#,d,d,d,#,d,d,d,,#,d,d,d,,#',
        '#,,,,,,,D,,,,,,,,D,,,,,,,,#',
        '#,d,d,d,#,d,d,d,,#,d,d,d,,#',
        '#,,,,,,,#,,,,i,,,#,,,,,,,,#',
        '#D####D##D#####D##D#####D##',
        '#S............g...........X',
        '#.........................#',
        '#D####D##D#####D##D#####D##',
        '#,,,,,,,#,,,,,,,,#,,,,,,,,#',
        '#,d,d,d,#,d,d,d,,#,d,d,d,,#',
        '#,,,,,,,D,,,,,,,,D,,,,,,,,#',
        '#,d,d,d,#,d,d,d,,#,d,d,d,,#',
        '#i,,,,,,#,,,,i,,,#,,,,,,,i#',
        '###########################',
      ],
      diary:
        '3월 2일. 전학 온 첫날인데 아무도 나를 보지 않았다. 누가 날 바라봐 주면, 너무 좋아서 꼼짝도 못 할 텐데.',
    },
    {
      name: '3층',
      rule: '뛰지 마',
      ghosts: ['guard'],
      item: { id: 'key', name: '열쇠', left: '열쇠가' },
      angle: 0,
      lamps: [[7, 1, 'cold'], [20, 2, 'flick'], [13, 9, 'flick'], [2, 13, 'cold'], [18, 16, 'flick'], [7, 6, 'flick']],
      hides: [[7, 3], [19, 3], [5, 8], [21, 8], [9, 10], [17, 10], [7, 15], [19, 15]],
      map: [
        '###########################',
        '#S........................#',
        '#.........................#',
        '#..##D###D##...##D###D##..#',
        '#..#,,,,,,i#...#i,,,,,,#..#',
        '#..#,d,d,d,#...#,d,d,d,#..#',
        '#..#,,,,,,,D...D,,,,,,,#..#',
        '#..#i,,,,,,#...#,,,,,,i#..#',
        '#..####D####...####D####..#',
        '#............g............#',
        '#..####D####...####D####..#',
        '#..#,,,,,,i#...#i,,,,,,#..#',
        '#..#,d,d,d,#...#,d,d,d,#..#',
        '#..#,,,,,,,D...D,,,,,,,#..#',
        '#..#i,,,,,,#...#,,,,,,i#..#',
        '#..##D###D##...##D###D##..#',
        '#.........................#',
        '#.........................#',
        '########################X##',
      ],
      diary:
        '5월 11일. 수위 아저씨는 앞이 잘 안 보이신다. 그래도 내 발소리만 듣고 "유리구나" 하고 불러 주신다.',
    },
    {
      name: '2층',
      rule: '불을 꺼',
      ghosts: ['child'],
      item: { id: 'card', name: '보안카드', left: '보안카드가' },
      angle: Math.PI,
      lamps: [[22, 7, 'flick'], [13, 13, 'flick'], [6, 9, 'flick'], [20, 16, 'flick']],
      hides: [[0, 5], [12, 6], [12, 9], [12, 13], [5, 15], [19, 6], [17, 9], [18, 14], [24, 11]],
      map: [
        '###########################',
        '#i,,,,,,,,,,#,,,,,i#i,,,,,#',
        '#,KKKK,KKKK,#,d,d,,#,,d,d,#',
        '#,,,,,,,,,,,#,,,,,,D,,,,,,#',
        '#,KKKK,KKKK,D,d,d,,#,,d,d,#',
        '#,,,,,,,,,,,#,,,,,,#,,,,,,#',
        '#,KKKK,KKKK,##D##D###D##D##',
        '#,,,,,,,,,,,D............S#',
        '#,KKKK,KKKK,#.............#',
        '#,,,,,i,,,,,#..####D###D#.#',
        '#,KKKK,KKKK,#..#,,,,,,,i#.#',
        '#,,,,,g,,,,,D..D,d,d,d,,#.#',
        '#,KKKK,KKKK,#..#,,,,,,,,D.#',
        '#,,,,,,,,,,,#..#,d,d,d,,#.#',
        '#i,,,,,,,,,,#..#####D####.#',
        '##D#####D####.............#',
        '#.........................#',
        '#.........................#',
        '#X#########################',
      ],
      diary:
        '9월 8일. 동생은 깜깜한 걸 무서워한다. 불이 켜진 곳이면 어디든 쪼르르 따라온다. 귀찮지만 귀엽다.',
    },
    {
      name: '1층',
      rule: '마지막 복도',
      ghosts: ['yuri', 'guard'],
      item: { id: 'master', name: '현관 열쇠 조각', left: '열쇠 조각이' },
      angle: 0,
      lamps: [[6, 7, 'cold'], [20, 8, 'flick'], [13, 11, 'cold'], [1, 13, 'flick'], [25, 13, 'flick'], [13, 2, 'flick']],
      hides: [[4, 6], [13, 6], [22, 6], [8, 11], [18, 11], [5, 14], [21, 14]],
      map: [
        '###########################',
        '#i,,,,,,,#,,,i,,,#,,,,,,,i#',
        '#,d,d,d,,#,,,,,,,#,,d,d,d,#',
        '#,,,,,,,,D,,K,K,,D,,,,,,,,#',
        '#,d,d,d,,#,,K,K,,#,,d,d,d,#',
        '#,,,,,,,,#,,,,,,,#,,,,,,,,#',
        '##D####D###D###D###D####D##',
        '#S........................#',
        '#.......................g.#',
        '#..##D###.........###D##..#',
        '#..#,,,,#..P...P..#,,,,#..#',
        '#..D,,,,#.........#,,,,D..#',
        '#..#,,,,D..P.h.P..D,,,,#..#',
        '#..#i,,,#.........#,,,i#..#',
        '#..######..P...P..######..#',
        '#.........................#',
        '#.........................#',
        '#############X#############',
      ],
      diary:
        '12월 24일. 눈이 와서 다들 먼저 갔다. 누가 "같이 집에 가자"고 말해 주면 좋겠다. 그럼 나도 집에 갈 수 있을 텐데.',
    },
  ];

  const levels = {
    easy: { lives: 5, yuri: 1.45, chase: 2.6, guard: 2.3, child: 2.4, grab: 1.3, blink: 0, hear: 8 },
    normal: { lives: 3, yuri: 1.9, chase: 3.15, guard: 2.8, child: 2.9, grab: 0.9, blink: 8, hear: 10 },
    hard: { lives: 2, yuri: 2.35, chase: 3.4, guard: 3.2, child: 3.25, grab: 0.6, blink: 5, hear: 12 },
  };
  const WALK = 2.1,
    RUN = 3.7,
    BODY = 0.22,
    VIEW = 0.56; // half of the horizontal angle in which Yuri counts as watched
  const walls = '#KPXH';
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  class Night {
    constructor(level = 'normal', emit = () => {}, random = Math.random) {
      this.level = levels[level];
      this.emit = emit;
      this.random = random;
      this.lives = this.level.lives;
      this.time = 0;
      this.catches = 0;
      this.diaries = 0;
      this.load(0);
    }

    load(index) {
      const floor = floors[index];
      this.index = index;
      this.floor = floor;
      this.w = floor.map[0].length;
      this.h = floor.map.length;
      this.cells = floor.map.map((row) => row.split(''));
      for (const [x, y] of floor.hides) this.cells[y][x] = 'H';
      this.doors = new Map();
      this.seen = new Uint8Array(this.w * this.h);
      const spots = [],
        spawn = [];
      this.cells.forEach((row, y) =>
        row.forEach((c, x) => {
          const at = { x: x + 0.5, y: y + 0.5 };
          if (c === 'S') this.start = at;
          if (c === 'X') this.exit = at;
          if (c === 'i') spots.push(at);
          if (c === 'g') spawn[0] = at;
          if (c === 'h') spawn[1] = at;
          if (c === 'D') {
            const flat = walls.includes(row[x - 1]) && walls.includes(row[x + 1]);
            this.doors.set(y * this.w + x, { ...at, flat, open: 0, hold: 0 });
          }
          if ('Sgh'.includes(c)) row[x] = '.';
          if (c === 'i') row[x] = ',';
          // Ghost spawns inside a classroom keep its wooden floor.
          if (c === 'g' && row[x + 1] === ',') row[x] = ',';
        }),
      );
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      this.items = spots.slice(0, 3).map((p) => ({ ...p, kind: 'item' }));
      this.diary = { ...spots[3], kind: 'diary', taken: false };
      this.spawn = spawn;
      this.got = 0;
      this.finale = false;
      this.reset();
    }

    // Put everybody back at the entrance. Collected items stay collected.
    reset() {
      this.player = { ...this.start, a: this.floor.angle, light: true, stamina: 1, tired: false, spin: 0, hidden: null };
      this.ghosts = this.floor.ghosts.map((kind, i) => ({
        ...this.spawn[i],
        kind,
        mode: 'roam',
        rest: 0,
        grab: 0,
        pose: 0,
        moved: 0,
        speed: 0,
      }));
      if (this.finale) this.ghosts.length = 1;
      this.balls = this.index ? 3 : 0;
      this.ball = null;
      this.grace = 2.5;
      this.stare = 0;
      this.blackout = 0;
      this.stride = 0;
      this.noise = null;
      this.danger = 0;
      this.bearing = 0;
      this.scan = 0;
      this.status = 'play';
    }

    cell(x, y) {
      return this.cells[Math.floor(y)]?.[Math.floor(x)] ?? '#';
    }
    door(x, y) {
      return this.doors.get(Math.floor(y) * this.w + Math.floor(x));
    }
    blocked(x, y) {
      const c = this.cell(x, y);
      if (walls.includes(c)) return true;
      if (c === 'D') return this.door(x, y).open < 0.7;
      if (c === 'd') return Math.abs((x % 1) - 0.5) < 0.34 && Math.abs((y % 1) - 0.5) < 0.34;
      return false;
    }
    fits(x, y) {
      for (const dx of [-BODY, 0, BODY])
        for (const dy of [-BODY, 0, BODY]) if (this.blocked(x + dx, y + dy)) return false;
      return true;
    }
    clear(a, b) {
      const n = Math.ceil(away(a, b) * 12);
      for (let i = 1; i < n; i++) {
        const x = a.x + ((b.x - a.x) * i) / n,
          y = a.y + ((b.y - a.y) * i) / n,
          c = this.cell(x, y);
        if (walls.includes(c) || (c === 'D' && this.door(x, y).open < 0.5)) return false;
      }
      return true;
    }
    // Walking distance from every cell to a point. Desks are walked around.
    field(to) {
      const d = new Int16Array(this.w * this.h).fill(-1),
        queue = [Math.floor(to.y) * this.w + Math.floor(to.x)];
      d[queue[0]] = 0;
      for (let i = 0; i < queue.length; i++)
        for (const step of [1, -1, this.w, -this.w]) {
          const n = queue[i] + step;
          if (n < 0 || n >= d.length || d[n] >= 0) continue;
          if ((walls + 'd').includes(this.cells[Math.floor(n / this.w)][n % this.w])) continue;
          d[n] = d[queue[i]] + 1;
          queue.push(n);
        }
      return d;
    }
    at(d, p) {
      return d[Math.floor(p.y) * this.w + Math.floor(p.x)];
    }
    // Is this point inside the player's view with nothing in between?
    watched(p) {
      const me = this.player;
      return Math.abs(wrap(Math.atan2(p.y - me.y, p.x - me.x) - me.a)) < VIEW && this.clear(me, p);
    }

    // The cabinet within arm's reach, if any.
    cabinet() {
      const p = this.player,
        x = Math.floor(p.x),
        y = Math.floor(p.y);
      let best = null;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (this.cells[y + b]?.[x + a] !== 'H') continue;
        const d = away(p, { x: x + a + 0.5, y: y + b + 0.5 });
        if (!best || d < best.d) best = { x: x + 0.5 + a * 0.75, y: y + 0.5 + b * 0.75, a: Math.atan2(-b, -a), d };
      }
      return best;
    }
    // Nobody can find or catch you inside. The only condition is to get in unseen up close.
    hide() {
      const p = this.player;
      if (p.hidden) {
        const { from, light } = p.hidden;
        Object.assign(p, { x: from.x, y: from.y, light, hidden: null });
        this.grace = Math.max(this.grace, 0.8);
        return this.emit('unhide');
      }
      const spot = this.cabinet();
      if (!spot) return;
      if (!this.grace && this.ghosts.some((g) => away(g, p) < 1.2 && this.clear(g, p))) return this.emit('tooclose');
      p.hidden = { from: { x: p.x, y: p.y }, light: p.light, a: spot.a };
      Object.assign(p, { x: spot.x, y: spot.y, a: spot.a, light: false, spin: 0, moving: false, running: false });
      this.stare = this.blackout = 0;
      for (const g of this.ghosts)
        if (g.kind === 'yuri') Object.assign(g, { goal: null, grab: 0, seen: false, pose: 0 });
      this.emit('hide');
    }

    update(dt, input) {
      if (this.status !== 'play') return;
      this.time += dt;
      this.grace = Math.max(0, this.grace - dt);
      this.blackout = Math.max(0, this.blackout - dt);
      if (input.hide) this.hide();
      if (this.player.hidden) this.peek(dt, input);
      else this.move(dt, input);
      this.updateDoors(dt);
      this.updateBall(dt);
      if (!this.player.hidden) this.collect();
      if (this.status !== 'play') return;
      this.danger = 0;
      for (const g of this.ghosts) {
        g.moved = 0;
        if (!this.grace) this[g.kind](g, dt);
        if (this.status !== 'play') return;
        const d = away(g, this.player);
        const alert = g.mode === 'hunt';
        const near = Math.max(0, 1 - d / (alert ? 8 : 5));
        if (near > this.danger) {
          this.danger = near;
          this.bearing = wrap(Math.atan2(g.y - this.player.y, g.x - this.player.x) - this.player.a);
        }
      }
      if (!this.player.hidden && (this.scan -= dt) <= 0) this.explore();
    }

    // Inside a cabinet you can only catch your breath and look through the slats.
    peek(dt, input) {
      const p = this.player,
        turn = wrap(p.a + (input.turn || 0) - p.hidden.a);
      p.a = wrap(p.hidden.a + Math.max(-0.6, Math.min(0.6, turn)));
      p.stamina = Math.min(1, p.stamina + dt / 4);
      if (p.stamina > 0.35) p.tired = false;
    }

    move(dt, input) {
      const p = this.player;
      if (input.light) {
        p.light = !p.light;
        this.emit('light', p.light);
      }
      if (input.back && !p.spin) p.spin = Math.PI;
      const spin = Math.min(p.spin, dt * 14);
      p.spin -= spin;
      p.a = wrap(p.a + spin + (input.turn || 0));
      let f = input.y || 0,
        s = input.x || 0;
      const size = Math.hypot(f, s);
      if (size > 1) {
        f /= size;
        s /= size;
      }
      const moving = size > 0.1;
      const running = moving && input.run && !p.tired;
      p.stamina = Math.min(1, Math.max(0, p.stamina + (running ? -dt / (this.finale ? 9 : 4.5) : dt / 6)));
      if (!p.stamina) {
        p.tired = true;
        this.emit('tired');
      } else if (p.stamina > 0.35) p.tired = false;
      p.running = running;
      const v = (running ? RUN : WALK) * dt,
        c = Math.cos(p.a),
        n = Math.sin(p.a);
      const dx = (c * f - n * s) * v,
        dy = (n * f + c * s) * v;
      const ox = p.x,
        oy = p.y;
      if (this.fits(p.x + dx, p.y)) p.x += dx;
      if (this.fits(p.x, p.y + dy)) p.y += dy;
      if (moving) {
        // Doors slide open when walked into.
        const reach = BODY + 0.12;
        for (const [ax, ay] of [[Math.sign(dx) * reach, 0], [0, Math.sign(dy) * reach]]) {
          const door = this.door(p.x + ax, p.y + ay);
          if (door) this.openDoor(door);
        }
      }
      const gone = Math.hypot(p.x - ox, p.y - oy);
      p.moving = gone > 0.001;
      this.stride += gone;
      if (this.stride > (running ? 1.05 : 0.8)) {
        this.stride = 0;
        this.emit('step', running);
        this.hear(p, running ? this.level.hear : 2.8);
      }
      if (input.throw && this.balls && !this.ball) {
        this.balls--;
        this.ball = { x: p.x, y: p.y, z: 0.5, a: p.a, v: 7, vz: 1.6, life: 6 };
        this.emit('throw');
      }
    }

    openDoor(door) {
      if (!door.hold) this.emit('door', door);
      door.hold = 1.6;
    }
    updateDoors(dt) {
      for (const door of this.doors.values()) {
        if (door.hold && ![this.player, ...this.ghosts].some((a) => away(a, door) < 0.85))
          door.hold = Math.max(0, door.hold - dt);
        door.open = Math.min(1, Math.max(0, door.open + (door.hold ? dt : -dt) * 3.5));
      }
    }

    updateBall(dt) {
      const b = this.ball;
      if (!b) return;
      const dx = Math.cos(b.a) * b.v * dt,
        dy = Math.sin(b.a) * b.v * dt;
      if (this.blocked(b.x + dx, b.y)) b.a = Math.PI - b.a;
      else b.x += dx;
      if (this.blocked(b.x, b.y + dy)) b.a = -b.a;
      else b.y += dy;
      b.vz -= 5 * dt;
      b.z += b.vz * dt;
      if (b.z < 0.06) {
        b.z = 0.06;
        if (b.vz < -0.5) {
          this.emit('bounce', b);
          this.hear(b, 11, true);
        }
        b.vz *= -0.55;
        b.v *= 0.62;
      }
      if ((b.life -= dt) <= 0) this.ball = null;
    }

    hear(from, range, loud = false) {
      for (const g of this.ghosts) {
        if (g.kind !== 'guard' || this.grace || away(g, from) > range) continue;
        // A bouncing ball covers up footsteps until he has looked at it.
        if (g.decoy && !loud && away(g, from) > 2) continue;
        if (g.mode !== 'hunt') this.emit('spot', g);
        g.mode = 'hunt';
        g.decoy = loud;
        g.rest = 2.2;
        this.aim(g, from);
      }
    }

    collect() {
      const p = this.player;
      for (const item of this.items)
        if (!item.taken && away(item, p) < 0.62) {
          item.taken = true;
          this.got++;
          this.emit('item', this.got);
          if (this.got === 3) {
            if (this.index === 3) this.startFinale();
            else this.emit('unlock');
          }
        }
      if (!this.diary.taken && away(this.diary, p) < 0.62) {
        this.diary.taken = true;
        this.diaries++;
        this.emit('diary', this.floor.diary);
      }
      if (away(this.exit, p) < 0.95) {
        if (this.got < 3) return this.emit('locked');
        this.status = this.index === 3 ? 'won' : 'clear';
        this.emit(this.status);
      }
    }

    // The last key wakes Yuri for good: she no longer stops when watched.
    startFinale() {
      this.finale = true;
      const near = this.field(this.player),
        out = this.field(this.beforeExit()),
        mine = this.at(out, this.player);
      let best, score = Infinity;
      near.forEach((d, i) => {
        if (d < 0 || out[i] < mine) return;
        const s = Math.abs(d - 7);
        if (s < score) [best, score] = [i, s];
      });
      const g = this.ghosts[0];
      this.ghosts = [g];
      Object.assign(g, { x: (best % this.w) + 0.5, y: Math.floor(best / this.w) + 0.5, grab: 0 });
      this.player.stamina = 1;
      this.player.tired = false;
      this.grace = 1.2;
      this.emit('finale');
    }
    beforeExit() {
      const { x, y } = this.exit;
      return [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([a, b]) => ({ x: x + a, y: y + b }))
        .find((p) => '.,'.includes(this.cell(p.x, p.y)));
    }

    aim(g, to) {
      g.goal = { x: to.x, y: to.y };
      g.route = this.field(to);
    }
    wander(g, far = false) {
      // Drift around the player more often than not, so no floor goes quiet.
      const d = this.field(this.player),
        list = [];
      const close = !far && this.random() < 0.6;
      d.forEach((n, i) => {
        if (n > (close ? 2 : 6) && (!close || n < 10) && this.cells[Math.floor(i / this.w)][i % this.w] !== 'D')
          list.push(i);
      });
      const i = list[Math.floor(this.random() * list.length)];
      this.aim(g, { x: (i % this.w) + 0.5, y: Math.floor(i / this.w) + 0.5 });
    }
    // Follow the route one cell at a time. Returns true on arrival.
    walk(g, speed, dt) {
      let left = speed * dt;
      g.speed = speed;
      while (left > 0) {
        const here = this.at(g.route, g);
        let to = g.goal;
        if (here > 0) {
          const x = Math.floor(g.x),
            y = Math.floor(g.y);
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (g.route[(y + b) * this.w + x + a] !== here - 1) continue;
            to = { x: x + a + 0.5, y: y + b + 0.5 };
            // Line up with the next cell first to keep out of corners.
            const side = a ? y + 0.5 - g.y : x + 0.5 - g.x;
            if (Math.abs(side) > 0.02) to = a ? { x: g.x, y: y + 0.5 } : { x: x + 0.5, y: g.y };
            break;
          }
        }
        const d = away(g, to);
        if (here <= 0 && d < 0.02) return true;
        const door = this.door(to.x, to.y);
        if (door) {
          this.openDoor(door);
          if (door.open < 0.7) return false;
        }
        const step = Math.min(left, d);
        if (d) {
          g.x += ((to.x - g.x) / d) * step;
          g.y += ((to.y - g.y) / d) * step;
        }
        g.moved += step;
        left -= Math.max(step, 0.001);
      }
      return false;
    }

    // Yuri freezes while watched. Up close she waits behind you for a moment.
    yuri(g, dt) {
      const p = this.player,
        d = away(g, p),
        level = this.level;
      if (p.hidden) {
        // She has lost you, and drifts away past the cabinet.
        g.mode = 'roam';
        g.pose = 0;
        if (!g.goal || this.walk(g, 1.3, dt)) this.wander(g, true);
        return;
      }
      g.mode = 'hunt';
      if (this.finale) {
        this.aim(g, p);
        this.walk(g, level.chase, dt);
        g.pose = 1;
        if (d < 0.55) this.capture(g);
        return;
      }
      const seen = !this.blackout && this.watched(g);
      if (seen) {
        if (!g.seen && d < 2.2) this.emit('face', g);
        g.seen = true;
        g.grab = 0;
        this.stare += dt;
        if (level.blink && this.stare > level.blink) {
          this.stare = this.random() * 2;
          this.blackout = 0.45;
          this.emit('blink');
        }
        return;
      }
      if (g.seen) g.pose = d < 4 ? 1 : 0;
      g.seen = false;
      if (d > 0.85 && !(this.blackout && d < 1.5)) {
        this.aim(g, p);
        this.walk(g, (level.yuri + this.got * 0.15) * (this.blackout ? 2 : 1), dt);
      }
      if (d < 1.05 && !this.blackout && this.clear(g, p)) {
        if (!g.grab) this.emit('breath', g);
        if ((g.grab += dt) > level.grab) this.capture(g);
      } else g.grab = 0;
    }

    guard(g, dt) {
      if (away(g, this.player) < 0.6 && this.clear(g, this.player)) return this.capture(g);
      if (!g.goal) this.wander(g);
      if (!this.walk(g, g.mode === 'hunt' ? this.level.guard : 1.25, dt)) return;
      g.decoy = false;
      g.rest -= dt;
      if (g.rest > 0) return;
      g.mode = 'roam';
      g.rest = 0.8 + this.random();
      this.wander(g);
    }

    child(g, dt) {
      const p = this.player,
        d = away(g, p),
        b = this.ball;
      if (d < 0.55 && this.clear(g, p)) return this.capture(g);
      const lure = b && away(g, b) < 11 && (this.clear(g, b) || g.lured === b);
      const sees = !lure && p.light && this.clear(g, p) && (d < 8 || (d < 12 && this.watched(g)));
      if (lure || sees) {
        if (g.mode !== 'hunt') this.emit('spot', g);
        g.mode = 'hunt';
        g.lured = lure ? b : null;
        g.rest = 2;
        this.aim(g, lure ? b : p);
      }
      if (!g.goal) this.wander(g);
      if (!this.walk(g, g.mode === 'hunt' ? this.level.child : 1.3, dt)) return;
      g.rest -= dt;
      if (g.rest > 0) return;
      if (g.mode === 'hunt') this.emit('lost', g);
      g.mode = 'roam';
      g.lured = null;
      g.rest = 0.5;
      this.wander(g);
    }

    capture(g) {
      this.lives--;
      this.catches++;
      this.status = this.lives ? 'caught' : 'over';
      this.killer = g.kind;
      this.emit('caught', g);
    }

    explore() {
      this.scan = 0.12;
      const p = this.player,
        range = p.light ? 8 : 3;
      for (let i = -14; i <= 14; i++) {
        const a = p.a + i * 0.045;
        for (let r = 0; r < range; r += 0.25) {
          const x = p.x + Math.cos(a) * r,
            y = p.y + Math.sin(a) * r,
            c = this.cell(x, y);
          this.seen[Math.floor(y) * this.w + Math.floor(x)] = 1;
          if (walls.includes(c) || (c === 'D' && this.door(x, y).open < 0.5)) break;
        }
      }
    }
  }

  const api = { Night, floors, levels, walls, wrap, away };
  if (typeof module === 'object') module.exports = api;
  else window.Rio = api;
})();
