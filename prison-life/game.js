'use strict';

// One world unit per tile. Solid tiles are shared by movement, sight and routing.
const blocks = [
  {
    name: '수감동',
    task: '키카드 수집',
    tip: '카드에 다가가면 자동으로 획득합니다',
    map: [
      '###################',
      '#..b..#..*..#....E#',
      '#.K...#.....#..b..#',
      '#==..==..=..==..==#',
      '#.................#',
      '#.L..cc..##..cc.L.#',
      '#.................#',
      '#==..==..=..==..==#',
      '#.....#...L.#...K.#',
      '#.P.b.#.b...#..b..#',
      '###################',
    ],
    paths: [
      [
        [6, 4],
        [15, 4],
        [15, 6],
        [6, 6],
      ],
      [
        [11, 6],
        [3, 6],
        [3, 4],
        [11, 4],
      ],
    ],
  },
  {
    name: '통제실',
    task: '전원 차단',
    tip: '단말기 옆에서 초록 칸에 맞춰 누르세요',
    map: [
      '###################',
      '#T....L..E..L....T#',
      '#.cc.###...###.cc.#',
      '#....#.......#....#',
      '###..#.cc.cc.#..###',
      '#*................#',
      '#cc..#..ccc..#..cc#',
      '#....#.......#....#',
      '#.cc.###...###.cc.#',
      '#..L.....P.....L..#',
      '###################',
    ],
    paths: [
      [
        [1, 3],
        [4, 3],
        [4, 7],
        [1, 7],
      ],
      [
        [14, 5],
        [14, 1],
        [16, 1],
        [14, 1],
        [14, 7],
        [17, 7],
      ],
      [
        [10, 3],
        [6, 3],
        [6, 7],
        [12, 7],
        [12, 3],
      ],
    ],
  },
  {
    name: '운동장',
    task: '정문 열쇠 획득',
    tip: '움직이는 탐조등을 피하세요',
    map: [
      '###################',
      '#*....#..E..#....K#',
      '#.ccc.##...##.cc..#',
      '#.....#..L..#.....#',
      '###.c...ccc...c.###',
      '#...c.#.....#.c...#',
      '#.L...#.ccc.#...L.#',
      '#..cc.........cc..#',
      '#.....###.###.....#',
      '#P..c....L....c...#',
      '###################',
    ],
    paths: [
      [
        [9, 7],
        [5, 7],
        [5, 1],
        [1, 1],
        [5, 1],
        [5, 7],
      ],
      [
        [11, 3],
        [11, 5],
        [7, 5],
        [7, 3],
        [8, 3],
        [8, 1],
        [10, 1],
        [10, 3],
      ],
      [
        [15, 3],
        [13, 3],
        [13, 8],
        [17, 8],
        [13, 8],
        [13, 1],
        [17, 1],
        [17, 3],
      ],
    ],
  },
];

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const point = (x, y) => ({ x: x + 0.5, y: y + 0.5 });
const tile = (p) => Math.floor(p.y) * 19 + Math.floor(p.x);
const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class Escape {
  constructor(sound) {
    this.sound = sound;
    this.time = this.stars = this.catches = this.alarms = 0;
    this.load(0);
  }

  load(index) {
    this.index = index;
    this.level = blocks[index];
    this.items = [];
    this.particles = [];
    this.clock = this.danger = this.shake = this.noticeTime = 0;
    this.status = 'playing';
    this.lights =
      index === 2
        ? [
            { x: 5, y: 4 },
            { x: 13, y: 6 },
          ]
        : [];
    this.level.map.forEach((row, y) =>
      [...row].forEach((type, x) => {
        if (type === 'P') this.spawn = point(x, y);
        if ('K*TL'.includes(type)) this.items.push({ ...point(x, y), type });
        if (type === 'E') this.exit = point(x, y);
      }),
    );
    this.required = this.targets.length;
    this.resetActors();
  }

  resetActors() {
    this.player = {
      ...this.spawn,
      facing: 1,
      angle: 0,
      stride: 0,
      cooldown: 0,
      dash: 0,
      hidden: null,
      grace: 1.2,
    };
    this.guards = this.level.paths.map((coords) => {
      const path = coords.map((pair) => point(...pair));
      return {
        ...path[0],
        path,
        next: 1,
        angle: angleTo(path[0], path[1]),
        alert: 0,
        stride: 0,
        mode: 'patrol',
        wait: 0,
        route: [],
      };
    });
    this.danger = 0;
    this.respawn = 0;
  }

  get targets() {
    return this.items.filter((i) => 'KT'.includes(i.type) && !i.done);
  }
  get nearby() {
    return this.items.find(
      (i) =>
        !i.done && 'TL'.includes(i.type) && distance(i, this.player) < 1.32 && this.clear(this.player, i),
    );
  }
  get inZone() {
    return Math.abs(Math.sin(this.clock * 3.6)) < 0.39;
  }
  get chased() {
    return this.guards.some((g) => g.mode === 'chase');
  }

  solid(x, y) {
    return '#=bc'.includes(this.level.map[Math.floor(y)]?.[Math.floor(x)] ?? '#');
  }

  // Traverse the same tile boundaries for flashlight edges and actual detection.
  ray(x, y, dx, dy, range) {
    let col = Math.floor(x),
      row = Math.floor(y);
    const sx = Math.sign(dx),
      sy = Math.sign(dy);
    const stepX = Math.abs(1 / dx),
      stepY = Math.abs(1 / dy);
    let tx = dx ? (col + (dx > 0 ? 1 : 0) - x) / dx : Infinity;
    let ty = dy ? (row + (dy > 0 ? 1 : 0) - y) / dy : Infinity;
    while (Math.min(tx, ty) < range) {
      const length = Math.min(tx, ty);
      if (tx <= length) {
        col += sx;
        tx += stepX;
      }
      if (ty <= length) {
        row += sy;
        ty += stepY;
      }
      if (this.solid(col, row)) return length;
    }
    return range;
  }

  clear(a, b) {
    return this.ray(a.x, a.y, b.x - a.x, b.y - a.y, 1) >= 1;
  }

  fits(x, y) {
    const r = 0.26;
    return (
      !this.solid(x - r, y - r) &&
      !this.solid(x + r, y - r) &&
      !this.solid(x - r, y + r) &&
      !this.solid(x + r, y + r)
    );
  }

  // Shortest walkable route, rebuilt only when the target changes tiles.
  route(start, goal) {
    const from = tile(start),
      to = tile(goal),
      queue = [from],
      parent = new Map([[from, null]]);
    for (let n = 0; n < queue.length; n++) {
      const here = queue[n];
      if (here === to) break;
      for (const next of [here - 19, here + 19, here - 1, here + 1]) {
        if (!parent.has(next) && !this.solid(next % 19, Math.floor(next / 19))) {
          queue.push(next);
          parent.set(next, here);
        }
      }
    }
    const path = [];
    for (let i = to; i !== from && parent.has(i); i = parent.get(i)) {
      path.unshift(point(i % 19, Math.floor(i / 19)));
    }
    // A chase can turn before the guard reaches a tile center. Leave room for
    // the guard's shoulders on the inside of that corner.
    if (path.length) {
      const center = point(Math.floor(start.x), Math.floor(start.y));
      const offset = path[0].x === center.x ? start.x - center.x : start.y - center.y;
      if (Math.abs(offset) > 0.22) path.unshift(center);
    }
    return path;
  }

  moveGuard(g, goal, dt) {
    if (g.dest !== tile(goal)) {
      g.route = this.route(g, goal);
      g.dest = tile(goal);
    }
    const target = g.route[0] || goal;
    const d = distance(g, target);
    const speed = g.mode === 'chase' ? 3.65 : 1.46 + this.index * 0.18;
    const step = Math.min(d, speed * dt);
    if (d > 0.001) {
      g.angle += clamp(wrap(angleTo(g, target) - g.angle), -dt * 7, dt * 7);
      g.x += ((target.x - g.x) * step) / d;
      g.y += ((target.y - g.y) * step) / d;
      g.stride += step * 6;
    }
    if (d <= step) g.route.shift();
    return distance(g, goal) < 0.035;
  }

  range(g) {
    return g.mode === 'chase' ? 5.4 : 4.35 + this.index * 0.2;
  }
  cone(g) {
    return g.mode === 'chase' ? 0.81 : 0.58;
  }

  pursue(g) {
    if (g.mode !== 'chase') {
      this.alarms++;
      this.say('발각! 시야에서 벗어나세요', 1.3);
      this.sound('alarm');
    }
    g.mode = 'chase';
    g.alert = 1;
    g.memory = 2.1;
    g.last = { x: this.player.x, y: this.player.y };
  }

  updateGuard(g, dt) {
    const p = this.player,
      d = distance(g, p);
    const exposed = !p.hidden && p.grace <= 0 && this.clear(g, p);
    const seen = exposed && d < this.range(g) && Math.abs(wrap(angleTo(g, p) - g.angle)) < this.cone(g);
    if (exposed && d < 0.61) {
      this.capture();
      return;
    }
    if (seen) {
      g.alert = Math.min(1, g.alert + dt * (1.35 - d * 0.14));
      if (g.alert >= 1 || g.mode === 'chase') this.pursue(g);
    } else if (g.mode !== 'chase') g.alert = Math.max(0, g.alert - dt * 0.66);

    if (g.mode === 'chase') {
      const there = this.moveGuard(g, g.last, dt);
      g.memory -= dt;
      if (!seen && (there || g.memory <= 0)) {
        g.mode = 'search';
        g.wait = 1.6;
        g.alert = 0.6;
      }
    } else if (g.mode === 'search') {
      g.wait -= dt;
      g.angle += dt * 3;
      if (g.wait <= 0) {
        g.mode = 'patrol';
        g.wait = 0;
      }
    } else if (g.wait > 0) g.wait -= dt;
    else if (this.moveGuard(g, g.path[g.next], dt)) {
      g.next = (g.next + 1) % g.path.length;
      g.wait = 0.38;
    }
  }

  say(message, seconds = 1) {
    this.notice = message;
    this.noticeTime = seconds;
  }

  burst(item, color) {
    for (let n = 0; n < 14; n++) {
      const a = Math.random() * Math.PI * 2,
        speed = Math.random() * 3 + 0.8;
      this.particles.push({
        x: item.x,
        y: item.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.48,
        color,
      });
    }
  }

  collect(item) {
    item.done = true;
    const star = item.type === '*';
    this.burst(item, star ? '#ffdf4b' : '#60f9ff');
    if (star) {
      this.stars++;
      this.sound('star');
      this.say('보너스 별 획득!');
    } else if (!this.targets.length) {
      this.say('출구가 열렸습니다!', 1.5);
      this.sound('open');
      this.burst(this.exit, '#54ffb6');
    } else {
      this.say(item.type === 'K' ? '키카드 획득!' : '전원 차단 성공!');
      this.sound('item');
    }
  }

  use() {
    const p = this.player;
    if (p.hidden) {
      p.hidden = null;
      p.grace = 0.38;
      this.sound('hide');
      return;
    }
    const item = this.nearby;
    if (!item) return;
    if (item.type === 'L') {
      p.hidden = item;
      p.x = item.x;
      p.y = item.y;
      p.dash = 0;
      this.sound('hide');
    } else if (this.inZone) this.collect(item);
    else {
      const nearest = this.guards.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));
      this.pursue(nearest);
      this.say('차단 실패! 경비가 다가옵니다');
    }
  }

  move(dt, input) {
    const p = this.player;
    p.grace = Math.max(0, p.grace - dt);
    p.cooldown = Math.max(0, p.cooldown - dt);
    if (input.use) this.use();
    if (p.hidden) return;
    const moving = Math.hypot(input.x, input.y) > 0.1;
    if (!p.dash && moving) p.angle = Math.atan2(input.y, input.x);
    if (input.dash && !p.cooldown) {
      p.dash = 0.18;
      p.cooldown = 2.6;
      this.sound('dash');
    }
    if (moving || p.dash) {
      const step = dt * (p.dash ? 10 : 3.15),
        dx = Math.cos(p.angle) * step,
        dy = Math.sin(p.angle) * step;
      if (Math.abs(dx) > 0.001) p.facing = Math.sign(dx);
      if (this.fits(p.x + dx, p.y)) p.x += dx;
      if (this.fits(p.x, p.y + dy)) p.y += dy;
      p.stride += step * 7;
      if (p.dash) this.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.22, color: '#ff9843' });
    } else p.stride = 0;
    p.dash = Math.max(0, p.dash - dt);
    for (const item of this.items) {
      if (!item.done && 'K*'.includes(item.type) && distance(item, p) < 0.66) this.collect(item);
    }
    if (distance(p, this.exit) < 0.66 && !this.targets.length) {
      this.status = this.index === blocks.length - 1 ? 'won' : 'clear';
      this.sound('clear');
    }
  }

  capture() {
    this.catches++;
    this.sound('caught');
    this.shake = 0.3;
    this.respawn = 0.86;
    this.say(this.catches === 3 ? '탈옥 실패' : '붙잡혔습니다! 진행 상황은 유지됩니다', 1.6);
    this.burst(this.player, '#ff434e');
  }

  update(dt, input) {
    if (this.status !== 'playing') return;
    this.time += dt;
    this.clock += dt;
    this.noticeTime -= dt;
    this.shake = Math.max(0, this.shake - dt);
    this.particles = this.particles.filter((f) => {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= dt;
      return f.life > 0;
    });
    if (this.respawn > 0) {
      this.respawn -= dt;
      if (this.respawn <= 0) {
        if (this.catches === 3) this.status = 'lost';
        else this.resetActors();
      }
      return;
    }
    this.move(dt, input);
    if (this.status !== 'playing') return;
    const p = this.player;
    let lit = false;
    this.lights.forEach((light, i) => {
      light.x = 5 + i * 9 + 3.1 * Math.sin(this.clock * 0.78 + i);
      light.y = 5.5 + 3.5 * Math.cos(this.clock * 0.93 + i * 2);
      if (!p.hidden && p.grace <= 0 && distance(p, light) < 1.45) lit = true;
    });
    this.danger = clamp(this.danger + dt * (lit ? 1.8 : -0.9), 0, 1);
    if (this.danger >= 1) {
      this.capture();
      return;
    }
    for (const g of this.guards) {
      this.updateGuard(g, dt);
      if (this.respawn > 0) break;
    }
  }
}

if (typeof module !== 'undefined') module.exports = { Escape, point, blocks };
