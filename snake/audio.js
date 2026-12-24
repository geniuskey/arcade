'use strict';
// The band of the night sky, played note by note, and every sound of the serpent.
(() => {
  let ctx, master, music, noise, roar;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Each song: chords of the bar (semitones above the root), a melody of 32 eighths and its speed.
  const _ = null;
  const songs = [
    // the green night, two mouths, stone maze, red scales, dark sea, heart of the galaxy
    { bpm: 112, root: 57, chords: [[0, 4, 7, 12], [5, 9, 12, 17], [-3, 0, 4, 9], [7, 11, 14, 19]], lead: [12, _, 16, 19, _, 16, 14, _, 17, _, 21, _, 19, 17, _, _, 16, _, 12, 16, _, 19, 21, _, 19, _, 14, _, 11, 14, _, _] },
    { bpm: 104, root: 61, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -4, 0, 3], [-2, 2, 5, 9]], lead: [15, _, _, 19, 22, _, 19, _, 15, _, _, 12, 15, _, _, _, 17, _, _, 20, 24, _, 20, _, 21, _, 17, _, 14, _, 17, _] },
    { bpm: 92, root: 55, chords: [[0, 3, 7, 12], [0, 3, 8, 12], [-2, 3, 7, 10], [-5, 2, 7, 11]], lead: [12, _, 7, _, 12, 15, 14, _, 15, _, 8, _, 15, 17, 15, _, 14, _, 10, _, 15, 14, 10, _, 11, _, _, 14, _, 19, _, _] },
    { bpm: 132, root: 52, chords: [[0, 3, 7, 12], [0, 3, 7, 12], [1, 5, 8, 13], [-2, 1, 5, 10]], lead: [12, 13, _, 12, _, 8, 7, _, 12, _, 15, 13, 12, _, 8, _, 13, 15, _, 13, _, 12, 8, _, 10, _, 13, _, 17, 15, 13, _] },
    { bpm: 76, root: 58, chords: [[0, 7, 10, 14], [-4, 3, 8, 12], [-5, 2, 7, 10], [-7, 0, 5, 8]], lead: [_, _, 19, _, _, 22, _, _, _, _, 20, _, 15, _, _, _, _, _, 14, _, _, 19, _, _, 17, _, _, _, 12, _, _, _] },
    { bpm: 122, root: 59, chords: [[0, 3, 7, 14], [-4, 0, 7, 12], [3, 7, 10, 15], [-2, 5, 9, 14]], lead: [19, _, 14, _, 15, 19, _, 22, 19, _, 15, _, 12, _, _, _, 22, _, 19, _, 15, 19, _, 26, 24, _, 21, _, 17, _, 14, _] },
    // a boss, the last boss, the endless night
    { bpm: 148, root: 50, chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-2, 5, 10, 13], [1, 8, 13, 17]], lead: [24, _, 27, 24, _, 22, 19, _, 24, _, 27, 30, _, 27, 24, _, 22, _, 25, 22, _, 19, 17, _, 25, _, 29, 25, 32, _, 29, _] },
    { bpm: 138, root: 47, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 5, 8, 12], [-1, 6, 11, 14]], lead: [27, _, _, 24, _, _, 31, _, 27, _, _, 20, _, 24, _, _, 29, _, _, 24, _, _, 32, _, 30, _, 27, _, 23, _, 26, _] },
    { bpm: 118, root: 60, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], lead: [12, _, 15, _, 19, _, 15, 12, 15, _, 12, _, 8, _, _, _, 19, _, 22, _, 26, _, 22, 19, 21, _, 17, _, 14, 17, _, _] },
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

  // Notes that fit the running song, so that catching things plays along with it.
  const tune = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const minor = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  const step = (i) => (song ? song.root + (song.chords[0][1] === 4 ? tune : minor)[Math.min(i, 10)] : 60);
  const play = {
    bite() {
      hiss(2400, 0.05, 0.3, { q: 2 });
      tone(420, 0.09, 0.1, { type: 'square', to: 660 });
    },
    sip(kind) {
      tone(hz(step(5) + 12), 0.2, 0.07, { type: 'triangle' });
      if (kind) tone(hz(step(7) + 12), 0.24, 0.06, { type: 'triangle', wait: 0.06 });
    },
    // An empty loop only ticks; each thing caught adds a note.
    loop({ n }) {
      if (!n) return tone(520, 0.08, 0.05, { type: 'triangle', to: 700 });
      for (let i = 0; i < Math.min(9, n + 2); i++) tone(hz(step(i + 2) + 12), 0.5, 0.085, { type: 'triangle', wait: i * 0.045 });
      tone(120, 0.3, 0.3, { to: 50 });
      hiss(5200, 0.35, 0.07, { type: 'highpass' });
    },
    star() {
      chord([step(5), step(7), step(8), step(10)].map((k) => k + 12), 0.07, 0.9, 0.08, 0.08);
    },
    faint() {
      chord([step(3), step(6), step(9)].map((k) => k + 24), 0.11, 1, 0.05, 0.05);
    },
    secret() {
      chord([69, 73, 76, 81, 85, 88, 93], 0.09, 1.6, 0.08, 0.2);
    },
    awake() {
      chord([step(0), step(3), step(5), step(8), step(10)].map((k) => k + 12), 0.05, 0.9, 0.1, 0.05);
      hiss(3000, 0.5, 0.12, { q: 0.5 });
    },
    seal() {
      tone(180, 0.5, 0.2, { type: 'sawtooth', to: 60 });
      hiss(900, 0.4, 0.4);
    },
    gates() {
      chord([60, 64, 67, 72], 0.08, 0.6, 0.09, 0.2);
      hiss(1200, 0.7, 0.3, { q: 0.4, wait: 0.1 });
    },
    shut() {
      tone(60, 0.7, 0.3, { to: 400 });
    },
    dash() {
      hiss(1300, 0.3, 0.4, { q: 0.6 });
      tone(200, 0.22, 0.1, { type: 'sawtooth', to: 640 });
    },
    dry() {
      tone(160, 0.1, 0.08, { type: 'square', to: 120 });
    },
    warp() {
      tone(300, 0.35, 0.12, { to: 1200 });
      tone(900, 0.4, 0.07, { to: 240, wait: 0.05 });
    },
    bump() {
      tone(130, 0.09, 0.14, { to: 70 });
    },
    cling() {
      tone(700, 0.06, 0.09, { type: 'square', to: 500 });
      tone(700, 0.06, 0.09, { type: 'square', to: 500, wait: 0.1 });
    },
    shake() {
      hiss(1800, 0.12, 0.2);
    },
    bonk() {
      tone(300, 0.16, 0.18, { type: 'square', to: 90 });
      chord([88, 85, 88], 0.09, 0.14, 0.04, 0.1);
    },
    crack() {
      hiss(3000, 0.12, 0.4, { q: 2 });
      tone(900, 0.12, 0.1, { type: 'square', to: 300 });
    },
    slay() {
      tone(420, 0.14, 0.14, { type: 'square', to: 110 });
      hiss(900, 0.08, 0.3);
    },
    block() {
      tone(900, 0.4, 0.13, { type: 'triangle', to: 1300 });
      hiss(4000, 0.2, 0.2);
    },
    prick() {
      hiss(3600, 0.09, 0.3, { type: 'highpass' });
      tone(800, 0.12, 0.12, { type: 'sawtooth', to: 200 });
    },
    ember() {
      hiss(2200, 0.12, 0.15);
      tone(700, 0.12, 0.05, { type: 'sawtooth', to: 300 });
    },
    pop() {
      tone(900, 0.05, 0.05, { to: 1500 });
    },
    spit() {
      tone(240, 0.1, 0.08, { type: 'square', to: 420 });
    },
    glare() {
      tone(1500, 0.16, 0.05, { type: 'sawtooth', to: 1900 });
    },
    stolen() {
      tone(520, 0.12, 0.06, { type: 'square', to: 260 });
    },
    hurt() {
      tone(210, 0.34, 0.22, { type: 'sawtooth', to: 58 });
      hiss(420, 0.22, 0.45);
    },
    cut() {
      hiss(2600, 0.1, 0.35, { q: 1.4 });
      tone(330, 0.3, 0.16, { type: 'sawtooth', to: 90 });
    },
    warn() {
      for (const wait of [0, 0.16]) tone(1100, 0.09, 0.07, { type: 'square', wait });
    },
    rush() {
      hiss(700, 0.6, 0.5, { q: 0.5 });
      tone(90, 0.6, 0.2, { type: 'sawtooth', to: 220 });
    },
    thud() {
      tone(110, 0.4, 0.45, { to: 34 });
      hiss(180, 0.4, 0.7, { type: 'lowpass' });
    },
    clink() {
      tone(1400, 0.25, 0.08, { type: 'triangle', to: 1360 });
      tone(2110, 0.18, 0.05, { type: 'triangle' });
    },
    wrap() {
      chord([76, 79, 83], 0.05, 0.4, 0.08);
      hiss(2000, 0.3, 0.2);
    },
    burst() {
      hiss(1500, 0.3, 0.4);
    },
    dim() {
      tone(800, 0.8, 0.14, { type: 'triangle', to: 60 });
    },
    ripple() {
      tone(150, 0.4, 0.14, { type: 'triangle', to: 320 });
    },
    free() {
      chord([72, 79, 84], 0.06, 0.7, 0.09);
    },
    bare() {
      tone(60, 1, 0.35, { to: 240 });
      hiss(600, 0.9, 0.6);
    },
    mend() {
      tone(300, 0.7, 0.14, { type: 'sawtooth', to: 80 });
    },
    ringed() {
      tone(500, 0.3, 0.12, { type: 'sawtooth', to: 250 });
    },
    bosshit() {
      tone(300, 0.9, 0.26, { type: 'sawtooth', to: 38 });
      hiss(700, 0.6, 0.6);
      hiss(130, 0.9, 0.9, { type: 'lowpass' });
    },
    bossdead() {
      for (let i = 0; i < 6; i++) hiss(300 + i * 160, 0.3, 0.5, { wait: i * 0.18 });
      chord([60, 64, 67, 72, 76, 79], 0.12, 1.2, 0.1, 0.5);
    },
    calm() {
      chord([64, 71, 76, 83], 0.3, 2.4, 0.09, 0.4);
    },
    hug() {
      chord([60, 64, 67, 71, 74, 79, 83], 0.16, 2.6, 0.09);
    },
    figure() {
      chord([60, 67, 72, 76, 79, 84, 88], 0.08, 1.2, 0.1, 0.25);
    },
    turn() {
      chord([72, 79, 77, 84], 0.09, 0.5, 0.08);
    },
    over() {
      chord([64, 60, 57, 52], 0.14, 0.7, 0.13, 0.1);
      tone(300, 1.1, 0.12, { to: 50 });
    },
    clear() {
      tone(200, 0.55, 0.12, { type: 'triangle', to: 900 });
      chord([72, 76, 79, 84, 88], 0.07, 0.9, 0.09, 0.3);
    },
    home() {
      chord([60, 67, 72, 76, 74, 79, 84, 83, 88], 0.22, 1.6, 0.09);
      chord([36, 43], 0.9, 2.4, 0.16);
    },
  };
  window.SerpentSound = {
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
