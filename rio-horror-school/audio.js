'use strict';
// All sound is synthesised. Ghosts are placed left or right of the listener.
(() => {
  let ctx, master, noise, bed, breath, breathPan;
  const hush = () => ArcadePlay.muted;

  function wake() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = hush() ? 0 : 0.8;
      const press = ctx.createDynamicsCompressor();
      master.connect(press).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // The building: a low hum and wind under the doors.
      bed = ctx.createGain();
      bed.gain.value = 0;
      bed.connect(master);
      for (const [hz, level] of [[55, 0.05], [58.3, 0.04], [82, 0.018]]) {
        const o = ctx.createOscillator(),
          g = ctx.createGain();
        o.frequency.value = hz;
        o.type = 'triangle';
        g.gain.value = level;
        o.connect(g).connect(bed);
        o.start();
      }
      loop(260, 0.6, 0.05).connect(bed);
      // Dragging hair and cloth: heard only while Yuri is moving.
      breath = ctx.createGain();
      breath.gain.value = 0;
      breathPan = ctx.createStereoPanner();
      loop(900, 3, 1).connect(breath).connect(breathPan).connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function loop(hz, q, level) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = 'bandpass';
    f.frequency.value = hz;
    f.Q.value = q;
    g.gain.value = level;
    s.connect(f).connect(g);
    s.start();
    return g;
  }
  function out(level, pan, at, length) {
    const g = ctx.createGain(),
      p = ctx.createStereoPanner();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    p.pan.value = pan;
    g.connect(p).connect(master);
    return g;
  }
  function tone(hz, length, level, { type = 'sine', to = hz, pan = 0, wait = 0 } = {}) {
    if (!ctx || hush()) return;
    const at = ctx.currentTime + wait,
      o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(out(level, pan, at, length));
    o.start(at);
    o.stop(at + length);
  }
  function hiss(hz, length, level, { q = 1, pan = 0, wait = 0, type = 'bandpass' } = {}) {
    if (!ctx || hush()) return;
    const at = ctx.currentTime + wait,
      s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    s.buffer = noise;
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    s.connect(f).connect(out(level, pan, at, length));
    s.start(at, Math.random());
    s.stop(at + length);
  }

  const lullaby = [659, 523, 587, 392, 523, 587, 659, 494];
  let note = 0,
    nextGhost = 0,
    nextBeat = 0;

  const play = {
    step(run) {
      hiss(run ? 190 : 140, 0.11, run ? 0.5 : 0.2, { type: 'lowpass' });
      if (run) hiss(1300, 0.04, 0.05);
    },
    door(pan, level) {
      hiss(420, 0.4, 0.28 * level, { q: 3, pan });
      tone(95, 0.3, 0.12 * level, { type: 'sawtooth', to: 70, pan });
      hiss(150, 0.12, 0.4 * level, { pan, wait: 0.32 });
    },
    light() {
      hiss(2600, 0.03, 0.22, { q: 2 });
    },
    hide() {
      hiss(520, 0.25, 0.25, { q: 4 });
      hiss(170, 0.12, 0.5, { wait: 0.22 });
      hiss(1000, 0.7, 0.07, { wait: 0.6 });
    },
    unhide() {
      hiss(480, 0.3, 0.22, { q: 4 });
    },
    item(n) {
      [523, 659, 784].slice(0, n).forEach((hz, i) => tone(hz, 0.35, 0.11, { type: 'triangle', wait: i * 0.08 }));
      tone(1046, 0.5, 0.05, { wait: n * 0.08 });
    },
    unlock() {
      hiss(300, 0.5, 0.4, { wait: 0.35 });
      [196, 262, 330, 392].forEach((hz, i) => tone(hz, 0.7, 0.09, { type: 'triangle', wait: 0.35 + i * 0.11 }));
    },
    locked() {
      for (const wait of [0, 0.11]) hiss(700, 0.06, 0.25, { q: 6, wait });
    },
    diary() {
      hiss(3200, 0.22, 0.08);
      [440, 523, 659].forEach((hz, i) => tone(hz, 1.2, 0.05, { wait: 0.1 + i * 0.22 }));
    },
    tired() {
      for (const wait of [0, 0.5, 1]) hiss(1100, 0.35, 0.09, { wait });
    },
    throw() {
      hiss(900, 0.16, 0.12);
    },
    bounce(pan, level) {
      tone(330, 0.1, 0.2 * level, { type: 'triangle', to: 210, pan });
      hiss(1800, 0.05, 0.12 * level, { pan });
    },
    spot(pan, kind) {
      if (kind === 'child') [880, 1046, 988, 1174].forEach((hz, i) => tone(hz, 0.13, 0.07, { pan, wait: i * 0.09 }));
      else {
        tone(130, 0.5, 0.22, { type: 'sawtooth', to: 85, pan });
        for (let i = 0; i < 5; i++) hiss(4200 + i * 300, 0.07, 0.1, { q: 9, pan, wait: i * 0.05 });
      }
    },
    breath() {
      hiss(1500, 0.8, 0.26, { q: 1.6 });
      tone(62, 0.9, 0.25);
    },
    face() {
      tone(740, 0.5, 0.09, { type: 'sawtooth', to: 700 });
      tone(784, 0.5, 0.09, { type: 'sawtooth', to: 760 });
      tone(70, 0.6, 0.3, { to: 40 });
    },
    blink() {
      hiss(3000, 0.05, 0.2);
      hiss(2400, 0.09, 0.16, { wait: 0.4 });
    },
    finale() {
      for (let i = 0; i < 4; i++) {
        tone(466, 0.42, 0.09, { type: 'square', to: 622, wait: i * 0.9 });
        tone(622, 0.42, 0.09, { type: 'square', to: 466, wait: i * 0.9 + 0.45 });
      }
      tone(50, 2.5, 0.4, { to: 34 });
    },
    scream() {
      hiss(1900, 0.95, 0.5, { q: 0.7 });
      for (const hz of [620, 877, 1171]) tone(hz, 0.95, 0.12, { type: 'sawtooth', to: hz * 1.5 });
      tone(60, 0.8, 0.5, { to: 30 });
    },
    clear() {
      [262, 330, 392, 523].forEach((hz, i) => tone(hz, 0.7, 0.08, { type: 'triangle', wait: i * 0.13 }));
    },
    home() {
      [392, 523, 659, 587, 523, 659, 784, 1046].forEach((hz, i) =>
        tone(hz, 1.5, 0.08, { type: 'triangle', wait: i * 0.32 }),
      );
    },
  };

  window.RioSound = {
    wake,
    play,
    quiet() {
      if (!ctx) return;
      bed.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      breath.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    // Called every frame during play.
    ambience(game, t, place) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      bed.gain.setTargetAtTime(1 + game.danger, now, 0.4);
      const yuri = game.ghosts.find((g) => g.kind === 'yuri');
      if (yuri) {
        const { pan, level } = place(yuri);
        breath.gain.setTargetAtTime(yuri.moved ? 0.3 * level : 0, now, 0.06);
        breathPan.pan.setTargetAtTime(pan, now, 0.05);
      } else breath.gain.setTargetAtTime(0, now, 0.05);
      const other = game.ghosts.find((g) => g.kind !== 'yuri');
      if (t > nextGhost) {
        nextGhost = t + (!other ? 1 : other.kind === 'child' ? 0.42 : other.mode === 'hunt' ? 0.33 : 0.72);
        if (other) {
          const { pan, level } = place(other);
          if (other.kind === 'child') tone(lullaby[note++ % 8] * (other.mode === 'hunt' ? 1.06 : 1), 0.8, 0.13 * level, { pan });
          else if (other.moved) {
            hiss(120, 0.16, 0.7 * level, { type: 'lowpass', pan });
            hiss(5200, 0.06, 0.12 * level, { q: 8, pan, wait: 0.1 });
            hiss(6400, 0.05, 0.09 * level, { q: 8, pan, wait: 0.17 });
          }
        }
      }
      if (game.danger > 0.25 && t > nextBeat) {
        nextBeat = t + 1.05 - game.danger * 0.6;
        tone(58, 0.14, 0.45 * game.danger, { to: 40 });
        tone(52, 0.14, 0.34 * game.danger, { to: 38, wait: 0.16 });
      }
    },
    restart() {
      nextGhost = nextBeat = 0;
    },
  };
})();
