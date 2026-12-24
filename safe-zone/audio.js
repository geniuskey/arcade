'use strict';
// The planet's band and every sound of the scramble.
(() => {
  let ctx, master, music, noise, swell;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Each song: chords of the bar (semitones above the root), a tune of 32 eighths,
  // which eighths the drum falls on, and the voice that sings.
  const _ = null;
  const songs = [
    // lava islands: a stubborn march
    { bpm: 112, root: 50, voice: 'triangle', drum: [0, 3, 6], chords: [[0, 7, 10, 15], [0, 7, 10, 15], [-4, 3, 8, 12], [-2, 5, 10, 14]], tune: [12, _, _, 15, _, 14, 10, _, 12, _, 7, _, _, _, _, _, 15, _, _, 19, _, 17, 15, _, 14, _, 17, _, 10, _, _, _] },
    // storm: always hurrying
    { bpm: 132, root: 52, voice: 'triangle', drum: [0, 4], chords: [[0, 3, 7, 14], [-4, 3, 8, 12], [-9, -2, 3, 10], [-2, 5, 10, 14]], tune: [19, 17, 15, _, 14, _, 15, _, 12, _, _, 15, _, _, 20, _, 19, _, 15, _, 10, _, 15, 17, 14, _, _, 10, _, 14, _, _] },
    // frozen caves: bells, hardly any drum
    { bpm: 92, root: 57, voice: 'sine', drum: [0], chords: [[0, 7, 14, 15], [-5, 2, 7, 14], [-4, 3, 7, 12], [-7, 0, 8, 12]], tune: [24, _, _, _, 22, _, 19, _, _, _, 14, _, _, _, 19, _, 20, _, _, 19, _, _, 15, _, 12, _, _, _, 8, _, 12, _] },
    // the core: heartbeat under a climbing line
    { bpm: 120, root: 47, voice: 'sawtooth', drum: [0, 1, 4, 5], chords: [[0, 7, 12, 13], [0, 6, 12, 15], [1, 8, 13, 17], [-2, 5, 10, 16]], tune: [12, _, 13, _, 15, _, 13, _, 12, _, _, _, 18, _, _, _, 13, _, 15, _, 17, _, 20, _, 22, _, 16, _, 13, _, _, _] },
    // guardians
    { bpm: 150, root: 50, voice: 'triangle', drum: [0, 2, 4, 6], chords: [[0, 7, 12, 15], [0, 6, 12, 18], [-4, 3, 8, 15], [1, 7, 13, 16]], tune: [12, _, 12, 15, _, 12, 18, _, 17, 15, _, 12, _, _, 6, _, 8, _, 8, 12, _, 15, 20, _, 19, _, 16, _, 13, _, 7, _] },
    // party
    { bpm: 140, root: 53, voice: 'square', drum: [0, 3, 4, 6], chords: [[0, 4, 9, 14], [-5, 2, 7, 11], [-3, 4, 7, 12], [-7, 0, 5, 9]], tune: [16, _, 14, 12, _, 9, _, 12, 14, _, 11, _, 7, _, _, _, 12, _, 16, 19, _, 21, 19, _, 17, _, 16, 12, _, 9, _, _] },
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
      echo.delayTime.value = 0.34;
      back.gain.value = 0.34;
      music.connect(master);
      music.connect(echo).connect(back).connect(echo);
      back.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // A growl that rises while the pulse gathers
      const s = ctx.createBufferSource(),
        f = ctx.createBiquadFilter();
      s.buffer = noise;
      s.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 210;
      swell = ctx.createGain();
      swell.gain.value = 0;
      s.connect(f).connect(swell).connect(master);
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
  const chord = (notes, gap, length, level, wait = 0, type = 'triangle') => notes.forEach((n, i) => tone(hz(n), length, level, { type, wait: wait + i * gap }));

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
          round = Math.floor(beat / 32),
          bells = song.voice === 'sine';
        if (i % 4 === 0) voice(hz(song.root + bar[0] - 12), next, step * 3, 0.17, 'triangle', music);
        voice(hz(song.root + bar[[0, 1, 2, 3, 2, 1, 3, 2][i % 8]] + 12), next, bells ? 0.7 : 0.2, bells ? 0.045 : 0.026, bells ? 'sine' : 'square', music);
        // the tune rests every fourth round
        if (round % 4 && song.tune[i] !== null) {
          const loud = { triangle: 0.085, sine: 0.09, square: 0.026, sawtooth: 0.026 }[song.voice];
          voice(hz(song.root + song.tune[i] + 12), next, bells ? 1.1 : 0.4, loud, song.voice, music);
          voice(hz(song.root + song.tune[i] + 24), next, 0.16, 0.01, 'square', music);
        }
        if (song.drum.includes(i % 8)) voice(118, next, 0.14, 0.24, 'sine', music, 42);
        if (!bells && i % 8 === 4) rush(1700, next, 0.11, 0.1, 'bandpass', music);
        if (i % 2 || bells) rush(9000, next, 0.03, 0.022, 'highpass', music);
      }
      beat++;
      next += step;
    }
  }

  let last = 0;
  const seldom = (gap) => {
    if (!ctx || ctx.currentTime - last < gap) return true;
    last = ctx.currentTime;
    return false;
  };
  const play = {
    // three, two, one: each a fourth higher
    beep(n) {
      const f = [0, 1047, 784, 587][n];
      tone(f, 0.16, 0.15, { type: 'square' });
      tone(f / 2, 0.24, 0.12, { type: 'triangle' });
    },
    pulse() {
      tone(70, 1, 0.38, { type: 'sawtooth', to: 340 });
      tone(1400, 0.8, 0.05, { type: 'square', to: 180 });
      hiss(700, 1, 0.6, { q: 0.4 });
    },
    kept(o) {
      if (o.human === false || o.kind) return;
      chord([79, 84, 88], 0.05, 0.4, 0.08);
    },
    hurt(o) {
      if (o.human === false) return tone(260, 0.14, 0.07, { type: 'square', to: 120 });
      tone(240, 0.32, 0.2, { type: 'sawtooth', to: 58 });
      hiss(500, 0.2, 0.32);
    },
    out() {
      tone(440, 0.8, 0.16, { type: 'square', to: 44 });
    },
    jump() {
      if (!seldom(0.05)) tone(210, 0.12, 0.06, { type: 'square', to: 420 });
    },
    land() {
      if (!seldom(0.07)) hiss(420, 0.05, 0.12, { type: 'lowpass' });
    },
    swing() {
      hiss(1600, 0.07, 0.1);
    },
    shove() {
      tone(200, 0.12, 0.22, { type: 'square', to: 80 });
      hiss(900, 0.08, 0.3);
    },
    swat() {
      tone(480, 0.1, 0.1, { type: 'square', to: 220 });
    },
    beaten() {
      tone(620, 0.3, 0.09, { type: 'square', to: 90 });
      hiss(1800, 0.16, 0.2);
    },
    take() {
      tone(330, 0.08, 0.08, { type: 'square', to: 520 });
    },
    put() {
      tone(240, 0.07, 0.08, { type: 'triangle', to: 180 });
    },
    toss() {
      hiss(1200, 0.16, 0.18, { q: 0.7 });
      tone(280, 0.15, 0.07, { type: 'triangle', to: 600 });
    },
    plant() {
      chord([72, 79, 84], 0.03, 0.34, 0.08);
      tone(110, 0.14, 0.14, { to: 60 });
    },
    cast() {
      tone(900, 0.13, 0.05, { type: 'square', to: 1700 });
    },
    caught() {
      tone(1250, 0.08, 0.09, { type: 'square', to: 760 });
      hiss(2600, 0.05, 0.2);
    },
    zip() {
      hiss(1500, 0.25, 0.2, { q: 2 });
      tone(320, 0.24, 0.06, { type: 'triangle', to: 900 });
    },
    steal() {
      tone(700, 0.35, 0.08, { type: 'square', to: 1100 });
      tone(500, 0.35, 0.05, { type: 'square', to: 900, wait: 0.05 });
    },
    found() {
      chord([76, 81, 85, 88], 0.06, 0.3, 0.09);
    },
    join() {
      chord([81, 85], 0.05, 0.2, 0.07);
    },
    woke() {
      chord([69, 76, 81], 0.07, 0.35, 0.08);
    },
    fade() {
      tone(700, 0.5, 0.09, { type: 'triangle', to: 130 });
    },
    bump() {
      tone(520, 0.12, 0.08, { type: 'square', to: 300 });
    },
    sank() {
      tone(400, 0.4, 0.09, { to: 90 });
    },
    sink() {
      tone(300, 0.4, 0.08, { to: 80 });
    },
    awake() {
      chord([67, 74, 79, 86], 0.05, 0.6, 0.09, 0, 'sine');
    },
    fill() {
      tone(500, 0.08, 0.05, { type: 'triangle', to: 640 });
    },
    charge() {
      chord([64, 71, 76, 83], 0.04, 0.3, 0.07);
    },
    empty() {
      tone(300, 0.3, 0.07, { type: 'square', to: 110 });
    },
    mend() {
      chord([72, 76, 79], 0.07, 0.4, 0.09);
    },
    hop() {
      if (!seldom(0.1)) tone(520, 0.2, 0.05, { type: 'triangle', to: 1040 });
    },
    split() {
      chord([84, 77], 0.07, 0.3, 0.08);
    },
    fall() {
      tone(1500, 0.6, 0.025, { to: 500 });
    },
    again() {
      chord([60, 67, 72], 0.08, 0.4, 0.09);
    },
    gust() {
      hiss(520, 1.6, 0.24, { q: 0.6 });
    },
    rumble() {
      hiss(120, 0.8, 0.4, { type: 'lowpass' });
    },
    spout() {
      hiss(420, 0.9, 0.36, { q: 0.4 });
    },
    crack() {
      for (let i = 0; i < 3; i++) hiss(3000 + i * 700, 0.04, 0.22, { wait: i * 0.09 });
    },
    shatter() {
      chord([91, 96, 87, 99], 0.03, 0.25, 0.05);
      hiss(4600, 0.2, 0.24, { type: 'highpass' });
    },
    // guardians
    huff() {
      tone(95, 0.5, 0.2, { type: 'sawtooth', to: 150 });
      hiss(340, 0.5, 0.22);
    },
    rush() {
      tone(160, 0.5, 0.15, { type: 'sawtooth', to: 70 });
    },
    slam() {
      tone(98, 0.5, 0.42, { to: 28 });
      hiss(240, 0.4, 0.6, { type: 'lowpass' });
    },
    pop() {
      chord([79, 84, 91], 0.05, 0.4, 0.1);
      hiss(2200, 0.12, 0.25);
    },
    tug() {
      tone(400, 0.14, 0.13, { type: 'square', to: 700 });
    },
    screech() {
      tone(1500, 0.4, 0.07, { type: 'sawtooth', to: 900 });
      tone(1560, 0.4, 0.05, { type: 'sawtooth', to: 860 });
    },
    plumes() {
      hiss(2400, 0.2, 0.22);
    },
    dig() {
      hiss(300, 0.5, 0.4, { type: 'lowpass' });
    },
    rise() {
      hiss(500, 0.35, 0.36);
      tone(120, 0.3, 0.12, { type: 'triangle', to: 260 });
    },
    spit() {
      tone(900, 0.16, 0.08, { type: 'triangle', to: 1500 });
    },
    regrow() {
      chord([60, 64, 68], 0.06, 0.35, 0.07);
    },
    clank() {
      tone(760, 0.2, 0.09, { type: 'square', to: 700 });
      tone(1130, 0.15, 0.05, { type: 'square', to: 1060 });
    },
    gulp() {
      tone(330, 0.32, 0.22, { to: 66 });
      hiss(200, 0.7, 0.7, { type: 'lowpass', wait: 0.12 });
    },
    bosshit() {
      tone(250, 0.45, 0.22, { type: 'sawtooth', to: 60 });
      hiss(1300, 0.14, 0.35);
      chord([72, 79, 84], 0.06, 0.4, 0.08, 0.1);
    },
    count(n) {
      tone(n ? 520 : 1040, n ? 0.12 : 0.4, 0.1, { type: 'square' });
    },
    over() {
      chord([62, 58, 55, 50], 0.14, 0.7, 0.13, 0.1);
    },
    clear() {
      chord([67, 71, 74, 79, 83, 86], 0.08, 0.9, 0.09, 0.1);
    },
    home() {
      chord([55, 62, 67, 71, 69, 74, 79, 78, 83], 0.22, 1.6, 0.09);
      chord([31, 38], 0.9, 2.4, 0.16);
    },
  };
  window.SafeSound = {
    wake,
    play,
    song(i) {
      if (song === songs[i]) return;
      song = songs[i];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (ctx) for (const n of [music, swell]) n.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
    // Called every frame during play. danger: how close the pulse is, 0 to 1
    tick(danger) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      music.gain.setTargetAtTime(0.62 - danger * 0.3, now, 0.15);
      swell.gain.setTargetAtTime(danger ** 1.5 * 0.9, now, 0.08);
      band();
    },
  };
})();
