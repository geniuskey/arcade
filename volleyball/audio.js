'use strict';
// A beach band that fills up with the team's rhythm, and every sound of the match.
(() => {
  let ctx, master, music, noise;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Each song: chords of four bars (semitones above the root), a melody of 32 eighths, its speed and its bass.
  const _ = null;
  const songs = [
    // first beaches
    { bpm: 126, root: 60, chords: [[0, 4, 7, 12], [-3, 0, 4, 9], [5, 9, 12, 17], [-5, -1, 2, 7]], lead: [12, _, 16, _, 19, 16, _, 12, 9, _, 12, _, 16, _, _, _, 17, _, 21, 17, _, 16, 14, _, 11, _, 14, _, 19, _, _, _] },
    // rain, crabs and the tide
    { bpm: 132, root: 57, chords: [[0, 3, 7, 12], [5, 8, 12, 15], [-2, 2, 5, 10], [3, 7, 10, 15]], lead: [12, 15, _, 12, _, 10, 12, _, 17, _, 15, 12, _, 8, _, _, 14, _, 10, 14, _, 17, _, 14, 15, _, _, 19, _, 15, _, _] },
    // the fair
    { bpm: 144, root: 62, chords: [[0, 4, 7, 12], [2, 5, 9, 14], [-5, -1, 2, 7], [0, 4, 7, 12]], lead: [12, 14, 16, 12, 19, _, 16, _, 14, 17, 21, _, 17, _, 14, _, 11, 14, 19, 14, 23, _, 19, _, 16, 19, 24, _, 19, _, _, _] },
    // moonlight
    { bpm: 108, root: 58, chords: [[0, 7, 11, 16], [-3, 4, 7, 12], [5, 9, 12, 16], [-5, 2, 5, 9]], lead: [16, _, _, 19, _, _, 23, _, 19, _, _, 16, _, 12, _, _, 21, _, _, 24, _, 21, _, 17, 14, _, _, 17, _, _, _, _] },
    // the final
    { bpm: 150, root: 55, chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10]], lead: [12, _, 12, 15, _, 19, _, 17, 15, _, 12, _, 15, _, 8, _, 15, _, 19, 22, _, 19, _, 15, 14, _, 17, _, 22, _, 17, _] },
    // the two grandmothers
    { bpm: 118, root: 59, chords: [[0, 4, 9, 12], [5, 9, 12, 14], [-5, 2, 7, 11], [0, 4, 7, 9]], lead: [9, _, 12, 14, 16, _, _, 14, 12, _, 9, _, 12, _, _, _, 14, _, 16, 19, 21, _, 19, _, 16, _, 14, 12, 9, _, _, _] },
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
    next = 0,
    heat = 0; // how full the team rhythm is, 0 to 1
  function band() {
    if (!ctx || !song) return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32,
          bar = song.chords[i >> 3],
          round = Math.floor(beat / 32),
          swing = i % 2 ? step * 0.12 : 0,
          at = next + swing;
        const note = (n, length, level, type) => voice(hz(song.root + n), at, length, level, type, music);
        // bass and hand drum are always there
        if ([0, 3, 6].includes(i % 8)) note(bar[i % 8 === 6 ? 2 : 0] - 24, step * 1.6, 0.21, 'triangle');
        if (i % 8 === 0 || i % 8 === 5) voice(150, at, 0.12, 0.22, 'sine', music, 60);
        if (i % 4 === 2) rush(2600, at, 0.05, 0.05, 'bandpass', music);
        // the rest joins in as the rhythm grows
        if (heat > 0.15 && (i % 4 === 2 || i % 8 === 5)) for (const n of bar.slice(1)) note(n, 0.16, 0.026, 'square');
        if (heat > 0.35 && i % 2) rush(8200, at, 0.03, 0.045, 'highpass', music);
        if ((heat > 0.5 || round % 4 === 3) && song.lead[i] !== null) note(song.lead[i], 0.4, 0.078, 'triangle'), note(song.lead[i] + 12, 0.18, 0.012, 'square');
        if (heat > 0.75) {
          if (i % 8 === 4) rush(1500, at, 0.11, 0.17, 'bandpass', music);
          note(bar[[0, 1, 2, 3, 2, 1, 2, 3][i % 8]] + 12, 0.12, 0.024, 'square');
        }
        if (heat >= 1 && song.lead[i] !== null) note(song.lead[i] + 7 - (bar.includes(song.lead[i] % 12) ? 0 : 3), 0.3, 0.03, 'triangle');
      }
      beat++;
      next += step;
    }
  }
  // Onlookers: a swell of noise with a few voices in it
  const cheer = (size) => {
    hiss(900, 0.9 * size, 0.2 * size, { q: 0.5 });
    hiss(2100, 0.7 * size, 0.1 * size, { q: 0.7, wait: 0.08 });
    for (let i = 0; i < 4; i++) tone(480 + i * 90, 0.35 * size, 0.013, { type: 'sawtooth', to: 640 + i * 70, wait: i * 0.06 });
  };
  const thump = (level) => {
    tone(190, 0.1, level, { to: 90 });
    hiss(1500, 0.045, level * 1.3);
  };

  const play = {
    touch({ q, kind }) {
      if (kind === 'serve' || ['deep', 'mid', 'sharp'].includes(kind)) return;
      thump(0.16);
      if (q === 1) chord([84, 88, 91], 0.04, 0.28, 0.06);
    },
    perfect(n) {
      tone(hz(72 + [0, 4, 7, 12, 16, 19][Math.min(5, n)]), 0.3, 0.07, { type: 'triangle' });
    },
    spike({ q }) {
      hiss(2600, 0.06, 0.6);
      tone(240, 0.13, 0.32 * (0.6 + q * 0.4), { to: 70 });
    },
    signature() {
      hiss(2200, 0.1, 0.8);
      tone(320, 0.4, 0.4, { to: 45 });
      tone(1200, 0.5, 0.07, { type: 'sawtooth', to: 180 });
      chord([72, 76, 79, 84, 88], 0.035, 0.7, 0.1);
    },
    served() {
      hiss(2000, 0.06, 0.45);
      tone(210, 0.11, 0.24, { to: 80 });
    },
    toss() {
      tone(330, 0.16, 0.05, { type: 'triangle', to: 560 });
    },
    stuff() {
      hiss(1700, 0.07, 0.6);
      tone(150, 0.2, 0.36, { to: 60 });
      tone(880, 0.12, 0.06, { type: 'square', to: 440 });
    },
    graze() {
      thump(0.2);
    },
    land({ v }) {
      hiss(420, 0.22, Math.min(0.8, 0.25 + v / 900), { type: 'lowpass' });
      tone(120, 0.16, Math.min(0.4, v / 1200), { to: 45 });
    },
    tape() {
      tone(700, 0.18, 0.07, { type: 'triangle', to: 420 });
    },
    net() {
      hiss(900, 0.16, 0.2, { q: 0.6 });
    },
    jump() {
      hiss(700, 0.08, 0.1);
    },
    dive() {
      hiss(1100, 0.22, 0.22, { q: 0.5 });
    },
    slide() {
      hiss(500, 0.3, 0.32, { type: 'lowpass' });
    },
    swing() {
      hiss(1800, 0.05, 0.05);
    },
    crab() {
      tone(520, 0.09, 0.12, { type: 'square', to: 1040 });
      tone(780, 0.09, 0.08, { type: 'square', to: 1400, wait: 0.07 });
    },
    gust() {
      hiss(600, 1.1, 0.16, { q: 0.8 });
      hiss(1300, 0.8, 0.07, { q: 1.4, wait: 0.2 });
    },
    ready() {
      chord([72, 76, 79, 84], 0.06, 0.5, 0.09);
    },
    combo() {
      tone(420, 0.5, 0.06, { type: 'triangle', to: 1260 });
    },
    whistle(n = 1) {
      for (let i = 0; i < n; i++) {
        tone(2350, i === n - 1 ? 0.34 : 0.13, 0.045, { type: 'square', to: 2300, wait: i * 0.19 });
        tone(2480, i === n - 1 ? 0.34 : 0.13, 0.035, { type: 'square', wait: i * 0.19 });
      }
    },
    win() {
      cheer(0.9);
      chord([67, 71, 74, 79], 0.07, 0.5, 0.09, 0.12);
    },
    lose() {
      chord([64, 60, 57], 0.1, 0.4, 0.07, 0.12);
    },
    match() {
      cheer(1.5);
      chord([60, 64, 67, 72, 76, 79, 84], 0.1, 1.2, 0.1, 0.1);
    },
    over() {
      chord([64, 60, 57, 52], 0.16, 0.8, 0.11, 0.2);
    },
    home() {
      chord([60, 67, 72, 76, 74, 79, 84, 83, 88], 0.22, 1.6, 0.08);
      chord([36, 43], 0.9, 2.4, 0.14);
    },
    choose() {
      chord([76, 81], 0.05, 0.2, 0.06);
    },
  };
  window.VolleySound = {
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
    tick(rhythm) {
      if (!ctx) return;
      heat = rhythm;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      music.gain.setTargetAtTime(0.6, now, 0.3);
      band();
    },
  };
})();
