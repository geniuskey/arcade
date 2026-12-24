'use strict';
(() => {
  const { Night, floors, away, wrap } = window.Rio;
  const art = window.RioArt,
    sound = window.RioSound;
  const $ = (s) => document.querySelector(s);
  const canvas = $('#view'),
    view = new window.RioView(canvas),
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
    game = new Night(level, hear);
    enter(0);
  };

  const rules = [
    ['긴 머리 귀신 <b>유리</b>는 보고 있으면 꼼짝하지 못해요. 눈을 떼면 소리 없이 다가옵니다. 등 뒤에서 숨소리가 들리면 바로 뒤돌아보세요!', 'Q', '뒤돌아보기'],
    ['<b>수위</b>는 앞을 못 보지만 귀가 밝아요. 뛰면 멀리서도 듣고, 가까이서는 걷는 소리도 듣습니다. 다가오면 가만히 서 있으세요.', 'SPACE', '야광볼 던져 유인하기'],
    ['노란 옷을 입은 <b>아이</b>는 빛을 따라와요. 자장가가 가까워지면 손전등을 끄고 자리를 옮기세요. 야광볼에도 이끌립니다.', 'F', '손전등 켜고 끄기'],
    ['<b>유리</b>와 <b>수위</b>가 함께 있어요. 열쇠 조각을 모두 모으면 유리는 더 이상 멈추지 않습니다. 그때는 현관까지 달리세요. 숨이 차면 캐비닛에서 쉬어도 됩니다.', 'SHIFT', '달리기'],
  ];
  const touchNames = { Q: '뒤돌기', SPACE: '야광볼', F: '손전등', SHIFT: '달리기' };

  let game,
    state = 'menu', // menu | card | play | scare | pause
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
    const [text, key, action] = rules[index];
    const ghost = game.floor.ghosts[0];
    show({
      face: art.faces[ghost],
      tag: `${game.floor.name} · ${game.floor.item.name} 3개를 찾아 계단으로`,
      title: game.floor.rule,
      text: `${text}<span class="key"><kbd>${touch ? touchNames[key] : key}</kbd>${action}</span><span class="key safe"><kbd>${touch ? '숨기' : 'E'}</kbd>초록 불빛 캐비닛에 숨기</span>`,
      ok: index ? '들어가기' : '시작하기',
      confirm: resume,
    });
  }
  // Reset the picture for a fresh start on the current floor.
  function ready() {
    view.load(game);
    sound.restart();
    pitch = 0;
    fx = { pitch: 0, bob: 0, sway: 0, torch: 1, glitch: 0, calm };
    $('#floor').textContent = game.floor.name;
    $('#item').src = art.props[game.floor.item.id].canvas.toDataURL();
    $('#balls').hidden = $('[data-act=throw]').hidden = !game.index;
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
      tag: `${game.floor.name} · ${game.floor.rule}`,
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
      : '<span class="keys"><kbd>WASD</kbd>이동<kbd>마우스 ← →</kbd>둘러보기<kbd>SHIFT</kbd>달리기<kbd>Q</kbd>뒤돌아보기<kbd>E</kbd>캐비닛에 숨기<kbd>F</kbd>손전등<kbd>SPACE</kbd>야광볼<kbd>M</kbd>지도</span>';

  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function won() {
    state = 'card';
    sound.quiet();
    const key = 'rio_night_best_' + level,
      best = Number(ArcadeStorage.getItem(key)) || Infinity;
    if (game.time < best) ArcadeStorage.setItem(key, game.time.toFixed(1));
    const record = `<small>탈출 ${time(game.time)} · 최고 ${time(Math.min(best, game.time))} · 붙잡힘 ${game.catches}번 · 일기 ${game.diaries}/4</small>`;
    ArcadePlay.award(1);
    const all = game.diaries === 4;
    if (all) {
      ArcadePlay.award(2);
      sound.play.home();
    } else sound.play.clear();
    show({
      face: all ? art.faces.friend : art.faces.yuri,
      tag: all ? '진짜 결말' : '탈출 성공',
      title: all ? '같이 집에 가자' : '학교를 빠져나왔다',
      text: all
        ? '현관 앞에서 리오는 뒤를 돌아보았다. "유리야, 같이 집에 가자." 긴 머리 사이로 처음 웃는 얼굴이 보였다. 눈 위에 발자국 두 줄이 나란히 찍혔다.' + record
        : '문이 닫히기 직전, 유리는 쫓아오던 걸음을 멈추고 무언가 말하려 했다. 학교 어딘가에 남은 <b>일기</b>를 모두 읽으면 그 말을 알 수 있을까?' + record,
      ok: '다시 하기',
      confirm: again,
      extra: [homeButton],
      kind: all ? 'snow' : '',
    });
  }
  function again() {
    game = new Night(level, hear);
    enter(0);
  }
  function lost() {
    state = 'card';
    const index = game.index,
      diaries = game.diaries - (game.diary.taken ? 1 : 0);
    show({
      face: art.faces[game.killer],
      tag: `${game.floor.name}에서 붙잡혔다`,
      title: '불이 꺼졌다',
      text: {
        yuri: '유리의 숨소리가 들리면 곧바로 뒤돌아보세요. 추격전에서는 체력을 아끼며 현관까지 달리면 됩니다.',
        guard: '수위가 3칸 안으로 다가오면 멈춰 서세요. 야광볼을 반대쪽으로 던지면 그쪽으로 갑니다.',
        child: '아이가 쫓아오면 손전등을 끄고 옆으로 비켜나세요. 마지막으로 빛을 본 자리만 살핍니다.',
      }[game.killer],
      ok: '이 층부터 다시',
      confirm() {
        // Diaries from earlier floors stay with you; the clock keeps running.
        const { time: spent, catches } = game;
        game = new Night(level, hear);
        Object.assign(game, { time: spent, catches, diaries });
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
      a = wrap(Math.atan2(at.y - p.y, at.x - p.x) - p.a);
    return { pan: Math.sin(a) * 0.85, level: Math.max(0, 1 - away(at, p) / 11) ** 1.5 };
  };
  let lockedAt = 0;
  function hear(name, data) {
    const s = sound.play;
    if (name === 'step') s.step(data);
    else if (name === 'door' || name === 'bounce') {
      const { pan, level: loud } = place(data);
      s[name](pan, loud);
    } else if (name === 'light') s.light();
    else if (name === 'hide' || name === 'unhide') s[name]();
    else if (name === 'tooclose') toast('너무 가까워! 떨어진 다음 숨자', 'bad');
    else if (name === 'throw' || name === 'tired' || name === 'breath' || name === 'face' || name === 'blink') {
      s[name]();
      if (name === 'breath') toast('등 뒤에 누군가 있다…', 'bad');
    } else if (name === 'spot') {
      s.spot(place(data).pan, data.kind);
      toast(data.kind === 'guard' ? '수위가 소리를 들었다' : '아이가 빛을 발견했다', 'bad');
    } else if (name === 'lost') toast('아이가 빛을 놓쳤다');
    else if (name === 'item') {
      s.item(data);
      if (data < 3) toast(`${game.floor.item.name} ${data} / 3`);
    } else if (name === 'unlock') {
      s.unlock();
      toast('계단 문이 열렸다! 초록 불빛으로 가자', 'good');
    } else if (name === 'finale') {
      s.finale();
      toast('유리가 깨어났다. 현관으로 뛰어!', 'bad');
    } else if (name === 'locked') {
      if (clock - lockedAt < 2.5) return;
      lockedAt = clock;
      s.locked();
      toast(`잠겨 있다. ${game.floor.item.left} ${3 - game.got}개 더 필요해`);
    } else if (name === 'diary') {
      s.diary();
      state = 'card';
      show({
        face: art.props.diary,
        tag: `유리의 일기 ${game.diaries} / 4`,
        title: `${game.floor.name}에서 찾은 일기`,
        text: data,
        ok: '덮기',
        confirm: resume,
        kind: 'paper',
      });
    } else if (name === 'caught') {
      state = 'scare';
      $('#hud').hidden = $('#slats').hidden = true;
      since = performance.now();
      sound.quiet();
      s.scream();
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
    if (set('got', game.got)) $('#count').textContent = `${game.got} / 3`;
    if (set('pages', game.diaries)) $('#pages').textContent = game.diaries;
    if (set('ball', game.balls)) $('#balls b').textContent = game.balls;
    const p = game.player;
    const hint = p.hidden ? '나가기' : game.cabinet() ? '숨기' : '';
    if (set('hint', hint)) {
      $('#hint').hidden = $('#hide').hidden = !hint;
      $('#hint').innerHTML = `<kbd>E</kbd>${hint}`;
      $('#hide').textContent = hint;
    }
    $('#slats').hidden = !p.hidden;
    $('#stamina').style.setProperty('--fill', p.stamina.toFixed(3));
    $('#stamina').classList.toggle('tired', p.tired);
    $('#stamina').classList.toggle('full', p.stamina === 1);
    // Red closes in from the side the danger is on, for playing without sound.
    const danger = Math.max(0, game.danger - 0.15);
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
    const colors = { '#': '#6f82ab', K: '#6b5244', H: '#5fce8b', P: '#6f82ab', D: '#c99257', d: '#453a45', ',': '#2f2b3c', '.': '#1f2b4b' };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!game.seen[y * w + x]) continue;
        const c = game.cells[y][x];
        map.fillStyle = c === 'X' ? (game.got === 3 ? '#9dffc0' : '#ff2d3f') : colors[c];
        map.fillRect(x * n, y * n, n, n);
      }
    const known = (at) => game.seen[Math.floor(at.y) * w + Math.floor(at.x)];
    for (const i of game.items) if (!i.taken && known(i)) dot(i, '#ffd76a', 2);
    if (!game.diary.taken && known(game.diary)) dot(game.diary, '#ff8fbd', 2);
    if (game.got === 3 && Math.floor(clock * 4) % 2) dot(game.exit, '#9dffc0', 4);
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
  const press = { KeyQ: 'back', KeyF: 'light', KeyE: 'hide', Space: 'throw', KeyM: 'map', KeyP: 'pause', Escape: 'pause' };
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
    const run = b.dataset.act === 'run';
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('held');
      b.setPointerCapture(e.pointerId);
      if (!run) act(b.dataset.act);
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
    if (state === 'scare') {
      const k = (now - since) / 1250;
      if (k < 1) return view.scare(game.killer, k, calm);
      $('#hud').hidden = false;
      hud();
      if (game.status === 'over') return lost();
      game.reset();
      ready();
      state = 'play';
      toast(`정신을 차려 보니 처음 자리다. 기회 ${game.lives}번`, 'bad');
      return;
    }
    if (state === 'play') {
      clock += dt;
      left += dt;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP, read(STEP));
      }
      if (state === 'scare' || state === 'menu') return;
      const p = game.player;
      walk += p.moving ? dt * (p.running ? 12 : 7.5) : 0;
      const amount = calm ? 0 : p.moving ? (p.running ? 4 : 2) : 0;
      fx.bob += (Math.sin(walk) * amount - fx.bob) * Math.min(1, dt * 14);
      fx.sway += (Math.cos(walk / 2) * amount * 2.4 - fx.sway) * Math.min(1, dt * 9);
      fx.pitch = Math.round(pitch);
      // The flashlight falters as something gets close.
      const near = game.danger;
      fx.torch = near > 0.45 && !calm && Math.sin(clock * 31) * Math.sin(clock * 17) > 1.1 - near * 0.5 ? 0.35 : 1;
      fx.glitch = Math.max(0, near - 0.5) * 1.4;
      if (state === 'play') sound.ambience(game, clock, place);
      hud();
    }
    view.draw(clock, fx);
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.rioDebug = { get game() { return game; }, get state() { return state; }, enter, view };
})();
