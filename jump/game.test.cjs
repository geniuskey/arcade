const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Voyage, stages, CELLS, DUST, EYES, RUN, turn } = require('./game.js');

const dt = 1 / 120;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const voyage = (index = 0, mode = 'normal', emit = () => {}, seed = 7) => {
  const g = new Voyage(mode, emit, seeded(seed));
  g.load(index);
  return g;
};
const run = (g, seconds) => {
  for (let t = 0; t < seconds; t += dt) g.update(dt);
};
// An empty sky with only the planets a test needs.
const sky = (list, emit) => {
  const g = voyage(0, 'normal', emit);
  Object.assign(g, { planets: [], items: [], foes: [], goal: null });
  for (const [x, y, r, o] of list) g.addPlanet(x, y, r, o);
  const h = g.hero;
  h.on = h.near = g.planets[0];
  g.spot = { p: h.on, a: h.a };
  g.stick();
  return g;
};
// ---------- maps ----------
test('planets never touch, wherever they move', () => {
  stages.forEach((s, index) => {
    const g = voyage(index);
    for (let t = 0; t < 40; t += 0.1) {
      for (const p of g.planets) g.place(p, t);
      for (const p of g.planets)
        for (const q of g.planets)
          if (p.id < q.id) {
            const gap = Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r;
            assert.ok(gap > 34, `${s.name} ${p.name}-${q.name}: ${gap.toFixed(0)}`);
          }
    }
    for (const o of g.holes) for (const p of g.planets) assert.ok(Math.hypot(p.bx - o.x, p.by - o.y) - p.r > o.core + 26, `${s.name}: hole at ${p.name}`);
  });
});

// ---------- rules ----------
test('the hero runs right round a planet and the screen direction decides which way', () => {
  const g = sky([[0, 0, 40]]);
  g.steer(1, 0);
  run(g, (Math.PI * 2 * 40) / RUN + 0.2);
  assert.ok(Math.abs(turn(g.hero.a + Math.PI / 2)) < 0.4);
  g.hero.a = Math.PI / 2; // underneath
  g.stick();
  g.steer(0, 0);
  run(g, 0.3);
  const x = g.hero.x;
  g.steer(1, 0);
  run(g, 0.3);
  assert.ok(g.hero.x > x + 10, 'right is right, upside down too');
});
test('a jump over the middle falls onto the other planet', () => {
  const g = sky([[0, 0, 40], [0, -180, 40]]);
  g.jump();
  run(g, 1.6);
  assert.equal(g.hero.on, g.planets[1]);
  assert.ok(Math.abs(turn(g.hero.a - Math.PI / 2)) < 0.1);
});
test('a tap is a small hop', () => {
  const top = (hold) => {
    const g = sky([[0, 0, 40]]);
    g.jump();
    if (!hold) g.release();
    let high = 0;
    for (let t = 0; t < 1; t += dt) g.update(dt), (high = Math.max(high, -g.hero.y - 40));
    return high;
  };
  assert.ok(top(true) > 52 && top(false) < 35, `${top(true)} ${top(false)}`);
});
test('jets run out in the air and come back on the ground', () => {
  const g = sky([[0, 0, 40]]);
  g.jump();
  for (let i = 0; i < 5; i++) run(g, 0.1), g.jump();
  assert.equal(g.jets, CELLS);
  run(g, 2.5);
  assert.ok(g.hero.on);
  assert.equal(g.hero.cells, CELLS);
});
test('slugs are stomped from above and bite from the side; urchins always sting', () => {
  for (const [kind, air, lost] of [['slug', true, 0], ['slug', false, 1], ['urchin', true, 1]]) {
    const g = sky([[0, 0, 50]]);
    g.foe(kind, g.planets[0], -Math.PI / 2 + (air ? 0 : 0.5), -1);
    g.foes[0].speed = air ? 0 : 60;
    g.carry();
    if (air) g.hero.on = null, (g.hero.y = -110);
    run(g, 0.8);
    assert.equal(3 - g.hearts, lost, kind + air);
    assert.equal(g.foes.length, kind === 'slug' && air ? 0 : 1);
  }
});
test('lava burns only while hot', () => {
  const g = sky([[0, 0, 50, { lava: [[-90, 40, 1]] }]]);
  run(g, 1.5);
  assert.equal(g.hearts, 3);
  run(g, 0.3);
  assert.equal(g.hearts, 2);
});
test('a cracked planet falls apart and grows back', () => {
  const g = sky([[0, 0, 40], [0, -170, 26, { crumble: 1 }]]);
  g.jump();
  run(g, 1.5);
  assert.equal(g.hero.on, g.planets[1]);
  run(g, 2.6);
  assert.equal(g.hero.on, g.planets[0]);
  assert.ok(g.planets[1].gone);
  run(g, 3);
  assert.equal(g.planets[1].gone, 0);
});
test('a black hole costs a heart and returns the hero to firm ground', () => {
  const g = sky([[0, 0, 40]]);
  g.holes = [{ x: 0, y: -110, reach: 90, core: 13 }];
  run(g, 0.1);
  g.jump();
  for (let t = 0; t < 2 && g.hearts === 3; t += dt) g.update(dt);
  assert.equal(g.hearts, 2);
  assert.equal(g.hero.on, g.planets[0]);
});
test('stardust mends a heart', () => {
  const g = sky([[0, 0, 40]]);
  g.hearts = 1;
  for (let i = 0; i < DUST; i++) g.item('dust', 0, -50);
  g.update(dt);
  assert.equal(g.hearts, 2);
});
test('the launch star sleeps until all stars are found', () => {
  const g = voyage(0);
  g.hero.on = g.hero.near = g.goal.p;
  g.hero.a = g.goal.a;
  g.foes = [];
  g.stick();
  g.jump();
  run(g, 0.3);
  assert.equal(g.status, 'play');
  g.goal.lit = true;
  run(g, 0.3);
  assert.equal(g.status, 'clear');
});

test('the star eater falls when every eye is gone', () => {
  const g = voyage(5),
    b = g.boss;
  g.hero.on = g.hero.near = b.p;
  g.stick();
  let hits = 0;
  for (let t = 0; t < 90 && g.status === 'play'; t += dt) {
    if (b.now && b.now.open > 0.6 && !b.hit) {
      // drop onto the eye
      Object.assign(g.hero, { on: null, near: b.p, x: b.p.x + Math.cos(b.now.a) * (b.p.r + 30), y: b.p.y + Math.sin(b.now.a) * (b.p.r + 30), vx: 0, vy: 0 });
      g.safe = 1;
      const had = b.hp;
      for (let k = 0; k < 60 && b.hp === had; k++) g.update(dt);
      hits += had - b.hp;
    }
    g.safe = 1;
    g.update(dt);
  }
  assert.equal(hits, EYES);
  assert.equal(g.status, 'clear');
});

test('endless: the way up never breaks and the blast catches whoever stops', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = voyage(0, 'endless', () => {}, seed * 131);
    for (let n = 0; n < 60; n++) {
      g.hero.y = g.last.by; // jump ahead
      g.height = Math.floor(-g.hero.y / 10);
      g.extend();
    }
    const h = g.planets;
    for (let i = 1; i < h.length; i++) {
      const gap = Math.hypot(h[i].bx - h[i - 1].bx, h[i].by - h[i - 1].by) - h[i].r - h[i - 1].r;
      assert.ok(gap > 40 && gap < 140, `seed ${seed}: gap ${gap}`);
    }
  }
  const g = voyage(0, 'endless');
  g.jump();
  run(g, 60);
  assert.equal(g.killer, 'nova');
});
