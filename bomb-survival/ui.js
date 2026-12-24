'use strict';
(() => {
  const { Brawl, shifts, arenas } = window.Bombs;
  const setup = window.BombSetup,
    art = window.BombArt,
    sound = window.BombSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.BombView($('#view'), calm);
  document.body.classList.toggle('touch', touch);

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
  const hand = touch ? '잡기' : 'SPACE',
    leap = touch ? '대시' : 'SHIFT',
    legs = touch ? '스틱' : 'WASD';
  const stories = [
    ['cyan', '폭탄 공장의 신입', '폐기될 로봇 <b>핀</b>의 첫 출근입니다. 이 공장에서는 폭탄이 천장에서 떨어집니다. 그림자 밑에서 <b>받아</b> 두고, 누르고 있다가 놓아 <b>기계 두 대</b>에 던지세요.', [legs, '움직이기'], [hand, '받기 · 꾹 눌렀다 놓으면 던지기']],
    ['belt', '멈추지 않는 벨트', '벨트가 폭탄도 로봇도 실어 나릅니다. <b>40초</b> 버티세요. 대시로 폭탄에 부딪히면 <b>걷어찹니다</b>. 붉은 폭탄은 터지며 넷으로 흩어집니다.', [leap, '대시 · 폭탄 걷어차기']],
    ['crab', '깡통 게 소동', '깡통 게가 배관을 타고 올라왔습니다. 폭탄으로 <b>아홉 마리</b>를 잡으세요. 구덩이는 대시로 건널 수 있습니다.'],
    ['crane', '감독관이 보고 있다', '집게 감독관이 불량품을 치우러 옵니다. 내리찍은 뒤 <b>바닥에 박혀 있을 때</b>만 폭탄이 통합니다. 초록 폭탄은 맞은 곳에 들러붙습니다.'],
    ['gen', '불이 꺼지면 끝', '탈출구를 열려면 발전기가 필요합니다. 게들이 갉아 먹지 못하게 <b>50초</b> 동안 지키세요. 직접 던진 폭탄은 발전기를 다치게 하지 않습니다.'],
    ['mauve', '보랏빛 상대', '조종당하는 로봇 <b>모브</b>가 길을 막습니다. 바닥에 닿기 직전이나 날아오는 폭탄을 <b>딱 맞춰 받으면</b> 불이 늘고, 다음에 던질 때 닿자마자 터집니다.'],
    ['ice', '둘이서', '정신을 차린 모브가 함께합니다. 폭탄을 쏘는 기계까지 <b>전부</b> 부수세요. 푸른 폭탄은 얼리고 바닥을 미끄럽게 만듭니다. 같은 편 폭탄에는 다치지 않습니다.'],
    ['furnace', '입 벌린 화덕', '화덕이 입을 벌리면 빨려 들지 않게 버티며 <b>입속에 폭탄을</b> 던져 넣으세요. 바닥이 붉게 물들면 곧 불기둥이 솟습니다.'],
    ['lava', '무너지는 바닥', '폭발한 자리가 녹아내립니다. <b>55초</b> 뒤 승강기가 옵니다. 폭탄을 멀리 던져 디딜 곳을 남기세요. 분홍 폭탄은 터지기 전에 주위를 끌어당깁니다.'],
    ['press', '압착 라인 난투', '경비 로봇 둘이 막아섭니다. 압착기는 떨리다가 <b>쾅</b> 떨어집니다. 상대를 그 밑으로 밀어 넣어도 좋습니다.'],
    ['chief', '공장장', '공장장은 폭탄을 <b>주워서 되던집니다</b>. 돌진을 피해 벽에 박게 하거나 얼리면 두 배로 다칩니다. 충격파는 대시로 통과하세요.'],
  ];
  const callings = ['1P', '보라', '주황', '초록'];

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
      const s = JSON.parse(ArcadeStorage.getItem('bomb_shift_' + mode));
      return { next: Math.max(0, Math.min(shifts.length, s.next | 0)), gold: s.gold | 0 };
    } catch {
      return { next: 0, gold: 0 };
    }
  };
  const bits = (n) => n.toString(2).replaceAll('0', '').length;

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
      text: '핀과 함께 공장을 탈출하거나, 로봇들과 끝까지 살아남기로 겨루세요.' + (s.next ? `<small>${s.next >= shifts.length ? '탈출 성공' : `교대 ${s.next + 1}까지 열림`} · 금 톱니 ${bits(s.gold)} / ${shifts.length}</small>` : ''),
      ok: '공장 탈출',
      confirm: () => (s.next ? list() : brief(0)),
      extra: [['로봇 난투', () => gather(1)], homeButton],
    });
  }
  // Something alive behind the first card
  function backdrop() {
    if (game) return;
    game = setup.round(new Brawl('normal'), 0, 0, 4);
    view.load(game, false);
    crew();
  }
  function list() {
    state = 'card';
    const s = saved(),
      next = Math.min(s.next, shifts.length - 1);
    show({
      face: 'cyan',
      tag: `금 톱니 ${bits(s.gold)} / ${shifts.length}`,
      title: '교대표',
      text: '다치지 않고 끝낸 교대에는 <b>금 톱니</b>가 붙습니다.',
      ok: `교대 ${next + 1} · ${shifts[next].name}`,
      confirm: () => brief(next),
      extra: [homeButton],
    });
    const row = pick(shifts.map((_, i) => i + 1), next, brief);
    row.classList.add('shifts');
    [...row.children].forEach((b, i) => {
      b.disabled = i > s.next;
      b.ariaLabel = `교대 ${i + 1} ${shifts[i].name}`;
      if (!(s.gold & (1 << i))) return;
      const c = document.createElement('canvas');
      c.width = c.height = 17;
      c.getContext('2d').drawImage(art.cogs.gold.canvas, 0, 0);
      b.append(c);
    });
    $('#text').append(row);
  }
  function prepare(i) {
    index = i;
    match = null;
    game = setup.shift(new Brawl(mode, hear), i);
    view.load(game, touch && innerHeight > innerWidth);
    sound.song(shifts[i].goal.kind === 'boss' ? 1 : 0);
    begin();
  }
  function brief(i, note = '') {
    prepare(i);
    state = 'card';
    const [face, title, text, ...keys] = stories[i];
    show({ face, tag: note || `교대 ${i + 1} / ${shifts.length} · ${shifts[i].name}`, title, text: text + keys.map((k) => key(...k)).join(''), ok: '시작', confirm: resume, extra: [['교대표', list]] });
  }

  // ---------- versus ----------
  const taste = { arena: 0, bots: { 1: 3, 2: 0 } };
  function gather(humans) {
    state = 'card';
    backdrop();
    const least = humans === 1 ? 1 : 0;
    const keys = touch ? '' : humans === 1 ? key('WASD', '움직이기') + key('SPACE', '받기 · 던지기') + key('SHIFT', '대시') : key('1P', 'WASD · Space 잡기 · 왼쪽 Shift 대시') + key('2P', '방향키 · Enter 잡기 · 오른쪽 Shift 대시');
    show({
      face: 'brawl',
      tag: humans === 1 ? '로봇 난투' : '2P 대전',
      title: '먼저 세 판',
      text: '받고, 차고, 던져서 마지막까지 서 있으세요.',
      ok: '시작',
      confirm() {
        match = { humans, bots: taste.bots[humans], arena: taste.arena, wins: [0, 0, 0, 0], round: 0 };
        sound.song(2);
        round();
      },
      extra: [homeButton],
    });
    $('#text').append(
      line('작업장'),
      pick([...arenas.map((a) => a.name), '돌아가며'], taste.arena, (i) => (taste.arena = i)),
      line('컴퓨터 로봇'),
      pick([0, 1, 2, 3].filter((n) => n >= least && n + humans <= 4).map((n) => (n ? n + '대' : '없음')), taste.bots[humans] - least, (i) => (taste.bots[humans] = i + least)),
    );
    if (keys) $('#text').insertAdjacentHTML('beforeend', keys);
  }
  function round() {
    const m = match;
    m.round++;
    const arena = m.arena < arenas.length ? m.arena : (m.round - 1) % arenas.length;
    game = setup.round(new Brawl(mode, hear), arena, m.humans, m.bots);
    view.load(game, false);
    begin();
    card.hidden = true;
    document.activeElement?.blur();
    state = 'ready';
    since = performance.now();
    lastTime = 0;
    banner(`${m.round}라운드 · ${arenas[arena].name}`, '준비');
    sound.play.count(1);
  }
  const who = (r) => (match.humans === 2 && r.i === 1 ? '2P' : callings[r.i]);
  function roundOver() {
    const m = match,
      w = game.winner;
    if (w) m.wins[w.i]++;
    crew();
    if (!w || m.wins[w.i] < 3) {
      state = 'ready';
      since = performance.now() + 1500; // read the result, then the next round
      return banner(w ? `${m.round}라운드` : '모두 쓰러졌다', w ? `${who(w)} 승` : '무승부');
    }
    state = 'card';
    const won = w.human;
    sound.play[won ? 'home' : 'over']();
    show({
      face: won ? 'brawl' : 'press',
      tag: `${m.round}라운드 끝`,
      title: `${who(w)} 우승`,
      text: `${won ? (m.humans === 2 ? '마지막까지 불씨를 쥔 쪽이 이겼습니다.' : '공장에서 가장 빠른 손입니다.') : '떨어지는 폭탄은 낮을 때 받아야 불이 늘어납니다. 오래 쥐고 있다가 던지면 상대가 되받지 못해요.'}<small>${game.robots.map((r) => `${who(r)} ${m.wins[r.i]}`).join(' · ')}</small>`,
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
      tag: match ? `${match.round}라운드` : `교대 ${index + 1} · ${shifts[index].name}`,
      title: '일시 정지',
      text: match?.humans === 2 && !touch ? key('1P', 'WASD · Space · 왼쪽 Shift') + key('2P', '방향키 · Enter · 오른쪽 Shift') : key(hand, '받기 · 꾹 눌렀다 놓으면 던지기') + key(leap, '대시 · 폭탄 걷어차기'),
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
    const gold = saved().gold;
    if (index + 1 < shifts.length) return brief(index + 1, game.hurts ? `${shifts[index].name} 통과 · ${time(game.t)}` : `${shifts[index].name} 통과 · 금 톱니!`);
    state = 'card';
    sound.play.home();
    const n = bits(gold);
    show({
      face: 'dawn',
      tag: '탈출 성공',
      title: '굴뚝 너머의 아침',
      text: `공장장이 멈추자 문이 열렸습니다. 핀과 모브는 처음 보는 하늘 아래로 걸어 나갔습니다. 손에는 이제 아무것도 들려 있지 않습니다.<small>금 톱니 ${n} / ${shifts.length} · ${n < 6 ? '다치지 않고 끝낸 교대를 여섯 곳까지 늘려 보세요' : '손끝이 흔들리지 않는 로봇입니다'}</small>`,
      ok: '교대표',
      confirm: list,
      extra: [homeButton],
      kind: 'dawn',
    });
  }
  const tips = {
    wreck: '기계를 바라보고 누르고 있으면 점선이 기계까지 늘어납니다. 닿으면 놓으세요.',
    time: '붉은 원이 나타난 폭탄은 곧 터집니다. 받지 못할 폭탄은 대시로 걷어차 멀리 보내세요.',
    foes: '게는 곧장 달려옵니다. 폭탄을 들고 물러나다가 뭉쳤을 때 던지세요.',
    boss: ['감독관이 멈칫하면 곧 내리찍습니다. 옆으로 비켜선 뒤 박혀 있을 때 던지세요.', '화덕이 입을 벌리면 옆으로 비켜서서 던지세요. 정면은 빨려 듭니다.', '공장장이 떨면 돌진합니다. 벽 앞에서 유인하고 옆으로 대시하세요.'],
    guard: '발전기 곁을 떠나지 마세요. 가까이 온 게부터 폭탄을 던지면 됩니다.',
    duel: '상대가 던진 폭탄도 받을 수 있습니다. 낮게 왔을 때 잡아 되돌려 주세요.',
  };
  function lost() {
    state = 'card';
    const g = shifts[index].goal,
      tip = g.kind === 'boss' ? tips.boss[['crane', 'furnace', 'chief'].indexOf(g.boss)] : tips[g.kind];
    show({
      face: stories[index][0],
      tag: `교대 ${index + 1} · ${shifts[index].name}`,
      title: game.killer === 'gen' ? '불이 꺼졌다' : '핀이 멈췄다',
      text: tip,
      ok: '다시 하기',
      confirm: again,
      extra: [['교대표', list], homeButton],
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
      if (name === 'hurt' && touch) navigator.vibrate?.(60);
    }
    if (name === 'burn') toast('가장자리가 무너진다!', 'gold');
    else if (name === 'out' && !match && data.team === 0 && !data.human) toast('모브가 쓰러졌다. 잠시 뒤 돌아옵니다');
    else if (name === 'roar') toast('화덕이 입을 벌렸다!', 'gold');
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      if (!match) sound.quiet();
      $('#toast').hidden = $('#hint').hidden = true;
      if (match || name === 'over') return;
      // Saved here, so closing the page on the next card loses nothing.
      const s = saved();
      s.next = Math.max(s.next, index + 1);
      if (!game.hurts) s.gold |= 1 << index;
      ArcadeStorage.setItem('bomb_shift_' + mode, JSON.stringify(s));
      banner(shifts[index].name, '통과!');
      ArcadePlay.award(0);
      if (index === shifts.length - 1) ArcadePlay.award(1);
      if (bits(s.gold) >= 6) ArcadePlay.award(2);
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  const pips = (n, all) => '<i></i>'.repeat(Math.max(0, n)) + '<i class="gone"></i>'.repeat(all - Math.max(0, n));
  function begin() {
    for (const k in small) delete small[k];
    learned = {};
    pads(match?.humans === 2 ? 2 : 1);
    crew();
    hud();
  }
  // Head, hearts and rounds won of everybody
  function crew() {
    const el = $('#crew'),
      on = !!match || !!game?.versus;
    el.hidden = !on;
    $('#lives').hidden = $('#goal').hidden = on;
    el.replaceChildren();
    if (!match) return;
    for (const r of game.robots) {
      const box = document.createElement('div');
      box.style.setProperty('--tone', art.paints[r.i].l);
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 11;
      c.getContext('2d').drawImage(art.robots[r.i].down0.canvas, 0, 0);
      box.append(c);
      box.insertAdjacentHTML('beforeend', `<small>${who(r)}${[0, 1, 2].map((i) => `<i class="${i < match.wins[r.i] ? 'won' : ''}"></i>`).join('')}</small><p></p>`);
      el.append(box);
    }
    delete small.crew;
  }
  const labels = { wreck: '남은 기계', time: '버티기', foes: '깡통 게', boss: '', guard: '발전기 지키기', duel: '쓰러뜨리기' };
  function hud() {
    const g = game,
      me = g.robots[0];
    if (match) {
      if (set('crew', g.robots.map((r) => r.hp + r.out).join()))
        [...$('#crew').children].forEach((el, i) => {
          const r = g.robots[i];
          el.classList.toggle('out', r.out);
          el.querySelector('p').innerHTML = pips(r.hp, r.full);
        });
      return;
    }
    if (set('lives', me.hp)) {
      $('#lives').innerHTML = pips(me.hp, me.full);
      $('#lives').ariaLabel = `남은 기운 ${Math.max(0, me.hp)}`;
    }
    const goal = g.spec.goal,
      [done, all] = g.progress;
    const text = goal.time ? Math.max(0, Math.ceil(g.left)) + '초' : goal.kind === 'boss' ? '' : goal.kind === 'wreck' ? `${all - done}대` : `${done} / ${all}`;
    if (set('goal', text + done.toFixed(1))) {
      $('#goal small').textContent = goal.kind === 'boss' ? stories[index][0] === 'crane' ? '집게 감독관' : g.spec.name : labels[goal.kind];
      $('#goal b').textContent = text;
      $('#goal i').style.setProperty('--fill', all ? done / all : 0);
    }
    // The first shifts teach by naming the key when it is needed.
    let hint = '';
    if (index === 0) {
      if (!learned.grab && !learned.perfect) hint = key(hand, '떨어지는 폭탄 밑에서 받기');
      else if (me.carry && (learned.throw || 0) < 3) hint = key(hand, '기계를 보고 꾹 눌렀다 놓기');
    } else if (index === 1 && !learned.dash) hint = key(leap, '폭탄 쪽으로 대시하면 걷어차기');
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
    if (touch && set('carry', !!me.carry)) for (const b of document.querySelectorAll('.pad:first-child .a')) b.textContent = me.carry ? '던지기' : '잡기';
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
    const humans = game.robots.filter((r) => r.human);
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
      el.innerHTML = '<div class="zone"><span><i></i></span></div><button class="b" tabindex="-1">대시</button><button class="a" tabindex="-1">잡기</button>';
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
        banner('', '던져!');
        setTimeout(() => state === 'play' && ($('#banner').hidden = true), 550);
      }
    }
    if (state === 'play') {
      read();
      // Once every person is out the machines finish quickly.
      left += dt * (match && !game.robots.some((r) => r.human && !r.out) ? 3 : 1);
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP);
      }
      if (state === 'play') sound.tick(match ? 0 : Math.max(0, 1 - game.robots[0].hp / 2) * 0.5);
      if (state === 'play') hud();
    }
    view.draw(dt);
    if (state === 'ending' && now - since > (match ? 700 : game.status === 'clear' ? 1700 : 1300)) match ? roundOver() : (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.bombDebug = { get game() { return game; }, get state() { return state; }, get match() { return match; }, brief, again, resume, view };
})();
