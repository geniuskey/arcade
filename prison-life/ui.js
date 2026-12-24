'use strict';
(() => {
  const { Escape, away, wrap, toward } = window.Prison;
  const art = window.PrisonArt,
    sound = window.PrisonSound;
  const $ = (s) => document.querySelector(s);
  const canvas = $('#view'),
    view = new window.PrisonView(canvas),
    map = $('#map').getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let level = 'normal';
  for (const b of document.querySelectorAll('[data-diff]')) b.onclick = () => (level = b.dataset.diff);
  $('#startBtn').onclick = () => {
    intro.classList.remove('active');
    sound.wake();
    game = new Escape(level, hear);
    enter(0);
  };

  const rules = [
    ['guard', '경비 두 명이 허리에 <b>열쇠</b>를 차고 다닙니다. 앉아서 걸으면 발소리가 나지 않아요. 뒤로 다가가 열쇠를 빼내세요.', 'C', '앉아서 조용히 걷기'],
    ['dog', '<b>경비견</b>은 걷는 소리도 멀리서 듣습니다. 앉아서 움직이고, 동전을 던져 다른 곳으로 보내세요. 부품을 모으면 절단기가 됩니다.', 'SPACE', '동전 던지기'],
    ['camera', '붉은 빛은 <b>CCTV</b>의 시야입니다. 벽의 차단기를 내리면 그 구역의 불과 카메라가 꺼져요. 곧 경비가 확인하러 오니 자리를 피하세요.', 'E', '길게 눌러 차단기 내리기'],
    ['tower', '<b>탐조등</b>이 지나갈 때는 상자 옆에 붙어 앉으세요. 발전기 두 대를 끄면 전기 철조망을 자를 수 있습니다.', 'E', '길게 눌러 철조망 자르기'],
  ];
  const touchNames = { C: '앉기', SPACE: '동전', E: '행동' };

  let game,
    state = 'menu', // menu | card | play | caught | pause
    fx,
    clock = 0,
    walk = 0,
    since = 0,
    lastTime = 0,
    left = 0,
    toastTimer;
  const keys = new Set(),
    stick = { x: 0, y: 0 },
    once = {};
  let turn = 0,
    pitch = 0;

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) {
      const c = $('#face').getContext('2d');
      c.clearRect(0, 0, 80, 80);
      c.drawImage(face.canvas, (80 - face.w) / 2, (80 - face.h) / 2);
    }
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#ok').textContent = ok;
    onConfirm = confirm;
    const more = $('#more');
    more.replaceChildren();
    for (const [label, action] of extra || []) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = action;
      more.append(b);
    }
    card.hidden = false;
    $('#toast').hidden = true;
    release();
    $('#ok').focus({ preventScroll: true });
    // A key held from play must not dismiss the card straight away.
    since = performance.now();
  }
  function confirm() {
    if (performance.now() - since < 350) return;
    onConfirm();
  }
  $('#ok').onclick = confirm;
  function hide() {
    card.hidden = true;
    document.activeElement?.blur();
  }
  function resume() {
    hide();
    state = 'play';
    lastTime = 0;
    lock();
  }

  function enter(index) {
    game.load(index);
    ready();
    if (index === 1) ArcadePlay.award(0);
    state = 'card';
    const { name, rule } = game.block;
    const [face, text, key, action] = rules[index];
    show({
      face: art.faces[face],
      tag: `${index + 1}구역 · ${name}`,
      title: rule,
      text: `${text}<span class="key"><kbd>${touch ? touchNames[key] : key}</kbd>${action}</span><span class="key safe"><kbd>${touch ? '행동' : 'E'}</kbd>파란 불빛 사물함에 숨기</span>`,
      ok: index ? '들어가기' : '시작하기',
      confirm: resume,
    });
  }
  // Reset the picture for a fresh start on the current block.
  function ready() {
    view.load(game);
    sound.restart();
    pitch = 0;
    fx = { pitch: 0, bob: 0, sway: 0, eye: 0.6, reach: 0, calm };
    $('#floor').textContent = game.block.name;
    $('#item').src = art.props[game.block.item.id].canvas.toDataURL();
    hud();
  }
  function home() {
    hide();
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }
  const homeButton = ['메인 화면', home];

  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    show({
      tag: `${game.block.name} · ${game.block.rule}`,
      title: '일시 정지',
      text: help(),
      ok: '계속하기',
      confirm: resume,
      extra: [homeButton],
      kind: 'plain',
    });
  }
  const help = () =>
    touch
      ? '왼쪽을 끌어 이동 · 오른쪽을 끌어 둘러보기'
      : '<span class="keys"><kbd>WASD</kbd>이동<kbd>마우스 ← →</kbd>둘러보기<kbd>C</kbd>앉기<kbd>SHIFT</kbd>달리기<kbd>E</kbd>행동 · 숨기<kbd>SPACE</kbd>동전 던지기<kbd>Q</kbd>뒤돌아보기<kbd>M</kbd>지도</span>';

  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function won() {
    state = 'card';
    sound.quiet();
    const key = 'prison_escape_best_' + level,
      best = Number(ArcadeStorage.getItem(key)) || Infinity;
    if (game.time < best) ArcadeStorage.setItem(key, game.time.toFixed(1));
    const record = `<small>탈출 ${time(game.time)} · 최고 ${time(Math.min(best, game.time))} · 발각 ${game.alarms}번 · 체포 ${game.catches}번 · 증거 ${game.papers}/4</small>`;
    ArcadePlay.award(1);
    const all = game.papers === 4;
    if (all) {
      ArcadePlay.award(2);
      sound.play.home();
    } else sound.play.clear();
    show({
      face: art.faces.hero,
      tag: all ? '진짜 결말' : '탈옥 성공',
      title: all ? '누명을 벗다' : '철조망 너머로',
      text: all
        ? '아침 뉴스에 교도소장의 얼굴이 나왔다. 047번은 증거 봉투를 내려놓고 초인종을 눌렀다. "아빠!" 식탁 위에는 초가 그대로 꽂힌 케이크가 놓여 있었다.' + record
        : '047번은 밤길을 달렸다. 하지만 누명은 그대로다. 구역마다 남은 <b>증거</b>를 모두 찾으면 떳떳하게 집에 돌아갈 수 있을까?' + record,
      ok: '다시 하기',
      confirm: again,
      extra: [homeButton],
      kind: all ? 'dawn' : '',
    });
  }
  function again() {
    game = new Escape(level, hear);
    enter(0);
  }
  function lost() {
    state = 'card';
    const index = game.index,
      papers = game.papers - (game.evidence.taken ? 1 : 0);
    show({
      face: art.faces[game.killer],
      tag: `${game.block.name}에서 붙잡혔다`,
      title: '독방으로',
      text: {
        guard: '쫓기면 모퉁이를 돌아 시야를 끊고 사물함에 숨으세요. 느낌표가 물음표로 바뀌면 경비가 놓친 겁니다.',
        dog: '경비견 근처에서는 꼭 앉아서 움직이세요. 동전을 반대쪽으로 던지면 그쪽으로 달려갑니다.',
      }[game.killer],
      ok: '이 구역부터 다시',
      confirm() {
        // Evidence from earlier blocks stays with you; the clock keeps running.
        const { time: spent, catches, alarms } = game;
        game = new Escape(level, hear);
        Object.assign(game, { time: spent, catches, alarms, papers });
        enter(index);
      },
      extra: [homeButton],
    });
  }

  function toast(text, tone = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2400);
  }

  // ---------- events from the game ----------
  const place = (at) => {
    const p = game.player,
      a = wrap(toward(p, at) - p.a);
    return { pan: Math.sin(a) * 0.85, level: Math.max(0, 1 - away(at, p) / 11) ** 1.5 };
  };
  let lockedAt = 0;
  function hear(name, data) {
    const s = sound.play;
    if (name === 'step' || name === 'crouch') s[name](data);
    else if (name === 'door' || name === 'clink') {
      const { pan, level: loud } = place(data);
      s[name](pan, loud);
    } else if (['hide', 'unhide', 'throw', 'tired', 'snip'].includes(name)) s[name]();
    else if (name === 'watched') toast('경비가 보고 있다! 시야를 먼저 끊자', 'bad');
    else if (name === 'suspect') {
      s.suspect(place(data).pan, data.kind === 'dog');
      toast(data.kind === 'dog' ? '경비견이 귀를 세웠다' : '경비가 살피러 온다');
    } else if (name === 'spotted') {
      s.spotted(place(data).pan, data.kind === 'dog');
      toast(data.kind === 'dog' ? '경비견이 달려온다!' : '들켰다! 시야를 끊고 숨자', 'bad');
    } else if (name === 'alarm') {
      s.alarm();
      toast(game.block.outdoor ? '탐조등에 걸렸다! 경비가 온다' : 'CCTV에 찍혔다! 경비가 온다', 'bad');
    } else if (name === 'lost') toast('따돌렸다. 아직 근처를 찾고 있다');
    else if (name === 'item') {
      if (game.switches.length) s.power();
      else s.item(data);
      if (!game.open) toast(`${game.block.item.name} ${data} / ${game.block.need}`);
    } else if (name === 'unlock') {
      s.unlock();
      toast(game.block.outdoor ? '전기가 끊겼다! 초록 불빛의 철조망을 자르자' : '출구를 열 수 있다! 초록 불빛으로 가자', 'good');
    } else if (name === 'locked') {
      if (clock - lockedAt < 2.5) return;
      lockedAt = clock;
      s.locked();
      toast(game.block.outdoor ? '전기가 흐른다. 발전기부터 끄자' : `잠겨 있다. ${game.block.item.left} ${game.block.need - game.got}개 더 필요해`);
    } else if (name === 'evidence') {
      s.evidence();
      state = 'card';
      show({
        face: art.props.evidence,
        tag: `증거 ${game.papers} / 4`,
        title: `${game.block.name}에서 찾은 증거`,
        text: data,
        ok: '챙기기',
        confirm: resume,
        kind: 'paper',
      });
    } else if (name === 'caught') {
      state = 'caught';
      $('#hud').hidden = $('#slats').hidden = true;
      since = performance.now();
      sound.quiet();
      if (data.kind === 'dog') s.bite();
      else s.caught();
      if (touch) navigator.vibrate?.(250);
    } else if (name === 'clear') {
      s.clear();
      enter(game.index + 1);
    } else if (name === 'won') won();
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => {
    if (small[id] === value) return;
    small[id] = value;
    return true;
  };
  function hud() {
    if (set('lives', game.lives))
      $('#lives').innerHTML = '<i></i>'.repeat(game.lives) + '<i class="gone"></i>'.repeat(game.level.lives - game.lives);
    $('#lives').ariaLabel = `남은 기회 ${game.lives}번`;
    if (set('got', game.got + '/' + game.block.need)) $('#count').textContent = `${game.got} / ${game.block.need}`;
    if (set('papers', game.papers)) $('#papers').textContent = game.papers;
    if (set('coins', game.coins)) $('#coins b').textContent = game.coins;
    const p = game.player,
      job = game.target()?.type;
    const [label, hold] = {
      leave: ['나가기'],
      hide: ['숨기'],
      steal: ['열쇠 빼내기'],
      switch: [game.block.outdoor ? '발전기 끄기' : '차단기 내리기', true],
      cut: ['철조망 자르기', true],
    }[job] || [''];
    if (set('hint', label)) {
      $('#hint').hidden = $('#use').hidden = !label;
      $('#hint').innerHTML = `<kbd>E</kbd>${label}${hold ? ' <small>길게</small>' : ''}`;
      $('#use').innerHTML = label + (hold ? '<small>길게 누르기</small>' : '');
    }
    $('#task').hidden = game.task === null;
    $('#task').style.setProperty('--fill', (game.task || 0).toFixed(3));
    // The eye opens as somebody makes you out.
    $('#eye').style.setProperty('--open', game.exposure.toFixed(2));
    $('#eye').className = game.chased ? 'chase' : game.exposure > 0.05 ? 'seen' : p.hidden || p.crouch ? 'calm' : '';
    $('[data-act=crouch]').classList.toggle('on', p.crouch);
    $('#slats').hidden = !p.hidden;
    $('#stamina').style.setProperty('--fill', p.stamina.toFixed(3));
    $('#stamina').classList.toggle('tired', p.tired);
    $('#stamina').classList.toggle('full', p.stamina === 1);
    // Red closes in from the side the danger is on, for playing without sound.
    const danger = Math.max(0, game.danger - 0.3);
    const el = $('#danger').style;
    el.setProperty('--level', danger.toFixed(2));
    el.setProperty('--x', `${(50 + Math.sin(game.bearing) * 62).toFixed(0)}%`);
    el.setProperty('--y', `${(50 - Math.cos(game.bearing) * 62).toFixed(0)}%`);
    drawMap();
  }
  function drawMap() {
    const { w, h, player: p } = game,
      n = 5;
    if (map.canvas.width !== w * n || map.canvas.height !== h * n) {
      map.canvas.width = w * n;
      map.canvas.height = h * n;
    }
    map.clearRect(0, 0, w * n, h * n);
    const dot = (at, color, r) => {
      map.fillStyle = color;
      map.fillRect(Math.round(at.x * n) - r, Math.round(at.y * n) - r, r * 2, r * 2);
    };
    const colors = { '#': '#7a8396', '=': '#a8b4c6', '%': '#8595ad', K: '#59667a', H: '#3f9fd8', P: '#7a8396', T: '#ffb347', D: '#d9894a', c: '#7d5a36', t: '#5d6978', b: '#4d6350', ',': '#262b3a', '.': '#1a2338' };
    // He has worked in every one of these blocks: the plan is known, the details are not.
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = game.cells[y][x];
        map.globalAlpha = game.seen[y * w + x] ? 1 : 0.38;
        map.fillStyle = c === 'X' ? (game.open ? '#9dffc0' : '#ff2d3f') : colors[c];
        map.fillRect(x * n, y * n, n, n);
      }
    map.globalAlpha = 1;
    const known = (at) => game.seen[Math.floor(at.y) * w + Math.floor(at.x)];
    for (const i of game.items) if (!i.taken && known(i)) dot(i, '#ffd76a', 2);
    for (const s of game.switches) if (!s.done && Math.floor(clock * 3) % 2) dot(s, '#fffdf5', 2);
    if (!game.evidence.taken && known(game.evidence)) dot(game.evidence, '#ff9a5c', 2);
    if (game.open && Math.floor(clock * 4) % 2) dot(game.exit, '#9dffc0', 4);
    for (const l of game.lights) {
      map.fillStyle = '#fff2c066';
      map.beginPath();
      map.arc(l.x * n, l.y * n, 1.5 * n, 0, 7);
      map.fill();
    }
    const cone = (at, range, half, color) => {
      map.fillStyle = color;
      map.beginPath();
      map.moveTo(at.x * n, at.y * n);
      map.arc(at.x * n, at.y * n, range * n, at.a - half, at.a + half);
      map.fill();
    };
    for (const c of game.cameras) if (c.on && known(c)) cone(c, 4, 0.36, '#ff2d3f77');
    // Guards you can see or hear.
    for (const g of game.guards)
      if (game.known(g)) {
        const hot = g.mode === 'chase';
        if (g.kind === 'guard') cone(g, 3.4, 0.58, hot ? '#ff2d3f77' : '#ffe9a855');
        dot(g, hot ? '#ff2d3f' : g.mode === 'check' ? '#ffd76a' : '#ffb347', 3);
        if (g.key) dot(g, '#fffdf5', 1);
      }
    map.save();
    map.translate(p.x * n, p.y * n);
    map.rotate(p.a);
    map.fillStyle = '#fffdf5';
    map.beginPath();
    map.moveTo(6, 0);
    map.lineTo(-4, -4);
    map.lineTo(-4, 4);
    map.fill();
    map.restore();
  }

  // ---------- input ----------
  const moveKeys = {
    KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0],
  };
  const press = { KeyQ: 'back', KeyC: 'crouch', KeyE: 'use', Space: 'throw', KeyM: 'map', KeyP: 'pause', Escape: 'pause' };
  function act(name) {
    if (state !== 'play') return;
    if (name === 'pause') pause();
    else if (name === 'map') $('#map').classList.toggle('off');
    else once[name] = true;
  }
  function release() {
    keys.clear();
    stick.x = stick.y = turn = 0;
    $('#knob').style.transform = '';
    for (const k in once) delete once[k];
    for (const b of document.querySelectorAll('.held')) b.classList.remove('held');
    if (state !== 'play' && document.pointerLockElement) document.exitPointerLock();
  }
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat) return e.preventDefault();
      if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) confirm();
      else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) {
        e.preventDefault();
        confirm();
      }
      return;
    }
    if (e.code in moveKeys || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
    if (!e.repeat && press[e.code]) act(press[e.code]);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => (state === 'play' ? pause() : release()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  let hadLock = false;
  async function lock() {
    if (touch || document.pointerLockElement) return;
    try {
      await canvas.requestPointerLock();
    } catch {
      // Dragging still turns the view, and a click asks again.
    }
  }
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) hadLock = true;
    else if (hadLock) {
      hadLock = false;
      pause();
    }
  });
  const look = (dx, dy, k) => {
    turn += dx * k;
    pitch = Math.max(-46, Math.min(46, pitch - dy * k * 90));
  };
  addEventListener('mousemove', (e) => {
    if (state === 'play' && document.pointerLockElement) look(e.movementX, e.movementY, 0.0024);
  });

  // Left half of the screen is a floating stick, the rest turns the head.
  const fingers = new Map();
  const pad = $('#pad');
  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('button')) return;
    if (e.pointerType === 'mouse') lock();
    const moves = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && ![...fingers.values()].some((f) => f.moves);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, moves });
    if (moves) {
      pad.style.left = e.clientX + 'px';
      pad.style.top = e.clientY + 'px';
      pad.classList.add('live');
    }
  });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || state !== 'play' || document.pointerLockElement) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    if (f.moves) {
      const size = Math.max(1, Math.hypot(dx, dy) / 44);
      stick.x = dx / 44 / size;
      stick.y = -dy / 44 / size;
      $('#knob').style.transform = `translate(${dx / size}px,${dy / size}px)`;
    } else {
      look(dx, dy, e.pointerType === 'mouse' ? 0.005 : 0.0075);
      f.x = e.clientX;
      f.y = e.clientY;
    }
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      if (fingers.get(e.pointerId)?.moves) {
        stick.x = stick.y = 0;
        $('#knob').style.transform = '';
        pad.removeAttribute('style');
        pad.classList.remove('live');
      }
      fingers.delete(e.pointerId);
    });
  for (const b of document.querySelectorAll('[data-act]')) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('held');
      b.setPointerCapture(e.pointerId);
      if (b.dataset.act !== 'run') act(b.dataset.act);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(type, () => b.classList.remove('held'));
  }
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  function read(dt) {
    let { x, y } = stick;
    for (const [code, [a, b]] of Object.entries(moveKeys))
      if (keys.has(code)) {
        x += a;
        y += b;
      }
    const arrows = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const input = {
      x,
      y,
      turn: turn + arrows * 2.7 * dt,
      run: keys.has('ShiftLeft') || keys.has('ShiftRight') || !!$('[data-act=run].held'),
      hold: keys.has('KeyE') || !!$('[data-act=use].held'),
      ...once,
    };
    turn = 0;
    for (const k in once) delete once[k];
    return input;
  }

  // ---------- frame ----------
  function fit() {
    const box = canvas.getBoundingClientRect();
    if (box.width && box.height) view.resize(box.width / box.height);
  }
  addEventListener('resize', fit);
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    fit();
    if (state === 'caught') {
      const k = (now - since) / 1250;
      if (k < 1) return view.caught(game.killer, k, calm);
      $('#hud').hidden = false;
      hud();
      if (game.status === 'over') return lost();
      game.reset();
      ready();
      state = 'play';
      toast(`끌려 돌아왔다. 남은 기회 ${game.lives}번`, 'bad');
      return;
    }
    if (state === 'play') {
      clock += dt;
      left += dt;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP, read(STEP));
      }
      if (state === 'caught' || state === 'menu') return;
      const p = game.player;
      walk += p.moving ? dt * (p.running ? 12 : 7.5) : 0;
      const amount = calm ? 0 : p.moving ? (p.running ? 4 : 2) : 0;
      fx.bob += (Math.sin(walk) * amount - fx.bob) * Math.min(1, dt * 14);
      fx.sway += (Math.cos(walk / 2) * amount * 2.4 - fx.sway) * Math.min(1, dt * 9);
      fx.pitch = Math.round(pitch);
      fx.eye += ((p.crouch && !p.hidden ? 0.4 : 0.6) - fx.eye) * Math.min(1, dt * 11);
      fx.reach += ((game.coin ? 1 : 0) - fx.reach) * Math.min(1, dt * 8);
      if (state === 'play') sound.ambience(game, clock, place);
      hud();
    }
    view.draw(clock, fx);
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.prisonDebug = { get game() { return game; }, get state() { return state; }, enter, view };
})();
