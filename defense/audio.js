'use strict';
// The night band and every sound of the watch, played note by note.
(() => {
  let ctx, master, music, noise;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // Chords of the bar in semitones above the root, a tune of 32 eighths, and the speed.
  const songs = [
    { bpm: 104, root: 57, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [3, 10, 15, 19], [-2, 5, 10, 14]], lead: [12, _, _, 15, _, 19, _, _, 20, _, 19, _, 15, _, _, _, 22, _, _, 19, _, 15, _, _, 17, _, 14, _, 10, _, _, _] },
    { bpm: 112, root: 62, chords: [[0, 7, 10, 15], [5, 8, 12, 17], [-4, 3, 8, 12], [-5, 2, 7, 11]], lead: [19, _, 22, _, 19, _, 15, _, 17, _, 20, _, 24, _, _, _, 20, _, 19, _, 15, _, 12, _, 14, _, 11, _, 14, 19, _, _] },
    { bpm: 118, root: 55, chords: [[0, 6, 12, 15], [1, 8, 13, 17], [0, 6, 12, 15], [-2, 5, 10, 13]], lead: [12, 15, _, 18, _, _, 15, _, 17, 20, _, 25, _, _, 20, _, 24, _, 18, _, 15, _, 12, _, 13, _, 17, _, 10, _, _, _] },
    { bpm: 126, root: 60, chords: [[0, 7, 12, 16], [-3, 4, 9, 12], [5, 12, 17, 21], [-5, 2, 7, 14]], lead: [16, _, 19, 24, _, 23, _, 19, 21, _, 16, _, 12, _, _, _, 21, _, 24, 29, _, 28, _, 24, 26, _, 23, _, 19, _, _, _] },
    { bpm: 146, root: 52, chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [-1, 6, 11, 14]], lead: [24, 24, _, 27, _, 24, _, 19, 24, _, 27, _, 31, _, 30, _, 32, _, 31, _, 27, _, 24, _, 26, _, 23, _, 18, _, 23, _] },
    { bpm: 134, root: 58, chords: [[0, 7, 12, 14], [-4, 3, 8, 15], [-7, 0, 5, 12], [-5, 2, 7, 10]], lead: [19, _, 14, _, 12, 14, _, 15, _, _, 12, _, 8, _, _, _, 17, _, 12, _, 8, 12, _, 14, _, _, 10, _, 7, 10, 14, _] },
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
      const echo = ctx.createDelay(1), back = ctx.createGain();
      echo.delayTime.value = 0.36;
      back.gain.value = 0.34;
      music.connect(master);
      music.connect(echo).connect(back).connect(echo);
      back.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to) {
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
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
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

  let song = null, beat = 0, next = 0, heat = 0;
  function band() {
    if (!ctx || !song) return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32, bar = song.chords[i >> 3], round = Math.floor(beat / 32);
        if (i % 8 === 0 || i % 8 === 5) voice(hz(song.root + bar[0] - 24), next, step * 2.4, 0.2, 'triangle', music);
        if (i % 8 === 0) for (const n of bar.slice(1)) voice(hz(song.root + n), next, step * 7, 0.02, 'sawtooth', music);
        voice(hz(song.root + bar[[0, 1, 2, 3, 2, 1, 3, 2][i % 8]] + 12), next, 0.2, 0.026, 'square', music);
        if (round % 4 && song.lead[i] !== null) voice(hz(song.root + song.lead[i]), next, 0.5, 0.075, 'triangle', music), voice(hz(song.root + song.lead[i] + 12), next, 0.24, 0.012, 'square', music);
        if (i % 4 === 0) voice(125, next, 0.14, 0.26, 'sine', music, 42);
        if (i % 8 === 4) rush(1600, next, 0.11, 0.1, 'bandpass', music);
        // A chain drives the hats.
        if (i % 2 || heat > 0.5) rush(8200, next, 0.03, 0.03 + heat * 0.03, 'highpass', music);
      }
      beat++;
      next += step;
    }
  }

  const scale = [0, 2, 4, 7, 9];
  const step = (n) => 64 + scale[n % 5] + 12 * Math.min(2, Math.floor(n / 5));
  let lastKnock = 0;
  const play = {
    grab() {
      tone(240, 0.12, 0.1, { type: 'triangle', to: 520 });
      tone(900, 0.08, 0.03, { type: 'square', to: 1300 });
    },
    throw(b) {
      hiss(900 + b.power * 900, 0.26, 0.4, { q: 0.7 });
      tone(420 + b.power * 260, 0.2, 0.12, { type: 'sawtooth', to: 110 });
    },
    // Every link of the chain is a step up the scale.
    knock(_b, chain) {
      if (!ctx || ctx.currentTime - lastKnock < 0.03) return;
      lastKnock = ctx.currentTime;
      tone(hz(step(chain)), 0.26, 0.11, { type: 'triangle' });
      tone(hz(step(chain) + 12), 0.12, 0.04, { type: 'square' });
      hiss(700, 0.07, 0.35);
    },
    clang() {
      tone(1500, 0.1, 0.05, { type: 'square', to: 900 });
      hiss(3000, 0.06, 0.16);
    },
    break(b) {
      hiss(300 + 400 / b.size, 0.16 + b.size * 0.06, 0.3, { type: 'lowpass' });
    },
    reaction({ kind }) {
      tone(150, 0.7, 0.34, { to: 34 });
      if (kind === 'steam') hiss(2600, 0.8, 0.4, { q: 0.5 }), hiss(300, 0.6, 0.6, { type: 'lowpass' });
      else if (kind === 'flare') hiss(500, 0.9, 0.8, { type: 'lowpass' }), chord([76, 83, 88], 0.05, 0.5, 0.06);
      else if (kind === 'frost') chord([88, 95, 91, 100], 0.05, 0.7, 0.06), hiss(7000, 0.6, 0.12, { type: 'highpass' });
      else if (kind === 'prism') chord([81, 85, 88, 93, 97], 0.04, 0.6, 0.06);
      else if (kind === 'shards') for (let i = 0; i < 5; i++) tone(1400 + i * 260, 0.14, 0.05, { type: 'square', wait: i * 0.025, to: 700 });
      else tone(60, 1.2, 0.3, { type: 'sawtooth', to: 240 });
    },
    blast() {
      hiss(220, 0.4, 0.6, { type: 'lowpass' });
    },
    volley() {
      tone(700, 0.2, 0.05, { type: 'sawtooth', to: 1900 });
    },
    hit() {
      tone(300, 0.12, 0.13, { type: 'square', to: 120 });
      hiss(1200, 0.08, 0.25);
    },
    down(s) {
      hiss(420, s.boss ? 1.4 : 0.45, s.boss ? 0.9 : 0.5, { type: 'lowpass' });
      tone(260, s.boss ? 1.2 : 0.4, 0.2, { type: 'sawtooth', to: 36 });
      if (s.boss) chord([60, 64, 67, 72, 76, 79, 84], 0.08, 1, 0.09, 0.5);
    },
    dent() {
      tone(520, 0.16, 0.12, { type: 'triangle', to: 300 });
    },
    panel() {
      tone(760, 0.3, 0.13, { type: 'triangle', to: 140 });
      for (let i = 0; i < 4; i++) tone(2400 - i * 300, 0.07, 0.035, { type: 'square', wait: i * 0.04 });
    },
    city() {
      hiss(200, 0.9, 1, { type: 'lowpass' });
      tone(180, 0.9, 0.3, { type: 'sawtooth', to: 40 });
      chord([67, 63, 58], 0.12, 0.6, 0.1, 0.15);
    },
    crater() {
      hiss(240, 0.4, 0.6, { type: 'lowpass' });
    },
    latch() {
      tone(180, 0.18, 0.1, { type: 'square', to: 90 });
    },
    pulse() {
      tone(70, 0.9, 0.4, { to: 320 });
      hiss(600, 0.8, 0.5, { q: 0.5 });
      chord([64, 71, 76, 83], 0.04, 0.8, 0.07);
    },
    warp() {
      tone(300, 0.24, 0.07, { type: 'triangle', to: 1200 });
    },
    bank() {
      tone(660, 0.2, 0.12, { type: 'triangle', to: 880 });
    },
    omen() {
      for (let i = 0; i < 3; i++) tone(1100, 0.1, 0.05, { type: 'square', wait: i * 0.2 });
    },
    comet() {
      hiss(1400, 1.6, 0.5, { q: 0.4 });
      tone(1500, 1.4, 0.06, { type: 'sawtooth', to: 200 });
    },
    boss() {
      for (const w of [0, 0.42]) tone(110, 0.36, 0.2, { type: 'sawtooth', wait: w, to: 104 }), tone(165, 0.36, 0.1, { type: 'square', wait: w, to: 156 });
    },
    wave() {
      chord([57, 64], 0.14, 0.4, 0.08);
    },
    chain(n) {
      chord([72, 76, 79, 84].map((k) => k + Math.min(12, n / 2)), 0.045, 0.5, 0.08);
    },
    learn() {
      chord([69, 76, 81, 88], 0.08, 0.7, 0.07, 0.2);
    },
    tower() {
      tone(1200, 0.12, 0.05, { type: 'sawtooth', to: 400 });
    },
    shot() {
      tone(700, 0.12, 0.04, { type: 'square', to: 300 });
    },
    drain() {
      tone(240, 0.2, 0.08, { type: 'square', to: 80 });
    },
    mend() {
      chord([76, 83], 0.06, 0.3, 0.05);
    },
    ready() {
      chord([76, 81, 88], 0.06, 0.5, 0.06);
    },
    choose() {
      chord([72, 79], 0.06, 0.35, 0.08);
    },
    build() {
      chord([60, 67, 72], 0.05, 0.4, 0.09);
      hiss(1800, 0.1, 0.15);
    },
    over() {
      chord([64, 60, 57, 52, 45], 0.16, 0.9, 0.12, 0.2);
    },
    clear() {
      chord([60, 64, 67, 72, 76], 0.09, 0.9, 0.09, 0.15);
    },
    dawn() {
      chord([60, 67, 72, 76, 74, 79, 84, 83, 88], 0.22, 1.7, 0.09);
      chord([36, 43], 0.9, 2.6, 0.15);
    },
  };
  window.MeteorSound = {
    wake,
    play,
    song(i) {
      if (song === songs[i]) return;
      song = songs[i];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (ctx) music.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
    // Called every frame during play.
    tick(chain) {
      if (!ctx) return;
      heat = Math.min(1, chain / 10);
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, ctx.currentTime, 0.05);
      music.gain.setTargetAtTime(0.6, ctx.currentTime, 0.3);
      band();
    },
  };
})();
