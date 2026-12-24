'use strict';
(() => {
  const { Flight, stages, rush, parts, SPARK } = window.Nebula;
  const art = window.NebulaArt,
    sound = window.NebulaSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.NebulaView($('#view'), calm);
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
  const keys = touch
    ? [['끌기', '이동 (공격은 저절로)'], ['점화', '흐름을 태워 돌파'], ['집중', '누르는 동안 한곳으로 쏘기']]
    : [['← ↑ ↓ →', '이동 (공격은 저절로)'], ['SPACE', '흐름을 태워 돌파'], ['SHIFT', '누르는 동안 천천히 · 집중']];
  const help = () => keys.map((k) => key(...k)).join('');
  // [picture, title, text]
  const rules = [
    ['wing', '스칠수록 빨라진다', `총알과 절벽을 <b>아슬아슬하게 스치면</b> 흐름이 찹니다. 불을 붙이면 잠시 무적의 불꽃 창이 되어 총알도 적도 뚫습니다. 맞는 곳은 기체 가운데 <b>붉은 점</b>뿐입니다.`, true],
    ['rock', '돌비 속으로', '큰 돌은 부서지면 <b>셋으로 쪼개집니다</b>. 가늘게 깜박이는 선은 저격수의 조준선이니 선에서 비켜나세요.'],
    ['shield', '불 속의 요새', '벽에서 튀어나오는 기둥과 불기둥은 <b>깜박인 뒤에</b> 나옵니다. 방패를 든 적은 앞에서 쏜 탄을 튕겨 내니 불꽃으로 뚫으세요.'],
    ['snake', '바람을 거슬러', '돌풍이 기체를 위아래로 밀어 냅니다. 노란 빛기둥이 서면 <b>1초 뒤 번개</b>가 떨어집니다.'],
    ['ram', '심장이 뛰는 곳', '성운의 가장 깊은 곳입니다. 더 빠르고, 더 좁습니다. 흐름을 아끼지 말고 <b>이어서 태우세요</b>.'],
    ['sun', '빛이 없는 곳', '다섯 빛핵이 한꺼번에 울립니다. 성운의 별빛을 삼킨 것이 눈을 떴습니다. <b>양쪽 날개</b>를 먼저 떼어 내세요.'],
  ];

  let game,
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    hunting = false, // going back for the cores that are missing
    beaten = 0, // bosses in a row
    toastTimer;

  // ---------- progress ----------
  const SAVE = 'run_flight_',
    CORES = 'run_cores',
    BEST = 'run_best_',
    RUSH = 'run_rush_best';
  const get = (k) => Number(ArcadeStorage.getItem(k)) || 0;
  const saved = () => {
    try {
      const s = JSON.parse(ArcadeStorage.getItem(SAVE + mode));
      return s && (s.index > 0 || s.part) && s.index <= stages.length ? s : null;
    } catch {
      return null;
    }
  };
  // `due`: a supply was earned but not chosen yet.
  const save = (index, part, due) => {
    if (mode === 'rush') return;
    ArcadeStorage.setItem(CORES, game.cores);
    ArcadeStorage.setItem(SAVE + mode, JSON.stringify({ index, part, due, hunting, mods: game.mods, score: game.score, time: game.time, retries: game.retries }));
  };
  const count = (n) => n.toString(2).replaceAll('0', '').length;
  const missing = () => [0, 1, 2, 3, 4].find((i) => !(game.cores & (1 << i)));
  const stageName = (i) => (stages[i] ? stages[i].name : '빛이 없는 곳');

  // ---------- pictures for the cards ----------
  function face(name) {
    const c = $('#face').getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 80, 80);
    const put = (s, x, y, k = 1) => c.drawImage(s.canvas, x, y, s.w * k, s.h * k);
    if (name === 'ship') put(art.ship(0, undefined, undefined, undefined, game?.mods), -8, 10, 2);
    else if (name === 'core') put(art.core, 21, 17, 2);
    else if (name === 'sun') put(art.boss.sun.core, 15, 15);
    else if (art.boss[name]) {
      const b = art.boss[name];
      b.hull ? c.drawImage(b.hull.canvas, 40 - b.at[0] * 0.8, 40 - b.at[1] * 0.8, b.hull.w * 0.8, b.hull.h * 0.8) : 0;
      put(b.core, 40 - b.core.w / 2, 40 - b.core.h / 2);
    } else {
      const set = art.sets[['wing', 'rock', 'shield', 'snake', 'ram'].indexOf(name)],
        s = [set[name]].flat()[0];
      put(s, 40 - s.w, 40 - s.h, 2);
    }
  }

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ pic, tag, title, text, ok = '', confirm, extra, picks, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !pic;
    if (pic) face(pic);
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
    const shelf = $('#picks');
    shelf.replaceChildren();
    for (const name of picks || []) {
      const b = document.createElement('button'),
        c = document.createElement('canvas');
      c.width = c.height = 28;
      c.getContext('2d').drawImage(art.icons[name].canvas, 0, 0);
      const lv = game.lv(name) + 1;
      b.append(c);
      b.insertAdjacentHTML('beforeend', `<b>${parts[name][0]}</b><em>${lv > 1 ? `${lv}단계` : '새 부품'}</em><small>${parts[name][1]}</small>`);
      b.onclick = () => performance.now() - since > 450 && (sound.play.pick(), confirm(name));
      shelf.append(b);
    }
    card.hidden = false;
    $('#toast').hidden = $('#hint').hidden = true;
    letGo();
    (picks?.length ? shelf.firstChild : $('#ok')).focus({ preventScroll: true });
    // A key still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  function confirm() {
    if (performance.now() - since < 450 || $('#picks').firstChild) return;
    onConfirm();
  }
  $('#ok').onclick = confirm;
  function resume() {
    card.hidden = true;
    document.activeElement?.blur();
    state = 'play';
    lastTime = left = 0;
    delete small.hint; // the card hid it
    sound.song(game.boss ? (game.boss.kind === 'sun' ? 6 : 5) : Math.min(4, game.index));
  }
  const homeButton = ['메인 화면', home];
  function home() {
    card.hidden = true;
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }

  function begin() {
    view.fit();
    game = new Flight(mode, hear, Math.random, view.wide);
    game.cores = get(CORES) & 31;
    hunting = false;
    beaten = 0;
    if (mode === 'rush') return enter(0);
    const s = saved();
    if (!s) return enter(0);
    prepare(s.index, s.part);
    state = 'card';
    show({
      pic: 'ship',
      tag: `빛핵 ${count(game.cores)} / 5`,
      title: '이어서 날까요?',
      text: `지난번에 <b>${stageName(s.index)}</b>${s.part ? ' 중간 보급 지점' : ''}까지 날아왔습니다.`,
      ok: '이어서 날기',
      confirm() {
        Object.assign(game, { mods: s.mods || {}, score: s.score || 0, time: s.time || 0, retries: s.retries || 0 });
        hunting = !!s.hunting;
        const go = () => (s.part ? (prepare(s.index, 1), resume()) : enter(s.index));
        s.due ? supply('중간 보급', '지난번에 고르지 못한 부품입니다. 하나를 골라 달아 주세요.', () => (save(s.index, s.part), go())) : go();
      },
      extra: [['처음부터', () => (ArcadeStorage.removeItem(SAVE + mode), enter(0))]],
    });
  }
  function prepare(index, part = 0) {
    const hull = game.hull;
    game.load(index, part);
    if (mode === 'rush' && index) game.hull = Math.min(game.hullMax, hull + 1);
    view.load(game);
    setup();
    hud();
  }
  function enter(index) {
    prepare(index);
    state = 'card';
    if (mode === 'rush')
      return show({
        pic: game.boss.kind,
        tag: get(RUSH) ? `최고 기록 보스 ${get(RUSH)}기` : '보스 연속전',
        title: '열한 번의 결투',
        text: `쉬지 않고 이어지는 보스 열하나. 선체는 이어지고, 이길 때마다 한 칸 고치고 부품을 하나 답니다.${help()}`,
        ok: '출격',
        confirm: resume,
        extra: [homeButton],
      });
    const [pic, title, text, teach] = rules[index];
    show({ pic, tag: index < 5 ? `${index + 1} / 5 · ${stageName(index)}` : '숨은 항로', title, text: text + (teach ? help() : ''), ok: '출격', confirm: resume, extra: [homeButton] });
  }
  function supply(title, text, then, more = {}) {
    state = 'card';
    const list = game.offer();
    if (!list.length) return then();
    show({ tag: '보급', title, text, picks: list, confirm: (name) => (game.fit(name), then()), kind: 'plain', ...more });
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    show({
      tag: mode === 'rush' ? `보스 ${beaten + 1} / ${rush.length}` : stageName(game.index),
      title: '일시 정지',
      text: help(),
      ok: '계속하기',
      confirm: resume,
      extra: [mode === 'rush' ? ['처음부터', begin] : ['이 구역 다시', () => again(0)], homeButton],
      kind: 'plain',
    });
  }
  // Points taken in a lost attempt are given back.
  let scoreBefore = 0;
  function again(part) {
    game.score = scoreBefore;
    game.retries++;
    prepare(game.index, part);
    resume();
  }

  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const points = (n) => n.toLocaleString('ko-KR');
  function cleared() {
    const g = game,
      i = g.index;
    if (mode === 'rush') {
      beaten = i + 1;
      ArcadeStorage.setItem(RUSH, Math.max(get(RUSH), beaten));
      if (beaten === rush.length) return finish();
      return supply(`${beaten}기 격파`, `다음은 <b>${window.NebulaBosses.bosses[rush[i + 1]].name}</b>. 부품을 하나 골라 달아 주세요.`, () => (prepare(i + 1), resume()));
    }
    const got = g.cores & (1 << i);
    if (i === 5) return finish();
    if (i === 4) ArcadePlay.award(1);
    let next = i + 1;
    if (hunting) next = missing() ?? 5;
    else if (i === 4 && missing() !== undefined) return finish();
    save(next, 0, true);
    supply(`${stageName(i)} 돌파`, `<span class="stats"><b>${g.rank}</b> 등급 · 맞은 횟수 ${g.stageHits} · 스친 탄 ${g.stageGraze} · 점화 ${g.stageBurns}</span><br>빛핵은 ${got ? '찾았습니다' : '찾지 못했습니다. 불꽃으로만 깨지는 <b>잿빛 수정</b>을 살펴보세요'}. 부품을 하나 골라 달아 주세요.`, () => (save(next, 0), enter(next)));
  }
  function supplied() {
    save(game.index, 1, true);
    supply('중간 보급', '선체를 한 칸 고쳤습니다. 부품을 하나 골라 달아 주세요. 여기서 쓰러지면 <b>이곳부터 다시</b> 시작합니다.', () => {
      game.onward();
      scoreBefore = game.score;
      save(game.index, 1);
      view.end = null;
      setup();
      resume();
    });
  }
  function finish() {
    state = 'card';
    const g = game,
      id = BEST + mode,
      best = Math.max(g.score, get(id)),
      all = g.index === 5 || mode === 'rush';
    ArcadeStorage.setItem(id, best);
    const facts = `<small>점수 ${points(g.score)} · 최고 ${points(best)} · 비행 ${time(g.time)}${mode === 'rush' ? '' : ` · 재도전 ${g.retries}번 · 빛핵 ${count(g.cores)}/5`}</small>`;
    sound.play.home();
    if (mode === 'rush') {
      ArcadePlay.award(2);
      return show({ pic: 'ship', tag: '보스 연속전 완주', title: '하늘에 적이 없다', text: `열한 기를 모두 잠재웠습니다. 성운에는 엔진 소리만 남았습니다.${facts}`, ok: '다시 도전', confirm: begin, extra: [homeButton], kind: 'dawn' });
    }
    if (all) {
      ArcadePlay.award(2);
      ArcadeStorage.removeItem(SAVE + mode);
      return show({ pic: 'core', tag: '진짜 결말', title: '별빛이 돌아온 밤', text: `빛을 삼킨 해가 갈라지자 갇혀 있던 별빛이 쏟아져 나왔다. 조종사는 엔진을 끄고, 처음으로 아무것도 피하지 않으며 그 빛 사이를 흘러갔다.${facts}`, ok: '다시 날기', confirm: begin, extra: [homeButton], kind: 'dawn' });
    }
    hunting = true;
    const i = missing();
    save(i, 0);
    show({
      pic: 'heart',
      tag: '성운을 빠져나왔다',
      title: '아직 어두운 하늘',
      text: `심장은 멈췄지만 별빛은 돌아오지 않았습니다. 구역마다 숨은 <b>빛핵</b>을 모두 모으면 어둠의 주인을 만날 수 있습니다. 빠진 곳: <b>${[0, 1, 2, 3, 4].filter((k) => !(g.cores & (1 << k))).map(stageName).join(', ')}</b>${facts}`,
      ok: '빛핵 찾으러 가기',
      confirm: () => enter(i),
      extra: [homeButton],
    });
  }
  const tips = {
    shot: '맞는 곳은 기체 가운데 붉은 점뿐입니다. 집중하면 천천히 움직이며 틈을 지나기 쉬워요.',
    wall: '절벽은 가까이 스치되 닿지는 마세요. 불꽃 상태에서는 부딪혀도 안전합니다.',
    crash: '적과 부딪혔습니다. 앞이 막히면 불을 붙여 그대로 뚫고 가세요.',
    beam: '가늘게 깜박이는 선이 보이면 바로 위아래로 비키세요.',
    bolt: '노란 빛기둥이 서면 1초 안에 옆으로 피하세요.',
  };
  function lost() {
    state = 'card';
    const g = game;
    if (mode === 'rush') {
      const old = get(RUSH);
      ArcadeStorage.setItem(BEST + 'rush', Math.max(g.score, get(BEST + 'rush')));
      return show({ pic: g.boss?.kind || 'ship', tag: old ? `최고 기록 ${old}기` : '보스 연속전', title: `${beaten}기 격파`, text: `${tips[g.killer]}<small>점수 ${points(g.score)} · 비행 ${time(g.time)}</small>`, ok: '다시 도전', confirm: begin, extra: [homeButton] });
    }
    show({
      pic: g.boss ? g.boss.kind : 'ship',
      tag: `${stageName(g.index)}${g.boss ? ' · ' + g.boss.name : ''}`,
      title: '추락',
      text: tips[g.killer],
      ok: g.part === 2 && g.index < 5 ? '보스부터 다시' : g.part ? '보급 지점부터 다시' : '이 구역부터 다시',
      confirm: () => again(g.part),
      extra: [homeButton],
    });
  }

  function toast(text, tone = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 1600);
  }

  // ---------- events from the game ----------
  let wasPart = 0;
  function hear(name, data) {
    if (view.game) view.hear(name, data);
    sound.play[name]?.(data);
    if (name === 'hurt' && touch) navigator.vibrate?.(60);
    if (name === 'boss') {
      if (state === 'play') sound.song(data.kind === 'sun' ? 6 : 5), toast(`${data.name} 접근!`, 'gold');
    } else if (name === 'core') ArcadeStorage.setItem(CORES, game.cores), toast('빛핵을 찾았다!', 'gold');
    else if (name === 'block' && !blocked) (blocked = true), toast('튕겨 나간다. 다른 곳을 노리거나 불꽃으로!', '');
    else if (name === 'over' || name === 'clear' || name === 'supply') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      $('#toast').hidden = $('#hint').hidden = true;
      if (name === 'clear' && game.index === 0 && mode !== 'rush') ArcadePlay.award(0);
    }
  }
  let blocked = false;

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  function setup() {
    for (const k in small) delete small[k];
    scoreBefore = game.score;
    wasPart = game.part;
    const el = $('#cores');
    el.hidden = mode === 'rush';
    if (!el.firstChild)
      for (let i = 0; i < 5; i++) {
        const c = document.createElement('canvas');
        c.width = art.core.w;
        c.height = art.core.h;
        c.getContext('2d').drawImage(art.core.canvas, 0, 0);
        el.append(c);
      }
  }
  function hud() {
    const g = game;
    if (g.part !== wasPart) (wasPart = g.part), (scoreBefore = g.score); // reached the boss: a new checkpoint
    if (set('hull', g.hull + '/' + g.hullMax)) {
      const n = Math.max(0, g.hull);
      $('#hull').innerHTML = '<i></i>'.repeat(n) + '<i class="gone"></i>'.repeat(g.hullMax - n);
      $('#hull').ariaLabel = `남은 선체 ${n}`;
    }
    if (set('score', g.score)) $('#score b').textContent = points(g.score);
    if (set('combo', Math.floor(g.combo))) $('#score span').textContent = g.combo >= 2 ? `×${Math.floor(g.combo)}` : '';
    if (set('cores', g.cores)) {
      [...$('#cores').children].forEach((c, i) => c.classList.toggle('miss', !(g.cores & (1 << i))));
      $('#cores').ariaLabel = `빛핵 ${count(g.cores)} / 5`;
    }
    if (set('boss', g.boss?.kind)) {
      $('#boss').hidden = !g.boss;
      if (g.boss) $('#boss small').textContent = g.boss.name;
    }
    const far = g.boss && !g.boss.mid ? 100 : Math.floor((g.s / (g.stage.end || 1)) * 100);
    if (set('far', far)) $('#way i').style.left = far + '%';
    if (set('mods', JSON.stringify(g.mods))) {
      $('#way').hidden = !g.stage.end;
      $('#way b').style.left = (g.stage.mid / g.stage.end) * 100 + '%';
      const shelf = $('#fitted');
      shelf.replaceChildren();
      for (const name in g.mods) {
        const c = document.createElement('canvas');
        c.width = c.height = 28;
        c.getContext('2d').drawImage(art.icons[name].canvas, 0, 0);
        const box = document.createElement('span');
        box.append(c, '•'.repeat(g.lv(name)));
        shelf.append(box);
      }
    }
    if (g.boss) {
      const sum = (k) => g.boss.parts.reduce((n, p) => n + Math.max(0, p[k]), 0);
      if (set('life', Math.round((sum('hp') / sum('max')) * 200))) $('#boss i').style.transform = `scaleX(${small.life / 200})`;
    }
    if (touch && set('flow', Math.round(g.flow))) {
      const b = $('#touch .burn');
      b.style.setProperty('--flow', g.flow);
      b.classList.toggle('ready', g.flow >= SPARK && !g.burn);
    }
    // The first canyon names the keys when they are needed.
    let hint = '';
    if (g.index === 0 && g.part === 0 && mode !== 'rush' && !g.boss) {
      if (g.t < 4) hint = key(...keys[0]);
      else if (!g.stageBurns && g.flow >= 70 && g.t > 8) hint = key(...keys[1]);
      else if (!g.stageGraze && g.t > 6 && g.t < 16) hint = '<span class="key">총알 가까이 스치면 흐름이 찹니다</span>';
    }
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  const ways = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  const down = new Set(),
    fingers = new Map();
  function steer() {
    if (!game) return;
    let x = 0,
      y = 0;
    for (const k of down) if (ways[k]) (x += ways[k][0]), (y += ways[k][1]);
    game.input = { x: Math.sign(x), y: Math.sign(y), focus: down.has('ShiftLeft') || down.has('ShiftRight') || down.has('KeyC') || down.has('focus') };
  }
  function letGo() {
    down.clear();
    fingers.clear();
    steer();
    if (game) game.drag = { x: 0, y: 0 };
    for (const b of document.querySelectorAll('#touch .held')) b.classList.remove('held');
  }
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat) return e.preventDefault();
      const picks = [...$('#picks').children];
      if (picks.length) {
        const i = picks.indexOf(document.activeElement),
          way = ways[e.code];
        if (/^Digit[1-3]$/.test(e.code)) picks[e.code.slice(5) - 1]?.click();
        else if (way) picks[(i + (way[0] + way[1]) + picks.length) % picks.length].focus(), e.preventDefault();
        else if (i < 0 && ['Enter', 'Space'].includes(e.code)) picks[0].focus(), e.preventDefault();
      } else if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) confirm();
      else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) {
        e.preventDefault();
        confirm();
      }
      return;
    }
    if (e.code in ways || e.code === 'Space') e.preventDefault();
    if (e.repeat || state !== 'play') return;
    if (e.code === 'Space' || e.code === 'KeyX' || e.code === 'KeyZ') game.ignite();
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
    else down.add(e.code), steer();
  });
  addEventListener('keyup', (e) => down.delete(e.code) && steer());
  addEventListener('blur', () => (letGo(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // Anywhere on the screen drags the ship by the same distance, so the finger never covers it.
  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('#pause') || e.button > 0) return;
    e.preventDefault();
    const b = e.target.closest('#touch button');
    if (b) {
      b.classList.add('held');
      if (b.classList.contains('burn')) game.ignite();
      else down.add('focus'), steer();
      fingers.set(e.pointerId, { b });
    } else fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || f.b || state !== 'play') return;
    const k = 1.35 / view.scale;
    game.drag.x += (e.clientX - f.x) * k;
    game.drag.y += (e.clientY - f.y) * k;
    f.x = e.clientX;
    f.y = e.clientY;
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      const f = fingers.get(e.pointerId);
      fingers.delete(e.pointerId);
      f?.b?.classList.remove('held');
      if (f?.b?.classList.contains('focus')) down.delete('focus'), steer();
    });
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
    if (state === 'play') {
      left += dt;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP);
      }
      if (state === 'play') sound.tick(game.burn ? 0.5 : 0);
      hud();
    }
    view.draw(dt);
    if (state === 'ending' && now - since > (game.status === 'over' ? 1200 : 900)) ({ clear: cleared, supply: supplied, over: lost })[game.status]();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.runDebug = { get game() { return game; }, get state() { return state; }, enter, prepare, resume, view };
})();
