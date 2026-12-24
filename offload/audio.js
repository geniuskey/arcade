'use strict';
// Engines, dirt and a dusty band, all made on the spot.
(() => {
  let ctx, master, music, noise, engines, skid, wind;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // riff: 16 eighths of bass above the root of each bar; bars: roots; lead: 32 eighths.
  const songs = {
    garage: { bpm: 92, root: 45, bars: [0, 5, 3, 7], riff: [0, _, 12, _, 7, _, 10, 12], lead: [24, _, 27, _, 31, _, 29, 27, 29, _, _, _, 24, _, _, _, 27, _, 31, _, 34, _, 31, 27, 31, _, 29, _, 26, _, _, _], soft: true },
    canyon: { bpm: 152, root: 40, bars: [0, 0, 5, 3], riff: [0, 0, 12, 0, 10, 0, 7, 10], lead: [24, _, 24, 27, 29, _, 27, 24, 22, _, 24, _, _, _, 19, 22, 29, _, 29, 31, 33, _, 31, 29, 27, _, 31, _, 27, 24, 22, _] },
    dunes: { bpm: 144, root: 38, bars: [0, 1, 0, -2], riff: [0, _, 12, 0, 13, 12, 7, _], lead: [24, 25, 28, _, 29, 28, 25, 24, 25, _, 29, _, 31, 29, 28, _, 24, 25, 28, _, 31, _, 32, 31, 29, _, 28, 25, 24, _, _, _] },
    jungle: { bpm: 158, root: 43, bars: [0, 5, 0, 7], riff: [0, 12, _, 0, 7, _, 9, 12], lead: [24, _, 28, 31, _, 28, _, 24, 29, _, 33, 36, _, 33, _, 29, 24, 26, 28, _, 31, _, 33, 31, 31, _, 35, _, 33, 31, 28, 26] },
    snow: { bpm: 150, root: 42, bars: [0, -4, 3, -2], riff: [0, 0, 7, 0, 12, 0, 7, 12], lead: [31, _, 27, _, 24, _, 26, 27, 27, _, 24, _, 20, _, _, _, 34, _, 31, _, 27, _, 29, 31, 29, _, 26, _, 22, _, 26, _] },
    volcano: { bpm: 164, root: 36, bars: [0, 0, 1, -2], riff: [0, 0, 0, 12, 0, 0, 13, 6], lead: [24, _, 24, _, 30, _, 27, 24, 24, _, 24, _, 31, 30, 27, _, 25, _, 25, _, 32, _, 29, 25, 22, _, 26, _, 29, _, 34, _] },
    night: { bpm: 168, root: 41, bars: [0, 8, 3, 10], riff: [0, 12, 0, 12, 0, 12, 7, 12], lead: [24, _, _, 27, 31, _, 29, 27, 32, _, _, 31, 27, _, _, _, 27, _, _, 31, 34, _, 32, 31, 29, _, 34, _, 38, 36, 34, _] },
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
      const loop = (type, freq) => {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = noise;
        s.loop = true;
        f.type = type;
        f.frequency.value = freq;
        g.gain.value = 0;
        s.connect(f).connect(g).connect(master);
        s.start();
        return { f, g };
      };
      skid = loop('bandpass', 700);
      wind = loop('lowpass', 500);
      engines = [0, 1].map(() => {
        const g = ctx.createGain(), f = ctx.createBiquadFilter();
        g.gain.value = 0;
        f.type = 'lowpass';
        f.frequency.value = 700;
        const oscs = ['sawtooth', 'square'].map((type, i) => {
          const o = ctx.createOscillator();
          o.type = type;
          o.frequency.value = 50;
          o.detune.value = i * 9;
          o.connect(f);
          o.start();
          return o;
        });
        f.connect(g).connect(master);
        return { g, f, oscs };
      });
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to = master) {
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

  let song = null,
    beat = 0,
    next = 0;
  function band() {
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32, round = Math.floor(beat / 32), root = song.root + song.bars[i >> 3], low = song.riff[i % 8];
        if (low !== null) voice(hz(root + low), next, step * 0.95, 0.13, 'sawtooth', music), voice(hz(root + low - 12), next, step, 0.12, 'triangle', music);
        if (!song.soft && (i % 8 === 0 || i % 8 === 3 || i % 8 === 6)) for (const k of [12, 19]) voice(hz(root + k), next, step * 1.6, 0.036, 'square', music);
        if (round % 3 && song.lead[i] !== null) voice(hz(song.root + song.lead[i]), next, 0.3, song.soft ? 0.05 : 0.06, 'square', music), voice(hz(song.root + song.lead[i] + 12), next, 0.2, 0.03, 'triangle', music);
        if (i % 4 === 0) voice(150, next, 0.14, 0.42, 'sine', music, 44);
        if (i % 8 === 4 || (round % 4 === 3 && i > 27)) rush(1500, next, 0.13, 0.24, 'bandpass', music, 0.7);
        rush(8500, next, i % 2 ? 0.05 : 0.025, song.soft ? 0.03 : 0.055, 'highpass', music);
      }
      beat++;
      next += step;
    }
  }

  const play = {
    count() {
      tone(392, 0.22, 0.16, { type: 'square' });
    },
    go() {
      tone(784, 0.6, 0.18, { type: 'square' });
    },
    perfect() {
      chord([76, 81, 88], 0.05, 0.35, 0.12);
      hiss(160, 0.2, 0.6, { type: 'lowpass' });
    },
    land() {
      hiss(200, 0.18, 0.6, { type: 'lowpass' });
    },
    rough() {
      hiss(240, 0.3, 1, { type: 'lowpass' });
      tone(130, 0.25, 0.25, { type: 'sawtooth', to: 48 });
    },
    crash() {
      hiss(320, 0.5, 1.1, { type: 'lowpass' });
      hiss(2400, 0.25, 0.3);
      tone(160, 0.5, 0.3, { type: 'sawtooth', to: 34 });
    },
    fall() {
      tone(520, 0.6, 0.12, { to: 70 });
      hiss(260, 0.4, 0.9, { type: 'lowpass', wait: 0.3 });
    },
    burn() {
      hiss(1200, 0.5, 0.5);
      tone(200, 0.3, 0.2, { type: 'sawtooth', to: 500 });
    },
    bump() {
      hiss(480, 0.12, 0.8);
      tone(180, 0.1, 0.2, { type: 'square', to: 80 });
    },
    nitro() {
      hiss(900, 0.6, 0.5, { q: 0.6 });
      tone(120, 0.5, 0.12, { type: 'sawtooth', to: 420 });
    },
    lap() {
      chord([72, 76, 79], 0.08, 0.35, 0.1);
    },
    buy() {
      hiss(3200, 0.07, 0.3, { q: 4 });
      hiss(2600, 0.07, 0.3, { q: 4, wait: 0.11 });
      chord([67, 74], 0.06, 0.3, 0.08, 0.2);
    },
    win() {
      chord([60, 64, 67, 72, 76, 79, 84], 0.1, 0.9, 0.12);
      chord([36, 43], 0.7, 1.6, 0.18);
    },
    finish() {
      chord([67, 72, 71, 67], 0.13, 0.6, 0.1);
    },
  };
  let burning = [];
  window.OffroadSound = {
    wake,
    play,
    song(id) {
      song = songs[id];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (!ctx) return;
      for (const g of [music, skid.g, wind.g, ...engines.map((e) => e.g)]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    },
    // Called every frame during play, or without a race for the garage.
    tick(race) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      music.gain.setTargetAtTime(race ? 0.36 : 0.42, now, 0.3);
      if (song) band();
      if (!race) return;
      let slide = 0,
        fast = 0;
      race.players.forEach((c, i) => {
        const e = engines[i],
          gears = c.v / 15,
          rev = c.air ? 1.15 : 0.42 + (gears % 1) * 0.5 + Math.min(0.3, gears * 0.06);
        const f = 42 + rev * 88;
        for (const o of e.oscs) o.frequency.setTargetAtTime(f, now, 0.05);
        e.f.frequency.setTargetAtTime(420 + rev * 900 + (c.burn ? 900 : 0), now, 0.06);
        e.g.gain.setTargetAtTime(race.players.length > 1 ? 0.05 : 0.075, now, 0.1);
        slide = Math.max(slide, c.air ? 0 : c.drift ? 0.2 : c.on !== 'dirt' ? 0.14 : c.v > 5 ? 0.035 : 0);
        fast = Math.max(fast, (c.v / 70) ** 2 * (c.air ? 0.34 : 0.16));
        if (c.burn && !burning[i]) play.nitro();
        burning[i] = c.burn;
      });
      skid.g.gain.setTargetAtTime(slide, now, 0.05);
      wind.g.gain.setTargetAtTime(fast, now, 0.1);
    },
  };
})();
