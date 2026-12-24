'use strict';
// Bells for the merges, a slow band for thinking, drums when a guardian draws breath.
(() => {
  let ctx, master, music, echo, noise;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // Four bars of chords (semitones above the root) and 32 eighths of tune.
  const songs = {
    map: { bpm: 72, root: 57, soft: true, chords: [[0, 7, 12, 16], [5, 9, 12, 17], [-3, 4, 9, 12], [-5, 2, 7, 11]], lead: [16, _, _, _, 19, _, 21, _, 24, _, _, 21, _, _, 17, _, 16, _, _, 12, _, _, 9, _, 11, _, 14, _, _, _, _, _] },
    sand: { bpm: 92, root: 54, chords: [[0, 3, 7, 12], [-2, 3, 5, 10], [-4, 3, 8, 12], [-5, 2, 7, 10]], lead: [12, _, _, 15, 14, _, 12, _, 10, _, 7, _, 10, _, _, _, 8, _, 12, _, 15, _, 14, 12, 14, _, _, 10, 7, _, _, _] },
    ring: { bpm: 96, root: 59, chords: [[0, 7, 10, 14], [-4, 3, 7, 12], [3, 7, 10, 15], [-2, 5, 9, 14]], lead: [19, _, 14, _, _, 17, 15, _, 12, _, _, 15, _, 19, _, _, 22, _, 19, _, 15, _, 17, _, 14, _, _, 12, 14, _, _, _] },
    deep: { bpm: 104, root: 52, chords: [[0, 7, 12, 15], [1, 8, 13, 17], [0, 7, 12, 15], [-2, 5, 10, 14]], lead: [24, _, _, 22, 19, _, 15, _, 17, _, 20, _, 25, _, _, _, 24, _, 27, _, 22, _, 19, _, 17, _, 22, _, 19, _, _, _] },
    boss: { bpm: 126, root: 50, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 8], [-5, 2, 7, 11]], lead: [12, 12, _, 15, _, 12, 19, _, 20, _, 19, 15, _, 12, _, _, 17, 17, _, 20, _, 17, 24, _, 23, _, 19, _, 14, _, 11, _] },
    calm: { bpm: 84, root: 60, chords: [[0, 7, 11, 16], [-3, 4, 7, 12], [-7, 0, 5, 9], [-5, 2, 7, 14]], lead: [_, _, 19, _, 23, _, _, 16, _, _, 19, _, 14, _, _, _, _, _, 17, _, 21, _, 24, _, 23, _, _, _, 19, _, _, _] },
    dawn: { bpm: 76, root: 60, soft: true, chords: [[0, 7, 12, 16], [5, 12, 17, 21], [-3, 4, 9, 12], [2, 7, 11, 17]], lead: [24, _, 28, _, 31, _, _, 29, 28, _, 26, _, 24, _, _, _, 21, _, 24, _, 28, _, 26, 24, 26, _, _, _, 23, _, _, _] },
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
      echo.delayTime.value = 0.33;
      back.gain.value = 0.36;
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
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32,
          bar = song.chords[i >> 3],
          round = Math.floor(beat / 32);
        if (song.soft ? i % 8 === 0 : i % 8 === 0 || i % 8 === 5) voice(hz(song.root + bar[0] - 12), next, step * (song.soft ? 7 : 3), 0.17, 'triangle', music);
        if (song.soft ? i % 2 === 0 : true) voice(hz(song.root + bar[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] + 12), next, 0.34, 0.028, 'sine', music);
        if (round % 4 && song.lead[i] !== null) voice(hz(song.root + song.lead[i]), next, 0.7, 0.062, 'triangle', music), voice(hz(song.root + song.lead[i] + 12), next, 0.4, 0.018, 'sine', music);
        if (!song.soft) {
          if (i % 8 === 0 || (song === songs.boss && i % 4 === 0)) voice(112, next, 0.14, 0.22, 'sine', music, 42);
          if (i % 8 === 4) rush(1500, next, 0.12, 0.06, 'bandpass', music);
          if (i % 2) rush(9000, next, 0.03, 0.022, 'highpass', music);
          // a guardian draws breath
          if (heat && i % 2 === 0) voice(78, next, 0.2, 0.2 * heat, 'square', music, 52);
        }
      }
      beat++;
      next += step;
    }
  }
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  const play = {
    slide: () => hiss(900, 0.05, 0.05),
    nudge: () => tone(130, 0.07, 0.07, { type: 'square', to: 100 }),
    merge(v, n = 2) {
      // every doubling is a step up the scale
      const s = Math.min(12, Math.round(Math.log2(v)) - 2);
      tone(hz(60 + scale[Math.max(0, s)]), 0.4, 0.13, { type: 'triangle' });
      tone(hz(72 + scale[Math.max(0, s)]), 0.24, 0.05);
      if (n > 2) tone(hz(67 + scale[Math.max(0, s)]), 0.45, 0.1, { type: 'triangle', wait: 0.06 });
      if (v >= 64) hiss(5000, 0.25, 0.09, { type: 'highpass' });
      if (v >= 256) tone(92, 0.5, 0.3, { to: 36 }), chord([72, 76, 79, 84], 0.05, 0.7, 0.07, 0.05);
    },
    light: () => tone(1320, 0.12, 0.035, { to: 1760 }),
    wound(d) {
      const k = Math.min(1, Math.log2(d + 1) / 9);
      tone(210 - k * 90, 0.12 + k * 0.25, 0.16 + k * 0.24, { type: 'square', to: 48 });
      hiss(1400 - k * 900, 0.08 + k * 0.25, 0.16 + k * 0.4, { type: 'lowpass' });
    },
    block: () => (tone(880, 0.16, 0.07, { type: 'square', to: 840 }), hiss(4000, 0.05, 0.12)),
    crack: () => (hiss(2600, 0.35, 0.4, { type: 'highpass' }), chord([76, 83, 88], 0.05, 0.5, 0.1)),
    crumble: () => hiss(420, 0.22, 0.4, { type: 'lowpass' }),
    thaw: () => (hiss(5200, 0.25, 0.2, { type: 'highpass' }), tone(1500, 0.12, 0.05, { type: 'triangle', to: 900 })),
    deed(kind) {
      if (kind === 'rock') tone(900, 0.17, 0.08, { type: 'sawtooth', to: 120 }), hiss(240, 0.4, 0.7, { type: 'lowpass', wait: 0.16 });
      if (kind === 'freeze') chord([96, 91, 86], 0.05, 0.4, 0.06), hiss(6500, 0.4, 0.14, { type: 'highpass' });
      if (kind === 'pit') tone(320, 0.6, 0.16, { type: 'triangle', to: 40 });
      if (kind === 'swap') tone(440, 0.18, 0.1, { type: 'triangle', to: 880 }), tone(880, 0.18, 0.1, { type: 'triangle', to: 440, wait: 0.06 });
      if (kind === 'pull') hiss(500, 0.4, 0.35), tone(200, 0.35, 0.1, { to: 90 });
      if (kind === 'lock') tone(700, 0.05, 0.14, { type: 'square' }), tone(420, 0.09, 0.14, { type: 'square', wait: 0.08 });
      if (kind === 'shield') chord([64, 71, 76], 0.03, 0.4, 0.08);
      if (kind === 'walk') tone(300, 0.2, 0.08, { type: 'triangle', to: 480 }), tone(480, 0.2, 0.06, { type: 'triangle', to: 300, wait: 0.14 });
      if (kind === 'roar') tone(150, 0.9, 0.34, { type: 'sawtooth', to: 38 }), hiss(320, 0.9, 0.9, { type: 'lowpass' });
    },
    hushed: () => (chord([67, 74, 79, 86], 0.05, 0.6, 0.11), hiss(3000, 0.2, 0.2)),
    broke: () => (tone(220, 0.7, 0.2, { type: 'triangle', to: 70 }), hiss(1800, 0.4, 0.4)),
    lost: () => (chord([64, 60, 57, 52], 0.17, 0.9, 0.12), tone(240, 1.4, 0.1, { to: 40 })),
    locked: () => (tone(170, 0.09, 0.12, { type: 'square' }), tone(170, 0.09, 0.12, { type: 'square', wait: 0.1 })),
    tool: (id) => (id === 'hammer' ? (tone(140, 0.2, 0.3, { to: 50 }), hiss(2200, 0.2, 0.4)) : tone(500, 0.25, 0.1, { type: 'triangle', to: 1000 })),
    undo: () => tone(900, 0.25, 0.08, { type: 'triangle', to: 300 }),
    fall: (memory) => (memory ? chord([72, 76, 79, 84, 88, 91], 0.1, 1.3, 0.11) : (tone(120, 1.2, 0.4, { to: 28 }), hiss(500, 1, 0.7, { type: 'lowpass' }), chord([60, 64, 67, 72, 76, 79], 0.08, 0.9, 0.1, 0.35))),
    take: () => chord([72, 79, 84, 91], 0.05, 0.5, 0.09),
    solved: () => chord([67, 72, 76, 79, 84, 88], 0.07, 0.8, 0.1),
    heal: () => chord([64, 71, 76, 83], 0.12, 0.9, 0.09),
    heart: () => (tone(60, 0.5, 0.5, { to: 40 }), tone(60, 0.5, 0.4, { to: 40, wait: 0.28 })),
    birth() {
      tone(50, 2.4, 0.5, { type: 'triangle', to: 100 });
      hiss(300, 2, 0.6, { type: 'lowpass' });
      chord([48, 55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96], 0.11, 2.2, 0.1);
    },
  };
  window.CosmicSound = {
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
