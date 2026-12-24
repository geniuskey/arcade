'use strict';
// Sea shanties in six-eight time, the sea itself, and every sound on board.
(() => {
  let ctx, master, music, noise, surf;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // Four bars of six eighths each. Chords are semitones above the root.
  const songs = {
    sail: { bpm: 108, root: 50, chords: [[0, 7, 12, 15], [-2, 5, 10, 14], [-4, 3, 8, 12], [-5, 2, 7, 11]], lead: [24, _, 24, 26, _, 27, 26, _, 22, 19, _, 22, 24, _, 20, 24, _, 27, 26, 24, 23, 19, _, _], b: [31, _, 31, 29, _, 27, 29, _, 26, 22, _, 26, 27, _, 24, 20, _, 24, 23, _, 26, 31, _, _] },
    chase: { bpm: 128, root: 52, chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [-2, 5, 10, 14]], lead: [24, 26, 27, 31, _, 27, 24, 26, 27, 22, _, _, 20, 24, 27, 32, _, 27, 29, 26, 22, 26, _, _], b: [36, _, 34, 31, _, 27, 31, _, 29, 27, _, 24, 27, 29, 27, 24, _, 20, 22, 26, 29, 34, _, _] },
    dark: { bpm: 88, root: 47, chords: [[0, 7, 12, 15], [1, 8, 13, 17], [0, 7, 12, 15], [-1, 6, 11, 14]], lead: [24, _, _, 27, _, _, 25, _, _, 20, _, _, 24, _, 22, 19, _, _, 23, _, _, 18, _, _], b: [31, _, _, 30, _, _, 29, _, 25, 20, _, _, 27, _, 24, 19, _, _, 26, _, 23, 18, _, _] },
    storm: { bpm: 138, root: 45, chords: [[0, 7, 12, 15], [0, 6, 12, 15], [-2, 5, 10, 13], [-1, 6, 11, 14]], lead: [24, _, 24, 27, _, 24, 30, _, 27, 24, _, 18, 22, _, 25, 29, _, 25, 23, 26, 30, 35, _, _], b: [36, 34, 36, 31, _, 27, 36, 34, 30, 27, _, 24, 34, _, 29, 25, _, 22, 26, _, 30, 23, _, _] },
    black: { bpm: 120, root: 48, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 8], [-5, 2, 7, 11]], lead: [24, _, 24, 24, _, 27, 32, _, 31, 27, _, 24, 29, _, 27, 24, _, 20, 23, _, 26, 31, 29, 26], b: [36, _, 35, 36, _, 31, 39, _, 36, 32, _, 27, 36, _, 32, 29, _, 32, 35, _, 31, 26, _, _] },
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
      music.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(),
        f = ctx.createBiquadFilter();
      s.buffer = noise;
      s.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 420;
      surf = ctx.createGain();
      surf.gain.value = 0;
      s.connect(f).connect(surf).connect(master);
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
  const boom = (level, wait = 0) => {
    tone(130, 0.5, 0.5 * level, { to: 32, wait });
    hiss(240, 0.45, 0.9 * level, { type: 'lowpass', wait });
    hiss(1500, 0.12, 0.35 * level, { wait });
  };

  let song = null,
    beat = 0,
    next = 0;
  function band(fever) {
    if (!ctx || !song) return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 20 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 24,
          bar = song.chords[Math.floor(i / 6)],
          round = Math.floor(beat / 24) % 8;
        // bass and drum on the two big beats, an accordion chord after them, a fiddle on top
        if (i % 3 === 0) voice(hz(song.root + bar[i % 6 ? 1 : 0] - 12), next, step * 2.2, 0.22, 'triangle', music);
        if (i % 3) for (const n of bar.slice(1)) voice(hz(song.root + n + 12), next, step * 0.8, 0.02, 'sawtooth', music);
        if (i % 6 === 0) voice(120, next, 0.15, 0.32, 'sine', music, 42);
        if (i % 6 === 3) rush(1500, next, 0.09, 0.12, 'bandpass', music);
        if (fever || i % 3 === 2) rush(7000, next, 0.03, 0.04, 'highpass', music);
        const tune = round % 4 > 1 ? song.b : song.lead;
        if (round && tune[i] !== null) voice(hz(song.root + tune[i]), next, step * 1.9, 0.07, 'triangle', music), voice(hz(song.root + tune[i] + 0.06), next, step * 1.5, 0.022, 'sawtooth', music);
      }
      beat++;
      next += step;
    }
  }

  let worked = 0;
  const play = {
    fire(d) {
      boom(d.by === 'me' ? 1 : 0.55);
      if (d.kind === 'chain') for (let i = 0; i < 4; i++) tone(1900 - i * 160, 0.07, 0.05, { type: 'square', wait: 0.06 + i * 0.05 });
      if (d.kind === 'fire') hiss(900, 0.6, 0.3, { q: 0.6 });
    },
    shot() {
      boom(0.42);
    },
    hit(d) {
      const hard = d.what === 'weak' || d.what === 'port';
      hiss(420, 0.22, hard ? 0.8 : 0.5, { type: 'lowpass' });
      tone(210, 0.16, 0.2, { type: 'square', to: 70 });
      if (hard) chord([79, 84], 0.05, 0.22, 0.09);
    },
    rip() {
      hiss(2600, 0.2, 0.3, { q: 0.7 });
    },
    clang() {
      tone(1320, 0.3, 0.14, { type: 'square', to: 1180 });
      tone(2210, 0.2, 0.09, { type: 'triangle' });
    },
    splash() {
      hiss(900, 0.45, 0.26, { q: 0.5 });
    },
    struck() {
      boom(0.8);
      for (let i = 0; i < 4; i++) hiss(700 + i * 260, 0.07, 0.4, { wait: 0.03 + i * 0.04 });
    },
    loaded() {
      tone(330, 0.06, 0.1, { type: 'square' });
      tone(500, 0.08, 0.1, { type: 'square', wait: 0.06 });
    },
    no() {
      tone(120, 0.12, 0.13, { type: 'square', to: 90 });
    },
    fixed() {
      chord([72, 79], 0.06, 0.2, 0.12);
      hiss(1200, 0.05, 0.4);
    },
    doused() {
      hiss(4200, 0.5, 0.3, { type: 'highpass' });
    },
    hiss() {
      hiss(4200, 0.5, 0.3, { type: 'highpass' });
    },
    swing(d) {
      hiss(3200, 0.09, 0.32, { type: 'highpass' });
      tone(d.dead ? 260 : 880, 0.14, 0.12, { type: d.dead ? 'sawtooth' : 'square', to: d.dead ? 80 : 640 });
    },
    stun() {
      tone(240, 0.28, 0.16, { type: 'sawtooth', to: 80 });
    },
    turn() {
      hiss(700, 1.1, 0.5, { q: 0.4 });
      tone(150, 0.7, 0.08, { type: 'sawtooth', to: 230 });
    },
    mark() {
      tone(988, 0.07, 0.05, { type: 'square' });
    },
    warn() {
      for (let i = 0; i < 3; i++) tone(1175, 0.3, 0.12, { type: 'triangle', wait: i * 0.2 }), tone(2350, 0.18, 0.04, { wait: i * 0.2 });
    },
    torp() {
      for (let i = 0; i < 4; i++) tone(560, 0.12, 0.09, { wait: i * 0.17, to: 420 });
    },
    burst() {
      boom(0.7);
    },
    blast() {
      boom(1.3);
      boom(0.9, 0.12);
    },
    rammed() {
      boom(1);
      for (let i = 0; i < 6; i++) hiss(500 + i * 200, 0.09, 0.5, { wait: i * 0.05 });
    },
    grab() {
      tone(60, 0.9, 0.35, { type: 'sawtooth', to: 110 });
      hiss(500, 0.8, 0.4);
    },
    crush() {
      boom(0.7);
    },
    smash() {
      hiss(900, 0.12, 0.6);
      tone(160, 0.14, 0.2, { type: 'square', to: 70 });
    },
    ink() {
      tone(300, 0.5, 0.2, { type: 'sawtooth', to: 60 });
      hiss(600, 0.5, 0.4);
    },
    dizzy() {
      chord([84, 81, 84, 81, 77], 0.09, 0.2, 0.09);
    },
    stopped() {
      chord([72, 76, 79], 0.06, 0.3, 0.1);
    },
    past() {
      hiss(1400, 0.5, 0.3);
    },
    phase() {
      boom(1.2);
      chord([48, 55, 60, 63], 0.1, 0.9, 0.12, 0.2);
    },
    boat() {
      tone(784, 0.5, 0.12, { type: 'triangle' });
      tone(784, 0.5, 0.12, { type: 'triangle', wait: 0.45 });
    },
    saved() {
      chord([67, 72, 76, 79, 84], 0.08, 0.6, 0.11);
    },
    beacon() {
      boom(0.35);
    },
    order() {
      chord([76, 81], 0.05, 0.12, 0.09);
    },
    sunk() {
      boom(1.3);
      boom(0.8, 0.22);
      chord([60, 64, 67, 72], 0.08, 0.7, 0.1, 0.5);
    },
    taken() {
      chord([67, 71, 74, 79, 83], 0.08, 0.7, 0.11);
    },
    over() {
      chord([62, 58, 55, 50], 0.2, 0.9, 0.14, 0.1);
      tone(180, 1.8, 0.2, { to: 34 });
      hiss(300, 1.8, 0.7, { type: 'lowpass' });
    },
    clear() {
      chord([62, 66, 69, 74, 78, 81], 0.09, 0.8, 0.1, 0.3);
    },
    home() {
      chord([62, 69, 74, 78, 76, 81, 86, 85, 90], 0.22, 1.6, 0.09);
      chord([38, 45], 0.9, 2.6, 0.16);
    },
  };
  window.SeaSound = {
    wake,
    play,
    song(id) {
      song = songs[id];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (ctx) for (const n of [music, surf]) n.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
    // Called every frame during play.
    tick(danger, work, dt) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      music.gain.setTargetAtTime(0.6, now, 0.3);
      surf.gain.setTargetAtTime(0.16 + 0.1 * Math.sin(now * 0.9) + danger * 0.35, now, 0.2);
      band(danger > 0.5);
      // hammer, bucket and pump go on as long as the hands do
      worked -= dt;
      if (work && worked <= 0) {
        worked = { fix: 0.24, douse: 0.3, pump: 0.42, rope: 0.3 }[work] || 9;
        if (work === 'fix') hiss(1700, 0.05, 0.5), tone(420, 0.05, 0.12, { type: 'square', to: 260 });
        else if (work === 'douse') hiss(2400, 0.2, 0.25);
        else if (work === 'pump') tone(170, 0.2, 0.1, { type: 'sawtooth', to: 260 }), hiss(700, 0.24, 0.25, { wait: 0.15 });
        else if (work === 'rope') tone(300, 0.1, 0.08, { type: 'sawtooth', to: 340 });
      }
    },
  };
})();
