'use strict';
(() => {
  const { Game, skies, START, MAX, BEADS } = window.Serpent;
  const art = window.SerpentArt,
    sound = window.SerpentSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);
  const view = new window.SerpentView($('#view'), calm);
  const LAST = skies.length * 3 - 1;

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
    ? key('끌기', '손가락을 끄는 쪽으로 나아가기') + key('대시', '꼬리 두 마디를 태워 돌진')
    : key('마우스 · ← →', '방향 바꾸기') + key('클릭 · SPACE', '꼬리 두 마디를 태워 돌진');
  const rules = [
    ['loop', '별자리가 꺼진 밤', '하늘의 별자리가 하나둘 꺼졌습니다. 별뱀 누리의 몸으로 별을 <b>빙 둘러 감싸세요</b>. 머리가 자기 몸에 닿으면 고리가 닫히고, 안에 든 것은 모두 누리의 것이 됩니다.', keys],
    ['portal', '들어간 곳과 나오는 곳', '웜홀로 들어가면 같은 빛깔의 웜홀로 나옵니다. 하지만 고리는 웜홀을 건너서 닫히지 않으니 <b>한쪽에서 끝까지</b> 감으세요. 나방은 몸을 넘어 머리로 날아듭니다.'],
    ['maze', '봉인된 돌길', '빛나는 <b>봉인석</b>을 감싸면 막힌 길이 열립니다. 구르는 가시돌은 몸을 끊고 지나갑니다. 딱정벌레는 고리를 두 번 닫아야 잡힙니다.'],
    ['red', '나를 닮은 것들', '붉은 뱀은 사과를 가로채고 앞을 막습니다. 머리를 부딪치면 다치지만, <b>그들이 내 몸에 부딪치면</b> 기절합니다. 길목에 몸을 놓아 보세요.'],
    ['dark', '빛이 없는 바다', '별을 켜면 둘레가 밝아집니다. 어둠 속의 <b>붉은 눈</b>이 번쩍이면 곧 달려드니 옆으로 비키세요.'],
    ['hole', '모두를 끌어당기는 곳', '검은 구멍에 끌려가면 대시로 벗어나세요. 멀찍이 돌아 <b>구멍을 감싸면</b> 닫을 수 있습니다. 여기까지 배운 모든 것이 필요합니다.'],
  ];
  const fights = {
    snail: ['snail', '사과라면 무엇이든 먹어 치우는 달팽이. <b>몸을 내놓고 있을 때</b> 크게 감싸세요. 껍질에 숨으면 굴러옵니다.'],
    moths: ['moths', '하나를 감싸면 고치가 되지만 곧 풀려납니다. 바닥에 앉아 쉴 때를 노려 <b>둘을 이어서</b> 감싸세요.'],
    crab: ['crab', '등딱지에는 고리가 듣지 않습니다. 빨간 점선이 보이면 옆으로 비켜 <b>벽에 부딪히게</b> 한 다음 감싸세요.'],
    rival: ['red', '카가도 고리를 그립니다. 그 안에 갇히지 마세요. 카가의 머리가 <b>내 몸에 부딪혀 기절하면</b> 감쌀 때입니다.'],
    angler: ['angler', '사과처럼 보이는 것은 등불입니다. <b>등불을 먼저</b> 감싸 끄고, 눈이 먼 아귀를 크게 감싸세요. 입을 벌리면 달려듭니다.'],
    hollow: ['hollow', '제 꼬리를 문 채 별을 삼켜 온 오래된 뱀. <b>훔친 별을 모두 감싸</b> 되찾으면 고리가 풀리고 가운데가 드러납니다.'],
  };
  const powers = {
    spark: ['불씨', '가까운 적에게 불씨를 쏩니다'],
    shield: ['방패', '머리를 한 번 막아 줍니다'],
    thorn: ['가시', '몸을 끊으려는 적을 되찌릅니다'],
    wing: ['날개', '더 빠르고 대시를 아낍니다'],
    bell: ['종', '고리 바깥까지 울려 잡습니다'],
  };

  let game,
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    toastTimer,
    kept, // what the serpent was like when it came into this room
    fails = 0,
    told = new Set(),
    told1 = { steer: 0 };

  // ---------- progress ----------
  const SAVE = 'snake_sky_',
    BEST = 'snake_night_best',
    TIME = 'snake_sky_time_';
  const saved = () => {
    try {
      const s = JSON.parse(ArcadeStorage.getItem(SAVE + mode));
      return s?.room > 0 && s.room <= LAST && Array.isArray(s.kinds) ? s : null;
    } catch {
      return null;
    }
  };
  const save = (room) =>
    room
      ? ArcadeStorage.setItem(SAVE + mode, JSON.stringify({ room, kinds: game.kinds, secrets: game.secrets, time: game.time, cuts: game.cuts }))
      : ArcadeStorage.removeItem(SAVE + mode);
  const best = () => Number(ArcadeStorage.getItem(BEST)) || 0;
  const bits = (n) => n.toString(2).replaceAll('0', '').length;
  const place = (i) => `${Math.floor(i / 3) + 1}번째 하늘 · ${skies[Math.floor(i / 3)].name}`;
  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) $('#face').getContext('2d').drawImage(art.faces[face], 0, 0);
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
    game = new Game(mode, hear);
    fails = 0;
    const s = mode !== 'endless' && saved();
    if (!s) return enter(0);
    // The room behind the card, so that it is clear where the journey goes on.
    const take = () => Object.assign(game, { kinds: s.kinds.slice(0, MAX), secrets: s.secrets || 0, time: s.time || 0, cuts: s.cuts || 0 });
    take();
    prepare(s.room);
    state = 'card';
    show({
      face: 'hero',
      tag: `숨은 별자리 ${bits(s.secrets || 0)} / 6`,
      title: '어디서부터 떠날까?',
      text: `지난번에 <b>${place(s.room)}</b>까지 갔습니다.`,
      ok: '이어서 가기',
      confirm() {
        take();
        enter(s.room);
      },
      extra: [['처음부터', () => ((game = new Game(mode, hear)), enter(0))]],
    });
  }
  function prepare(index) {
    kept = { kinds: [...game.kinds], secrets: game.secrets };
    game.load(index);
    view.load(game);
    sound.song(game.endless ? 8 : game.boss ? (game.last ? 7 : 6) : game.region);
    aimBy = null;
    game.input.aim = null;
    game.input.dash = false;
    setup();
    hud();
  }
  function enter(index) {
    prepare(index);
    state = 'card';
    if (game.endless)
      return show({
        face: 'hero',
        tag: '끝없이',
        title: best() ? `최고 ${best().toLocaleString()}점을 넘어서` : '끝없는 밤',
        text: `40초마다 밤의 규칙이 바뀝니다. 고리 하나로 <b>한꺼번에 많이</b> 잡을수록 점수가 크게 뜁니다.${keys}`,
        ok: '출발',
        confirm: resume,
        extra: [homeButton],
      });
    if (game.boss) {
      const [face, text] = fights[game.boss.kind];
      return show({ face, tag: place(index), title: game.boss.name, text, ok: '맞서기', confirm: resume });
    }
    if (index % 3) {
      resume();
      return toast(game.room.figure, 'gold');
    }
    const [face, title, text, more = ''] = rules[game.region];
    show({ face, tag: place(index), title, text: text + more, ok: '출발', confirm: resume });
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    const awake = Object.entries(game.power).filter(([, n]) => n);
    show({
      tag: game.endless ? `${game.score.toLocaleString()}점` : `${place(game.index)} · ${game.boss ? game.boss.name : game.room.figure}`,
      title: '일시 정지',
      text: keys + (awake.length ? `<small>깨어난 힘 · ${awake.map(([k, n]) => `<b>${powers[k][0]}${n > 1 ? ' ' + n : ''}</b> ${powers[k][1]}`).join(' · ')}</small>` : '<small>같은 구슬 셋이 나란히 붙으면 힘이 깨어납니다.</small>'),
      ok: '계속하기',
      confirm: resume,
      extra: [['다시 시작', () => (game.endless ? begin() : retry())], homeButton],
      kind: 'plain',
    });
  }
  // Back to the door of this room. Whoever fails often starts a little longer.
  function retry() {
    const index = game.index;
    Object.assign(game, { kinds: [...kept.kinds], secrets: kept.secrets });
    while (game.len < START + Math.min(3, fails) * 5) game.kinds.push('');
    prepare(index);
    resume();
  }
  function cleared() {
    fails = 0;
    if (game.index < LAST) return enter(game.index + 1);
    state = 'card';
    save(0);
    const id = TIME + mode,
      record = Math.min(game.time, Number(ArcadeStorage.getItem(id)) || Infinity),
      n = bits(game.secrets),
      all = !!game.boss.hugged;
    ArcadeStorage.setItem(id, record.toFixed(1));
    ArcadePlay.award(1);
    if (all) ArcadePlay.award(2);
    sound.play.home();
    show({
      face: all ? 'dawn' : 'loop',
      tag: all ? '진짜 결말' : '돌아온 별자리',
      title: all ? '두 마리의 고리' : '다시 켜진 하늘',
      text:
        (all
          ? '누리는 싸우는 대신 떨고 있는 가운데를 가만히 감쌌다. 너무 오래 혼자라 제 꼬리밖에 물 것이 없던 뱀은 그제야 입을 놓았다. 그날 밤 하늘에는 처음 보는 별자리가 떴다. 서로의 꼬리를 문, 나란한 두 고리.'
          : '삼켜졌던 별들이 제자리로 돌아갔다. 하지만 은하 한가운데에는 텅 빈 동그라미 하나가 남았다. 하늘마다 하나씩 있는 <b>숨은 별자리</b>를 모두 켰다면 다른 길이 있었을까?') +
        `<small>여행 ${time(game.time)} · 최고 ${time(record)} · 다친 횟수 ${game.cuts}번 · 숨은 별자리 ${n}/6</small>`,
      ok: '다시 떠나기',
      confirm: begin,
      extra: [homeButton],
      kind: all ? 'dawn' : '',
    });
  }
  const tips = {
    mite: ['loop', '진드기는 몸에 붙어 갉아먹습니다. 고리를 닫거나 대시하면 떨어져요.'],
    spitter: ['loop', '포자꽃은 움직이지 않습니다. 몸으로 포자를 막으며 다가가 감싸세요.'],
    shot: ['loop', '날아오는 것은 머리만 피하면 됩니다. 몸에 맞으면 그냥 사라져요.'],
    moth: ['portal', '나방은 머리만 노립니다. 크게 돌며 따라오게 하다가 고리로 감싸세요.'],
    roller: ['maze', '가시돌은 곧게만 굴러갑니다. 지나간 다음에 움직이세요.'],
    beetle: ['maze', '딱정벌레는 고리 한 번에 껍질이, 두 번째에 몸이 잡힙니다.'],
    adder: ['red', '붉은 뱀의 옆구리로 뛰어들지 마세요. 내 몸에 부딪치면 기절합니다.'],
    lurker: ['dark', '붉은 눈이 번쩍이면 바로 방향을 트세요. 곧게만 달려듭니다.'],
    hole: ['hole', '빨려들기 시작하면 바깥을 보고 대시하세요. 대시는 끌림을 이깁니다.'],
    snail: ['snail', '구를 때는 벽에서 떨어지세요. 다 구르고 나면 한참 어지러워합니다.'],
    crab: ['crab', '점선이 멈추는 순간 돌진합니다. 점선을 가로질러 비키세요.'],
    rival: ['red', '카가의 몸에 부딪치지 말고, 카가가 앞을 막기 전에 먼저 가로지르세요.'],
    ringed: ['red', '카가가 둘레를 돌기 시작하면 고리가 닫히기 전에 대시로 빠져나오세요.'],
    angler: ['angler', '입이 벌어지면 옆으로 비키세요. 지나간 뒤가 등불을 끌 기회입니다.'],
    hollow: ['hollow', '도는 고리에 닿지 않게, 훔친 별만 작게 감싸세요.'],
  };
  function lost() {
    state = 'card';
    fails++;
    const [face, tip] = tips[game.killer] || tips.shot;
    if (game.endless) {
      const old = best(),
        record = game.score > old;
      if (record) ArcadeStorage.setItem(BEST, game.score);
      return show({
        face,
        tag: record ? '최고 기록' : `최고 ${old.toLocaleString()}점`,
        title: `${game.score.toLocaleString()}점`,
        text: `${tip}<small>버틴 시간 ${time(game.time)} · 한 고리에 가장 많이 잡은 수 ${game.best}</small>`,
        ok: '다시 떠나기',
        confirm: begin,
        extra: [homeButton],
      });
    }
    show({
      face,
      tag: game.boss ? game.boss.name : `${game.room.figure} · 별 ${game.stars.filter((s) => s.lit).length}/${game.stars.length}`,
      title: '빛이 흩어졌다',
      text: tip + (fails > 1 ? '<small>별빛이 몸을 조금 더 길게 이어 줍니다.</small>' : ''),
      ok: game.boss ? '다시 맞서기' : '다시 해 보기',
      confirm: retry,
      extra: [homeButton],
    });
  }

  function toast(text, tone = '', long = 1700) {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), long);
  }
  const once = (id, text) => !told.has(id) && (told.add(id), toast(text, '', 3200));

  // ---------- events from the game ----------
  function hear(name, data) {
    view.hear(name, data);
    const s = sound.play;
    if (name === 'sip') s.sip(data.kind);
    else if (name === 'loop') s.loop(data);
    else if (name in s) s[name](data);
    if (['hurt', 'cut', 'over'].includes(name) && touch) navigator.vibrate?.(60);
    const left = game.stars.filter((q) => !q.lit).length;
    if (name === 'star' && left) toast(`별 ${game.stars.length - left} / ${game.stars.length}`, 'gold');
    else if (name === 'figure') toast(`${game.room.figure} 완성! 문이 열렸다`, 'gold', 2400);
    else if (name === 'faint') toast(`숨은 별 ${game.faint.filter((q) => q.found).length} / 3`, 'good');
    else if (name === 'secret') toast('숨은 별자리를 찾았다!', 'good', 2600);
    else if (name === 'awake') toast(`${powers[data.kind][0]} ${data.level > 1 ? data.level + '단계' : '깨어남'} · ${powers[data.kind][1]}`, 'good', 2600);
    else if (name === 'gates') toast('막힌 길이 열렸다', 'good');
    else if (name === 'cling') once('cling', '붙었다! 고리를 닫거나 대시해서 떨치세요');
    else if (name === 'cut') once('cut', '끊긴 꼬리는 사라지기 전에 다시 먹을 수 있습니다');
    else if (name === 'sip' && data.kind) once('bead', '같은 구슬 셋이 나란히 붙으면 힘이 깨어납니다');
    else if (name === 'bonk') once('bonk', '기절했다! 지금 감싸세요');
    else if (name === 'clink') toast('지금은 통하지 않는다');
    else if (name === 'dry') toast('대시하기엔 꼬리가 너무 짧다');
    else if (name === 'wrap') toast('하나 더! 고치가 풀리기 전에', 'gold');
    else if (name === 'dim') toast('등불이 꺼졌다! 아귀를 감싸자', 'gold');
    else if (name === 'free' && game.boss.held.some((q) => !q.free)) toast(`훔친 별 ${game.boss.held.filter((q) => !q.free).length}개 남았다`, 'gold');
    else if (name === 'bare') toast('고리가 풀렸다! 가운데를 감싸자', 'gold');
    else if (name === 'calm') toast('떨고 있다. 가만히 감싸 주자', 'gold', 4000);
    else if (name === 'bosshit' && game.boss.hp) toast(game.boss.hp === 1 ? '한 번만 더!' : `${game.boss.hp}번 남았다`, 'gold');
    else if (name === 'turn') toast(`${data.n}번째 밤 · ${data.name}`, 'gold', 2200);
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      $('#toast').hidden = $('#hint').hidden = true;
      if (name === 'clear') {
        // Saved here, so closing the page on the next card loses nothing.
        if (game.index < LAST) save(game.index + 1);
        if (game.index === 2) ArcadePlay.award(0);
      }
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  $('#length canvas').getContext('2d').drawImage(art.head[0], 0, 0);
  function setup() {
    for (const k in small) delete small[k];
    $('#score').hidden = !game.endless;
    $('#foe').hidden = !game.boss;
    $('#hud').classList.toggle('fight', !!game.boss);
    if (game.boss) $('#foe small').textContent = game.boss.name;
    $('#stars').innerHTML = '<i></i>'.repeat(game.stars.length) + '<i class="seal"></i>'.repeat(game.seals.length);
    if (game.endless) $('#score small').textContent = best() ? `최고 ${best().toLocaleString()}` : '점수';
  }
  function hud() {
    const g = game;
    if (set('len', g.len)) {
      $('#length b').textContent = g.len;
      $('#length').ariaLabel = `몸 길이 ${g.len}`;
      $('#length').classList.toggle('low', g.len < 10);
    }
    const beads = g.kinds.filter(Boolean);
    if (set('order', beads.join() + g.awake.length + g.awake.filter(Boolean).length)) {
      const c = $('#order').getContext('2d');
      c.clearRect(0, 0, 152, 18);
      for (let i = 0; i < BEADS; i++) {
        const x = 1 + i * 12.5;
        if (g.kinds[i]) {
          if (g.awake[i]) (c.fillStyle = '#fff3a0'), c.fillRect(Math.round(x), 15, 13, 2);
          c.drawImage(art.bead[g.kinds[i]], Math.round(x) - 1, 0);
        } else (c.fillStyle = '#61779e88'), c.fillRect(Math.round(x) + 5, 6, 3, 3);
      }
      $('#order').ariaLabel = '구슬 ' + (beads.map((k) => powers[k][0]).join(', ') || '없음');
    }
    const lit = [...g.stars.map((s) => s.lit), ...g.seals.map((s) => s.broken)];
    if (set('lit', lit.join())) lit.forEach((on, i) => $('#stars').children[i].classList.toggle('on', on));
    if (g.boss && set('hp', g.boss.hp)) $('#foe span').innerHTML = '<i></i>'.repeat(Math.max(0, g.boss.hp)) + '<i class="gone"></i>'.repeat(g.boss.all - Math.max(0, g.boss.hp));
    if (g.endless && set('score', g.score)) $('#score b').textContent = g.score.toLocaleString();
    // The first room teaches one thing at a time.
    let hint = '';
    if (g.index === 0 && !g.endless && !g.exit.open) {
      if (told1.steer < 0.5) hint = touch ? key('끌기', '화면을 끌어 방향을 바꾸세요') : key('← →', '또는 마우스로 방향을 바꾸세요');
      else if (g.ate < 2) hint = key('사과', '먹으면 몸이 길어집니다');
      else if (!g.stars.some((s) => s.lit)) hint = key('고리', '별을 돌아 자기 몸에 머리를 대세요');
      else if (!g.dashed && g.stars.filter((s) => s.lit).length > 1) hint = key(touch ? '대시' : 'SPACE', '꼬리를 태워 빠르게 돌진');
    }
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  const ways = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const held = new Map();
  let aimBy = null, // null: keys, 'mouse', 'thumb'
    mouse = { x: 0, y: 0 },
    thumb = null;
  const stick = $('#stick');
  function steer() {
    if (!game?.head) return;
    const i = game.input;
    i.turn = [...held.values()].pop() || 0;
    if (i.turn) (aimBy = null), (i.aim = null);
    if (aimBy === 'mouse') {
      const p = view.room(mouse.x, mouse.y),
        dx = p.x - game.head.x,
        dy = p.y - game.head.y;
      if (Math.hypot(dx, dy) > 12) i.aim = Math.atan2(dy, dx);
    }
  }
  const dash = () => state === 'play' && (game.input.dash = true);
  function letGo() {
    held.clear();
    thumb = null;
    stick.hidden = true;
    if (game) game.input.turn = 0;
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
    if (e.code in ways || ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (e.repeat || state !== 'play') return;
    if (e.code in ways) {
      held.set(e.code, ways[e.code]);
      // A tap shorter than a frame still turns the head a little.
      game.head.a += ways[e.code] * 0.06;
    } else if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) dash();
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => (letGo(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  const stage = $('#stage');
  stage.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('#pause') || e.button > 0) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') return dash();
    if (e.target.closest('.dash') || thumb) {
      $('#touch .dash').classList.add('held');
      return dash();
    }
    thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
    stick.hidden = false;
    stick.style.left = e.clientX + 'px';
    stick.style.top = e.clientY + 'px';
    stick.style.setProperty('--x', '0px');
    stick.style.setProperty('--y', '0px');
  });
  stage.addEventListener('pointermove', (e) => {
    if (state !== 'play') return;
    if (e.pointerType === 'mouse') {
      if (aimBy !== 'mouse' && Math.hypot(e.movementX, e.movementY) < 3) return;
      aimBy = 'mouse';
      mouse = { x: e.clientX, y: e.clientY };
      return;
    }
    if (thumb?.id !== e.pointerId) return;
    let dx = e.clientX - thumb.x,
      dy = e.clientY - thumb.y;
    const d = Math.hypot(dx, dy);
    if (d < 7) return;
    // The stick follows a thumb that wanders off.
    if (d > 46) {
      thumb.x += dx * (1 - 46 / d);
      thumb.y += dy * (1 - 46 / d);
      dx *= 46 / d;
      dy *= 46 / d;
      stick.style.left = thumb.x + 'px';
      stick.style.top = thumb.y + 'px';
    }
    stick.style.setProperty('--x', dx + 'px');
    stick.style.setProperty('--y', dy + 'px');
    aimBy = 'thumb';
    game.input.aim = Math.atan2(dy, dx);
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      if (thumb?.id === e.pointerId) (thumb = null), (stick.hidden = true);
      $('#touch .dash').classList.remove('held');
    });
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  const STEP = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    let dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (state === 'pause') return;
    if (state === 'play') {
      if (game.input.turn || aimBy) told1.steer += dt;
      steer();
      // A short stop gives a good loop its weight.
      if (view.freeze > 0) view.freeze -= dt;
      else {
        left += dt;
        while (left >= STEP && state === 'play') {
          left -= STEP;
          game.update(STEP);
        }
      }
      if (state === 'play') sound.tick(game.len < 9 ? 0.5 : 0);
      hud();
    }
    view.draw(dt);
    if (state === 'ending' && now - since > (game.status === 'clear' ? 1300 : 1250)) (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.snakeDebug = { get game() { return game; }, get state() { return state; }, enter, resume, prepare, view };
})();
