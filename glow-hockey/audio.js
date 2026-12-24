'use strict';
// Synth bass, bright leads and the knock of plastic on plastic. All made here.
(() => {
  let ctx, master, music, echo, noise;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const _ = null;
  // Four bars of chords (semitones above the root) and 32 eighths of tune.
  const songs = {
    menu: { bpm: 92, root: 57, soft: true, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-2, 5, 10, 14], [-5, 2, 7, 11]], lead: [15, _, _, 19, _, _, 22, _, 20, _, 19, _, 15, _, _, _, 17, _, _, 22, _, _, 26, _, 23, _, 19, _, _, _, _, _] },
    soft: { bpm: 112, root: 60, chords: [[0, 4, 7, 11], [-3, 4, 7, 12], [5, 9, 12, 16], [-5, 2, 7, 11]], lead: [16, _, 19, _, 16, 14, 12, _, 16, _, 19, 21, 19, _, _, _, 21, _, 24, _, 21, 19, 17, _, 19, _, 14, _, 11, _, 14, _] },
    bounce: { bpm: 124, root: 55, chords: [[0, 4, 7, 10], [5, 9, 12, 15], [0, 4, 7, 10], [7, 11, 14, 17]], lead: [16, _, 19, 16, _, 12, _, 15, 17, _, 21, 17, _, 12, _, _, 16, 16, _, 19, _, 22, _, 19, 17, _, 14, _, 11, _, 14, _] },
    quick: { bpm: 138, root: 62, chords: [[0, 3, 7, 12], [-2, 5, 10, 14], [-4, 3, 8, 12], [-5, 2, 7, 11]], lead: [19, _, 24, _, 22, 19, 15, _, 17, _, 22, _, 26, 22, 17, _, 20, _, 24, _, 27, 24, 20, _, 19, 23, 26, _, 23, _, 19, _] },
    night: { bpm: 104, root: 54, chords: [[0, 7, 10, 15], [1, 8, 12, 17], [0, 7, 10, 15], [-2, 5, 8, 13]], lead: [22, _, _, _, 19, _, 15, _, 24, _, _, 20, _, _, 17, _, 22, _, 27, _, _, _, 22, _, 20, _, 17, _, 13, _, _, _] },
    boss: { bpm: 142, root: 50, chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [-1, 6, 11, 14]], lead: [24, 24, _, 27, _, 24, 31, _, 30, _, 27, 24, _, 26, _, 27, 20, _, 24, _, 27, _, 32, 31, 26, _, 23, _, 26, _, 29, _] },
    race: { bpm: 152, root: 57, chords: [[0, 7, 12, 16], [-2, 5, 10, 14], [-4, 3, 8, 12], [-2, 5, 10, 14]], lead: [19, 24, _, 28, _, 24, _, 19, 17, 22, _, 26, _, 22, _, 17, 15, 20, _, 24, _, 27, _, 24, 26, _, 22, _, 29, _, 26, _] },
    zero: { bpm: 148, root: 49, chords: [[0, 7, 12, 15], [1, 8, 13, 17], [-4, 3, 8, 15], [-2, 5, 10, 13]], lead: [27, _, 24, 27, _, 31, _, 27, 29, _, 25, 29, _, 32, _, _, 27, _, 24, 20, _, 24, _, 27, 25, _, 22, _, 29, 27, 25, 22] },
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
      echo.delayTime.value = 0.24;
      back.gain.value = 0.28;
      music.connect(master);
      music.connect(echo).connect(back).connect(echo);
      back.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  // pan: -1 left … 1 right
  function out(level, at, length, to, pan = 0) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    if (pan && ctx.createStereoPanner) {
      const s = ctx.createStereoPanner();
      s.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      g.connect(s).connect(to);
    } else g.connect(to);
    return g;
  }
  function voice(f, at, length, level, type, to, glide = f, pan = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (glide !== f) o.frequency.exponentialRampToValueAtTime(glide, at + length);
    o.connect(out(level, at, length, to, pan));
    o.start(at);
    o.stop(at + length);
  }
  function rush(f, at, length, level, type, to, pan = 0) {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter();
    s.buffer = noise;
    b.type = type;
    b.frequency.value = f;
    s.connect(b).connect(out(level, at, length, to, pan));
    s.start(at, Math.random() * 0.5);
    s.stop(at + length);
  }
  const tone = (f, length, level, { type = 'sine', to = f, wait = 0, pan = 0 } = {}) => ctx && !hush() && voice(f, ctx.currentTime + wait, length, level, type, master, to, pan);
  const hiss = (f, length, level, { wait = 0, type = 'bandpass', pan = 0 } = {}) => ctx && !hush() && rush(f, ctx.currentTime + wait, length, level, type, master, pan);
  const chord = (notes, gap, length, level, wait = 0) => notes.forEach((n, i) => tone(hz(n), length, level, { type: 'triangle', wait: wait + i * gap }));

  let song = null,
    beat = 0,
    next = 0;
  function band(heat) {
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / (song.bpm * (1 + heat * 0.08)); // a long rally hurries the band
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32,
          bar = song.chords[i >> 3],
          round = Math.floor(beat / 32);
        if (song.soft) {
          if (i % 8 === 0) voice(hz(song.root + bar[0] - 12), next, step * 7, 0.15, 'triangle', music);
        } else voice(hz(song.root + bar[0] - 12 + (i % 2 ? 12 : 0)), next, step * 0.9, 0.05, 'sawtooth', music);
        voice(hz(song.root + bar[[0, 1, 2, 3, 2, 1, 3, 2][i % 8]] + 12), next, 0.2, 0.026, 'square', music);
        if (round % 4 && song.lead[i] !== null) voice(hz(song.root + song.lead[i]), next, 0.42, 0.066, 'triangle', music), voice(hz(song.root + song.lead[i]) * 1.005, next, 0.3, 0.018, 'sawtooth', music);
        if (!song.soft) {
          if (i % 4 === 0) voice(130, next, 0.13, 0.3, 'sine', music, 42);
          if (i % 8 === 4) rush(1700, next, 0.12, 0.12, 'bandpass', music);
          if (i % 2 || heat > 0.5) rush(8800, next, 0.03, 0.03 + heat * 0.02, 'highpass', music);
        }
      }
      beat++;
      next += step;
    }
  }
  const pan = (x) => (x / 384 - 0.5) * 1.3;
  const play = {
    hit({ v, x }) {
      const k = Math.min(1, v / 700),
        p = pan(x);
      tone(1500 + k * 900, 0.05, 0.06 + k * 0.1, { type: 'triangle', to: 700, pan: p });
      tone(210 + k * 60, 0.09, 0.12 + k * 0.26, { to: 80, pan: p });
      hiss(3400, 0.03, 0.08 + k * 0.22, { pan: p });
    },
    rail({ v, x }) {
      const k = Math.min(1, v / 700),
        p = pan(x);
      tone(760, 0.05, 0.04 + k * 0.07, { type: 'triangle', to: 420, pan: p });
      hiss(1800, 0.03, 0.04 + k * 0.13, { pan: p });
    },
    open: ({ i }) => i === 0 && tone(300, 0.05, 0.03, { type: 'triangle', to: 380 }),
    catch: ({ x }) => (tone(320, 0.1, 0.12, { type: 'triangle', to: 200, pan: pan(x) }), hiss(900, 0.06, 0.12)),
    ready: ({ i }) => chord(i ? [72, 79] : [79, 84, 91], 0.035, 0.25, 0.07),
    shoot({ kind, q }) {
      const p = pan(q.x);
      tone(140, 0.25, 0.4, { to: 46, pan: p });
      hiss(2600, 0.16, 0.34, { pan: p });
      if (kind === 'curve') tone(500, 0.45, 0.1, { type: 'sawtooth', to: 1300, pan: p });
      else if (kind === 'heavy') tone(90, 0.4, 0.4, { type: 'square', to: 38, pan: p });
      else if (kind === 'split') for (let i = 0; i < 3; i++) tone(700 + i * 260, 0.12, 0.09, { type: 'square', wait: i * 0.045, to: 1100 + i * 260 });
      else tone(1200, 0.6, 0.09, { to: 240, pan: p }), tone(1210, 0.6, 0.06, { to: 236, pan: -p });
    },
    steal({ swaps, s }) {
      const up = Math.min(8, swaps * 2) - (s.i ? 5 : 0);
      chord([84, 88, 91, 96].map((n) => n + up), 0.03, 0.4, 0.11);
      hiss(5200, 0.25, 0.32, { type: 'highpass' });
      tone(110, 0.25, 0.4, { to: 44 });
    },
    block({ kind }) {
      hiss(1200, 0.12, 0.3);
      if (kind === 'heavy') tone(74, 0.35, 0.5, { type: 'square', to: 34 });
    },
    decoy: () => tone(1400, 0.14, 0.07, { type: 'square', to: 300 }),
    bump: ({ x }) => (tone(880, 0.12, 0.12, { type: 'square', to: 1320, pan: pan(x) }), tone(1320, 0.16, 0.06, { type: 'triangle', wait: 0.05 })),
    brick: ({ x }) => (hiss(2200, 0.14, 0.34, { pan: pan(x) }), tone(420, 0.1, 0.1, { type: 'square', to: 160 })),
    warp: () => (tone(300, 0.22, 0.13, { to: 1500 }), tone(1500, 0.2, 0.07, { wait: 0.05, to: 500 })),
    puff: () => hiss(700, 0.3, 0.2),
    drop: ({ x }) => tone(180, 0.09, 0.24, { to: 90, pan: pan(x) }),
    goal({ by, load }) {
      if (by === 0) chord([67, 71, 74, 79, 83], 0.055, 0.6, 0.12);
      else chord([62, 58, 53], 0.11, 0.5, 0.12);
      tone(80, 0.5, 0.5, { to: 30 });
      // the crowd
      hiss(by ? 500 : 1100, by ? 0.9 : 1.5, by ? 0.3 : 0.5);
      if (load) hiss(3000, 0.4, 0.3, { type: 'highpass' });
    },
    phase() {
      tone(48, 1.4, 0.4, { type: 'sawtooth', to: 200 });
      hiss(300, 1.2, 0.6, { type: 'lowpass' });
    },
    count: (n) => tone(n ? 440 : 880, n ? 0.12 : 0.35, 0.12, { type: 'square' }),
    talk: (id = 0) => [0, 0.07, 0.14, 0.21].forEach((w, i) => tone(hz(62 + ((id * 5) % 17) + [0, 4, 2, 7][i]), 0.06, 0.05, { type: 'square', wait: w })),
    won: () => chord([60, 64, 67, 72, 76, 79, 84], 0.08, 1, 0.1),
    lost: () => chord([64, 60, 57, 52], 0.15, 0.8, 0.11),
    home() {
      chord([60, 67, 72, 76, 74, 79, 84, 83, 88], 0.22, 1.6, 0.09);
      chord([36, 43], 0.9, 2.4, 0.16);
    },
    pick: () => tone(660, 0.06, 0.05, { type: 'square' }),
  };
  window.HockeySound = {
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
      music.gain.setTargetAtTime(0.55, ctx.currentTime, 0.2);
      band(heat);
    },
  };
})();
