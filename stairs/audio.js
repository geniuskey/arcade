'use strict';
// The climb plays the music: every step is the next note of the world's tune.
(() => {
  let ctx, master, noise, air, rumble;
  const hush = () => ArcadePlay.muted;

  // Each tune: a scale, 32 steps of melody (degrees, . rests on the last note's third) and a bass note for every 8.
  const tunes = [
    { root: 62, scale: [0, 2, 4, 7, 9], line: [0, 2, 4, 5, 4, 2, 3, 2, 1, 2, 3, 5, 4, 3, 2, 1, 0, 2, 4, 5, 7, 6, 5, 4, 3, 5, 4, 2, 1, 2, 1, 0], bass: [0, -3, -5, -7], wave: 'triangle' },
    { root: 65, scale: [0, 2, 4, 6, 7, 9, 11], line: [0, 4, 2, 4, 6, 5, 4, 2, 1, 4, 3, 4, 6, 7, 6, 4, 5, 4, 2, 4, 7, 8, 7, 5, 4, 6, 4, 3, 2, 1, 2, 0], bass: [0, 2, -3, -5], wave: 'triangle' },
    { root: 57, scale: [0, 2, 3, 5, 7, 8, 11], line: [0, 2, 4, 2, 7, 6, 4, 2, 5, 4, 3, 5, 4, 2, 1, 2, 0, 2, 4, 7, 9, 8, 7, 6, 7, 5, 4, 3, 2, 1, 6, 7], bass: [0, -4, -7, -5], wave: 'sawtooth' },
    { root: 60, scale: [0, 2, 3, 5, 7, 9, 10], line: [0, 4, 7, 4, 2, 4, 7, 4, 1, 3, 5, 3, 6, 5, 4, 3, 0, 4, 7, 4, 9, 7, 6, 4, 5, 3, 4, 2, 3, 1, 2, 0], bass: [0, -2, -4, -5], wave: 'square' },
    { root: 64, scale: [0, 3, 5, 7, 10], line: [0, 2, 3, 5, 4, 3, 5, 7, 6, 5, 3, 5, 4, 2, 3, 1, 0, 3, 5, 6, 8, 7, 5, 6, 5, 3, 4, 2, 3, 2, 1, 0], bass: [0, -4, -7, -2], wave: 'triangle' },
  ];
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const pitch = (tune, degree) => {
    const n = tune.scale.length;
    return tune.root + tune.scale[((degree % n) + n) % n] + 12 * Math.floor(degree / n);
  };

  function wake() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = hush() ? 0 : 0.8;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const loop = (type, freq) => {
        const s = ctx.createBufferSource(),
          f = ctx.createBiquadFilter(),
          g = ctx.createGain();
        s.buffer = noise;
        s.loop = true;
        f.type = type;
        f.frequency.value = freq;
        g.gain.value = 0;
        s.connect(f).connect(g).connect(master);
        s.start();
        return { f, g };
      };
      air = loop('bandpass', 420); // high wind
      rumble = loop('lowpass', 95); // the dark
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(master);
    return g;
  }
  function tone(f, length, level, { type = 'sine', to = f, wait = 0 } = {}) {
    if (!ctx || hush()) return;
    const at = ctx.currentTime + wait,
      o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(out(level, at, length));
    o.start(at);
    o.stop(at + length);
  }
  function hiss(f, length, level, { q = 1, wait = 0, type = 'bandpass' } = {}) {
    if (!ctx || hush()) return;
    const at = ctx.currentTime + wait,
      s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter();
    s.buffer = noise;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    s.connect(b).connect(out(level, at, length));
    s.start(at, Math.random());
    s.stop(at + length);
  }
  const chord = (notes, gap, length, level, wait = 0) =>
    notes.forEach((n, i) => tone(hz(n), length, level, { type: 'triangle', wait: wait + i * gap }));

  let note = 0;
  const play = {
    step(theme, combo, leap, wind) {
      const tune = tunes[theme],
        i = note++ % 32,
        degree = tune.line[i];
      const f = hz(pitch(tune, degree) + (wind ? 12 : 0));
      const thin = tune.wave === 'triangle' ? 1 : 0.42;
      tone(f, 0.42, 0.15 * thin, { type: tune.wave });
      tone(f * 2, 0.2, 0.045);
      if (combo >= 12) tone(hz(pitch(tune, degree + 2)), 0.34, 0.05 * thin, { type: tune.wave });
      if (combo >= 30) tone(f * 4, 0.12, 0.022, { wait: 0.03 });
      if (i % 4 === 0) tone(hz(pitch(tune, tune.bass[i >> 3]) - 24), 0.6, 0.24, { type: 'triangle' });
      // Feet: stone, and a beat that builds with the combo
      hiss(leap ? 260 : 700, 0.05, leap ? 0.4 : 0.14, { type: 'lowpass' });
      if (combo >= 8 && i % 2 === 0) tone(120, 0.1, 0.24, { to: 48 });
      if (combo >= 20 && i % 2) hiss(7000, 0.035, 0.07, { type: 'highpass' });
      if (leap) tone(f / 2, 0.16, 0.08, { type: 'triangle', to: f });
    },
    hop() {
      tone(240, 0.1, 0.05, { to: 330 });
    },
    star(n) {
      tone(hz(86 + [0, 2, 4, 7][n % 4]), 0.3, 0.05);
      tone(hz(98 + [0, 2, 4, 7][n % 4]), 0.2, 0.025, { wait: 0.04 });
    },
    heart() {
      chord([72, 76, 79], 0.07, 0.4, 0.09);
    },
    shard() {
      chord([69, 74, 78, 81, 86], 0.09, 1.2, 0.09);
      hiss(6000, 0.8, 0.06, { type: 'highpass' });
    },
    wind() {
      hiss(900, 0.9, 0.35, { q: 0.7 });
      chord([62, 69, 74, 78, 81, 86], 0.045, 0.7, 0.08);
    },
    windEnd() {
      hiss(500, 0.4, 0.14);
    },
    calm() {
      chord([74, 81], 0.08, 0.7, 0.06);
    },
    hurt(why) {
      tone(190, 0.32, 0.22, { type: 'sawtooth', to: 62 });
      hiss(why === 'bolt' ? 2200 : 420, 0.22, 0.4);
    },
    warn() {
      tone(1400, 0.08, 0.05, { type: 'square' });
      tone(1400, 0.08, 0.05, { type: 'square', wait: 0.16 });
    },
    bolt() {
      hiss(3200, 0.12, 0.5, { type: 'highpass' });
      hiss(150, 0.9, 0.9, { type: 'lowpass', wait: 0.03 });
    },
    sprint() {
      chord([64, 67, 71, 76, 79, 83], 0.08, 0.8, 0.08);
    },
    height() {
      chord([74, 78, 81], 0.06, 0.4, 0.06);
    },
    over() {
      chord([62, 58, 55, 50], 0.14, 0.7, 0.13, 0.1);
      tone(300, 1.1, 0.14, { to: 50 });
    },
    clear() {
      chord([62, 66, 69, 74, 78, 81], 0.1, 1.1, 0.1);
      hiss(5000, 1.1, 0.05, { type: 'highpass' });
    },
    home() {
      chord([62, 69, 74, 78, 76, 74, 81, 78, 86], 0.22, 1.6, 0.09);
      chord([38, 45], 0.9, 2.4, 0.16);
    },
  };
  window.StairsSound = {
    wake,
    play,
    restart() {
      note = 0;
    },
    quiet() {
      if (ctx) for (const n of [air, rumble]) n.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
    // Called every frame during play.
    ambience(game, t) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      air.f.frequency.setTargetAtTime(game.wind ? 1100 : 420 + Math.sin(t * 0.7) * 160, now, 0.2);
      air.g.gain.setTargetAtTime(game.wind ? 0.16 : 0.035, now, 0.2);
      rumble.g.gain.setTargetAtTime(game.danger ** 1.4 * 1.5, now, 0.12);
    },
  };
})();
