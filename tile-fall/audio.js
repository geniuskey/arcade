'use strict';
// Mallets on stone: walking plays notes, and the ground is the drum.
(() => {
  let ctx, master, music, noise, roar;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const scale = [0, 2, 4, 7, 9];
  const note = (n, root = 62) => root + scale[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5);

  // Each song: a root for every bar, the colour of its chord, a melody in eighths ('.' rests) and a speed.
  const songs = [
    { bpm: 112, beat: 0, root: 57, bars: [0, 5, 3, 7], chord: [0, 7, 12, 16], tune: 'a.c.e...d.c.a.c.e.g.a..g.e.d.c..' },
    { bpm: 104, beat: 1, root: 62, bars: [0, -3, 5, -5], chord: [0, 7, 14, 19], tune: 'e...g.a.g...e...d...e.g.a.g.e...' },
    { bpm: 126, beat: 2, root: 55, bars: [0, 0, 5, 2], chord: [0, 4, 7, 12], tune: 'c.ce..g.e.d.c...d.de..a.g.e.d.c.' },
    { bpm: 118, beat: 0, root: 52, bars: [0, 1, 0, -2], chord: [0, 3, 7, 10], tune: 'a..a.c.b.a..e...a..a.c.d.c..b.a.' },
    { bpm: 136, beat: 3, root: 50, bars: [0, 3, -2, 5], chord: [0, 7, 12, 15], tune: 'a.e.c.a.g.a.c...d.a.f.d.e.d.c.b.' },
    // boss
    { bpm: 152, beat: 3, root: 49, bars: [0, 0, 3, 1], chord: [0, 7, 12, 13], tune: 'aa.aa.c.b.a.g...aa.aa.d.e.d.c.b.' },
    // versus
    { bpm: 140, beat: 2, root: 57, bars: [0, 7, -3, 5], chord: [0, 4, 7, 14], tune: 'c.e.g.e.a..g.e..c.e.g.a.g..e.d..' },
    // the end
    { bpm: 92, beat: 1, root: 60, bars: [0, 7, -3, 5], chord: [0, 4, 7, 11], tune: 'e...g...c...b.a.g...e...d...c...' },
  ];
  const letters = { a: -3, b: -1, c: 0, d: 2, e: 4, f: 5, g: 7 };

  function wake() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = hush() ? 0 : 0.8;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      music = ctx.createGain();
      music.gain.value = 0;
      const echo = ctx.createDelay(1),
        back = ctx.createGain();
      echo.delayTime.value = 0.27;
      back.gain.value = 0.36;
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
      f.frequency.value = 130;
      roar = ctx.createGain();
      roar.gain.value = 0;
      s.connect(f).connect(roar).connect(master);
      s.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, at, length, to) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.004);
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
  // A struck bar: the note, a short overtone and the knock of the mallet
  function bar(midi, at, level, to) {
    voice(hz(midi), at, 0.5, level, 'triangle', to);
    voice(hz(midi) * 4, at, 0.09, level * 0.35, 'sine', to);
    rush(2600, at, 0.012, level * 0.8, 'bandpass', to);
  }
  const live = () => ctx && !hush();
  const tone = (f, length, level, { type = 'sine', to = f, wait = 0 } = {}) => live() && voice(f, ctx.currentTime + wait, length, level, type, master, to);
  const hiss = (f, length, level, { q = 1, wait = 0, type = 'bandpass' } = {}) => live() && rush(f, ctx.currentTime + wait, length, level, type, master, q);
  const hit = (midi, level, wait = 0) => live() && bar(midi, ctx.currentTime + wait, level, master);
  const run = (notes, gap, level, wait = 0) => notes.forEach((n, i) => hit(n, level, wait + i * gap));

  // ---------- the band ----------
  let song = null,
    beat = 0,
    next = 0;
  function band() {
    if (!song) return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    const step = 30 / song.bpm;
    while (next < ctx.currentTime + 0.14) {
      if (!hush()) {
        const i = beat % 32,
          low = song.root + song.bars[i >> 3],
          round = Math.floor(beat / 32) % 4,
          e = i % 8;
        if (e === 0 || e === [5, 6, 3, 6][song.beat]) voice(hz(low - 24), next, step * 2, 0.2, 'triangle', music);
        voice(hz(low + song.chord[[0, 2, 1, 3, 2, 1, 3, 2][e]]), next, 0.2, 0.05, 'sine', music);
        const ch = song.tune[i];
        if (round && ch !== '.') bar(song.root + 12 + letters[ch] + (round === 3 && i % 4 === 0 ? 12 : 0), next, 0.085, music);
        if (e === 0 || (song.beat === 3 && e === 4) || (song.beat === 2 && e === 3)) voice(118, next, 0.14, 0.26, 'sine', music, 42);
        if (e === 4 && song.beat !== 1) rush(1100, next, 0.1, 0.13, 'bandpass', music, 0.8);
        if (e % 2 && song.beat) rush(7000, next, 0.025, 0.035, 'highpass', music);
        if (song.beat === 0 && (e === 3 || e === 6)) voice(760, next, 0.04, 0.05, 'sine', music, 700);
      }
      beat++;
      next += step;
    }
  }

  let pace = 0,
    stepped = 0,
    fell = 0;
  const soon = (gap) => {
    if (!ctx || ctx.currentTime - fell < gap) return true;
    fell = ctx.currentTime;
    return false;
  };
  const play = {
    // steps climb a scale as long as one keeps moving
    step(a) {
      if (!a.human || !ctx) return;
      pace = ctx.currentTime - stepped < 0.6 ? pace + 1 : 0;
      stepped = ctx.currentTime;
      hit(note([0, 1, 2, 3, 4, 5, 4, 3][pace % 8]), 0.045);
    },
    lit(t) {
      const n = window.tileDebug?.game?.lit || 1;
      hit(note(Math.min(n, 24) - 1, 57), 0.1);
    },
    drop() {
      if (soon(0.05)) return;
      tone(150, 0.16, 0.13, { to: 58 });
      hiss(420, 0.12, 0.2, { type: 'lowpass' });
    },
    blast() {
      tone(170, 0.45, 0.3, { to: 34 });
      hiss(700, 0.35, 0.55, { type: 'lowpass' });
      run([86, 91, 98], 0.03, 0.05);
    },
    chip() {
      hiss(1300, 0.07, 0.3);
      tone(300, 0.06, 0.1, { type: 'square', to: 180 });
    },
    loose() {
      tone(84, 0.9, 0.3, { to: 40 });
      for (let i = 0; i < 5; i++) hiss(500 - i * 60, 0.1, 0.3, { wait: i * 0.09 });
    },
    jump(a) {
      if (a.human) tone(300, 0.14, 0.08, { type: 'triangle', to: 620 });
    },
    dive(a) {
      if (a.human) tone(820, 0.16, 0.08, { type: 'triangle', to: 180 });
    },
    stomp(a) {
      tone(130, 0.25, 0.32, { to: 44 });
      hiss(300, 0.14, 0.4, { type: 'lowpass' });
    },
    wave() {
      hiss(900, 0.06, 0.24);
      tone(210, 0.07, 0.12, { type: 'square', to: 120 });
    },
    clang() {
      tone(1180, 0.24, 0.07, { type: 'triangle' });
      tone(1764, 0.18, 0.04);
    },
    spring() {
      tone(240, 0.32, 0.13, { type: 'triangle', to: 960 });
      tone(480, 0.2, 0.04, { type: 'square', to: 1400, wait: 0.04 });
    },
    toss() {
      tone(420, 0.2, 0.12, { type: 'square', to: 760 });
    },
    bump() {
      tone(260, 0.09, 0.16, { type: 'square', to: 130 });
    },
    burn(a) {
      hiss(900, 0.5, a.human ? 0.45 : 0.2, { q: 0.5 });
      tone(a.human ? 520 : 380, 0.5, a.human ? 0.16 : 0.07, { type: 'triangle', to: 90 });
    },
    out() {
      tone(330, 0.7, 0.12, { type: 'square', to: 50 });
    },
    rescue(a) {
      if (a.human) run([74, 79, 83], 0.07, 0.07, 0.15);
    },
    again() {
      run([69, 64, 60], 0.06, 0.08);
    },
    board() {
      run([72, 76, 79, 84], 0.07, 0.12);
    },
    bridge() {
      run([67, 72, 76, 79, 84], 0.05, 0.09);
    },
    sprout() {
      if (!soon(0.05)) tone(520, 0.07, 0.03, { to: 780 });
    },
    seed() {
      run([81, 88], 0.05, 0.14);
    },
    rain() {
      run([76, 79, 83, 88, 91, 95], 0.06, 0.12);
    },
    ash() {
      tone(300, 0.5, 0.1, { to: 70 });
    },
    found() {
      run([84, 88], 0.08, 0.1);
      tone(900, 0.1, 0.04, { type: 'square', to: 1300, wait: 0.16 });
    },
    saved() {
      run([79, 84, 91], 0.06, 0.12);
    },
    lostkid() {
      tone(1100, 0.6, 0.09, { to: 160 });
    },
    warn() {
      tone(520, 0.1, 0.06, { type: 'square' });
    },
    charge() {
      hiss(600, 0.2, 0.25, { q: 0.6 });
    },
    sunk() {
      hiss(500, 0.6, 0.5, { q: 0.5 });
      run([72, 79], 0.07, 0.12, 0.06);
    },
    pack() {
      for (let i = 0; i < 3; i++) tone(110, 0.14, 0.2, { to: 60, wait: 0.45 + i * 0.1 });
    },
    splash() {
      hiss(520, 0.24, 0.4, { type: 'lowpass' });
      tone(200, 0.18, 0.14, { to: 60 });
    },
    bosswarn(b) {
      tone(b.act === 'charge' ? 180 : 130, 0.55, 0.16, { type: 'sawtooth', to: b.act === 'charge' ? 320 : 170 });
    },
    bossthud() {
      tone(96, 0.6, 0.5, { to: 26 });
      hiss(220, 0.45, 0.8, { type: 'lowpass' });
    },
    bosscharge() {
      hiss(360, 0.9, 0.5, { q: 0.4 });
    },
    bossgrow() {
      run([60, 63, 67, 70], 0.06, 0.09);
    },
    bossspit() {
      tone(160, 0.3, 0.16, { type: 'triangle', to: 420 });
    },
    bossrays() {
      tone(70, 0.7, 0.3, { type: 'sawtooth', to: 40 });
    },
    teeter() {
      tone(700, 0.4, 0.08, { type: 'triangle', to: 420 });
    },
    bossfall() {
      tone(420, 1.1, 0.2, { type: 'sawtooth', to: 50 });
      run([72, 76, 79, 84], 0.08, 0.13, 0.1);
    },
    bossland() {
      play.bossthud();
    },
    bossend() {
      hiss(300, 1.4, 0.9, { type: 'lowpass' });
      tone(80, 1.2, 0.4, { to: 24 });
    },
    crumble() {
      tone(660, 0.14, 0.09, { type: 'square' });
      tone(520, 0.18, 0.09, { type: 'square', wait: 0.15 });
    },
    count(n) {
      hit(n ? 72 : 84, 0.2);
    },
    over() {
      run([64, 60, 57, 52], 0.15, 0.13, 0.1);
    },
    clear() {
      run([72, 76, 79, 84, 88, 91], 0.09, 0.14, 0.1);
    },
  };
  window.TileSound = {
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
    tick(danger) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      music.gain.setTargetAtTime(0.62, now, 0.3);
      roar.gain.setTargetAtTime(0.12 + danger * 0.8, now, 0.2);
      band();
    },
  };
})();
