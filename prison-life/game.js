'use strict';
// Rules of the escape. No DOM here, so game.test.cjs can play whole blocks in Node.
(() => {
  // # wall   = bars  % chain-link (both see-through)   P pillar  K shelf  D door
  // c crate  t table  b bunk: waist high, they hide a crouching inmate
  // . floor  , indoor floor of the yard  T power switch  X way out  S start
  // i possible part  j evidence   H locker, set from `hides`
  const blocks = [
    {
      name: '수감동',
      rule: '등 뒤를 노려',
      item: { id: 'key', name: '열쇠', left: '열쇠가' },
      need: 2,
      angle: -Math.PI / 2,
      lamps: [[6, 5], [22, 5], [14, 7], [6, 10], [22, 10]],
      hides: [[8, 3], [20, 3], [8, 11], [20, 11]],
      guards: [
        { key: true, path: [[2, 4], [26, 4], [26, 7], [2, 7]] },
        { key: true, path: [[17, 10], [26, 10], [26, 7], [2, 7], [2, 10]] },
      ],
      map: [
        '#############################',
        '#b..#b..#b.j#b..#b..#b..#b..#',
        '#...#...#...#...#...#...#...#',
        '#==.#==.#==.#==.#==.#==.#==.#',
        '#...........................#',
        '#...........................#',
        '#...ccc...tt..P..tt...ccc...#',
        '#...........................X',
        '#...ccc...tt..P..tt...ccc...#',
        '#...........................#',
        '#...........................#',
        '#==.#==.#==.#==.#==.#==.#==.#',
        '#...#...#...#...#...#...#...#',
        '#bS.#b..#b..#b..#b..#b..#b..#',
        '#############################',
      ],
      evidence: '면회 기록부. 사건이 난 밤 9시, 047번은 병원에서 딸의 손을 잡고 있었다. 그런데 이 장만 찢겨 나가 있었다.',
    },
    {
      name: '작업장',
      rule: '발소리를 죽여',
      item: { id: 'part', name: '절단기 부품', left: '부품이' },
      need: 3,
      angle: 0,
      lamps: [[4, 1], [12, 5], [22, 4], [6, 9], [22, 10], [12, 14], [26, 16], [4, 16]],
      hides: [[0, 5], [10, 8], [18, 8], [26, 8], [10, 12], [24, 12], [0, 16]],
      guards: [
        { dog: true, path: [[14, 9], [27, 9], [27, 11], [1, 11], [1, 9]] },
        { path: [[14, 4], [26, 4], [20, 9], [20, 13], [14, 15], [12, 11], [12, 7]] },
      ],
      map: [
        '#############################',
        '#S......#i......#.......i...#',
        '#.......#..tt...#..cc.cc....#',
        '#..cc...D..tt...D..cc.cc..c.#',
        '#..cc...#.......#...........#',
        '#.......#...tt..#..cc.cc..c.#',
        '#####D###i..tt..#..cc.cc....#',
        '#i......#.......#.......j...#',
        '#..KKKK.####D#######D########',
        '#...........................#',
        '#..KKKK.....cc.....cc.......#',
        '#...........................#',
        '#..KKKK.####D#######D########',
        '#.......#.......#...........#',
        '#####D###..tt...#..KK.KK..i.#',
        '#.......#..tt...D..KK.KK....#',
        '#..cc...D.......#...........#',
        '#..cc..i#...tt.i#..KK.KK....#',
        '#.......#.......#...........X',
        '#############################',
      ],
      evidence: '작업반장의 쪽지. "금고를 옮긴 건 소장 차였다. 나는 봤지만 말하지 못했다. 047번에게 미안하다."',
    },
    {
      name: '통제실',
      rule: '전원을 내려',
      item: { id: 'bolt', name: '차단기', left: '차단기가' },
      need: 3,
      angle: 0,
      // The last number is the circuit: its switch puts out these lamps and cameras.
      lamps: [[4, 2, 1], [11, 2, 0], [18, 4, 0], [25, 4, 0], [5, 8, 1], [14, 8, 1], [23, 8, 2], [4, 14, 1], [13, 14, 2], [24, 14, 2]],
      cameras: [[9.2, 1.2, 0.75, 0], [1.2, 7.2, 0.35, 1], [27.8, 10.8, 3.5, 2], [18.7, 12.3, 2.4, 2]],
      hides: [[0, 3], [10, 6], [19, 6], [28, 8], [6, 11], [13, 11], [20, 11], [28, 4]],
      guards: [
        { path: [[14, 7], [27, 7], [27, 10], [1, 10], [1, 7]] },
        { path: [[19, 5], [25, 4], [23, 7], [17, 12], [9, 16], [17, 12], [23, 7], [25, 4], [10, 5]] },
      ],
      map: [
        '################T############',
        '#S......#............#....j.#',
        '#.......#............#..cc..#',
        '#..cc...D..tt...tt...D..cc..#',
        '#..cc...#..tt...tt...#......#',
        '#.......#............#..cc..#',
        '##D####################D#####',
        '#...........................#',
        '#...........P...P...........#',
        '#...cc......P...P......cc...#',
        '#...........................#',
        '##D#######D######D#####D#####',
        '#......#...........#........#',
        '#..KK..#..tt...tt..#..KK.KK.#',
        'T......D...........D........T',
        '#..KK..#..tt...tt..#..KK.KK.#',
        '#......#...........#........#',
        '##############X##############',
      ],
      evidence: 'CCTV 테이프 21:04. 금고를 여는 사람의 얼굴이 찍혀 있다. 047번이 아니다. 교도소장이다.',
    },
    {
      name: '운동장',
      rule: '빛을 피해',
      item: { id: 'bolt', name: '발전기', left: '발전기를' },
      need: 2,
      outdoor: true,
      angle: 0.6,
      lamps: [[27, 4, 0], [3, 15, 1], [22, 7, 0], [8, 15, 1]],
      lights: [
        { x: 11, y: 5, rx: 8, ry: 4, speed: 0.36, turn: 0 },
        { x: 20, y: 14, rx: 8, ry: 4, speed: 0.31, turn: 2.6 },
      ],
      towers: [[33.5, -2.5], [-2.5, 22]],
      hides: [[15, 0], [24, 2], [6, 14], [30, 11], [19, 19]],
      guards: [
        { path: [[22, 2], [22, 12], [12, 12], [12, 2]] },
        { path: [[28, 8], [28, 17], [19, 16], [9, 16], [9, 12], [22, 12]] },
      ],
      map: [
        '###############################',
        '#S.....cc.........cc....#,,,,,#',
        '#......cc....c..........#,,K,,T',
        '#..cc........c....cc....#,,K,,#',
        '#..cc...cc..............D,,,,,#',
        '#.............%%%.%%%...#,,,,,#',
        '#..cc.........%.....%...#######',
        '#..cc...cc....%.....%.........#',
        '#.......cc......c.c......cc...#',
        '#.............%.....%....cc...#',
        '#...cc........%.....%.........#',
        '#...cc........%%%.%%%...cc....#',
        '#.......................cc....#',
        '#######....cc.....cc..........#',
        '#,,,,,#....cc.....cc....cc....#',
        '#,,K,,D.................cc....#',
        'T,,K,,#........cc.............#',
        '#,,,,,#...cc...cc....cc.......#',
        '#,,,j,#...cc.........cc.......#',
        '###########################X###',
      ],
      evidence: '딸의 편지. "아빠가 안 그런 거 나는 알아. 생일 케이크 안 먹고 기다릴게. 꼭 와."',
    },
  ];

  const levels = {
    easy: { lives: 5, sight: 0.65, chase: 2.5, patrol: 0.9, dog: 2.8 },
    normal: { lives: 3, sight: 1, chase: 3, patrol: 1.05, dog: 3.2 },
    hard: { lives: 2, sight: 1.4, chase: 3.3, patrol: 1.2, dog: 3.45 },
  };
  const CROUCH = 1.5,
    WALK = 2.2,
    RUN = 3.7,
    BODY = 0.22;
  const walls = '#KPXHT', // stop everything
    bars = '=%', // stop bodies, not eyes
    low = 'ctb'; // stop bodies, and the eyes of anyone looking for a crouching inmate
  const solid = walls + bars + low;
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const middle = ([x, y]) => ({ x: x + 0.5, y: y + 0.5 });

  class Escape {
    constructor(level = 'normal', emit = () => {}, random = Math.random) {
      this.level = levels[level];
      this.emit = emit;
      this.random = random;
      this.lives = this.level.lives;
      this.time = this.catches = this.alarms = this.papers = 0;
      this.load(0);
    }

    load(index) {
      const block = blocks[index];
      this.index = index;
      this.block = block;
      this.w = block.map[0].length;
      this.h = block.map.length;
      this.cells = block.map.map((row) => row.split(''));
      for (const [x, y] of block.hides) this.cells[y][x] = 'H';
      this.doors = new Map();
      this.seen = new Uint8Array(this.w * this.h);
      this.switches = [];
      this.evidence = null;
      const spots = [];
      this.cells.forEach((row, y) =>
        row.forEach((c, x) => {
          const at = middle([x, y]);
          if (c === 'S') this.start = at;
          if (c === 'X') this.exit = at;
          if (c === 'i') spots.push(at);
          if (c === 'j') this.evidence = { ...at, taken: false };
          if (c === 'T') this.switches.push({ ...at, work: 0, done: false });
          if (c === 'D')
            this.doors.set(y * this.w + x, {
              ...at,
              flat: walls.includes(row[x - 1]) && walls.includes(row[x + 1]),
              open: 0,
              hold: 0,
            });
          if ('Sij'.includes(c)) row[x] = row[x + 1] === ',' || row[x - 1] === ',' ? ',' : '.';
        }),
      );
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      this.items = spots.slice(0, block.need).map((p) => ({ ...p, taken: false }));
      this.lamps = block.lamps.map(([x, y, zone]) => ({ x: x + 0.5, y: y + 0.5, zone, on: true }));
      this.cameras = (block.cameras || []).map(([x, y, base, zone]) => ({ x, y, base, a: base, zone, on: true, alert: 0 }));
      this.stolen = block.guards.map(() => false);
      this.got = 0;
      this.cut = 0;
      this.clock = 0;
      this.reset();
    }

    // Everybody returns to their post. Whatever you stole or switched off stays that way.
    reset() {
      this.player = {
        ...this.start,
        a: this.block.angle,
        crouch: false,
        stamina: 1,
        tired: false,
        spin: 0,
        hidden: null,
        moving: false,
        running: false,
      };
      this.guards = this.block.guards.map((plan, i) => {
        const path = plan.path.map(middle);
        return {
          ...path[0],
          path,
          id: i,
          kind: plan.dog ? 'dog' : 'guard',
          key: !!plan.key && !this.stolen[i],
          next: 1,
          a: toward(path[0], path[1]),
          mode: 'patrol', // patrol | check | chase
          alert: 0,
          rest: 0,
          memory: 0,
          moved: 0,
          goal: null,
          route: null,
        };
      });
      this.lights = (this.block.lights || []).map((l) => ({ ...l, cx: l.x, cy: l.y, alert: 0 }));
      this.sweep();
      for (const c of this.cameras) c.alert = 0;
      this.coins = 3;
      this.coin = null;
      this.calls = [];
      this.grace = 2;
      this.stride = this.scan = this.snip = 0;
      this.danger = this.bearing = this.exposure = 0;
      this.task = null;
      this.status = 'play';
    }

    get open() {
      return this.got >= this.block.need;
    }
    get chased() {
      return this.guards.some((g) => g.mode === 'chase');
    }
    cell(x, y) {
      return this.cells[Math.floor(y)]?.[Math.floor(x)] ?? '#';
    }
    door(x, y) {
      return this.doors.get(Math.floor(y) * this.w + Math.floor(x));
    }
    blocked(x, y) {
      const c = this.cell(x, y);
      return solid.includes(c) || (c === 'D' && this.door(x, y).open < 0.7);
    }
    fits(x, y) {
      for (const dx of [-BODY, 0, BODY])
        for (const dy of [-BODY, 0, BODY]) if (this.blocked(x + dx, y + dy)) return false;
      return true;
    }
    opaque(x, y, crouch) {
      const c = this.cell(x, y);
      return walls.includes(c) || (crouch && low.includes(c)) || (c === 'D' && this.door(x, y).open < 0.5);
    }
    clear(a, b, crouch = false) {
      const n = Math.ceil(away(a, b) * 12);
      for (let i = 1; i < n; i++)
        if (this.opaque(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, crouch)) return false;
      return true;
    }
    // How far a beam of light travels before it meets a wall.
    reach(from, angle, range) {
      const c = Math.cos(angle) / 10,
        s = Math.sin(angle) / 10;
      for (let i = 1; i < range * 10; i++) if (this.opaque(from.x + c * i, from.y + s * i)) return i / 10;
      return range;
    }
    // Walking distance from every cell to a point.
    field(to) {
      const d = new Int16Array(this.w * this.h).fill(-1),
        queue = [Math.floor(to.y) * this.w + Math.floor(to.x)];
      d[queue[0]] = 0;
      for (let i = 0; i < queue.length; i++)
        for (const step of [1, -1, this.w, -this.w]) {
          const n = queue[i] + step;
          if (n < 0 || n >= d.length || d[n] >= 0) continue;
          if (solid.includes(this.cells[Math.floor(n / this.w)][n % this.w])) continue;
          d[n] = d[queue[i]] + 1;
          queue.push(n);
        }
      return d;
    }
    at(d, p) {
      return d[Math.floor(p.y) * this.w + Math.floor(p.x)];
    }
    beside(wall) {
      return near
        .map(([a, b]) => ({ x: wall.x + a, y: wall.y + b }))
        .find((p) => '.,'.includes(this.cell(p.x, p.y)));
    }
    lit(p) {
      return this.lamps.some((l) => l.on && away(l, p) < 2.7 && this.clear(l, p));
    }
    // Crouching right against something waist high, in or out of the searchlight.
    covered() {
      const p = this.player;
      return p.crouch && near.some(([a, b]) => low.includes(this.cell(p.x + a * 0.75, p.y + b * 0.75)));
    }

    // ---------- the inmate ----------
    locker() {
      const p = this.player,
        x = Math.floor(p.x),
        y = Math.floor(p.y);
      let best = null;
      for (const [a, b] of near) {
        if (this.cells[y + b]?.[x + a] !== 'H') continue;
        const d = away(p, middle([x + a, y + b]));
        if (!best || d < best.d) best = { x: x + 0.5 + a * 0.75, y: y + 0.5 + b * 0.75, a: Math.atan2(-b, -a), d };
      }
      return best;
    }
    // What the E key would do right now.
    target() {
      const p = this.player;
      if (p.hidden) return { type: 'leave' };
      const g = this.guards.find(
        (g) =>
          g.key &&
          g.mode !== 'chase' &&
          away(g, p) < 1.15 &&
          Math.abs(wrap(toward(g, p) - g.a)) > 1.5 &&
          this.clear(g, p),
      );
      if (g) return { type: 'steal', guard: g };
      const s = this.switches.find((s) => !s.done && away(s, p) < 1.15);
      if (s) return { type: 'switch', at: s };
      if (this.block.outdoor && this.open && away(this.exit, p) < 1.15) return { type: 'cut' };
      return this.locker() ? { type: 'hide' } : null;
    }
    use() {
      const t = this.target(),
        p = this.player;
      if (!t) return;
      if (t.type === 'leave') {
        Object.assign(p, { ...p.hidden.from, hidden: null });
        this.grace = Math.max(this.grace, 0.5);
        this.emit('unhide');
      } else if (t.type === 'steal') {
        t.guard.key = false;
        this.stolen[t.guard.id] = true;
        this.gain();
      } else if (t.type === 'hide') {
        if (this.guards.some((g) => this.sees(g) || (g.mode === 'chase' && away(g, p) < 1.3))) return this.emit('watched');
        const spot = this.locker();
        p.hidden = { from: { x: p.x, y: p.y }, a: spot.a };
        Object.assign(p, { x: spot.x, y: spot.y, a: spot.a, spin: 0, moving: false, running: false });
        this.emit('hide');
      }
    }
    // Jobs that take a while: hold the key down.
    labour(dt, held) {
      const t = held && this.target();
      this.task = null;
      if (!t) return;
      if (t.type === 'switch') {
        const s = t.at;
        s.work = Math.min(1, s.work + dt / 1.8);
        this.task = s.work;
        if (s.work < 1) return;
        s.done = true;
        this.task = null;
        const zone = this.switches.indexOf(s);
        // Circuits are numbered in reading order of the switches on the map.
        for (const l of [...this.lamps, ...this.cameras]) if (l.zone === zone) l.on = false;
        this.gain();
        // Somebody is sent to look at the fuse box.
        this.calls.push({ x: this.beside(s).x, y: this.beside(s).y, wait: 3 });
      } else if (t.type === 'cut') {
        this.cut = Math.min(1, this.cut + dt / 5);
        this.task = this.cut;
        if ((this.snip -= dt) <= 0) {
          this.snip = 0.9;
          this.emit('snip');
          this.noise(this.player, 4.5);
        }
        if (this.cut === 1) this.leave();
      }
    }
    gain() {
      this.got++;
      this.emit('item', this.got);
      if (this.open) this.emit('unlock');
    }
    leave() {
      this.status = this.index === blocks.length - 1 ? 'won' : 'clear';
      this.emit(this.status);
    }

    update(dt, input) {
      if (this.status !== 'play') return;
      this.time += dt;
      this.clock += dt;
      this.grace = Math.max(0, this.grace - dt);
      if (input.use) this.use();
      if (this.player.hidden) this.peek(dt, input);
      else this.move(dt, input);
      this.labour(dt, input.hold);
      if (this.status !== 'play') return;
      this.updateDoors(dt);
      this.updateCoin(dt);
      if (!this.player.hidden) this.collect();
      if (this.status !== 'play') return;
      for (const call of this.calls)
        if ((call.wait -= dt) <= 0) {
          const free = this.guards.filter((g) => g.kind === 'guard' && g.mode === 'patrol');
          const g = free.sort((a, b) => away(a, call) - away(b, call))[0];
          if (g) this.check(g, call);
        }
      this.calls = this.calls.filter((c) => c.wait > 0);
      this.exposure = 0;
      for (const g of this.guards) {
        this[g.kind](g, dt);
        if (this.status !== 'play') return;
      }
      this.watch(dt);
      this.feel();
      if (!this.player.hidden && (this.scan -= dt) <= 0) this.explore();
    }

    peek(dt, input) {
      const p = this.player,
        turn = wrap(p.a + (input.turn || 0) - p.hidden.a);
      p.a = wrap(p.hidden.a + Math.max(-0.6, Math.min(0.6, turn)));
      this.breathe(dt / 4);
    }
    breathe(amount) {
      const p = this.player;
      p.stamina = Math.max(0, Math.min(1, p.stamina + amount));
      if (!p.stamina && !p.tired) {
        p.tired = true;
        this.emit('tired');
      } else if (p.stamina > 0.35) p.tired = false;
    }

    move(dt, input) {
      const p = this.player;
      if (input.crouch) {
        p.crouch = !p.crouch;
        this.emit('crouch', p.crouch);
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
      const running = !!(moving && input.run && !p.tired);
      if (running) p.crouch = false;
      this.breathe(running ? -dt / 5 : dt / 6);
      p.running = running;
      const v = (running ? RUN : p.crouch ? CROUCH : WALK) * dt,
        c = Math.cos(p.a),
        n = Math.sin(p.a);
      const dx = (c * f - n * s) * v,
        dy = (n * f + c * s) * v,
        ox = p.x,
        oy = p.y;
      if (this.fits(p.x + dx, p.y)) p.x += dx;
      if (this.fits(p.x, p.y + dy)) p.y += dy;
      if (moving) {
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
        this.emit('step', running ? 2 : p.crouch ? 0 : 1);
        if (!p.crouch) this.noise(p, running ? 8 : 3);
      }
      if (input.throw && this.coins && !this.coin) {
        this.coins--;
        this.coin = { x: p.x, y: p.y, z: 0.5, a: p.a, v: 8.5, vz: 1.7, life: 5, rings: 0 };
        this.emit('throw');
      }
    }

    openDoor(door) {
      if (!door.hold) this.emit('door', door);
      door.hold = 1.4;
    }
    updateDoors(dt) {
      for (const door of this.doors.values()) {
        if (door.hold && ![this.player, ...this.guards].some((a) => away(a, door) < 0.85))
          door.hold = Math.max(0, door.hold - dt);
        door.open = Math.min(1, Math.max(0, door.open + (door.hold ? dt : -dt) * 3.5));
      }
    }
    updateCoin(dt) {
      const b = this.coin;
      if (!b) return;
      const stops = (x, y) => this.blocked(x, y) && !bars.includes(this.cell(x, y));
      const dx = Math.cos(b.a) * b.v * dt,
        dy = Math.sin(b.a) * b.v * dt;
      if (stops(b.x + dx, b.y)) b.a = Math.PI - b.a;
      else b.x += dx;
      if (stops(b.x, b.y + dy)) b.a = -b.a;
      else b.y += dy;
      b.vz -= 5 * dt;
      b.z += b.vz * dt;
      if (b.z < 0.04) {
        b.z = 0.04;
        if (b.vz < -0.5) {
          this.emit('clink', b);
          // Only the first ring gives the place away; the rest is rolling.
          if (!b.rings++) this.noise(b, 9);
        }
        b.vz *= -0.45;
        b.v *= 0.45;
      }
      if ((b.life -= dt) <= 0) this.coin = null;
    }

    collect() {
      const p = this.player;
      for (const item of this.items)
        if (!item.taken && away(item, p) < 0.65) {
          item.taken = true;
          this.gain();
        }
      const e = this.evidence;
      if (!e.taken && away(e, p) < 0.65) {
        e.taken = true;
        this.papers++;
        this.emit('evidence', this.block.evidence);
      }
      if (away(this.exit, p) < 0.95) {
        if (!this.open) this.emit('locked');
        else if (!this.block.outdoor) this.leave();
      }
    }

    // ---------- the ones looking for you ----------
    noise(from, range) {
      if (this.grace) return;
      for (const g of this.guards) {
        if (g.mode === 'chase' || away(g, from) > range * (g.kind === 'dog' ? 1.5 : 1)) continue;
        this.check(g, from);
      }
    }
    // Go and have a look at a place.
    check(g, at) {
      if (g.mode === 'patrol') this.emit('suspect', g);
      g.mode = 'check';
      g.rest = 2.6;
      this.aim(g, at);
    }
    aim(g, to) {
      // The nearest place to stand, when the point itself is on a crate.
      const free = (x, y) => !solid.includes(this.cell(x, y));
      let at = { x: to.x, y: to.y };
      if (!free(at.x, at.y)) at = this.beside(middle([Math.floor(at.x), Math.floor(at.y)])) || { x: g.x, y: g.y };
      g.goal = at;
      g.route = this.field(at);
    }
    // Follow the route one cell at a time. Returns true on arrival.
    walk(g, speed, dt) {
      let left = speed * dt;
      while (left > 0) {
        const here = this.at(g.route, g);
        if (here < 0) return true;
        let to = g.goal;
        if (here > 0) {
          const x = Math.floor(g.x),
            y = Math.floor(g.y);
          for (const [a, b] of near) {
            if (g.route[(y + b) * this.w + x + a] !== here - 1) continue;
            to = middle([x + a, y + b]);
            // Line up with the next cell first to keep out of corners.
            const side = a ? y + 0.5 - g.y : x + 0.5 - g.x;
            if (Math.abs(side) > 0.02) to = a ? { x: g.x, y: y + 0.5 } : { x: x + 0.5, y: g.y };
            break;
          }
        }
        const d = away(g, to);
        if (!here && d < 0.02) return true;
        const door = this.door(to.x, to.y);
        if (d > 0.02) this.face(g, toward(g, to), dt);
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
    face(g, angle, dt, speed = 5) {
      g.a = wrap(g.a + Math.max(-dt * speed, Math.min(dt * speed, wrap(angle - g.a))));
    }

    range(g) {
      if (g.kind === 'dog') return 3.4;
      if (g.mode === 'chase') return 9;
      const p = this.player;
      return (this.lit(p) ? 7.5 : 5) * (p.crouch ? 0.8 : 1);
    }
    sees(g) {
      const p = this.player,
        d = away(g, p);
      if (p.hidden || this.grace || d > this.range(g)) return false;
      const off = Math.abs(wrap(toward(g, p) - g.a));
      return off < (g.mode === 'chase' || d < 1.2 ? 1.3 : 0.58) && this.clear(g, p, p.crouch);
    }
    pursue(g) {
      if (g.mode !== 'chase') {
        this.alarms++;
        // The shout, or the bark, brings the others over.
        for (const o of this.guards) if (o !== g && o.mode !== 'chase' && away(o, g) < 9) this.check(o, this.player);
        this.emit('spotted', g);
      }
      g.mode = 'chase';
      g.alert = 1;
      g.memory = 1.1;
      this.aim(g, this.player);
    }

    guard(g, dt) {
      const p = this.player,
        d = away(g, p),
        seen = this.sees(g);
      g.moved = 0;
      if (seen && d < 0.65) return this.capture(g);
      if (seen) {
        g.last = { x: p.x, y: p.y };
        g.alert = Math.min(1, g.alert + dt * this.level.sight * (1.7 - (1.2 * d) / this.range(g)) * (p.crouch ? 0.7 : 1));
        if (g.alert === 1) this.pursue(g);
      } else if (g.mode !== 'chase') g.alert = Math.max(0, g.alert - dt * 0.4);
      this.exposure = Math.max(this.exposure, g.alert);

      if (g.mode === 'chase') return this.chase(g, dt, seen, this.level.chase);
      if (g.alert > 0.3 && seen) {
        // Not sure yet: he stops and stares.
        this.face(g, toward(g, p), dt, 2.5);
        g.doubt = g.alert > 0.55;
        return;
      }
      if (g.doubt) {
        g.doubt = false;
        this.check(g, g.last);
      }
      this.round(g, dt, 1.7);
    }
    dog(g, dt) {
      const p = this.player,
        d = away(g, p),
        seen = this.sees(g) || (!p.hidden && !this.grace && d < 1.25 && this.clear(g, p, p.crouch));
      g.moved = 0;
      if (seen && d < 0.65) return this.capture(g);
      if (seen) {
        g.alert = Math.min(1, g.alert + dt * this.level.sight * 2.2);
        if (g.alert === 1) this.pursue(g);
      } else if (g.mode !== 'chase') g.alert = Math.max(0, g.alert - dt * 0.6);
      this.exposure = Math.max(this.exposure, g.alert);
      if (g.mode === 'chase') return this.chase(g, dt, seen, this.level.dog);
      this.round(g, dt, 2.3);
    }
    chase(g, dt, seen, speed) {
      if (seen) g.memory = 1.1;
      // For a moment after losing sight of you he still knows which way you went.
      if (g.memory > 0 && !this.player.hidden) this.aim(g, this.player);
      g.memory -= dt;
      const there = this.walk(g, speed, dt);
      if (seen) this.face(g, toward(g, this.player), dt, 8);
      else if (there) {
        this.emit('lost', g);
        g.mode = 'check';
        g.rest = 3.2;
        g.alert = 0.5;
      }
    }
    round(g, dt, hurry) {
      if (g.mode === 'check') {
        if (!this.walk(g, hurry, dt)) return;
        g.a = wrap(g.a + dt * 1.9);
        if ((g.rest -= dt) > 0) return;
        g.mode = 'patrol';
        g.goal = null;
      }
      if ((g.rest -= dt) > 0) return;
      if (!g.goal) this.aim(g, g.path[g.next]);
      if (!this.walk(g, this.level.patrol * (g.kind === 'dog' ? 1.2 : 1), dt)) return;
      g.next = (g.next + 1) % g.path.length;
      g.goal = null;
      g.rest = 1.3;
    }

    // Cameras and searchlights cannot catch you, but they call everybody who can.
    sweep() {
      const hurry = this.open ? 1.35 : 1;
      this.lights.forEach((l) => {
        const t = this.clock * l.speed * hurry + l.turn;
        l.x = l.cx + Math.sin(t) * l.rx;
        l.y = l.cy + Math.sin(t * 2 + l.turn) * l.ry;
      });
      for (const c of this.cameras) c.a = c.base + Math.sin(this.clock * 0.7 + c.x) * 0.75;
    }
    watch(dt) {
      this.sweep();
      const p = this.player,
        free = !p.hidden && !this.grace;
      for (const c of this.cameras) {
        const seen =
          free && c.on && away(c, p) < 5.5 && Math.abs(wrap(toward(c, p) - c.a)) < 0.36 && this.clear(c, p, p.crouch);
        this.trip(c, seen, dt, 1);
      }
      for (const l of this.lights)
        this.trip(l, free && away(l, p) < 1.5 && this.cell(p.x, p.y) === '.' && !this.covered(), dt, 1.25);
    }
    trip(eye, seen, dt, speed) {
      eye.alert = Math.max(0, Math.min(1, eye.alert + (seen ? dt * speed * this.level.sight : -dt * 0.7)));
      this.exposure = Math.max(this.exposure, eye.alert);
      if (eye.alert < 1) return;
      eye.alert = 0.4;
      this.alarms++;
      this.emit('alarm', eye);
      for (const g of this.guards) if (g.mode !== 'chase') this.check(g, this.player);
    }

    // Which side the nearest danger is on.
    feel() {
      const p = this.player;
      this.danger = 0;
      for (const g of this.guards) {
        const k = Math.max(0, 1 - away(g, p) / (g.mode === 'chase' ? 9 : 5)) * (g.mode === 'chase' ? 1 : 0.35 + g.alert * 0.6);
        if (k > this.danger) {
          this.danger = k;
          this.bearing = wrap(toward(p, g) - p.a);
        }
      }
    }
    // Do you know where this guard is? Either you see him or you hear his boots.
    known(g) {
      const p = this.player,
        d = away(g, p);
      return (g.moved > 0 && d < 6.5) || (d < 14 && Math.abs(wrap(toward(p, g) - p.a)) < 0.8 && this.clear(p, g, p.crouch));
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
      const p = this.player;
      for (let i = -14; i <= 14; i++) {
        const a = p.a + i * 0.045;
        for (let r = 0; r < 9; r += 0.25) {
          const x = p.x + Math.cos(a) * r,
            y = p.y + Math.sin(a) * r;
          if (this.cell(x, y) !== '#' || (x >= 0 && y >= 0 && x < this.w && y < this.h))
            this.seen[Math.floor(y) * this.w + Math.floor(x)] = 1;
          if (this.opaque(x, y, p.crouch)) break;
        }
      }
    }
  }

  const api = { Escape, blocks, levels, walls, bars, low, solid, wrap, away, toward };
  if (typeof module === 'object') module.exports = api;
  else window.Prison = api;
})();
