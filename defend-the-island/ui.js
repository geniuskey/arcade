'use strict';
(() => {
  const { Siege, islands, towers, ships, works } = window.Island;
  const art = window.IslandArt,
    sound = window.IslandSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.IslandView($('#view'), calm);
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

  let game,
    state = 'menu', // menu | chart | card | play | pause | ending
    here = 0, // the island on the chart
    speed = 1,
    since = 0,
    lastTime = 0,
    left = 0,
    toastTimer;

  // ---------- progress ----------
  const BEST = 'defend_isle_best';
  const TRUE = 20; // medals for the true ending
  const read = () => {
    try {
      const s = JSON.parse(ArcadeStorage.getItem('defend_isle_' + (mode === 'easy' ? 'easy' : 'normal')));
      if (Array.isArray(s?.medals)) return { medals: islands.map((_, i) => s.medals[i] & 7), works: s.works || {}, ended: s.ended };
    } catch {}
    return { medals: islands.map(() => 0), works: {} };
  };
  let log = read();
  const save = () => ArcadeStorage.setItem('defend_isle_' + (mode === 'easy' ? 'easy' : 'normal'), JSON.stringify(log));
  const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
  const medals = () => log.medals.reduce((s, m) => s + bits(m), 0);
  const spent = () => Object.values(log.works).reduce((s, n) => s + n, 0);
  const open = (i) => i === 0 || log.medals[i - 1] & 1;
  const best = () => Number(ArcadeStorage.getItem(BEST)) || 0;

  // ---------- small pictures ----------
  const inks = { k: '#1a1424', y: '#ffd84f', Y: '#c98a1f', w: '#ffffff', s: '#b4aca8', S: '#7d747c', b: '#7fd0ff', B: '#2f86d8', m: '#f6f2d8', M: '#c9c2a0', r: '#cf2f33' };
  const draws = {
    coin: ['..kkkk..', '.kyyyyk.', 'kywyyyYk', 'kywyyyYk', 'kyyyyyYk', 'kyyyyYYk', '.kYYYYk.', '..kkkk..'],
    wall: ['ks.ss.sk', 'kssssssk', 'kSsssSsk', 'kssssssk', 'kssSsssk', 'kssssssk', 'ksSsssSk', 'kkkkkkkk'],
    storm: ['...kkkk..', '..kwwwwk.', '.kwwwwwwk', 'kwwwwwwwk', '.kkkyykk.', '...kyk...', '..kyyyk..', '...kyk...', '...kk....'],
    moon: ['..kkkk..', '.kmmmmk.', 'kmmkkkk.', 'kmmk....', 'kmmk....', 'kmmkkkk.', '.kmmmmk.', '..kkkk..'],
    medal: ['krk..krk', 'krrkkrrk', '.krrrrk.', '..kkkk..', '.kyyyyk.', 'kyywyyYk', 'kywyyyYk', 'kyyyyYYk', '.kYYYYk.', '..kkkk..'],
    zoom: ['.kkkk...', 'kbbbbk..', 'kbwwbk..', 'kbwwbk..', 'kbbbbk..', '.kkkkSk.', '.....kSk', '......kk'],
  };
  const pic = (id) => {
    const rows = draws[id], c = document.createElement('canvas');
    c.width = rows[0].length;
    c.height = rows.length;
    const x = c.getContext('2d');
    rows.forEach((r, j) => [...r].forEach((k, i) => k !== '.' && ((x.fillStyle = inks[k]), x.fillRect(i, j, 1, 1))));
    return c;
  };
  const url = {};
  const icon = (id, off) => `<img class="icon${off ? ' off' : ''}" alt="" src="${(url[id] ??= pic(id).toDataURL())}">`;
  $('#wall i').innerHTML = icon('wall');
  $('#gold i').innerHTML = icon('coin');
  $('#storm i').innerHTML = icon('storm');
  $('#moon i').innerHTML = icon('moon');
  $('#zoom').innerHTML = icon('zoom');
  const copy = (img) => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c;
  };
  const shipPic = (kind) => copy(art.ship(kind, 5.5).img);
  const towerPic = (kind, step) => copy(art.towers[kind][step].img);
  function face(what) {
    const c = $('#face').getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 80, 80);
    const s = what in ships ? art.ship(what, 5.5) : what === 'castle' ? art.castle : art.towers[what][what === 'whirl' ? 1 : 0];
    const k = Math.max(1, Math.floor(76 / Math.max(s.img.width, s.img.height)));
    const fit = Math.min(1, 80 / Math.max(s.img.width, s.img.height)) < 0.8 ? 0.8 : k;
    c.drawImage(s.img, Math.round(40 - (s.img.width * fit) / 2), Math.round(40 - (s.img.height * fit) / 2), s.img.width * fit, s.img.height * fit);
  }

  // ---------- cards ----------
  const card = $('#card');
  let onConfirm;
  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  function show({ look, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !look;
    if (look) face(look);
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#ok').textContent = ok;
    onConfirm = confirm;
    $('#more').replaceChildren(...(extra || []).map(([label, action]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = action;
      return b;
    }));
    card.hidden = false;
    card.scrollTop = 0;
    $('#toast').hidden = true;
    letGo();
    $('#ok').focus({ preventScroll: true });
    // A key still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  function confirm() {
    if (performance.now() - since < 400) return;
    onConfirm();
  }
  $('#ok').onclick = confirm;
  function resume() {
    card.hidden = true;
    document.activeElement?.blur();
    state = 'play';
    lastTime = left = 0;
  }
  function home() {
    card.hidden = $('#chart').hidden = true;
    close();
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }
  const homeButton = ['메인 화면', home];

  function begin() {
    log = read();
    if (mode === 'endless') return sail(-1);
    const next = log.medals.findIndex((m) => !(m & 1));
    here = next < 0 ? islands.length - 1 : next;
    if (medals()) return chart();
    state = 'card';
    game = null;
    $('#hud').hidden = true;
    show({
      look: 'castle',
      tag: '물때지기',
      title: '달의 종이 사라졌다',
      text: '섬들의 밀물과 썰물을 지켜 온 <b>달의 종</b>을 붉은 돛 함대가 훔쳐 갔습니다. 물때가 제멋대로 바뀌는 바다에서, 마지막 물때지기인 당신이 여덟 섬을 지키며 종을 뒤쫓습니다.',
      ok: '바다 지도 펴기',
      confirm: chart,
      extra: [homeButton],
    });
  }

  // ---------- the sea chart ----------
  let shop = false;
  function chart() {
    card.hidden = true;
    close();
    game = null;
    state = 'chart';
    shop = false;
    $('#chart').hidden = false;
    $('#hud').hidden = true;
    sound.song('chart');
    drawMap();
    panel();
    $('#isles').children[here].focus({ preventScroll: true });
  }
  function drawMap() {
    const c = $('#map'), box = $('#sheetmap').getBoundingClientRect();
    c.width = Math.round(box.width / 2);
    c.height = Math.round(box.height / 2);
    const x = c.getContext('2d'), W = c.width, H = c.height, sea = art.sea(['#0e4f8c', '#125d9c', '#1a70ab', '#4fb0d0'])[0];
    for (let j = 0; j < H; j += art.SEA) for (let i = 0; i < W; i += art.SEA) x.drawImage(sea, i, j);
    const spot = (i) => [Math.round((islands[i].at[0] / 100) * W), Math.round((islands[i].at[1] / 100) * H)];
    for (let i = 1; i < islands.length; i++) {
      const [a, b] = spot(i - 1), [u, v] = spot(i), n = Math.hypot(u - a, v - b) / 7;
      x.fillStyle = open(i) ? '#ffe9a8' : '#6fa3c4';
      for (let k = 0; k < n; k++) x.fillRect(Math.round(a + ((u - a) * k) / n), Math.round(b + ((v - b) * k) / n), 3, 2);
    }
    const tone = { ',': '#3fc4c4', '.': '#f0dca0', p: '#d3ae6e', g: '#57a83c', y: '#3c8a3a', o: '#62b043', T: '#86c94e', C: '#b5aca6', r: '#756a78' };
    islands.forEach((isle, i) => {
      const [u, v] = spot(i), rows = isle.map.trim().split('\n'), s = W < 260 ? 1 : 1.5;
      rows.forEach((r, j) => [...r].forEach((ch, k) => {
        if (!tone[ch]) return;
        const px = Math.round(u + (k - j) * 2 * s), py = Math.round(v + (k + j - 17) * s), up = 'gyoTCp'.includes(ch) ? 4 : 0;
        if (up) (x.fillStyle = '#5a5162'), x.fillRect(px - 2, py - up + 2, 5, up + 1);
        x.fillStyle = tone[ch];
        x.fillRect(px - 2, py - up, 5, 3);
        if (ch === 'y') (x.fillStyle = '#7cc94a'), x.fillRect(px - 1, py - 8, 4, 2);
      }));
      // the castle: three towers and a flag
      const j = rows.findIndex((r) => r.includes('C')) + 1, k = rows[j].indexOf('C') + 1, px = Math.round(u + (k - j) * 2 * s), py = Math.round(v + (k + j - 17) * s);
      for (const [a, b, w, h] of [[-8, 0, 5, 10], [-3, 2, 8, 15], [5, 0, 5, 10]]) {
        x.fillStyle = '#c4bbb6', x.fillRect(px + a, py + b - h, w, h);
        x.fillStyle = '#857b80', x.fillRect(px + a + Math.ceil(w / 2), py + b - h, w >> 1, h);
        x.fillStyle = '#efe8df', x.fillRect(px + a, py + b - h, w, 1);
      }
      x.fillStyle = '#3f6bff', x.fillRect(px + 1, py - 19, 6, 4), (x.fillStyle = '#efe8df'), x.fillRect(px, py - 19, 1, 6);
      if (!open(i)) {
        x.fillStyle = '#dcebee';
        for (let k = 0; k < 120; k++) {
          const a = art.hash(k, i) * 6.28, d = Math.sqrt(art.hash(k, i, 2)) * 34 * s;
          x.globalAlpha = 0.4;
          x.fillRect(Math.round(u + Math.cos(a) * d) - 5, Math.round(v + Math.sin(a) * d * 0.5) - 1, 12, 3);
        }
        x.globalAlpha = 1;
      }
    });
    $('#isles').replaceChildren(...islands.map((isle, i) => {
      const b = document.createElement('button');
      b.style.left = isle.at[0] + '%';
      b.style.top = isle.at[1] + '%';
      b.disabled = !open(i);
      b.className = i === here ? 'here' : '';
      b.innerHTML = `<span>${open(i) ? isle.name : '???'}</span><em>${[0, 1, 2].map((n) => icon('medal', !(log.medals[i] & (1 << n)))).join('')}</em>`;
      b.onclick = () => {
        if (here === i && !shop && performance.now() - picked > 250) return sail(i);
        here = i;
        shop = false;
        picked = performance.now();
        sound.play.pick();
        for (const o of $('#isles').children) o.classList.toggle('here', o === b);
        panel();
      };
      b.onfocus = () => here !== i && b.matches(':focus-visible') && b.onclick();
      return b;
    }));
  }
  let picked = 0;
  const spare = () => medals() - spent();
  function panel() {
    const p = $('#panel'), isle = islands[here];
    p.className = shop ? 'shop' : '';
    if (shop) {
      p.innerHTML = `<h2>성 고치기</h2><p class="have">${icon('medal')} 쓸 수 있는 훈장 <b>${spare()}</b></p><ul>${Object.entries(works)
        .map(([k, w]) => {
          const n = log.works[k] || 0;
          return `<li><div><b>${w.name}</b><small>${w.about}</small></div><span class="pips">${'<i></i>'.repeat(n)}${'<i class="gone"></i>'.repeat(w.steps - n)}</span><button data-work="${k}" ${n >= w.steps || !spare() ? 'disabled' : ''} aria-label="${w.name} 올리기">+</button></li>`;
        })
        .join('')}</ul><div class="acts"><button id="back">지도로</button><button id="undo" ${spent() ? '' : 'disabled'}>모두 되돌리기</button></div>`;
      for (const b of p.querySelectorAll('[data-work]')) b.onclick = () => {
        log.works[b.dataset.work] = (log.works[b.dataset.work] || 0) + 1;
        save();
        sound.play.upgrade();
        const id = b.dataset.work;
        panel();
        p.querySelector(`[data-work="${id}"]:not(:disabled)`)?.focus();
      };
      p.querySelector('#undo').onclick = () => ((log.works = {}), save(), sound.play.sell(), panel());
      p.querySelector('#back').onclick = () => ((shop = false), panel());
      return;
    }
    const m = log.medals[here], goals = ['섬 지키기', '성벽 4분의 3 넘게 남기기', isle.goal[2]];
    p.innerHTML = `<h2>${isle.name}</h2><p>${isle.about}</p><ol>${goals.map((g, i) => `<li class="${m & (1 << i) ? 'got' : ''}">${icon('medal', !(m & (1 << i)))}${g}</li>`).join('')}</ol><div class="acts"><button id="go" class="main">출항</button><button id="shop">성 고치기${spare() ? ` <b>${spare()}</b>` : ''}</button><button id="leave">메인 화면</button></div>`;
    p.querySelector('#go').onclick = () => sail(here);
    p.querySelector('#shop').onclick = () => ((shop = true), panel());
    p.querySelector('#leave').onclick = home;
  }
  addEventListener('resize', () => state === 'chart' && drawMap());

  // ---------- a siege ----------
  const songFor = (i) => (i < 0 ? 'fire' : ['shore', 'shore', 'mist', 'shore', 'shore', 'fire', 'fire', 'mist'][i]);
  function sail(index) {
    $('#chart').hidden = true;
    $('#hud').hidden = false;
    game = new Siege(index, { mode: mode === 'easy' ? 'easy' : 'normal', perks: log.works, emit: hear });
    view.load(game);
    sound.song(songFor(index));
    close();
    speed = 1;
    aiming(false);
    setup();
    hud();
    state = 'card';
    const isle = game.island, fresh = isle.towers.map((k) => `<span class="new">새 탑 <b>${towers[k].name}</b>${towers[k].about}</span>`).join('');
    if (index < 0)
      return show({
        look: 'G',
        tag: best() ? `최고 ${best()}물결` : '끝없는 공성',
        title: isle.name,
        text: isle.about + controls(),
        ok: '맞서기',
        confirm: resume,
        extra: [homeButton],
      });
    show({
      look: isle.towers.at(-1) || ['b', 'G'][index - 6] || 'castle',
      tag: `${index + 1}번째 섬`,
      title: isle.name,
      text: isle.about + fresh + (index === 0 ? controls() : `<small>도전 · ${isle.goal[2]}</small>`),
      ok: '섬으로',
      confirm: resume,
      extra: [['바다 지도', chart]],
    });
  }
  const controls = () => (touch ? key('두드리기', '노란 자리에 탑 짓기') + key('꾹 누르기', '성의 대포로 직접 쏘기') : key('클릭', '노란 자리에 탑 짓기') + key('바다 클릭', '성의 대포로 직접 쏘기'));
  function pause() {
    if (state !== 'play') return;
    close();
    aiming(false);
    state = 'pause';
    sound.quiet();
    const i = game.index;
    show({
      tag: game.endless ? `${game.wave}물결` : `${i + 1}번째 섬 · 물결 ${game.wave}/${game.island.waves.length}`,
      title: '일시 정지',
      text: touch
        ? key('두드리기', '탑 짓기 · 고르기') + key('꾹 누르기', '성의 대포') + key('끌기', '지도 움직이기')
        : key('클릭 · SPACE', '성의 대포') + key('방향키 · Enter', '자리 고르기') + key('N', '다음 물결') + key('Q · E', '폭풍 · 달의 부름') + key('F', '빠르기'),
      ok: '계속하기',
      confirm: resume,
      extra: [['다시 시작', () => again(i)], i < 0 ? homeButton : ['바다 지도', chart]],
      kind: 'plain',
    });
  }
  function again(i) {
    sail(i);
    since = 0;
    resume();
  }
  function won() {
    state = 'card';
    const i = game.index, got = game.medals(), goals = ['섬 지키기', '성벽 4분의 3 넘게 남기기', islands[i].goal[2]];
    const before = medals();
    got.forEach((ok, n) => ok && (log.medals[i] |= 1 << n));
    save();
    if (i === 0) ArcadePlay.award(0);
    if (i === islands.length - 1) ArcadePlay.award(1);
    const full = mode === 'normal' && medals() >= TRUE;
    if (full) ArcadePlay.award(2);
    const c = game.count, list = `<ol>${goals.map((g, n) => `<li class="${got[n] ? 'got' : ''}">${icon('medal', !got[n])}${g}</li>`).join('')}</ol>`;
    const next = i + 1 < islands.length ? i + 1 : -1;
    const go = () => {
      if (i === islands.length - 1 || (full && !log.ended)) return ending();
      here = next < 0 ? i : next;
      chart();
    };
    show({
      look: 'castle',
      tag: `남은 성벽 ${game.castle} / ${game.max}`,
      title: '섬을 지켰다',
      text: list + `<small>가라앉힌 배 ${c.sunk}척 · 대포로 ${c.hero}번 · 밀물에 ${c.drown}명${medals() > before ? ` · 새 훈장 ${medals() - before}개` : ''}</small>`,
      ok: i === islands.length - 1 ? '종을 울리러 가기' : '바다 지도',
      confirm: go,
      extra: [['다시 하기', () => again(i)]],
    });
  }
  function ending() {
    const full = medals() >= TRUE;
    if (full) log.ended = true;
    save();
    sound.play.home();
    state = 'card';
    $('#chart').hidden = true;
    show({
      look: 'bell',
      tag: full ? '진짜 결말' : '돌아온 물때',
      title: full ? '달이 섬에 내려왔다' : '달의 종이 울린다',
      text: full
        ? '훈장이 스무 개 넘게 빛나던 밤, 종소리에 답하듯 달이 수면까지 내려왔다. 붉은 돛의 선원들도 돛을 내리고 그 빛을 바라보았다. 물때지기는 종지기를 새로 뽑았다. 어제까지 해적이던 이들 가운데서.'
        : `유령선이 가라앉자 종소리가 온 바다에 퍼졌다. 물이 제때 들고 제때 난다. 하지만 종에는 아직 금이 가 있다. <b>훈장 ${TRUE}개</b>를 모으면 종이 온전해질까?`,
      ok: '바다 지도',
      confirm: chart,
      extra: [homeButton],
      kind: 'dawn',
    });
  }
  const tips = {
    boss: '대장 배에는 갑옷이 있습니다. 작살포나 구포처럼 한 방이 큰 탑을 물길 가까이 세우고, 폭풍을 아껴 두세요.',
    fog: '안개 배는 등대가 비춰야 겨눌 수 있습니다. 물길 앞쪽에 등대를 하나 더 세워 보세요.',
    man: '뭍에 오른 해적이 성문까지 닿았습니다. 길목에 대포와 주막, 기름 솥을 두면 발이 묶입니다.',
    ship: '배가 해변에 닿기 전에 가라앉혀야 합니다. 해변보다 물길 쪽에 쇠뇌를 두고, 대포로 직접 거드세요.',
    fire: '불배는 가까운 탑에 부딪힙니다. 멀리서 쇠뇌로 먼저 맞히거나 종탑으로 탑을 깨우세요.',
  };
  let culprit = 'man',
    tides = 0; // explained a few times, then only named
  function lost() {
    state = 'card';
    const i = game.index, w = game.wave;
    if (i < 0) {
      const old = best(), record = w > old;
      if (record) ArcadeStorage.setItem(BEST, w);
      return show({ look: 'G', tag: record ? '최고 기록' : `최고 ${old}물결`, title: `${w}물결`, text: `${tips[culprit]}<small>가라앉힌 배 ${game.count.sunk}척 · 대포로 ${game.count.hero}번</small>`, ok: '다시 맞서기', confirm: () => again(-1), extra: [homeButton] });
    }
    show({ look: { boss: game.foes.find((f) => f.boss)?.kind || 'I', fog: 'f', fire: 'b', ship: 's', man: 's' }[culprit], tag: `${islands[i].name} · 물결 ${w}/${islands[i].waves.length}`, title: '성문이 열렸다', text: tips[culprit] + (spare() > 0 ? '<small>쓰지 않은 훈장이 있습니다. 바다 지도에서 성을 고쳐 보세요.</small>' : ''), ok: '다시 지키기', confirm: () => again(i), extra: [['바다 지도', chart]] });
  }

  function toast(text, tone = '', long = 2000) {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), long);
  }

  // ---------- events from the game ----------
  function hear(name, data) {
    view.hear(name, data);
    const s = sound.play;
    if (name === 'launch') data.boss && (s.bosscome(), toast(`${data.name}이 나타났다!`, 'bad', 3000), sound.song('boss'));
    else s[name]?.(data);
    if (name === 'sink' && data.boss) sound.song(songFor(game.index)), toast(`${data.name} 격침!`, 'gold', 3000);
    else if (name === 'tide') toast(data === 'high' ? (tides++ < 3 ? '밀물 · 배가 해변까지 들어옵니다' : '밀물') : tides++ < 3 ? '썰물 · 배가 멀리 내리고, 갯벌의 배는 좌초합니다' : '썰물');
    else if (name === 'haunt') toast('유령선이 물길을 갈아탔다', 'bad');
    else if (name === 'wave' && !game.endless && data === game.island.waves.length) toast('마지막 물결!', 'bad');
    else if (name === 'wound') {
      culprit = data.boss ? 'boss' : data.fire ? 'fire' : game.foes.some((f) => f.fog && !f.seen) ? 'fog' : game.foes.some((f) => f.boss) ? 'boss' : data.ship ? 'ship' : 'man';
      if (touch) navigator.vibrate?.(30);
      $('#wall').classList.remove('hit');
      void $('#wall').offsetWidth;
      $('#wall').classList.add('hit');
    } else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      close();
      aiming(false);
    }
  }

  // ---------- readings ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  const about = { s: '해적 셋을 태운 배', l: '가장 빠른 배', g: '단단하고 많이 태운 배', f: '불빛이 닿아야 보이는 배', u: '탑을 쏘아 멈추는 배', b: '탑에 부딪혀 불을 지르는 배', I: '갑옷을 두른 대장 배', K: '촉수로 탑을 붙잡는 대장 배', G: '물때마다 물길을 바꾸는 대장 배' };
  function setup() {
    for (const k in small) delete small[k];
    $('#storm').hidden = !game.storms;
    $('#moon').hidden = !game.moon;
    $('#zoom').hidden = !touch;
    $('#hint').hidden = true;
    $('#boss').hidden = true;
  }
  function hud() {
    const g = game;
    if (set('wall', g.castle)) ($('#wall b').textContent = g.castle), $('#wall').classList.toggle('low', g.castle < g.max * 0.35);
    if (set('gold', Math.floor(g.gold))) ($('#gold b').textContent = Math.floor(g.gold)), refresh();
    if (set('tide', g.tide)) ($('#tide b').textContent = g.tide === 'high' ? '밀물' : '썰물'), ($('#tide').className = g.tide);
    if (set('turn', g.wave ? Math.ceil(g.turn) : -1)) $('#tide small').textContent = g.wave ? `${g.tide === 'high' ? '썰물' : '밀물'}까지 ${Math.ceil(g.turn)}` : '';
    if (set('soon', g.wave > 0 && g.turn < 5)) $('#tide').classList.toggle('soon', g.turn < 5);
    if (set('level', Math.round(g.water * 20))) $('#tide i').style.setProperty('--fill', g.water);
    if (set('speed', speed)) $('#speed').textContent = speed + '×';
    const total = g.island.waves.length, more = g.endless || g.wave < total;
    if (set('wave', g.wave)) {
      $('#count').innerHTML = g.endless ? `<b>${g.wave}</b>물결` : `물결 <b>${g.wave}</b>/${total}`;
      const kinds = {};
      for (const p of g.plan(g.wave)) kinds[p.kind] = (kinds[p.kind] || 0) + p.n;
      $('#fleet').replaceChildren(...Object.entries(kinds).map(([k, n]) => {
        const b = document.createElement('button');
        b.append(shipPic(k), '×' + n);
        b.title = b.ariaLabel = `${ships[k].name} ${n}척. ${about[k]}`;
        b.onclick = () => (toast(`${ships[k].name} · ${about[k]}`), b.blur());
        return b;
      }));
      $('#next').classList.toggle('last', !more);
    }
    const rest = !g.wave ? 'start' : !more ? 'none' : g.rest === Infinity ? 'none' : Math.ceil(g.rest);
    if (set('rest', rest)) {
      const b = $('#call');
      b.hidden = rest === 'none';
      b.innerHTML = rest === 'start' ? '물결 시작' : `앞당기기 <small>+${rest > 3 ? rest : 0}</small>`;
      b.style.setProperty('--fill', rest === 'start' ? 1 : 1 - rest / 30);
      b.classList.toggle('glow', rest === 'start' && (g.built || 0) > 1);
    }
    for (const [id, wait, full] of [['storm', g.stormWait, 48], ['moon', g.moonWait, 60]]) if (set(id, Math.ceil(wait * 4))) {
      $('#' + id).style.setProperty('--fill', 1 - wait / full);
      $('#' + id).classList.toggle('wait', wait > 0);
    }
    const boss = g.foes.find((f) => f.boss);
    if (set('boss', boss ? Math.ceil((boss.hp / boss.max) * 100) : -1)) {
      $('#boss').hidden = !boss;
      if (boss) ($('#boss small').textContent = boss.name), $('#boss i').style.setProperty('--fill', boss.hp / boss.max);
    }
    let hint = '';
    if (g.index === 0 && state === 'play' && menu.hidden) {
      if (!g.built) hint = touch ? '노란 자리를 두드려 탑을 지으세요' : '노란 자리를 눌러 탑을 지으세요';
      else if (!g.wave) hint = g.gold >= 60 ? '물길 가까이에 하나 더 짓고, 물결을 시작하세요' : '준비되면 물결을 시작하세요';
      else if (!hero && g.foes.some((f) => f.ship)) hint = touch ? '배를 꾹 누르면 성의 대포가 쏩니다' : '배를 누르고 있으면 성의 대포가 쏩니다';
    }
    if (set('hint', hint)) ($('#hint').textContent = hint), ($('#hint').hidden = !hint);
  }
  let hero = 0; // shots fired by hand so far

  // ---------- the tower menu ----------
  const menu = $('#menu');
  let opened = 0,
    spot = null,
    trying = null; // what the ring shows on a touch screen before the second tap
  const reach = (s, kind, step) => towers[kind].steps[step].range * (s.kind === 'T' ? 1.12 : 1);
  function ring(kind, step) {
    if (!spot) return; // the menu closed under the pointer
    const s = towers[kind].steps[step];
    view.ring = { x: spot.x, y: spot.y, r: reach(spot, kind, step), min: s.min, c: '#ffe27a' };
  }
  const traits = (kind, step) => {
    const s = towers[kind].steps[step], list = [];
    if (s.dmg && !s.men) list.push(`위력 ${s.dmg}${s.shots ? '×' + s.shots : ''}`, `${s.every}초마다`);
    if (s.men) list.push(`${s.men}명`, `체력 ${s.hp}`, `위력 ${s.dmg}`);
    if (s.ray) list.push(`초당 ${s.ray}`);
    if (s.burn) list.push(`초당 ${s.burn}`);
    if (s.grind) list.push(`초당 ${s.grind}`);
    if (s.slow) list.push(`느려짐 ${Math.round(s.slow * 100)}%`);
    if (s.mark) list.push(`피해 +${Math.round(s.mark * 100)}%`);
    if (s.haste) list.push(`빠르기 +${Math.round(s.haste * 100)}%`);
    if (s.might) list.push(`위력 +${Math.round(s.might * 100)}%`);
    return list.join(' · ');
  };
  function pick(s) {
    if (spot === s && !menu.hidden) return close();
    spot = view.picked = s;
    trying = null;
    sound.play.pick();
    const items = [], t = s.tower;
    let head;
    if (!t) {
      head = `<b>${{ T: '높은 자리 · 사거리 +12%', o: '풀밭', r: '암초', w: '바다', W: '여울 · 썰물엔 쉽니다' }[s.kind]}</b>`;
      for (const k of game.kinds) if (!!towers[k].sea === s.sea) items.push({ kind: k, step: 0, name: towers[k].name, text: towers[k].about, act: () => game.build(s, k) });
      view.ring = null;
    } else {
      const def = towers[t.kind], now = def.steps[t.step];
      head = `<b>${now.name || def.name}</b><small>${traits(t.kind, t.step)}</small>`;
      for (const n of t.step === 0 ? [1] : t.step === 1 ? [2, 3] : []) items.push({ kind: t.kind, step: n, name: def.steps[n].name || '강화', text: def.steps[n].about || traits(t.kind, n), act: () => game.upgrade(s, n) });
      ring(t.kind, t.step);
    }
    menu.innerHTML = `<header>${head}<button class="x" aria-label="닫기">×</button></header><div class="items"></div><p></p>`;
    menu.querySelector('.x').onclick = close;
    const say = (it) => (menu.querySelector('p').textContent = it ? it.text + (it.step ? '' : ` ${traits(it.kind, it.step)}`) : t ? towers[t.kind].steps[t.step].about || def(t) : items.length ? '' : '아직 여기에 지을 탑이 없습니다.');
    const def = (t) => towers[t.kind].about;
    items.forEach((it, i) => {
      const b = document.createElement('button');
      const cost = game.cost(it.kind, it.step);
      b.dataset.cost = cost;
      b.append(towerPic(it.kind, it.step));
      b.insertAdjacentHTML('beforeend', `<b>${it.name}</b><span>${icon('coin')}${cost}</span>${touch ? '' : `<kbd>${i + 1}</kbd>`}`);
      const look = () => (say(it), ring(it.kind, it.step));
      b.onmouseenter = b.onfocus = look;
      b.onmouseleave = () => t && (say(), ring(t.kind, t.step));
      let finger = false;
      b.onpointerdown = (e) => (finger = e.pointerType === 'touch');
      b.onclick = (e) => {
        // The tap that opened the menu can also land on it.
        if (ghost(e)) return;
        if ((finger || e.pointerType === 'touch') && trying !== it) {
          trying = it;
          for (const o of menu.querySelectorAll('.items button')) o.classList.toggle('try', o === b);
          return look();
        }
        if (!it.act()) return sound.play.no(), b.classList.remove('no'), void b.offsetWidth, b.classList.add('no');
        close();
      };
      menu.querySelector('.items').append(b);
    });
    if (t) {
      const b = document.createElement('button');
      b.className = 'sell';
      b.innerHTML = `<b>팔기</b><span>${icon('coin')}+${game.price(s)}</span>`;
      b.onclick = (e) => ghost(e) || (game.sell(s), close());
      menu.querySelector('.items').append(b);
    }
    say(items.length && !t ? items[0] : null);
    if (!t && items.length) ring(items[0].kind, 0);
    menu.hidden = false;
    opened = performance.now();
    // Never over the plot it is about.
    menu.classList.remove('high');
    const r = menu.getBoundingClientRect(), [px, py] = view.place(s.x, s.y, view.ground(s.x, s.y));
    menu.classList.toggle('high', px > r.left - 30 && px < r.right + 30 && py > r.top - 30);
    menu.classList.toggle('left', px > innerWidth / 2);
    document.body.classList.add('picking');
    refresh();
  }
  const ghost = (e) => e.detail && e.pointerType !== 'mouse' && performance.now() - opened < 300;
  function refresh() {
    if (!menu.hidden) for (const b of menu.querySelectorAll('[data-cost]')) b.classList.toggle('poor', +b.dataset.cost > game.gold);
  }
  function close() {
    menu.hidden = true;
    document.body.classList.remove('picking');
    spot = view.picked = view.ring = null;
    if (menu.contains(document.activeElement)) document.activeElement.blur();
  }

  // ---------- aiming ----------
  let firing = false,
    byKeys = false;
  // Without a pointer the gunner picks the enemy nearest to the gate and leads it.
  function lead() {
    const g = game, list = g.foes.filter((f) => g.visible(f) && f.x > -1 && f.y > -1 && f.x < 18 && f.y < 18).sort((a, b) => g.left(a) - g.left(b));
    const f = list[0];
    if (!f) return null;
    const d = Math.hypot(f.x - g.keep.x, f.y - g.keep.y), go = f.stuck || f.landed || f.foe || f.held > 0 ? 0 : f.speed * (1 - f.slow) * (0.32 + d * 0.055);
    return { x: f.x + Math.cos(f.dir) * go, y: f.y + Math.sin(f.dir) * go };
  }
  function shoot() {
    if (byKeys) view.pointer = lead() || view.pointer;
    const p = view.pointer;
    if (p && (!byKeys || lead()) && game.fire(p.x, p.y)) hero++;
  }
  function aiming(on) {
    view.aiming = on;
    $('#storm').classList.toggle('armed', on);
  }
  function thunder() {
    if (game.stormWait || !game.storms) return sound.play.no();
    if (view.aiming) return aiming(false);
    if (byKeys) {
      const p = lead();
      return p ? void game.thunder(p.x, p.y) : sound.play.no();
    }
    aiming(true);
    if (touch) toast('폭풍을 내리칠 곳을 두드리세요');
  }
  const moon = () => game.moon && !game.moonWait && game.wave ? game.pull() : sound.play.no();
  const call = () => game.call() || sound.play.no();
  const faster = () => (speed = (speed % 3) + 1);
  const quietly = (f) => (e) => {
    if (state === 'play') f();
    e.currentTarget.blur();
  };
  $('#call').onclick = quietly(call);
  $('#storm').onclick = quietly(thunder);
  $('#moon').onclick = quietly(moon);
  $('#speed').onclick = quietly(faster);
  $('#pause').onclick = pause;
  $('#zoom').onclick = quietly(() => view.look(1) || (view.look(-9), 0));

  // ---------- pointer ----------
  const canvas = $('#view'),
    fingers = new Map();
  let pinch = 0;
  const aim = (e) => {
    byKeys = false;
    view.pointer = view.pick(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'play') return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    const f = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now(), way: null, touch: e.pointerType === 'touch', spot: view.spot(e.clientX, e.clientY) };
    fingers.set(e.pointerId, f);
    if (fingers.size === 2) {
      firing = false;
      for (const o of fingers.values()) o.way = 'pinch';
      const [a, b] = [...fingers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
      return;
    }
    if (e.button > 0) return void (f.way = 'pan');
    aim(e);
    if (view.aiming) {
      f.way = 'done';
      game.thunder(view.pointer.x, view.pointer.y);
      return aiming(false);
    }
    if (f.touch) return; // decided by what the finger does next
    if (f.spot) (f.way = 'done'), pick(f.spot);
    else if (!menu.hidden) (f.way = 'done'), close();
    else (f.way = 'fire'), (firing = true), shoot();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (state !== 'play') return;
    const f = fingers.get(e.pointerId);
    if (!f) {
      if (e.pointerType !== 'touch') aim(e), (view.cross = true), (canvas.style.cursor = view.spot(e.clientX, e.clientY) ? 'pointer' : 'none');
      return;
    }
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    (f.x = e.clientX), (f.y = e.clientY);
    if (f.way === 'pinch' && fingers.size === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > pinch * 1.25) view.look(1), (pinch = d);
      else if (d < pinch * 0.8) view.look(-1), (pinch = d);
      return;
    }
    if (!f.way && Math.hypot(f.x - f.sx, f.y - f.sy) > 9) f.way = view.wide ? 'pan' : 'fire';
    if (f.way === 'pan') view.pan(dx, dy);
    else if (f.way === 'fire') aim(e), (firing = true);
  });
  for (const type of ['pointerup', 'pointercancel'])
    canvas.addEventListener(type, (e) => {
      const f = fingers.get(e.pointerId);
      fingers.delete(e.pointerId);
      firing = false;
      if (!f || state !== 'play' || type === 'pointercancel' || f.way) return;
      // A plain tap: a plot, or one shot.
      if (f.spot) pick(f.spot);
      else if (!menu.hidden) close();
      else aim(e), shoot();
    });
  canvas.addEventListener('pointerleave', () => (view.cross = false));
  canvas.addEventListener('wheel', (e) => state === 'play' && (e.preventDefault(), view.look(e.deltaY < 0 ? 1 : -1)), { passive: false });
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());
  function letGo() {
    fingers.clear();
    firing = false;
  }

  // ---------- keys ----------
  const ways = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  // The nearest button or plot in that direction.
  function toward([wx, wy], from, list, place) {
    const [x, y] = from;
    return list
      .map((o) => {
        const [a, b] = place(o), f = (a - x) * wx + (b - y) * wy, s = Math.abs((a - x) * wy) + Math.abs((b - y) * wx);
        return [o, f > 4 ? f + s * 2.2 : Infinity];
      })
      .sort((a, b) => a[1] - b[1])
      .find((o) => o[1] < Infinity)?.[0];
  }
  const middle = (el) => {
    const r = el.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat) return e.preventDefault();
      if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) confirm();
      else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) e.preventDefault(), confirm();
      return;
    }
    if (state === 'chart') {
      if (e.code === 'Escape') return shop ? ((shop = false), panel()) : home();
      if (e.code in ways) {
        e.preventDefault();
        const list = [...$('#chart').querySelectorAll('button:not(:disabled)')], from = list.includes(document.activeElement) ? document.activeElement : $('#isles').children[here];
        const to = toward(ways[e.code], middle(from), list.filter((b) => b !== from), middle);
        to?.focus({ preventScroll: false });
        if (to?.parentNode === $('#isles') && islands[here] !== islands[[...$('#isles').children].indexOf(to)]) to.onclick();
      }
      return;
    }
    if (state !== 'play') return;
    if (e.code in ways || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (!menu.hidden) {
      const list = [...menu.querySelectorAll('.items button')], n = /^(Digit|Numpad)([1-9])$/.exec(e.code);
      if (e.code === 'Escape') return close();
      if (n) return list[n[2] - 1]?.click();
      if (e.code in ways) return (toward(ways[e.code], list.includes(document.activeElement) ? middle(document.activeElement) : [-999, middle(list[0] || menu)[1]], list, middle) || list[0])?.focus();
      if ((e.code === 'Enter' || e.code === 'Space') && list.includes(document.activeElement)) return;
      if (e.code === 'Enter') return e.preventDefault(), list[0]?.focus();
    }
    if (e.code in ways) {
      byKeys = true;
      const now = view.picked || { x: game.keep.x, y: game.keep.y };
      const to = toward(ways[e.code], view.place(now.x, now.y), game.spots.filter((s) => s !== now), (s) => view.place(s.x, s.y));
      if (to) (view.picked = to), sound.play.pick(), (view.ring = to.tower ? { x: to.x, y: to.y, r: reach(to, to.tower.kind, to.tower.step), c: '#ffe27a' } : null);
    } else if (e.code === 'Enter') e.preventDefault(), view.picked && pick(view.picked);
    else if (e.code === 'Space') {
      if (!view.cross) byKeys = true;
      firing = true;
      shoot();
    } else if (e.code === 'KeyN') call();
    else if (e.code === 'KeyQ') (byKeys ||= !view.cross), view.cross && !byKeys && view.pointer && !game.stormWait ? (game.thunder(view.pointer.x, view.pointer.y), aiming(false)) : thunder();
    else if (e.code === 'KeyE') moon();
    else if (e.code === 'KeyF') faster();
    else if (e.code === 'Escape' && view.aiming) aiming(false);
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => e.code === 'Space' && (firing = false));
  addEventListener('blur', () => (letGo(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // ---------- frame ----------
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (state === 'chart') return sound.tick(false, true);
    if (state === 'menu' || state === 'pause' || !game) return;
    if (state === 'play') {
      // A finger that stays put wants to shoot.
      for (const f of fingers.values()) if (f.touch && !f.way && now - f.at > 170) {
        if (!menu.hidden) (f.way = 'done'), close();
        else (f.way = 'fire'), (firing = true), (view.pointer = view.pick(f.x, f.y));
      }
      if (firing) shoot();
      // Time slows while a menu is open.
      left += dt * (menu.hidden ? speed : 0.35);
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP);
      }
      if (state === 'play') sound.tick(game.foes.length > 0, !game.wave);
      hud();
    }
    view.draw(dt);
    if (state === 'ending' && now - since > (game.status === 'clear' ? 1500 : 1300)) (game.status === 'clear' ? won : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.islandDebug = { get game() { return game; }, get state() { return state; }, view, sail, resume, chart, pick, set speed(n) { speed = n; }, get log() { return log; } };
})();
