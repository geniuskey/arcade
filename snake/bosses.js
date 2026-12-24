'use strict';
// Six bosses. None can be bitten: each has a moment when a loop around the right thing works.
(() => {
  const node = typeof module !== 'undefined';
  const S = node ? require('./game.js') : window.Serpent;
  const { turn, clamp, far, onto, inside, area, Trail, HEAD, BODY, TAU } = S;
  const names = { snail: '별달팽이', moths: '쌍둥이 나방', crab: '바위게', rival: '붉은 뱀 카가', angler: '등불 아귀', hollow: '텅 빈 고리' };

  const go = (b, state, clock) => Object.assign(b, { state, clock, was: b.state });
  const at = (p, a, d) => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
  function move(g, b, v, dt, r = b.r * 0.8) {
    const x = b.x + Math.cos(b.a) * v * dt,
      y = b.y + Math.sin(b.a) * v * dt;
    if (g.clear(x, y, r)) return (b.x = x), (b.y = y), false;
    if (g.clear(x, b.y, r)) return (b.x = x), (b.a = -b.a), true;
    if (g.clear(b.x, y, r)) return (b.y = y), (b.a = Math.PI - b.a), true;
    b.a += Math.PI;
    return true;
  }
  const toward = (b, p, rate, dt) => (b.a += clamp(turn(Math.atan2(p.y - b.y, p.x - b.x) - b.a), -rate * dt, rate * dt));

  // What touches the serpent. "bite" cuts the body, too.
  function touch(g, p, r, by, bite) {
    if (far(p, g.head) < HEAD + r - 2) g.hurt(by);
    if (!bite) return false;
    const k = g.body.findIndex((q, i) => i > 1 && far(q, p) < BODY + r - 3);
    return k >= 0 && g.cut(k, by);
  }
  function wound(g, b) {
    b.hp--;
    b.safe = 1.6;
    g.score += 300;
    g.emit('bosshit', b);
    if (b.hp <= 0) {
      b.dead = true;
      b.end = 1.7;
      g.shots = [];
      g.foes = [];
      g.emit('bossdead', b);
      return;
    }
    for (let k = 0; k < 4; k++) {
      const p = at(b, (k / 4) * TAU + 0.6, b.r + 26);
      if (g.clear(p.x, p.y, 8)) g.apple(p);
    }
  }

  const kinds = {
    // Crawls after apples; rolls away in its shell, then lies there dizzy.
    snail: {
      make: (g) => ({ x: g.w / 2, y: 130, r: 21, hp: 3, a: 0, state: 'crawl', clock: 7 }),
      update(g, b, dt) {
        b.open = b.state === 'crawl' || b.state === 'dizzy';
        const rage = 3 - b.hp;
        if (b.state === 'crawl') {
          const goal = g.foeKinds.nearest(b, g.apples) || g.head;
          toward(b, goal, 2.2, dt);
          move(g, b, 24 + rage * 6, dt);
          const apple = g.apples.find((a) => far(a, b) < b.r);
          if (apple) (g.apples = g.apples.filter((a) => a !== apple)), g.emit('stolen', b);
          touch(g, b, b.r - 3, 'snail');
          if (b.clock <= 0) go(b, 'tuck', 0.8), g.emit('warn', b);
        } else if (b.state === 'tuck') {
          b.a = Math.atan2(g.head.y - b.y, g.head.x - b.x);
          if (b.clock <= 0) go(b, 'roll', 2.3 + rage * 0.6), g.emit('rush', b);
        } else if (b.state === 'roll') {
          if (move(g, b, (118 + rage * 18) * g.pace, dt)) g.emit('thud', b);
          touch(g, b, b.r - 3, 'snail', true);
          if (b.clock <= 0) go(b, 'dizzy', 5);
        } else if (b.clock <= 0) go(b, 'crawl', 5.5);
      },
      targets: (b) => (b.open ? [b] : []),
      caught(g, b) {
        wound(g, b);
        go(b, 'tuck', 1);
        return 1;
      },
    },

    // Both have to be wrapped up at the same time.
    moths: {
      make: (g) => ({ x: g.w / 2, y: g.h / 2, r: 16, hp: 3, two: [0, 1].map((k) => ({ k, x: g.w * (0.3 + 0.4 * k), y: 130, r: 14, a: k * Math.PI, wrap: 0, wait: 2 + k, t: k * 3, sit: 0, wings: 3 + k * 2 })) }),
      update(g, b, dt) {
        b.open = true;
        const rage = 3 - b.hp;
        for (const m of b.two) {
          m.t += dt;
          if (m.wrap > 0) {
            if ((m.wrap -= dt) <= 0) g.emit('burst', m);
            continue;
          }
          // It has to land now and then, which is the time to catch it.
          if (m.sit > 0) {
            if ((m.sit -= dt) <= 0) m.wings = 4 + rage * 0.6;
            touch(g, m, m.r - 5, 'moth');
            continue;
          }
          if ((m.wings -= dt) <= 0 && g.clear(m.x, m.y, 40)) (m.sit = 5.4 - rage * 0.4), g.emit('sit', m);
          const goal = { x: g.w / 2 + Math.sin(m.t * 0.55 + m.k * 2.4) * g.w * 0.36, y: g.h / 2 + Math.sin(m.t * 0.83 + m.k) * g.h * 0.3 };
          m.a = Math.atan2(goal.y - m.y, goal.x - m.x);
          const v = Math.min(far(goal, m) * 3, 58 + rage * 12);
          m.x += Math.cos(m.a) * v * dt;
          m.y += Math.sin(m.a) * v * dt;
          if ((m.wait -= dt) <= 0) {
            m.wait = 3.2 - rage * 0.4;
            const a = Math.atan2(g.head.y - m.y, g.head.x - m.x);
            for (const o of rage ? [-0.35, 0, 0.35] : [-0.2, 0.2]) g.shoot(m.x, m.y, a + o, 66 * g.pace, { dust: true });
            g.emit('spit', m);
          }
          touch(g, m, m.r - 4, 'moth');
        }
      },
      targets: (b) => b.two.filter((m) => m.wrap <= 0),
      caught(g, b, m) {
        m.wrap = 13;
        g.emit('wrap', m);
        if (b.two.every((q) => q.wrap > 0)) {
          Object.assign(b, { x: m.x, y: m.y });
          wound(g, b);
          for (const q of b.two) q.wrap = b.dead ? 99 : 0.8;
        }
        return 1;
      },
    },

    // Armoured until its charge ends in a wall.
    crab: {
      make: (g) => ({ x: g.w / 2, y: 110, r: 22, hp: 3, a: Math.PI / 2, state: 'walk', clock: 2.5, side: 1 }),
      update(g, b, dt) {
        const rage = 3 - b.hp;
        b.open = b.state === 'stuck';
        const face = Math.atan2(g.head.y - b.y, g.head.x - b.x);
        if (b.state === 'walk') {
          b.look = face;
          b.a = face + 1.4 * b.side;
          if (move(g, b, 38, dt)) b.side *= -1;
          touch(g, b, b.r - 3, 'crab');
          if (b.clock <= 0) go(b, 'aim', 0.95 - rage * 0.12), g.emit('warn', b);
        } else if (b.state === 'aim') {
          if (b.clock > 0.25) b.look = face;
          if (b.clock <= 0) (b.a = b.look), go(b, 'charge', 4), g.emit('rush', b);
        } else if (b.state === 'charge') {
          const hit = move(g, b, (205 + rage * 25) * g.pace, dt, b.r * 0.7);
          touch(g, b, b.r - 3, 'crab', true);
          if (hit) {
            go(b, 'stuck', 5 - rage * 0.5);
            g.emit('thud', b);
            if (rage) for (let k = 0; k < 6 + rage * 2; k++) g.shoot(b.x, b.y, b.look + Math.PI + (k / (5 + rage * 2) - 0.5) * 2.6, 62, { rock: true });
          }
        } else if (b.clock <= 0) go(b, 'walk', 2.4 - rage * 0.4);
      },
      targets: (b) => (b.open ? [b] : []),
      caught(g, b) {
        wound(g, b);
        go(b, 'walk', 2);
        return 1;
      },
    },

    // Plays by the same rules as the hero: it loops, it is cut, its head can be caught.
    rival: {
      make: (g) => {
        const b = { x: 90, y: 90, r: 8, hp: 3, a: 0, state: 'hunt', clock: 6, n: 30, body: [], side: 1, rest: 3, long: true };
        b.trail = new Trail(b.x, b.y, 0, 40);
        b.trail.lay(b, b.n, b.body, 1, 8);
        return b;
      },
      update(g, b, dt) {
        b.open = true;
        const h = g.head,
          rage = 3 - b.hp;
        if (b.state === 'stun') {
          if (b.clock <= 0) go(b, 'flee', 1.5);
          return;
        }
        b.rest = Math.max(0, b.rest - dt);
        const apple = g.foeKinds.nearest(b, g.apples);
        let goal;
        if (b.state === 'flee') goal = at(b, Math.atan2(b.y - h.y, b.x - h.x) + 0.5, 60);
        else if (b.state === 'feed' || !b.clock) goal = apple || h;
        else {
          // Circles the hero's head, which closes a ring around it if nobody moves.
          const a = Math.atan2(b.y - h.y, b.x - h.x) + 0.75 * b.side;
          goal = at(h, a, 38);
        }
        if (b.clock <= 0) {
          go(b, b.state === 'hunt' ? 'feed' : 'hunt', b.state === 'hunt' ? 4.5 - rage * 0.7 : 6);
          b.side = g.random() < 0.5 ? -1 : 1;
        }
        toward(b, goal, 3.6, dt);
        // walls and the room's edge turn it round
        const ahead = at(b, b.a, 24);
        if (!g.clear(ahead.x, ahead.y, 8)) {
          const left = at(b, b.a - 1, 26),
            right = at(b, b.a + 1, 26);
          b.a += (g.clear(left.x, left.y, 8) ? -1 : g.clear(right.x, right.y, 8) ? 1 : b.side) * 7 * dt;
        }
        move(g, b, (72 + rage * 6) * g.pace, dt, 7);
        b.trail.push(b.x, b.y);
        b.trail.lay(b, b.n, b.body, 1, 8);
        if (apple && far(apple, b) < 13) {
          g.apples = g.apples.filter((a) => a !== apple);
          b.n = Math.min(38, b.n + 1);
          g.emit('stolen', b);
        }
        if (b.body.some((q) => far(q, h) < HEAD + 3)) g.hurt('rival');
        // Whoever runs into the other's body loses: then it lies there stunned.
        if (far(b, h) < HEAD + 5) g.hurt('rival');
        if (b.state !== 'flee' && g.body.some((q, i) => i > 1 && far(q, b) < BODY + 5)) go(b, 'stun', 4 - rage * 0.4), g.emit('bonk', b);
        // its own loop
        if (b.rest <= 0 && b.state === 'hunt') {
          const k = b.body.findIndex((q, i) => i > 13 && far(q, b) < 9);
          if (k > 0) {
            const poly = [{ x: b.x, y: b.y }, ...b.body.slice(0, k + 1).map((q) => ({ x: q.x, y: q.y }))];
            if (area(poly) > 500) {
              b.rest = 3;
              g.emit('ringed', { poly });
              if (inside(poly, h)) g.hurt('ringed');
            }
          }
        }
      },
      targets: (b) => [b],
      caught(g, b) {
        for (const q of b.body.slice(-6)) g.apples.push({ x: q.x, y: q.y, t: 0 });
        b.n = Math.max(12, b.n - 6);
        wound(g, b);
        go(b, 'flee', 2.5);
        return 1;
      },
    },

    // Only its lamp is to be seen. Put that out, and it lies there blind.
    angler: {
      make: (g) => ({ x: g.w / 2, y: 120, r: 24, hp: 3, a: Math.PI / 2, state: 'lurk', clock: 6, lamp: { x: g.w / 2, y: 184, r: 6 } }),
      update(g, b, dt) {
        const rage = 3 - b.hp,
          h = g.head;
        b.open = b.state === 'blind';
        if (b.state === 'lurk') {
          toward(b, h, 0.35, dt);
          move(g, b, 9 + rage * 3, dt);
          if (b.clock <= 0 && far(b, h) < 175) go(b, 'gape', 0.85), g.emit('warn', b);
          touch(g, b, b.r - 6, 'angler');
        } else if (b.state === 'gape') {
          if (b.clock > 0.3) toward(b, h, 3, dt);
          if (b.clock <= 0) go(b, 'snap', 0.75), g.emit('rush', b);
        } else if (b.state === 'snap') {
          move(g, b, (205 + rage * 15) * g.pace, dt);
          touch(g, b, b.r - 4, 'angler', true);
          if (b.clock <= 0) go(b, 'lurk', 5.5 - rage * 0.7);
        } else if (b.clock <= 0) go(b, 'lurk', 2.5);
        const l = at(b, b.a, b.r + 40);
        b.lamp.x += (clamp(l.x, 32, g.w - 32) - b.lamp.x) * Math.min(1, dt * 5);
        b.lamp.y += (clamp(l.y, 32, g.h - 32) - b.lamp.y) * Math.min(1, dt * 5);
      },
      targets: (b) => (b.state === 'blind' ? [b] : b.state === 'lurk' || b.state === 'gape' ? [b.lamp] : []),
      caught(g, b, p) {
        if (p === b.lamp) go(b, 'blind', 7), g.emit('dim', b);
        else wound(g, b), go(b, 'lurk', 3);
        return 1;
      },
    },

    // An old serpent that has swallowed its own tail. The stars it stole feed the ring around the core.
    hollow: {
      make: (g) => ({ x: g.w / 2, y: g.h / 2 - 20, r: 17, hp: 3, a: 0, state: 'whole', clock: 3, ring: 62, spin: 0, held: held(4) }),
      update(g, b, dt) {
        const rage = 3 - b.hp;
        b.spin += dt * (0.13 + rage * 0.03);
        b.held.forEach((s) => {
          const q = at(b, b.spin + (s.k / b.held.length) * TAU, 118);
          s.x = q.x;
          s.y = q.y;
        });
        if (b.state === 'calm') {
          b.open = true;
          b.pull = 0;
          return;
        }
        b.open = b.state === 'bare';
        // It draws the hero in; what is too close when the ring forms is thrown out.
        b.pull = far(b, g.head) < b.ring + 14 && !b.open ? -150 : b.state === 'whole' && rage ? 7 + rage * 5 : 0;
        if (b.state === 'whole') {
          const d = far(b, g.head);
          if (Math.abs(d - b.ring) < 11) g.hurt('hollow');
          if (b.clock <= 0) {
            b.clock = 3.6 - rage * 0.5;
            const n = 9 + rage * 3,
              hole = Math.atan2(g.head.y - b.y, g.head.x - b.x) + (g.random() - 0.5) * 1.6;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * TAU;
              if (Math.abs(turn(a - hole)) > 0.42) g.shoot(b.x + Math.cos(a) * b.ring, b.y + Math.sin(a) * b.ring, a, 58 * g.pace, { dark: true });
            }
            g.emit('ripple', b);
            if (rage && g.foes.length < rage) g.foe(rage > 1 ? 'adder' : 'moth');
          }
        } else if (b.clock <= 0) {
          // The ring shows for a moment before it bites, so that nobody is caught inside unawares.
          if (b.state === 'mend') go(b, 'whole', 2);
          else go(b, 'mend', 2.5), (b.held = held(3)), g.emit('mend', b);
        }
      },
      targets: (b) => (b.open ? [b] : b.held.filter((s) => !s.free)),
      caught(g, b, p) {
        if (p !== b) {
          p.free = true;
          g.grow(2);
          g.emit('free', p);
          if (b.held.every((s) => s.free)) go(b, 'bare', 8), g.emit('bare', b);
          return 1;
        }
        if (b.state === 'calm') {
          b.hugged = true;
          b.dead = true;
          b.end = 2.4;
          g.emit('hug', b);
          return 1;
        }
        wound(g, b);
        if (b.dead && g.secrets === 63) {
          // With all six hidden figures lit it can be comforted instead.
          Object.assign(b, { dead: false, hp: 0, safe: 1.2 });
          go(b, 'calm', 99);
          g.emit('calm', b);
        } else if (!b.dead) go(b, 'mend', 3.5), (b.held = held(4)), g.emit('mend', b);
        return 1;
      },
    },
  };
  function held(n) {
    return Array.from({ length: n }, (_, k) => ({ k, x: 0, y: 0, r: 8, free: false }));
  }

  const api = {
    names,
    make(g, kind) {
      const b = { kind, name: names[kind], t: 0, safe: 0, ...kinds[kind].make(g) };
      b.all = b.hp;
      return b;
    },
    update(g, b, dt) {
      b.t += dt;
      b.safe = Math.max(0, b.safe - dt);
      if (b.dead) {
        if ((b.end -= dt) <= 0) g.finish();
        return;
      }
      if (b.clock !== undefined) b.clock -= dt;
      kinds[b.kind].update(g, b, dt);
    },
    targets: (b) => (b.dead || b.safe > 0 ? [] : kinds[b.kind].targets(b)),
    // How many of its parts the loop holds. A closed boss just rings like metal.
    caught(g, b, has) {
      if (b.dead) return 0;
      const list = api.targets(b).filter(has);
      if (!list.length && !b.safe && b.kind !== 'moths' && has(b)) g.emit('clink', b);
      let n = 0;
      for (const p of list) if (!b.dead) n += kinds[b.kind].caught(g, b, p);
      return n;
    },
  };
  if (node) module.exports = api;
  else S.Game.prototype.bosses = api;
})();
