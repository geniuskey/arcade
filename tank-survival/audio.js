'use strict';
// A marching machine band, one song for each part of the city, and every sound of the battle.
(() => {
  let ctx, master, music, noise, engine, motor;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // riff: 16 sixteenths of bass; chords: root shift of each bar; lead: 32 eighths; hat pattern by tempo
  const songs = [
    { bpm: 112, root: 40, riff: [0, _, 0, 0, _, 0, _, 3, 5, _, 5, _, 3, _, 0, _], shift: [0, 0, 5, 3], lead: [12, _, 15, _, 17, _, 19, 17, 15, _, 12, _, 10, _, 12, _, 17, _, 19, _, 22, _, 19, 17, 15, _, 17, 15, 12, _, _, _] },
    { bpm: 126, root: 38, riff: [0, 0, _, 0, _, 0, 1, _, 0, 0, _, 0, _, 6, 5, _], shift: [0, 1, 0, -2], lead: [12, _, _, 13, 12, _, 8, _, 12, _, 15, _, 18, 17, _, _, 12, _, _, 13, 12, _, 20, _, 18, _, 17, _, 13, 12, _, _] },
    { bpm: 104, root: 36, riff: [0, _, _, 0, 7, _, 0, _, 8, _, _, 7, _, 3, 2, _], shift: [0, -4, 0, -5], lead: [19, _, _, _, 20, _, 19, _, 15, _, _, _, 14, _, 12, _, 19, _, _, _, 22, _, 20, 19, 23, _, _, _, 19, _, _, _] },
    { bpm: 144, root: 40, riff: [0, _, 0, 12, 0, _, 0, 10, 0, _, 0, 7, 6, 5, 3, 1], shift: [0, 0, 1, -2], lead: [24, _, 24, 27, 24, _, 22, _, 24, _, 19, _, 18, _, 19, _, 25, _, 25, 29, 25, _, 24, _, 22, _, 26, _, 29, 26, 22, _] }, // bosses
    { bpm: 84, root: 45, riff: [0, _, _, _, 7, _, _, _, 12, _, _, _, 7, _, _, _], shift: [0, -4, 3, -2], lead: [12, _, _, 15, _, _, 19, _, 17, _, _, 15, _, _, _, _, 15, _, _, 19, _, _, 22, _, 19, _, 17, _, _, _, _, _], soft: true }, // the map
  ];

  function wake() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = hush() ? 0 : 0.75;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      music = ctx.createGain();
      music.gain.value = 0;
      music.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // the engine: two detuned saws through a low filter
      engine = ctx.createGain();
      engine.gain.value = 0;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 220;
      motor = [0, 1].map((k) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = 42 + k * 0.8;
        o.connect(f);
        o.start();
        return o;
      });
      f.connect(engine).connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(to);
    return g;
  }
  function voice(f, at, length, level, type, to, glide = f) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (glide !== f) o.frequency.exponentialRampToValueAtTime(glide, at + length);
    o.connect(out(level, at, length, to));
    o.start(at);
    o.stop(at + length);
  }
  function rush(f, at, length, level, type, to, q = 1) {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter();
    s.buffer = noise;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    s.connect(b).connect(out(level, at, length, to));
    s.start(at, Math.random());
    s.stop(at + length);
  }
  const tone = (f, length, level, { type = 'sine', to = f, wait = 0 } = {}) => ctx && !hush() && voice(f, ctx.currentTime + wait, length, level, type, master, to);
  const hiss = (f, length, level, { q = 1, wait = 0, type = 'bandpass' } = {}) => ctx && !hush() && rush(f, ctx.currentTime + wait, length, level, type, master, q);
  const chord = (notes, gap, length, level, wait = 0) => notes.forEach((n, i) => tone(hz(n), length, level, { type: 'triangle', wait: wait + i * gap }));

  let song = null,
    beat = 0,
    next = 0;
  function band() {
    if (!ctx || !song) return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 15 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 16,
          bar = Math.floor(beat / 16),
          up = song.shift[bar % 4],
          loud = bar % 16 >= 4;
        const low = song.riff[i];
        if (low !== null) voice(hz(song.root + low + up), next, step * (song.soft ? 5 : 1.7), song.soft ? 0.12 : 0.13, song.soft ? 'triangle' : 'sawtooth', music), voice(hz(song.root + low + up - 12), next, step * 2, 0.16, 'triangle', music);
        if (i % 2 === 0) {
          const n = song.lead[(bar % 2) * 8 + i / 2 + (Math.floor(bar / 2) % 2) * 16];
          if (n !== null && (loud || song.soft)) voice(hz(song.root + 24 + n + (song.soft ? 0 : 0)), next, step * 3.4, song.soft ? 0.07 : 0.045, song.soft ? 'triangle' : 'square', music);
        }
        if (!song.soft) {
          if (i % 8 === 0 || i === 10) voice(150, next, 0.12, 0.34, 'sine', music, 42);
          if (i % 8 === 4) rush(1500, next, 0.13, 0.2, 'bandpass', music, 0.7), voice(220, next, 0.07, 0.1, 'triangle', music, 120);
          if (i % 2 === 0 || (loud && i % 4 === 3)) rush(8500, next, 0.03, 0.05, 'highpass', music);
          if (i === 14 && bar % 2) rush(900, next, 0.09, 0.14, 'bandpass', music, 4); // a hammer on iron
        }
      }
      beat++;
      next += step;
    }
  }

  let quietUntil = 0; // many enemies firing at once must not drown the rest
  const play = {
    fire() {
      tone(170, 0.16, 0.34, { type: 'triangle', to: 46 });
      hiss(900, 0.11, 0.4, { type: 'lowpass' });
      hiss(2600, 0.05, 0.16);
    },
    foefire() {
      if (!ctx || ctx.currentTime < quietUntil) return;
      quietUntil = ctx.currentTime + 0.05;
      tone(250, 0.1, 0.1, { type: 'square', to: 80 });
      hiss(1300, 0.06, 0.14);
    },
    pew() {
      tone(900, 0.07, 0.035, { type: 'square', to: 420 });
    },
    bounce(s) {
      tone(1500 + (s.turned || 1) * 260, 0.13, 0.09, { type: 'triangle', to: 2400 });
      hiss(5200, 0.04, 0.12, { q: 5 });
    },
    chip() {
      hiss(700, 0.07, 0.2, { type: 'lowpass' });
    },
    hit(d) {
      if (d.spot === 'front') tone(1900, 0.1, 0.08, { type: 'square', to: 1500 }), hiss(4200, 0.07, 0.2, { q: 6 });
      else hiss(d.spot === 'rear' ? 500 : 1100, 0.1, 0.36), tone(d.spot === 'rear' ? 420 : 260, 0.1, 0.14, { type: 'square', to: 90 });
    },
    break() {
      for (let i = 0; i < 3; i++) hiss(300 + i * 160, 0.13, 0.36, { wait: i * 0.045, type: 'lowpass' });
    },
    boom(d) {
      const k = Math.min(1, d.r / 40);
      tone(110, 0.35 + k * 0.3, 0.3 + k * 0.2, { to: 30 });
      hiss(420, 0.3 + k * 0.35, 0.5 + k * 0.3, { type: 'lowpass' });
    },
    raise() {
      tone(330, 0.16, 0.08, { to: 760 });
    },
    reflect() {
      chord([84, 91, 96], 0.025, 0.4, 0.1);
      hiss(3600, 0.14, 0.3, { q: 3 });
    },
    block() {
      tone(520, 0.12, 0.13, { type: 'triangle', to: 300 });
    },
    crack() {
      for (let i = 0; i < 6; i++) tone(1800 - i * 210, 0.09, 0.07, { type: 'square', wait: i * 0.035 });
      hiss(5000, 0.35, 0.25, { type: 'highpass' });
    },
    plate() {
      tone(700, 0.16, 0.12, { type: 'square', to: 1100 });
    },
    shock() {
      hiss(700, 0.4, 0.4, { q: 0.6 });
    },
    arc() {
      hiss(5200, 0.09, 0.22, { type: 'highpass' });
      tone(1300, 0.08, 0.06, { type: 'sawtooth', to: 260 });
    },
    aim() {
      tone(1050, 0.06, 0.03, { type: 'square' });
    },
    hurt(d) {
      if (d > 3) tone(160, 0.26, 0.2, { type: 'sawtooth', to: 52 }), hiss(380, 0.2, 0.36);
    },
    beacon() {
      tone(660, 0.1, 0.035, { type: 'triangle' });
      tone(520, 0.12, 0.035, { type: 'triangle', wait: 0.12 });
    },
    scrap() {
      tone(hz(88 + Math.floor(Math.random() * 3) * 2), 0.1, 0.05, { type: 'triangle' });
    },
    kit() {
      chord([72, 76, 79], 0.05, 0.3, 0.08);
    },
    charge() {
      tone(90, 0.7, 0.24, { type: 'sawtooth', to: 260 });
    },
    stun() {
      hiss(200, 0.6, 0.9, { type: 'lowpass' });
      tone(300, 0.5, 0.14, { type: 'square', to: 80 });
    },
    ram() {
      tone(120, 0.2, 0.36, { to: 40 });
      hiss(600, 0.15, 0.4);
    },
    mine() {
      tone(420, 0.06, 0.05, { type: 'square' });
    },
    truckdown() {
      chord([60, 56, 51], 0.12, 0.5, 0.12);
    },
    over() {
      chord([52, 47, 43, 40], 0.17, 0.9, 0.15, 0.2);
    },
    clear() {
      chord([64, 67, 71, 76, 79], 0.08, 0.7, 0.1);
    },
    mount() {
      hiss(2600, 0.06, 0.3, { q: 5 });
      hiss(2200, 0.06, 0.3, { q: 5, wait: 0.11 });
      chord([67, 71, 76], 0.06, 0.4, 0.08, 0.2);
    },
    pick() {
      tone(hz(76), 0.08, 0.05, { type: 'square' });
    },
    home() {
      chord([52, 59, 64, 68, 71, 76, 80, 83], 0.2, 1.7, 0.1);
      chord([28, 35], 0.8, 2.6, 0.18);
    },
  };
  window.TankSound = {
    wake,
    play,
    song(i) {
      if (song === songs[i]) return;
      song = songs[i];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (ctx) for (const n of [music, engine]) n.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    },
    // Called every frame. speed 0..1 of the player's tank, or null when there is none.
    tick(speed) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.75, now, 0.05);
      music.gain.setTargetAtTime(speed === null ? 0.5 : 0.6, now, 0.3);
      engine.gain.setTargetAtTime(speed === null ? 0 : 0.045 + speed * 0.06, now, 0.1);
      motor.forEach((o, k) => o.frequency.setTargetAtTime((40 + (speed || 0) * 34) * (1 + k * 0.02), now, 0.12));
      band();
    },
  };
})();
