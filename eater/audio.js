'use strict';
// Slow, wide music for something that is always hungry. The deeper the scale, the lower the ground note.
(() => {
  let ctx, master, music, noise, roar, roarGain;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // Chords of a bar above the root, a tune of 32 eighths, the speed, and how hard the drums hit.
  const songs = [
    { bpm: 92, root: 55, drum: 0.5, chords: [[0, 7, 14, 16], [-3, 4, 12, 16], [5, 12, 16, 21], [-5, 2, 9, 14]], lead: [16, _, _, 14, _, _, 12, _, 9, _, _, _, 12, _, _, _, 21, _, _, 19, _, _, 16, _, 14, _, _, 16, _, _, _, _] },
    { bpm: 104, root: 52, drum: 0.8, chords: [[0, 7, 12, 15], [0, 7, 10, 15], [-4, 3, 8, 15], [-2, 5, 10, 17]], lead: [12, _, 15, _, 12, _, 10, 7, _, _, 10, _, 12, _, _, _, 15, _, 19, _, 17, _, 15, 12, _, _, 14, _, 10, _, _, _] },
    { bpm: 98, root: 57, drum: 0.7, chords: [[0, 7, 11, 16], [2, 9, 12, 18], [-3, 4, 9, 16], [-5, 2, 11, 14]], lead: [23, _, 19, _, 16, _, _, 18, _, 21, _, _, 18, _, _, _, 16, _, 12, _, 9, _, _, 11, _, 14, _, 18, 19, _, _, _] },
    { bpm: 100, root: 50, drum: 0.9, chords: [[0, 7, 12, 17], [0, 7, 12, 15], [-4, 3, 10, 15], [-7, 5, 8, 12]], lead: [_, _, 24, _, 19, _, 17, _, _, _, 24, _, 19, _, 15, _, _, _, 22, _, 19, _, 15, _, 17, _, 15, _, 12, _, _, _] },
    { bpm: 110, root: 54, drum: 0.8, chords: [[0, 6, 12, 15], [-1, 6, 11, 14], [-3, 3, 9, 12], [-5, 2, 7, 11]], lead: [15, _, _, _, 18, _, _, _, 14, _, 11, _, 14, _, _, _, 12, _, _, 15, _, _, 21, _, 19, _, 14, _, 11, _, _, _] },
    { bpm: 88, root: 48, drum: 0.7, chords: [[0, 7, 16, 19], [-1, 7, 14, 19], [-3, 9, 12, 16], [-7, 5, 12, 16]], lead: [28, _, 26, _, 24, _, _, 19, _, _, _, _, 23, _, 24, _, 21, _, _, _, 16, _, 19, _, 21, _, _, _, 24, _, _, _] },
    // A guardian of the scale
    { bpm: 138, root: 45, drum: 1.3, chords: [[0, 7, 12, 15], [0, 7, 13, 16], [0, 7, 12, 15], [-2, 5, 10, 13]], lead: [24, _, 24, 27, _, 24, _, 22, 25, _, 25, 28, _, 25, _, 22, 24, _, 27, _, 31, _, 30, _, 29, _, 25, _, 22, _, 19, _] },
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
      echo.delayTime.value = 0.42;
      back.gain.value = 0.4;
      music.connect(master);
      music.connect(echo).connect(back).connect(echo);
      back.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // The jet: one steady roar, opened and closed
      roar = ctx.createBufferSource();
      roar.buffer = noise;
      roar.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 620;
      f.Q.value = 0.6;
      roarGain = ctx.createGain();
      roarGain.gain.value = 0;
      roar.connect(f).connect(roarGain).connect(master);
      roar.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + Math.min(0.01, length / 4));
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

  let song = null, step8 = 0, next = 0, heat = 0;
  function band() {
    if (!ctx || !song) return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = step8 % 32, bar = song.chords[i >> 3], round = Math.floor(step8 / 32), hard = song.drum;
        if (i % 8 === 0) {
          voice(hz(song.root + bar[0] - 24), next, step * 7, 0.24, 'triangle', music);
          for (const n of bar) voice(hz(song.root + n), next, step * 8, 0.022, 'sawtooth', music);
        }
        if (hard > 1 && i % 2 === 0) voice(hz(song.root + bar[0] - 12), next, step * 1.4, 0.09, 'sawtooth', music);
        voice(hz(song.root + bar[[0, 2, 1, 3, 2, 3, 1, 2][i % 8]] + 12), next, 0.3, 0.022 + heat * 0.012, 'sine', music);
        if (round % 3 && song.lead[i] !== null) voice(hz(song.root + song.lead[i]), next, 0.9, 0.07, 'triangle', music), voice(hz(song.root + song.lead[i] + 12.05), next, 0.5, 0.014, 'sine', music);
        if (i % 8 === 0 || (hard > 1 && i % 4 === 0) || i === 22) voice(110, next, 0.22, 0.26 * hard, 'sine', music, 36);
        if (i % 8 === 4) rush(1300, next, 0.14, 0.09 * hard, 'bandpass', music);
        if (heat > 0.4 ? i % 2 : i % 4 === 2) rush(8600, next, 0.03, 0.02 + heat * 0.03, 'highpass', music);
      }
      step8++;
      next += step;
    }
  }

  const pitch = { ice: 12, iron: 0, fire: 5, light: 9 };
  let last = 0, row = 0;
  const play = {
    // Meals in quick order climb a scale.
    eat(o, R) {
      if (!ctx) return;
      const now = ctx.currentTime;
      if (now - last < 0.035) return;
      row = now - last < 0.5 ? Math.min(14, row + 1) : 0;
      last = now;
      const big = o.r > R * 0.45;
      tone(hz(52 + pitch[o.el] + [0, 2, 4, 7, 9][row % 5] + 12 * Math.floor(row / 5)), big ? 0.35 : 0.13, big ? 0.13 : 0.06, { type: 'triangle' });
      tone(big ? 190 : 420, big ? 0.35 : 0.1, big ? 0.24 : 0.07, { to: big ? 40 : 130 });
      if (big) hiss(300, 0.25, 0.4, { type: 'lowpass' });
    },
    cut() {
      hiss(1800, 0.3, 0.45, { q: 0.6 });
      hiss(260, 0.4, 0.7, { type: 'lowpass' });
      chord([76, 71, 64], 0.03, 0.25, 0.05);
    },
    silence() {
      chord([84, 79, 76, 72, 67], 0.2, 1.1, 0.07);
      hiss(200, 0.7, 0.6, { type: 'lowpass' });
    },
    hurt() {
      tone(300, 0.5, 0.26, { type: 'sawtooth', to: 48 });
      hiss(500, 0.4, 0.7, { type: 'lowpass' });
    },
    lamp() {
      chord([79, 86, 91], 0.05, 0.7, 0.08);
      hiss(3000, 0.2, 0.15);
    },
    mend() {
      chord([72, 79, 84], 0.07, 0.4, 0.06);
    },
    bump() {
      tone(110, 0.14, 0.2, { to: 60 });
    },
    netted() {
      tone(500, 0.3, 0.09, { type: 'square', to: 160 });
      tone(330, 0.4, 0.09, { type: 'square', to: 110, wait: 0.06 });
    },
    lock() {
      tone(1250, 0.07, 0.05, { type: 'square' });
      tone(1250, 0.07, 0.05, { type: 'square', wait: 0.12 });
    },
    fire(s) {
      if (s.kind === 'bolt') tone(1500, 0.14, 0.07, { type: 'sawtooth', to: 300 });
      else if (s.kind === 'net') tone(260, 0.2, 0.06, { type: 'triangle', to: 520 });
      else if (s.kind === 'mine') tone(170, 0.2, 0.08, { type: 'square', to: 120 });
      else if (ctx && ctx.currentTime - (play.at || 0) > 0.05) (play.at = ctx.currentTime), tone(420, 0.16, 0.06, { type: 'triangle', to: 200 });
    },
    caught() {
      tone(900, 0.15, 0.08, { type: 'triangle', to: 1500 });
    },
    blast(b) {
      hiss(240, 0.5, 0.8, { type: 'lowpass' });
      tone(b.kind === 'nova' ? 220 : 160, 0.5, 0.25, { to: 35 });
    },
    down() {
      hiss(700, 0.25, 0.45);
      tone(330, 0.25, 0.1, { type: 'square', to: 70 });
    },
    gulp() {
      tone(200, 0.2, 0.2, { to: 60 });
    },
    part() {
      hiss(420, 0.7, 0.8, { type: 'lowpass' });
      chord([64, 69, 76], 0.05, 0.4, 0.07);
    },
    bare() {
      chord([57, 64, 69, 76], 0.08, 0.6, 0.08, 0.2);
    },
    lap() {
      chord([60, 67, 72, 76, 79], 0.05, 0.6, 0.09);
      tone(90, 0.7, 0.35, { to: 240 });
    },
    mood(h) {
      tone(h.who === 'first' ? 62 : 120, 0.8, 0.22, { type: 'sawtooth', to: h.state === 'inhale' ? 150 : 48 });
    },
    dash() {
      hiss(500, 0.5, 0.5, { q: 0.5 });
    },
    beams() {
      hiss(900, 2.6, 0.32, { q: 0.4 });
    },
    ray() {
      hiss(1100, 1.1, 0.4, { q: 0.5 });
      tone(210, 1.1, 0.1, { type: 'sawtooth', to: 170 });
    },
    // The pulsars keep the time.
    beat(n) {
      tone(n % 4 ? 740 : 1110, 0.16, 0.05, { type: 'triangle', to: n % 4 ? 370 : 555 });
      tone(120, 0.16, 0.16, { to: 50 });
    },
    omen() {
      for (let i = 0; i < 4; i++) tone(196, 0.3, 0.13, { type: 'triangle', wait: i, to: 185 });
    },
    shell() {
      hiss(160, 1.8, 1, { type: 'lowpass' });
      tone(90, 1.4, 0.4, { to: 28 });
    },
    pierce() {
      chord([76, 83, 88], 0.04, 0.4, 0.07);
    },
    spew() {
      hiss(1500, 0.3, 0.3);
    },
    gush() {
      hiss(900, 1.8, 0.6, { q: 0.4 });
      tone(180, 1.4, 0.14, { type: 'triangle', to: 720 });
    },
    hunt() {
      tone(392, 0.16, 0.06, { type: 'square' });
      tone(311, 0.24, 0.06, { type: 'square', wait: 0.17 });
    },
    boss() {
      for (const w of [0, 0.5]) tone(82, 0.45, 0.26, { type: 'sawtooth', wait: w, to: 76 }), tone(123, 0.45, 0.12, { type: 'square', wait: w, to: 116 });
    },
    beaten() {
      hiss(300, 1.8, 1, { type: 'lowpass' });
      tone(400, 1.6, 0.25, { type: 'sawtooth', to: 26 });
      chord([48, 55, 60, 64, 67, 72, 76], 0.1, 1.5, 0.09, 0.6);
    },
    grown() {
      chord([67, 72, 79], 0.07, 0.4, 0.07);
    },
    choose() {
      chord([60, 67, 74], 0.06, 0.6, 0.08);
      tone(70, 0.6, 0.25, { to: 140 });
    },
    over() {
      chord([64, 60, 57, 53, 48], 0.18, 1, 0.11, 0.2);
      tone(300, 1.6, 0.14, { to: 30 });
    },
    dawn() {
      chord([48, 55, 60, 64, 67, 71, 74, 79, 84, 88], 0.24, 2.2, 0.08);
    },
    quiet() {
      chord([45, 48, 52], 0.7, 3, 0.12);
    },
  };
  window.EaterSound = {
    wake,
    play,
    song(i) {
      if (song === songs[i]) return;
      song = songs[i];
      step8 = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (!ctx) return;
      music.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      roarGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    // Called every frame during play.
    tick(jet, disk) {
      if (!ctx) return;
      heat = disk;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, ctx.currentTime, 0.05);
      music.gain.setTargetAtTime(0.62, ctx.currentTime, 0.4);
      roarGain.gain.setTargetAtTime(jet ? 0.42 : 0, ctx.currentTime, 0.04);
      band();
    },
  };
})();
