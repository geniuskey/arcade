'use strict';
// All sound is synthesised. Boots, dogs and doors are placed left or right of the listener.
(() => {
  let ctx, master, noise, bed;
  const hush = () => ArcadePlay.muted;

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
      // The building at night: mains hum and air ducts.
      bed = ctx.createGain();
      bed.gain.value = 0;
      bed.connect(master);
      for (const [hz, level] of [[60, 0.035], [120, 0.012]]) {
        const o = ctx.createOscillator(),
          g = ctx.createGain();
        o.frequency.value = hz;
        o.type = 'triangle';
        g.gain.value = level;
        o.connect(g).connect(bed);
        o.start();
      }
      const s = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain();
      s.buffer = noise;
      s.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 340;
      g.gain.value = 0.045;
      s.connect(f).connect(g).connect(bed);
      s.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function out(level, pan, at, length) {
    const g = ctx.createGain(),
      p = ctx.createStereoPanner();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    p.pan.value = pan;
    g.connect(p).connect(master);
    return g;
  }
  function tone(hz, length, level, { type = 'sine', to = hz, pan = 0, wait = 0 } = {}) {
    if (!ctx || hush()) return;
    const at = ctx.currentTime + wait,
      o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(out(level, pan, at, length));
    o.start(at);
    o.stop(at + length);
  }
  function hiss(hz, length, level, { q = 1, pan = 0, wait = 0, type = 'bandpass' } = {}) {
    if (!ctx || hush()) return;
    const at = ctx.currentTime + wait,
      s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    s.buffer = noise;
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    s.connect(f).connect(out(level, pan, at, length));
    s.start(at, Math.random());
    s.stop(at + length);
  }
  const bark = (pan, wait = 0) => {
    tone(330, 0.13, 0.26, { type: 'sawtooth', to: 150, pan, wait });
    hiss(900, 0.13, 0.4, { q: 1.4, pan, wait });
  };
  const chord = (notes, gap, length, level, wait = 0) =>
    notes.forEach((hz, i) => tone(hz, length, level, { type: 'triangle', wait: wait + i * gap }));

  let beat = 0,
    nextBeat = 0;
  const strides = new Map();

  const play = {
    key(i) {
      const hz = 261.63 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][i] / 12);
      tone(hz, 0.9, 0.24, {type: 'triangle'});
      tone(hz * 2, 0.35, 0.075);
    },
    jump() {
      hiss(740, 0.18, 0.18);
      tone(140, 0.16, 0.07, { type: 'triangle', to: 315 });
    },
    land() {
      hiss(235, 0.24, 0.65, { type: 'lowpass' });
      tone(108, 0.17, 0.23, { to: 42 });
      hiss(1100, 0.09, 0.11, { wait: 0.03 });
    },
    knockdown(pan, level) {
      this.clink(pan, level);
      hiss(520, 0.15, level * 0.5, { pan });
      tone(165, 0.28, level * 0.22, { pan, to: 49, wait: 0.1 });
      hiss(240, 0.32, level * 0.85, { pan, type: 'lowpass', wait: 0.23 });
    },
    step(kind) {
      // Crouched, bare soles; walking; running
      hiss([420, 150, 200][kind], [0.05, 0.1, 0.11][kind], [0.05, 0.22, 0.5][kind], { type: 'lowpass' });
      if (kind === 2) hiss(1300, 0.04, 0.05);
    },
    crouch(down) {
      hiss(down ? 500 : 700, 0.16, 0.1);
    },
    water(flush) {
      hiss(flush ? 490 : 1900, 1.2, flush ? 0.34 : 0.15, { q: 0.55 });
      hiss(flush ? 210 : 1050, 0.7, 0.12, { wait: 0.5 });
    },
    door(pan, level, opening) {
      // Latch, then the rollers on the metal track.
      if (opening) {
        hiss(2600, 0.09, 0.38 * level, { pan });
        tone(1280, 0.13, 0.09 * level, { pan, to: 970 });
      }
      hiss(630, 0.36, 0.42 * level, { q: 1.8, pan });
      tone(opening ? 178 : 124, 0.31, 0.07 * level, { type: 'sawtooth', to: opening ? 110 : 202, pan });
      for (const wait of [0.05, 0.12, 0.19])
        hiss(1350, 0.095, 0.16 * level, { pan, wait, q: 3 });
    },
    doorStop(pan, level, opening) {
      const impact = level * (opening ? 0.56 : 1);
      hiss(360, 0.19, 0.68 * impact, { pan });
      for (const hz of [146, 437, 1013])
        tone(hz, 0.32, 0.11 * impact, { pan, to: hz * 0.98 });
      if (!opening) hiss(2200, 0.12, 0.42 * level, { pan, wait: 0.075 });
    },
    hide() {
      hiss(620, 0.2, 0.2, { q: 5 });
      hiss(190, 0.12, 0.45, { wait: 0.18 });
    },
    unhide() {
      hiss(560, 0.26, 0.2, { q: 5 });
    },
    throw() {
      hiss(1100, 0.14, 0.12);
    },
    clink(pan, level) {
      tone(2350, 0.35, 0.16 * level + 0.03, { pan });
      tone(3520, 0.22, 0.08 * level + 0.01, { pan });
    },
    item(n) {
      chord([523, 659, 784].slice(0, n), 0.08, 0.35, 0.11);
      tone(1046, 0.5, 0.05, { wait: n * 0.08 });
    },
    power() {
      hiss(260, 0.2, 0.6);
      tone(120, 1.4, 0.2, { type: 'sawtooth', to: 26, wait: 0.05 });
    },
    unlock() {
      hiss(300, 0.5, 0.4, { wait: 0.35 });
      chord([196, 262, 330, 392], 0.11, 0.7, 0.09, 0.35);
    },
    locked() {
      for (const wait of [0, 0.11]) hiss(900, 0.06, 0.25, { q: 6, wait });
    },
    snip() {
      hiss(3400, 0.05, 0.4, { q: 3 });
      tone(1500, 0.12, 0.09, { type: 'square', to: 900 });
    },
    evidence() {
      hiss(3200, 0.22, 0.08);
      chord([440, 523, 659], 0.2, 1.1, 0.06, 0.1);
    },
    tired() {
      for (const wait of [0, 0.5, 1]) hiss(1100, 0.35, 0.09, { wait });
    },
    suspect(pan, dog) {
      if (dog) return tone(120, 0.7, 0.16, { type: 'sawtooth', to: 90, pan });
      // Two grunts: "who's there?"
      tone(190, 0.14, 0.12, { type: 'sawtooth', to: 170, pan });
      tone(160, 0.22, 0.12, { type: 'sawtooth', to: 235, pan, wait: 0.18 });
    },
    spotted(pan, dog) {
      if (dog) for (const wait of [0, 0.22, 0.44]) bark(pan, wait);
      else {
        for (let i = 0; i < 2; i++) {
          tone(2500, 0.24, 0.1, { type: 'square', to: 2650, pan, wait: i * 0.3 });
          hiss(2700, 0.24, 0.16, { q: 8, pan, wait: i * 0.3 });
        }
      }
      tone(80, 0.6, 0.35, { to: 45 });
    },
    smash() {
      tone(103,0.32,0.3,{to:28});
      hiss(470,0.34,0.6);
      for (const wait of [0.04,0.13,0.22]) hiss(2400,0.09,0.18,{wait});
    },
    missile(incoming) {
      if(incoming){
        for(const wait of [0,.22,.44])tone(930,.13,.12,{to:690,wait});
      }else{
        tone(150,.38,.22,{to:38});
        hiss(880,.54,.36,{q:.6});
      }
    },
    gunfire(side) {
      const pan=side*.38;
      tone(165,.085,.19,{to:39,pan});
      hiss(1750,.058,.37,{q:.55,pan});
      hiss(440,.12,.22,{q:.7,pan});
    },
    rotor({pan,level}) {
      for(let i=0;i<6;i++){
        const wait=i*.08;
        tone(74,.075,.14*level,{to:39,pan,wait});
        hiss(230,.072,.21*level,{q:.6,pan,wait});
      }
    },
    metalCrash() {
      tone(122,.38,.45,{to:34});
      hiss(530,.53,.62,{q:.6});
      for(let i=0;i<8;i++){
        const wait=.04+i*.048,pan=Math.sin(i*5)*.7;
        tone(470+i*271,.095,.055,{type:'triangle',to:240+i*181,wait,pan});
        hiss(3200+i*450,.11,.17,{wait,pan});
      }
    },
    pursuit(gap) {
      const volume=.085*(1-gap/70);
      tone(550,.4,volume,{type:'triangle',to:980});
      tone(980,.55,volume,{type:'triangle',to:550,wait:.4});
    },
    alarm() {
      for (let i = 0; i < 4; i++) {
        tone(520, 0.3, 0.08, { type: 'square', to: 760, wait: i * 0.6 });
        tone(760, 0.3, 0.08, { type: 'square', to: 520, wait: i * 0.6 + 0.3 });
      }
    },
    caught() {
      hiss(500, 0.4, 0.5);
      chord([311, 233, 175, 117], 0.16, 0.5, 0.16);
      tone(60, 0.8, 0.5, { to: 32 });
    },
    bite() {
      bark(0);
      bark(0, 0.2);
      this.caught();
    },
    clear() {
      chord([262, 330, 392, 523], 0.13, 0.7, 0.08);
    },
    home() {
      chord([392, 494, 587, 784, 659, 587, 784, 988], 0.3, 1.5, 0.08);
    },
  };

  window.PrisonSound = {
    wake,
    play,
    quiet() {
      if (ctx) bed.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
    // Called every frame during play.
    ambience(game, t, place) {
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(hush() ? 0 : 0.8, now, 0.05);
      bed.gain.setTargetAtTime(1, now, 0.4);
      // Boots and paws: the only way to follow somebody behind a wall.
      for (const g of game.guards) {
        const walked = (strides.get(g.id) || 0) + g.moved,
          dog = g.kind === 'dog';
        if (walked < (dog ? 0.5 : 0.75)) {
          strides.set(g.id, walked);
          continue;
        }
        strides.set(g.id, 0);
        const { pan, level } = place(g);
        if (dog) hiss(2600, 0.04, 0.22 * level, { q: 2, pan });
        else {
          hiss(130, 0.14, 0.85 * level, { type: 'lowpass', pan });
          hiss(900, 0.03, 0.14 * level, { pan });
          if (g.key) hiss(6000, 0.07, 0.16 * level, { q: 9, pan, wait: 0.12 });
        }
        if (dog && g.mode === 'chase') bark(pan);
      }
      // A bass line that doubles its speed in a chase.
      if (t > nextBeat) {
        nextBeat = t + (game.chased ? 0.16 : 0.32);
        const root = [73.4, 65.4, 55, 58.3][(beat >> 4) % 4];
        if (game.chased) tone(root * (beat % 2 ? 2 : 1), 0.18, 0.2, { type: 'triangle' });
        else if (beat % 4 === 0 || beat % 8 === 3) tone(root * (beat % 8 === 3 ? 2 : 1), 0.45, 0.1, { type: 'triangle' });
        if (game.exposure > 0.1 && !game.chased && beat % 2 === 0) tone(700 + game.exposure * 500, 0.07, 0.05 + game.exposure * 0.06, { type: 'square' });
        beat++;
      }
    },
    restart() {
      nextBeat = beat = 0;
      strides.clear();
    },
  };
})();
