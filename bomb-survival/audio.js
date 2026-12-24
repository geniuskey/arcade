'use strict';
// A clanking factory band and every sound of the brawl.
(() => {
  let ctx, master, music, noise, roar;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Each song: chords of the bar (semitones above the root), a melody of 32 eighths and its speed.
  const _ = null;
  const songs = [
    // on shift
    { bpm: 124, root: 57, chords: [[0, 3, 7, 10], [0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14]], lead: [12, _, 15, 12, _, 10, 12, _, _, _, 15, 17, _, 15, 12, _, 17, _, 20, 17, _, 15, 17, _, 19, _, 17, 15, _, 10, _, _] },
    // boss
    { bpm: 148, root: 52, chords: [[0, 7, 12, 13], [0, 7, 12, 13], [-2, 5, 10, 12], [1, 8, 13, 15]], lead: [12, 12, _, 13, _, 12, _, 7, 12, 12, _, 15, _, 13, 12, _, 10, 10, _, 12, _, 10, _, 5, 13, _, 15, _, 17, 16, 13, _] },
    // versus
    { bpm: 138, root: 55, chords: [[0, 4, 7, 12], [-3, 0, 4, 9], [-7, -3, 0, 5], [-5, -1, 2, 7]], lead: [16, _, 12, 16, _, 19, _, _, 12, _, 9, 12, _, 16, _, _, 17, 16, 14, 12, _, 9, _, 12, 14, _, 11, 14, 19, _, 14, _] },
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
        if (i % 8 === 4) rush(1500, next, 0.12, 0.13, 'bandpass', music), voice(311, next, 0.09, 0.03, 'square', music, 250);
        if (i % 8 === 6) voice(1244, next, 0.07, 0.02, 'square', music);
        if (i % 2) rush(8000, next, 0.03, 0.035, 'highpass', music);
      }
      beat++;
      next += step;
    }
  }

  let last = 0;
  const play = {
    boom(b) {
      const big = b.kind === 'big',
        size = big ? 1.5 : b.kind === 'mini' ? 0.55 : 1;
      if (b.kind === 'ice') {
        chord([96, 91, 98, 88], 0.03, 0.5, 0.05);
        hiss(5200, 0.35, 0.3, { type: 'highpass' });
        return;
      }
      tone(big ? 95 : 130, 0.5 * size, 0.42 * size, { to: 30 });
      hiss(b.kind === 'mini' ? 900 : 480, 0.42 * size, 0.75 * size, { type: 'lowpass' });
      hiss(2400, 0.1, 0.25 * size);
    },
    drop() {
      tone(1500, 0.5, 0.018, { to: 640 });
    },
    thud() {
      if (ctx && ctx.currentTime - last < 0.06) return;
      last = ctx?.currentTime || 0;
      tone(120, 0.08, 0.14, { to: 62 });
      hiss(700, 0.04, 0.12);
    },
    grab() {
      tone(330, 0.07, 0.09, { type: 'square', to: 495 });
    },
    perfect() {
      chord([84, 91, 96], 0.045, 0.4, 0.11);
      tone(660, 0.12, 0.05, { type: 'square', to: 1320 });
    },
    throw() {
      hiss(1100, 0.16, 0.2, { q: 0.7 });
      tone(260, 0.14, 0.07, { type: 'triangle', to: 560 });
    },
    kick() {
      tone(210, 0.1, 0.2, { type: 'square', to: 90 });
      hiss(900, 0.07, 0.3);
    },
    dash() {
      hiss(1900, 0.18, 0.2, { q: 0.5 });
    },
    swing() {
      hiss(1500, 0.07, 0.1);
    },
    bonk() {
      tone(520, 0.11, 0.13, { type: 'square', to: 260 });
    },
    stick() {
      tone(180, 0.14, 0.13, { type: 'triangle', to: 420 });
    },
    lost() {
      tone(420, 0.5, 0.05, { to: 70 });
    },
    freeze() {
      chord([90, 95, 99], 0.03, 0.4, 0.06);
    },
    hurt() {
      tone(230, 0.3, 0.2, { type: 'sawtooth', to: 60 });
      hiss(420, 0.2, 0.35);
    },
    out() {
      tone(420, 0.8, 0.17, { type: 'square', to: 45 });
    },
    fall() {
      tone(560, 0.6, 0.12, { to: 80 });
    },
    mend() {
      chord([72, 76, 79], 0.07, 0.4, 0.09);
    },
    crate() {
      for (let i = 0; i < 3; i++) hiss(700 + i * 300, 0.08, 0.28, { wait: i * 0.04 });
    },
    clang() {
      tone(740, 0.22, 0.09, { type: 'square', to: 690 });
      tone(1110, 0.16, 0.05, { type: 'square', to: 1040 });
    },
    alarm() {
      tone(880, 0.12, 0.09, { type: 'square' });
      tone(660, 0.16, 0.09, { type: 'square', wait: 0.13 });
    },
    wreck() {
      tone(160, 0.8, 0.3, { type: 'sawtooth', to: 34 });
      for (let i = 0; i < 5; i++) hiss(300 + i * 260, 0.18, 0.45, { wait: i * 0.07 });
      chord([64, 71, 76], 0.08, 0.5, 0.08, 0.25);
    },
    squash() {
      tone(700, 0.12, 0.1, { type: 'square', to: 160 });
    },
    press() {
      tone(90, 0.25, 0.3, { to: 38 });
      hiss(300, 0.16, 0.4, { type: 'lowpass' });
    },
    slam() {
      tone(100, 0.5, 0.45, { to: 28 });
      hiss(240, 0.4, 0.7, { type: 'lowpass' });
    },
    warn() {
      tone(1180, 0.07, 0.05, { type: 'square' });
      tone(1180, 0.07, 0.05, { type: 'square', wait: 0.15 });
    },
    burn() {
      for (let i = 0; i < 4; i++) tone(520 + (i % 2) * 180, 0.2, 0.09, { type: 'square', wait: i * 0.22 });
    },
    crumble() {
      if (ctx && ctx.currentTime - last < 0.05) return;
      last = ctx?.currentTime || 0;
      hiss(260, 0.18, 0.28, { type: 'lowpass' });
    },
    flame() {
      hiss(700, 0.6, 0.35, { q: 0.4 });
    },
    lob() {
      tone(180, 0.25, 0.1, { type: 'triangle', to: 420 });
    },
    roar() {
      tone(70, 0.9, 0.24, { type: 'sawtooth', to: 110 });
      hiss(260, 0.8, 0.4);
    },
    gulp() {
      tone(320, 0.3, 0.2, { to: 70 });
      hiss(200, 0.7, 0.8, { type: 'lowpass', wait: 0.12 });
    },
    bosshit() {
      tone(240, 0.35, 0.2, { type: 'sawtooth', to: 70 });
      hiss(1300, 0.12, 0.35);
    },
    count(n) {
      tone(n ? 520 : 1040, n ? 0.12 : 0.4, 0.1, { type: 'square' });
    },
    over() {
      chord([64, 60, 57, 52], 0.14, 0.7, 0.13, 0.1);
    },
    clear() {
      chord([69, 73, 76, 81, 85, 88], 0.08, 0.9, 0.09, 0.1);
    },
    home() {
      chord([57, 64, 69, 73, 71, 76, 81, 80, 85], 0.22, 1.6, 0.09);
      chord([33, 40], 0.9, 2.4, 0.16);
    },
  };
  window.BombSound = {
    wake,
    play,
    song(i) {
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
