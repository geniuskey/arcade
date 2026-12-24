'use strict';
// The small creatures. Each may bite the body, bump the head, or both.
(() => {
  const node = typeof module !== 'undefined';
  const S = node ? require('./game.js') : window.Serpent;
  const { turn, clamp, far, Trail, HEAD, BODY, TAU } = S;

  const types = {
    mite: { r: 6, clings: 2.6 }, // clings to the body and gnaws it off; a loop or a dash gets rid of it
    spitter: { r: 8 }, // stands still, spits spores at the head
    moth: { r: 6 }, // flies over the body, straight for the head
    roller: { r: 8, bites: true }, // rolls on, whatever is in the way
    beetle: { r: 8, clings: 2, shell: true }, // its shell takes a loop of its own
    adder: { r: 6 }, // a small rival: crosses your path, but is stunned if it runs into your body
    lurker: { r: 7, bites: true }, // two eyes in the dark, then a leap
  };

  function make(g, type, p, bead) {
    const a = g.random() * TAU;
    const f = { type, x: p.x, y: p.y, a, r: types[type].r, bead, t: g.random() * 3, born: 0, full: 0, daze: 0, warn: 0, leap: 0, shell: !!types[type].shell };
    if (type === 'adder') {
      f.trail = new Trail(p.x, p.y, a, 9);
      f.body = [];
      f.trail.lay(f, 7, f.body, 1, 7);
    }
    return f;
  }
  // Moves a foe and keeps it in the room. Returns true if something stopped it.
  function step(g, f, v, dt) {
    const x = f.x + Math.cos(f.a) * v * dt,
      y = f.y + Math.sin(f.a) * v * dt;
    if (g.clear(x, y, f.r - 1)) return (f.x = x), (f.y = y), false;
    if (g.clear(x, f.y, f.r - 1)) return (f.x = x), (f.a = -f.a), true;
    if (g.clear(f.x, y, f.r - 1)) return (f.y = y), (f.a = Math.PI - f.a), true;
    f.a += Math.PI;
    return true;
  }
  const toward = (f, p, rate, dt) => (f.a += clamp(turn(Math.atan2(p.y - f.y, p.x - f.x) - f.a), -rate * dt, rate * dt));
  const nearest = (f, list) => list.reduce((b, p) => (!b || far(p, f) < far(b, f) ? p : b), null);

  const think = {
    mite(g, f, dt) {
      // It wants the tail end more than the neck.
      const goal = f.full > 0 ? null : nearest(f, g.body.filter((_, k) => k > 6 && k % 3 === 0));
      if (goal && far(goal, f) < 150) toward(f, goal, 3, dt);
      else f.a += Math.sin(f.t * 1.3) * dt * 1.6;
      step(g, f, (f.full > 0 ? 46 : 27) * g.pace, dt);
    },
    spitter(g, f, dt) {
      const d = far(f, g.head);
      if (f.warn > 0) {
        if ((f.warn -= dt) <= 0) g.shoot(f.x, f.y, Math.atan2(g.head.y - f.y, g.head.x - f.x), 74 * g.pace), g.emit('spit', f), (f.wait = 2.7 / g.pace);
      } else if ((f.wait = (f.wait ?? 1.5) - dt) <= 0 && d < 240 && d > 40) f.warn = 0.55;
    },
    moth(g, f, dt) {
      if (f.full > 0) f.a += dt * 2;
      else toward(f, g.head, 1.9, dt);
      const a = f.a;
      f.a += Math.sin(f.t * 5) * 0.8;
      if (!step(g, f, 50 * g.pace, dt)) f.a = a;
    },
    roller(g, f, dt) {
      if (step(g, f, 62 * g.pace, dt)) f.a += (g.random() - 0.5) * 0.5;
    },
    beetle(g, f, dt) {
      const goal = f.full > 0 ? null : nearest(f, g.body.filter((_, k) => k > 6 && k % 3 === 0));
      if (goal) toward(f, goal, 2, dt);
      step(g, f, (f.shell ? 24 : 34) * g.pace, dt);
    },
    adder(g, f, dt) {
      const apple = nearest(f, g.apples),
        h = g.head,
        ahead = { x: h.x + Math.cos(h.a) * 60, y: h.y + Math.sin(h.a) * 60 };
      const goal = f.full > 0 || (apple && far(apple, f) < 90) || far(h, f) > 210 ? apple : ahead;
      if (goal) toward(f, goal, 2.7, dt);
      if (step(g, f, 60 * g.pace, dt)) f.a += 0.4;
      f.trail.push(f.x, f.y);
      f.trail.lay(f, 7, f.body, 1, 7);
      if (apple && far(apple, f) < 11) (g.apples = g.apples.filter((a) => a !== apple)), g.emit('stolen', f);
      if (f.body.some((b) => far(b, h) < HEAD + 3)) g.hurt('adder');
    },
    lurker(g, f, dt) {
      const d = far(f, g.head);
      if (f.leap > 0) {
        f.leap -= dt;
        if (step(g, f, 170 * g.pace, dt)) f.leap = 0;
        if (f.leap <= 0) f.wait = 2.2;
      } else if (f.warn > 0) {
        if ((f.warn -= dt) <= 0) f.leap = 0.5;
        else if (f.warn > 0.2) f.a = Math.atan2(g.head.y - f.y, g.head.x - f.x);
      } else if ((f.wait = (f.wait ?? 1) - dt) <= 0 && d < 95) (f.warn = 0.7), g.emit('glare', f);
      else {
        f.a += Math.sin(f.t) * dt;
        step(g, f, 14, dt);
      }
    },
  };

  function shake(g, f) {
    f.on = undefined;
    f.full = 2;
    f.daze = 1.2;
    g.emit('shake', f);
  }
  function update(g, dt) {
    const h = g.head;
    for (const f of g.foes) {
      f.t += dt;
      f.born = Math.min(1, f.born + dt * 1.4);
      f.full = Math.max(0, f.full - dt);
      if (f.daze > 0) {
        f.daze -= dt;
        continue;
      }
      if (f.born < 1) continue; // still appearing, and harmless
      if (f.on !== undefined) {
        const b = g.body[f.on];
        if (!b) shake(g, f);
        else {
          Object.assign(f, { x: b.x - Math.sin(b.a) * 6 * f.side, y: b.y + Math.cos(b.a) * 6 * f.side, a: b.a - (Math.PI / 2) * f.side });
          if ((f.gnaw -= dt) > 0) continue;
          const k = f.on;
          f.on = undefined;
          f.full = 4;
          if (g.cut(k, f.type) === 'prick') g.slay(f);
        }
        continue;
      }
      think[f.type](g, f, dt);
      if (f.dead || g.status !== 'play') continue;
      const kind = types[f.type];
      if (far(f, h) < HEAD + f.r - 2 && (!kind.clings || g.dash > 0)) {
        if (g.dash > 0 && !f.shell) g.slay(f);
        else {
          g.hurt(f.type);
          f.full = 2.5;
          f.a = Math.atan2(f.y - h.y, f.x - h.x);
        }
        continue;
      }
      if (f.full > 0 || (f.type === 'lurker' && f.leap <= 0) || f.type === 'moth') continue;
      const k = g.body.findIndex((b, i) => i > 1 && Math.abs(b.x - f.x) < 14 && far(b, f) < BODY + f.r - 3);
      if (k < 0) continue;
      if (kind.clings) {
        const b = g.body[k];
        f.on = Math.max(3, k);
        f.gnaw = kind.clings;
        f.side = Math.sin(Math.atan2(f.y - b.y, f.x - b.x) - b.a) > 0 ? 1 : -1;
        g.emit('cling', f);
        continue;
      }
      if (f.type === 'adder') {
        f.daze = 1.8;
        f.full = 3;
        f.a += Math.PI * 0.7;
        g.emit('bonk', f);
        continue;
      }
      if (!kind.bites) continue;
      const did = g.cut(k, f.type);
      if (did === 'prick') g.slay(f);
      else {
        // Full for a while. It backs away, so one foe never bites twice in a row.
        f.full = did ? 4 : 1.2;
        f.a = Math.atan2(f.y - g.body[Math.min(k, g.body.length - 1)].y, f.x - g.body[Math.min(k, g.body.length - 1)].x);
      }
    }
  }
  const api = { types, make, update, step, shake, toward, nearest };
  if (node) module.exports = api;
  else S.Game.prototype.foeKinds = api;
})();
