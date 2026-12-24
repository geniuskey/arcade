'use strict';
// A small space band, played note by note, and every sound of the voyage.
(() => {
  let ctx, master, music, noise, roar;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Each song: chords of the bar (semitones above the root), a melody of 32 eighths and its speed.
  const _ = null;
  const songs = [
    { bpm: 116, root: 60, chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], lead: [16, _, 19, _, 23, _, 19, 16, 21, _, 19, _, 16, _, _, _, 17, _, 21, _, 24, _, 21, 17, 19, _, 23, _, 21, 19, _, _] },
    { bpm: 126, root: 57, chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [-2, 2, 5, 10], [-5, -1, 2, 7]], lead: [12, _, 12, 15, _, 14, 12, _, 8, _, 12, _, 15, _, 17, _, 14, _, 14, 17, _, 15, 14, _, 11, _, 14, _, 19, 17, 14, _] },
    { bpm: 120, root: 62, chords: [[0, 3, 7, 10], [5, 9, 12, 15], [0, 3, 7, 10], [-2, 2, 5, 9]], lead: [12, 15, 19, _, 22, _, 19, _, 17, 21, 24, _, 21, _, _, _, 12, 15, 19, _, 22, _, 24, _, 21, _, 17, 14, 17, _, _, _] },
    { bpm: 96, root: 64, chords: [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 9, 12], [-5, 2, 11, 14]], lead: [19, _, _, 16, _, _, 23, _, 21, _, _, 16, _, _, _, _, 21, _, _, 16, _, _, 24, _, 23, _, _, 18, _, _, _, _] },
    { bpm: 108, root: 58, chords: [[0, 3, 7, 14], [-4, 3, 7, 12], [-7, 0, 5, 8], [-5, -1, 2, 5]], lead: [19, _, 15, _, 14, 15, _, _, 19, _, 20, _, 19, 15, _, _, 17, _, 20, _, 24, 20, _, _, 19, _, 17, _, 14, _, 11, _] },
    { bpm: 142, root: 52, chords: [[0, 7, 12, 15], [0, 7, 12, 15], [1, 8, 13, 17], [-2, 5, 10, 14]], lead: [24, _, 24, 27, _, 24, _, 19, 24, _, 27, _, 30, 27, 24, _, 25, _, 25, 29, _, 25, _, 20, 22, _, 26, _, 29, 26, 22, _] },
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
        if (i % 8 === 0) voice(130, next, 0.13, 0.26, 'sine', music, 46);
        if (i % 8 === 4) rush(1700, next, 0.1, 0.09, 'bandpass', music);
        if (i % 2) rush(8000, next, 0.03, 0.035, 'highpass', music);
      }
      beat++;
      next += step;
    }
  }

  const play = {
    jump() {
      tone(300, 0.16, 0.09, { type: 'triangle', to: 620 });
    },
    jet() {
      hiss(1500, 0.28, 0.3, { q: 0.6 });
      tone(180, 0.24, 0.1, { type: 'sawtooth', to: 520 });
    },
    land() {
      tone(150, 0.09, 0.14, { to: 70 });
      hiss(500, 0.05, 0.14, { type: 'lowpass' });
    },
    dust(n) {
      tone(hz(84 + [0, 2, 4, 7, 9][n % 5]), 0.13, 0.04, { type: 'triangle' });
    },
    star(n) {
      chord([72, 76, 79, 84].map((k) => k + n * 2), 0.07, 0.6, 0.1);
      hiss(6000, 0.5, 0.05, { type: 'highpass' });
    },
    gem() {
      chord([69, 73, 76, 81, 85, 88], 0.08, 1.2, 0.09);
      hiss(6000, 0.8, 0.06, { type: 'highpass' });
    },
    heart() {
      chord([72, 76, 79], 0.07, 0.4, 0.09);
    },
    awake() {
      chord([60, 67, 72, 76, 79, 84, 88], 0.09, 1.1, 0.09, 0.35);
    },
    stomp() {
      tone(420, 0.14, 0.16, { type: 'square', to: 110 });
      hiss(900, 0.08, 0.3);
    },
    hurt() {
      tone(210, 0.34, 0.2, { type: 'sawtooth', to: 58 });
      hiss(420, 0.22, 0.4);
    },
    back() {
      chord([67, 74], 0.08, 0.4, 0.07, 0.1);
    },
    ring() {
      hiss(900, 0.8, 0.45, { q: 0.6 });
      tone(240, 0.6, 0.11, { type: 'sawtooth', to: 960 });
    },
    crumble() {
      for (let i = 0; i < 5; i++) hiss(260 + i * 60, 0.16, 0.45, { wait: i * 0.06, type: 'lowpass' });
    },
    eye() {
      tone(96, 0.5, 0.18, { type: 'sawtooth', to: 150 });
    },
    slam() {
      tone(110, 0.4, 0.4, { to: 34 });
      hiss(180, 0.4, 0.7, { type: 'lowpass' });
    },
    warn() {
      tone(1200, 0.08, 0.05, { type: 'square' });
      tone(1200, 0.08, 0.05, { type: 'square', wait: 0.18 });
    },
    spike() {
      hiss(2600, 0.1, 0.3, { type: 'highpass' });
      tone(520, 0.1, 0.1, { type: 'sawtooth', to: 1300 });
    },
    bosshit() {
      tone(300, 0.9, 0.26, { type: 'sawtooth', to: 38 });
      hiss(700, 0.6, 0.6);
      hiss(130, 0.9, 0.9, { type: 'lowpass' });
    },
    height() {
      chord([74, 78, 81], 0.06, 0.4, 0.06);
    },
    over() {
      chord([64, 60, 57, 52], 0.14, 0.7, 0.13, 0.1);
      tone(300, 1.1, 0.12, { to: 50 });
    },
    clear() {
      tone(200, 0.55, 0.12, { type: 'triangle', to: 900 });
      hiss(1100, 1, 0.5, { q: 0.5, wait: 0.5 });
      chord([72, 76, 79, 84, 88], 0.07, 0.9, 0.09, 0.55);
    },
    home() {
      chord([60, 67, 72, 76, 74, 79, 84, 83, 88], 0.22, 1.6, 0.09);
      chord([36, 43], 0.9, 2.4, 0.16);
    },
  };
  window.GalaxySound = {
    wake,
    play,
    song(i) {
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
