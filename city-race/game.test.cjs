'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const city = require('./city.js');
const { jobs, letters } = require('./story.js');
const G = require('./game.js');
const { Night, newSave, speed, far, cars, body, roll } = G;
const STEP = 1 / 60;
const dice = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function night(options = {}) {
  const heard = [];
  const g = new Night({ crowd: 0, random: dice(), emit: (e, a) => heard.push([e, a]), ...options });
  const run = (t, input = {}) => {
    for (let i = 0; i < t * 60 && !g.over; i++) g.update(STEP, input);
  };
  return { g, heard, run, has: (e) => heard.some(([n]) => n === e) };
}
const put = (c, x, y, a = 0, v = 0) => Object.assign(c, { x, y, a, vx: Math.cos(a) * v, vy: Math.sin(a) * v });

test('every road, place and letter can be reached by car', () => {
  // Flood the city on a grid, with room for a car around each cell.
  const S = 8, key = (i, j) => i * 10000 + j;
  const open = new Set([key(Math.round(860 / S), Math.round(1828 / S))]);
  const list = [...open];
  while (list.length) {
    const k = list.pop(), i = Math.floor(k / 10000), j = k % 10000;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = key(i + a, j + b);
      if (!open.has(n) && !city.near((i + a) * S, (j + b) * S, 8).size) open.add(n), list.push(n);
    }
  }
  const reach = (x, y) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => open.has(key(Math.round(x / S) + a, Math.round(y / S) + b))));
  for (const [id, p] of Object.entries(city.places)) assert.ok(reach(p.x, p.y), id);
  for (const n of city.nodes) if (n.arms.length) assert.ok(reach(n.x, n.y), 'crossing ' + n.id);
  city.letters.forEach(([x, y], i) => assert.ok(reach(x, y), 'letter ' + i));
  assert.equal(city.letters.length, letters.length);
});
test('routes follow roads and lead to the door', () => {
  const { bakery, dock } = city.places;
  const way = city.route(bakery.x, bakery.y, dock.x, dock.y);
  assert.deepEqual(way.at(-1), { x: dock.x, y: dock.y });
  for (let i = 1; i < way.length - 1; i++) assert.ok(way[i].x === way[i - 1].x || way[i].y === way[i - 1].y, 'along the streets');
});
test('races and vans never have to turn round on the spot', () => {
  const { g } = night();
  for (const job of jobs) {
    let at = city.places[job.from];
    for (const s of job.steps) {
      const list = s.race || s.tail;
      if (s.go) at = city.places[s.go];
      if (!list) continue;
      const p = g.course(at, list);
      for (let k = 1; k < p.length - 1; k++) {
        const a = Math.atan2(p[k].y - p[k - 1].y, p[k].x - p[k - 1].x), b = Math.atan2(p[k + 1].y - p[k].y, p[k + 1].x - p[k].x);
        assert.ok(Math.cos(a - b) > -0.5, job.title);
      }
    }
  }
});
test('a car gathers speed, stops and backs up', () => {
  const { g, run } = night();
  g.free();
  run(1.5, { gas: 1 });
  assert.ok(speed(g.me) > 150 && speed(g.me) <= g.top + 1);
  run(0.8, { brake: 1 });
  assert.ok(G.ahead(g.me) <= 0);
  run(0.5, { brake: 1 });
  assert.ok(G.ahead(g.me) < -30);
});
test('the hand brake turns tighter than the wheel alone, and turning never adds speed', () => {
  const turn = (hand) => {
    const c = body('me', cars.coupe, 0, 0, 0, {});
    c.vx = 200;
    let x = 0;
    for (let i = 0; i < 150; i++) {
      const off = G.swing(Math.PI / 2 - c.a);
      const before = speed(c);
      roll(c, { gas: 0, hand: hand && i < 26, steer: G.clamp(off * 2.6, -1, 1) }, STEP);
      assert.ok(speed(c) <= before + 0.01);
      x = Math.max(x, c.x);
    }
    return x;
  };
  assert.ok(turn(true) < turn(false) * 0.85);
});
test('walls stop a car without letting it through', () => {
  for (const a of [0, 0.7, 1.6, 2.5, 3.6, 4.7, 5.5]) {
    const { g, run } = night();
    g.free();
    put(g.me, 860, 1828, a, 300);
    run(4, { gas: 1 });
    for (const s of city.near(g.me.x, g.me.y, 1)) assert.fail('inside ' + s.style);
  }
});
test('a scratch-free pass at speed raises the heat; a crash drops the chain', () => {
  const { g, run, has } = night();
  g.free();
  put(g.me, 760, 1800, 0, 230);
  const other = body('sedan', G.others.sedan, 860, 1800 + 24, Math.PI, { role: 'block' });
  g.cars.push(other);
  run(0.9, { gas: 1 });
  assert.ok(has('trick') && g.heat > 8 && g.chain.n === 1);
  g.knock(150, null);
  assert.ok(!g.chain && has('drop'));
});
test('a chain is paid after three quiet seconds', () => {
  const { g, run, has } = night();
  g.free();
  g.trick('near', 1);
  g.trick('facing', 1);
  assert.equal(g.save.money, 0);
  run(3.1);
  assert.ok(has('bank') && g.save.money > 15);
});
test('heat makes the car faster', () => {
  const top = (heat) => {
    const { g, run } = night();
    g.free();
    put(g.me, 300, 3400, 0, 200);
    for (let i = 0; i < 240; i++) (g.heat = heat), (g.calm = 0), run(STEP, { gas: 1 });
    return speed(g.me);
  };
  assert.ok(top(100) > top(0) * 1.12);
});
test('a patrol only notices hot driving that it can see', () => {
  const look = (heat, x) => {
    const { g, run } = night();
    g.free();
    put(g.me, 860, 1800);
    g.cars.push(body('police', G.others.police, x, 1822, 0, { role: 'traffic', e: city.edges[0], dir: 1, line: 0, cruise: 0, next: { e: city.edges[0], dir: 1, line: 0 }, dazed: 9 }));
    for (let i = 0; i < 60; i++) (g.heat = heat), (g.calm = 0), run(STEP);
    return g.stars;
  };
  assert.equal(look(90, 980), 1);
  assert.equal(look(20, 980), 0);
  assert.equal(look(90, 1500), 0);
});
test('out of sight the police give up; a stopped car beside them is caught', () => {
  const { g, run, has } = night();
  g.free();
  g.wanted(1);
  g.spawnAge = 99;
  run(8);
  assert.ok(has('lost') && !g.stars);
  g.wanted(1);
  g.cars.push(body('police', G.others.police, g.me.x + 40, g.me.y, Math.PI, { role: 'cop' }));
  run(4);
  assert.equal(g.over, 'fined');
});
test('spikes burst the tyres for a while', () => {
  const { g, run, has } = night();
  g.free();
  g.spikes.push({ x: g.me.x + 60, y: g.me.y, w: 9, h: 40, t: 9 });
  run(1, { gas: 1 });
  assert.ok(has('flat') && g.me.flat > 0);
  run(6);
  assert.equal(g.me.flat, 0);
});
test('fragile cargo breaks from knocks, less so in a sturdy car', () => {
  const left = (save) => {
    const { g } = night({ save });
    g.start(1, 1);
    assert.equal(g.cargo, 100);
    g.knock(150, null);
    return g.cargo;
  };
  const van = { ...newSave(), car: 'tofu', own: ['coupe', 'tofu'] };
  assert.ok(left(newSave()) < 80 && left(van) > left(newSave()));
  const { g } = night();
  g.start(1, 1);
  for (let i = 0; i < 9; i++) (g.hurt = 0), g.knock(150, null);
  assert.equal(g.over, 'failed');
});
test('a delivery needs a stop in the ring, and time runs out', () => {
  const { g, run, has } = night();
  g.start(0);
  const { x, y } = g.goal;
  put(g.me, x, y, 0, 230);
  run(STEP, { gas: 1 });
  assert.equal(g.k, 0);
  put(g.me, x, y);
  run(STEP);
  assert.equal(g.k, 1);
  run(g.allowed + 1);
  assert.equal(g.over, 'failed');
  g.retry();
  assert.ok(!g.over && g.k === 1 && far(g.me, { x, y }) < 5 && g.clock > 10, 'again from the same step');
  put(g.me, g.goal.x, g.goal.y);
  run(STEP);
  assert.ok(g.over === 'won' && has('won') && g.save.job === 1 && g.save.money >= 300);
});
test('the van notices a car that sits on its bumper and slips one that lags', () => {
  const close = night();
  close.g.start(4);
  for (let i = 0; i < 600 && !close.g.over; i++) {
    const v = close.g.van;
    put(close.g.me, v.x - Math.cos(v.a) * 60, v.y - Math.sin(v.a) * 60, v.a);
    close.g.update(STEP, {});
  }
  assert.deepEqual(close.heard.at(-1), ['failed', 'noticed']);
  const slow = night();
  slow.g.start(4);
  slow.run(30);
  assert.deepEqual(slow.heard.at(-1), ['failed', 'gone']);
});
test('letters are kept once found', () => {
  const { g, run, has } = night();
  g.free();
  put(g.me, ...city.letters[3]);
  run(STEP);
  run(STEP);
  assert.deepEqual(g.save.letters, [3]);
  assert.ok(has('letter'));
});
test('the garage sells each thing once and only for money', () => {
  const save = newSave();
  assert.ok(!G.buyCar(save, 'pebble') && !G.buyPart(save, 'engine'));
  save.money = 6000;
  assert.ok(G.buyCar(save, 'pebble') && save.car === 'pebble' && save.money === 4600);
  assert.ok(!G.buyCar(save, 'pebble'));
  for (let i = 0; i < 3; i++) assert.ok(G.buyPart(save, 'engine'));
  assert.ok(!G.buyPart(save, 'engine') && save.up.engine === 3 && save.money === 1500);
});
test('traffic keeps moving and waits at red lights', () => {
  const { g, run } = night({ crowd: 26 });
  g.free();
  let moved = 0, crossed = 0, seen = 0;
  for (let k = 0; k < 60; k++) {
    run(0.5);
    for (const c of g.cars) {
      seen++;
      moved += speed(c) > 20;
      for (const s of city.near(c.x, c.y, 1)) crossed += s.z > 0;
    }
  }
  assert.ok(g.cars.length > 18 && moved / seen > 0.6, `${g.cars.length} ${moved / seen}`);
  assert.equal(crossed, 0);
});
