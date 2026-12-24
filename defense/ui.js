'use strict';
(() => {
  const { Watch, CITIES } = window.Meteor;
  const { nights, chapters, upgrades } = window.Nights;
  const art = window.MeteorArt,
    sound = window.MeteorSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.MeteorView($('#view'), $('#sky'), calm);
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
    ? key('누르기', '가까운 운석 붙잡기') + key('끌고 놓기', '겨눈 쪽으로 던지기') + key('중력파', '가득 차면 모두 밀어내기')
    : key('누르기', '운석 붙잡기 · 겨누고 놓으면 던지기') + key('E · 우클릭', '중력파로 모두 밀어내기') + key('← → SPACE', '키보드로 돌기 · 붙잡고 던지기 · ↑ ↓ 목표');
  // What the coming night brings
  const news = [
    '붙잡은 운석을 다른 운석에 던지면 맞은 운석도 튕겨 나가 다음 것을 부숩니다.',
    '<b>약탈선</b>이 멀리서 방어막을 쏩니다. 운석을 던져 떨어뜨리세요.',
    '<b>두더지 채굴선</b>이 옵니다. 도는 집게를 피해 몸통을 맞히세요. 달에 튕겨 뒤를 노려도 됩니다.',
    '얼음 고리를 지난 돌은 <b>얼음</b>이 됩니다. 얼음과 <b>용암</b>이 만나면 크게 터집니다.',
    '초록 <b>거머리</b>는 방어막에 붙어 갉아 먹습니다. 운석으로 치거나 중력파로 떼어 내세요.',
    '<b>얼음 성채</b>는 용암에 두 배로 다치고, 얼음에는 거의 다치지 않습니다.',
    '한쪽 <b>문</b>으로 들어간 것은 반대쪽 문으로 나옵니다. 호위선은 노란 판이 없는 쪽을 맞히세요.',
    '<b>금속</b>은 용암과 만나면 쇳조각으로 흩어지고, 얼음과 만나면 둘레를 얼립니다.',
    '<b>쌍둥이 문지기</b>는 둘 다 쓰러뜨려야 합니다. 하나가 쓰러지면 남은 하나가 빨라집니다.',
    '<b>수정</b>은 맞힌 곳에서 스스로 목표를 찾는 빛을 냅니다. 점선이 보이면 혜성이 지나며 길을 쓸어 줍니다.',
    '세 번에 걸쳐 몰려옵니다. 수정과 금속이 만나면 모두 빨아들이는 구멍이 열립니다.',
    '<b>혜성 여왕</b>이 옵니다. 긴 꼬리가 몸을 가리니, 낮게 내려올 때 머리를 맞히세요.',
  ];
  const bosses = { mole: '두더지 채굴선', fort: '얼음 성채', twins: '쌍둥이 문지기', queen: '혜성 여왕' };
  const book = [
    ['steam', 'ice', 'magma', '증기 폭발', '둘레를 한꺼번에 부숩니다'],
    ['shards', 'magma', 'metal', '쇳조각 비', '조각이 사방으로 날아갑니다'],
    ['frost', 'ice', 'metal', '서리 물결', '넓은 곳을 얼려 멈춥니다'],
    ['prism', 'crystal', 'ice', '무지개 빛살', '빛 다섯 줄기가 목표를 쫓습니다'],
    ['flare', 'crystal', 'magma', '수정 불꽃', '가장 크게 터집니다'],
    ['well', 'crystal', 'metal', '끌어당기는 구멍', '모두 모아 부숩니다'],
  ];

  let game, dawnOf, // snapshot at dusk, to try a night again
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0, left = 0, since = 0, toastTimer,
    nudge = 7; // seconds of advice about the wave

  // ---------- progress ----------
  const SAVE = 'defense_watch_',
    BEST = 'defense_siege_best';
  const load = (id) => {
    try {
      return JSON.parse(ArcadeStorage.getItem(id));
    } catch {
      return null;
    }
  };
  const saved = () => {
    const s = load(SAVE + mode);
    return s?.index > 0 && s.index < nights.length && Array.isArray(s.panels) && Array.isArray(s.cities) && s.ups ? s : null;
  };
  // morning: the night was won, the upgrade not chosen yet
  const save = (morning) => mode !== 'endless' && ArcadeStorage.setItem(SAVE + mode, JSON.stringify({ ...game.snapshot(), morning }));
  const best = () => load(BEST) || { night: 0, score: 0 };

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  const paint = (canvas, s) => {
    canvas.width = s.w;
    canvas.height = s.h;
    canvas.getContext('2d').drawImage(s.canvas, 0, 0);
    return canvas;
  };
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) paint($('#face'), art.face(face));
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#ok').textContent = ok;
    $('#ok').disabled = false;
    $('#picks').hidden = $('#shop').hidden = true;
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
    card.scrollTop = 0;
    $('#toast').hidden = $('#hint').hidden = true;
    letGo();
    $('#ok').focus({ preventScroll: true });
    // A button still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  const early = () => performance.now() - since < 450;
  function confirm() {
    if (!early() && !$('#ok').disabled) onConfirm();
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
    game = new Watch(mode, hear);
    prepare();
    state = 'card';
    const s = mode !== 'endless' && saved();
    if (!s) return first();
    show({
      face: 'night',
      tag: `도시 ${s.cities.filter(Boolean).length} / ${CITIES} · ${s.score.toLocaleString()}점`,
      title: '어느 밤부터 지킬까?',
      text: `지난번에 <b>${s.index + 1}번째 밤 · ${nights[s.index].name}</b>까지 왔습니다.`,
      ok: '이어서 지키기',
      confirm() {
        game.restore(s);
        prepare();
        if (s.morning) morning();
        else dusk();
      },
      extra: [['처음부터', first]],
    });
  }
  function prepare() {
    view.load(game);
    setup();
    hud();
  }
  function first() {
    state = 'card';
    const b = best();
    show(
      game.endless
        ? { face: 'comet', tag: b.night ? `최고 ${b.night}번째 밤 · ${b.score.toLocaleString()}점` : '끝없는 밤', title: '새벽이 오지 않는다', text: '밤마다 운석이 더 빨라지고, 다섯 밤마다 우두머리가 찾아옵니다. 도시가 모두 무너질 때까지 버티세요.' + keys, ok: '지키러 가기', confirm: dusk, extra: [homeButton] }
        : { face: 'moon', tag: '1번째 밤 · 달의 밤', title: '별이 떨어지는 열두 밤', text: `작은 행성의 <b>여섯 도시</b>로 별이 쏟아집니다. 무기는 없지만, 떨어지는 별을 붙잡아 되던질 위성이 하나 있습니다.${keys}`, ok: '지키러 가기', confirm: dusk },
    );
  }
  // The night begins.
  function dusk() {
    dawnOf = game.snapshot();
    save(false);
    sound.song(game.endless ? 5 : game.chapter);
    setup();
    resume();
    toast(`${game.index + 1}번째 밤${game.endless ? '' : ' · ' + game.night.name}`);
  }
  function again() {
    game.again(dawnOf);
    prepare();
    dusk();
  }

  // Between two nights: one gift, then whatever the ore buys. The next night is loaded already.
  function morning() {
    state = 'card';
    const next = game.index;
    show({
      tag: `${next}번째 밤을 지켰다 · 도시 ${game.living} / ${CITIES}`,
      title: '무엇을 더할까?',
      text: `<small>다음 · ${next + 1}번째 밤${game.endless ? '' : ' · ' + game.night.name}</small>${game.endless ? (game.night.boss ? `<b>${bosses[game.night.boss]}</b>이 다가옵니다.` : '운석이 조금 더 빨라집니다.') : news[next]}`,
      ok: '다음 밤으로',
      confirm: dusk,
      extra: [homeButton],
      kind: 'morning',
    });
    choices();
    shop();
  }
  function choices() {
    const box = $('#picks'), list = game.offer();
    box.replaceChildren();
    box.hidden = !list.length;
    $('#ok').disabled = !!list.length;
    list.forEach((id, i) => {
      const u = upgrades[id], b = document.createElement('button'), n = game.up(id);
      b.innerHTML = `<canvas></canvas><strong>${u.name}</strong><span>${u.text}</span><em>${'<i></i>'.repeat(n)}<i class="new"></i>${'<i class="none"></i>'.repeat(u.max - n - 1)}</em>`;
      paint(b.firstChild, art.icon(id));
      b.ariaLabel = `${u.name}. ${u.text}`;
      b.onclick = () => {
        if (early()) return;
        game.take(id);
        sound.play.choose();
        for (const o of box.children) (o.disabled = true), o.classList.toggle('taken', o === b);
        $('#ok').disabled = false;
        shop();
        hud();
        $('#ok').focus({ preventScroll: true });
      };
      box.append(b);
      if (!i) b.focus({ preventScroll: true });
    });
  }
  function shop() {
    const box = $('#shop'), p = game.prices,
      full = 1 + game.up('panel'),
      whole = game.panels.every((n) => n >= full),
      waiting = $('#ok').disabled;
    box.hidden = false;
    box.replaceChildren();
    const purse = document.createElement('div');
    purse.append(paint(document.createElement('canvas'), art.ore), ` 별돌 ${Math.floor(game.ore)}`);
    box.append(purse);
    for (const [what, label, off] of [
      ['city', `도시 다시 짓기`, game.living === CITIES],
      ['shield', '방어막 고치기', whole],
      ['more', '하나 더 고르기', waiting || !game.offer().length],
    ]) {
      const b = document.createElement('button');
      b.innerHTML = `${label}<b>${off && what !== 'more' ? '온전함' : p[what]}</b>`;
      b.disabled = off || game.ore < p[what];
      b.onclick = () => {
        if (!game.rebuild(what)) return;
        sound.play.build();
        if (what === 'more') choices();
        shop();
        hud();
        if (what !== 'more') $('#ok').disabled || $('#ok').focus({ preventScroll: true });
      };
      box.append(b);
    }
  }

  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    const known = book.filter(([k]) => game.seen[k]);
    show({
      tag: `${game.index + 1}번째 밤 · ${game.score.toLocaleString()}점`,
      title: '일시 정지',
      text: keys + `<div class="book">${book.map(([k, a, b, name, what]) => (game.seen[k] ? `<span><canvas data-rock="${a}"></canvas><canvas data-rock="${b}"></canvas><b>${name}</b> ${what}</span>` : '')).join('')}${known.length < book.length ? `<small>찾은 반응 ${known.length} / ${book.length} · 서로 다른 별을 부딪쳐 보세요</small>` : ''}</div>`,
      ok: '계속하기',
      confirm: resume,
      extra: [['이 밤 다시', game.endless ? begin : again], homeButton],
      kind: 'plain',
    });
    for (const c of card.querySelectorAll('[data-rock]')) paint(c, art.rock(c.dataset.rock, 1, 1));
  }

  function cleared() {
    const next = game.index + 1;
    if (game.endless || next < nights.length) {
      game.load(next);
      save(true);
      prepare();
      return morning();
    }
    state = 'card';
    ArcadeStorage.removeItem(SAVE + mode);
    const n = game.living, all = n === CITIES;
    ArcadePlay.award(1);
    if (all && mode === 'normal') ArcadePlay.award(2);
    sound.play.dawn();
    show({
      face: 'dawn',
      tag: all ? '여섯 도시의 새벽' : `남은 도시 ${n} / ${CITIES}`,
      title: all ? '별이 돌아간 아침' : '그래도 해는 떴다',
      text:
        (all
          ? '여왕은 잃어버린 새끼 혜성들을 찾아 헤매고 있었다. 여섯 도시가 한꺼번에 불을 밝히자, 떨어진 별들이 하나둘 떠올라 여왕의 꼬리로 돌아갔다. 위성은 처음으로 줄을 놓고 손을 흔들었다.'
          : '여왕이 물러가고 열두 밤 만에 해가 떴다. 하지만 불 꺼진 도시가 남았고, 여왕은 떠나며 자꾸 뒤를 돌아보았다. <b>여섯 도시가 모두 빛난다면</b> 무엇을 보게 될까?') +
        `<small>${game.score.toLocaleString()}점 · 최고 ${game.bestChain}연쇄 · 찾은 반응 ${Object.keys(game.seen).length} / ${book.length}</small>`,
      ok: '처음부터 다시',
      confirm: begin,
      extra: [homeButton],
      kind: 'dawn',
    });
  }
  function lost() {
    state = 'card';
    if (game.endless) {
      const old = best(), night = game.index + 1, record = night > old.night || (night === old.night && game.score > old.score);
      if (record) ArcadeStorage.setItem(BEST, JSON.stringify({ night, score: game.score }));
      return show({
        face: 'over',
        tag: record ? '최고 기록' : `최고 ${old.night}번째 밤 · ${old.score.toLocaleString()}점`,
        title: `${night}번째 밤까지`,
        text: `마지막 도시의 불이 꺼졌습니다. 방어막이 뚫린 쪽을 먼저 지키고, 별돌로 미리 고쳐 두세요.<small>${game.score.toLocaleString()}점 · 최고 ${game.bestChain}연쇄</small>`,
        ok: '다시 지키기',
        confirm: begin,
        extra: [homeButton],
      });
    }
    show({
      face: 'over',
      tag: `${game.index + 1}번째 밤 · ${game.night.name}`,
      title: '마지막 불이 꺼졌다',
      text: `${news[game.index]}<small>방어막을 고치고 도시 ${Math.max(3, dawnOf.cities.filter(Boolean).length)}곳에서 다시 시작합니다.</small>`,
      ok: '이 밤 다시 지키기',
      confirm: again,
      extra: [homeButton],
    });
  }

  function toast(text, kind = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = kind;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2000);
  }

  // ---------- events from the game ----------
  const learned = { grab: 0, throw: 0, pulse: 0 };
  function hear(name, data) {
    if (!view.game) return;
    view.hear(name, data);
    sound.play[name]?.(data, game.chain);
    if (name in learned) learned[name]++;
    if (name === 'city') {
      toast(game.living ? `도시가 무너졌다 · ${game.living}곳 남음` : '마지막 도시가 무너졌다', 'bad');
      if (touch) navigator.vibrate?.(80);
    } else if (name === 'learn') {
      const r = book.find(([k]) => k === data);
      toast(`${r[3]}! ${r[4]}`, 'gold');
    } else if (name === 'boss') {
      toast(`${bosses[data]} 등장`, 'bad');
      if (!game.endless) sound.song(4);
    } else if (name === 'wave' && game.wave > 0) toast(game.wave + 1 === game.night.waves.length && !game.night.boss ? '마지막 물결' : '다음 물결');
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      $('#hint').hidden = true;
      if (name === 'clear') {
        for (const b of game.rocks) view.hear('fade', b);
        game.rocks = [];
        game.held = [];
        toast(`${game.index + 1}번째 밤을 지켰다!`, 'gold');
        if (game.index === 0) ArcadePlay.award(0);
      }
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  paint($('#ore canvas'), art.ore);
  for (let i = 0; i < CITIES; i++) $('#towns').append(document.createElement('canvas'));
  function setup() {
    for (const k in small) delete small[k];
    $('#score').hidden = !game.endless;
    if (game.endless) $('#score small').textContent = best().score ? `최고 ${best().score.toLocaleString()}` : '점';
    $('#night span').textContent = game.endless ? game.night.name : `${game.index + 1} / ${nights.length} · ${game.night.name}`;
  }
  function hud() {
    const g = game;
    if (set('towns', g.cities.join())) {
      [...$('#towns').children].forEach((c, i) => (paint(c, g.cities[i] ? art.cities[i] : art.ruin), c.classList.toggle('gone', !g.cities[i])));
      $('#towns').ariaLabel = `남은 도시 ${g.living}`;
    }
    if (set('ore', Math.floor(g.ore))) {
      $('#ore b').textContent = small.ore;
      $('#ore').ariaLabel = `별돌 ${small.ore}`;
    }
    const foe = g.boss && g.boss.hp > 0;
    if (set('foe', !!foe)) ($('#foe').hidden = !foe), ($('#night').hidden = foe);
    if (foe) {
      const both = g.ships.filter((s) => s.boss);
      if (set('name', g.boss.kind)) $('#foe small').textContent = bosses[g.boss.kind];
      const hp = both.reduce((n, s) => n + s.hp, 0) / (g.boss.max * (g.boss.kind === 'twins' ? 2 : 1));
      if (set('hp', hp)) $('#foe i').style.setProperty('--fill', hp);
    } else if (set('bar', g.progress.toFixed(2))) $('#night i').style.setProperty('--fill', small.bar);
    if (g.endless && set('score', g.score)) $('#score b').textContent = g.score.toLocaleString();
    if (set('chain', g.chain)) {
      const el = $('#chain');
      el.hidden = g.chain < 3;
      if (g.chain >= 3) {
        el.firstChild.textContent = g.chain;
        el.style.setProperty('--heat', Math.min(1, g.chain / 16));
        // Restart the little jump of the number
        el.classList.remove('hop');
        void el.offsetWidth;
        el.classList.add('hop');
      }
    }
    const power = Math.floor(g.energy);
    if (set('power', power)) {
      $('#pulse').style.setProperty('--fill', power / 100);
      if (set('ready', power >= 100)) {
        $('#pulse').classList.toggle('ready', small.ready);
        if (small.ready && state === 'play') sound.play.ready();
      }
      $('#pulse').ariaLabel = `중력파 ${power}%`;
    }
    $('#danger').style.opacity = state === 'play' && g.living <= 2 ? 0.5 + (calm ? 0 : Math.sin(g.t * 4) * 0.2) : 0;
    if (g.energy >= 100 && !learned.pulse) nudge -= 1 / 60;
    let hint = '';
    if (g.index === 0 && g.t > 1.5) {
      if (!learned.grab) hint = touch ? '떨어지는 운석 가까이를 <b>누르고 계세요</b>' : '떨어지는 운석 가까이를 <b>누르고 계세요</b> · 키보드는 ← → 와 SPACE';
      else if (g.held.length && learned.throw < 2) hint = '다른 운석을 겨누고 <b>놓으세요</b> · 오래 돌릴수록 세집니다';
    }
    if (!hint && g.energy >= 100 && !learned.pulse && g.t > 8 && nudge > 0) hint = touch ? '<b>중력파</b>가 가득 찼습니다. 위험할 때 누르세요' : '중력파가 가득 찼습니다. 위험할 때 <b>E</b>를 누르세요';
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  let grip = null, // finger or key that holds the rope
    gripAt = 0,
    slack = 0; // a tap too short to catch anything still tries for a moment
  const ways = new Map();
  function take(id, byKeys) {
    if (state !== 'play') return;
    if (grip !== null && grip !== id) return;
    grip = id;
    gripAt = performance.now();
    slack = 0;
    game.grab(byKeys);
  }
  function loose(id) {
    if (grip !== id) return;
    grip = null;
    if (state !== 'play') return;
    if (!game.held.length && performance.now() - gripAt < 200) slack = performance.now() + 220;
    else game.release();
  }
  function letGo() {
    grip = null;
    slack = 0;
    ways.clear();
    if (!game) return;
    game.swing(0);
    game.holding = false;
    // Whatever hung on the rope falls again.
    for (const b of game.held) b.held = false;
    game.held = [];
  }
  const swing = () => state === 'play' && game.swing([...ways.values()].pop() || 0);
  const pulse = () => state === 'play' && game.pulse();
  const turns = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 },
    aims = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 };

  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat) return e.preventDefault();
      if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) return confirm();
      const picks = [...$('#picks').children];
      if (/^Digit[123]$/.test(e.code) && !$('#picks').hidden) return picks[+e.code[5] - 1]?.click();
      if (e.code.startsWith('Arrow')) {
        const list = [...card.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent),
          i = list.indexOf(document.activeElement);
        e.preventDefault();
        list[(i + (/Left|Up/.test(e.code) ? -1 : 1) + list.length) % list.length]?.focus();
      } else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) {
        e.preventDefault();
        confirm();
      }
      return;
    }
    if (e.code in turns || e.code in aims || e.code === 'Space') e.preventDefault();
    if (e.repeat || state !== 'play') return;
    if (e.code in turns) ways.set(e.code, turns[e.code]), swing();
    else if (e.code in aims) game.keys ? game.cycle(aims[e.code]) : (game.keys = true);
    else if (e.code === 'Space') take('Space', true);
    else if (e.code === 'KeyE' || e.code === 'KeyQ') pulse();
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => {
    if (ways.delete(e.code)) swing();
    if (e.code === 'Space') loose('Space');
  });
  addEventListener('blur', () => (pause(), letGo()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  const aim = (e) => {
    const p = view.toWorld(e.clientX, e.clientY);
    game.aimAt(p.x, p.y);
  };
  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('button')) return;
    e.preventDefault();
    if (e.button === 2) return pulse();
    if (e.button || (grip !== null && grip !== e.pointerId)) return;
    aim(e);
    take(e.pointerId, false);
  });
  addEventListener('pointermove', (e) => {
    if (state !== 'play' || !card.hidden) return;
    // A resting mouse must not take over from the keys, nor a second finger from the first.
    if (grip === null ? e.pointerType !== 'mouse' || (!e.movementX && !e.movementY) : grip !== e.pointerId) return;
    aim(e);
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => loose(e.pointerId));
  $('#pulse').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!e.button) pulse();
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
    // Long chains and falling bosses are worth a slower look.
    const pace = game.slow > 0 && !calm ? 0.4 : 1;
    if (state === 'play') {
      left += dt * pace;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP);
        if (slack && (game.held.length || now > slack)) (slack = 0), game.release();
      }
      sound.tick(game.chain);
      hud();
    }
    if (state !== 'card') view.draw(dt * pace);
    if (state === 'ending' && now - since > 1700) (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);
  addEventListener('resize', () => game && view.game && state !== 'menu' && view.draw(0));

  // For automated checks in the browser.
  window.defenseDebug = { get game() { return game; }, get state() { return state; }, view, resume, dusk, prepare, load(n, ups = {}) { Object.assign(game.ups, ups); game.load(n); prepare(); dusk(); } };
})();
