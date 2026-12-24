'use strict';
// A fast little band, played note by note, and every sound of the flight.
(() => {
  let ctx, master, music, noise, roar;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Each song: chords of the bar (semitones above the root), a melody of 32 eighths and its speed.
  const _ = null;
  const songs = [
    { bpm: 150, root: 57, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [3, 10, 15, 19], [-2, 5, 10, 14]], lead: [24, _, 22, 24, _, 19, _, 15, 20, _, 19, 20, _, 15, _, 12, 22, _, 19, 22, _, 27, _, 26, 22, _, 26, _, 22, 21, 22, _] },
    { bpm: 138, root: 52, chords: [[0, 7, 10, 15], [5, 8, 12, 17], [3, 7, 10, 15], [-2, 2, 7, 10]], lead: [19, _, _, 22, _, 24, _, _, 20, _, 24, _, 27, _, 24, _, 22, _, 19, _, 15, _, 19, 22, 17, _, _, 14, _, 17, 19, _] },
    { bpm: 156, root: 50, chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [-5, 2, 7, 11]], lead: [24, 24, _, 24, 27, _, 26, 24, _, 19, _, 22, 24, _, _, _, 20, 20, _, 24, 27, _, 24, 20, 23, _, 19, _, 26, 23, 19, _] },
    { bpm: 160, root: 59, chords: [[0, 7, 12, 16], [-5, 2, 7, 11], [-3, 4, 9, 12], [-7, 0, 5, 9]], lead: [19, _, 24, _, 23, 24, _, 28, 26, _, 23, _, 19, _, 14, _, 16, _, 21, _, 24, 23, _, 21, 17, _, 21, _, 24, 26, 28, _] },
    { bpm: 166, root: 54, chords: [[0, 7, 12, 15], [-2, 5, 10, 14], [-4, 3, 8, 12], [-5, 2, 7, 11]], lead: [27, _, 24, 27, _, 24, 19, _, 26, _, 22, 26, _, 22, 17, _, 24, _, 20, 24, _, 27, 32, _, 31, _, 27, 26, 23, _, 19, _] },
    // bosses
    { bpm: 172, root: 49, chords: [[0, 7, 12, 15], [1, 8, 13, 16], [0, 7, 12, 15], [-2, 6, 10, 13]], lead: [24, _, 24, 25, _, 24, _, 19, 25, _, 28, _, 25, 24, 25, _, 24, _, 27, 31, _, 27, 24, _, 22, 25, _, 30, 28, _, 25, _] },
    { bpm: 178, root: 47, chords: [[0, 7, 12, 15], [-4, 3, 8, 11], [1, 8, 13, 17], [-1, 6, 11, 14]], lead: [31, _, 27, 24, 31, _, 27, 24, 32, _, 27, 23, 32, _, 30, 27, 32, _, 29, 25, 32, 34, 32, 29, 35, _, 30, 26, 35, 34, 30, _] },
  ];

  function wake() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = hush() ? 0 : 0.8;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      music = ctx.createGain();
      music.gain.value = 0;
      // A little echo gives the band its space.
      const echo = ctx.createDelay(1),
        back = ctx.createGain();
      echo.delayTime.value = 0.31;
      back.gain.value = 0.32;
      music.connect(master);
      music.connect(echo).connect(back).connect(echo);
      back.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(),
        f = ctx.createBiquadFilter();
      s.buffer = noise;
      s.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 160;
      roar = ctx.createGain();
      roar.gain.value = 0;
      s.connect(f).connect(roar).connect(master);
      s.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to = master) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.006);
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

  // ---------- the band ----------
  let song = null,
    beat = 0,
    next = 0;
  function band() {
    if (!ctx || !song) return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32,
          bar = song.chords[i >> 3],
          round = Math.floor(beat / 32);
        // bass, a walking arpeggio, then the tune from the second round on
        if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) voice(hz(song.root + bar[0] - 24), next, step * 1.7, 0.2, 'triangle', music);
        voice(hz(song.root + bar[[0, 2, 1, 3][i % 4]] + (i % 8 > 3 ? 12 : 0)), next, 0.22, 0.034, 'square', music);
        if (round % 4 && song.lead[i] !== null) voice(hz(song.root + song.lead[i]), next, 0.42, 0.075, 'triangle', music), voice(hz(song.root + song.lead[i] + 12), next, 0.2, 0.014, 'square', music);
        if (i % 4 === 0) voice(140, next, 0.12, 0.26, 'sine', music, 44);
        if (i % 8 === 4) rush(1700, next, 0.1, 0.09, 'bandpass', music);
        if (i % 2) rush(8000, next, 0.03, 0.035, 'highpass', music);
      }
      beat++;
      next += step;
    }
  }

  // Many small sounds at once would only be noise, so each kind waits its turn.
  const last = {};
  const seldom = (name, gap, f) => {
    if (!ctx || ctx.currentTime - (last[name] ?? -9) < gap) return;
    last[name] = ctx.currentTime;
    f();
  };
  let grazed = 0;
  const play = {
    gun: () => seldom('gun', 0.2, () => tone(880, 0.05, 0.016, { type: 'square', to: 300 })),
    laser: () => tone(1500, 0.2, 0.05, { type: 'sawtooth', to: 260 }),
    fire: () => seldom('fire', 0.12, () => tone(300, 0.08, 0.03, { type: 'triangle', to: 190 })),
    // Grazing runs up a scale; stop, and it starts again from the bottom.
    graze: () =>
      seldom('graze', 0.05, () => {
        if (ctx.currentTime - (last.run ?? -9) > 1) grazed = 0;
        last.run = ctx.currentTime;
        tone(hz(76 + [0, 3, 5, 7, 10][grazed % 5] + 12 * Math.min(2, Math.floor(grazed / 5))), 0.09, 0.05, { type: 'triangle' });
        grazed++;
      }),
    eat: () => seldom('eat', 0.04, () => tone(700 + Math.random() * 700, 0.06, 0.03, { type: 'square' })),
    kill(f) {
      seldom('kill', 0.05, () => {
        hiss(f.r > 10 ? 500 : 1100, f.r > 10 ? 0.35 : 0.16, 0.36, { q: 0.6 });
        tone(260, 0.14, 0.09, { type: 'square', to: 60 });
      });
    },
    block: () => seldom('block', 0.09, () => tone(1900, 0.04, 0.025, { type: 'square' })),
    full: () => chord([79, 84, 88], 0.05, 0.3, 0.07),
    burn() {
      hiss(700, 1.1, 0.55, { q: 0.5 });
      tone(110, 0.9, 0.2, { type: 'sawtooth', to: 620 });
    },
    burnt: () => hiss(400, 0.35, 0.2, { q: 0.6 }),
    hurt() {
      tone(240, 0.45, 0.24, { type: 'sawtooth', to: 48 });
      hiss(500, 0.4, 0.55);
    },
    warn: () => seldom('warn', 0.1, () => (tone(1250, 0.07, 0.045, { type: 'square' }), tone(1250, 0.07, 0.045, { type: 'square', wait: 0.14 }))),
    beam() {
      tone(900, 0.45, 0.1, { type: 'sawtooth', to: 120 });
      hiss(2600, 0.4, 0.2);
    },
    bolt() {
      hiss(3200, 0.12, 0.4, { type: 'highpass' });
      hiss(150, 0.8, 0.8, { type: 'lowpass', wait: 0.03 });
    },
    boss() {
      for (let i = 0; i < 3; i++) tone(196, 0.28, 0.11, { type: 'sawtooth', wait: i * 0.42 }), tone(139, 0.28, 0.11, { type: 'sawtooth', wait: 0.2 + i * 0.42 });
    },
    part() {
      hiss(300, 0.6, 0.8, { type: 'lowpass' });
      tone(320, 0.5, 0.18, { type: 'sawtooth', to: 40 });
    },
    fall() {
      for (let i = 0; i < 7; i++) hiss(180 + i * 60, 0.5, 0.7, { wait: i * 0.23, type: 'lowpass' });
      tone(420, 1.8, 0.16, { type: 'sawtooth', to: 30 });
    },
    open: () => hiss(3000, 0.4, 0.3, { type: 'highpass' }),
    core: () => chord([69, 73, 76, 81, 85, 88], 0.08, 1.2, 0.09),
    pick: () => chord([64, 71, 76], 0.06, 0.4, 0.09),
    over: () => (chord([64, 60, 57, 52], 0.14, 0.7, 0.13, 0.1), tone(300, 1.1, 0.12, { to: 50 })),
    clear: () => chord([69, 73, 76, 81, 76, 81, 85], 0.1, 0.9, 0.1),
    home() {
      chord([57, 64, 69, 73, 71, 76, 81, 80, 85], 0.22, 1.6, 0.09);
      chord([33, 40], 0.9, 2.4, 0.16);
    },
  };
  window.NebulaSound = {
    wake,
    play,
    song(i) {
      if (song === songs[i]) return;
      song = songs[i];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (ctx) for (const n of [music, roar]) n.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
    // Called every frame during play.
    tick(danger) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      music.gain.setTargetAtTime(0.62, now, 0.3);
      roar.gain.setTargetAtTime(danger ** 1.4 * 1.3, now, 0.12);
      band();
    },
  };
})();
