'use strict';
// Every enemy: its numbers and its trick. A brain is called once a step with the battle.
// Places on a ship are measured from its middle at the waterline: x to the right, y down.
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Sail to a distance. Without sails a ship barely moves.
  const cruise = (f, to, dt, speed = f.speed) => {
    const v = f.sail > 0 ? speed : speed * 0.2;
    f.x += clamp(to - f.x, -v * dt, v * dt);
  };
  const next = (f, state) => ((f.state = state), (f.t = 0), (f.hurt = 0));

  const foes = {
    scout: {
      name: '꼬마 해적선', hull: 118, sail: 40, crew: 30, len: 96, home: 262, speed: 26, every: 4.5, guns: [[-34, -14]],
      brain: (f, g, dt) => cruise(f, f.home + Math.sin(g.t * 0.4) * 14, dt),
    },
    swift: {
      name: '제비호', hull: 150, sail: 44, crew: 34, len: 104, home: 250, speed: 58, every: 3.0, guns: [[-36, -14]],
      brain(f, g, dt) {
        f.dash = Math.max(0, (f.dash || 0) - dt);
        cruise(f, f.dash ? f.flee : f.t % 11 < 5.5 ? 236 : 300, dt, f.dash ? 92 : f.speed);
      },
      // It darts away from every shot as long as it has its sails.
      shot(f, g) {
        if (f.sail <= 0 || f.dash) return;
        f.dash = 1.5;
        f.flee = f.x > 268 ? f.x - 56 : f.x + 56;
        g.emit('dart', f);
      },
    },
    ram: {
      name: '황소호', hull: 210, sail: 56, crew: 40, len: 118, home: 300, speed: 40, every: 3.7, guns: [[-20, -16]], ram: true,
      brain(f, g, dt) {
        if (f.state === 'cruise') {
          cruise(f, f.home, dt);
          if (f.t > 9 && f.sail > 0) next(f, 'warn'), g.emit('warn', 'ram');
        } else if (f.state === 'warn') {
          cruise(f, f.home + 14, dt);
          if (f.t > 2) next(f, 'charge');
        } else if (f.state === 'charge') {
          f.x -= Math.min(110, 30 + f.t * 55) * dt;
          if (f.sail <= 0 || f.hurt >= 24 || g.dodge > 0) next(f, 'back'), g.emit('stopped', f);
          else if (f.x < 84 + f.len / 2) g.rammed(f, 2, 2), next(f, 'back');
        } else {
          cruise(f, f.home, dt, 60);
          if (f.t > 4) next(f, 'cruise');
        }
      },
    },
    torch: {
      name: '횃불호', hull: 236, sail: 48, crew: 44, len: 110, home: 270, speed: 24, every: 4.1, guns: [[-38, -14], [4, -14]], shot: null, load: 'fire',
      brain(f, g, dt) {
        if (f.state === 'cruise') {
          cruise(f, f.home + Math.sin(g.t * 0.5) * 18, dt);
          if (f.hull < f.max * 0.36) next(f, 'drift'), (f.quiet = true), g.emit('warn', 'drift');
        } else {
          // Set alight by its own crew, it drifts in and blows up beside us.
          f.x -= (g.dodge > 0 ? -30 : 11.5) * dt;
          f.burn = 1;
          if (f.x < 86 + f.len / 2) (f.hull = 0), g.blast();
        }
      },
    },
    ghost: {
      name: '안개 유령선', hull: 205, sail: 50, crew: 48, len: 116, home: 260, speed: 20, every: 4.0, guns: [[-40, -14], [0, -14]], fog: true,
      brain(f, g, dt) {
        f.seen = Math.max(0, (f.seen || 0) - dt);
        if (f.t > 10) {
          f.t = 0;
          f.seen = 0;
          f.x = f.home = 222 + g.random() * 86;
          g.emit('vanish', f);
        }
      },
    },
    twin: {
      name: '쌍둥이 갈고리', hull: 140, sail: 34, crew: 34, len: 84, home: 226, speed: 24, every: 3.9, guns: [[-28, -13]],
      brain: (f, g, dt) => cruise(f, f.home + Math.sin(g.t * 0.45 + f.n * 3) * 12, dt),
    },
    sub: {
      name: '납가오리 잠수정', hull: 205, sail: 0, crew: 0, len: 92, home: 266, speed: 30, every: 3.4, guns: [[-40, -8]], low: true, state: 'under',
      brain(f, g, dt) {
        f.x += clamp(f.home + Math.sin(g.t * 0.5) * 26 - f.x, -26 * dt, 26 * dt);
        f.quiet = f.state !== 'up';
        const deep = f.state === 'up' ? 0 : 25;
        f.sunk = (f.sunk ?? 25) + clamp(deep - (f.sunk ?? 25), -16 * dt, 16 * dt);
        if (f.state === 'under') {
          // Two torpedoes, then it has to come up for air. A hit on the periscope brings it up at once.
          if (f.t > 2.6 && (f.fired || 0) < 2 && f.t > 2.6 + (f.fired || 0) * 4.2) {
            f.fired = (f.fired || 0) + 1;
            g.shots.push({ side: 1, kind: 'torp', x: f.x - f.len / 2, y: 13, vx: -52, vy: 0, t: 0, zone: 3 + Math.floor(g.random() * 3) });
            g.emit('torp', f);
          }
          if (f.t > 12.5 || f.hurt > 0) next(f, 'up'), (f.fired = 0), g.emit('rise', f);
        } else if (f.t > 11) next(f, 'under'), g.emit('dive', f);
      },
    },
    kraken: {
      name: '대왕 문어', hull: 330, sail: 0, crew: 0, len: 84, home: 226, speed: 20, every: 99, guns: [], beast: true, state: 'under',
      brain(f, g, dt) {
        const deep = { under: 26, up: 0, dizzy: -4 }[f.state];
        f.sunk = (f.sunk ?? 26) + clamp(deep - (f.sunk ?? 26), -30 * dt, 30 * dt);
        if (f.state === 'under') {
          if (f.t > 2.4 && !f.grabbed) {
            f.grabbed = true;
            const at = [[-58, 8], [66, -14], [-16, 70]][f.round++ % 3];
            for (const x of f.hull < f.max * 0.5 ? [...at, 30] : at) g.arms.push({ x, hp: 5, t: 0, crush: 4 });
            g.emit('grab');
          }
          // It lets go when every arm has been cut, or grows tired after a while.
          if (f.grabbed && !g.arms.length) next(f, 'dizzy'), g.emit('dizzy', f);
          else if (f.t > 17) next(f, 'up');
        } else {
          if (f.state === 'up' && f.t > 2 && !f.spat) (f.spat = true), g.spit(f), g.breach(3 + Math.floor(g.random() * 3));
          if (f.t > (f.state === 'dizzy' ? 9 : 6)) next(f, 'under'), (f.grabbed = f.spat = false);
        }
      },
    },
    flag: {
      name: '검은 기함', hull: 380, sail: 80, crew: 90, len: 150, home: 282, speed: 22, every: 3.4, guns: [[-54, -14], [-14, -14], [26, -14]], plated: true,
      brain(f, g, dt) {
        if (f.plated) {
          cruise(f, f.home, dt);
          if (f.guns.every((q) => q.gone)) {
            f.plated = false;
            for (const q of f.guns) (q.gone = false), (q.wait = 4 + q.n * 2.4);
            next(f, 'cruise');
            g.emit('phase', 2);
          }
        } else if (f.state === 'cruise') {
          cruise(f, f.home - 20, dt);
          if (f.t > 13 && f.sail > 0) next(f, 'warn'), g.emit('warn', 'ram');
          if (!f.last && f.hull < f.max * 0.45) (f.last = true), g.emit('phase', 3);
        } else if (f.state === 'warn') {
          cruise(f, f.home + 10, dt);
          if (f.t > 2.2) next(f, 'charge');
        } else if (f.state === 'charge') {
          f.x -= Math.min(90, 24 + f.t * 45) * dt;
          if (f.sail <= 0 || f.hurt >= 30 || g.dodge > 0) next(f, 'back'), g.emit('stopped', f);
          else if (f.x < 84 + f.len / 2) g.rammed(f, 1, f.last ? 3 : 2), next(f, 'back');
        } else {
          cruise(f, f.home, dt, 55);
          if (f.t > 4) next(f, 'cruise');
        }
      },
    },
  };

  // The voyage. A stop is a battle or a meeting on the way.
  const stops = [
    { foe: ['scout'], sea: 'dusk', wave: 2.2, wind: 0, at: [8, 74] },
    { foe: ['swift'], sea: 'dusk', wave: 2.8, wind: -5, boat: true, at: [19, 60] },
    { foe: ['ram'], sea: 'noon', wave: 3, wind: 6, boat: true, at: [30, 76] },
    { meet: 'raft', at: [38, 58] },
    { foe: ['torch'], sea: 'night', wave: 3, wind: 8, at: [46, 40] },
    { foe: ['ghost'], sea: 'fog', wave: 2.4, wind: -6, boat: true, at: [56, 58] },
    { foe: ['twin', 'twin'], sea: 'noon', wave: 4, wind: -10, at: [63, 78] },
    { meet: 'light', at: [70, 60] },
    { foe: ['sub'], sea: 'deep', wave: 3, wind: 7, boat: true, at: [73, 38] },
    { foe: ['kraken'], sea: 'storm', wave: 5, wind: 10, boat: true, at: [82, 24] },
    { foe: ['flag'], sea: 'dawn', wave: 3.4, wind: -6, at: [92, 40] },
  ];
  const BOATS = stops.filter((s) => s.boat).length;

  const api = { foes, stops, BOATS };
  if (typeof module === 'object') module.exports = api;
  else window.SeaFoes = api;
})();
