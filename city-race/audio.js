'use strict';
// Rain, engines, sirens and a synthesizer in the night, all made on the spot.
(() => {
  let ctx, master, music, noise, engine, skid, rain, siren;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // bass: 8 eighths above the root of each bar; pad: chord; lead: 32 eighths above the song's root.
  const songs = {
    night: { bpm: 96, root: 45, bars: [0, -4, 3, -2], bass: [0, _, 0, 12, _, 0, 7, _], minor: [1, 0, 0, 0], lead: [24, _, _, 27, _, _, 31, _, 29, _, 27, _, _, _, _, _, 27, _, _, 31, _, _, 34, _, 33, _, 29, _, 26, _, _, _], drums: 1 },
    garage: { bpm: 84, root: 41, bars: [0, 5, -3, 7], bass: [0, _, _, 12, 7, _, _, 7], minor: [0, 0, 1, 0], lead: [28, _, 31, _, _, _, 28, _, 33, _, 31, _, _, _, _, _, 28, _, 26, _, 24, _, _, _, 26, _, 28, _, 31, _, _, _], drums: 0 },
    job: { bpm: 116, root: 40, bars: [0, 0, 3, 5], bass: [0, 0, 12, 0, 0, 12, 10, 12], minor: [1, 1, 0, 1], lead: [24, _, 31, _, 29, 27, _, 24, _, _, 27, _, 29, _, _, _, 31, _, 34, _, 31, 29, _, 27, 29, _, 27, 24, 22, _, _, _], drums: 1 },
    race: { bpm: 138, root: 42, bars: [0, 8, 3, -2], bass: [0, 0, 12, 0, 0, 12, 0, 7], minor: [1, 0, 0, 0], lead: [24, _, 24, 27, 31, _, 29, 27, 32, _, 31, _, 27, _, _, _, 31, _, 31, 34, 36, _, 34, 31, 29, _, 34, _, 33, 29, 26, _], drums: 2 },
    chase: { bpm: 148, root: 38, bars: [0, 0, 1, -2], bass: [0, 0, 0, 12, 0, 0, 13, 0], minor: [1, 1, 0, 0], lead: [24, _, 24, 25, _, 24, _, 31, 30, _, 27, _, 24, _, _, _, 25, _, 25, 29, _, 25, _, 32, 31, _, 29, _, 26, _, 22, _], drums: 2 },
    dawn: { bpm: 100, root: 48, bars: [0, 7, 9, 5], bass: [0, _, 7, 12, _, 7, 12, _], minor: [0, 0, 1, 0], lead: [28, _, _, 31, 36, _, 35, _, 31, _, _, _, 26, _, 28, _, 28, _, _, 33, 36, _, 38, _, 36, _, 33, _, 31, _, _, _], drums: 1 },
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
      const loop = (type, freq, q = 1) => {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = noise;
        s.loop = true;
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        g.gain.value = 0;
        s.connect(f).connect(g).connect(master);
        s.start();
        return { f, g };
      };
      skid = loop('bandpass', 1500, 3);
      rain = loop('highpass', 3200);
      const g = ctx.createGain(), f = ctx.createBiquadFilter();
      g.gain.value = 0;
      f.type = 'lowpass';
      f.frequency.value = 600;
      const oscs = ['sawtooth', 'square'].map((type, i) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = 48;
        o.detune.value = i * 8;
        o.connect(f);
        o.start();
        return o;
      });
      f.connect(g).connect(master);
      engine = { g, f, oscs };
      const o = ctx.createOscillator(), v = ctx.createGain();
      o.type = 'triangle';
      v.gain.value = 0;
      o.connect(v).connect(master);
      o.start();
      siren = { o, g: v };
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
    playing = '',
    beat = 0,
    next = 0;
  function band() {
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32, bar = i >> 3, round = Math.floor(beat / 32), root = song.root + song.bars[bar], low = song.bass[i % 8];
        if (low !== null) voice(hz(root + low - 12), next, step * 0.9, 0.15, 'sawtooth', music), voice(hz(root + low - 24), next, step, 0.13, 'triangle', music);
        if (i % 8 === 0) for (const n of [12, song.minor[bar] ? 15 : 16, 19]) voice(hz(root + n), next, step * 7.6, 0.035, 'sawtooth', music), voice(hz(root + n) * 1.006, next, step * 7.6, 0.03, 'triangle', music);
        // Quick notes climbing through the chord
        const arp = [12, song.minor[bar] ? 15 : 16, 19, 24][i % 4];
        voice(hz(root + arp + 12), next, step * 0.6, 0.022, 'square', music);
        const n = song.lead[i];
        if (round % 3 && n !== null) voice(hz(song.root + n), next, step * 1.9, 0.055, 'square', music), voice(hz(song.root + n + 12), next, step * 1.2, 0.024, 'triangle', music);
        if (song.drums) {
          if (i % 4 === 0) voice(140, next, 0.15, 0.4, 'sine', music, 42);
          if (i % 8 === 4 || (song.drums > 1 && round % 2 && i > 28)) rush(1700, next, 0.16, 0.24, 'bandpass', music, 0.6);
          if (song.drums > 1 || i % 2) rush(8500, next, 0.04, 0.05, 'highpass', music);
        }
      }
      beat++;
      next += step;
    }
  }
  const play = {
    count: () => tone(392, 0.2, 0.16, { type: 'square' }),
    go: () => tone(784, 0.6, 0.18, { type: 'square' }),
    near: (n) => tone(hz(74 + Math.min(12, n * 2)), 0.16, 0.12, { type: 'triangle' }),
    drift: (n) => chord([69 + Math.min(12, n * 2), 76 + Math.min(12, n * 2)], 0.05, 0.2, 0.09),
    bank: () => chord([79, 84, 88], 0.045, 0.22, 0.09),
    drop() {
      tone(300, 0.3, 0.12, { type: 'square', to: 90 });
    },
    hit(power) {
      const k = Math.min(1, power / 160);
      hiss(300, 0.16 + k * 0.3, 0.5 + k * 0.7, { type: 'lowpass' });
      hiss(2600, 0.1 + k * 0.2, 0.2 * k);
      tone(150, 0.2 + k * 0.2, 0.3 * k, { type: 'sawtooth', to: 44 });
    },
    crack: () => chord([98, 103, 95], 0.03, 0.12, 0.09),
    letter: () => chord([76, 81, 85, 88], 0.07, 0.5, 0.1),
    gate: () => chord([72, 79], 0.06, 0.3, 0.12),
    step: () => chord([67, 74, 79], 0.07, 0.4, 0.1),
    star() {
      tone(720, 0.35, 0.16, { type: 'square', to: 960 });
      tone(960, 0.35, 0.16, { type: 'square', to: 720, wait: 0.35 });
    },
    lost: () => chord([64, 71, 76, 80], 0.09, 0.7, 0.1),
    flat() {
      for (let i = 0; i < 4; i++) hiss(900, 0.07, 0.8, { wait: i * 0.05 });
      hiss(500, 0.8, 0.5, { wait: 0.2 });
    },
    honk() {
      for (const f of [349, 440]) tone(f, 0.28, 0.06, { type: 'square' });
    },
    radio() {
      hiss(2400, 0.09, 0.22, { q: 5 });
      tone(1180, 0.07, 0.07, { type: 'square', wait: 0.09 });
    },
    buy() {
      hiss(3200, 0.07, 0.3, { q: 4 });
      hiss(2600, 0.07, 0.3, { q: 4, wait: 0.11 });
      chord([67, 74], 0.06, 0.3, 0.08, 0.2);
    },
    hurry: () => [0, 0.18].forEach((wait) => tone(880, 0.1, 0.13, { type: 'square', wait })),
    win() {
      chord([57, 64, 69, 72, 76, 81], 0.09, 0.9, 0.11);
      chord([45, 52], 0.4, 1.4, 0.16);
    },
    lose: () => chord([64, 60, 57, 52], 0.15, 0.6, 0.11),
  };
  window.CitySound = {
    wake,
    play,
    song(id) {
      if (playing === id) return;
      playing = id;
      song = songs[id];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.12;
    },
    quiet() {
      if (!ctx) return;
      for (const g of [music, skid.g, rain.g, engine.g, siren.g]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    },
    // Called every frame; without a game only the music and the rain go on.
    tick(game, gas) {
      if (!ctx) return;
      const now = ctx.currentTime, set = (p, v, t = 0.08) => p.setTargetAtTime(v, now, t);
      set(master.gain, hush() ? 0 : 0.8, 0.05);
      set(music.gain, game ? 0.36 : 0.44, 0.3);
      set(rain.g.gain, 0.02, 0.4);
      if (song) band();
      if (!game) return [skid, engine, siren].forEach((s) => set(s.g.gain, 0));
      const { me } = game, v = Math.hypot(me.vx, me.vy);
      const gear = v / 58, rev = 0.4 + (gear % 1) * 0.55 + Math.min(0.25, gear * 0.05);
      for (const o of engine.oscs) set(o.frequency, 40 + rev * 80, 0.05);
      set(engine.f.frequency, 380 + rev * 800 + (gas ? 500 : 0) + game.heat * 6, 0.06);
      set(engine.g.gain, gas ? 0.085 : 0.05);
      set(skid.g.gain, Math.min(0.16, Math.max(0, Math.abs(me.slide) - 40) / 700), 0.05);
      const near = Math.min(700, ...game.cars.filter((c) => c.role === 'cop' && !c.idle).map((c) => Math.hypot(c.x - me.x, c.y - me.y)));
      set(siren.g.gain, game.stars ? 0.075 * (1 - near / 700) ** 1.5 : 0, 0.15);
      siren.o.frequency.setTargetAtTime(700 + 260 * Math.sin(now * 4.2), now, 0.03);
    },
  };
})();
