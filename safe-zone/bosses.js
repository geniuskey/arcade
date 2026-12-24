'use strict';
// The four guardians. None of them can be beaten by force: each has a light of its own,
// and has to be parted from it before the pulse comes.
(() => {
  const T = 16;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const bump = (w, b, wide, high) => {
    const me = w.robots[0];
    if (!me.out && Math.abs(me.x - b.x) < wide + me.w && me.y > b.y - high && me.y - me.h < b.y) w.hurt(me, 'boss', Math.sign(me.x - b.x) || 1);
  };
  // The pulse has reached a guardian.
  function struck(w, b) {
    if (w.lit(b)) return w.emit('kept', b);
    b.hp--;
    b.ache = 1.6;
    w.emit('bosshit', b);
    if (b.hp <= 0) w.finish('clear');
  }
  function shots(w, dt) {
    const me = w.robots[0];
    for (const s of w.shots) {
      s.t += dt;
      s.vy += (s.fall || 0) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (!me.out && Math.abs(s.x - me.x) < 7 && Math.abs(s.y - me.y + 9) < 10) w.hurt(me, 'shot', Math.sign(s.vx) || 1), (s.t = 99);
      if (w.rock(s.x, s.y)) s.t = 99;
    }
    w.shots = w.shots.filter((s) => s.t < 5);
  }

  // Charges until it hits a wall, which shakes the crystal off its back.
  function turtle(w) {
    const b = { kind: 'turtle', name: '돌거북', x: 20.5 * T, y: 11 * T, w: 19, h: 30, vx: 0, vy: 0, dir: -1, hp: 3, full: 3, state: 'walk', t: 0, stone: null, ache: 0 };
    b.ring = w.ring('T', b.x, b.y, 40);
    b.pulse = () => struck(w, b);
    b.update = (_, dt) => {
      const me = w.robots[0],
        p = w.pulse,
        rage = b.full - b.hp;
      b.t += dt;
      b.ache -= dt;
      // A spent crystal grows back.
      if (b.stone && b.stone.cells <= 0) {
        for (const r of w.robots) if (r.hand === b.stone) w.release(r);
        w.beacons = w.beacons.filter((q) => q !== b.stone);
        b.stone = null;
        w.emit('regrow', b);
      }
      if (b.state === 'walk') {
        const loose = b.stone && b.stone.state === 'set' && b.stone.y > b.y - 20 ? b.stone : null,
          goal = loose || me;
        if (Math.abs(goal.x - b.x) > 6) b.dir = Math.sign(goal.x - b.x);
        b.vx = b.dir * (loose ? 62 : 32 + rage * 7);
        if (loose && Math.abs(loose.x - b.x) < 16) {
          w.beacons = w.beacons.filter((q) => q !== loose);
          b.stone = null;
          w.emit('regrow', b);
        }
        if (b.t > 2.6 - rage * 0.35 && p.front === null) (b.state = 'huff'), (b.t = 0), (b.dir = Math.sign(me.x - b.x) || 1), w.emit('huff', b);
      } else if (b.state === 'huff') {
        b.vx = -b.dir * 8;
        if (b.t > 0.75) (b.state = 'charge'), (b.t = 0), w.emit('rush', b);
      } else if (b.state === 'charge') {
        b.vx = b.dir * (185 + rage * 28);
        if (b.wall) {
          b.state = 'daze';
          b.t = 0;
          b.vx = 0;
          w.emit('slam', b);
          if (!b.stone) {
            b.stone = w.beacon(b.x, b.y - 32, 1);
            Object.assign(b.stone, { vx: -b.dir * 95, vy: -230, rest: 0.3 });
            w.emit('pop', b.stone);
          }
        }
      } else {
        b.vx = 0;
        if (b.t > 2.3 - rage * 0.3) (b.state = 'walk'), (b.t = 0);
      }
      b.vy += 620 * dt;
      w.slide(b, dt);
      Object.assign(b.ring, { x: b.x, y: b.y - 18, on: !b.stone });
      if (b.state !== 'daze') bump(w, b, 17, 25);
    };
    return b;
  }

  // Carries its light on a chain. Two pulls of the hook and it lets go.
  function hawk(w) {
    const b = { kind: 'hawk', name: '폭풍매', x: 15 * T, y: 70, w: 15, h: 18, dir: 1, hp: 3, full: 3, state: 'fly', t: 0, a: 0, grip: 2, stone: null, ache: 0, sway: 0 };
    b.orb = { part: true, x: b.x, y: b.y + 24, h: 0 };
    b.ring = w.ring('T', b.x, b.y, 42);
    b.hooks = () => (b.stone ? [] : [b.orb]);
    b.hooked = () => {
      b.grip--;
      b.sway = 1;
      w.emit('tug', b.orb);
      if (b.grip > 0) return;
      b.stone = w.beacon(b.orb.x, b.orb.y + 6, 1);
      Object.assign(b.stone, { vx: 0, vy: 0, rest: 0.2 });
      w.emit('pop', b.stone);
      b.state = 'fly';
      b.t = 0;
    };
    b.pulse = () => struck(w, b);
    b.update = (_, dt) => {
      const me = w.robots[0],
        rage = b.full - b.hp,
        eta = w.pulse.front === null ? w.pulse.t : 0;
      b.t += dt;
      b.ache -= dt;
      b.sway *= Math.exp(-dt * 3);
      if (b.stone && b.stone.cells <= 0) {
        for (const r of w.robots) if (r.hand === b.stone) w.release(r);
        w.beacons = w.beacons.filter((q) => q !== b.stone);
        b.stone = null;
        b.grip = 2;
        w.emit('regrow', b);
      }
      let gx, gy, v = 4;
      if (b.state === 'fly') {
        b.a += dt * (0.85 + rage * 0.14);
        gx = 15 * T + Math.cos(b.a) * 172;
        gy = 62 + Math.sin(b.a * 2) * 20;
        if (b.t > 2.7 - rage * 0.35 && eta > 1.6) {
          b.t = 0;
          if (w.random() < 0.55) (b.state = 'mark'), (b.goal = { x: me.x, y: me.y - 8 }), w.emit('screech', b);
          else {
            for (const k of rage ? [-1, 0, 1] : [-0.6, 0.6]) w.shots.push({ kind: 'plume', x: b.x, y: b.y - 8, vx: k * 55 + clamp(me.x - b.x, -90, 90) * 0.5, vy: 10, fall: 55, t: 0 });
            w.emit('plumes', b);
          }
        }
      } else if (b.state === 'mark') {
        gx = b.x;
        gy = b.y - 14;
        v = 1.5;
        if (b.t < 0.3) b.goal = { x: me.x, y: me.y - 8 };
        if (b.t > 0.8) (b.state = 'dive'), (b.t = 0), w.emit('rush', b);
      } else {
        gx = b.goal.x;
        gy = b.goal.y;
        v = 6;
        if (b.t > 0.6) (b.state = 'fly'), (b.t = 0);
      }
      const ox = b.x;
      b.x += (gx - b.x) * Math.min(1, dt * v);
      b.y += (gy - b.y) * Math.min(1, dt * v);
      if (Math.abs(b.x - ox) > 0.1) b.dir = Math.sign(b.x - ox);
      Object.assign(b.orb, { x: b.x + Math.sin(b.t * 3) * 3 + Math.sin(b.t * 24) * b.sway * 7, y: b.y + 25 });
      Object.assign(b.ring, { x: b.orb.x, y: b.orb.y - 6, on: !b.stone });
      bump(w, b, 12, 15);
      shots(w, dt);
    };
    return b;
  }

  // Curls round one of three lights and flees to another when it goes out.
  function worm(w) {
    const homes = [[5, 12], [15, 9], [24, 12]].map(([x, y]) => ({ x: (x + 0.5) * T, y: y * T }));
    const cores = homes.map((h) => Object.assign(w.beacon(h.x, h.y), { state: 'set', still: true, home: h, gone: 0 }));
    const b = { kind: 'worm', name: '서리벌레', ...homes[2], w: 13, h: 34, dir: -1, hp: 3, full: 3, state: 'up', t: 0, load: 1.6, i: 2, ache: 0, up: 1, cores };
    const atHome = (c) => c.state === 'set' && Math.abs(c.x - c.home.x) < 6 && Math.abs(c.y - c.home.y) < 6;
    b.pulse = () => {
      struck(w, b);
      // Afterwards every light drifts home.
      for (const c of cores) if (!atHome(c)) c.gone = 99;
    };
    b.update = (_, dt) => {
      const me = w.robots[0],
        rage = b.full - b.hp,
        eta = w.pulse.front === null ? w.pulse.t : 0;
      b.t += dt;
      b.ache -= dt;
      for (const c of cores) {
        c.cells = 3;
        c.gone = atHome(c) ? 0 : c.gone + dt;
        if (c.gone > 9.5 && w.pulse.front === null && eta > 2.5) {
          for (const r of w.robots) if (r.hand === c) w.release(r);
          Object.assign(c, { ...c.home, vx: 0, vy: 0, state: 'set', ground: true, gone: 0 });
          w.emit('regrow', c);
        }
      }
      if (b.state === 'up') {
        b.up = Math.min(1, b.up + dt * 3);
        if (Math.abs(me.x - b.x) > 4) b.dir = Math.sign(me.x - b.x);
        const others = cores.map((c, i) => i).filter((i) => i !== b.i && atHome(cores[i]));
        // Too late to dig once the pulse is close
        if (eta > 1.25 && others.length && (!atHome(cores[b.i]) || b.t > 4.6 - rage * 0.7)) (b.state = 'down'), (b.t = 0), (b.next = others[Math.floor(w.random() * others.length)]), w.emit('dig', b);
        else if ((b.load -= dt) <= 0 && eta > 0.8) {
          b.load = 2.5 - rage * 0.35;
          const a = Math.atan2(me.y - 9 - (b.y - 26), me.x - b.x);
          for (const k of rage ? [-0.22, 0, 0.22] : [0]) w.shots.push({ kind: 'shard', x: b.x, y: b.y - 26, vx: Math.cos(a + k) * (96 + rage * 10), vy: Math.sin(a + k) * (96 + rage * 10), t: 0 });
          w.emit('spit', b);
        }
      } else {
        b.up = Math.max(0, b.up - dt * 3);
        if (b.t > 0.55) Object.assign(b, { ...homes[b.next], i: b.next, state: 'up', t: 0, load: 1 }), w.emit('rise', b);
      }
      if (b.up > 0.6) bump(w, b, 11, 28);
      shots(w, dt);
    };
    return b;
  }

  // The planet's heart makes the pulse. A beacon thrown into its mouth chokes it.
  function core(w) {
    const [hx, hy] = w.spec.heart;
    const b = { kind: 'core', name: '행성의 심장', x: hx * T, y: hy * T + 26, w: 26, h: 52, hp: 3, full: 3, t: 0, open: 0, ache: 0, haste: 1, wait: 0, hands: [] };
    for (const side of [-1, 1]) b.hands.push({ side, x: b.x + side * 90, y: 40, state: 'rest', t: side * 0.9 });
    const supply = () => {
      // on the side where it is wanted
      const x = (w.robots[0]?.x > b.x ? 26 : 5) * T;
      w.emit('fall', w.beacon(x, -16));
    };
    supply();
    b.pulse = () => {};
    b.update = (_, dt) => {
      const me = w.robots[0],
        rage = b.full - b.hp,
        p = w.pulse,
        mid = { x: b.x, y: b.y - 26 };
      b.t += dt;
      b.ache -= dt;
      b.open = clamp(b.open + (p.front === null && p.t < 3.6 && !p.off ? 4 : -5) * dt, 0, 1);
      for (const q of w.beacons) {
        if (q.state !== 'air' || Math.hypot(q.x - mid.x, q.y - 6 - mid.y) > 31) continue;
        if (b.open > 0.5) {
          w.beacons = w.beacons.filter((o) => o !== q);
          p.off = true;
          b.hp--;
          b.ache = 1.8;
          b.wait = 2.4;
          b.haste = 1 - (b.full - b.hp) * 0.07;
          w.emit('gulp', b);
          w.emit('bosshit', b);
          if (b.hp <= 0) return w.finish('clear');
        } else if (Math.hypot(q.x - mid.x, q.y - 6 - mid.y) < 26) {
          // the closed shell throws it back
          q.vx = Math.sign(q.x - mid.x || 1) * 110;
          q.vy = -80;
          w.emit('clank', q);
        }
        break;
      }
      if (b.wait > 0 && (b.wait -= dt) <= 0) supply();
      if (Math.hypot(me.x - mid.x, me.y - 9 - mid.y) < 34 && !me.out) w.hurt(me, 'boss', Math.sign(me.x - mid.x) || 1);
      for (const h of b.hands) {
        h.t += dt;
        if (h.state === 'rest') {
          h.x += (b.x + h.side * (70 + Math.sin(b.t) * 14) - h.x) * Math.min(1, dt * 3);
          h.y += (52 + Math.sin(b.t * 1.7 + h.side) * 8 - h.y) * Math.min(1, dt * 3);
          if (h.t > 3.8 - rage * 0.4 && (me.x - b.x) * h.side > -20 && b.ache <= 0 && p.front === null && p.t > 2.5) (h.state = 'hunt'), (h.t = 0);
        } else if (h.state === 'hunt') {
          h.x += clamp(me.x - h.x, -170 * dt, 170 * dt);
          h.y += (Math.max(16, me.y - 92) - h.y) * Math.min(1, dt * 5);
          if (h.t > 0.95) (h.state = 'hold'), (h.t = 0), w.emit('huff', h);
        } else if (h.state === 'hold') {
          if (h.t > 0.6) (h.state = 'slam'), (h.t = 0), (h.v = 80);
        } else if (h.state === 'slam') {
          h.v += 1500 * dt;
          h.y += h.v * dt;
          if (!me.out && Math.abs(me.x - h.x) < 17 && me.y > h.y - 12 && me.y - me.h < h.y + 10) w.hurt(me, 'boss', Math.sign(me.x - h.x) || 1);
          if (w.at(Math.floor(h.x / T), Math.floor((h.y + 11) / T)) || h.y > w.lava) (h.state = 'stuck'), (h.t = 0), w.emit('slam', h);
        } else if (h.t > 0.9) (h.state = 'rest'), (h.t = 0);
      }
    };
    return b;
  }

  const api = { turtle, hawk, worm, core };
  if (typeof module !== 'undefined') module.exports = api;
  else window.SafeBosses = api;
})();
