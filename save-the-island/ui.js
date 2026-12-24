'use strict';
(() => {
  const { Voyage, stops, foes, refits, shots, KINDS, SINK, BOATS } = window.Seafight;
  const art = window.SeaArt,
    sound = window.SeaSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.SeaView($('#view'), $('#near'), calm);
  view.touch = touch;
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
  const act = touch ? '큰 버튼' : 'SPACE';
  const briefs = {
    scout: ['섬이 위험하다', `해적 함대가 우리 섬으로 가고 있습니다. 먼저 저 배부터 뚫읍시다. <b>포 옆에 서면 저절로 장전</b>되고, 물이 새면 달려가 막아야 합니다.${touch ? key('◀ ▶ ▲ ▼', '걷기 · 사다리 · 포 각도') + key('적 쪽 끌기', '포 겨누기') + key('큰 버튼', '쏘기 · 막기 · 퍼내기') : key('WASD', '걷기 · 사다리') + key('마우스 · ↑ ↓', '포 겨누기') + key('SPACE · 클릭', '쏘기 · 막기 · 퍼내기')}`],
    swift: ['도망치는 제비', `쏠 때마다 잽싸게 비켜납니다. <b>사슬</b>로 돛을 찢으면 멈춥니다. 도중에 마을 사람들의 배가 떠내려오면 <b>앞 갑판 끝</b>에서 밧줄로 끌어올리세요.`],
    ram: ['뿔 달린 뱃머리', `느낌표가 뜨면 곧 들이받으러 옵니다. 달려오는 동안 <b>세게 맞히거나 돛을 찢거나</b>, 뒤 갑판의 키를 잡고 <b>급선회</b>하세요. 부딪히면 해적이 넘어옵니다.`],
    torch: ['불을 쏘는 배', `맞은 방에 불이 붙습니다. <b>화약고의 불부터</b> 끄세요. 크게 다치면 스스로 불을 지르고 밀려오니, 닿기 전에 가라앉혀야 합니다.`],
    ghost: ['안개 속의 등불', `쏘거나 맞을 때만 잠깐 보입니다. 불빛이 번쩍인 곳을 <b>기억했다가</b> 쏘세요. 한동안 지나면 자리를 옮깁니다. 불꽃탄을 맞히면 계속 보입니다.`],
    twin: ['앞뒤로 두 척', `거리가 다른 두 배가 함께 쏩니다. 하나가 가라앉으면 남은 쪽이 <b>사나워집니다</b>. 비슷하게 깎아 두는 편이 안전합니다.`],
    sub: ['물 밑의 그림자', `물속에 있을 때는 <b>잠망경</b>을 맞혀야 떠오릅니다. 어뢰는 가까운 바다를 쏘아 터뜨리거나, 코앞에서 <b>급선회</b>로 흘려보내세요.`],
    kraken: ['바다가 붙잡는다', `다리가 배를 움켜쥐면 기울고 부서집니다. <b>갑판의 다리를 모두 베면</b> 어지러워 머리를 내밉니다. 그때 눈을 노리세요.`],
    flag: ['검은 기함', `철갑이 포탄을 튕깁니다. 쏘려고 <b>포문이 붉게 열린 순간</b> 그 안을 맞혀 세 문을 모두 부수세요. 철갑이 떨어진 뒤가 진짜 싸움입니다.`],
  };
  const songs = { scout: 'sail', swift: 'chase', ram: 'chase', torch: 'sail', ghost: 'dark', twin: 'sail', sub: 'dark', kraken: 'storm', flag: 'black' };
  const lessons = {
    scout: '물줄기가 보이면 포를 놓고 먼저 막으세요. 가라앉은 방이 많아질수록 새는 속도도 빨라집니다.',
    swift: '사슬은 돛 한가운데로. 돛이 다 찢어지면 거의 움직이지 못합니다.',
    ram: '느낌표가 뜨면 뒤 갑판으로 달려가 두었다가, 가까워졌을 때 키를 돌리세요.',
    torch: '선원 하나를 수리로 돌려 두면 작은 불은 알아서 끕니다. 화약고만은 직접 지키세요.',
    ghost: '산탄은 넓게 퍼집니다. 자리를 잘 모르겠을 때 쓰기 좋습니다.',
    twin: '가까운 배에는 낮게, 먼 배에는 높게. 돛을 찢으면 덜 흔들려 맞히기 쉽습니다.',
    sub: '어뢰의 거품이 가까워지면 쇠공을 바로 앞바다에 떨어뜨려 보세요.',
    kraken: '다리는 가까운 것부터. 선원도 곁에 있으면 함께 벱니다.',
    flag: '빨간 표시가 뜨면 포문이 열린 것입니다. 미리 그 앞을 겨누고 기다리세요.',
  };

  let trip, // the voyage
    game,
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    toastTimer,
    hits = 0; // our own good hits in this fight, for the hints

  // ---------- progress ----------
  const SAVE = 'save_voyage_',
    BEST = 'save_endless_best';
  const saved = () => {
    try {
      const s = JSON.parse(ArcadeStorage.getItem(SAVE + mode));
      return s && s.at >= 0 && (mode === 'endless' || s.at < stops.length) && (s.at > 0 || s.pick) ? s : null;
    } catch {
      return null;
    }
  };
  const save = (pick) => (trip ? ArcadeStorage.setItem(SAVE + mode, JSON.stringify({ ...trip.data, pick })) : 0);
  const forget = () => ArcadeStorage.removeItem(SAVE + mode);
  const best = () => Number(ArcadeStorage.getItem(BEST)) || 0;
  const endless = () => mode === 'endless';
  const battles = stops.filter((s) => s.foe);
  const place = () => (endless() ? `${trip.at + 1}번째 배` : trip.stop.foe ? `${battles.indexOf(trip.stop) + 1} / ${battles.length}번째 싸움` : '항해 중');

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, sea = 'dusk', map, tag, title, text, ok, confirm, extra, picks, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) art.scene($('#face').getContext('2d'), face, sea);
    $('#map').hidden = !map;
    if (map) art.chart($('#map').getContext('2d'), trip.at, trip.boats, stops);
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#ok').textContent = ok || '';
    $('#ok').hidden = !ok;
    onConfirm = confirm;
    const more = $('#more'),
      list = $('#picks');
    more.replaceChildren();
    list.replaceChildren();
    for (const [label, action] of extra || []) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = action;
      more.append(b);
    }
    for (const [icon, name, about, action] of picks || []) {
      const b = document.createElement('button'),
        c = copy(icon),
        n = document.createElement('b'),
        t = document.createElement('span');
      n.textContent = name;
      t.textContent = about;
      b.append(c, n, t);
      b.onclick = () => performance.now() - since > 350 && action();
      list.append(b);
    }
    card.hidden = false;
    card.scrollTop = 0;
    $('#toast').hidden = true;
    letGo();
    (ok ? $('#ok') : list.firstChild)?.focus({ preventScroll: true });
    // A key still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  function copy(p) {
    const c = document.createElement('canvas');
    c.width = p.w;
    c.height = p.h;
    c.getContext('2d').drawImage(p.canvas, 0, 0);
    return c;
  }
  function confirm() {
    if (performance.now() - since < 450) return;
    onConfirm?.();
  }
  $('#ok').onclick = confirm;
  function resume() {
    card.hidden = true;
    document.activeElement?.blur();
    state = 'play';
    lastTime = left = 0;
  }
  const homeButton = ['메인 화면', home];
  function home() {
    card.hidden = true;
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }

  function begin() {
    const s = saved();
    trip = new Voyage(mode);
    if (!s) return arrive();
    trip = Voyage.from(s);
    // something to look at behind the card
    prepare();
    state = 'card';
    show({
      face: 'me',
      map: !endless(),
      tag: endless() ? `가라앉힌 배 ${trip.sunk}척` : `구한 배 ${trip.saved} / ${BOATS}`,
      title: '항해를 이어 갈까요?',
      text: endless() ? `<b>${trip.at + 1}번째 배</b>를 만나기 전에 멈췄습니다.` : `지난번에 <b>${trip.at}곳</b>을 지나왔습니다.`,
      ok: '이어서 가기',
      confirm: () => (s.pick ? choose() : arrive()),
      extra: [['처음부터', () => (forget(), (trip = new Voyage(mode)), arrive())]],
    });
  }
  function prepare() {
    game = trip.stop.foe ? trip.battle(hear) : new Voyage('normal').battle(hear);
    view.load(game);
    hits = 0;
    setup();
    hud();
  }
  // The next stop on the chart: a fight or a meeting.
  function arrive() {
    prepare();
    state = 'card';
    if (trip.stop.meet) return meet(trip.stop.meet);
    const id = trip.stop.foe[0],
      [title, text] = briefs[id];
    sound.song(songs[id]);
    show({
      face: id,
      sea: trip.stop.sea,
      map: !endless(),
      tag: `${place()} · ${foes[id].name}${trip.stop.boat ? ' · 표류하는 배 있음' : ''}`,
      title,
      text,
      ok: '돛을 올려라',
      confirm: resume,
      extra: trip.at || trip.falls ? [homeButton] : [],
    });
  }
  function meet(what) {
    const next = (choice) => () => {
      trip.meet(choice);
      save();
      arrive();
    };
    if (what === 'raft')
      return show({
        face: 'raft',
        sea: 'night',
        map: true,
        tag: '바다에서 만난 사람',
        title: '뗏목 위의 두 사람',
        text: '부서진 배에서 떠내려온 선원들입니다. 식량은 한 사람 몫뿐이라, 다른 한 사람은 지나가던 고깃배에 부탁하기로 했습니다.',
        picks: [
          [art.icons.gun, '늙은 포수', '세 번째 선원. 포를 훨씬 정확하게 쏩니다', next('gun')],
          [art.icons.fix, '배 목수', '세 번째 선원. 구멍을 거의 두 배 빨리 막습니다', next('wood')],
        ],
      });
    show({
      face: 'light',
      sea: 'fog',
      map: true,
      tag: '섬 앞의 바위',
      title: '등대지기의 제안',
      text: '섬에서 하나 남은 등대입니다. 등대지기가 창고 문을 열어 주었습니다. 무엇을 부탁할까요?',
      picks: [
        [art.icons.lamp, '봉화를 올려 줘요', '마지막 싸움에서 섬의 포대가 함께 쏩니다', next('beacon')],
        [art.icons.crate, '짐을 나눠 줘요', '특수탄 3발씩과 철판 한 겹을 받습니다', next('goods')],
      ],
    });
  }
  function choose() {
    state = 'card';
    const list = trip.offer();
    const go = () => {
      save();
      arrive();
    };
    if (!list.length) return go();
    show({
      kind: 'plain choose',
      tag: '다음 바다로 가기 전에',
      title: '배를 고칩시다',
      text: '하나를 골라 배에 답니다.',
      picks: list.map((id) => [art.icons[id], refits[id].name + (trip.fit[id] ? ' 2단' : ''), refits[id].text, () => (trip.mount(id), sound.play.fixed(), go())]),
    });
  }
  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function won() {
    state = 'card';
    trip.won(game);
    ArcadePlay.award(0);
    if (endless()) {
      if (trip.sunk > best()) ArcadeStorage.setItem(BEST, trip.sunk);
      save(true);
      return choose();
    }
    if (trip.at < stops.length) {
      save(true);
      return choose();
    }
    ending();
  }
  function ending() {
    forget();
    const all = trip.saved === BOATS;
    ArcadePlay.award(1);
    if (all) ArcadePlay.award(2);
    sound.play.home();
    show({
      face: all ? 'home' : 'dawn',
      sea: 'dawn',
      tag: all ? '진짜 결말' : '섬의 아침',
      title: all ? '모두가 돌아온 섬' : '지켜 낸 섬',
      text:
        (all
          ? '기함이 가라앉자 다섯 척의 배가 차례로 해변에 닿았다. 불이 꺼졌던 창마다 등이 켜지고, 누군가 북을 치기 시작했다. 선장은 구멍투성이 배를 쓰다듬으며 이제 좀 쉬자고 말했다.'
          : '검은 돛이 물 아래로 사라졌다. 섬은 무사하지만 해변에는 아직 바다만 바라보는 사람들이 있다. 떠내려간 <b>마을 배 다섯 척</b>을 모두 구했다면 어땠을까.') +
        `<small>항해 ${time(trip.time)} · 가라앉은 횟수 ${trip.falls}번 · 구한 배 ${trip.saved}/${BOATS}</small>`,
      ok: '다시 떠나기',
      confirm: begin,
      extra: [homeButton],
      kind: all ? 'dawn' : '',
    });
  }
  function lost() {
    state = 'card';
    const id = trip.stop.foe[0];
    if (endless()) {
      const n = trip.sunk,
        record = n >= best() && n > 0;
      forget();
      return show({
        face: 'wreck',
        sea: 'night',
        tag: record ? '최고 기록' : `최고 ${best()}척`,
        title: `가라앉힌 배 ${n}척`,
        text: `${lessons[id]}<small>항해 ${time(trip.time + game.t)}</small>`,
        ok: '다시 떠나기',
        confirm: begin,
        extra: [homeButton],
      });
    }
    trip.falls++;
    save();
    show({
      face: 'wreck',
      sea: trip.stop.sea,
      tag: `${place()} · ${foes[id].name}`,
      title: '배가 가라앉았다',
      text: lessons[id],
      ok: '다시 맞서기',
      confirm: retry,
      extra: [homeButton],
    });
  }
  function retry() {
    prepare();
    sound.song(songs[trip.stop.foe[0]]);
    resume();
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    show({
      kind: 'plain',
      tag: `${place()} · ${foes[trip.stop.foe[0]].name}`,
      title: '일시 정지',
      text: touch
        ? key('◀ ▶ ▲ ▼', '걷기 · 사다리 · 포 각도') + key('적 쪽 화면', '끌어서 겨누기') + key('선원 단추', '포수와 수리를 바꾸기')
        : key('WASD', '걷기 · 사다리') + key('마우스 · ↑ ↓', '포 겨누기') + key('SPACE · 클릭', '쏘기 · 막기 · 퍼내기') + key('1 2 3 4', '포탄 고르기') + key('Z X C', '선원에게 포수와 수리를 바꿔 시키기'),
      ok: '계속하기',
      confirm: resume,
      extra: [['다시 시작', () => retry()], homeButton],
    });
  }

  function toast(text, tone = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 1900);
  }

  // ---------- events from the game ----------
  const news = {
    boat: ['마을 배가 떠내려온다! 앞 갑판 끝으로', 'good'],
    near: ['지금이다! 밧줄을 던지자', 'good'],
    lost: ['마을 배가 멀어졌다', 'bad'],
    saved: ['마을 사람들을 구했다!', 'good'],
    grab: ['다리가 갑판을 붙잡았다! 베어 내자', 'bad'],
    dizzy: ['어지러워한다! 눈을 노리자', 'gold'],
    rise: ['떠올랐다! 지금 쏘자', 'gold'],
    dive: ['다시 물 밑으로 숨었다', ''],
    vanish: ['안개 속으로 자리를 옮겼다', ''],
    torp: ['어뢰가 온다!', 'bad'],
    stopped: ['돌진을 막았다!', 'gold'],
    burst: ['어뢰를 터뜨렸다!', 'gold'],
    past: ['어뢰가 비껴갔다!', 'good'],
    rammed: ['들이받혔다! 해적이 넘어온다', 'bad'],
    ink: ['먹물에 앞이 가렸다', 'bad'],
    turn: ['급선회!', 'good'],
    beacon: ['섬의 포대가 불을 뿜는다', 'good'],
  };
  const warnings = { ram: ['들이받으러 온다!', 'bad'], drift: ['스스로 불을 질렀다! 닿기 전에 가라앉히자', 'bad'], powder: ['화약고가 터진다! 불부터 끄자', 'bad'] };
  let armoured = 0;
  function hear(name, data) {
    if (game && state !== 'menu') view.hear(name, data);
    if (name in sound.play) sound.play[name](data);
    if (news[name]) toast(...news[name]);
    if (name === 'warn') toast(...warnings[data]);
    else if (name === 'bare') toast(`${data.name}의 돛이 모두 찢어졌다!`, 'gold');
    else if (name === 'hit' && data.what === 'port') toast(`포문 ${data.f.guns.filter((q) => q.gone).length} / 3`, 'gold');
    else if (name === 'hit') hits++;
    else if (name === 'armour' && performance.now() - armoured > 6000) (armoured = performance.now()), toast('튕겼다! 포문이 열릴 때를 노리자');
    else if (name === 'phase') toast(data === 2 ? '철갑이 떨어졌다!' : '기함이 마지막 힘을 낸다!', data === 2 ? 'gold' : 'bad');
    else if (name === 'taken') toast('싸울 사람이 없어 항복했다!', 'gold');
    else if (name === 'sunk' && data.id === 'twin' && game.foes.some((f) => !f.gone)) toast('남은 한 척이 사나워졌다!', 'bad');
    if (touch && (name === 'struck' || name === 'rammed' || name === 'blast')) navigator.vibrate?.(50);
    if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      if (name === 'over') $('#toast').hidden = true;
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  function chip(parent, k, icon, label, action) {
    const b = document.createElement('button');
    b.tabIndex = -1;
    const t = document.createElement('span'),
      n = document.createElement('b');
    t.textContent = label;
    n.style.fontWeight = 'normal';
    b.append(Object.assign(document.createElement('kbd'), { textContent: k }), copy(icon), t, n);
    b.onpointerdown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (state === 'play') action();
    };
    parent.append(b);
    return b;
  }
  function setup() {
    for (const k in small) delete small[k];
    $('#shots').replaceChildren();
    $('#mates').replaceChildren();
    KINDS.forEach((k, i) => chip($('#shots'), i + 1, art.icons[k], shots[k].name, () => pick(k)));
    game.mates.forEach((m, i) => {
      const b = chip($('#mates'), 'ZXC'[i], art.people[art.crewOf[i]].stand, '', () => game.order(i));
      b.querySelector('canvas').className = 'man';
      const icon = document.createElement('canvas');
      icon.width = icon.height = 12;
      b.append(icon);
      b.setAttribute('aria-label', '선원에게 시킬 일 바꾸기');
    });
  }
  function pick(k) {
    if (game.stock[k] > 0) game.kind = k;
    else sound.play.no();
  }
  const doing = { fix: ['구멍 막기', '막기'], douse: ['불 끄기', '불 끄기'], pump: ['물 퍼내기', '퍼내기'], helm: ['급선회', '급선회'], rope: ['밧줄로 끌어올리기', '밧줄'], swing: ['베기', '베기'], gun: ['쏘기', '쏘기'] };
  function hud() {
    const g = game,
      life = Math.max(0, 1 - g.load / SINK);
    if (set('life', Math.round(life * 100))) {
      $('#float').style.setProperty('--fill', life);
      $('#float').className = 'gauge' + (life < 0.35 ? ' bad' : life < 0.65 ? ' low' : '');
      $('#float').ariaLabel = `배가 버틸 힘 ${Math.round(life * 100)}%`;
    }
    const ready = 1 - g.rest / g.turnRest,
      stuck = g.holes.some((h) => h.zone === 6);
    if (set('turn', Math.round(ready * 60) + (stuck ? 100 : 0))) $('#turn').style.setProperty('--fill', ready), $('#turn').classList.toggle('broken', stuck), ($('#turn').ariaLabel = `급선회 ${Math.round(ready * 100)}%`);
    const f = g.foes.find((q) => !q.gone) || g.foes.at(-1),
      others = g.foes.length > 1 ? ` ${g.foes.filter((q) => !q.gone).length}척` : '';
    if (set('foe', f.n + f.name + others)) $('#foe small').textContent = f.name + others;
    const all = g.foes.reduce((a, q) => a + Math.max(0, q.gone ? 0 : q.hull), 0) / g.foes.reduce((a, q) => a + q.max, 0);
    const ports = f.plated ? 1 - f.guns.filter((q) => q.gone).length / 3 : null;
    if (set('hull', Math.round((ports ?? all) * 200) + (f.plated ? 1000 : 0))) $('#hull').style.setProperty('--fill', ports ?? all), ($('#hull').className = f.plated ? 'plated' : '');
    $('#parts').hidden = !f.d.crew;
    if (f.d.crew && set('parts', Math.round((f.sail / f.d.sail) * 100) * 1000 + Math.round((f.crew / f.d.crew) * 100))) {
      $('#parts .sail').style.setProperty('--fill', Math.max(0, f.sail / f.d.sail));
      $('#parts .crew').style.setProperty('--fill', Math.max(0, f.crew / f.d.crew));
    }
    if (set('wind', g.wind)) {
      const n = Math.ceil(Math.abs(g.wind) / 4);
      $('#wind b').textContent = n ? (g.wind > 0 ? '▶' : '◀').repeat(n) : '·';
      $('#wind small').textContent = n ? '바람' : '바람 없음';
    }
    const c = g.context(),
      gun = c?.type === 'gun';
    // The first fight teaches by naming what is needed next.
    let hint = '';
    if (g.me.stun > 0) hint = key('!', '비틀거린다');
    else if (c && !(gun && !c.ok)) hint = gun && c.done < 1 ? key('…', '장전하는 중') : gun && !hits && trip.at === 0 && !endless() ? key(touch ? act : '마우스', '점선이 적의 물가에 닿게 겨누고 쏘세요') : c.type === 'helm' && g.rest > 0 ? key('…', '돛을 다시 펴는 중') : key(act, doing[c.type][0]);
    else if (gun) hint = key('!', g.fire[2] ? '불부터 꺼야 합니다' : '이 포는 지금 못 씁니다');
    else if (g.holes.some((h) => h.wet)) hint = key('!', '물이 새고 있습니다');
    else if (trip.at === 0 && !hits) hint = key(touch ? '▶' : 'D', '앞 갑판의 포로 가 보세요');
    if (set('hint', hint)) $('#hint').innerHTML = hint;
    if (touch) {
      const label = c ? (gun && c.done < 1 ? '장전 중' : doing[c.type][1]) : '행동',
        lit = !!c && !(gun && (c.done < 1 || !c.ok)) && !(c.type === 'helm' && g.rest > 0);
      if (set('act', label + lit)) ($('#act').textContent = label), $('#act').classList.toggle('ready', lit);
    }
    if (set('shots', KINDS.map((k) => g.stock[k]).join() + g.kind))
      [...$('#shots').children].forEach((b, i) => {
        const k = KINDS[i];
        b.className = (g.kind === k ? 'on' : '') + (g.stock[k] < 1 ? ' none' : '');
        b.lastChild.textContent = g.stock[k] === Infinity ? '' : g.stock[k];
        b.ariaLabel = shots[k].name;
      });
    if (set('mates', g.mates.map((m) => m.job + (m.stun > 0)).join()))
      [...$('#mates').children].forEach((b, i) => {
        const m = g.mates[i],
          c2 = b.lastChild.getContext('2d');
        b.children[2].textContent = m.job === 'gun' ? '포수' : '수리';
        b.className = m.stun > 0 ? 'down' : '';
        c2.clearRect(0, 0, 12, 12);
        c2.drawImage(art.icons[m.job].canvas, 0, 0);
      });
    $('#alarm').style.opacity = Math.max(0, (0.5 - life) * 1.8).toFixed(2);
  }

  // ---------- input ----------
  const ways = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  const held = new Map(), // key or finger -> direction
    acting = new Set(),
    taps = []; // directions tapped since the last step, so that a very quick one still counts
  function letGo() {
    held.clear();
    acting.clear();
    taps.length = 0;
    fingers.clear();
    if (game) Object.assign(game.input, { x: 0, y: 0, act: false, press: false });
    for (const b of document.querySelectorAll('#touch .held')) b.classList.remove('held');
  }
  function steer() {
    const i = game.input;
    i.x = i.y = 0;
    for (const [x, y] of [...held.values(), ...taps]) (i.x = x || i.x), (i.y = y || i.y);
    taps.length = 0;
    if (i.y && game.gunAt(game.me)) i.at = null; // the barrel follows the keys until the pointer moves again
    i.act = acting.size > 0;
  }
  function push(id) {
    if (state !== 'play') return;
    acting.add(id);
    game.input.press = true;
  }
  function turn(id, way) {
    held.delete(id);
    held.set(id, way);
    taps.push(way);
  }
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      const list = [...$('#picks').children];
      if (e.repeat) return e.preventDefault();
      if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) confirm();
      else if (list.length && ways[e.code]) {
        const i = list.indexOf(document.activeElement);
        list[(i + (ways[e.code][0] + ways[e.code][1]) + list.length) % list.length].focus();
        e.preventDefault();
      } else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) {
        e.preventDefault();
        if (list.length) list[0].focus();
        else confirm();
      }
      return;
    }
    if (e.code in ways || ['Space', 'Enter', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat || state !== 'play') return;
    if (e.code in ways) turn(e.code, ways[e.code]);
    else if (['Space', 'Enter', 'KeyE'].includes(e.code)) push(e.code);
    else if (/^Digit[1-4]$/.test(e.code)) pick(KINDS[e.code[5] - 1]);
    else if (e.code === 'KeyQ') pick(KINDS.filter((k) => game.stock[k] > 0)[(KINDS.filter((k) => game.stock[k] > 0).indexOf(game.kind) + 1) % KINDS.filter((k) => game.stock[k] > 0).length]);
    else if (['KeyZ', 'KeyX', 'KeyC'].includes(e.code)) game.order(['KeyZ', 'KeyX', 'KeyC'].indexOf(e.code));
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => (held.delete(e.code), acting.delete(e.code)));
  addEventListener('blur', () => (letGo(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // Thumbs may slide from one arrow to the next. A finger on the sea points the gun.
  const fingers = new Map();
  function feel(e) {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#pad button'),
      old = fingers.get(e.pointerId);
    if (b === old || !b) return;
    old?.classList?.remove('held');
    fingers.set(e.pointerId, b);
    b.classList.add('held');
    turn(e.pointerId, [Number(b.dataset.x), Number(b.dataset.y)]);
  }
  const point = (e) => (game.input.at = view.point(e.clientX, e.clientY));
  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('#hud button')) return;
    e.preventDefault();
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') {
      point(e);
      if (e.button === 0) push('mouse');
      return;
    }
    if (e.target.closest('#pad')) feel(e);
    else if (e.target.closest('#act')) fingers.set(e.pointerId, $('#act')), $('#act').classList.add('held'), push(e.pointerId);
    else if (view.point(e.clientX, e.clientY).main) fingers.set(e.pointerId, 'aim'), point(e);
  });
  $('#stage').addEventListener('pointermove', (e) => {
    if (state !== 'play') return;
    if (e.pointerType === 'mouse') return void point(e);
    const f = fingers.get(e.pointerId);
    if (f === 'aim') point(e);
    else if (f && f !== $('#act')) feel(e);
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      fingers.get(e.pointerId)?.classList?.remove('held');
      fingers.delete(e.pointerId);
      held.delete(e.pointerId);
      acting.delete(e.pointerType === 'mouse' ? 'mouse' : e.pointerId);
    });
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (state === 'pause') return;
    if (state === 'card') return void (small.drawn || ((small.drawn = true), view.draw(0)));
    if (view.freeze > 0) return void (view.freeze -= dt);
    if (state === 'play') {
      left += dt;
      let fresh = true;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        if (fresh) steer(), (fresh = false);
        for (const f of game.foes) f.flash = Math.max(0, (f.flash || 0) - STEP);
        game.update(STEP);
      }
      if (state === 'play') sound.tick(Math.min(1, game.load / SINK), game.me.work, dt);
      hud();
    } else game.update(dt);
    view.draw(dt);
    if (state === 'ending' && now - since > (game.status === 'clear' ? 2400 : 2600)) (game.status === 'clear' ? won : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.seaDebug = {
    get game() { return game; },
    get state() { return state; },
    get trip() { return trip; },
    set trip(v) { trip = v; },
    Voyage, arrive, resume, prepare, view,
  };
})();
