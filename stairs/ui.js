'use strict';
(() => {
  const { Climb, worlds, GAUGE, WIND } = window.Stairs;
  const art = window.StairsArt,
    sound = window.StairsSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.StairsView($('#view'), $('#sky'), calm);
  document.body.classList.toggle('touch', touch);

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let mode = 'normal';
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (mode = b.dataset.mode);
  $('#startBtn').onclick = () => {
    intro.classList.remove('active');
    sound.wake();
    begin();
  };

  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  const steer = touch ? '좌 · 우 터치' : '← →',
    leap = touch ? '점프' : 'SPACE';
  const rules = [
    ['dusk', '계단이 이어지는 쪽으로', `해가 멈춘 저녁, 어둠이 계단을 삼키기 시작했습니다. 태양의 문까지 올라 해를 깨우세요. <b>별 ${GAUGE}개</b>를 모으면 바람이 불어, 아무 쪽이나 눌러도 날아오릅니다.`, [steer, '계단 쪽으로 오르기'], [leap, '끊긴 곳 뛰어넘기']],
    ['thorn', '가시가 숨을 때', '가시는 솟았다가 숨기를 되풀이합니다. 하나면 <b>뛰어넘고</b>, 두 개가 이어지면 숨는 순간을 기다려 단숨에 지나가세요.', [leap, '가시 뛰어넘기']],
    ['storm', '번개가 고른 자리', '푸른 빛줄기가 내려온 계단에 <b>1초 뒤 번개</b>가 떨어집니다. 먼저 지나가거나 한 박자 기다리세요. 번개가 칠 때마다 어둠 속 계단이 드러납니다.'],
    ['slide', '박자를 읽어', '태엽 계단은 <b>좌우로 오갑니다</b>. 지금 있는 쪽을 보고 누르세요. 밟으면 멈추고, 다음 계단은 언제나 반대쪽에 있습니다.'],
    ['faint', '사라지기 전에 기억해', '유리 계단은 <b>두 칸 앞에서 사라집니다</b>. 멀리 있을 때 길을 외워 두세요. 잊었다면 잠시 멈추면 다시 보입니다.'],
  ];

  let game,
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    clock = 0,
    jumps = 0,
    toastTimer;

  // ---------- progress ----------
  const saved = () => {
    try {
      const s = JSON.parse(ArcadeStorage.getItem('stairs_climb_' + mode));
      return s?.world > 0 && s.world < worlds.length ? s : null;
    } catch {
      return null;
    }
  };
  const save = (world) =>
    world
      ? ArcadeStorage.setItem('stairs_climb_' + mode, JSON.stringify({ world, shards: game.shards, time: game.time, falls: game.falls }))
      : ArcadeStorage.removeItem('stairs_climb_' + mode);
  const bits = (n) => n.toString(2).replaceAll('0', '').length;

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) {
      const c = $('#face').getContext('2d');
      c.clearRect(0, 0, 80, 80);
      c.drawImage(face.canvas, 0, 0);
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
    $('#toast').hidden = $('#hint').hidden = true;
    held.clear();
    $('#ok').focus({ preventScroll: true });
    // A key still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  function confirm() {
    if (performance.now() - since < 450) return;
    onConfirm();
  }
  $('#ok').onclick = confirm;
  function resume() {
    card.hidden = true;
    document.activeElement?.blur();
    state = 'play';
    lastTime = left = 0;
    delete small.hint; // the card hid it
  }
  const homeButton = ['메인 화면', home];
  function home() {
    card.hidden = true;
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }

  function begin() {
    game = new Climb(mode, hear);
    jumps = 0;
    const s = mode !== 'endless' && saved();
    if (!s) return enter(0);
    prepare(s.world);
    state = 'card';
    show({
      face: art.faces.hero,
      tag: `태양 조각 ${bits(s.shards)} / 5`,
      title: '어디서부터 오를까?',
      text: `지난번에 <b>${s.world + 1}번째 세계, ${worlds[s.world].name}</b>까지 올랐습니다.`,
      ok: '이어서 오르기',
      confirm() {
        Object.assign(game, { time: s.time || 0, falls: s.falls || 0, shards: s.shards || 0 });
        enter(s.world);
      },
      extra: [['처음부터', () => enter(0)]],
    });
  }
  function prepare(index) {
    game.load(index);
    view.load(game);
    sound.restart();
    track();
    hud();
  }
  function enter(index) {
    prepare(index);
    state = 'card';
    if (game.endless) {
      const best = Number(ArcadeStorage.getItem('stairs_climb_best')) || 0;
      return show({
        face: art.faces.dusk,
        tag: '끝없이',
        title: best ? `최고 ${best}칸을 넘어서` : '어디까지 오를 수 있을까',
        text: `다섯 세계가 끝없이 이어집니다. 오를수록 어둠이 빨라져요. <b>별 ${GAUGE}개</b>를 모으면 바람이 붑니다.${key(steer, '계단이 놓인 쪽으로 오르기')}${key(leap, '끊긴 곳과 가시 뛰어넘기')}`,
        ok: '오르기',
        confirm: resume,
        extra: [homeButton],
      });
    }
    const [face, title, text, ...keys] = rules[index];
    show({
      face: art.faces[face],
      tag: `${index + 1} / 5 · ${game.world.name}`,
      title,
      text: text + keys.map((k) => key(...k)).join(''),
      ok: '오르기',
      confirm: resume,
    });
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    show({
      tag: game.endless ? `${game.row}칸` : `${game.index + 1} / 5 · ${game.world.name}`,
      title: '일시 정지',
      text: key(steer, '계단이 놓인 쪽으로 오르기') + key(leap, '끊긴 곳과 가시 뛰어넘기'),
      ok: '계속하기',
      confirm: resume,
      extra: [homeButton],
      kind: 'plain',
    });
  }

  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function cleared() {
    const next = game.index + 1;
    if (next < worlds.length) return enter(next);
    state = 'card';
    save(0);
    const id = 'stairs_climb_time_' + mode,
      best = Math.min(game.time, Number(ArcadeStorage.getItem(id)) || Infinity);
    ArcadeStorage.setItem(id, best.toFixed(1));
    const n = bits(game.shards),
      all = n === 5;
    ArcadePlay.award(1);
    if (all) ArcadePlay.award(2);
    sound.play.home();
    show({
      face: art.faces.gate,
      tag: all ? '진짜 결말' : '태양의 문',
      title: all ? '아침이 왔다' : '반쪽짜리 새벽',
      text:
        (all
          ? '다섯 조각이 맞물리자 해가 천천히 눈을 떴다. 무너졌던 계단이 한 칸씩 다시 떠오르고, 소년은 목도리를 고쳐 매고 집으로 내려가기 시작했다.'
          : `문이 열리고 희미한 빛이 새어 나왔다. 하지만 해는 아직 반쯤 잠들어 있다. 갈림길의 험한 쪽에 숨은 <b>태양 조각</b>을 모두 찾으면 깨울 수 있을까?`) +
        `<small>등반 ${time(game.time)} · 최고 ${time(best)} · 추락 ${game.falls}번 · 태양 조각 ${n}/5</small>`,
      ok: '다시 오르기',
      confirm: begin,
      extra: [homeButton],
      kind: all ? 'dawn' : '',
    });
  }
  const tips = {
    dark: '망설이는 동안 어둠이 따라붙습니다. 30번 연속으로 오르면 어둠이 잠시 멈춰요.',
    slip: '방향을 틀리면 발을 헛디뎌 잠시 멈칫합니다. 서두르기보다 세 칸 앞을 보며 일정한 박자로 오르세요.',
    thorn: '가시가 하나면 바로 뛰어넘는 편이 빠릅니다. 숨은 가시 위에도 오래 서 있지 마세요.',
    bolt: '빛줄기가 가늘어질수록 번개가 가까워집니다. 바로 앞 계단이라면 한 박자만 기다리세요.',
  };
  function lost() {
    state = 'card';
    if (game.endless) {
      const best = Number(ArcadeStorage.getItem('stairs_climb_best')) || 0,
        record = game.row > best;
      if (record) ArcadeStorage.setItem('stairs_climb_best', game.row);
      return show({
        face: art.faces.hero,
        tag: record ? '최고 기록' : `최고 ${best}칸`,
        title: `${game.row}칸`,
        text: `${tips[game.killer]}<small>등반 ${time(game.time)} · 최고 연속 ${game.best}번</small>`,
        ok: '다시 오르기',
        confirm: begin,
        extra: [homeButton],
      });
    }
    const index = game.index;
    show({
      face: art.faces[{ dark: 'dusk', slip: 'dusk', thorn: 'thorn', bolt: 'storm' }[game.killer]],
      tag: `${game.world.name} · ${Math.round((game.row / game.top) * 100)}%`,
      title: game.killer === 'dark' ? '어둠에 잠기다' : '구름 아래로',
      text: tips[game.killer],
      ok: '이 세계부터 다시',
      confirm: () => (prepare(index), resume()),
      extra: [homeButton],
    });
  }

  function toast(text, tone = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 1500);
  }

  // ---------- events from the game ----------
  function hear(name, data) {
    view.hear(name, data);
    const s = sound.play;
    if (name === 'step') {
      s.step(game.theme(game.row), game.combo, data.kind === 'leap', game.wind > 0);
      if (data.kind === 'leap') jumps++;
    } else if (name === 'star') s.star(game.gauge);
    else if (name === 'hurt') {
      s.hurt(data);
      if (touch) navigator.vibrate?.(60);
    } else if (name in s) s[name](data);
    if (name === 'shard') toast('태양 조각을 찾았다!', 'gold');
    else if (name === 'wind') toast('바람이 분다! 마구 달려', 'gold');
    else if (name === 'calm') toast(`${data}연속! 어둠이 잠시 멈췄다`, 'good');
    else if (name === 'heart') toast('기운이 돌아왔다', 'good');
    else if (name === 'sprint') toast('태양의 문이 보인다! 끝까지 달려', 'gold');
    else if (name === 'height') toast(`${data}칸`, 'good');
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      if (name === 'clear') {
        // Saved here, so closing the page on the next card loses nothing.
        if (game.index + 1 < worlds.length) save(game.index + 1);
        if (game.index === 0) ArcadePlay.award(0);
      }
    }
  }

  // ---------- HUD ----------
  $('#prize').src = art.shard.canvas.toDataURL();
  $('#me').getContext('2d').drawImage(art.hero.stand.canvas, 0, 0);
  function track() {
    $('#track').hidden = game.endless;
    $('#height').hidden = !game.endless;
    if (game.endless) {
      const best = Number(ArcadeStorage.getItem('stairs_climb_best')) || 0;
      $('#height small').textContent = best ? `최고 ${best}` : '칸';
    } else {
      const row = game.rows.findIndex((r) => r.stones.some((s) => s.item === 'shard'));
      $('#prize').style.left = (row / game.top) * 100 + '%';
    }
    for (const k in small) delete small[k];
  }
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  function hud() {
    const g = game;
    if (set('lives', g.hearts)) {
      $('#lives').innerHTML = '<i></i>'.repeat(Math.max(0, g.hearts)) + '<i class="gone"></i>'.repeat(g.level.hearts - Math.max(0, g.hearts));
      $('#lives').ariaLabel = `남은 기운 ${g.hearts}`;
    }
    const fill = g.wind ? g.wind / WIND : g.gauge / GAUGE;
    if (set('fill', fill.toFixed(3))) $('#gauge').style.setProperty('--fill', fill);
    $('#gauge').classList.toggle('full', g.wind > 0);
    if (g.endless) {
      if (set('row', g.row)) $('#height b').textContent = g.row;
    } else {
      $('#me').style.left = (g.row / g.top) * 100 + '%';
      $('#eaten').style.width = Math.max(0, (g.fall / g.top) * 100) + '%';
      const mine = g.shards & (1 << g.index);
      if (set('shard', mine)) $('#prize').classList.toggle('have', !!mine);
    }
    if (set('combo', g.combo)) {
      const el = $('#combo');
      el.hidden = g.combo < 5;
      $('#combo b').textContent = g.combo;
      el.classList.toggle('hot', g.combo >= 30);
    }
    $('#danger').style.opacity = Math.max(0, g.danger - 0.2).toFixed(2);
    // The first world teaches by showing the key when it is needed.
    let hint = '';
    const next = g.rows[g.row + 1]?.stones || [];
    if (!g.started) hint = key(steer, '계단이 놓인 쪽을 누르세요');
    else if (g.index === 0 && jumps < 3 && !next.length && !g.wind) hint = key(leap, '뛰어넘기');
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  const moves = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, Space: 0, ArrowUp: 0, KeyW: 0 };
  const held = new Map(); // key or finger -> direction, for the wind
  const act = (kind) => state === 'play' && game.act(kind);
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
    if (e.code in moves) e.preventDefault();
    if (e.repeat) return;
    if (e.code in moves) {
      if (moves[e.code]) held.set(e.code, moves[e.code]);
      act(moves[e.code]);
    } else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => (held.clear(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('#pause') || e.button > 0) return;
    e.preventDefault();
    const jump = e.target.closest('.jump');
    const dir = jump ? 0 : e.clientX < innerWidth / 2 ? -1 : 1;
    if (dir) held.set(e.pointerId, dir);
    act(dir);
    const el = jump || $(dir < 0 ? '.side.left' : '.side.right');
    el.classList.add('held');
    setTimeout(() => el.classList.remove('held'), 110);
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => held.delete(e.pointerId));
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  const STEP = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (state === 'pause') return;
    clock += dt;
    if (state === 'play') {
      left += dt;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP, [...held.values()].pop() || 0);
      }
      if (state === 'play') sound.ambience(game, clock);
      hud();
    }
    view.draw(dt);
    if (state === 'ending' && now - since > (game.status === 'clear' ? 1300 : 1150)) (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.stairsDebug = { get game() { return game; }, get state() { return state; }, enter, resume, view };
})();
