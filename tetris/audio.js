'use strict';
// Glass, bass and stars: the music of the duels and every sound of the crystals.
(() => {
  let ctx, master, music, echo, noise;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // Four bars of chords (semitones above the root) and 32 eighths of tune.
  const songs = {
    map: { bpm: 84, root: 60, chords: [[0, 7, 11, 16], [-3, 4, 7, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]], lead: [16, _, _, 19, _, _, 23, _, 24, _, 23, _, 19, _, _, _, 21, _, _, 17, _, _, 12, _, 14, _, 19, _, _, _, _, _], soft: true },
    play: { bpm: 122, root: 57, chords: [[0, 3, 7, 10], [-4, 3, 8, 12], [-7, 0, 5, 8], [-2, 5, 10, 14]], lead: [12, _, 15, 19, _, 17, 15, _, 20, _, 19, 15, _, 12, _, _, 17, _, 20, 24, _, 22, 20, _, 22, _, 17, _, 14, _, 10, _] },
    quick: { bpm: 134, root: 62, chords: [[0, 3, 7, 12], [5, 8, 12, 17], [-4, 3, 8, 12], [-5, 2, 7, 11]], lead: [19, 19, _, 15, _, 19, _, 22, 20, _, 17, _, 12, _, 17, _, 15, 15, _, 12, _, 15, _, 20, 19, _, 14, _, 11, 14, 19, _] },
    odd: { bpm: 114, root: 59, chords: [[0, 4, 7, 11], [1, 5, 8, 13], [0, 4, 7, 11], [-2, 3, 6, 10]], lead: [16, _, _, 11, 16, _, 18, _, 17, _, _, 13, 17, _, 20, _, 16, _, 23, _, 19, _, 16, _, 15, _, 18, 22, _, 18, _, _] },
    dark: { bpm: 146, root: 52, chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [1, 8, 13, 17]], lead: [24, _, 27, _, 31, _, 27, 24, _, 24, 26, 27, _, 26, 24, _, 20, _, 24, _, 27, _, 32, _, 31, _, 29, _, 25, _, 20, _] },
    alone: { bpm: 110, root: 60, chords: [[0, 4, 7, 14], [-3, 4, 7, 12], [2, 5, 9, 12], [-5, 2, 7, 11]], lead: [19, _, 16, _, 14, 16, _, _, 19, _, 21, _, 24, _, _, _, 21, _, 17, _, 14, 17, _, _, 23, _, 19, _, 14, _, _, _] },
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
      echo.delayTime.value = 0.27;
      back.gain.value = 0.3;
      music.connect(master);
      music.connect(echo).connect(back).connect(echo);
      back.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.005);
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
  function rush(f, at, length, level, type, to) {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter();
    s.buffer = noise;
    b.type = type;
    b.frequency.value = f;
    s.connect(b).connect(out(level, at, length, to));
    s.start(at, Math.random() * 0.5);
    s.stop(at + length);
  }
  const tone = (f, length, level, { type = 'sine', to = f, wait = 0 } = {}) => ctx && !hush() && voice(f, ctx.currentTime + wait, length, level, type, master, to);
  const hiss = (f, length, level, { wait = 0, type = 'bandpass' } = {}) => ctx && !hush() && rush(f, ctx.currentTime + wait, length, level, type, master);
  const chord = (notes, gap, length, level, wait = 0) => notes.forEach((n, i) => tone(hz(n), length, level, { type: 'triangle', wait: wait + i * gap }));

  let song = null,
    beat = 0,
    next = 0;
  function band(heat) {
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / (song.bpm * (1 + heat * 0.12)); // danger hurries the band
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32,
          bar = song.chords[i >> 3],
          round = Math.floor(beat / 32);
        if (song.soft ? i % 8 === 0 : [0, 3, 6].includes(i % 8)) voice(hz(song.root + bar[0] - 24), next, step * (song.soft ? 7 : 1.7), 0.18, 'triangle', music);
        voice(hz(song.root + bar[[0, 1, 2, 3, 2, 1, 3, 2][i % 8]] + 12), next, 0.24, song.soft ? 0.03 : 0.024, 'sine', music);
        if (!song.soft) voice(hz(song.root + bar[i % 4]), next, 0.12, 0.022, 'square', music);
        if (round % 4 && song.lead[i] !== null) voice(hz(song.root + song.lead[i]), next, 0.46, 0.07, 'triangle', music), voice(hz(song.root + song.lead[i] + 12), next, 0.3, 0.02, 'sine', music);
        if (!song.soft) {
          if (i % 4 === 0) voice(125, next, 0.12, 0.26, 'sine', music, 44);
          if (i % 8 === 4) rush(1800, next, 0.1, 0.1, 'bandpass', music);
          if (i % 2) rush(8500, next, 0.03, 0.035, 'highpass', music);
        }
      }
      beat++;
      next += step;
    }
  }

  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const play = {
    move: () => tone(520, 0.03, 0.03, { type: 'square' }),
    turn: (spin) => (tone(spin ? 900 : 640, 0.05, 0.045, { type: 'triangle', to: spin ? 1400 : 760 }), spin && tone(1500, 0.16, 0.05, { type: 'triangle' })),
    hold: () => tone(420, 0.09, 0.06, { type: 'triangle', to: 840 }),
    drop() {
      tone(150, 0.1, 0.26, { to: 46 });
      hiss(700, 0.05, 0.22, { type: 'lowpass' });
    },
    lock: () => tone(hz(76), 0.06, 0.03, { type: 'triangle' }),
    clear({ n, spin, combo, perfect }) {
      const up = scale[Math.min(10, combo)];
      const notes = [[72], [72, 76], [72, 76, 79], [72, 76, 79, 84, 88]][n - 1].map((m) => m + up);
      chord(notes, 0.05, 0.45, 0.1);
      hiss(5200, 0.22 + n * 0.08, 0.1 + n * 0.03, { type: 'highpass' }); // breaking glass
      if (n === 4 || spin) tone(90, 0.5, 0.35, { to: 36 }), chord([60, 67, 76].map((m) => m + up), 0, 0.7, 0.06);
      if (perfect) chord([84, 88, 91, 96, 100], 0.07, 0.9, 0.08, 0.2);
    },
    send: () => tone(300, 0.35, 0.09, { type: 'sawtooth', to: 1100 }),
    rise(n) {
      tone(70, 0.3, 0.32, { type: 'square', to: 48 });
      hiss(260, 0.25, 0.3 + n * 0.05, { type: 'lowpass' });
    },
    tell() {
      for (let i = 0; i < 3; i++) tone(700 + i * 120, 0.09, 0.06, { type: 'square', wait: i * 0.14 });
    },
    broken() {
      hiss(3000, 0.3, 0.3, { type: 'highpass' });
      chord([79, 84, 91], 0.05, 0.5, 0.1);
    },
    trick() {
      tone(420, 0.6, 0.13, { type: 'sawtooth', to: 90 });
      hiss(600, 0.4, 0.3);
    },
    ready: () => chord([79, 83, 86, 91], 0.05, 0.35, 0.07),
    nova() {
      tone(110, 0.9, 0.2, { type: 'sawtooth', to: 880 });
      chord([67, 74, 79, 86, 91], 0.06, 0.9, 0.09, 0.15);
      hiss(1200, 0.7, 0.35);
    },
    smash() {
      tone(90, 0.7, 0.5, { to: 28 });
      hiss(300, 0.5, 0.8, { type: 'lowpass' });
      hiss(2500, 0.2, 0.3);
    },
    crack: () => (hiss(4000, 0.12, 0.3, { type: 'highpass' }), tone(1300, 0.08, 0.06, { type: 'triangle', to: 700 })),
    dent: () => (tone(620, 0.3, 0.12, { type: 'square', to: 590 }), hiss(2500, 0.08, 0.2)),
    thaw: () => hiss(5000, 0.4, 0.25, { type: 'highpass' }),
    returned: () => chord([72, 79, 84], 0.06, 0.4, 0.09),
    shower: () => chord([96, 91, 88, 84, 79], 0.05, 0.3, 0.05),
    level: () => chord([67, 72, 76, 79, 84], 0.06, 0.5, 0.08),
    revive() {
      tone(50, 1.6, 0.4, { type: 'sawtooth', to: 220 });
      hiss(200, 1.4, 0.8, { type: 'lowpass' });
    },
    won: () => chord([60, 64, 67, 72, 76, 79, 84], 0.09, 1.1, 0.1),
    lost: () => (chord([64, 60, 57, 52], 0.15, 0.8, 0.12), tone(280, 1.2, 0.1, { to: 45 })),
    talk: (id = 0) => [0, 0.07, 0.14, 0.21].forEach((w, i) => tone(hz(64 + ((id * 5) % 17) + [0, 4, 2, 7][i]), 0.06, 0.05, { type: 'square', wait: w })),
    home() {
      chord([60, 67, 72, 76, 74, 79, 84, 83, 88], 0.22, 1.6, 0.09);
      chord([36, 43], 0.9, 2.4, 0.16);
    },
  };
  window.NovaSound = {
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
    // Called every frame while the music should run.
    tick(heat = 0) {
      if (!ctx || !song) return;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, ctx.currentTime, 0.05);
      music.gain.setTargetAtTime(0.6, ctx.currentTime, 0.2);
      band(heat);
    },
  };
})();
