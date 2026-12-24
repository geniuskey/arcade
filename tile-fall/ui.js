'use strict';
(() => {
  const { Fall } = window.Tiles;
  const { worlds, stages, arenas } = window.TileMaps;
  const { think } = window.TileMind;
  const art = window.TileArt,
    sound = window.TileSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);
  const view = new window.TileView($('#view'), calm);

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
  $('#versus').onclick = leave(() => gather(2));

  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  const hop = touch ? '점프' : 'SPACE',
    slam = touch ? '쿵' : 'SHIFT',
    legs = touch ? '스틱' : 'WASD';
  // face, title, text and the keys worth naming
  const stories = [
    ['start', '불씨가 떨어졌다', '육각 땅의 불씨가 모두 불바다로 떨어지고, 친구 <b>퐁당</b>도 사라졌습니다. <b>뚜벅</b>이 찾아 나섭니다. 밟은 타일은 곧 무너집니다. 멈추지 말고 <b>불씨 9개</b>를 모으세요. 아래층으로 떨어져도 괜찮습니다.', [legs, '움직이기'], [hop, '뛰기']],
    ['jump', '뒤에서 무너진다', '뒤쪽부터 땅이 꺼집니다. 오른쪽 <b>문</b>까지 달리세요. 톡 누르면 한 칸, <b>꾹 누르면 두 칸</b>을 건너뜁니다. 옆길 끝에서 무지개 조각이 반짝입니다.', [hop, '길게 누르면 멀리 뛰기']],
    ['cut', '땅을 잘라 떨어뜨리기', '발을 구르면 <b>바라보는 쪽</b>으로 금이 네 칸 뻗습니다. 황금 기둥과 이어지지 않은 땅은 <b>통째로</b> 떨어집니다. 돌쿵이 <b>일곱</b>을 빠뜨리세요.', [slam, '발 구르기 · 공중에서는 일곱 칸']],
    ['thud', '쿵돌이', '커다란 쿵돌이는 밀리지 않습니다. 발밑 <b>일곱 칸 가운데 다섯 칸</b>을 없애면 떨어집니다. 내리찍은 뒤 어지러워할 때가 기회입니다. 세 층 아래 불바다까지 보내세요.', [slam, '쿵돌이 발밑으로 금 보내기']],
    ['ice', '미끄러운 땅', '얼음은 늦게 깨지는 대신 미끄럽습니다. 일찍 방향을 틀어 <b>불씨 11개</b>를 모으세요. 불씨는 타일과 함께 아래층으로 떨어집니다.'],
    ['brush', '한 붓 그리기', '모든 타일을 <b>한 번씩만</b> 밟아 불을 켜세요. 지나온 타일은 사라집니다. 빈칸은 뛰어넘을 수 있습니다. 잘못 가도 처음부터 다시 그리면 됩니다.'],
    ['ice', '눈사태', '눈사태가 뒤를 쫓습니다. 얼음 위에서는 <b>뛰는 동안에도</b> 방향이 남습니다. 문까지 멈추지 마세요.'],
    ['shell', '빙글 거북', '빙글 거북은 등껍질째 돌진합니다. 가장자리로 유인하면 <b>비틀거리며 멈춥니다</b>. 그 틈에 발밑을 끊으세요.'],
    ['moss', '거꾸로 오르기', '이번에는 위로 갑니다. <b>용수철</b>을 밟으면 위층까지 튀어 오르고, 공중에서 방향을 잡을 수 있습니다. 이끼는 잠시 뒤 다시 돋습니다.'],
    ['kids', '길 잃은 꼬마 불씨', '꼬마 불씨 넷이 떨고 있습니다. 다가가면 따라옵니다. <b>셋 이상</b>을 문까지 데려오세요. 돌 타일은 여러 번 밟아도 버팁니다.'],
    ['cut', '돌쿵이 떼', '돌쿵이가 무리 지어 내려옵니다. 돌진은 옆으로 피하고, 한 줄로 몰아 땅을 끊으세요. 모두 <b>열둘</b>입니다.'],
    ['granny', '이끼 할멈', '이끼 할멈은 무너진 땅을 <b>다시 키웁니다</b>. 땅이 돋기 전에 서둘러 끊으세요.'],
    ['bomb', '건드리면 쾅', '붉은 수정은 무너질 때 <b>둘레의 타일까지</b> 깨뜨립니다. 밟았으면 바로 멀어지세요. <b>불씨 11개</b>가 필요합니다.'],
    ['brush', '다리 놓는 붓', '청록 <b>단추</b>를 밟으면 다리가 놓입니다. 단추는 여러 번 밟아도 됩니다. 언제 다리를 놓을지가 열쇠입니다.'],
    ['ash', '퐁당이 달아난다', '드디어 퐁당을 찾았는데 말없이 달아납니다. 눈이 붉습니다. <b>먼저 문에</b> 닿으세요. 앞선 쪽이 지나간 길은 무너집니다.'],
    ['ash', '재에 홀린 퐁당', '퐁당이 재에 홀렸습니다. <b>두 번</b> 떨어뜨리면 재가 씻겨 나갑니다. 금을 보내면 위에 선 상대가 튀어 오릅니다. 그대로 땅을 끊으세요.'],
    ['rain', '둘이서', '제정신을 찾은 퐁당이 함께합니다. 붉은 원에 불덩이가 떨어집니다. 디딜 땅을 아끼며 <b>45초</b> 버티세요.'],
    ['brush', '마지막 붓', '불의 심장으로 가는 문이 그림으로 잠겨 있습니다. 세 장을 이어 그리세요. 막히면 <b>끝나는 자리</b>부터 거꾸로 생각해 보세요.'],
    ['tower', '무너지는 탑', '불바다가 <b>차오릅니다</b>. 일곱 층을 위로, 위로. 용수철의 자리를 미리 봐 두세요. 가운데 층에 무지개 조각이 있습니다.'],
    ['king', '재의 왕', '불씨를 삼킨 재의 왕입니다. 내리찍고, 돌진하고, 세 갈래로 금을 보냅니다. 퐁당과 함께 <b>네 층</b> 아래 불바다로 돌려보내세요.'],
  ];
  const callings = ['노랑', '파랑', '분홍', '초록'];
  const bosses = { thud: '쿵돌이', shell: '빙글 거북', moss: '이끼 할멈', king: '재의 왕' };
  const shardStages = stages.map((s, i) => (s.floors.flat().join('').includes('R') ? i : -1)).filter((i) => i >= 0);

  let game = null,
    match = null, // versus only: { humans, bots, arena, wins, round }
    index = 0,
    state = 'menu', // menu | card | ready | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    learned = {},
    toastTimer;

  // ---------- progress ----------
  const saved = () => {
    try {
      const s = JSON.parse(ArcadeStorage.getItem('tile_fall_' + mode));
      return { next: Math.max(0, Math.min(stages.length, s.next | 0)), rain: s.rain | 0 };
    } catch {
      return { next: 0, rain: 0 };
    }
  };
  const bits = (n) => n.toString(2).replaceAll('0', '').length;
  const place = (i) => `${worlds[stages[i].world].name} ${(i % 4) + 1}`;

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) $('#face').getContext('2d').drawImage(art.faces[face].canvas, 0, 0);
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
    card.scrollTop = 0;
    $('#toast').hidden = $('#hint').hidden = $('#banner').hidden = true;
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
    match = null;
    backdrop();
    const s = saved();
    show({
      face: 'pair',
      tag: '혼자 하기',
      title: '무엇을 할까요?',
      text: '떨어진 불씨를 찾아 다섯 땅을 지나거나, 상대의 발밑을 끊어 마지막까지 남으세요.' + (s.next ? `<small>${s.next >= stages.length ? '재의 왕을 이겼습니다' : place(s.next) + '까지 열림'} · 무지개 조각 ${bits(s.rain)} / 5</small>` : ''),
      ok: '불씨 찾기',
      confirm: () => (s.next ? list() : brief(0)),
      extra: [['난투', () => gather(1)], homeButton],
    });
  }
  // Something alive behind the first card
  function backdrop() {
    if (game) return;
    game = new Fall(arenas[0], { versus: true, humans: 0, bots: 4 });
    view.load(game);
    crew();
  }
  function list() {
    state = 'card';
    const s = saved(),
      next = Math.min(s.next, stages.length - 1),
      done = s.next >= stages.length;
    show({
      tag: `무지개 조각 ${bits(s.rain)} / 5`,
      title: '다섯 땅',
      text: '',
      ok: `${place(next)} · ${stages[next].name}`,
      confirm: () => brief(next),
      extra: [...(done ? [['결말 보기', () => ending(bits(s.rain) === 5)]] : []), homeButton],
      kind: 'plain lands',
    });
    worlds.forEach((w, k) => {
      const box = document.createElement('div');
      box.className = 'world';
      const row = pick([1, 2, 3, 4], next - k * 4, (i) => brief(k * 4 + i));
      [...row.children].forEach((b, i) => {
        const n = k * 4 + i;
        b.disabled = n > s.next;
        b.ariaLabel = `${place(n)} ${stages[n].name}`;
        if (!shardStages.includes(n)) return;
        const c = document.createElement('canvas');
        c.width = 13;
        c.height = 17;
        c.getContext('2d').drawImage(art.shards[0], 0, 0);
        c.className = s.rain & (1 << k) ? '' : 'none';
        b.append(c);
      });
      const tile = document.createElement('canvas');
      tile.width = 32;
      tile.height = 30;
      tile.getContext('2d').drawImage(art.tile(['p0', 'i', 'm', 'b', 'p4'][k], 0, 0), 0, -6);
      box.append(tile, Object.assign(document.createElement('span'), { textContent: w.name }), row);
      $('#text').append(box);
    });
  }
  function prepare(i) {
    index = i;
    match = null;
    game = new Fall(stages[i], { level: mode, emit: hear });
    view.load(game);
    sound.song(stages[i].goal.kind === 'boss' || stages[i].goal.kind === 'duel' ? 5 : stages[i].world);
    begin();
  }
  function brief(i, note = '') {
    prepare(i);
    state = 'card';
    const [face, title, text, ...keys] = stories[i];
    show({ face, tag: note || `${place(i)} · ${stages[i].name}`, title, text: text + keys.map((k) => key(...k)).join(''), ok: '시작', confirm: resume, extra: [['땅 고르기', list]] });
  }

  // ---------- versus ----------
  const taste = { arena: arenas.length, bots: { 1: 3, 2: 0 } };
  function gather(humans) {
    state = 'card';
    backdrop();
    const least = humans === 1 ? 1 : 0;
    const keys = touch ? '' : humans === 1 ? key('WASD', '움직이기') + key('SPACE', '뛰기') + key('SHIFT', '발 구르기') : key('1P', 'WASD · Space 뛰기 · 왼쪽 Shift 발 구르기') + key('2P', '방향키 · Enter 뛰기 · 오른쪽 Shift 발 구르기');
    show({
      face: 'brawl',
      tag: humans === 1 ? '난투' : '2P 대전',
      title: '먼저 세 판',
      text: '바라보는 쪽으로 금을 보내 상대의 땅을 끊으세요. 마지막까지 남으면 이깁니다.',
      ok: '시작',
      confirm() {
        match = { humans, bots: taste.bots[humans], arena: taste.arena, wins: [0, 0, 0, 0], round: 0 };
        sound.song(6);
        round();
      },
      extra: [homeButton],
    });
    const rule = line(''),
      tell = (i) => ((taste.arena = i), (rule.textContent = arenas[i]?.text || '판마다 다른 땅에서 겨룹니다'));
    rule.className = 'rule';
    tell(taste.arena);
    $('#text').append(
      line('어디에서 겨룰까요?'),
      pick([...arenas.map((a) => a.name), '돌아가며'], taste.arena, tell),
      rule,
      line('컴퓨터'),
      pick([0, 1, 2, 3].filter((n) => n >= least && n + humans <= 4).map((n) => (n ? n + '명' : '없음')), taste.bots[humans] - least, (i) => (taste.bots[humans] = i + least)),
    );
    if (keys) $('#text').insertAdjacentHTML('beforeend', keys);
  }
  function round() {
    const m = match;
    m.round++;
    const arena = m.arena < arenas.length ? m.arena : (m.round - 1) % arenas.length;
    game = new Fall(arenas[arena], { level: mode, emit: hear, versus: true, humans: m.humans, bots: m.bots });
    view.load(game, m.humans);
    begin();
    card.hidden = true;
    document.activeElement?.blur();
    state = 'ready';
    since = performance.now();
    lastTime = 0;
    banner(`${m.round}라운드 · ${arenas[arena].name}`, '준비');
    sound.play.count(1);
  }
  const who = (a) => (match.humans === 2 && a.human ? a.i + 1 + 'P' : a.human ? '나' : callings[a.i]);
  function roundOver() {
    const m = match,
      w = game.winner;
    if (w) m.wins[w.i]++;
    crew();
    if (!w || m.wins[w.i] < 3) {
      state = 'ready';
      since = performance.now() + 1500; // read the result, then the next round
      return banner(`${m.round}라운드`, w ? `${who(w)} 승` : '무승부');
    }
    state = 'card';
    const won = w.human;
    sound.play[won ? 'clear' : 'over']();
    show({
      face: won ? 'jump' : 'brawl',
      tag: `${m.round}라운드 끝`,
      title: m.humans === 1 && won ? '우승!' : `${who(w)} 우승`,
      text: `${won ? '마지막 타일 위에 남았습니다.' : '새 타일이 많이 남은 쪽으로 먼저 움직이세요. 공중에서 발을 구르면 금이 일곱 칸까지 뻗습니다.'}<small>${game.runners.map((a) => `${who(a)} ${m.wins[a.i]}`).join(' · ')}</small>`,
      ok: '한 번 더',
      confirm() {
        Object.assign(m, { wins: [0, 0, 0, 0], round: 0 });
        round();
      },
      extra: [['바꾸기', () => gather(m.humans)], homeButton],
    });
  }

  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    show({
      tag: match ? `${match.round}라운드` : `${place(index)} · ${stages[index].name}`,
      title: '일시 정지',
      text: match?.humans === 2 && !touch ? key('1P', 'WASD · Space · 왼쪽 Shift') + key('2P', '방향키 · Enter · 오른쪽 Shift') : key(hop, '뛰기 · 길게 누르면 멀리') + key(slam, '바라보는 쪽으로 금 보내기'),
      ok: '계속하기',
      confirm: resume,
      extra: [match ? ['바꾸기', () => gather(match.humans)] : ['다시 시작', again], homeButton],
      kind: 'plain',
    });
  }
  function again() {
    prepare(index);
    resume();
  }

  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function cleared() {
    const s = saved(),
      all = s.next >= stages.length && bits(s.rain) === 5;
    if (index === stages.length - 1 || (all && game.rainbow)) return ending(all);
    if (index + 1 < s.next) return list(); // came back for a shard
    brief(index + 1, `${stages[index].name} 통과 · ${time(game.t)}${game.rainbow ? ' · 무지개 조각!' : ''}`);
  }
  function ending(whole) {
    state = 'card';
    sound.song(7);
    show(
      whole
        ? {
            face: 'peace',
            tag: '진짜 결말',
            title: '무지개가 뜬 자리',
            text: '다섯 조각을 맞추자 불바다 위로 무지개가 걸렸습니다. 재가 벗겨진 왕은 땅을 데우던 <b>옛 화로지기</b>였습니다. 이제 무너진 자리마다 새 타일이 돋고, 셋은 해 질 녘이면 나란히 앉아 불씨를 지킵니다.<small>함께해 주셔서 고맙습니다</small>',
            ok: '땅 고르기',
            confirm: list,
            extra: [homeButton],
            kind: 'dawn',
          }
        : {
            face: 'dawn',
            tag: '재의 왕을 이겼습니다',
            title: '돌아온 아침',
            text: `불씨가 돌아오자 땅에 온기가 돕니다. 뚜벅과 퐁당은 처음으로 멈춰 서서 아침을 보았습니다. 발밑은 무너지지 않았습니다.<small>무지개 조각 ${bits(saved().rain)} / 5 · 모두 모으면 재의 왕이 누구였는지 알 수 있습니다</small>`,
            ok: '땅 고르기',
            confirm: list,
            extra: [homeButton],
            kind: 'dawn',
          },
    );
  }
  const tips = {
    seeds: '불씨는 타일과 함께 아래층으로 떨어집니다. 위층에서 가까운 것부터 줍고, 남은 것은 아래에서 찾으세요.',
    gate: '낭떠러지 끝에서 뛰면 더 멀리 갑니다. 발이 막 떨어진 순간에도 뛸 수 있습니다.',
    drop: '돌쿵이와 황금 기둥 사이를 한 줄로 끊어 보세요. 몸을 떨면 곧 돌진합니다.',
    boss: '보스 머리 위 칸이 남은 발판입니다. 둘만 남으면 떨어집니다. 내리찍은 자리는 둘레가 이미 반쯤 깨져 있습니다.',
    kids: '꼬마들은 밟던 길로 따라옵니다. 이미 금 간 길보다 새 타일이나 돌 위로 이끄세요.',
    race: '퐁당과 같은 길을 밟으면 뒤가 불리합니다. 갈림길에서는 다른 쪽으로 가 보세요.',
    duel: '퐁당이 선 줄에 맞춰 서서 금을 보내면 튀어 오릅니다. 떨어질 자리의 타일을 미리 끊으세요.',
    time: '붉은 원이 나타나면 한 칸만 비켜서면 됩니다. 멀리 뛰면 디딜 땅이 빨리 줄어듭니다.',
  };
  const ends = { lava: '불바다에 빠졌다', ash: '불씨가 모자라다', kids: '꼬마들을 놓쳤다', race: '퐁당이 먼저 닿았다' };
  function lost() {
    state = 'card';
    const [now, all] = game.progress,
      kind = game.goal.kind;
    show({
      face: stories[index][0],
      tag: `${place(index)} · ${stages[index].name}${['seeds', 'drop', 'kids', 'boss'].includes(kind) ? ` · ${now} / ${all}` : ''}`,
      title: ends[game.why],
      text: tips[kind],
      ok: '다시 하기',
      confirm: again,
      extra: [['땅 고르기', list], homeButton],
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
  function banner(small, big) {
    $('#banner small').textContent = small;
    $('#banner b').textContent = big;
    $('#banner').hidden = false;
  }

  // ---------- events from the game ----------
  function hear(name, data) {
    view.hear(name, data);
    if (name in sound.play) sound.play[name](data);
    if (data?.human) {
      learned[name] = (learned[name] || 0) + 1;
      if (name === 'burn' && touch) navigator.vibrate?.(60);
    }
    if (name === 'crumble') toast('가장자리부터 무너진다!', 'gold');
    else if (name === 'rain') toast('무지개 조각! 끝까지 가져가세요', 'good');
    else if (name === 'pack') toast(`돌쿵이 ${data}마리가 내려온다!`, 'gold');
    else if (name === 'board') toast(`${game.board + 1}번째 그림`, 'good');
    else if (name === 'again') toast('처음부터 다시');
    else if (name === 'lostkid') toast('꼬마 불씨 하나를 놓쳤다');
    else if (name === 'found') toast('꼬마 불씨가 따라온다', 'good');
    else if (name === 'bridge') toast('다리가 놓였다', 'good');
    else if (name === 'teeter') toast('비틀거린다! 발밑을 끊으세요', 'gold');
    else if (name === 'hot') data.human && toast('기둥이 뜨겁다!', 'gold');
    else if (name === 'bossfall') toast(`${bosses[data.kind]}${data.kind === 'thud' ? '가' : '이'} 떨어진다!`, 'gold');
    else if (name === 'burn' && data.rival) toast('재가 씻겨 나간다!', 'good');
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      if (!match) sound.quiet();
      $('#toast').hidden = $('#hint').hidden = true;
      if (match || name === 'over') return;
      // Saved here, so closing the page on the next card loses nothing.
      const s = saved();
      s.next = Math.max(s.next, index + 1);
      if (game.rainbow) s.rain |= 1 << stages[index].world;
      ArcadeStorage.setItem('tile_fall_' + mode, JSON.stringify(s));
      banner(stages[index].name, '통과!');
      if (index >= 3) ArcadePlay.award(0);
      if (index === stages.length - 1) ArcadePlay.award(1);
      if (bits(s.rain) === 5 && s.next === stages.length) ArcadePlay.award(2);
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  function begin() {
    for (const k in small) delete small[k];
    learned = {};
    pads(match?.humans === 2 ? 2 : 1);
    crew();
    hud();
  }
  // Head and rounds won of everybody
  function crew() {
    const el = $('#crew'),
      on = game.versus;
    el.hidden = !on;
    $('#lives').hidden = $('#goal').hidden = on;
    el.replaceChildren();
    if (!match) return;
    for (const a of game.runners) {
      const box = document.createElement('div');
      box.style.setProperty('--tone', art.coats[a.i].name);
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 22;
      c.getContext('2d').drawImage(art.runner(a.i, Math.PI / 2, 'stand'), -5, -5);
      box.append(c);
      box.insertAdjacentHTML('beforeend', `<small>${who(a)}</small><p>${[0, 1, 2].map((i) => `<i class="${i < match.wins[a.i] ? 'won' : ''}"></i>`).join('')}</p>`);
      el.append(box);
    }
    delete small.crew;
  }
  const labels = { seeds: '불씨', drop: '떨어뜨리기', stroke: '그림', kids: '꼬마 불씨', time: '버티기', duel: '재 씻기', gate: '문까지', race: '문까지 먼저' };
  function hud() {
    const g = game,
      me = g.runners[0];
    if (match) {
      if (set('crew', g.runners.map((a) => +a.out).join())) [...$('#crew').children].forEach((el, i) => el.classList.toggle('out', g.runners[i].out));
      return;
    }
    const kind = g.goal.kind,
      plain = kind === 'stroke'; // nothing to lose there
    if (set('lives', me.hp + '' + plain)) {
      $('#lives').innerHTML = plain ? '' : '<i></i>'.repeat(Math.max(0, me.hp)) + '<i class="gone"></i>'.repeat(me.full - Math.max(0, me.hp));
      $('#lives').ariaLabel = plain ? '' : `남은 기운 ${Math.max(0, me.hp)}`;
    }
    let [done, all] = g.progress,
      text = `${done} / ${all}`;
    if (kind === 'time') text = Math.ceil(all - done) + '초';
    else if (kind === 'boss') text = `${done + 1 > all ? all : done + 1}층 / ${all}층`;
    else if (kind === 'stroke') text = `${g.board + 1}장 · ${done} / ${all}`;
    else if (kind === 'gate' || kind === 'race') {
      const e = (g.exit ??= g.tiles.find((t) => t.type === 'E'));
      done = g.spec.start ? (g.floors.length - 1 - me.f) / (g.floors.length - 1) : Math.max(0, Math.min(1, me.x / e.x));
      all = 1;
      text = g.spec.start ? (me.f ? `${me.f}층 위` : '꼭대기') : Math.max(0, Math.ceil((e.x - me.x) / 24)) + '칸';
    }
    if (set('goal', text + done.toFixed(2))) {
      $('#goal small').textContent = kind === 'boss' ? bosses[g.goal.boss] : labels[kind];
      $('#goal b').textContent = text;
      $('#goal i').style.setProperty('--fill', all ? done / all : 0);
    }
    // The first stages teach by naming the key when it is needed.
    let hint = '';
    if (index === 0 && g.t < 9 && !learned.jump && g.t > 2.5) hint = key(hop, '빈틈은 뛰어넘기');
    else if (index === 1 && g.t < 14 && (learned.jump || 0) < 3) hint = key(hop, '길게 누르면 두 칸');
    else if (index === 2 && (learned.stomp || 0) < 2) hint = key(slam, '돌쿵이 쪽을 보고 발 구르기');
    else if (index === 3 && g.boss?.state === 'rest' && !g.boss.f && (learned.stomp || 0) < 4) hint = key(slam, '지금! 발밑으로 금 보내기');
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  const down = new Set(),
    fresh = new Set(); // pressed since the last frame, so that a very quick tap still counts
  const maps = [
    { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], a: ['Space'], b: ['ShiftLeft'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], a: ['Enter', 'NumpadEnter'], b: ['ShiftRight', 'Slash'] },
  ];
  const known = new Set(maps.flatMap((m) => Object.values(m).flat()));
  const sticks = [];
  function read() {
    const humans = game.runners.filter((r) => r.human);
    humans.forEach((r, i) => {
      // Alone, both halves of the keyboard belong to one player.
      const mine = humans.length > 1 ? [maps[i]] : maps,
        on = (k) => mine.some((m) => m[k].some((c) => down.has(c) || fresh.has(c))),
        s = sticks[i] || {};
      r.in.x = (on('right') ? 1 : 0) - (on('left') ? 1 : 0) || s.x || 0;
      r.in.y = (on('down') ? 1 : 0) - (on('up') ? 1 : 0) || s.y || 0;
      r.in.a = on('a') || !!s.a || !!s.tap?.a;
      r.in.b = on('b') || !!s.b || !!s.tap?.b;
      if (s.tap) s.tap = {};
    });
    fresh.clear();
  }
  function release() {
    down.clear();
    fresh.clear();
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
    // Letting go of one Shift while the other is held is reported for only one of them.
    if (e.key === 'Shift' && !e.shiftKey) down.delete('ShiftLeft'), down.delete('ShiftRight');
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
      el.innerHTML = '<div class="zone"><span><i></i></span></div><button class="b" tabindex="-1">쿵</button><button class="a" tabindex="-1">점프</button>';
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
  function minds(dt) {
    for (const a of game.runners) if (!a.human && !a.out) think(game, a, dt, a.ally ? 1 : game.L.bot);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (state === 'pause') return;
    if (state === 'ready' && now - since > 0) {
      const t = now - since;
      if (game.status !== 'play') round();
      else if (t > 1100) {
        state = 'play';
        left = 0;
        sound.play.count(0);
        banner('', '시작!');
        setTimeout(() => state === 'play' && ($('#banner').hidden = true), 550);
      }
    }
    if (state === 'play') {
      read();
      // Once every person is out the others finish quickly.
      left += dt * (match && !game.runners.some((a) => a.human && !a.out) ? 3 : 1);
      while (left >= STEP && state === 'play') {
        left -= STEP;
        minds(STEP);
        game.update(STEP);
      }
      if (state === 'play') {
        const me = game.runners[0];
        sound.tick(match ? 0.2 : me.hp === 1 ? 0.6 : me.f / game.floors.length / 2);
        hud();
      }
    } else if (state === 'ending') game.update(dt); // the ground goes on falling
    view.draw(dt);
    if (state === 'ending' && now - since > (match ? 900 : game.status === 'clear' ? 1700 : 1300)) match ? roundOver() : (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.tileDebug = { get game() { return game; }, get state() { return state; }, get match() { return match; }, brief, again, resume, ending, view };
})();
