'use strict';
(() => {
  const { Match, mallets, shots, COST, L } = window.Hockey;
  const { Mind, brain, levels } = window.HockeyMind;
  const { rivals, tables } = window.HockeyLeague;
  const art = window.HockeyArt,
    sound = window.HockeySound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.HockeyView($('#view'), calm);
  const root = document.body.classList;
  root.toggle('touch', touch);

  let state = 'menu', // menu, card, ready, play, pause, ending
    mode = 'normal',
    game = null,
    minds = [],
    match = null, // { kind: league | quick | duo, index, … } so that it can be played again
    since = 0,
    lastTime = 0,
    slow = 0,
    tick = 0;

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (mode = b.dataset.mode);
  const leave = (next) => () => {
    intro.classList.remove('active');
    sound.wake();
    sound.song('menu');
    next();
  };
  $('#solo').onclick = leave(choose);
  $('#versus').onclick = leave(() => gather('duo'));

  // ---------- what is kept ----------
  const keep = (key, value) => ArcadeStorage.setItem('hockey_' + key, JSON.stringify(value));
  const kept = (key, start) => {
    try {
      return { ...start, ...JSON.parse(ArcadeStorage.getItem('hockey_' + key)) };
    } catch {
      return start;
    }
  };
  // next: rivals beaten so far. respect: one bit for each rival whose shot was stolen in a won match.
  const saved = () => {
    const s = kept('league_' + mode, { next: 0, respect: 0, losses: 0, done: 0 });
    s.next = Math.min(rivals.length, Math.max(0, s.next | 0));
    return s;
  };
  const bits = (n) => n.toString(2).replaceAll('0', '').length;
  const gear = kept('gear', { mallet: 'blue', shot: 'curve', table: 'plain', level: 1, m0: 'blue', s0: 'curve', m1: 'blue', s1: 'heavy' });
  const learned = kept('learned', {});
  // Gifts stay with the player whatever the difficulty.
  function owned() {
    const most = Math.max(...['easy', 'normal', 'hard'].map((m) => kept('league_' + m, { next: 0 }).next)),
      gifts = rivals.slice(0, most).map((r) => r.gift || {});
    return { mallets: ['blue', ...gifts.map((g) => g.mallet).filter(Boolean)], shots: ['curve', 'heavy', ...gifts.map((g) => g.shot).filter(Boolean)] };
  }

  // ---------- cards ----------
  const card = $('#card');
  let onConfirm;
  const paint = (canvas, sprite) => {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(sprite.canvas, 0, 0);
  };
  function show({ face, tag, title, text = '', tone = '#4adfff', ok, confirm, extra, kind = '', parts = [] }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) paint($('#face'), face);
    card.style.setProperty('--tone', tone);
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#text').append(...parts);
    $('#ok').textContent = ok;
    onConfirm = confirm;
    $('#more').replaceChildren(
      ...(extra || []).map(([label, action]) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = action;
        return b;
      }),
    );
    card.hidden = false;
    card.scrollTop = 0;
    for (const id of ['#toast', '#hint', '#banner', '#rally']) $(id).hidden = true;
    root.remove('playing');
    release();
    $('#ok').focus({ preventScroll: true });
    // A key still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  function confirm() {
    if (performance.now() - since < 450) return;
    onConfirm();
  }
  $('#ok').onclick = confirm;
  const homeButton = ['메인 화면', home];
  function home() {
    card.hidden = true;
    state = 'menu';
    game = match = null;
    root.remove('playing', 'duo');
    sound.quiet();
    intro.classList.add('active');
  }
  const el = (tag, className, html = '') => Object.assign(document.createElement(tag), { className, innerHTML: html });
  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  // A row of buttons of which one is chosen. items: [id, label, picture, dot, disabled]
  function pick(items, now, choose) {
    const row = el('div', 'pick');
    for (const [id, label, picture, dot, off] of items) {
      const b = el('button', '');
      if (picture) {
        const c = document.createElement('canvas');
        c.width = c.height = 52;
        c.getContext('2d').drawImage(picture.canvas, Math.round((52 - picture.w) / 2), Math.round((52 - picture.h) / 2));
        b.append(c);
      }
      if (dot) b.append(el('i', '')), b.style.setProperty('--dot', dot);
      b.append(label);
      b.disabled = !!off;
      b.setAttribute('aria-pressed', id === now);
      b.onclick = () => {
        for (const o of row.children) o.setAttribute('aria-pressed', o === b);
        sound.play.pick();
        choose(id);
      };
      row.append(b);
    }
    return row;
  }
  // Mallet and shot. keys: where the choice is kept in `gear`
  function outfit(mk, sk, have, tone = '#2f9cff', title = '') {
    if (!have.mallets.includes(gear[mk])) gear[mk] = 'blue';
    if (!have.shots.includes(gear[sk])) gear[sk] = 'curve';
    const box = el('div', ''),
      about1 = el('p', 'about', shots[gear[sk]].about),
      about2 = el('p', 'about', mallets[gear[mk]].about);
    const lock = (list) => (id) => !list.includes(id);
    box.append(
      el('p', 'label', title + '색을 입힌 샷'),
      pick(Object.keys(shots).map((id) => [id, lock(have.shots)(id) ? '?' : shots[id].name, null, lock(have.shots)(id) ? '#3a3f70' : shots[id].color, lock(have.shots)(id)]), gear[sk], (id) => {
        gear[sk] = id;
        about1.textContent = shots[id].about;
        keep('gear', gear);
      }),
      about1,
      el('p', 'label', title + '말렛'),
      pick(Object.keys(mallets).filter((id) => !lock(have.mallets)(id)).map((id) => [id, mallets[id].name.replace(' 말렛', ''), art.mallet(mallets[id].r, tone)]), gear[mk], (id) => {
        gear[mk] = id;
        about2.textContent = mallets[id].about;
        keep('gear', gear);
      }),
      about2,
    );
    return box;
  }
  const everything = { mallets: Object.keys(mallets), shots: Object.keys(shots) };

  function choose() {
    state = 'card';
    match = null;
    backdrop();
    const s = saved();
    show({
      face: art.card('dawn', 1, '#4adfff'),
      tag: '혼자 하기',
      title: '어떤 경기를 할까요?',
      text: '열 명의 상대를 이기고 도시의 불빛을 되찾거나, 원하는 판에서 가볍게 한 경기를 치르세요.' + (s.next ? `<small>되찾은 불빛 ${s.next} / ${rivals.length} · 인정 ${bits(s.respect)} / ${rivals.length - 1}</small>` : ''),
      ok: '불빛 리그',
      confirm: () => (s.next ? ladder() : story()),
      extra: [['빠른 경기', () => gather('quick')], homeButton],
    });
  }
  // Something alive behind the cards
  function backdrop(table = tables.plain, tone = '#ff3d9a') {
    game = new Match({ sides: [{ mallet: 'blue', shot: 'curve' }, { mallet: 'blue', shot: 'heavy' }], table, to: 99 });
    game.hide = [true, true];
    minds = [0, 1].map((i) => new Mind(game, i, brain(0.45)));
    root.remove('duo');
    view.load(game, ['#2f9cff', tone]);
    $('#board').hidden = true;
  }

  // ---------- league ----------
  function story() {
    state = 'card';
    show({
      face: art.city(0),
      tag: '불빛 리그',
      title: '불 꺼진 도시',
      text: '도시의 불빛 열 개는 지하 경기장에서 가장 하키를 잘하는 이들이 나눠 가집니다. 삼 년째 챔피언인 <b>제로</b>는 불을 한 번도 켜 주지 않았습니다.<br>새벽은 할머니가 남긴 <b>푸른 말렛</b>을 들고 계단을 내려갑니다.',
      ok: '내려가기',
      confirm: () => brief(0),
      extra: [homeButton],
    });
  }
  function ladder() {
    state = 'card';
    backdrop();
    const s = saved(),
      next = Math.min(s.next, rivals.length - 1),
      all = bits(s.respect);
    const grid = pick(rivals.map((r, i) => [i, '', null, null, i > s.next]), next, brief);
    grid.classList.add('rivals');
    [...grid.children].forEach((b, i) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      if (i > s.next) x.filter = 'brightness(0.25)';
      x.drawImage(art.face(rivals[i].id, i < s.next ? 1 : 0).canvas, 0, 0);
      b.append(c);
      b.ariaLabel = i > s.next ? '아직 만나지 못한 상대' : rivals[i].name;
      b.classList.toggle('won', i < s.next);
      if (s.respect & (1 << i)) {
        const m = el('canvas', 'medal');
        m.width = m.height = 15;
        paint(m, art.medal);
        b.append(m);
      }
    });
    show({
      face: art.city(s.next),
      tag: `되찾은 불빛 ${s.next} / ${rivals.length}`,
      title: '불빛 리그',
      text: `상대의 색 든 샷을 <b>빼앗고 이기면</b> 인정 배지를 받습니다. ${all >= rivals.length - 1 ? '배지를 모두 모았습니다. 제로가 달라 보입니다.' : `모은 배지 ${all} / ${rivals.length - 1}`}`,
      parts: [grid],
      ok: s.next >= rivals.length ? '제로와 다시' : `${rivals[next].name}${s.next ? ' 만나기' : ''}`,
      confirm: () => brief(next),
      extra: [homeButton],
    });
  }
  function brief(i) {
    state = 'card';
    const r = rivals[i];
    backdrop(r.phases ? r.phases[0].table : r.table, r.tone);
    sound.play.talk(i);
    show({
      face: art.card(r.id, 0, r.tone),
      tag: `${r.place} · 먼저 ${r.to}점`,
      title: r.name,
      tone: r.tone,
      text: `“${r.hello}”<small>${r.trait}</small>`,
      parts: [outfit('mallet', 'shot', owned())],
      ok: '경기 시작',
      confirm: () => begin({ kind: 'league', index: i }),
      extra: [['상대 목록', saved().next ? ladder : story], homeButton],
    });
  }

  // ---------- quick match and two players ----------
  const names = { plain: '기본 판', pins: '범퍼', ice: '얼음', gate: '움직이는 골', dark: '어둠', snail: '끈끈이와 벽', twins: '퍽 두 개', door: '차원문', comet: '중력' };
  function gather(kind) {
    state = 'card';
    backdrop(tables[gear.table]);
    const boards = pick(Object.keys(names).map((id) => [id, names[id]]), gear.table, (id) => {
      gear.table = id;
      keep('gear', gear);
      backdrop(tables[id]);
    });
    if (kind === 'quick')
      return show({
        face: art.card('dawn', 0, '#ff3d9a'),
        tag: '빠른 경기 · 먼저 7점',
        title: '누구와 칠까요?',
        parts: [
          el('p', 'label', '상대'),
          pick(levels.map((l, i) => [i, l[0]]), gear.level, (i) => {
            gear.level = i;
            keep('gear', gear);
          }),
          el('p', 'label', '경기대'),
          boards,
          outfit('mallet', 'shot', owned()),
        ],
        ok: '경기 시작',
        confirm: () => begin({ kind }),
        extra: [['뒤로', choose], homeButton],
      });
    const pair = el('div', 'pair');
    pair.append(outfit('m0', 's0', everything, '#2f9cff', '1P '), outfit('m1', 's1', everything, '#ff3d9a', '2P '));
    show({
      tag: '2P 대전 · 먼저 7점',
      title: '마주 서서 한 판',
      text: touch ? '화면을 반씩 나눠 씁니다. <b>한 손가락으로 말렛</b>을 끌고, <b>다른 손가락을 대면</b> 퍽을 붙잡습니다.' : key('1P', 'WASD · Space 잡기 (마우스도 됩니다)') + key('2P', '방향키 · Enter 잡기'),
      parts: [el('p', 'label', '경기대'), boards, pair],
      ok: '경기 시작',
      confirm: () => begin({ kind }),
      extra: [homeButton],
      kind: 'plain',
    });
  }

  // ---------- a match ----------
  const ease = { easy: -0.24, normal: -0.04, hard: 0.16 };
  function begin(m) {
    match = m;
    const duo = m.kind === 'duo',
      r = (m.rival = m.kind === 'league' ? rivals[m.index] : null);
    const tone = r ? r.tone : '#ff3d9a';
    // Each defeat tires the rival a little.
    const tired = r && m.index === saved().next ? Math.min(3, saved().losses) * 0.06 : 0;
    const sides = [
      { mallet: duo ? gear.m0 : gear.mallet, shot: duo ? gear.s0 : gear.shot },
      duo ? { mallet: gear.m1, shot: gear.s1 } : r ? { mallet: r.mallet, shot: r.shot } : { mallet: 'blue', shot: Object.keys(shots)[Math.floor(Math.random() * 4)] },
    ];
    game = new Match({ sides, table: r ? r.table : tables[gear.table], phases: r?.phases || null, to: r ? r.to : 7, emit: hear });
    game.hide = [false, !duo];
    minds = duo ? [] : [new Mind(game, 1, r ? brain(r.s + ease[mode] - tired, r.style) : brain(levels[gear.level][1]))];
    for (const q of game.pucks) q.wait += 0.9;
    root.toggle('duo', duo);
    root.add('playing');
    view.load(game, ['#2f9cff', tone]);
    document.documentElement.style.setProperty('--rival', art.mix(tone, '#ffffff', 0.15));
    m.names = duo ? ['1P', '2P'] : ['새벽', r ? r.name : levels[gear.level][0]];
    m.faces = duo ? null : ['dawn', r ? r.id : ['mochi', 'pengu', 'snail', 'comet'][gear.level]];
    m.moods = [0, 0];
    m.calm = [0, 0];
    m.moved = 0;
    m.told = false;
    $('#board').hidden = false;
    for (const k in small) delete small[k];
    layout();
    hud();
    sound.song(r ? r.song : gear.table === 'dark' ? 'night' : 'quick');
    card.hidden = true;
    document.activeElement?.blur();
    release();
    state = 'ready';
    since = performance.now();
    lastTime = slow = 0;
    banner(r ? `${r.name} · 먼저 ${r.to}점` : `${names[gear.table]} · 먼저 7점`, '준비');
    sound.play.count(1);
  }
  function layout() {
    const tall = innerHeight > innerWidth,
      low = innerHeight < 480,
      duo = match?.kind === 'duo';
    view.room = touch ? (tall ? (duo ? { top: 62, bottom: 62, side: 0 } : { top: 62, bottom: 96, side: 0 }) : { top: low ? 46 : 78, bottom: 4, side: 100 }) : { top: tall ? 62 : low ? 46 : 88, bottom: low ? 6 : 46, side: 0 };
    game && (game.paintScore = duo && touch && tall);
  }
  addEventListener('resize', layout);

  function finish() {
    const m = match,
      won = game.over === 0,
      r = m.rival;
    state = 'card';
    const [a, b] = game.score,
      facts = `<small>가장 긴 랠리 ${game.best}번 · 뺏기 ${game.steals[0]}번 · 색 든 샷 ${game.loaded[0]}번</small>`,
      again = () => begin(m);
    if (m.kind !== 'league') {
      const duo = m.kind === 'duo';
      sound.play[won || duo ? 'won' : 'lost']();
      return show({
        face: duo ? null : art.card(won ? 'dawn' : m.faces[1], 1, won ? '#4adfff' : '#ff3d9a'),
        tag: `${a} : ${b}`,
        title: duo ? `${m.names[game.over]} 승리` : won ? '이겼습니다' : '아깝게 졌습니다',
        tone: game.over ? '#ff7ab8' : '#4adfff',
        text: duo ? `가장 긴 랠리는 ${game.best}번이었습니다.<small>뺏기 1P ${game.steals[0]}번 · 2P ${game.steals[1]}번</small>` : (won ? '더 센 상대나 다른 판도 골라 보세요.' : '색 든 샷은 막기만 해도 됩니다. 익숙해지면 닿는 순간에 눌러 빼앗아 보세요.') + facts,
        ok: '한 판 더',
        confirm: again,
        extra: [['바꾸기', () => gather(m.kind)], homeButton],
        kind: duo ? 'plain' : '',
      });
    }
    if (!won) {
      sound.play.lost();
      return show({
        face: art.card(r.id, 1, r.tone),
        tag: `${r.name} · ${a} : ${b}`,
        title: '이번에는 졌습니다',
        tone: r.tone,
        text: `“${r.win}”${facts}` + (saved().losses > 1 ? '<small>상대도 조금 지쳐 보입니다.</small>' : ''),
        ok: '다시 하기',
        confirm: again,
        extra: [['장비 바꾸기', () => brief(m.index)], ['상대 목록', ladder]],
      });
    }
    if (m.index === rivals.length - 1) return ending(facts);
    sound.play.won();
    const g = r.gift,
      s = saved();
    const news = (g?.mallet ? `새 말렛: <b>${mallets[g.mallet].name}</b>. ${mallets[g.mallet].about}.` : g?.shot ? `새 샷: <b>${shots[g.shot].name}</b>. ${shots[g.shot].about}.` : '') || '';
    show({
      face: art.card(r.id, game.steals[0] ? 1 : 2, r.tone),
      tag: `${r.name} · ${a} : ${b} · 불빛 ${s.next} / ${rivals.length}`,
      title: m.first ? '불빛을 되찾았다' : '또 이겼다',
      tone: '#ffe14a',
      text: `“${game.steals[0] ? r.respect : r.lose}”` + (m.first && news ? `<br>${news}` : '') + (game.steals[0] ? '<small>인정 배지를 받았습니다.</small>' : '<small>상대의 색 든 샷을 빼앗고 이기면 인정 배지를 받습니다.</small>') + facts,
      ok: '다음 상대',
      confirm: () => brief(Math.min(rivals.length - 1, m.index + 1)),
      extra: [['상대 목록', ladder], homeButton],
    });
  }
  function ending(facts) {
    const all = bits(saved().respect & 511) >= 9;
    sound.quiet();
    sound.play.home();
    if (all)
      return show({
        face: art.friends(),
        tag: '진짜 결말',
        title: '한 판 더',
        text: `제로의 눈이 푸른빛으로 바뀌었습니다. “그 되받아치기. 만든 이와 같다.” 제로는 할머니가 혼자 하키를 치다 만든 연습 상대였습니다. 불빛을 쥐고 있으면 누군가 다시 치러 올 줄 알았던 것입니다.<br>도시에 불이 켜진 밤, 둘은 점수를 세지 않고 오래 쳤습니다.${facts}`,
        ok: '상대 목록',
        confirm: ladder,
        extra: [homeButton],
        kind: 'dawn',
      });
    show({
      face: art.city(10),
      tag: '리그 우승',
      title: '도시에 불이 켜졌다',
      text: `제로는 불빛 열 개를 모두 돌려주고 경기대 앞에 그대로 서 있었습니다. 누군가를 기다리는 것 같았습니다.${facts}<small>인정 배지 ${bits(saved().respect & 511)} / 9. 모두 모으고 다시 이기면 제로의 이야기를 들을 수 있습니다.</small>`,
      ok: '상대 목록',
      confirm: ladder,
      extra: [homeButton],
      kind: 'dawn',
    });
  }
  // Saved as soon as it is decided, so closing the page on the next card loses nothing.
  function record() {
    if (match.kind !== 'league') return;
    const s = saved(),
      i = match.index;
    if (game.over === 0) {
      match.first = i === s.next;
      if (match.first) (s.next = i + 1), (s.losses = 0);
      if (game.steals[0]) s.respect |= 1 << i;
      keep('league_' + mode, s);
      ArcadePlay.award(0);
      if (i === rivals.length - 1) {
        ArcadePlay.award(1);
        if (bits(s.respect & 511) >= 9) ArcadePlay.award(2);
      }
    } else if (i === s.next) {
      s.losses++;
      keep('league_' + mode, s);
    }
  }

  function pause() {
    if (state !== 'play' && state !== 'ready') return;
    state = 'pause';
    sound.quiet();
    const duo = match.kind === 'duo';
    show({
      tag: `${match.names.join(' 대 ')} · ${game.score.join(' : ')}`,
      title: '일시 정지',
      text: duo
        ? touch
          ? key('끌기', '말렛 움직이기') + key('다른 손가락', '닿을 때 대면 붙잡기 · 떼면 샷')
          : key('1P', 'WASD · Space 잡기') + key('2P', '방향키 · Enter 잡기')
        : key(touch ? '끌기' : '마우스 · WASD', '말렛 움직이기') + key(touch ? '잡기' : '누르기 · Space', '퍽이 닿을 때 붙잡기 · 놓으면 샷') + key(touch ? '잡기' : '누르기 · Space', '색 든 샷이 닿는 순간 누르면 빼앗기'),
      ok: '계속하기',
      confirm: resume,
      extra: [['다시 시작', () => begin(match)], match.kind === 'league' ? ['상대 목록', ladder] : ['바꾸기', () => gather(match.kind)], homeButton],
      kind: 'plain',
    });
  }
  function resume() {
    card.hidden = true;
    document.activeElement?.blur();
    root.add('playing');
    state = 'play';
    lastTime = 0;
    delete small.hint;
    delete small.rally;
  }
  $('#pause').onclick = pause;

  let toastTimer, bannerTimer;
  function toast(face, text) {
    const t = $('#toast');
    paint(t.querySelector('canvas'), art.face(face, 1));
    t.querySelector('span').textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2600);
  }
  function banner(small, big, tone = '#ffffff', time = 0) {
    const b = $('#banner');
    b.querySelector('small').textContent = small;
    b.querySelector('b').textContent = big;
    b.style.setProperty('--tone', tone);
    b.hidden = false;
    clearTimeout(bannerTimer);
    if (time) bannerTimer = setTimeout(() => (b.hidden = true), time);
  }

  // ---------- events from the game ----------
  function hear(name, d) {
    if (!match || game === null) return;
    view.hear(name, d);
    sound.play[name]?.(d);
    const mine = d?.i === 0 || d?.s?.i === 0;
    if (mine && ['catch', 'shoot', 'steal'].includes(name) && !learned[name]) (learned[name] = 1), keep('learned', learned);
    if (mine && touch && ['shoot', 'steal', 'block'].includes(name)) navigator.vibrate?.(name === 'steal' ? 40 : 18);
    if (name === 'steal' && mine && match.rival && !match.told && match.index < 9) {
      match.told = true;
      toast(match.rival.id, `“${match.rival.respect}”`);
    }
    if (name === 'phase') {
      const n = game.phases.indexOf(d) + 1;
      setTimeout(() => game && state === 'play' && banner(`제로 ${n}단계`, d.name, match.rival.tone, 1800), 900);
    }
    if (name === 'goal') {
      const last = game.over !== null;
      match.moods = d.by ? [2, 1] : [1, 2];
      match.calm = [game.t + 2, game.t + 2];
      slow = calm ? 0 : last ? 0.9 : 0.35;
      const how = d.stolen ? '뺏은 샷으로' : d.load ? shots[d.load].name : d.rally > 11 ? `${d.rally}번 이은 랠리` : '';
      banner(how || `${match.names[d.by]} 득점`, last ? '경기 끝!' : '골!', d.by ? match.rival?.tone || '#ff3d9a' : '#4adfff', last ? 0 : 1100);
      if (last) {
        record();
        state = 'ending';
        since = performance.now();
      }
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  const boxes = [...document.querySelectorAll('.side')];
  function hud() {
    const g = game,
      m = match;
    if (set('score', g.score.join())) $('#score').innerHTML = `<em>${g.score[0]}</em><small>:</small><em>${g.score[1]}</em>`;
    g.sides.forEach((s, i) => {
      const box = boxes[i],
        cost = COST * s.kind.cost;
      const mood = g.t < m.calm[i] ? m.moods[i] : 0;
      if (set('face' + i, m.names[i] + mood)) {
        box.querySelector('p').textContent = m.names[i];
        const c = box.querySelector('canvas');
        if (m.faces) paint(c, art.face(m.faces[i], mood));
        else {
          const x = c.getContext('2d'),
            p = art.mallet(s.r, i ? '#ff3d9a' : '#2f9cff');
          x.clearRect(0, 0, 64, 64);
          x.drawImage(p.canvas, Math.round(32 - p.w / 2), Math.round(32 - p.h / 2));
        }
        box.style.setProperty('--shot', shots[s.shot].color);
        box.style.setProperty('--mark', cost);
      }
      if (set('power' + i, Math.round(s.energy))) {
        const bar = box.querySelector('i');
        bar.style.setProperty('--fill', s.energy / 100);
        bar.classList.toggle('full', s.energy >= cost);
      }
    });
    const n = g.rally >= 6 ? g.rally : 0;
    if (set('rally', n)) {
      $('#rally').hidden = !n;
      $('#rally').textContent = `랠리 ${n}` + (g.heat > 0.55 ? ' · 뜨거운 퍽!' : '');
    }
    // The first matches teach by naming the control when it is needed.
    let hint = '';
    const me = g.sides[0],
      grab = touch ? '잡기' : '누르기 · SPACE';
    if (m.kind !== 'duo' && (m.kind === 'quick' || m.index < 3)) {
      m.moved += Math.hypot(me.vx, me.vy) > 40 ? 1 : 0;
      const danger = g.pucks.some((q) => q.load?.by === 1 && !q.decoy);
      if (!learned.shoot && me.grip) hint = me.energy < COST && me.charge < 1 ? key('기운', '랠리를 이으면 기운이 차오릅니다') : me.charge < 1 ? key(grab, '그대로 누르고 기다리세요') : key(grab, '지금 놓으세요! 점선이 날아갈 길입니다');
      else if (!learned.shoot && m.moved < 60) hint = key(touch ? '끌기' : '마우스 · WASD', '말렛을 움직여 퍽을 치세요');
      else if (!learned.catch) hint = key(grab, '퍽이 닿을 때 누르고 있으면 붙잡습니다');
      else if (!learned.steal && danger) hint = key(grab, '색 든 샷이 닿는 순간 누르면 빼앗습니다');
    }
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- keyboard ----------
  const down = new Set(),
    fresh = new Set(); // pressed since the last frame, so that a very quick tap still counts
  const maps = [
    { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', act: ['Space'] },
    { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', act: ['Enter', 'NumpadEnter'] },
  ];
  const known = new Set(maps.flatMap((m) => Object.values(m).flat()));
  const steer = new Set(maps.flatMap((m) => [m.left, m.right, m.up, m.down]));
  // What fingers and the mouse ask for, by side
  const hands = [0, 1].map(() => ({ aim: null, act: 0, tap: false }));
  function read() {
    const duo = match.kind === 'duo';
    for (const s of game.sides) {
      if (s.i === 1 && !duo) continue;
      const mine = duo ? [maps[s.i]] : maps,
        on = (k) => mine.some((m) => [m[k]].flat().some((c) => down.has(c) || fresh.has(c))),
        h = hands[s.i];
      const sx = (on('right') ? 1 : 0) - (on('left') ? 1 : 0),
        sy = (on('down') ? 1 : 0) - (on('up') ? 1 : 0);
      if (sx || sy) h.aim = null;
      s.in.aim = h.aim;
      s.in.dir = view.tall ? { x: -sy, y: sx } : { x: sx, y: sy };
      s.in.act = on('act') || h.act > 0 || h.tap;
      h.tap = false;
    }
    fresh.clear();
  }
  function release() {
    down.clear();
    fresh.clear();
    fingers.clear();
    for (const h of hands) Object.assign(h, { aim: null, act: 0, tap: false });
    for (const b of document.querySelectorAll('#touch button')) b.classList.remove('held');
  }
  const live = () => state === 'play' || state === 'ready';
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
    if (known.has(e.code)) {
      e.preventDefault();
      if (e.repeat) return;
      down.add(e.code);
      fresh.add(e.code);
    } else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => down.delete(e.code));

  // ---------- mouse and fingers ----------
  const fingers = new Map(); // pointer id: { side, dx, dy } holding a mallet, or { side, act }
  function place(side, e) {
    const p = view.from(e.clientX, e.clientY),
      f = fingers.get(e.pointerId);
    hands[side].aim = { x: p.x + (f?.dx || 0), y: p.y + (f?.dy || 0) };
  }
  const press = (side) => (hands[side].act++, (hands[side].tap = true));
  $('#stage').addEventListener('pointerdown', (e) => {
    if (!live() || e.target.closest('button')) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      fingers.set(e.pointerId, { side: 0, act: true });
      place(0, e);
      return press(0);
    }
    const p = view.from(e.clientX, e.clientY),
      side = match.kind === 'duo' && p.x > L / 2 ? 1 : 0,
      s = game.sides[side];
    if ([...fingers.values()].some((f) => f.side === side && !f.act)) {
      fingers.set(e.pointerId, { side, act: true });
      return press(side);
    }
    // Picked up near the mallet it stays where it was under the finger; elsewhere it goes just ahead of it.
    const close = Math.hypot(s.x - p.x, s.y - p.y) < 58;
    fingers.set(e.pointerId, { side, dx: close ? s.x - p.x : side ? -22 : 22, dy: close ? s.y - p.y : 0 });
    place(side, e);
  });
  addEventListener('pointermove', (e) => {
    if (!live()) return;
    if (e.pointerType === 'mouse') {
      if (e.movementX || e.movementY) place(0, e);
      return;
    }
    const f = fingers.get(e.pointerId);
    if (f && !f.act) place(f.side, e);
  });
  const lift = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.act) hands[f.side].act = Math.max(0, hands[f.side].act - 1);
    else if (hands[f.side].aim) hands[f.side].aim = { x: game.sides[f.side].x, y: game.sides[f.side].y };
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  for (const b of document.querySelectorAll('#touch button')) {
    const side = () => (match?.kind === 'duo' && b.dataset.corner === 'right' ? 1 : 0);
    b.onpointerdown = (e) => {
      if (!live()) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { side: side(), act: true });
      press(side());
      b.classList.add('held');
    };
    b.onpointerup = b.onpointercancel = () => b.classList.remove('held');
  }
  addEventListener('blur', () => (release(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  function run(dt) {
    tick += dt;
    while (tick >= 1 / 60) {
      tick -= 1 / 60;
      if (game.stop <= 0) for (const m of minds) m.think(1 / 60);
    }
    game.update(dt);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const real = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
    lastTime = now;
    if (state === 'pause') return;
    let dt = real;
    if (slow > 0) (slow -= real), (dt *= 0.28);
    if (state === 'card') {
      if (match) return; // the finished table stands still
      run(dt * 0.7);
      sound.tick(0);
      return view.draw(dt * 0.7, real);
    }
    if (state === 'ready' && now - since > 1100) {
      state = 'play';
      banner('', '시작!', '#ffe14a', 600);
      sound.play.count(0);
    }
    if (state === 'ending') {
      dt *= 0.5;
      if (now - since > 1900) return finish();
    } else {
      read();
      sound.tick(Math.max(game.heat, Math.max(...game.score) >= game.to - 1 ? 0.6 : 0));
    }
    run(dt);
    if (state === 'play' || state === 'ready') hud();
    else if (state === 'ending') hud();
    view.draw(dt, real);
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.hockeyDebug = { get game() { return game; }, get state() { return state; }, get match() { return match; }, get minds() { return minds; }, set slow(v) { slow = v; }, begin, brief, ladder, view, saved };
})();
