'use strict';
// How each boss is put together, moves and fires. (g: the flight, b: the boss.)
// Parts: name, dx, dy, radius, health. `after` parts are armoured until those named are gone.
(() => {
  const every = (b, id, period, dt, first = period * 0.6) => {
    b.clock[id] ??= first;
    if ((b.clock[id] -= dt) > 0) return false;
    b.clock[id] += period;
    return true;
  };
  const near = (b, x, y, k, dt) => {
    b.x += (x - b.x) * Math.min(1, k * dt);
    b.y += (y - b.y) * Math.min(1, k * dt);
  };
  const wave = (b, speed, size) => 108 + Math.sin(b.t * speed) * size;
  const at = (b, name) => b.parts.find((p) => p.name === name && !p.dead);

  const bosses = {
    scout: {
      name: '정찰함 까마귀',
      parts: [['core', 0, 0, 13, 170], ['podU', 6, -30, 9, 46], ['podD', 6, 30, 9, 46]],
      act(g, b, dt) {
        near(b, g.wide * 0.8, wave(b, 0.9, 48), 2, dt);
        for (const n of ['podU', 'podD']) {
          const p = at(b, n);
          if (p && every(b, n, 1.5, dt, n === 'podU' ? 0.8 : 1.5)) g.aim(p.x - 8, p.y, 88, 0, 1);
        }
        if (every(b, 'fan', 2.3, dt)) g.fan(b.x - 14, b.y, 5, 0.85, 78, 0);
      },
    },
    gate: {
      name: '협곡의 문지기',
      parts: [['core', 6, 0, 17, 300, ['armU', 'armD']], ['armU', -14, -58, 14, 130], ['armD', -14, 58, 14, 130]],
      act(g, b, dt) {
        near(b, g.wide * 0.84, wave(b, 0.5, 22), 1.6, dt);
        const U = at(b, 'armU'), D = at(b, 'armD');
        // The hands squeeze the way through, and fire along it.
        for (const p of b.parts) if (p.name !== 'core') p.dx = -14 - Math.max(0, Math.sin(b.t * 0.8 + (p.name === 'armU' ? 0 : 2))) * 34;
        if (U && every(b, 'u', 0.42, dt, 1.2) && b.t % 5 < 2) g.aim(U.x - 12, U.y, 92, 0, 1);
        if (D && every(b, 'd', 0.42, dt, 1.2) && (b.t + 2.5) % 5 < 2) g.aim(D.x - 12, D.y, 92, 0, 1);
        if (!U && !D) {
          if (every(b, 'ring', 1.6, dt, 0.8)) g.ring(b.x - 10, b.y, 16, 74, b.t, 0);
          if (every(b, 'beam', 5, dt, 2.5)) g.beam(b.x - 16, b.y, 11, 1.1, 0.7, b);
        } else if (every(b, 'slow', 3.2, dt)) g.fan(b.x - 10, b.y, 7, 1.5, 60, 2);
      },
    },
    crab: {
      name: '채굴선 집게',
      parts: [['core', 4, 0, 13, 230, []], ['clawU', -14, -26, 11, 70], ['clawD', -14, 26, 11, 70]],
      act(g, b, dt) {
        // Lines up, then lunges.
        const c = b.t % 6;
        if (c < 3.4) near(b, g.wide * 0.82, 108 + Math.max(-60, Math.min(60, g.ship.y - 108)), 1.4, dt);
        else if (c < 4) b.x += 40 * dt;
        else if (c < 4.8) b.x -= g.wide * 0.62 * dt;
        else near(b, g.wide * 0.82, b.y, 2.4, dt);
        if (c < 3.4 && every(b, 'claw', 1.1, dt)) for (const n of ['clawU', 'clawD']) if (at(b, n)) g.fan(at(b, n).x - 8, at(b, n).y, 3, 0.4, 84, 1);
        if (every(b, 'ring', 3, dt, 4.9)) g.ring(b.x, b.y, 14, 66, b.t, 0);
      },
    },
    whale: {
      name: '돌을 입은 고래',
      parts: [['core', -30, 8, 16, 380], ['rockA', -34, -30, 14, 90], ['rockB', 4, -42, 16, 90], ['rockC', 40, -30, 14, 90], ['rockD', 0, 40, 16, 90]],
      act(g, b, dt) {
        near(b, g.wide * 0.8, wave(b, 0.6, 26), 1.4, dt);
        // Mouth shut: safe from shots. It breathes in, then out.
        const c = b.t % 8;
        const core = at(b, 'core');
        b.open = c > 2.6 && c < 7;
        if (core) core.shut = !b.open;
        if (c > 3 && c < 4.8) {
          g.ship.x += 42 * dt;
          g.ship.y += (b.y + 8 - g.ship.y) * 0.5 * dt;
          b.pull = 1;
        } else b.pull = 0;
        if (c > 5 && c < 6.6 && every(b, 'spit', 0.24, dt, 0)) g.fan(b.x - 44, b.y + 8, 3 + Math.floor(b.t * 5) % 2, 1.1, 96, 2);
        if (every(b, 'rock', 2.4, dt)) for (const p of b.parts) if (!p.dead && p.name !== 'core' && g.random() < 0.6) g.shot(p.x - 8, p.y, -60 - g.random() * 30, (g.random() - 0.5) * 50, 2);
        if (b.parts.filter((p) => !p.dead).length < 3 && every(b, 'ring', 2.2, dt)) g.ring(b.x - 30, b.y, 14, 70, b.t, 0);
      },
    },
    walker: {
      name: '이동 화로',
      parts: [['core', 0, 0, 15, 330], ['stack', 10, -34, 10, 90], ['plate', -20, 6, 12, 110]],
      act(g, b, dt) {
        near(b, g.wide * 0.82, wave(b, 0.7, 40), 1.6, dt);
        if (at(b, 'stack') && every(b, 'lob', 0.5, dt) && b.t % 4 < 2.2) g.shot(b.x + 6, b.y - 44, -60 - g.random() * 90, -110 - g.random() * 40, 2, 120);
        if (every(b, 'fan', 2, dt)) g.fan(b.x - 20, b.y + 4, 6, 1, 86, 0);
        if (every(b, 'beam', 4.6, dt, 3)) g.beam(b.x - 18, b.y + 4, 8, 1, 0.5, b);
      },
    },
    fort: {
      name: '용광로 요새 화덕',
      parts: [['core', 12, 0, 18, 480, ['gunU', 'gunM', 'gunD']], ['gunU', -18, -62, 12, 130], ['gunM', -34, 0, 12, 130], ['gunD', -18, 62, 12, 130]],
      act(g, b, dt) {
        near(b, g.wide * 0.83, wave(b, 0.4, 16), 1.4, dt);
        const guns = ['gunU', 'gunM', 'gunD'].map((n) => at(b, n)).filter(Boolean);
        if (guns.length) {
          if (every(b, 'beam', 2.1, dt, 1.4)) {
            const p = guns[Math.floor(b.t / 2.1) % guns.length];
            g.beam(p.x - 12, p.y, 8, 0.9, 0.5, p);
          }
          if (every(b, 'aim', 0.8, dt)) g.aim(guns[0].x - 10, guns[0].y, 96, 0, 1);
          if (every(b, 'last', 2.8, dt) && guns.length < 3) g.fan(b.x - 20, b.y, 9, 1.8, 72, 2);
        } else {
          const turn = b.t * 1.3;
          if (every(b, 'spiral', 0.16, dt)) for (const k of [0, Math.PI]) g.shot(b.x - 6, b.y, Math.cos(turn + k) * 82, Math.sin(turn + k) * 82, 0);
          if (every(b, 'lob', 0.7, dt)) g.shot(b.x, b.y - 40, -40 - g.random() * 130, -120, 2, 130);
          if (every(b, 'beam2', 4, dt, 2)) g.beam(b.x - 16, g.ship.y, 9, 1.1, 0.5);
        }
      },
    },
    eel: {
      name: '번개 장어',
      long: 9,
      parts: [['core', 0, 0, 11, 280]],
      act(g, b, dt) {
        const t = b.t * 0.85;
        near(b, g.wide * (0.6 + Math.cos(t) * 0.26), 108 + Math.sin(t * 2) * 66, 4, dt);
        if (every(b, 'side', 0.5, dt)) {
          const s = b.body[2 + (Math.floor(b.t * 2) % 6)];
          if (s) for (const k of [-1, 1]) g.shot(s.x, s.y, -30, 76 * k, 1);
        }
        if (every(b, 'aim', 1.7, dt)) g.fan(b.x, b.y, 3, 0.4, 96, 0);
      },
    },
    dragon: {
      name: '폭풍의 용',
      long: 14,
      parts: [['core', 0, 0, 15, 580], ['tail', 0, 0, 11, 180]],
      act(g, b, dt) {
        const hurt = 1 - at(b, 'core')?.hp / 580 || 0;
        const c = b.t % 11,
          t = b.t * (0.75 + hurt * 0.25);
        if (c < 6.5) near(b, g.wide * (0.66 + Math.cos(t) * 0.22), 108 + Math.sin(t * 1.7) * 74, 3.4, dt);
        else if (c < 7.6) near(b, g.wide * 0.88, g.ship.y, 3, dt);
        else near(b, g.wide * 0.8, 108, 1, dt);
        // Settles, breathes a long beam, then rains.
        if (c >= 7.6 && every(b, 'breath', 11, dt, 0)) g.beam(b.x - 18, b.y, 13, 1, 1, b);
        if (c < 6.5 && every(b, 'aim', 1.25 - hurt * 0.4, dt)) g.fan(b.x - 12, b.y, 5, 0.9, 98, 0);
        const tail = at(b, 'tail');
        if (tail && every(b, 'tail', 1.8, dt)) g.ring(tail.x, tail.y, 9, 68, b.t, 1);
        if (every(b, 'bolt', hurt > 0.5 ? 2.4 : 4.5, dt)) g.bolt(g.ship.x + (g.random() - 0.5) * 60);
      },
    },
    rival: {
      name: '검은 혜성',
      parts: [['core', 0, 0, 10, 480]],
      act(g, b, dt) {
        // Your own trick, used against you.
        const c = b.t % 5.5;
        b.fire = c > 3.6 && c < 4.7;
        if (c < 2.8) near(b, g.wide * 0.8, g.ship.y + Math.sin(b.t * 3) * 34, 2.2, dt);
        else if (c < 3.6) b.x += 26 * dt;
        else if (b.fire) b.x -= g.wide * 0.95 * dt;
        else near(b, g.wide * 0.8, g.ship.y, 2.4, dt);
        if (c < 2.8 && every(b, 'pair', 0.2, dt) && b.t % 1 < 0.6) for (const k of [-6, 6]) g.shot(b.x - 12, b.y + k, -150, 0, 1);
        if (every(b, 'fan', 2.2, dt)) g.fan(b.x, b.y, 7, 1.4, 90, 0);
        if (b.fire && every(b, 'wake', 0.12, dt, 0)) for (const k of [-1, 1]) g.shot(b.x, b.y, 24, 52 * k, 2);
      },
    },
    heart: {
      name: '성운의 심장',
      parts: [['core', 0, 0, 21, 780], ...[0, 1, 2, 3, 4, 5].map((i) => ['gem' + i, 0, 0, 10, 90])],
      act(g, b, dt) {
        near(b, g.wide * 0.78, wave(b, 0.45, 24), 1.4, dt);
        const beat = (b.beat = 1 + Math.max(0, Math.sin(b.t * 3)) * 0.12);
        const gems = b.parts.filter((p) => p.name !== 'core' && !p.dead);
        b.parts.forEach((p, i) => {
          if (!i) return;
          const a = b.t * 0.9 + (i * Math.PI) / 3,
            R = 44 * beat + Math.sin(b.t * 0.7) * 8;
          p.dx = Math.cos(a) * R;
          p.dy = Math.sin(a) * R;
        });
        if (gems.length && every(b, 'gem', 1.1, dt)) {
          const p = gems[Math.floor(b.t) % gems.length];
          g.fan(p.x, p.y, 3, 0.5, 90, 1);
        }
        if (every(b, 'spiral', gems.length > 2 ? 0.26 : 0.17, dt)) for (const k of [0, 2.1, 4.2]) g.shot(b.x, b.y, Math.cos(b.t * 1.1 + k) * 76, Math.sin(b.t * 1.1 + k) * 76, 0);
        if (gems.length < 3 && every(b, 'ring', 3, dt)) g.ring(b.x, b.y, 20, 62, b.t, 2);
        if (!gems.length && every(b, 'beam', 3.8, dt, 1)) g.beam(b.x - 20, g.ship.y, 9, 1, 0.5);
      },
    },
    // Only met with all five cores aboard.
    sun: {
      name: '빛을 삼킨 해',
      parts: [['core', 0, 0, 22, 1450, ['wingU', 'wingD']], ['wingU', 14, -62, 16, 340], ['wingD', 14, 62, 16, 340]],
      act(g, b, dt) {
        const core = at(b, 'core'),
          U = at(b, 'wingU'),
          D = at(b, 'wingD');
        const free = !U && !D,
          last = free && core && core.hp < 450;
        near(b, g.wide * (last ? 0.72 : 0.8), wave(b, last ? 0.9 : 0.5, last ? 46 : 18), 1.5, dt);
        b.rage = last;
        for (const p of [U, D]) if (p && every(b, p.name, 1.6, dt, p === U ? 0.8 : 1.6)) g.fan(p.x - 10, p.y, 5, 0.8, 92, 1);
        if (!free) {
          if (every(b, 'ring', 2.4, dt)) g.ring(b.x, b.y, 16, 66, b.t, 0);
          if (every(b, 'beam', 5, dt, 3)) (U ? g.beam(U.x - 14, U.y, 9, 1, 0.6, U) : 0), (D ? g.beam(D.x - 14, D.y, 9, 1, 0.6, D) : 0);
        } else {
          if (every(b, 'spin', last ? 0.13 : 0.18, dt)) for (const k of [0, 1.57, 3.14, 4.71]) g.shot(b.x, b.y, Math.cos(b.t * (last ? -0.8 : 1) + k) * 78, Math.sin(b.t * (last ? -0.8 : 1) + k) * 78, 0);
          if (every(b, 'aim', 1.5, dt)) g.fan(b.x - 20, b.y, 3, 0.3, 112, 1);
          if (every(b, 'beam3', last ? 3 : 4.4, dt, 1.5)) g.beam(b.x - 20, g.ship.y, 9, 1, 0.5);
          if (last && every(b, 'bolt', 2.6, dt)) g.bolt(g.ship.x);
        }
      },
    },
  };
  if (typeof module !== 'undefined') module.exports = { bosses };
  else window.NebulaBosses = { bosses };
})();
