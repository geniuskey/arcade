'use strict';
(() => {
  const { Match, FULL } = window.Volley;
  const story = window.VolleyStory,
    art = window.VolleyArt,
    sound = window.VolleySound;
  const { people, beaches, drills } = story;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);
  const view = new window.VolleyView($('#view'), calm);
  const RED = ['#e0342c', '#ffffff'],
    BLUE = ['#2050c8', '#ffffff'];
  const LAST = 7; // the final; the beach after it is hidden

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let mode = 'normal';
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (mode = b.dataset.mode);
  const leave = (next) => () => {
    intro.classList.remove('active');
    sound.wake();
    next();
  };
  $('#solo').onclick = leave(choose);
  $('#versus').onclick = leave(() => friendly(2));

  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  const hand = touch ? '치기' : 'SPACE',
    legs = touch ? '스틱' : 'A D',
    leap = touch ? '점프' : 'W';

  let game = null,
    plan = null, // what is being played: { kind: 'tour', index } or { kind: 'friendly', ... }
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    slow = 0,
    longest = 0,
    learned = {},
    toastTimer;

  // ---------- progress ----------
  const saved = () => {
    let s;
    try {
      s = JSON.parse(ArcadeStorage.getItem('volley_tour_' + mode)) || {};
    } catch {
      s = {};
    }
    const train = {};
    for (const d of drills) train[d.id] = Math.max(0, Math.min(3, s.train?.[d.id] | 0));
    return { next: Math.max(0, Math.min(beaches.length, s.next | 0)), ribbons: s.ribbons | 0, owed: Math.max(0, s.owed | 0), mate: people[s.mate]?.about ? s.mate : 'bori', train };
  };
  const save = (s) => ArcadeStorage.setItem('volley_tour_' + mode, JSON.stringify(s));
  const bits = (n) => n.toString(2).replaceAll('0', '').length;
  const all = 2 ** (LAST + 1) - 1;
  // Partners come along after certain beaches.
  const friends = (s) => ['bori', ...beaches.slice(0, s.next).flatMap((b) => b.gift || [])];
  const open = (s) => (s.ribbons === all && s.next > LAST ? LAST + 2 : LAST + 1); // beaches on the map

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ two, colors = RED, sky, mood, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = two ? kind : kind + ' plain';
    $('#face').hidden = !two;
    if (two) art.pair($('#face'), two, colors, sky || ['#3a9cf0', '#a8e4ff', '#f4d898'], mood);
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#ok').hidden = !ok;
    $('#ok').textContent = ok || '';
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
    $('#toast').hidden = $('#hint').hidden = $('#banner').hidden = true;
    $('#words').replaceChildren();
    release();
    if (ok) $('#ok').focus({ preventScroll: true });
    // A key still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  function confirm() {
    if (performance.now() - since < 450 || !onConfirm) return;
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
    game = null;
    sound.quiet();
    intro.classList.add('active');
  }
  // A row of buttons of which one is chosen
  function pick(list, now, choose) {
    const row = document.createElement('div');
    row.className = 'pick';
    list.forEach((label, i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.setAttribute('aria-pressed', i === now);
      b.onclick = () => {
        for (const o of row.children) o.setAttribute('aria-pressed', o === b);
        choose(i);
      };
      row.append(b);
    });
    return row;
  }
  const line = (text) => Object.assign(document.createElement('p'), { textContent: text });

  function choose() {
    state = 'card';
    backdrop();
    const s = saved();
    show({
      two: [people.dahong, people[s.mate]],
      tag: '혼자 하기',
      title: '올여름은 어디로?',
      text: '다홍은 짝과 함께 해변을 돌며 여름 대회에 나갑니다. 몸부터 풀고 싶다면 연습 경기를 고르세요.' + (s.next ? `<small>${s.next > LAST ? '대회 우승' : `${s.next + 1}번째 해변까지 열림`} · 리본 ${bits(s.ribbons)} / ${LAST + 1}</small>` : ''),
      ok: '여름 대회',
      confirm: () => (s.next ? map() : brief(0)),
      extra: [['연습 경기', () => friendly(1)], homeButton],
    });
  }
  // Something alive behind the first card
  function backdrop() {
    if (game) return;
    plan = null;
    game = new Match({ sides: [{ players: [people.dahong, people.bori], level: 0.6 }, { players: beaches[LAST].players, level: 0.6 }] });
    view.load(game, 'day', [RED, BLUE]);
    $('#score').hidden = true;
    $('#ribbon').hidden = true;
  }
  const skyOf = (b) => ({ day: ['#3a9cf0', '#a8e4ff', '#f4d898'], wind: ['#4cb0d8', '#d8f4ec', '#f0dca4'], rain: ['#46587c', '#93a5bd', '#b09a80'], dusk: ['#5a62b8', '#ffae7c', '#eab878'], fair: ['#7a5cc8', '#ff9cc4', '#f8d8a0'], moon: ['#141a48', '#4a5ca8', '#8c86b4'], stadium: ['#2f6fd8', '#8fd0ff', '#f4d08c'], sunset: ['#7a3a78', '#ff9a5c', '#e8a070'] })[b.scene];

  function map() {
    const s = saved();
    if (s.owed) return practice();
    state = 'card';
    const n = open(s),
      next = Math.min(s.next, n - 1),
      mates = friends(s);
    show({
      two: [people.dahong, people[s.mate]],
      sky: skyOf(beaches[next]),
      tag: `리본 ${bits(s.ribbons)} / ${LAST + 1}${n > LAST + 1 ? ' · 숨은 결승이 열렸습니다' : ''}`,
      title: '해변 지도',
      text: '',
      ok: `${next + 1}. ${beaches[next].name}`,
      confirm: () => brief(next),
      extra: [homeButton],
    });
    const row = pick(beaches.slice(0, n).map((_, i) => (i > LAST ? '★' : i + 1)), next, brief);
    row.classList.add('stops');
    [...row.children].forEach((b, i) => {
      b.disabled = i > s.next;
      b.ariaLabel = beaches[i].name;
      b.classList.toggle('got', !!(s.ribbons & (1 << i)));
    });
    const about = line(people[s.mate].name + ' · ' + people[s.mate].about);
    $('#text').append(row, line('짝'), pick(mates.map((id) => people[id].name), mates.indexOf(s.mate), (i) => {
      s.mate = mates[i];
      save(s);
      about.textContent = people[s.mate].name + ' · ' + people[s.mate].about;
      art.pair($('#face'), [people.dahong, people[s.mate]], RED, skyOf(beaches[next]));
    }), about);
  }
  function brief(i) {
    state = 'card';
    const b = beaches[i],
      s = saved(),
      got = s.ribbons & (1 << i);
    prepare({ kind: 'tour', index: i });
    show({
      two: b.players,
      colors: b.colors,
      sky: skyOf(b),
      mood: i > 3 && i !== 5 && i <= LAST ? 'proud' : 'smile',
      tag: i > LAST ? '숨은 결승' : `${i + 1}번째 해변 · ${b.name}`,
      title: b.team,
      text: `“${b.say}”<small style="font-size:inherit">${b.lesson}</small>${b.ribbon ? `<p class="aim ${got ? 'got' : ''}">리본 · ${b.ribbon[0]}</p>` : ''}${i ? '' : key(legs, '움직이기') + key(hand, '받기 · 올리기 · 때리기')}`,
      ok: '시작',
      confirm: begin,
      extra: [s.next ? ['해변 지도', map] : null, homeButton].filter(Boolean),
    });
  }
  function prepare(next) {
    plan = next;
    longest = 0;
    learned = {};
    const s = saved();
    let scene, colors;
    if (plan.kind === 'tour') {
      const b = beaches[plan.index],
        d = story.pairing(plan.index, { mode, mate: s.mate, train: s.train });
      game = new Match(d, hear);
      scene = b.scene;
      colors = d.sides.map((q) => q.colors);
      plan.names = ['다홍 · ' + people[s.mate].name, b.team];
      sound.song(b.song);
    } else {
      const b = beaches[plan.beach],
        two = plan.humans === 2,
        rival = beaches[plan.level === undefined ? LAST : [0, 2, 4, 6, 7][plan.level]].players,
        together = two && plan.together,
        level = two && !together ? 0.5 : story.levels[plan.level ?? 1];
      const us = [
        { ...people.dahong, human: true },
        { ...people.bori, human: together },
      ];
      const them = two && !together ? [{ ...rival[0], human: true, jump: 1.05, power: 1 }, { ...people.dodam, speed: 1, jump: 1, reach: 0, touch: 1.15, block: 0 }] : rival;
      game = new Match({ mode: 'normal', rule: b.rule, sides: [{ players: us, level: two && !together ? 0.5 : 0.55 }, { players: them, level }] }, hear);
      scene = b.scene;
      colors = [RED, two && !together ? BLUE : beaches[plan.level === undefined ? LAST : [0, 2, 4, 6, 7][plan.level]].colors];
      plan.names = two ? (together ? ['1P · 2P', '상대'] : ['1P', '2P']) : ['다홍 · 보리', '상대'];
      sound.song(b.song);
    }
    view.load(game, scene, colors);
    pads(plan.humans === 2 ? 2 : 1);
    dress(colors);
  }
  function begin() {
    resume();
    sound.play.whistle(1);
    if (plan.kind === 'tour') toast(`${beaches[plan.index].name} · 먼저 7점`);
  }
  function again() {
    prepare(plan);
    begin();
  }

  // ---------- friendly matches ----------
  const taste = { beach: 0, level: 1, together: false };
  function friendly(humans) {
    state = 'card';
    backdrop();
    const two = humans === 2;
    show({
      two: two ? [people.dahong, beaches[LAST].players[0]] : [people.dahong, people.bori],
      tag: two ? '2P 대전' : '연습 경기',
      title: two ? '둘이서 한 판' : '몸 풀기',
      text: '',
      ok: '시작',
      confirm() {
        prepare({ kind: 'friendly', humans, beach: taste.beach, together: taste.together && two, level: two && !taste.together ? undefined : taste.level });
        begin();
      },
      extra: [two ? null : ['뒤로', choose], homeButton].filter(Boolean),
    });
    const box = $('#text'),
      strength = [line('상대 실력'), pick(['새내기', '동네', '단골', '선수', '챔피언'], taste.level, (i) => (taste.level = i))];
    const sync = () => strength.forEach((el) => (el.hidden = two && !taste.together));
    if (two)
      box.append(pick(['맞대결', '한편 되기'], +taste.together, (i) => {
        taste.together = !!i;
        sync();
      }));
    box.append(...strength, line('해변'), pick(beaches.slice(0, LAST + 1).map((b) => b.name.replace(/ (해변|언덕|마을|축제|경기장)$/, '')), taste.beach, (i) => (taste.beach = i)));
    sync();
    if (two && !touch) box.insertAdjacentHTML('beforeend', key('1P', 'A D 이동 · W 점프 · Space 치기') + key('2P', '← → 이동 · ↑ 점프 · Enter 치기'));
  }

  // ---------- after a match ----------
  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function finished() {
    state = 'card';
    sound.quiet();
    const [us, them] = game.teams,
      won = game.winner === us,
      result = `${us.score} : ${them.score}`;
    const tally = `<small>${time(game.t)} · 딱 맞춘 터치 ${us.stats.perfect} · 둘이 하나 ${us.stats.combo} · 가장 긴 랠리 ${longest}번</small>`;
    if (plan.kind === 'friendly') {
      const two = plan.humans === 2 && !plan.together;
      sound.play[won || two ? 'match' : 'over']();
      return show({
        two: won ? game.teams[0].players : game.teams[1].players,
        colors: view.colors[won ? 0 : 1],
        mood: 'joy',
        tag: result,
        title: two ? (won ? '1P 승리' : '2P 승리') : won ? '이겼다!' : '아쉽게 졌다',
        text: (won || two ? '모래를 털고 한 판 더 할까요?' : '공이 손에 닿는 순간 눌러 보세요. 맞은 자리가 정확해집니다.') + tally,
        ok: '한 번 더',
        confirm: again,
        extra: [['바꾸기', () => friendly(plan.humans)], homeButton],
      });
    }
    const i = plan.index,
      b = beaches[i];
    if (!won) {
      sound.play.over();
      return show({
        two: b.players,
        colors: b.colors,
        sky: skyOf(b),
        mood: 'joy',
        tag: `${b.name} · ${result}`,
        title: '한 끗 모자랐다',
        text: tips[Math.min(i, tips.length - 1)] + tally,
        ok: '다시 하기',
        confirm: again,
        extra: [['해변 지도', map], homeButton],
      });
    }
    sound.play[i >= LAST ? 'home' : 'match']();
    if (i > LAST) return ending(true);
    const s = saved(),
      got = plan.fresh ? '리본을 받았습니다!' : s.ribbons & (1 << i) ? '리본은 이미 있습니다' : `놓친 리본 · ${b.ribbon[0]}`;
    show({
      two: b.players,
      colors: b.colors,
      sky: skyOf(b),
      mood: 'smile',
      tag: `${b.name} · ${result}`,
      title: '이겼다!',
      text: `“${b.after}”<p class="aim ${plan.fresh || s.ribbons & (1 << i) ? 'got' : ''}">${got}</p>${plan.gift ? `<p><b>${people[plan.gift].name}</b>${josa(people[plan.gift].name)} 새 짝이 됩니다. ${people[plan.gift].about}.</p>` : ''}${tally}`,
      ok: '다음',
      confirm: () => (i === LAST && plan.first ? ending(false) : i === LAST ? ending(false) : map()),
      extra: [homeButton],
    });
  }
  const josa = (name) => ((name.charCodeAt(name.length - 1) - 0xac00) % 28 ? '이' : '가');
  const tips = [
    '흰 원이 줄어들어 공에 닿을 때가 누를 때입니다. 세 번째 공은 한 번 누르면 뛰고, 한 번 더 누르면 때립니다.',
    '네트 위 깃발이 돌아서면 곧 바람이 붑니다. 바람을 안고 때리면 공이 짧아집니다.',
    '웅덩이를 비켜서 기다리세요. 짧은 공은 앞으로 몸을 던지면 닿습니다.',
    '벽이 높을 때는 위를 누르고 때려 살짝 넘기거나, 앞으로 눌러 깊게 보내세요.',
    '줄 밖으로 떨어질 공은 건드리지 않아도 됩니다. 땅의 표시가 줄을 넘는지 보세요.',
    '비치볼은 천천히 떨어집니다. 원이 닿을 때까지 기다리세요.',
    '박자가 다 찼을 때 토스하면 둘이 하나로 뜁니다. 앞을 누르면 속공, 뒤를 누르면 뒷줄 공격입니다.',
    '상대가 뛰어오르면 네트 앞에서 누르세요. 손이 공보다 높으면 되막습니다.',
    '두 분은 공이 갈 곳을 압니다. 앞뒤로 흔들고, 박자를 모아 한 번에 끝내세요.',
  ];
  // Something to work on after every new win
  function practice() {
    state = 'card';
    const s = saved();
    const rest = drills.filter((d) => s.train[d.id] < 3);
    if (!rest.length) return (s.owed = 0), save(s), map();
    show({ two: [people.dahong, people[s.mate]], mood: 'proud', tag: '다음 해변으로 가는 길', title: '무엇을 연습할까?', text: '다홍과 짝 모두에게 쌓입니다.', extra: [homeButton] });
    const list = document.createElement('div');
    list.className = 'drills';
    for (const d of rest) {
      const b = document.createElement('button'),
        n = s.train[d.id];
      b.innerHTML = `${[2, 1, 0].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<b>${d.name}</b> ${d.text}`;
      b.onclick = () => {
        if (performance.now() - since < 450) return;
        s.train[d.id]++;
        s.owed--;
        save(s);
        sound.play.choose();
        map();
      };
      list.append(b);
    }
    $('#text').append(list);
    list.firstChild.focus({ preventScroll: true });
  }
  function ending(hidden) {
    state = 'card';
    const s = saved(),
      left_ = LAST + 1 - bits(s.ribbons);
    show(
      hidden
        ? {
            two: beaches[LAST + 1].players,
            colors: beaches[LAST + 1].colors,
            sky: skyOf(beaches[LAST + 1]),
            mood: 'joy',
            tag: '숨은 결승 · 진짜 결말',
            title: '사십 번째 여름',
            text: `“첫 여름에 우리가 매듭지어 둔 리본이 여기까지 왔구나.” 할머니들은 낡은 우승 리본을 풀어 다홍의 머리에 묶어 주었습니다. 빙수 그릇 네 개가 비워지는 동안 해는 바다 밑으로 천천히 졌습니다.<small>${time(game.t)} · 리본 ${bits(s.ribbons)} / ${LAST + 1}</small>`,
            ok: '해변 지도',
            confirm: map,
            extra: [homeButton],
            kind: 'dusk',
          }
        : {
            two: [people.dahong, people[s.mate]],
            sky: skyOf(beaches[LAST]),
            mood: 'joy',
            tag: '여름 대회 우승',
            title: '모래투성이 우승컵',
            text: `마지막 공이 모래에 박히자 바다까지 함성이 번졌습니다. 다홍과 짝은 서로의 손바닥이 빨개지도록 손뼉을 마주쳤습니다.<small>${left_ ? `빙수 수레의 할머니가 묻습니다. “리본은 다 모았니?” 남은 리본 ${left_}개` : '빙수 수레의 할머니들이 앞치마를 풉니다. 지도에 ★이 생겼습니다'}</small>`,
            ok: '해변 지도',
            confirm: map,
            extra: [homeButton],
            kind: 'dusk',
          },
    );
  }

  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    const two = plan.humans === 2;
    show({
      tag: `${plan.names[0]} ${game.teams[0].score} : ${game.teams[1].score} ${plan.names[1]}`,
      title: '일시 정지',
      text: two && !touch ? key('1P', 'A D · W 점프 · Space 치기') + key('2P', '← → · ↑ 점프 · Enter 치기') : key(hand, '받기 · 올리기 · 때리기 · 몸 던지기') + key(leap, '점프 · 네트 앞에서는 블로킹') + key(touch ? '스틱' : '방향', '때릴 때 앞 깊게 · 아래 짧게 · 위 살짝'),
      ok: '계속하기',
      confirm: resume,
      extra: [['다시 시작', again], plan.kind === 'tour' ? ['해변 지도', saved().next ? map : choose] : ['바꾸기', () => friendly(plan.humans)], homeButton],
    });
  }

  function toast(text, tone = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 1800);
  }
  function banner(small, big) {
    $('#banner small').textContent = small;
    $('#banner b').textContent = big;
    $('#banner').hidden = false;
  }
  function word(text, x, y, tone = '') {
    const el = document.createElement('span'),
      [px, py] = view.place(x, y);
    el.textContent = text;
    el.className = tone;
    el.style.left = px + 'px';
    el.style.top = py + 'px';
    $('#words').append(el);
    setTimeout(() => el.remove(), tone === 'big' ? 1300 : 800);
  }

  // ---------- events from the game ----------
  const finish = { ace: '서브 득점', block: '블로킹', combo: '둘이 하나', tip: '살짝 넘기기', kill: '스파이크', out: '아웃', lost: '공을 놓쳤다' };
  const specials = { quick: '번개 속공!', pipe: '뒷줄 파도!', high: '해돋이 스파이크!' };
  function hear(name, d) {
    if (!game) return;
    view.hear(name, d);
    if (name in sound.play) sound.play[name](d);
    const b = game.ball;
    if (name === 'touch') {
      if (d.q === 1) sound.play.perfect(d.p.team.rhythm | 0);
      if (d.p.human) {
        learned[d.kind] = (learned[d.kind] || 0) + 1;
        if (d.q === 1) word('딱!', b.x, b.y + 12, 'gold');
        else if (d.kind === 'dive') word('살렸다!', b.x, b.y + 14);
        else if (d.q < 0.6) word(d.p.slip === 'early' ? '빨랐다' : '늦었다', b.x, b.y + 12, 'dim');
      }
      ribbon();
    } else if (name === 'signature') {
      word(specials[d.combo], b.x, b.y + 22, 'big');
      slow = calm ? 0 : 0.5;
      if (d.p.team.players.some((p) => p.human) && touch) navigator.vibrate?.(50);
    } else if (name === 'stuff') word('막았다!', b.x, b.y + 16, 'gold');
    else if (name === 'call') {
      const p = d.p.human ? d.mate : d.p;
      if (!p.human && game.clock > 0.1) word(d.p.human ? '부탁해!' : '내가!', p.x, p.y + 62, 'say');
    } else if (name === 'leave') word('나간다!', d.x, d.y + 62, 'say');
    else if (name === 'ready' && d.players.some((p) => p.human)) toast('박자가 찼다! 토스하면 둘이 하나로', 'gold');
    else if (name === 'gust') toast(d ? (d > 0 ? '바람이 오른쪽으로 분다' : '바람이 왼쪽으로 분다') : '바람이 멎는다');
    else if (name === 'crab') word('톡!', d.x, 20, 'gold');
    else if (name === 'cross') longest = Math.max(longest, d);
    else if (name === 'serve') {
      $('#banner').hidden = true;
      const [us, them] = game.teams,
        near = [us, them].find((t) => t.score >= game.goal - 1 && t.score > game.other(t).score);
      if (near) toast(us.score === them.score ? '듀스' : '한 점이면 끝난다', 'gold');
      else if (us.score === them.score && us.score >= game.goal - 1) toast('듀스 · 두 점을 앞서야 이깁니다', 'gold');
      ribbon();
    } else if (name === 'point') scored(d);
  }
  function scored({ team, why, won }) {
    const ours = team.players.some((p) => p.human),
      versus = game.teams.every((t) => t.players.some((p) => p.human));
    sound.play.whistle(won ? 3 : 1);
    sound.play[ours ? 'win' : 'lose']();
    const who = versus ? (team.i ? '2P 득점' : '1P 득점') : ours ? '득점!' : '실점';
    banner(finish[why] || '', who);
    ribbon();
    if (!won) return;
    state = 'ending';
    since = performance.now();
    slow = calm ? 0 : 0.7;
    $('#toast').hidden = $('#hint').hidden = true;
    if (plan?.kind !== 'tour' || !ours) return;
    // Saved here, so closing the page on the next card loses nothing.
    const s = saved(),
      i = plan.index;
    plan.first = i === s.next;
    if (plan.first) {
      s.next++;
      if (i < LAST) s.owed++;
      plan.gift = beaches[i].gift;
      if (plan.gift) s.mate = plan.gift;
    }
    plan.fresh = !!beaches[i].ribbon && !(s.ribbons & (1 << i)) && beaches[i].ribbon[1](tallyNow());
    if (plan.fresh) s.ribbons |= 1 << i;
    save(s);
    ArcadePlay.award(0);
    if (i === LAST) ArcadePlay.award(1);
    if (i > LAST) ArcadePlay.award(2);
  }
  const tallyNow = () => ({ ...game.teams[0].stats, long: longest, margin: game.teams[0].score - game.teams[1].score });

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  const sides = [...document.querySelectorAll('.side')];
  function dress(colors) {
    for (const k in small) delete small[k];
    $('#score').hidden = false;
    sides.forEach((el, i) => {
      el.style.setProperty('--tone', colors[i][0]);
      el.querySelector('b').textContent = plan.names[i];
      el.querySelector('p').innerHTML = '<i></i>'.repeat(FULL);
      el.querySelector('p').ariaLabel = '박자';
    });
    $('#ribbon').hidden = true;
    ribbon();
    hud();
  }
  function ribbon() {
    const el = $('#ribbon'),
      r = plan?.kind === 'tour' && beaches[plan.index].ribbon;
    el.hidden = !r || !!(saved().ribbons & (1 << plan.index));
    if (el.hidden) return;
    const got = r[1](tallyNow());
    el.textContent = (got ? '리본 달성 · ' : '리본 · ') + r[0];
    el.classList.toggle('got', !!got);
  }
  function hud() {
    const g = game,
      holder = g.status === 'serve' || g.status === 'toss' ? null : g.teams[g.ball.side];
    g.teams.forEach((t, i) => {
      if (set('p' + i, t.score)) $('#points').children[i * 2].textContent = t.score;
      if (set('r' + i, t.rhythm.toFixed(1))) {
        sides[i].classList.toggle('full', t.rhythm >= FULL);
        [...sides[i].querySelectorAll('p i')].forEach((el, k) => el.style.setProperty('--fill', Math.max(0, Math.min(1, t.rhythm - k))));
      }
      if (set('s' + i, g.serving === t)) sides[i].classList.toggle('serves', g.serving === t);
    });
    if (set('n', holder?.touches || 0)) $('#points span').innerHTML = [0, 1, 2].map((i) => `<i class="${i < small.n ? 'on' : ''}"></i>`).join('');
    const me = g.players.find((p) => p.human);
    if (plan.humans === 2) return;
    // What the button would do now; the first beach says it out loud.
    const mine = g.status === 'rally' && g.canTouch(me),
      up = me.state === 'jump',
      guard = g.status === 'rally' && !mine && Math.abs(me.x) < 60 && g.teams[1].touches >= 1 && g.ball.x > 0;
    const act = g.server === me && g.status === 'serve' ? '서브' : g.server === me && g.status === 'toss' ? (up ? '때리기' : '치기') : mine ? (me.team.touches === 0 ? '받기' : me.team.touches === 1 ? (up ? '때리기' : '올리기') : up ? '때리기' : '점프') : guard ? '막기' : '치기';
    if (touch && set('act', act)) $('.pad .a').textContent = act;
    let hint = '';
    const teach = plan.kind === 'tour' ? plan.index === 0 : plan.level === 0;
    if (g.server === me && g.status === 'serve' && (learned.serve || 0) < 2) hint = key(hand, '공을 띄워 서브 준비');
    else if (g.server === me && g.status === 'toss' && (learned.serve || 0) < 2) hint = key(hand, up ? '손에 닿을 때 때리기' : '흰 원이 공에 닿을 때 치기');
    else if (mine && g.taker(me.team) === me) {
      const n = me.team.touches,
        spikes = (learned.deep || 0) + (learned.mid || 0) + (learned.sharp || 0) + (learned.tip || 0);
      if (n === 0 && teach && (learned.dig || 0) < 3) hint = key(hand, '땅의 표시로 가서, 흰 원이 공에 닿을 때 받기');
      else if (n === 1 && me.team.rhythm >= FULL) hint = key(hand, '올리기 · 앞 속공 · 뒤 뒷줄 · 그대로 높게');
      else if (n === 1 && teach && (learned.set || 0) < 3) hint = key(hand, '짝이 때리도록 올려 주기');
      else if (n === 2 && teach && spikes < 4) hint = key(hand, up ? '한 번 더 눌러 때리기 · 방향으로 겨냥' : '한 번 누르면 뛰어오르기');
    } else if (guard && teach && !learned.guard) hint = key(hand, '상대가 때릴 때 뛰어 막기');
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  const down = new Set(),
    fresh = new Set(), // pressed since the last frame, so that a very quick tap still counts
    launched = new Set(); // "up" keys that were used to jump: they do not aim until pressed again
  const maps = [
    { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], a: ['Space'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], a: ['Enter', 'NumpadEnter'] },
  ];
  const known = new Set(maps.flatMap((m) => Object.values(m).flat()));
  const sticks = [];
  function read() {
    const humans = game.players.filter((p) => p.human);
    humans.forEach((p, i) => {
      if (p.robot) return;
      // Alone, both halves of the keyboard belong to one player.
      const mine = humans.length > 1 ? [maps[i]] : maps,
        on = (k, not) => mine.some((m) => m[k].some((c) => !not?.has(c) && (down.has(c) || fresh.has(c)))),
        s = sticks[i] || {};
      p.in.x = (on('right') ? 1 : 0) - (on('left') ? 1 : 0) || s.x || 0;
      if (p.state !== 'jump') for (const m of mine) for (const c of m.up) if (down.has(c)) launched.add(c);
      p.in.y = (on('down') ? 1 : 0) - (p.state === 'jump' && on('up', launched) ? 1 : 0) || s.y || 0;
      p.in.jump = on('up') || !!s.b || !!s.tap?.b;
      p.in.act = on('a') || !!s.a || !!s.tap?.a;
      // a second tap within one frame still counts as a new press
      if (mine.some((m) => m.a.some((c) => fresh.has(c))) || s.tap?.a) p.was.act = false;
      if (s.tap) s.tap = {};
    });
    fresh.clear();
  }
  function release() {
    down.clear();
    fresh.clear();
    launched.clear();
    for (const s of sticks) s.drop();
  }
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat) return e.preventDefault();
      if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) confirm();
      else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) {
        e.preventDefault();
        confirm();
      } else if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.code)) {
        // arrows walk through the buttons of a card
        const list = [...card.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent),
          at = list.indexOf(document.activeElement),
          step = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1;
        e.preventDefault();
        list[(at + step + list.length) % list.length]?.focus();
      }
      return;
    }
    if (known.has(e.code)) {
      e.preventDefault();
      if (!e.repeat) down.add(e.code), fresh.add(e.code);
    } else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => {
    down.delete(e.code);
    launched.delete(e.code);
  });
  addEventListener('blur', () => (release(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // One pad for each thumb pair
  function pads(n) {
    if (!touch || sticks.length === n) return;
    const root = $('#touch');
    root.replaceChildren();
    root.classList.toggle('pair', n > 1);
    sticks.length = 0;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'pad';
      el.innerHTML = '<div class="zone"><span><i></i></span></div><button class="b" tabindex="-1">점프</button><button class="a" tabindex="-1">치기</button>';
      root.append(el);
      const zone = el.firstChild,
        knob = zone.querySelector('i'),
        s = { x: 0, y: 0, a: false, b: false, tap: {}, id: null };
      const move = (e) => {
        const dx = e.clientX - s.ox,
          dy = e.clientY - s.oy,
          d = Math.hypot(dx, dy),
          k = Math.min(1, 34 / (d || 1));
        knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
        s.x = d > 7 ? (dx * k) / 34 : 0;
        s.y = d > 7 ? (dy * k) / 34 : 0;
      };
      const drop = () => {
        s.id = null;
        s.x = s.y = 0;
        knob.style.transform = '';
      };
      s.drop = () => {
        drop();
        s.tap = {};
        for (const k of ['a', 'b']) (s[k] = false), el.querySelector('.' + k).classList.remove('held');
      };
      zone.onpointerdown = (e) => {
        if (s.id !== null) return;
        e.preventDefault();
        zone.setPointerCapture(e.pointerId);
        const box = zone.firstChild.getBoundingClientRect(),
          cx = box.x + box.width / 2,
          cy = box.y + box.height / 2,
          inside = Math.hypot(e.clientX - cx, e.clientY - cy) < box.width / 2;
        // A thumb put down elsewhere starts its own centre there.
        Object.assign(s, { id: e.pointerId, ox: inside ? cx : e.clientX, oy: inside ? cy : e.clientY });
        move(e);
      };
      zone.onpointermove = (e) => e.pointerId === s.id && move(e);
      zone.onpointerup = zone.onpointercancel = (e) => e.pointerId === s.id && drop();
      for (const k of ['a', 'b']) {
        const b = el.querySelector('.' + k);
        b.onpointerdown = (e) => {
          e.preventDefault();
          b.setPointerCapture(e.pointerId);
          s[k] = s.tap[k] = true;
          b.classList.add('held');
        };
        b.onpointerup = b.onpointercancel = () => {
          s[k] = false;
          b.classList.remove('held');
        };
      }
      sticks.push(s);
    }
  }
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  const STEP = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const real = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (state === 'pause') return;
    slow = Math.max(0, slow - real);
    const dt = real * (slow ? 0.32 : 1);
    if (state === 'play' || state === 'ending' || !plan) {
      if (state === 'play') read();
      left += dt;
      while (left >= STEP) {
        left -= STEP;
        game.update(STEP);
        if (!plan && game.winner) game = null;
        if (!game) return backdrop();
      }
      if (plan && state !== 'card') {
        const us = game.teams.filter((t) => t.players.some((p) => p.human));
        sound.tick(Math.max(...us.map((t) => t.rhythm)) / FULL);
        hud();
      }
    }
    view.draw(dt);
    // a closer look at a combination
    if (set('zoom', slow > 0 && !calm)) {
      const [x, y] = view.place(game.ball.x, game.ball.y);
      $('#view').style.transformOrigin = `${x}px ${y}px`;
      $('#view').style.transform = small.zoom ? 'scale(1.14)' : '';
    }
    if (state === 'ending' && now - since > 2800) finished();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.volleyDebug = { get game() { return game; }, get state() { return state; }, get plan() { return plan; }, brief, begin, again, map, view, finished };
})();
