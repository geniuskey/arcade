'use strict';
(() => {
  const { Classic, Riddle, Board, solve } = window.Cosmic;
  const { Run, relics, sparks, acts } = window.CosmicJourney;
  const { riddles, today } = window.CosmicRiddles;
  const art = window.CosmicArt,
    sound = window.CosmicSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.CosmicView($('#view'), $('#sky'), calm);
  view.sound = sound.play;
  view.sink = () => {
    const r = $('#light').getBoundingClientRect();
    return r.width ? [(r.x + r.width / 2) / view.scale, (r.y + r.height / 2) / view.scale] : null;
  };

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let mode = 'journey';
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (mode = b.dataset.mode);
  $('#startBtn').onclick = () => {
    intro.classList.remove('active');
    sound.wake();
    if (mode === 'classic') classic();
    else if (mode === 'riddle') shelf();
    else journey();
  };

  // ---------- what is remembered ----------
  const META = '2048_meta',
    RUN = '2048_journey',
    CLASSIC = '2048_classic',
    BEST = '2048_best_4'; // the same key as ever, so old records count
  const read = (key) => {
    try {
      return JSON.parse(ArcadeStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const meta = { seen: false, taught: 0, wins: 0, sparks: 1, solved: {}, day: -1, streak: 0, ...read(META) };
  const keep = () => ArcadeStorage.setItem(META, JSON.stringify(meta));
  const keepRun = () => (run ? ArcadeStorage.setItem(RUN, JSON.stringify(run)) : ArcadeStorage.removeItem(RUN));
  const names = Object.keys(sparks);

  let run = null,
    board = null,
    kind = 'none', // fight | gate | last | classic | riddle
    state = 'menu', // menu | card | play | pause
    queue = [],
    tool = null, // { id, cells }
    since = 0,
    shown = {},
    riddle = null;

  // ---------- small things ----------
  const picture = (id, size = 24) => {
    const s = art.icon(id, size),
      c = document.createElement('canvas');
    c.width = c.height = size;
    c.getContext('2d').drawImage(s.canvas, 0, 0);
    return c;
  };
  const make = (tag, className = '', text) => {
    const e = document.createElement(tag);
    e.className = className;
    if (text) e.innerHTML = text;
    return e;
  };
  for (const b of document.querySelectorAll('#tools button')) b.querySelector('canvas').getContext('2d').drawImage(art.icon({ hint: 'light' }[b.dataset.tool] || b.dataset.tool, 16).canvas, 0, 0);

  const card = $('#card');
  let onConfirm;
  function show({ face, mood = 'calm', tag = '', title, text = '', body, ok, confirm, extra, kind = '' }) {
    state = 'card';
    queue = [];
    tool = null;
    card.className = kind;
    $('#face').hidden = !face;
    if (face) {
      const c = $('#face').getContext('2d');
      c.clearRect(0, 0, 96, 96);
      if (face instanceof HTMLCanvasElement) c.drawImage(face, 0, 0, 96, 96);
      else c.drawImage(art.portrait(face, mood, 88).canvas, 4, 4);
    }
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#body').hidden = !body;
    $('#body').replaceChildren(...(body ? [body].flat() : []));
    $('#ok').hidden = !ok;
    $('#ok').textContent = ok || '';
    onConfirm = confirm;
    $('#more').replaceChildren(
      ...(extra || []).map(([label, action]) => {
        const b = make('button', '', label);
        b.onclick = action;
        return b;
      }),
    );
    $('#hint').hidden = true;
    card.hidden = false;
    card.scrollTop = 0;
    (ok ? $('#ok') : card.querySelector('#body button:not(:disabled)'))?.focus({ preventScroll: true });
    since = performance.now(); // a move still being made must not dismiss the card
  }
  const confirm = () => performance.now() - since > 350 && onConfirm?.();
  $('#ok').onclick = confirm;
  function home() {
    card.hidden = true;
    $('#hud').hidden = true;
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }
  const homeButton = ['메인 화면', home];
  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  function picks(list, action, four) {
    const box = make('div', 'picks' + (four ? ' four' : ''));
    for (const o of list) {
      const b = make('button');
      b.append(picture(o.icon), make('b', '', o.name), make('span', '', o.text));
      if (o.note) b.append(make('i', '', o.note));
      b.disabled = !!o.off;
      if (o.on !== undefined) b.setAttribute('aria-pressed', o.on);
      b.onclick = () => performance.now() - since > 350 && action(o.id, b);
      box.append(b);
    }
    return box;
  }

  // ---------- the journey ----------
  const skies = ['crater', 'observatory', 'galaxy'],
    songs = ['sand', 'ring', 'deep'],
    frames = ['#ff9a4a', '#7ac8f8', '#c07aff'];
  function backdrop(sky = 'galaxy', song = 'map') {
    $('#hud').hidden = true;
    view.load(new Board(), { sky, bare: true });
    sound.song(song);
  }
  function journey() {
    const text = ArcadeStorage.getItem(RUN);
    try {
      run = text ? Run.load(text) : null;
    } catch {
      run = null;
    }
    if (!run) return meta.seen ? setOut() : prologue();
    backdrop(skies[run.act]);
    show({
      face: 'smith',
      tag: `${acts[run.act].name} · ${{ easy: '느긋하게', normal: '보통', hard: '험난하게' }[run.level]}`,
      title: '멈춰 둔 원정이 있습니다',
      text: `심장 <b>${run.hearts}</b>개, 유물 <b>${Object.values(run.relics).reduce((a, b) => a + b, 0)}</b>개와 함께 기다리고 있습니다.`,
      ok: '이어서 가기',
      confirm: () => (run.due ? reward(run.due) : chart()),
      extra: [['새 원정', setOut], homeButton],
    });
  }
  function prologue() {
    backdrop();
    show({
      face: 'heart',
      tag: '은하의 심장',
      title: '2048이 잠든 뒤로',
      text: `은하 한가운데에서 타오르던 별 <b>2048</b>이 조각나 잠들었습니다. 별을 지키던 수호자들은 기억을 잃고, 다가오는 모두를 도둑으로 여깁니다. 당신은 마지막 불씨를 품은 대장장이입니다. 조각을 합쳐 길을 열고, 심장을 다시 빚어 주세요.`,
      ok: '불씨를 고르러 가기',
      confirm() {
        meta.seen = true;
        keep();
        setOut();
      },
      extra: [homeButton],
    });
  }
  let level = 'normal',
    spark = 'sun';
  function setOut() {
    backdrop();
    const bar = make('div', 'levels');
    for (const [id, name] of [['easy', '느긋하게'], ['normal', '보통'], ...(meta.wins ? [['hard', '험난하게']] : [])]) {
      const b = make('button', '', name);
      b.setAttribute('aria-pressed', id === level);
      b.onclick = () => {
        level = id;
        for (const o of bar.children) o.setAttribute('aria-pressed', o === b);
        note();
      };
      bar.append(b);
    }
    const note = () => ($('#text').innerHTML = { easy: '심장 다섯 개. 수호자가 약하고 한 수씩 늦게 움직입니다.', normal: '심장 네 개. 수호자의 다음 행동을 잘 읽어야 합니다.', hard: '심장 세 개. 수호자가 훨씬 튼튼합니다.' }[level]);
    const reason = ['', '첫 은하를 지나면 열립니다.', '두 번째 은하를 지나면 열립니다.', '심장을 깨우면 열립니다.'];
    const list = picks(
      names.map((id, i) => ({ id, icon: id, name: sparks[id][0], text: i < meta.sparks ? sparks[id][1] : reason[i], off: i >= meta.sparks, on: id === spark })),
      (id, b) => {
        spark = id;
        for (const o of list.children) o.setAttribute('aria-pressed', o === b);
        sound.play.take();
      },
      true,
    );
    show({
      tag: '새 원정',
      title: '어떤 불씨를 품을까?',
      body: [bar, list],
      ok: '출발',
      confirm() {
        run = new Run(level, spark, (Math.random() * 2 ** 31) | 0);
        keepRun();
        chart();
      },
      extra: [homeButton],
      kind: 'wide',
    });
    note();
  }

  const labels = { fight: '싸움', elite: '강한 싸움', rest: '쉼터', gate: '수수께끼 문', boss: '은하의 주인' };
  function chart() {
    backdrop(skies[run.act]);
    const box = make('div', 'chart');
    const open = run.open;
    const ys = (row) => run.map[row].map((_, i, l) => (i + 0.5) / l.length);
    let lines = '';
    for (let r = 0; r < 3; r++) ys(r).forEach((y, i) => {
      const to = r === 0 ? (i ? [1, 2] : [0, 1]) : r === 1 ? [i - 1, i, i + 1].filter((k) => k >= 0 && k < 3) : [0];
      for (const k of to) lines += `<path class="${run.row === r && run.spot === i ? 'lit' : ''}" d="M${r * 25 + 12.5} ${y * 100}L${r * 25 + 37.5} ${ys(r + 1)[k] * 100}"/>`;
    });
    box.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>`;
    run.map.forEach((row, r) => {
      const column = make('div');
      row.forEach((n, i) => {
        const b = make('button'),
          foe = n.kind === 'rest' || n.kind === 'gate' ? null : run.foe(n),
          here = run.row === r && run.spot === i,
          can = r === run.row + 1 && open.includes(i);
        const c = make('canvas');
        c.width = c.height = 48;
        const id = foe && (foe.id === 'hares' ? 'hare' : foe.id);
        c.getContext('2d').drawImage(foe ? art.portrait(id, 'calm', 48).canvas : art.icon(n.kind, 48).canvas, 0, 0);
        if (n.kind === 'elite') c.getContext('2d').drawImage(art.icon('elite', 16).canvas, 32, 0);
        b.append(c, foe ? foe.name : labels[n.kind]);
        b.disabled = !can;
        b.className = (can ? 'open' : '') + (here ? ' here' : '');
        b.ariaLabel = `${labels[n.kind]}${foe ? ', ' + foe.name : ''}`;
        b.onclick = () => performance.now() - since > 250 && enter(i);
        column.append(b);
      });
      box.append(column);
    });
    const things = Object.keys(run.relics);
    show({
      tag: `${run.act + 1} / 3 은하 · 심장 ${run.hearts} / ${run.max}`,
      title: acts[run.act].name,
      text: run.row < 0 ? ['붉은 모래 너머로 두 달이 떠 있습니다. 갈 곳을 고르세요.', '숨이 얼어붙는 고리 사이로 뿔 그림자가 스칩니다.', '모든 빛이 가운데로 빨려 듭니다. 심장이 가깝습니다.'][run.act] : '다음 갈 곳을 고르세요.',
      body: [box, ...(things.length ? [stock()] : [])],
      extra: [homeButton],
      kind: 'wide',
    });
    card.querySelector('.chart .open')?.focus({ preventScroll: true });
  }
  function stock() {
    const box = make('div', 'stock');
    box.style.marginTop = '12px';
    for (const id in run.relics) {
      const d = make('div');
      d.append(picture(id, 16), make('span', '', `<b>${relics[id][0]}${run.relics[id] > 1 ? ' ×2' : ''}</b>${relics[id][2]}`));
      box.append(d);
    }
    return box;
  }
  function enter(spot) {
    const n = run.go(spot);
    if (n.kind === 'rest') return rest();
    if (n.kind === 'gate') return gate(n);
    fight(n);
  }
  function rest() {
    sound.play.heal();
    show({
      face: art.icon('rest', 96).canvas,
      tag: '쉼터',
      title: '작은 별의 모닥불',
      text: '불을 쬐는 동안 한 가지를 할 수 있습니다.',
      body: picks(
        [
          { id: 'heal', icon: 'heart', name: '심장 붙이기', text: run.hearts < run.max ? '심장 하나를 되찾습니다.' : '심장이 모두 멀쩡합니다.', note: run.hearts < run.max ? `${run.hearts} → ${run.hearts + 1}` : '', off: run.hearts >= run.max },
          { id: 'glow', icon: 'light', name: '빛 모으기', text: '다음 싸움을 빛 6개를 더 안고 시작합니다.' },
          { id: 'find', icon: 'first', name: '재 뒤지기', text: '두 유물 가운데 하나를 얻습니다.' },
        ],
        (id) => {
          if (id === 'find') return reward(1, 2);
          if (id === 'heal') run.heal(), sound.play.heal();
          else run.glow = 6;
          sound.play.take();
          keepRun();
          chart();
        },
      ),
      kind: 'wide',
    });
  }
  function reward(left, n = 3, note = '') {
    // what is still owed is remembered, in case the page is closed now
    run.due = left;
    keepRun();
    const list = left ? run.offer(n) : [];
    if (!list.length) return (run.due = 0), keepRun(), chart();
    show({
      tag: note || '유물',
      title: left > 1 ? '유물을 두 개 고르세요' : '유물을 하나 고르세요',
      body: picks(
        list.map((id) => ({ id, icon: id, name: relics[id][0], text: relics[id][2], note: run.relics[id] ? '하나 더 겹칩니다' : '' })),
        (id) => {
          run.take(id);
          sound.play.take();
          reward(left - 1, n, note);
        },
      ),
      kind: 'wide',
    });
  }

  function begin(b, options, name) {
    board = b;
    kind = name;
    card.hidden = true;
    state = 'play';
    queue = [];
    tool = null;
    shown = {};
    document.body.className = name === 'fight' ? 'journey' : name === 'classic' ? 'classic solo' : name === 'last' ? 'riddle solo last' : 'riddle solo';
    $('#hud').hidden = false;
    $('#tools').hidden = name === 'last';
    $('#hint').hidden = true;
    view.gray = 0;
    view.load(b, options);
    view.finish();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    hud(true);
  }
  function fight(n = run.node) {
    const f = run.fight(n);
    f.watch = true;
    // the walk to this place is only remembered once the fight is over
    begin(f, { sky: skies[run.act], foe: f.foe, frame: frames[run.act] }, 'fight');
    view.say(f.foe.name, '#ffe27a', true);
    sound.song(n.kind === 'boss' ? 'boss' : songs[run.act]);
    teach();
  }
  const lessons = [
    ['<b>빨간 가장자리</b>에 수호자가 있습니다. 그쪽으로 밀어 같은 수를 합치면 때립니다', (e) => e.some((x) => x.type === 'hit' && x.hit && x.list.length)],
    ['다른 쪽으로 합치면 <b>빛</b>이 모입니다. 빛으로 되돌리기, 자리 바꿈, 망치를 씁니다', (e) => e.some((x) => x.type === 'hit' && x.light)],
    ['수호자의 <b>다음 행동</b>은 미리 보입니다. 표시된 칸을 비우거나 막아 보세요', (e) => e.some((x) => x.type === 'act')],
    ['바위와 얼음은 <b>바로 옆에서 합치면</b> 깨집니다', () => true],
  ];
  function teach(events) {
    if (kind !== 'fight') return;
    if (events && lessons[meta.taught]?.[1](events)) {
      meta.taught++;
      keep();
    }
    hint(lessons[meta.taught]?.[0]);
  }
  function hint(text) {
    $('#hint').hidden = !text || state !== 'play';
    if (text && $('#hint').innerHTML !== text) $('#hint').innerHTML = text;
  }

  const lines = {
    hares: ['오늘 밤은 아무도 못 지나가. / 달이 두 개니까, 눈도 네 개야!', '…맞다. 우리, 떡을 찧던 게 아니라 별을 찧고 있었지.'],
    stag: ['돌아가라. 여기서는 불씨도 언다.', '따뜻하군. 이 뿔에 앉아 있던 별이 기억난다.'],
    lion: ['심장을 훔치러 온 자는 모두 이 갈기에 탔다.', '나는… 지키던 것이 아니라 가두고 있었나.'],
  };
  const speech = (s) => s.split(' / ').map((l) => `<q>${l}</q>`).join('');
  function won() {
    const f = board,
      n = run.node,
      act = run.act,
      count = run.finish(f);
    ArcadePlay.award(0);
    if (n.kind !== 'boss') {
      keepRun();
      return reward(count, 3, n.kind === 'elite' ? '강한 싸움에서 이겼습니다' : `${f.foe.name} 물리침`);
    }
    if (meta.sparks < act + 2) (meta.sparks = act + 2), keep();
    const next = () => {
      if (act === 2) return lastStroke();
      run.nextAct();
      reward(count, 3, `${acts[act].name}를 지났습니다`);
    };
    // finished either way: closing the page here must not cost the victory
    if (act < 2) {
      const later = Run.load(JSON.stringify(run));
      later.nextAct();
      later.due = count;
      ArcadeStorage.setItem(RUN, JSON.stringify(later));
    }
    show({
      face: f.foe.id === 'hares' ? 'hare' : f.foe.id,
      mood: f.memory ? 'happy' : 'hurt',
      tag: `${acts[act].name}의 주인`,
      title: f.memory ? '기억이 돌아왔다' : '길이 열렸다',
      text: f.memory
        ? `${speech(lines[f.foe.id][1])}${f.foe.name}의 눈에 빛이 돌아왔습니다. 이제 이 별은 당신 편입니다.<small>돌아온 기억 ${[0, 1, 2].filter((k) => (run.memories >> k) & 1).length} / 3</small>`
        : `${f.foe.name}${(f.foe.name.charCodeAt(f.foe.name.length - 1) - 0xac00) % 28 ? '은' : '는'} 어둠 속으로 물러났습니다. 끝내 당신을 알아보지 못했습니다.<small>싸우는 동안 ${f.foe.memory} 조각을 빚으면 기억이 돌아옵니다.</small>`,
      ok: act === 2 ? '심장으로' : '계속 가기',
      confirm: next,
    });
  }
  function lost() {
    show({
      face: view.foe.id === 'hares' ? 'hare' : view.foe.id,
      mood: 'happy',
      tag: `${acts[run.act].name} · ${view.foe.name}`,
      title: '불씨가 꺼졌다',
      text: `${['포효는 정해진 만큼 때리면 끊깁니다. 큰 합치기 하나를 아껴 두세요.', '빈칸이 없으면 심장이 부서집니다. 작은 조각부터 정리하세요.', '수호자가 옮겨 갈 자리를 보고 미리 줄을 맞춰 두세요.'][run.moves % 3]}<small>가장 큰 조각 ${Math.max(run.best, board.top)} · 유물 ${Object.values(run.relics).reduce((a, b) => a + b, 0)}개</small>`,
      ok: '이 은하부터 다시',
      confirm: chart,
      extra: [['새 원정', setOut], homeButton],
    });
    run.again();
    keepRun();
  }

  // The very last move is the player's own.
  function lastStroke() {
    const all = run.memories === 7;
    const b = new Board({ rows: ['....', '....', '....', '....'] });
    b.put(4, 1024);
    b.put(7, 1024);
    begin(b, { sky: 'galaxy', frame: '#ffc83c' }, 'last');
    sound.song('map');
    const c = $('#where');
    c.textContent = '은하의 심장';
    hint(all ? '세 수호자가 숨죽여 지켜봅니다. <b>마지막 두 조각</b>을 합치세요' : '<b>마지막 두 조각</b>을 합치세요');
    view.friends = all;
  }
  function ending() {
    const all = run.memories === 7;
    meta.wins++;
    meta.sparks = 4;
    keep();
    ArcadePlay.award(1);
    if (all) ArcadePlay.award(2);
    const moves = run.moves,
      memories = [0, 1, 2].filter((k) => (run.memories >> k) & 1).length;
    run = null;
    keepRun();
    $('#hud').hidden = true;
    const row = make('div', 'friends');
    for (const id of all ? ['hare', 'dusk', 'smith', 'stag', 'lion'] : ['smith']) {
      const c = make('canvas');
      c.width = c.height = 64;
      c.getContext('2d').drawImage(art.portrait(id, 'happy', 64).canvas, 0, 0);
      row.append(c);
    }
    sound.song('dawn');
    show({
      tag: all ? '진짜 결말' : '원정 성공',
      title: all ? '모두의 2048' : '심장이 다시 뛴다',
      text: all
        ? '빛이 은하 끝까지 번지고, 수호자들이 하나둘 곁에 앉았습니다. 이제 심장은 갇힌 보물이 아니라 모두가 둘러앉은 모닥불입니다. 당신의 불씨가 그 한가운데에서 웃고 있습니다.'
        : '2048이 천천히 눈을 떴습니다. 은하는 밝아졌지만 수호자들은 아직 먼 어둠 속에서 떨고 있습니다.',
      body: [row, make('div', '', `<small style="display:block;margin-top:10px;color:#ffe9c8">${moves}수 · 돌아온 기억 ${memories} / 3${all ? '' : ' · 세 은하의 주인에게 모두 기억을 돌려주면 결말이 바뀝니다'}</small>`)],
      ok: '새 원정',
      confirm: setOut,
      extra: [homeButton],
      kind: 'wide dawn',
    });
  }

  // ---------- riddles ----------
  const open = () => {
    let first = riddles.findIndex((_, i) => !meta.solved[i]);
    if (first < 0) first = riddles.length;
    return Math.min(riddles.length, first + 3);
  };
  function shelf() {
    backdrop('sky');
    const day = today(),
      done = meta.day === day.n;
    const grid = make('div', 'riddles'),
      limit = open();
    const next = riddles.findIndex((_, i) => !meta.solved[i]);
    riddles.forEach((r, i) => {
      const s = meta.solved[i],
        b = make('button', s === 2 ? 'done' : s ? 'done aided' : i === next ? 'now' : '', String(i + 1));
      b.disabled = i >= limit && !s;
      b.ariaLabel = `수수께끼 ${i + 1}${s === 2 ? ', 풀었음' : s ? ', 힌트로 풀었음' : ''}`;
      b.onclick = () => pose({ ...r, i });
      grid.append(b);
    });
    show({
      tag: `푼 수수께끼 ${Object.keys(meta.solved).length} / ${riddles.length}`,
      title: '별자리 수수께끼',
      text: '새 조각은 나오지 않습니다. 정해진 수 안에 <b>모든 조각을 하나로</b> 합치세요.',
      body: grid,
      ok: done ? `오늘의 수수께끼 다시 보기 · ${meta.streak}일째` : '오늘의 수수께끼',
      confirm: () => pose({ ...day, day: day.n }),
      extra: [...(next >= 0 ? [[`${next + 1}번 풀기`, () => pose({ ...riddles[next], i: next })]] : []), homeButton],
      kind: 'wide',
    });
  }
  function pose(r) {
    riddle = { ...r, aided: false };
    begin(new Riddle(r), { sky: 'sky', frame: '#8af0ff' }, 'riddle');
    sound.song('calm');
    asks();
  }
  function gate(n) {
    const i = Math.min(riddles.length - 1, 5 + run.act * 7 + (n.seed % 6));
    riddle = { ...riddles[i], gate: true };
    begin(new Riddle(riddle), { sky: 'stairway', frame: '#8a7ae0' }, 'gate');
    sound.song('calm');
    asks();
  }
  const asks = () => {
    const left = board.moves - board.used;
    hint(board.solved ? '' : left ? (board.used ? '' : `<b>${board.moves}수</b> 안에 모든 조각을 하나로 합치세요. 되돌리기는 마음껏 쓸 수 있습니다`) : touch ? '수를 다 썼습니다. 되돌리기로 다른 길을 찾아보세요' : '수를 다 썼습니다. <b>Z</b>로 되돌리거나 <b>R</b>로 처음부터 하세요');
  };
  function solvedRiddle() {
    if (kind === 'gate') return reward(1, 3, '수수께끼 문이 열렸습니다');
    if (riddle.day !== undefined) {
      if (meta.day !== riddle.day) (meta.streak = meta.day === riddle.day - 1 ? meta.streak + 1 : 1), (meta.day = riddle.day);
    } else meta.solved[riddle.i] = Math.max(meta.solved[riddle.i] || 0, riddle.aided ? 1 : 2);
    keep();
    const next = riddle.day === undefined && riddle.i + 1 < riddles.length ? riddle.i + 1 : -1;
    show({
      face: 'smith',
      mood: 'happy',
      tag: riddle.day !== undefined ? `오늘의 수수께끼 · ${meta.streak}일째` : `수수께끼 ${riddle.i + 1}`,
      title: `${board.goal}, 하나가 되었다`,
      text: riddle.aided ? '힌트를 보고 풀었습니다. 힌트 없이 다시 풀면 금빛으로 바뀝니다.' : riddle.day !== undefined ? '내일 새 수수께끼가 뜹니다.' : `${board.moves}수, 가장 짧은 길입니다.`,
      ok: next >= 0 ? '다음 수수께끼' : '수수께끼 고르기',
      confirm: next >= 0 ? () => pose({ ...riddles[next], i: next }) : shelf,
      extra: [...(next >= 0 ? [['고르기', shelf]] : []), homeButton],
    });
  }
  function help() {
    if (kind !== 'riddle' && kind !== 'gate') return;
    // the shortest way from here; if there is none, step back until there is
    let steps = 0;
    for (;;) {
      const s = !board.solved && solve(board, board.moves - board.used);
      if (s) {
        riddle.aided = true;
        hint(`${steps ? `${steps}수 되돌렸습니다. ` : ''}<b>${['위', '오른쪽', '아래', '왼쪽'][s.path[0]]}</b>으로 밀어 보세요`.replace('위</b>으로', '위</b>로').replace('아래</b>으로', '아래</b>로'));
        sound.play.light();
        break;
      }
      if (!board.undo()) break;
      steps++;
    }
    view.finish();
    view.show(view.look());
    hud(true);
  }

  // ---------- the classic game ----------
  function classic(fresh = false) {
    const saved = !fresh && read(CLASSIC);
    let b;
    try {
      b = new Classic((Math.random() * 2 ** 31) | 0, saved || undefined);
    } catch {
      b = new Classic((Math.random() * 2 ** 31) | 0);
    }
    if (b.over) b = new Classic((Math.random() * 2 ** 31) | 0);
    begin(b, { sky: 'galaxy', frame: '#ffc83c' }, 'classic');
    sound.song('calm');
    if (!b.score) hint(touch ? '화면을 밀어 같은 수를 합치세요' : '<b>← ↑ → ↓</b> 같은 수를 합치세요');
  }
  const best = () => Number(ArcadeStorage.getItem(BEST)) || 0;
  function overClassic() {
    ArcadeStorage.removeItem(CLASSIC);
    show({
      face: 'smith',
      mood: 'hurt',
      tag: '클래식',
      title: '더 밀 곳이 없습니다',
      text: `이번 점수 <b>${board.score.toLocaleString()}</b><br />최고 점수 <b>${best().toLocaleString()}</b><small>가장 큰 조각 ${board.top}</small>`,
      ok: '한 판 더',
      confirm: () => classic(true),
      extra: [...(board.last ? [['한 수 되돌리기', () => (undo(true), resume())]] : []), homeButton],
    });
  }

  // ---------- moves ----------
  function step(dir) {
    let events = null,
      then;
    if (kind === 'fight') {
      events = board.move(dir);
      if (events) {
        then = () => {
          if (state !== 'play') return;
          if (board.status === 'won') won();
          else if (board.status === 'lost') lost();
          else teach(events);
        };
      }
    } else {
      const r = kind === 'last' ? board.slide(dir) : board.move(dir);
      if (r && (kind !== 'last' || r.moved)) {
        const cells = () => ({ cells: board.cells.map((t) => t && { ...t }), pits: board.pits });
        const e = { type: 'slide', ...r, view: cells() };
        events = [e];
        if (r.broken?.length) events.push({ type: 'hit', dir, hit: false, list: [], broken: r.broken, eaten: [], view: e.view });
        if (r.spawn) {
          // the new tile must not be seen before the slide has ended
          e.view.cells[r.spawn.at] = null;
          events.push({ type: 'spawn', ...r.spawn, view: cells() });
        }
        then = () => after(r);
      }
    }
    if (!events) return sound.play.nudge(), view.jolt(2);
    sound.play.slide();
    view.play(events, then);
    if (kind === 'classic') {
      if (board.score > best()) ArcadeStorage.setItem(BEST, board.score);
      ArcadeStorage.setItem(CLASSIC, JSON.stringify(board.save()));
      hint('');
    }
  }
  function after(r) {
    if (state !== 'play') return;
    if (kind === 'classic') {
      if (r.won) {
        sound.play.birth();
        view.jolt(8, 0.6, '#ffe27a');
        view.say('2048 완성!', '#ffe27a', true);
      }
      if (board.over) setTimeout(() => state === 'play' && board.over && overClassic(), 700);
    } else if (kind === 'last') {
      if (board.top < 2048) return;
      hint('');
      state = 'dawn';
      sound.play.birth();
      sound.quiet();
      const p = view.spot(board.cells.findIndex((t) => t?.v === 2048));
      for (let i = 0; i < 7; i++) view.rings.push({ x: p[0], y: p[1], t: -i * 0.2, R: 260, color: i % 2 ? '#ffffff' : '#ffc83c' });
      for (let i = 0; i < 5; i++) view.after(i * 0.3, () => (view.burst(...p, '#ffe27a', 60, 240), view.jolt(6, 0.3 + i * 0.14, '#fff3c0')));
      setTimeout(() => state === 'dawn' && ending(), 2300);
    } else {
      asks();
      if (board.solved) sound.play.solved(), view.jolt(4, 0.3, '#8af0ff'), setTimeout(() => state === 'play' && board.solved && solvedRiddle(), 750);
    }
  }
  function undo(force) {
    if (state !== 'play' && !force) return;
    if (kind === 'classic') {
      const b = board.undo();
      if (!b) return sound.play.nudge();
      board = view.board = b;
      ArcadeStorage.setItem(CLASSIC, JSON.stringify(b.save()));
    } else if (!board.undo?.()) return sound.play.nudge();
    queue = [];
    tool = null;
    view.finish();
    view.gray = 0;
    view.show(view.look());
    if (view.foe) view.hop = { t: 0.5, from: view.stands().map((p) => [...p]), to: board.sides.map((s) => view.place(s)) };
    sound.play.undo();
    if (kind !== 'fight' && kind !== 'classic') asks();
    hud(true);
  }
  function choose(id) {
    if (state !== 'play' || view.busy) return;
    if (id === 'undo') return undo();
    if (id === 'hint') return help();
    if (kind !== 'fight') return;
    if (tool?.id === id) return drop();
    if (!board.ready(id)) return sound.play.nudge();
    view.finish();
    tool = { id, cells: [] };
    view.cursor = touch ? -1 : board.cells.findIndex((t) => t);
    hint(id === 'hammer' ? '부술 칸을 고르세요' : '자리를 바꿀 <b>두 칸</b>을 고르세요');
    hud(true);
  }
  function drop() {
    tool = null;
    view.cursor = -1;
    view.chosen = null;
    teach();
    hud(true);
  }
  function aim(i) {
    if (i < 0 || !board.open[i] || board.pits[i]) return;
    tool.cells.push(i);
    if (tool.id === 'swap' && tool.cells.length < 2) {
      view.chosen = i;
      sound.play.light();
      return;
    }
    const events = board.use(tool.id, tool.cells);
    if (!events) {
      tool.cells = [];
      view.chosen = null;
      return sound.play.nudge();
    }
    drop();
    view.play(events);
  }

  // ---------- readouts ----------
  const words = {
    rock: () => '표시된 칸에 운석이 떨어져 바위가 됩니다. 그 칸의 조각은 부서집니다.',
    freeze: () => '표시된 조각이 얼어 움직이지 못합니다. 자리를 비우면 빗나갑니다.',
    pit: () => '표시된 칸에 구멍이 뚫려 조각을 여섯 수 동안 가져갑니다.',
    swap: () => '표시된 두 칸의 자리가 뒤바뀝니다.',
    pull: (i) => `판 전체가 ${['위로', '오른쪽으로', '아래로', '왼쪽으로'][i.dir]} 쏠립니다. 합쳐질 수도 있습니다.`,
    lock: (i) => `${['위', '오른쪽', '아래', '왼쪽'][i.dir]} 방향이 네 수 동안 막힙니다.`,
    shield: (i) => `방패를 듭니다. ${i.n}보다 작은 합치기는 튕겨 냅니다.`,
    walk: () => '빛나는 자리로 옮겨 갑니다.',
    roar: (i) => `포효합니다! <b>${Math.max(0, i.left)}</b>만큼 더 때려 끊지 못하면 심장을 잃습니다.`,
  };
  const set = (id, value, apply) => {
    if (shown[id] === value) return;
    shown[id] = value;
    apply(value);
  };
  function hud(force) {
    if (force) shown = {};
    const now = view.now;
    if (kind === 'fight') {
      set('where', `${run.act + 1} / 3 · ${acts[run.act].name}`, (v) => ($('#where').textContent = v));
      set('hearts', now.hearts, (v) => {
        $('#hearts').replaceChildren(...Array.from({ length: Math.max(run.max, v) }, (_, i) => picture(i < v ? 'heart' : 'husk', 16)));
        $('#hearts').ariaLabel = `심장 ${v}개`;
      });
      set('bag', JSON.stringify(run.relics), () =>
        $('#bag').replaceChildren(
          ...Object.keys(run.relics).map((id) => {
            const s = make('span');
            s.title = `${relics[id][0]}: ${relics[id][2]}`;
            s.append(picture(id, 16));
            if (run.relics[id] > 1) s.append(make('small', '', '2'));
            return s;
          }),
        ),
      );
      set('score', '', () => $('#score').replaceChildren());
      set('light', now.light + '/' + board.cap, () => {
        $('#light').replaceChildren(...Array.from({ length: board.cap }, (_, i) => make('i', i < now.light ? 'on' : '')));
        $('#light').ariaLabel = `빛 ${now.light}`;
      });
      set('name', board.foe.name, (v) => ($('#name').textContent = v));
      set('hp', now.hp, (v) => {
        $('#hp i').style.transform = `scaleX(${v / board.max})`;
        $('#hp span').textContent = `${v} / ${board.max}`;
      });
      const i = now.intent,
        s = now.shield,
        l = now.lock;
      set('next', [i.kind, i.count, i.left, i.dir].join(), () => {
        const c = $('#next canvas').getContext('2d');
        c.clearRect(0, 0, 24, 24);
        c.drawImage(art.icon(i.kind, 24).canvas, 0, 0);
        $('#next b').textContent = i.count > 0 ? `${i.count}수 뒤` : '지금';
        $('#next span').innerHTML = words[i.kind](i);
        $('#next').className = (i.count <= 1 ? 'soon ' : '') + (i.kind === 'roar' ? 'roar' : '');
      });
      set('memory', [board.foe.memory, s && s.need + '.' + s.t, l && l.dir + '.' + l.t].join(), () => {
        const list = [];
        if (s) list.push(`<b>방패</b> ${s.need} 이상만 통합니다 (${s.t}수)`);
        if (l) list.push(`<b>자물쇠</b> ${['위', '오른쪽', '아래', '왼쪽'][l.dir]} 막힘 (${l.t}수)`);
        if (board.foe.memory) list.push(`${board.foe.memory} 조각을 빚으면 기억이 돌아옵니다`);
        $('#memory').innerHTML = list.join('<br />');
      });
      for (const id of ['undo', 'swap', 'hammer']) set(id, [board.ready(id), board.cost(id), tool?.id === id].join(), () => {
        const b = $(`[data-tool=${id}]`);
        b.disabled = !board.ready(id);
        b.classList.toggle('chosen', tool?.id === id);
        b.querySelector('i').textContent = board.cost(id) ? `빛 ${board.cost(id)}` : `${board.gifts}번`;
      });
      return;
    }
    set('hearts', -1, () => ($('#hearts').replaceChildren(), $('#bag').replaceChildren()));
    if (kind === 'classic') {
      set('where', '클래식', (v) => ($('#where').textContent = v));
      set('score', board.score + '/' + best(), () => ($('#score').innerHTML = `점수<b>${board.score.toLocaleString()}</b>최고 ${best().toLocaleString()}`));
      set('undo', !!board.last, (v) => ($('[data-tool=undo]').disabled = !v));
    } else if (kind === 'last') set('score', '', () => $('#score').replaceChildren());
    else {
      set('where', kind === 'gate' ? '수수께끼 문' : riddle.day !== undefined ? '오늘의 수수께끼' : `수수께끼 ${riddle.i + 1}`, (v) => ($('#where').textContent = v));
      set('score', board.moves - board.used + '/' + board.left, () => ($('#score').innerHTML = `남은 수<b>${board.moves - board.used}</b>목표 ${board.goal} 하나`));
      set('undo', board.used, (v) => ($('[data-tool=undo]').disabled = !v));
      $('[data-tool=hint]').disabled = false;
    }
  }

  // ---------- pause ----------
  function pause() {
    if (state !== 'play') return;
    if (kind === 'last') return;
    view.finish();
    if (state !== 'play') return; // the finished move ended the fight
    drop();
    const list = touch
      ? key('밀기', '조각을 한쪽으로 모두 밉니다') + (kind === 'fight' ? key('두드리기', '도구를 고른 뒤 칸을 고릅니다') : '')
      : key('← ↑ → ↓', '조각을 한쪽으로 모두 밉니다') + key('Z', '한 수 되돌리기') + (kind === 'fight' ? key('X · C', '자리 바꿈 · 망치') : kind === 'classic' ? '' : key('H · R', '힌트 · 처음부터'));
    show({
      tag: $('#where').textContent,
      title: '일시 정지',
      text: list,
      body: kind === 'fight' && Object.keys(run.relics).length ? stock() : undefined,
      ok: '계속하기',
      confirm: resume,
      extra: [
        ...(kind === 'fight' ? [['원정 포기', setOut]] : kind === 'classic' ? [['새로 시작', () => classic(true)]] : kind === 'gate' ? [['문 지나치기', () => (keepRun(), chart())]] : [['고르기', shelf]]),
        homeButton,
      ],
      kind: 'wide',
    });
    state = 'pause';
  }
  function resume() {
    card.hidden = true;
    state = 'play';
    document.activeElement?.blur?.();
    if (kind === 'fight') teach();
    else if (kind !== 'classic') asks();
    hud(true);
    if (kind === 'classic' && board.over) overClassic();
  }

  // ---------- keys and fingers ----------
  const ways = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
  const tools = { KeyZ: 'undo', KeyU: 'undo', KeyX: 'swap', KeyC: 'hammer', KeyH: 'hint' };
  const push = (dir) => queue.length < 3 && queue.push(dir);
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (state === 'pause' && ['Escape', 'KeyP'].includes(e.code)) return e.preventDefault(), confirm();
      if (e.code in ways) {
        // arrows walk between the buttons of a card
        e.preventDefault();
        const all = [...card.querySelectorAll('button:not(:disabled):not([hidden])')],
          at = all.indexOf(document.activeElement);
        all[(at + ([1, 2].includes(ways[e.code]) ? 1 : -1) + all.length) % all.length]?.focus();
      } else if (['Enter', 'Space'].includes(e.code) && (e.repeat || !card.contains(document.activeElement))) {
        e.preventDefault();
        if (!e.repeat) confirm();
      }
      return;
    }
    if (e.code === 'Escape' && tool) return drop();
    if (e.code === 'Escape' || e.code === 'KeyP') return pause();
    if (e.code in ways) {
      e.preventDefault();
      if (tool) {
        const w = board.w,
          h = board.h,
          [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][ways[e.code]];
        let x = Math.max(0, view.cursor) % w,
          y = Math.floor(Math.max(0, view.cursor) / w);
        do (x = (x + dx + w) % w), (y = (y + dy + h) % h);
        while (!board.open[y * w + x]);
        view.cursor = y * w + x;
        return;
      }
      if (!e.repeat || !queue.length) push(ways[e.code]);
    } else if (tool && ['Enter', 'Space'].includes(e.code)) e.preventDefault(), aim(view.cursor);
    else if (e.repeat) return;
    else if (e.code in tools) choose(tools[e.code]);
    else if (e.code === 'KeyR' && (kind === 'riddle' || kind === 'gate') && state === 'play') {
      while (board.undo());
      view.finish();
      view.show(view.look());
      asks();
      hud(true);
    }
  });
  let finger = null;
  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.button > 0 || e.target.closest('button')) return;
    if (tool) return aim(view.cell(e.clientX, e.clientY));
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  // A swipe counts as soon as it is clear, without waiting for the finger to leave.
  const swipe = (e, far) => {
    if (!finger || e.pointerId !== finger.id || state !== 'play' || tool) return;
    const dx = e.clientX - finger.x,
      dy = e.clientY - finger.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < far) return;
    push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
    finger = null;
  };
  addEventListener('pointermove', (e) => swipe(e, 26));
  addEventListener('pointerup', (e) => (swipe(e, 14), (finger = null)));
  addEventListener('pointercancel', () => (finger = null));
  for (const b of document.querySelectorAll('#tools button')) b.onclick = () => (b.blur(), choose(b.dataset.tool));
  $('#pause').onclick = () => (state === 'pause' ? confirm() : pause());
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    if (state === 'menu' || !view.board) return;
    if (state === 'pause') return;
    if (state === 'play' && queue.length && !view.busy && !tool && !(view.move && view.move.t < 0.7) && !(board.status && board.status !== 'play')) step(queue.shift());
    sound.tick(state === 'play' && kind === 'fight' && view.now.intent?.kind === 'roar' ? 0.5 + 0.5 / Math.max(1, view.now.intent.count) : 0);
    view.draw(dt);
    if (kind === 'last' && view.friends && (state === 'play' || state === 'dawn')) {
      const { x, y, T } = view.at;
      ['hare', 'stag', 'lion', 'dusk'].forEach((id, i) => {
        const px = [x - 76, x + T * 2 - 32, x + T * 4 + 12, x - 76][i],
          py = [y + 8, y - 72, y + T * 2 - 32, y + T * 2 + 20][i];
        view.c.drawImage(art.portrait(id, 'happy', 64).canvas, Math.round(px), Math.round(py + Math.sin(now / 500 + i) * 3));
      });
    }
    if (state === 'play' && !$('#hud').hidden) hud();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.cosmicDebug = {
    get state() { return state; }, get kind() { return kind; }, get board() { return board; }, get run() { return run; }, set run(r) { run = r; }, get queue() { return queue; },
    meta, view, chart, fight, enter, step, lastStroke, shelf, pose, won, Run,
  };
})();
