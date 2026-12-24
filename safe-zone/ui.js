'use strict';
(() => {
  const { World, missions, arenas, WARN } = window.Safe;
  const art = window.SafeArt,
    sound = window.SafeSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.SafeView($('#view'), calm);
  document.body.classList.toggle('touch', touch);

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  const grades = ['easy', 'normal', 'hard'];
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
  const walk = touch ? '스틱' : 'A D',
    leap = touch ? '점프' : 'W',
    hand = touch ? '손' : 'SPACE',
    rope = touch ? '갈고리' : 'SHIFT';
  const stories = [
    ['hero', '버려진 행성', '광산 로봇 <b>불티</b>가 눈을 떴습니다. 사람들은 떠났고, 행성의 심장은 몇 초마다 <b>파동</b>을 내뿜습니다. 파동이 지날 때 <b>초록 고리</b> 안에 있어야 살아남습니다.', [walk, '움직이기'], [leap, '점프 · 공중에서 꾹 누르면 제트 부츠']],
    ['carry', '들고 다니는 고리', '<b>신호기</b>를 땅에 내려놓으면 작은 고리가 켜집니다. 파동을 막을 때마다 한 칸씩 닳고, 큰 고리 안에서 파동을 맞히면 다시 찹니다.', [hand, '들기 · 내려놓기 · 꾹 눌렀다 놓으면 던지기']],
    ['turtle', '돌거북', '돌거북은 등에 빛나는 수정을 지고 있어 파동에 끄떡없습니다. <b>돌진을 벽에 박게</b> 하면 수정이 떨어집니다. 주워서 달아나세요. 파동은 하나, 빛도 하나입니다.'],
    ['storm', '구름 다리', '바람이 불면 공중에서 밀려납니다. 고리도 다리 위를 오갑니다. <b>갈고리</b>는 물건을 끌어오고, 바위에 걸면 몸이 날아갑니다.', [rope, '끌어오기 · 바위로 날아가기']],
    ['thief', '도둑 드론의 탑', '드론은 <b>내려놓은 신호기</b>를 훔쳐 갑니다. 갈고리로 도로 끌어오거나 밀쳐 내세요. 이곳의 파동은 아래에서 올라옵니다.', [hand, '빈손으로 누르면 밀치기']],
    ['hawk', '폭풍매', '폭풍매가 빛을 사슬에 매달고 다닙니다. 가까이 왔을 때 <b>갈고리로 두 번</b> 당기면 놓칩니다. 떨어진 빛은 이제 불티의 것입니다.'],
    ['ice', '잠든 고리', '얼어붙은 고리는 <b>위에 서서 깨워야</b> 켜집니다. 조금 걸리니 서두르세요. 고드름은 떨리다가 떨어집니다.'],
    ['moth', '줄어드는 고리', '쓸 때마다 작아지는 고리가 있습니다. <b>빛나방</b>이 앉은 고리도 줄어듭니다. 작은 로봇이 꺼지면 빛 안에 잠시 두세요. 다시 깨어납니다.'],
    ['worm', '서리벌레', '서리벌레는 세 개의 빛 가운데 하나를 감고 있습니다. 파동 직전에 <b>그 빛을 갈고리로</b> 빼앗으세요. 너무 일찍 빼앗으면 다른 빛으로 달아납니다.'],
    ['core', '뛰어다니는 고리', '파동이 지날 때마다 고리가 자리를 옮깁니다. <b>점선</b>이 다음 자리입니다. 용암 기둥은 부글거린 다음 솟습니다.'],
    ['road', '심장으로 가는 길', '이제 파동은 행성 한가운데에서 사방으로 퍼집니다. 마지막 작은 로봇 다섯이 곳곳에 흩어져 있습니다. 모두 태울 자리는 충분합니다.'],
    ['heart', '행성의 심장', '심장이 숨을 들이쉴 때 입이 벌어집니다. 그 안에 <b>신호기를 던져 넣어</b> 파동을 멎게 하세요. 그림자가 따라오면 곧 주먹이 떨어집니다.', [hand, '꾹 눌렀다 놓으면 던지기']],
  ];
  const all = [1, 3, 0, 3, 4, 0, 3, 4, 0, 4, 5, 0],
    everyone = 27;
  const callings = ['빨강', '파랑', '노랑', '보라'];
  const areas = ['용암 섬', '폭풍', '얼음 동굴', '중심핵'];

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
    let s = {};
    try {
      s = JSON.parse(ArcadeStorage.getItem('safe_planet_' + mode)) || {};
    } catch {}
    return { next: Math.max(0, Math.min(missions.length, s.next | 0)), kids: all.map((n, i) => Math.max(0, Math.min(n, s.kids?.[i] | 0))) };
  };
  const total = (s) => s.kids.reduce((a, b) => a + b, 0);

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) art.face($('#face'), face);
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
    card.dataset.face = face || '';
    $('#toast').hidden = $('#hint').hidden = $('#banner').hidden = true;
    release();
    $('#ok').focus({ preventScroll: true });
    // A key still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  // The painted backgrounds may arrive after the first card.
  for (const img of [...art.walls, art.space]) if (img instanceof Image) img.addEventListener('load', () => !card.hidden && card.dataset.face && art.face($('#face'), card.dataset.face));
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
      face: 'hero',
      tag: '혼자 하기',
      title: '무엇을 할까요?',
      text: '작은 로봇들을 데리고 행성을 탈출하거나, 하나 모자란 고리를 두고 로봇들과 겨루세요.' + (s.next ? `<small>${s.next >= missions.length ? '탈출 성공' : `임무 ${s.next + 1}까지 열림`} · 구한 로봇 ${total(s)} / ${everyone}</small>` : ''),
      ok: '행성 탈출',
      confirm: () => (s.next ? list() : brief(0)),
      extra: [['로봇 난투', () => gather(1)], homeButton],
    });
  }
  // Something alive behind the first card
  function backdrop() {
    if (game) return;
    game = arena(0, 0, 4, () => {});
    layout();
    hud();
    crew();
  }
  function list() {
    state = 'card';
    const s = saved(),
      next = Math.min(s.next, missions.length - 1);
    show({
      face: 'carry',
      tag: `구한 로봇 ${total(s)} / ${everyone}`,
      title: '행성 지도',
      text: '두고 온 로봇이 있다면 다시 데리러 갈 수 있습니다.',
      ok: `임무 ${next + 1} · ${missions[next].name}`,
      confirm: () => brief(next),
      extra: [homeButton],
    });
    for (let a = 0; a < 4; a++) {
      const row = document.createElement('div');
      row.className = 'area';
      row.append(line(areas[a]));
      const list = pick([0, 1, 2].map((i) => a * 3 + i + 1), next - a * 3, (i) => brief(a * 3 + i));
      [...list.children].forEach((b, k) => {
        const i = a * 3 + k;
        b.disabled = i > s.next;
        b.ariaLabel = `임무 ${i + 1} ${missions[i].name}`;
        const note = document.createElement('small');
        note.textContent = all[i] ? `${s.kids[i]}/${all[i]}` : '수호자';
        if (i < s.next && s.kids[i] === all[i]) note.className = 'full';
        b.append(note);
      });
      row.append(list);
      $('#text').append(row);
    }
  }
  function prepare(i) {
    index = i;
    match = null;
    game = new World(mode, hear);
    game.load(missions[i], [{ human: true, team: 0 }]);
    layout();
    sound.song(missions[i].boss ? 4 : missions[i].area);
    begin();
  }
  function brief(i, note = '') {
    prepare(i);
    state = 'card';
    const [face, title, text, ...keys] = stories[i];
    show({ face, tag: note || `${areas[missions[i].area]} · 임무 ${i + 1} / ${missions.length}`, title, text: text + keys.map((k) => key(...k)).join(''), ok: '시작', confirm: resume, extra: [['지도', list]] });
  }

  // ---------- versus ----------
  const taste = { arena: 0, bots: { 1: 3, 2: 0 } };
  function arena(i, humans, bots, emit) {
    const g = new World('normal', emit),
      ai = grades.indexOf(mode);
    g.think = window.SafeMind.think;
    g.load(arenas[i], Array.from({ length: humans + bots }, (_, n) => (n < humans ? { human: true } : { ai })), true);
    return g;
  }
  function gather(humans) {
    state = 'card';
    backdrop();
    const least = humans === 1 ? 1 : 0;
    const keys = touch ? '' : humans === 1 ? key('WASD', '움직이기 · 점프') + key('SPACE', '손 · 밀치기') + key('SHIFT', '갈고리') : key('1P', 'WASD · Space 손 · 왼쪽 Shift 갈고리') + key('2P', '방향키 · Enter 손 · 오른쪽 Shift 갈고리');
    show({
      face: 'party',
      tag: humans === 1 ? '로봇 난투' : '2P 대전',
      title: '자리는 늘 하나 모자라다',
      text: '고리 위의 <b>흰 점</b>만큼만 살아남습니다. 밀치고 끌어내세요. 먼저 왕관 세 개를 모으면 이깁니다.',
      ok: '시작',
      confirm() {
        match = { humans, bots: taste.bots[humans], arena: taste.arena, wins: [0, 0, 0, 0], round: 0 };
        sound.song(5);
        round();
      },
      extra: [homeButton],
    });
    $('#text').append(
      line('경기장'),
      pick([...arenas.map((a) => a.name), '돌아가며'], taste.arena, (i) => (taste.arena = i)),
      line('컴퓨터 로봇'),
      pick([0, 1, 2, 3].filter((n) => n >= least && n + humans <= 4).map((n) => (n ? n + '대' : '없음')), taste.bots[humans] - least, (i) => (taste.bots[humans] = i + least)),
    );
    if (keys) $('#text').insertAdjacentHTML('beforeend', keys);
  }
  function round() {
    const m = match;
    m.round++;
    const i = m.arena < arenas.length ? m.arena : (m.round - 1) % arenas.length;
    game = arena(i, m.humans, m.bots, hear);
    layout();
    begin();
    card.hidden = true;
    document.activeElement?.blur();
    state = 'ready';
    since = performance.now() + (m.round === 1 || m.arena === arenas.length ? 900 : 0); // time to read the rule
    lastTime = 0;
    banner(`${m.round}라운드 · ${arenas[i].name}`, '준비', arenas[i].about);
    sound.play.count(1);
  }
  const who = (r) => (r.human ? r.i + 1 + 'P' : callings[r.i]);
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
      face: won ? 'party' : 'lost',
      tag: `${m.round}라운드 끝`,
      title: `${who(w)} 우승`,
      text: `${won ? (m.humans === 2 ? '마지막 고리를 지킨 쪽이 이겼습니다.' : '행성에서 자리싸움을 가장 잘하는 로봇입니다.') : '일찍 자리를 잡으면 밀려나기 쉽습니다. 파동 1초 전에 밀치거나, 고리 밖에서 갈고리로 끌어내 보세요.'}<small>${game.robots.map((r) => `${who(r)} ${m.wins[r.i]}`).join(' · ')}</small>`,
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
      tag: match ? `${match.round}라운드` : `임무 ${index + 1} · ${missions[index].name}`,
      title: '일시 정지',
      text: match?.humans === 2 && !touch ? key('1P', 'WASD · Space · 왼쪽 Shift') + key('2P', '방향키 · Enter · 오른쪽 Shift') : key(leap, '점프 · 공중에서 꾹 누르면 제트') + key(hand, '들기 · 놓기 · 던지기 · 밀치기') + key(rope, '갈고리로 끌어오기'),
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

  function cleared() {
    const s = saved(),
      n = total(s),
      last = index === missions.length - 1;
    if (last || (s.next >= missions.length && n === everyone && game.fresh)) return ending(n);
    const count = all[index] ? ` · 작은 로봇 ${game.saved} / ${all[index]}` : '';
    brief(index + 1, `${missions[index].name} 통과${count}`);
  }
  function ending(n) {
    state = 'card';
    sound.play.home();
    const whole = n === everyone;
    show({
      face: whole ? 'home' : 'away',
      tag: whole ? '모두 함께' : '탈출 성공',
      title: whole ? '초록 고리의 행성' : '아직 깜박이는 불빛',
      text: whole
        ? `스물일곱 개의 작은 불빛이 한꺼번에 켜졌습니다. 멎어 가던 심장이 그 빛에 맞춰 천천히 뛰기 시작했습니다. 파동은 이제 행성을 감싸는 <b>초록 고리</b>가 되었고, 아무도 떠날 필요가 없어졌습니다.`
        : `파동이 멎고 탈출선이 떠올랐습니다. 창밖의 행성에는 작은 불빛 <b>${everyone - n}개</b>가 아직 깜박입니다. 불티는 오래도록 창가를 떠나지 못했습니다.<small>두고 온 로봇을 모두 구하면 이야기가 달라집니다</small>`,
      ok: '행성 지도',
      confirm: list,
      extra: [homeButton],
      kind: whole ? 'dawn' : 'space',
    });
  }
  const tips = {
    pulse: '화면이 어두워지기 시작하면 3초 남은 것입니다. 숫자가 3이 될 때 고리로 향하세요.',
    lava: '제트 연료는 땅을 밟으면 다시 찹니다. 꼭대기에서 누르면 더 멀리 갑니다.',
    ice: '고드름은 밑을 지나갈 때 떨리기 시작합니다. 멈추지 말고 달리세요.',
    foe: '벌레는 밀치면 날아갑니다. 파동에 맡겨도 됩니다.',
    shot: '날아오는 것은 밀치기로 쳐 낼 수 있습니다.',
    turtle: '벽을 등지고 기다리다가 돌진할 때 뛰어넘으세요.',
    hawk: '바닥에 붉은 원이 보이면 옆으로 비키세요. 지나간 다음이 갈고리를 걸 때입니다.',
    worm: '파동 1초쯤 전에 당기세요. 빛을 빼앗은 자리에서 그대로 버티면 됩니다.',
    core: '파동이 가까우면 주먹은 내려오지 않습니다. 던질 때는 가운데를 보고 살짝 누르세요.',
  };
  function lost() {
    state = 'card';
    show({
      face: 'lost',
      tag: `임무 ${index + 1} · ${missions[index].name}`,
      title: '불티가 멈췄다',
      text: (game.boss && game.killer !== 'shot' ? tips[game.boss.kind] : tips[game.killer]) || tips.pulse,
      ok: '다시 하기',
      confirm: again,
      extra: [['지도', list], homeButton],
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
  function banner(small, big, note = '') {
    $('#banner small').textContent = small;
    $('#banner b').textContent = big;
    $('#banner p').textContent = note;
    $('#banner').hidden = false;
  }

  // ---------- events from the game ----------
  function hear(name, data, why) {
    view.hear(name, data, why);
    if (name in sound.play) sound.play[name](data, why);
    if (data?.human || name === 'plant' || name === 'found') learned[name] = (learned[name] || 0) + 1;
    if (name === 'hurt' && data.human && touch) navigator.vibrate?.(60);
    if (match) {
      if (name === 'again') toast('모두 쓰러져서 한 번 더!', 'gold');
    } else if (name === 'steal') toast(data.load.kid ? '드론이 작은 로봇을 데려간다!' : '드론이 신호기를 훔쳤다!', 'gold');
    else if (name === 'fade') toast('작은 로봇이 꺼졌다. 빛 안에 두면 깨어납니다');
    else if (name === 'sank') toast('작은 로봇이 처음 자리로 떠올랐다');
    else if (name === 'empty' && !game.boss) toast('신호기가 비었다. 큰 고리에서 채우세요');
    else if (name === 'gulp') toast('심장이 숨을 멈췄다!', 'good');
    if (name !== 'over' && name !== 'clear') return;
    state = 'ending';
    since = performance.now();
    if (!match) sound.quiet();
    $('#toast').hidden = $('#hint').hidden = true;
    if (match || name === 'over') return;
    // Saved here, so closing the page on the next card loses nothing.
    const s = saved(),
      before = total(s);
    s.next = Math.max(s.next, index + 1);
    s.kids[index] = Math.max(s.kids[index], game.saved);
    game.fresh = total(s) > before;
    ArcadeStorage.setItem('safe_planet_' + mode, JSON.stringify(s));
    banner(missions[index].name, '통과!', all[index] ? `작은 로봇 ${game.saved} / ${all[index]}` : '');
    ArcadePlay.award(0);
    if (index === missions.length - 1) ArcadePlay.award(1);
    if (total(s) === everyone) ArcadePlay.award(2);
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  const pips = (n, all) => '<i></i>'.repeat(Math.max(0, n)) + '<i class="gone"></i>'.repeat(all - Math.max(0, n));
  const head = (pic, w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(pic.canvas, 0, 0);
    return c;
  };
  function begin() {
    for (const k in small) delete small[k];
    learned = {};
    pads(match?.humans === 2 ? 2 : 1);
    crew();
    $('#kids').replaceChildren(...game.kids.map((k) => head(art.kids[k.name % 5].walk0, 11, 9)));
    hud();
  }
  // Head, hearts and crowns of everybody
  function crew() {
    const el = $('#crew');
    el.hidden = !game?.versus;
    document.body.classList.toggle('versus', !!match);
    $('#lives').hidden = $('#kids').hidden = !!game?.versus;
    el.replaceChildren();
    if (!match) return;
    for (const r of game.robots) {
      const box = document.createElement('div');
      box.style.setProperty('--tone', art.paints[r.i].l);
      box.append(head(art.robots[r.i].stand, 16, 12));
      box.insertAdjacentHTML('beforeend', `<small>${who(r)}${[0, 1, 2].map((i) => `<i class="${i < match.wins[r.i] ? 'won' : ''}"></i>`).join('')}</small><p></p>`);
      el.append(box);
    }
    delete small.crew;
  }
  function hud() {
    const g = game,
      me = g.robots[0],
      p = g.pulse;
    // the clock of the pulse, with the side it comes from
    const n = p.off ? '멈춤' : p.front !== null ? '지금' : Math.ceil(p.t);
    if (set('clock', n + p.dir)) {
      $('#dial b').textContent = n;
      $('#dial').className = p.off ? 'off' : p.front !== null || p.t < WARN ? 'near' : '';
      $('#dial em').className = p.dir;
      $('#dial').ariaLabel = `파동까지 ${n}`;
    }
    $('#dial u').style.transform = `scaleX(${p.front !== null ? 0 : Math.min(1, p.t / g.period)})`;
    if (match) {
      if (set('crew', g.robots.map((r) => r.hp + r.out).join()))
        [...$('#crew').children].forEach((el, i) => {
          const r = g.robots[i];
          el.classList.toggle('out', r.out);
          el.querySelector('p').innerHTML = pips(r.hp, r.full);
        });
    }
    const b = g.boss;
    if (set('boss', b ? b.hp : '')) {
      $('#boss').hidden = !b;
      if (b) ($('#boss small').textContent = b.name), ($('#boss span').innerHTML = pips(b.hp, b.full));
    }
    if (g.versus) return;
    if (set('lives', me.hp)) {
      $('#lives').innerHTML = pips(me.hp, me.full);
      $('#lives').ariaLabel = `남은 기운 ${Math.max(0, me.hp)}`;
    }
    if (set('kids', g.kids.map((k) => k.state).join())) {
      [...$('#kids').children].forEach((c, i) => (c.className = { sleep: 'dim', off: 'dark' }[g.kids[i].state] || ''));
      $('#kids').ariaLabel = `데리고 있는 로봇 ${g.kids.filter((k) => k.state !== 'sleep').length} / ${g.kids.length}`;
    }
    const hint = advice(g, me, p);
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
    if (touch && set('hand', me.hand ? 2 : g.graspable(me) ? 1 : 0)) for (const b of document.querySelectorAll('.pad:first-child .a')) b.textContent = ['밀치기', '들기', '놓기'][small.hand];
  }
  // The first missions teach by naming the key when it is needed.
  function advice(g, me, p) {
    if (g.gate && g.inside(g.gate, me, 2)) {
      const n = g.boarding();
      return n < g.kids.length ? `<span class="key">파동이 오면 떠납니다 · 아직 ${g.kids.length - n}대가 남았어요</span>` : '<span class="key">모두 모였어요 · 파동을 기다리세요</span>';
    }
    const b = g.beacons[0];
    if (index === 0) {
      if (!learned.jump) return g.t > 1.5 ? key(leap, me.x > 110 ? '점프하고, 공중에서 꾹 누르기' : '짧게 누르면 점프, 공중에서 꾹 누르면 제트') : key(walk, '초록 고리 안으로');
      if (p.front === null && p.t < 5 && !me.kept && !learned.kept) return '<span class="key">초록 고리 안으로!</span>';
    } else if (index === 1) {
      if (!learned.take) return key(hand, '신호기 앞에서 들기');
      if (me.hand === b && p.t < 3.2 && !me.kept && (learned.put || 0) < 2) return key(hand, '지금 내려놓기!');
    } else if (index === 3 && !learned.cast) return key(rope, '멀리 있는 신호기나 드론 끌어오기');
    else if (index === 6 && !learned.awake && g.rings.some((l) => l.kind === 'C' && Math.abs(l.x - me.x) < 40)) return '<span class="key">고리 위에 서 있으면 깨어납니다</span>';
    return '';
  }
  function layout() {
    const tall = innerHeight > innerWidth,
      two = match?.humans === 2;
    view.load(game, { close: !game.versus || (touch && tall && !two), head: tall ? 90 : 40, foot: !touch ? 0 : tall ? (two ? 196 : 160) : two ? 62 : 0, rest: tall && two ? 0.7 : 1, pads: touch && !tall ? 170 : 0 });
  }
  let shape = innerHeight > innerWidth;
  addEventListener('resize', () => {
    if (!game || shape === innerHeight > innerWidth) return;
    shape = !shape;
    layout();
  });

  // ---------- input ----------
  const down = new Set(),
    fresh = new Set(); // pressed since the last step, so that a very quick tap still counts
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
      r.in.j = on('up') || !!s.j || !!s.tap?.j;
      r.in.a = on('a') || !!s.a || !!s.tap?.a;
      r.in.b = on('b') || !!s.b || !!s.tap?.b;
    });
  }
  function used() {
    fresh.clear();
    for (const s of sticks) s.tap = {};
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

  // A stick and three buttons for each player
  function pads(n) {
    if (!touch || sticks.length === n) return;
    const root = $('#touch');
    root.replaceChildren();
    root.classList.toggle('pair', n > 1);
    sticks.length = 0;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'pad';
      el.style.setProperty('--tone', art.paints[i].l);
      el.innerHTML = '<div class="zone"><span><i></i></span></div><button class="b" tabindex="-1">갈고리</button><button class="a" tabindex="-1">손</button><button class="j" tabindex="-1">점프</button>';
      root.append(el);
      const zone = el.firstChild,
        knob = zone.querySelector('i'),
        s = { x: 0, y: 0, tap: {}, id: null };
      const move = (e) => {
        const dx = e.clientX - s.ox,
          dy = e.clientY - s.oy,
          d = Math.hypot(dx, dy),
          k = Math.min(1, 34 / (d || 1));
        knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
        // running is all or nothing, so that a lazy thumb is not slow
        s.x = Math.abs(dx) > 9 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 20) : 0;
        s.y = d > 12 ? (dy * k) / 34 : 0;
      };
      const drop = () => {
        s.id = null;
        s.x = s.y = 0;
        knob.style.transform = '';
      };
      s.drop = () => {
        drop();
        s.tap = {};
        for (const k of ['a', 'b', 'j']) (s[k] = false), el.querySelector('.' + k).classList.remove('held');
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
      for (const k of ['a', 'b', 'j']) {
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
      if (game.status !== 'play') round();
      else if (now - since > 1100) {
        state = 'play';
        left = 0;
        sound.play.count(0);
        banner('', '시작!');
        setTimeout(() => state === 'play' && ($('#banner').hidden = true), 550);
      }
    }
    if (state === 'play') {
      read();
      view.stop -= dt; // a hard blow holds the picture for a moment
      // Once every person is out the machines finish quickly.
      if (view.stop <= 0) left += dt * (match && !game.robots.some((r) => r.human && !r.out) ? 3 : 1);
      if (left >= STEP) {
        while (left >= STEP && state === 'play') {
          left -= STEP;
          game.update(STEP);
        }
        used();
      }
      const p = game.pulse;
      if (state === 'play') sound.tick(p.front !== null ? 0.6 : p.off ? 0 : Math.max(0, 1 - p.t / WARN)), hud();
    }
    view.draw(dt);
    if (state === 'ending' && now - since > (match ? 700 : game.status === 'clear' ? 1700 : 1200)) match ? roundOver() : (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.safeDebug = { get game() { return game; }, get state() { return state; }, get match() { return match; }, brief, again, resume, ending, view };
})();
