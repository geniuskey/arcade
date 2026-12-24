'use strict';
(() => {
  const { Voyage, stages, CELLS, DUST, EYES } = window.Galaxy;
  const art = window.GalaxyArt,
    sound = window.GalaxySound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.GalaxyView($('#view'), $('#sky'), calm);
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
  const run = touch ? '◀ ▶' : '← →',
    leap = touch ? '점프' : 'SPACE';
  const rules = [
    ['hero', '별이 사라진 밤', '누군가 은하의 별을 모두 삼켰습니다. 흩어진 <b>별 조각 5개</b>를 모아 발사별을 깨우세요. 작은 행성마다 중력이 있어, 뛰어올라 가까워진 쪽으로 떨어집니다.', [run, '행성 위를 달리기'], [leap, '점프 · 공중에서 한 번 더 누르면 제트']],
    ['lava', '식었다가, 끓었다가', '용암은 닿으면 뜨겁지만 몇몇은 <b>식는 때</b>가 있습니다. 금이 간 행성은 내려앉고 <b>2초 뒤에 무너지니</b> 서둘러 다음으로 뛰세요.'],
    ['gear', '움직이는 땅', '행성이 돌고 오갑니다. 점선이 지나갈 길이에요. 도는 행성에서는 <b>도는 쪽으로 뛰면</b> 더 멀리 납니다. 가시 돋친 녀석은 밟을 수 없습니다.'],
    ['ice', '미끄러지는 별', '얼음 위에서는 <b>한참 미끄러집니다</b>. 푸른 고리를 지나면 화살표 쪽으로 쏘아져 먼 행성까지 한 번에 날아갑니다.'],
    ['hole', '빛도 못 나오는 곳', '검은 구멍은 가까이 지나는 모든 것을 끌어당깁니다. 끌려가면 <b>제트로 빠져나오세요</b>. 가장자리를 스치며 휘는 길도 있습니다.'],
    ['boss', '별을 먹는 자', '저 행성이 별을 삼킨 범인입니다. 뜬 눈을 <b>위에서 밟으세요</b>. 눈을 감을 때는 충격파가 양쪽으로 퍼지니 뛰어넘어야 합니다. 옆에서 부딪히면 다칩니다.'],
  ];

  let game,
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    dusts = 0,
    toastTimer;

  // ---------- progress ----------
  const SAVE = 'jump_galaxy_',
    BEST = 'jump_nova_best',
    TIME = 'jump_galaxy_time_';
  const saved = () => {
    try {
      const s = JSON.parse(ArcadeStorage.getItem(SAVE + mode));
      return s?.stage > 0 && s.stage < stages.length ? s : null;
    } catch {
      return null;
    }
  };
  const save = (stage) =>
    stage
      ? ArcadeStorage.setItem(SAVE + mode, JSON.stringify({ stage, gems: game.gems, time: game.time, falls: game.falls }))
      : ArcadeStorage.removeItem(SAVE + mode);
  const best = () => Number(ArcadeStorage.getItem(BEST)) || 0;
  const bits = (n) => n.toString(2).replaceAll('0', '').length;
  const place = (i) => (stages[i].boss ? '마지막 싸움' : `${i + 1} / 5`);

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) {
      const c = $('#face').getContext('2d');
      c.clearRect(0, 0, 80, 80);
      c.drawImage(art.faces[face].canvas, 0, 0);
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
    letGo();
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
    game = new Voyage(mode, hear);
    const s = mode !== 'endless' && saved();
    if (!s) return enter(0);
    prepare(s.stage);
    state = 'card';
    show({
      face: 'hero',
      tag: `혜성 수정 ${bits(s.gems)} / 5`,
      title: '어디서부터 떠날까?',
      text: `지난번에 <b>${stages[s.stage].name}</b>${s.stage === 5 ? '를 만났습니다' : '까지 날아갔습니다'}.`,
      ok: '이어서 가기',
      confirm() {
        Object.assign(game, { time: s.time || 0, falls: s.falls || 0, gems: s.gems || 0 });
        enter(s.stage);
      },
      extra: [['처음부터', () => enter(0)]],
    });
  }
  function prepare(index) {
    game.load(index);
    view.load(game);
    sound.song(game.endless ? 5 : index);
    dusts = 0;
    setup();
    hud();
  }
  function enter(index) {
    prepare(index);
    state = 'card';
    if (game.endless)
      return show({
        face: 'nova',
        tag: '끝없이',
        title: best() ? `최고 ${best()}m를 넘어서` : '별이 터진다',
        text: `발밑에서 초신성이 부풀어 오릅니다. 행성을 갈아타며 위로 달아나세요. 오를수록 폭발이 빨라집니다.${key(run, '행성 위를 달리기')}${key(leap, '점프 · 공중에서 한 번 더 누르면 제트')}`,
        ok: '출발',
        confirm: resume,
        extra: [homeButton],
      });
    const [face, title, text, ...keys] = rules[index];
    show({ face, tag: `${place(index)} · ${game.stage.name}`, title, text: text + keys.map((k) => key(...k)).join(''), ok: '출발', confirm: resume });
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    const index = game.index;
    show({
      tag: game.endless ? `${game.height}m` : `${place(index)} · ${game.stage.name}`,
      title: '일시 정지',
      text: key(run, '행성 위를 달리기') + key(leap, '점프 · 공중에서 한 번 더 누르면 제트'),
      ok: '계속하기',
      confirm: resume,
      extra: [['다시 시작', () => (game.endless ? begin() : retry(index))], homeButton],
      kind: 'plain',
    });
  }
  // A gem found in a lost attempt has to be found again.
  let gemsBefore = 0;
  function retry(index) {
    game.gems = gemsBefore;
    prepare(index);
    resume();
  }

  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function cleared() {
    const next = game.index + 1;
    if (next < stages.length) return enter(next);
    state = 'card';
    save(0);
    const id = TIME + mode,
      record = Math.min(game.time, Number(ArcadeStorage.getItem(id)) || Infinity);
    ArcadeStorage.setItem(id, record.toFixed(1));
    const n = bits(game.gems),
      all = n === 5;
    ArcadePlay.award(1);
    if (all) ArcadePlay.award(2);
    sound.play.home();
    show({
      face: all ? 'gem' : 'star',
      tag: all ? '진짜 결말' : '돌아온 별',
      title: all ? '새로 태어난 은하' : '다시 반짝이는 밤',
      text:
        (all
          ? '다섯 수정이 공명하자 별을 먹던 행성의 허기가 가라앉았다. 그 자리에 어린 별 하나가 떠올랐고, 우주비행사는 처음 보는 빛에 이름을 붙여 주고 집으로 향했다.'
          : '삼켜졌던 별들이 제자리로 흩어졌다. 하지만 행성은 여전히 배가 고픈 얼굴이다. 은하마다 하나씩 숨은 <b>혜성 수정</b>을 모두 모으면 달래 줄 수 있을까?') +
        `<small>항해 ${time(game.time)} · 최고 ${time(record)} · 다친 횟수 ${game.falls}번 · 혜성 수정 ${n}/5</small>`,
      ok: '다시 떠나기',
      confirm: begin,
      extra: [homeButton],
      kind: all ? 'dawn' : '',
    });
  }
  const tips = {
    slug: ['hero', '느릿한 녀석은 위에서 밟으면 됩니다. 옆에서 닿지 않게 한 번 뛰어오르세요.'],
    urchin: ['gear', '가시 돋친 녀석은 밟을 수 없습니다. 높이 뛰어 넘거나 반대로 돌아가세요.'],
    lava: ['lava', '검게 식은 용암은 밟아도 됩니다. 붉게 떨리기 시작하면 곧 끓어요.'],
    hole: ['hole', '검은 구멍 쪽으로 휘기 시작하면 반대쪽을 누른 채 제트를 쓰세요.'],
    void: ['hero', '중력에서 너무 멀어졌습니다. 제트는 돌아올 만큼 남겨 두세요.'],
    nova: ['nova', '한 행성에 오래 머물지 마세요. 별가루가 놓인 쪽이 다음 행성입니다.'],
    eye: ['boss', '눈은 옆이 아니라 위에서 밟아야 합니다. 가까이 가서 높이 뛰어오르세요.'],
    wave: ['boss', '눈이 감기면 충격파가 양쪽으로 돕니다. 낮게라도 뛰면 피할 수 있어요.'],
    spike: ['boss', '발밑이 번쩍이면 1초 뒤 가시가 솟습니다. 멈추지 말고 달리세요.'],
  };
  function lost() {
    state = 'card';
    const [face, tip] = tips[game.killer];
    if (game.endless) {
      const old = best(),
        record = game.height > old;
      if (record) ArcadeStorage.setItem(BEST, game.height);
      return show({
        face,
        tag: record ? '최고 기록' : `최고 ${old}m`,
        title: `${game.height}m`,
        text: `${tip}<small>항해 ${time(game.time)} · 내려앉은 행성 ${game.landed}개</small>`,
        ok: '다시 떠나기',
        confirm: begin,
        extra: [homeButton],
      });
    }
    const index = game.index;
    show({
      face,
      tag: game.boss ? game.stage.name : `${game.stage.name} · 별 조각 ${game.stars}/${game.need}`,
      title: '신호가 끊겼다',
      text: tip,
      ok: game.boss ? '다시 맞서기' : '이 은하부터 다시',
      confirm: () => retry(index),
      extra: [homeButton],
    });
  }

  function toast(text, tone = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 1700);
  }

  // ---------- events from the game ----------
  function hear(name, data) {
    view.hear(name, data);
    const s = sound.play;
    if (name === 'dust') s.dust(dusts++);
    else if (name === 'star') s.star(game.stars);
    else if (name in s) s[name](data);
    if (name === 'hurt' && touch) navigator.vibrate?.(60);
    if (name === 'star' && game.stars < game.need) toast(`별 조각 ${game.stars} / ${game.need}`, 'gold');
    else if (name === 'awake') toast('발사별이 깨어났다! 화살표를 따라가자', 'gold');
    else if (name === 'gem') toast('혜성 수정을 찾았다!', 'gold');
    else if (name === 'heart') toast('기운이 돌아왔다', 'good');
    else if (name === 'height') toast(`${data}m`, 'good');
    else if (name === 'bosshit' && game.boss.hp) toast(game.boss.hp === 1 ? '하나만 더!' : `눈 ${game.boss.hp}개 남았다`, 'gold');
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      $('#toast').hidden = $('#hint').hidden = true;
      if (name === 'clear') {
        // Saved here, so closing the page on the next card loses nothing.
        if (game.index + 1 < stages.length) save(game.index + 1);
        if (game.index === 0) ArcadePlay.award(0);
      }
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  const pips = (n, all) => '<i></i>'.repeat(Math.max(0, n)) + '<i class="gone"></i>'.repeat(all - Math.max(0, n));
  function setup() {
    for (const k in small) delete small[k];
    gemsBefore = game.gems;
    $('#height').hidden = !game.endless;
    $('#foe').hidden = !game.boss;
    const found = $('#found');
    found.hidden = game.endless || !!game.boss;
    found.replaceChildren();
    for (let i = 0; i <= game.need; i++) {
      const s = i < game.need ? art.star : art.gem,
        c = document.createElement('canvas');
      c.width = s.w;
      c.height = s.h;
      c.getContext('2d').drawImage(s.canvas, 0, 0);
      found.append(c);
    }
    if (game.endless) $('#height small').textContent = best() ? `최고 ${best()}m` : '높이';
  }
  function hud() {
    const g = game,
      h = g.hero;
    if (set('lives', g.hearts)) {
      $('#lives').innerHTML = pips(g.hearts, g.level.hearts);
      $('#lives').ariaLabel = `남은 기운 ${Math.max(0, g.hearts)}`;
    }
    if (set('cells', h.cells)) {
      $('#cells').innerHTML = pips(h.cells, CELLS);
      $('#cells').ariaLabel = `남은 제트 ${h.cells}`;
    }
    if (set('dust', g.dust)) $('#gauge').style.setProperty('--fill', g.dust / DUST);
    const gem = g.gems & (1 << g.index);
    if (set('found', g.stars * 100 + gem)) {
      [...$('#found').children].forEach((c, i) => c.classList.toggle('miss', i < g.need ? i >= g.stars : !gem));
      $('#found').ariaLabel = `별 조각 ${g.stars} / ${g.need}${gem ? ', 혜성 수정' : ''}`;
    }
    if (g.endless && set('height', g.height)) $('#height b').textContent = g.height + 'm';
    if (g.boss && set('boss', g.boss.hp)) $('#foe span').innerHTML = pips(g.boss.hp, EYES);
    $('#danger').style.opacity = g.danger.toFixed(2);
    // The first galaxy teaches by naming the key when it is needed.
    let hint = '';
    if (g.index === 0 && !g.endless) {
      if (g.walked < 0.7) hint = key(run, '행성 위를 달려 보세요');
      else if (g.landed < 2) hint = key(leap, '점선이 다음 행성에 닿을 때 점프');
      else if (!g.jets && g.landed >= 2) hint = key(leap, '공중에서 한 번 더 눌러 제트');
    }
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  const ways = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  const held = new Map(); // key or finger -> direction; the newest wins
  const jumpers = new Set();
  function steer() {
    const [x, y] = [...held.values()].pop() || [0, 0];
    if (state === 'play') game.steer(x, y);
  }
  function hop(id) {
    if (state !== 'play') return;
    jumpers.add(id);
    game.jump();
  }
  function drop(id) {
    if (held.delete(id)) steer();
    if (jumpers.delete(id) && !jumpers.size) game?.release();
  }
  function letGo() {
    held.clear();
    jumpers.clear();
    if (game?.hero) game.steer(0, 0), game.release();
    for (const b of document.querySelectorAll('#touch .held')) b.classList.remove('held');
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
    if (e.code in ways || e.code === 'Space') e.preventDefault();
    if (e.repeat || state !== 'play') return;
    if (e.code in ways) {
      // On top of a planet "up" can only mean a jump.
      const up = ways[e.code][1] < 0 && game.hero.on && Math.sin(game.hero.up) < -0.8;
      if (up) return hop(e.code);
      held.set(e.code, ways[e.code]);
      steer();
    } else if (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyX') hop(e.code);
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => drop(e.code));
  addEventListener('blur', () => (letGo(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // Thumbs may slide from one arrow to the other.
  const pad = $('#touch'),
    fingers = new Map();
  function feel(e) {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#touch button'),
      old = fingers.get(e.pointerId);
    if (b === old || (!b && old)) return;
    if (old?.classList.contains('jump')) return;
    old?.classList.remove('held');
    if (!b || (old && b.classList.contains('jump'))) return;
    fingers.set(e.pointerId, b);
    b.classList.add('held');
    if (b.classList.contains('jump')) hop(e.pointerId);
    else held.delete(e.pointerId), held.set(e.pointerId, [Number(b.dataset.x), 0]), steer();
  }
  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('#pause') || e.button > 0) return;
    e.preventDefault();
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    if (e.target.closest('#touch button')) feel(e);
    // Anywhere else on the right half also jumps, so the thumb need not look.
    else if (touch && e.clientX > innerWidth / 2) fingers.set(e.pointerId, pad.querySelector('.jump')), pad.querySelector('.jump').classList.add('held'), hop(e.pointerId);
  });
  $('#stage').addEventListener('pointermove', (e) => state === 'play' && fingers.has(e.pointerId) && feel(e));
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      fingers.get(e.pointerId)?.classList.remove('held');
      fingers.delete(e.pointerId);
      drop(e.pointerId);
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
      if (state === 'play') sound.tick(game.danger);
      hud();
    }
    view.draw(dt);
    if (state === 'ending' && now - since > (game.status === 'clear' ? 1600 : 1150)) (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.jumpDebug = { get game() { return game; }, get state() { return state; }, enter, resume, view };
})();
