'use strict';
// A sea band, played note by note, the surf, and every sound of the siege.
(() => {
  let ctx, master, music, noise, surf;
  const hush = () => ArcadePlay.muted;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // Each song: chords of the bar (semitones above the root), a melody of 32 eighths and its speed.
  const _ = null;
  const songs = {
    chart: { bpm: 100, root: 62, chords: [[0, 4, 7, 12], [5, 9, 12, 17], [-3, 0, 4, 9], [-5, -1, 2, 7]], lead: [12, _, 7, 12, 16, _, 14, 12, 17, _, 16, 14, 12, _, 9, _, 12, _, 9, 12, 16, _, 14, 12, 11, _, 14, _, 7, _, _, _] },
    shore: { bpm: 112, root: 57, chords: [[0, 3, 7, 12], [-2, 2, 5, 10], [-4, 0, 3, 8], [-5, 2, 7, 11]], lead: [12, _, 12, 14, 15, _, 12, _, 10, _, 14, _, 17, 15, 14, _, 12, _, 8, 12, 15, _, 17, _, 14, _, 11, _, 7, _, _, _] },
    mist: { bpm: 92, root: 59, chords: [[0, 3, 7, 14], [-4, 3, 7, 12], [1, 5, 8, 12], [-5, -1, 2, 7]], lead: [19, _, _, 15, 14, _, _, _, 15, _, _, 12, 7, _, _, _, 13, _, _, 17, 20, _, 17, _, 19, _, 14, _, 11, _, _, _] },
    fire: { bpm: 126, root: 55, chords: [[0, 3, 7, 12], [0, 3, 7, 12], [-4, 0, 3, 8], [-2, 2, 5, 10]], lead: [12, 12, _, 15, _, 12, 19, _, 18, _, 19, _, 15, _, 12, _, 20, _, 19, _, 15, _, 12, 15, 17, _, 14, _, 10, 14, 17, _] },
    boss: { bpm: 138, root: 52, chords: [[0, 7, 12, 15], [1, 8, 13, 17], [0, 7, 12, 15], [-1, 6, 11, 15]], lead: [12, _, 15, 12, 19, _, 18, _, 13, _, 17, 13, 20, _, 19, _, 24, _, 22, 19, 15, _, 19, _, 23, _, 18, _, 15, 18, 11, _] },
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
      f.frequency.value = 520;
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

  // ---------- the band ----------
  let song = null,
    beat = 0,
    next = 0,
    fight = false;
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
        // The drums only join while there is fighting.
        if (fight) {
          if (i % 8 === 0 || i % 16 === 11) voice(130, next, 0.13, 0.28, 'sine', music, 46);
          if (i % 8 === 4) rush(1700, next, 0.1, 0.1, 'bandpass', music);
          if (i % 2) rush(8000, next, 0.03, 0.035, 'highpass', music);
        }
      }
      beat++;
      next += step;
    }
  }

  // Many guns fire at once; the same sound twice within a moment is only noise.
  const last = {};
  const spare = (id, gap) => {
    const now = performance.now();
    if (now - (last[id] || -1e4) < gap) return false;
    last[id] = now;
    return true;
  };
  const play = {
    bolt: () => spare('bolt', 70) && (hiss(2600, 0.07, 0.13, { q: 2 }), tone(520, 0.07, 0.03, { type: 'triangle', to: 240 })),
    boom: () => spare('boom', 90) && (tone(150, 0.2, 0.17, { to: 42 }), hiss(500, 0.16, 0.2, { type: 'lowpass' })),
    herofire: () => (tone(210, 0.24, 0.24, { to: 46 }), hiss(700, 0.2, 0.34, { type: 'lowpass' })),
    burst: () => spare('burst', 80) && hiss(900, 0.2, 0.16, { q: 0.6 }),
    pour: () => spare('pour', 200) && hiss(1200, 0.35, 0.1, { q: 0.7 }),
    hit: () => spare('hit', 60) && hiss(1500, 0.04, 0.08),
    clash: () => spare('clash', 140) && tone(1300 + Math.random() * 500, 0.05, 0.02, { type: 'square' }),
    fall: () => spare('fall', 60) && tone(hz(76 + Math.floor(Math.random() * 3) * 3), 0.09, 0.045, { type: 'triangle' }),
    sink(f) {
      hiss(300, f.boss ? 1.6 : 0.5, f.boss ? 0.9 : 0.4, { type: 'lowpass' });
      chord(f.boss ? [60, 64, 67, 72, 76, 79] : [72, 79], 0.07, 0.5, 0.07, 0.05);
    },
    strand: () => spare('strand', 200) && (tone(120, 0.4, 0.2, { type: 'sawtooth', to: 60 }), hiss(420, 0.35, 0.3)),
    landing: () => spare('landing', 200) && hiss(700, 0.4, 0.2, { q: 0.5 }),
    build() {
      for (const w of [0, 0.09, 0.18]) hiss(1500, 0.05, 0.28, { wait: w, q: 3 });
      tone(hz(69), 0.2, 0.06, { type: 'triangle', wait: 0.2 });
    },
    upgrade: () => chord([69, 73, 76, 81], 0.06, 0.35, 0.08),
    sell: () => chord([76, 71], 0.07, 0.2, 0.07),
    tide(to) {
      hiss(to === 'high' ? 700 : 420, 1.6, 0.34, { q: 0.5 });
      chord(to === 'high' ? [57, 64, 69] : [69, 64, 57], 0.12, 0.9, 0.07);
    },
    wave() {
      chord([50, 57, 62], 0.02, 0.9, 0.12);
      chord([50, 57, 62], 0.02, 0.7, 0.1, 0.32);
    },
    bosscome() {
      tone(74, 1.4, 0.24, { type: 'sawtooth', to: 52 });
      chord([38, 44, 50], 0.18, 1.4, 0.14);
    },
    early: () => chord([79, 84, 88], 0.05, 0.25, 0.06),
    wound() {
      tone(130, 0.3, 0.26, { type: 'sawtooth', to: 50 });
      hiss(260, 0.3, 0.5, { type: 'lowpass' });
    },
    storm() {
      for (const w of [0, 0.16, 0.3]) hiss(1800, 0.12, 0.5, { wait: w, type: 'highpass' });
      hiss(140, 1.6, 1, { type: 'lowpass' });
      tone(90, 1.2, 0.26, { to: 34 });
    },
    moon: () => chord([64, 71, 76, 83, 88], 0.12, 1.5, 0.08),
    stun: () => spare('stun', 250) && tone(300, 0.3, 0.09, { type: 'square', to: 90 }),
    tentacle: () => spare('arms', 300) && (tone(80, 0.5, 0.2, { type: 'sawtooth', to: 130 }), hiss(500, 0.4, 0.3)),
    broadside: () => spare('side', 200) && (tone(120, 0.3, 0.2, { to: 40 }), hiss(400, 0.25, 0.4, { type: 'lowpass' })),
    blast: () => (tone(110, 0.6, 0.34, { to: 32 }), hiss(320, 0.6, 0.8, { type: 'lowpass' })),
    gulp: () => (tone(300, 0.6, 0.2, { to: 50 }), hiss(400, 0.7, 0.4)),
    freeze: () => (chord([88, 93, 95], 0.04, 0.5, 0.05), hiss(6000, 0.4, 0.08, { type: 'highpass' })),
    toll: () => (chord([69, 81], 0.01, 1.6, 0.1), tone(hz(76.3), 1.2, 0.04)),
    tax: () => chord([84, 88], 0.05, 0.2, 0.05),
    haunt: () => (tone(520, 1.2, 0.09, { to: 180 }), hiss(900, 1, 0.12)),
    no: () => spare('no', 150) && tone(150, 0.12, 0.09, { type: 'square', to: 110 }),
    pick: () => tone(hz(81), 0.06, 0.05, { type: 'triangle' }),
    clear: () => (chord([60, 64, 67, 72, 76, 79, 84], 0.1, 1.2, 0.1, 0.2), chord([36, 43], 0.4, 1.6, 0.16)),
    over: () => chord([62, 58, 53, 46], 0.18, 0.9, 0.13, 0.2),
    home: () => (chord([62, 66, 69, 74, 73, 78, 81, 86], 0.2, 1.6, 0.09), chord([38, 45], 0.8, 2.4, 0.16)),
  };
  window.IslandSound = {
    wake,
    play,
    song(name) {
      if (song === songs[name]) return;
      song = songs[name];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.1;
    },
    quiet() {
      if (ctx) for (const n of [music, surf]) n.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
    // Called every frame while there is something to hear.
    tick(busy, soft) {
      if (!ctx) return;
      const now = ctx.currentTime;
      fight = busy;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      music.gain.setTargetAtTime(soft ? 0.3 : 0.55, now, 0.3);
      surf.gain.setTargetAtTime(0.1 + 0.07 * Math.sin(now * 0.7), now, 0.3);
      band();
    },
  };
})();
