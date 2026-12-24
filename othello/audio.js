'use strict';
// Slow sea songs in six-eight time, and discs that ring up the scale as they turn.
(() => {
  let ctx, master, music, echo, noise;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // Four bars of six eighths: chords in semitones above the root, and the tune.
  const songs = {
    chart: { bpm: 60, root: 57, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 9], [-2, 5, 10, 14]], lead: [12, _, 15, 19, _, _, 20, _, 19, 15, _, _, 17, _, 12, 17, _, 21, 19, _, _, 17, _, 14], drum: 0 },
    calm: { bpm: 70, root: 55, chords: [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]], lead: [16, _, 19, 24, _, 23, 21, _, _, 16, _, 12, 17, _, 21, 24, _, 21, 19, _, _, 14, _, _], drum: 1 },
    jig: { bpm: 88, root: 57, chords: [[0, 7, 12, 15], [-2, 5, 10, 14], [-4, 3, 8, 12], [-5, 2, 7, 11]], lead: [12, 14, 15, 19, _, 15, 17, 15, 14, 10, _, 14, 15, 17, 15, 12, _, 8, 14, _, 11, 7, 11, 14], drum: 2 },
    dark: { bpm: 82, root: 50, chords: [[0, 7, 12, 15], [1, 8, 13, 17], [0, 7, 12, 15], [-1, 6, 11, 14]], lead: [24, _, 27, 24, _, 19, 25, _, _, 20, _, 25, 27, _, 31, 27, _, 24, 26, _, 23, 18, _, _], drum: 2 },
    moon: { bpm: 66, root: 52, chords: [[0, 7, 14, 19], [-4, 3, 11, 15], [5, 8, 12, 19], [-2, 5, 10, 17]], lead: [26, _, _, 31, _, 27, 26, _, 22, 19, _, _, 24, _, 27, 31, _, 36, 34, _, _, 29, _, 26], drum: 1 },
    dawn: { bpm: 78, root: 60, chords: [[0, 7, 12, 16], [5, 9, 12, 17], [-3, 4, 9, 12], [-5, 2, 7, 14]], lead: [19, _, 16, 24, _, 23, 21, _, 17, 24, _, _, 21, 23, 24, 28, _, 24, 23, _, 19, 26, _, _], drum: 1 },
  };

  function wake() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = hush() ? 0 : 0.8;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      music = ctx.createGain();
      music.gain.value = 0;
      echo = ctx.createDelay(1);
      const back = ctx.createGain();
      echo.delayTime.value = 0.36;
      back.gain.value = 0.34;
      music.connect(master);
      music.connect(echo).connect(back).connect(echo);
      back.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to, soft = 0.005) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + soft);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(to);
    return g;
  }
  function voice(f, at, length, level, type, to, glide = f, soft) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (glide !== f) o.frequency.exponentialRampToValueAtTime(glide, at + length);
    o.connect(out(level, at, length, to, soft));
    o.start(at);
    o.stop(at + length);
  }
  function rush(f, at, length, level, type, to, soft) {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter();
    s.buffer = noise;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    s.connect(b).connect(out(level, at, length, to, soft));
    s.start(at, Math.random() * 0.5);
    s.stop(at + length);
  }
  const tone = (f, length, level, { type = 'sine', to = f, wait = 0 } = {}) => ctx && !hush() && voice(f, ctx.currentTime + wait, length, level, type, master, to);
  const hiss = (f, length, level, { wait = 0, type = 'bandpass', soft } = {}) => ctx && !hush() && rush(f, ctx.currentTime + wait, length, level, type, master, soft);
  const chord = (notes, gap, length, level, wait = 0) => notes.forEach((n, i) => tone(hz(n), length, level, { type: 'triangle', wait: wait + i * gap }));

  let song = null,
    beat = 0,
    next = 0;
  function band() {
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 20 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 24,
          six = i % 6,
          bar = song.chords[Math.floor(i / 6)],
          round = Math.floor(beat / 24);
        if (six === 0) voice(hz(song.root + bar[0] - 12), next, step * 5, 0.17, 'triangle', music, undefined, 0.03);
        if (six === 3 && song.drum) voice(hz(song.root + bar[1] - 12), next, step * 2.4, 0.09, 'triangle', music);
        voice(hz(song.root + bar[[0, 1, 2, 3, 2, 1][six]] + 12), next, 0.5, 0.032, 'sine', music);
        if (round % 4 && song.lead[i] !== null) {
          const n = song.root + song.lead[i];
          voice(hz(n), next, step * 2.6, 0.075, 'triangle', music, undefined, 0.02);
          if (round % 4 === 3) voice(hz(n - 5), next, step * 2, 0.026, 'sine', music);
        }
        if (song.drum && six === 0) voice(100, next, 0.13, 0.17, 'sine', music, 48);
        if (song.drum > 1 && six === 3) rush(1500, next, 0.08, 0.07, 'bandpass', music);
        if (song.drum > 1 && six !== 1) rush(7500, next, 0.03, six === 5 ? 0.04 : 0.022, 'highpass', music);
        if (beat % 48 === 0) rush(500, next, step * 14, 0.035, 'lowpass', music, step * 6); // a wave comes in
      }
      beat++;
      next += step;
    }
  }

  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
  const play = {
    place({ who, corner }) {
      tone(who === 1 ? 170 : 230, 0.13, 0.3, { to: 80 });
      hiss(who === 1 ? 1200 : 2100, 0.04, 0.35);
      if (corner) chord([72, 79, 84, 91], 0.06, 0.8, 0.09, 0.05);
    },
    flip({ i, l }) {
      const n = 67 + scale[Math.min(13, i)] + [0, 7, 4, 12][l % 4] * (l ? 1 : 0);
      tone(hz(n), 0.22, 0.08, { type: 'triangle' });
      hiss(3000, 0.025, 0.13);
    },
    crack() {
      hiss(4500, 0.12, 0.3, { type: 'highpass' });
      tone(1500, 0.09, 0.05, { type: 'triangle', to: 800 });
    },
    tide() {
      hiss(420, 1.5, 0.8, { type: 'lowpass', soft: 0.5 });
      hiss(2400, 1.1, 0.12, { soft: 0.6 });
      chord([55, 62, 67, 74], 0.09, 0.9, 0.07, 0.2);
    },
    no: () => tone(160, 0.1, 0.09, { type: 'square', to: 130 }),
    pick: () => tone(660, 0.07, 0.05, { type: 'triangle', to: 880 }),
    pass: () => chord([64, 59], 0.16, 0.5, 0.09),
    card() {
      chord([76, 81, 88, 93], 0.055, 0.7, 0.08);
      hiss(5000, 0.5, 0.1, { type: 'highpass', soft: 0.15 });
    },
    back: () => chord([72, 67], 0.07, 0.25, 0.07),
    talk: (id = 0) => [0, 0.07, 0.14].forEach((w, i) => tone(hz(60 + ((id * 7) % 19) + [0, 3, 1][i]), 0.06, 0.045, { type: 'square', wait: w })),
    won: () => chord([55, 62, 67, 71, 74, 79, 83, 86], 0.1, 1.3, 0.1),
    lost: () => chord([67, 63, 60, 55, 48], 0.17, 1, 0.1),
    ending() {
      chord([60, 67, 72, 76, 79, 77, 76, 84, 83, 88], 0.26, 1.8, 0.09);
      chord([36, 43, 48], 1.1, 2.6, 0.15);
      hiss(420, 5, 0.5, { type: 'lowpass', soft: 2 });
    },
  };
  window.OthelloSound = {
    wake,
    play,
    song(id) {
      if (song === songs[id]) return;
      song = songs[id];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (ctx) music.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    },
    tick() {
      if (!ctx || !song) return;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, ctx.currentTime, 0.05);
      music.gain.setTargetAtTime(0.62, ctx.currentTime, 0.3);
      band();
    },
  };
})();
