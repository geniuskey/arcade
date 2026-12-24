'use strict';
(() => {
  const { Hole, scales, traits, weight } = window.Eater;
  const art = window.EaterArt,
    sound = window.EaterSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.EaterView($('#view'), calm);
  document.body.classList.toggle('touch', touch);
  const HOMES = scales.reduce((n, s) => n + s.homes.length, 0);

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
    ? key('끌기', '움직이기') + key('제트', '앞뒤로 빛을 뿜어 자르기')
    : key('마우스 · WASD', '움직이기') + key('클릭 · SPACE', '앞뒤로 제트를 뿜어 자르기');
  // How the story goes on, scale by scale
  const story = [
    ['birth', `버려진 실험 위성에서 <b>작은 구멍</b>이 태어났습니다. 아는 것은 하나, 배가 고프다는 것뿐입니다. 나보다 작은 것은 끌려와 먹히고, 큰 것은 제트로 잘라야 합니다. 먹은 것은 <b>원반</b>이 되고, 원반이 제트의 연료입니다.`],
    ['gulp', '밖으로 나와 보니 온 세상이 돌멩이 하나였습니다. 먹을 것은 바위벽 뒤에 많습니다. 이곳에는 먼저 온 <b>다른 구멍</b>도 있습니다.'],
    ['fort', '이제 행성이 사탕만 하고, <b>해</b>는 아직 뜨겁습니다. 사냥꾼들이 뿌리는 기뢰는 중력에 끌려옵니다. 가까이 오기 전에 제트로 태우세요.'],
    ['keeper', '아기 별이 태어나는 곳입니다. <b>맥동별</b>은 박자에 맞춰 빛을 쏩니다. 점선이 다음에 쏠 자리입니다. 큰 천체 뒤에는 빛이 닿지 않습니다.'],
    ['white', '늙은 별이 숨을 몰아쉽니다. <b>폭발의 껍질</b>이 밀려오면 바위 뒤에 숨거나 제트로 꿰뚫으세요.'],
    ['first', '모든 것이 한곳으로 흘러갑니다. 그 가운데에 <b>태고의 구멍</b>이 있습니다. 맨 처음 배고팠던 것이, 아직도 배고파합니다.'],
  ];
  const bosses = { broom: '궤도 청소선', gulp: '욕심쟁이 구멍', fort: '행성 채굴 요새', keeper: '박자를 치는 별', white: '토해 내는 흰 구멍', first: '태고의 구멍' };
  const ways = {
    broom: '돌아가는 <b>집게 네 개</b>를 제트로 자르세요. 뒤로 뻗는 빛이 더 깁니다',
    gulp: '너무 가깝지 않게 <b>한 바퀴 돌면</b> 한 겹을 빼앗습니다. 세 겹을 벗기세요',
    fort: '포탑 여섯 개를 자르면 속이 드러납니다. 흰 점선은 <b>빛줄기가 지나갈 자리</b>입니다',
    keeper: '빛과 빛 <b>사이로</b> 함께 돌며 제트로 태우세요. 점점 빨라집니다',
    white: '밀려나지 않게 버티며 제트를 쏘세요. 크게 부풀면 <b>틈</b>으로 빠져나가세요',
    first: '둘레를 <b>다섯 바퀴</b> 돌아 다섯 겹을 벗기세요. 붉은 점선이 보이면 비켜야 합니다',
  };
  const last = {
    broom: '집게는 물러나면서 뒤쪽 빛으로 자르는 편이 안전합니다.',
    gulp: '하얗게 떨면 곧 돌진합니다. 옆으로 비킨 뒤 계속 도세요.',
    fort: '포탑 하나를 먼저 끝내고 그 틈으로 도세요. 원반이 차 있을 때 다가가세요.',
    keeper: '빛줄기 사이에 자리를 잡고, 쏠 때마다 다음 점선을 보고 옮겨 가세요.',
    white: '제트를 쏘는 동안에는 덜 밀립니다. 뱉어 낸 것을 먹어 원반을 채우세요.',
    first: '빨아들일 때는 제트로 버티고, 빛줄기가 돌면 같은 방향으로 함께 도세요.',
  };

  let game, from, // how the scale began, to try it again
    checkpoint, state = 'menu', // menu | card | play | ending | pause
    lastTime = 0, left = 0, since = 0, toastTimer, peak = 0, slow = 0, advice = 0;

  // ---------- progress ----------
  const SAVE = 'eater_scale_',
    BEST = 'eater_endless_best';
  const load = (id) => {
    try {
      return JSON.parse(ArcadeStorage.getItem(id));
    } catch {
      return null;
    }
  };
  const saved = () => {
    const s = load(SAVE + mode);
    return s?.index > 0 && s.index < scales.length && s.traits ? s : null;
  };
  const save = (s) => mode !== 'endless' && ArcadeStorage.setItem(SAVE + mode, JSON.stringify(s));
  const best = () => load(BEST) || { mass: 0, depth: 0 };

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
    state = state === 'pause' ? 'pause' : 'card';
    card.className = kind;
    $('#face').hidden = !face;
    if (face) paint($('#face'), art.face(face, game.mix));
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#ok').hidden = !ok;
    $('#ok').textContent = ok || '';
    $('#picks').hidden = true;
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
    if (ok) $('#ok').focus({ preventScroll: true });
    // A button still being hammered must not dismiss the card straight away.
    since = performance.now();
  }
  const early = () => performance.now() - since < 450;
  function confirm() {
    if (!early() && onConfirm) onConfirm();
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
    game = new Hole(mode, hear);
    checkpoint = null;
    peak = 0;
    prepare();
    const s = mode !== 'endless' && saved();
    if (!s) return chapter();
    show({
      face: story[s.index][0],
      tag: `지킨 불빛 ${s.spared} · 삼킨 불빛 ${s.eaten}`,
      title: '어디부터 이어 갈까?',
      text: `지난번에 <b>${s.index + 1}단계 · ${scales[s.index].name}</b>까지 자랐습니다.`,
      ok: '이어서 하기',
      confirm() {
        game.restore(s);
        prepare();
        s.gift ? gift(s) : chapter();
      },
      extra: [['처음부터', chapter]],
    });
  }
  function prepare() {
    advice = 0;
    view.load(game);
    view.draw(0);
    setup();
    hud();
  }
  // Each scale opens with a page of the story.
  function chapter() {
    if (game.endless) {
      const b = best();
      return show({ face: 'first', tag: b.mass ? `최고 기록 ${weight(b.mass)} 톤 · ${b.depth}단계` : '끝없는 허기', title: '멈추면 증발한다', text: '구멍은 가만히 있어도 조금씩 줄어듭니다. 단계가 오를수록 빨리 줄고 사냥꾼도 늘어납니다. 삼킬 수 있는 데까지 삼키세요.' + keys, ok: '먹으러 가기', confirm: enter, extra: [homeButton] });
    }
    const [face, text] = story[game.index];
    show({ face, tag: `${game.index + 1} / ${scales.length} · ${game.scale.sizes[0]}만 한 구멍`, title: game.scale.name, text: text + (game.index ? '' : keys), ok: '먹으러 가기', confirm: enter, extra: game.index ? [homeButton] : [] });
  }
  function enter() {
    from = game.snapshot();
    checkpoint = null;
    save(from);
    sound.song(game.index % 6);
    prepare();
    resume();
    toast(`${game.endless ? `${game.index + 1}단계 · ` : ''}${game.scale.name}`);
  }
  function again() {
    game.restore(from, checkpoint);
    prepare();
    sound.song(checkpoint ? 6 : game.index % 6);
    resume();
    if (checkpoint) toast(`${bosses[game.scale.boss]} 앞에서 다시`);
  }

  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    const own = Object.keys(game.traits);
    show({
      tag: `${game.index + 1}단계 · ${game.scale.name}`,
      title: '일시 정지',
      text: keys + (own.length ? `<div class="own">${own.map((id) => `<span><canvas data-icon="${id}"></canvas>${traits[id].name}${game.has(id) > 1 ? ' ' + game.has(id) : ''}</span>`).join('')}</div>` : ''),
      ok: '계속하기',
      confirm: resume,
      extra: [['이 단계 다시', game.endless ? begin : () => ((checkpoint = null), again())], homeButton],
      kind: 'plain',
    });
    for (const c of card.querySelectorAll('[data-icon]')) paint(c, art.icon(c.dataset.icon, traits[c.dataset.icon].need));
  }

  function cleared() {
    if (!game.endless && game.index === scales.length - 1) return ending();
    const list = game.offer(), s = { ...game.snapshot(), index: game.index + 1, gift: list, bonus: game.bonus, lost: game.scale.homes.length - game.homes, was: game.scale.name };
    game.next();
    s.hp = game.hp;
    save(s);
    gift(s);
  }
  function gift(s) {
    if (!s.gift.length) return onward();
    const note = game.endless ? `지금까지 ${weight(peak)} 톤` : s.bonus ? '지나쳐 준 불빛들이 <b>등불</b> 하나를 보내왔습니다. 단계마다 한 번 대신 다쳐 줍니다.' : s.lost ? '불빛이 꺼진 자리가 조용합니다. 배는 부릅니다.' : '';
    show({ tag: `${s.was} · 모두 삼켰다`, title: '무엇으로 자랄까?', text: note || '많이 먹은 것이 몸이 됩니다.', kind: 'gift' });
    const box = $('#picks');
    box.replaceChildren();
    box.hidden = false;
    s.gift.forEach((id, i) => {
      const u = traits[id], b = document.createElement('button'), n = game.has(id);
      b.innerHTML = `<canvas></canvas><strong>${u.name}</strong><span>${u.text}</span><em>${'<i></i>'.repeat(n)}<i class="new"></i>${'<i class="none"></i>'.repeat(u.max - n - 1)}</em>`;
      paint(b.firstChild, art.icon(id, u.need));
      b.ariaLabel = `${u.name}. ${u.text}`;
      b.onclick = () => {
        if (early()) return;
        game.take(id);
        sound.play.choose();
        onward();
      };
      box.append(b);
      if (!i) b.focus({ preventScroll: true });
    });
  }
  function onward() {
    save(game.snapshot());
    prepare();
    game.endless ? enter() : chapter();
  }

  function ending() {
    ArcadeStorage.removeItem(SAVE + mode);
    const n = game.spared, all = n === HOMES, few = n <= 3;
    ArcadePlay.award(1);
    if (all && mode === 'normal') ArcadePlay.award(2);
    sound.play[few ? 'quiet' : 'dawn']();
    const time = Math.round(game.time);
    show({
      face: few ? 'quiet' : 'dawn',
      tag: all ? '열 개의 불빛' : `지킨 불빛 ${n} / ${HOMES}`,
      title: all ? '모두가 도는 하늘' : few ? '조용한 하늘' : '새 은하의 심장',
      text:
        (all
          ? '태고의 구멍이 마지막으로 물었습니다. “어떻게 참았어?” 구멍은 대답 대신 가만히 멈췄습니다. 지나쳐 온 열 개의 불빛이 하나둘 찾아와 둘레를 돌기 시작했습니다. 그날부터 그곳은 <b>은하</b>라고 불렸습니다.'
          : few
            ? '더 먹을 것이 없습니다. 배가 부른지도 알 수 없습니다. 아주 멀리서 무언가 반짝인 것 같았지만, 이미 삼킨 불빛의 기억이었습니다. <b>불빛들을 지나쳤다면</b> 하늘은 어땠을까요?'
            : `구멍은 태고의 자리에 앉았습니다. 남은 불빛 ${n}개가 멀찍이 떨어져 돌고 있습니다. 가까이 오지 않는 까닭을 구멍은 압니다. <b>열 개를 모두 지킨다면</b> 더 가까이 올지도 모릅니다.`) + `<small>${Math.floor(time / 60)}분 ${time % 60}초 · 삼킨 불빛 ${game.eaten}</small>`,
      ok: '처음부터 다시',
      confirm: begin,
      extra: [homeButton],
      kind: few ? 'quiet' : 'dawn',
    });
  }
  function lost() {
    const b = game.boss?.name || (game.boss && game.scale.boss);
    if (game.endless) {
      const old = best(), record = peak > old.mass;
      if (record) ArcadeStorage.setItem(BEST, JSON.stringify({ mass: peak, depth: game.index + 1 }));
      return show({ face: 'over', tag: record ? '최고 기록' : `최고 ${weight(old.mass)} 톤`, title: `${weight(peak)} 톤`, text: `${game.index + 1}단계 · ${game.size}만큼 자랐습니다. 초록빛을 먹으면 다친 곳이 아뭅니다.`, ok: '다시 태어나기', confirm: begin, extra: [homeButton] });
    }
    checkpoint = game.boss ? { eaten: game.eaten, homes: game.things.filter((o) => o.home).map((o) => o.name) } : null;
    const why = { star: '하얗고 뜨거운 별은 충분히 자란 뒤에 먹을 수 있습니다.', bolt: '사냥꾼이 붉은 선으로 겨누면 옆으로 비키세요. 바짝 다가가면 끌려와 먹힙니다.', mine: '기뢰는 중력에 끌려옵니다. 가까이 오기 전에 제트로 태우세요.', flash: '점선이 분홍빛이 되면 곧 번쩍입니다. 큰 천체 뒤로 숨어도 됩니다.', shell: '껍질이 밀려오면 바위 뒤에 숨거나 제트를 켠 채 맞으세요.', hole: '다른 구멍에 닿으면 다칩니다. 조금 떨어져 둘레를 도세요.' };
    show({
      face: 'over',
      tag: `${game.index + 1}단계 · ${b ? bosses[b] : game.scale.name}`,
      title: '구멍이 닫혔다',
      text: b ? last[b] : why[game.by] || '초록빛을 먹으면 다친 곳이 아뭅니다.',
      ok: checkpoint ? '바로 다시 겨루기' : '이 단계 다시',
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
    toastTimer = setTimeout(() => (el.hidden = true), 2300);
  }

  // ---------- events from the game ----------
  let tasted = 0, cutOnce = false, met = new Set();
  function hear(name, data) {
    if (!view.game) return;
    view.hear(name, data);
    sound.play[name]?.(data, game.me.R);
    if (name === 'eat') tasted++;
    else if (name === 'cut') cutOnce = true;
    else if (name === 'silence') toast(`${data.name}의 불빛이 꺼졌다`, 'bad');
    else if (name === 'hurt') touch && navigator.vibrate?.(70);
    else if (name === 'lamp') toast('등불이 대신 부서졌다', 'gold');
    else if (name === 'netted') toast('그물에 걸렸다 · 제트로 태우세요', 'bad');
    else if (name === 'hunt' && !met.has('hunt')) met.add('hunt'), toast('사냥꾼이 나타났다', 'bad');
    else if (name === 'omen') toast('늙은 별이 숨을 들이쉰다', 'bad');
    else if (name === 'boss') {
      toast(bosses[data], 'bad');
      advice = 9;
      sound.song(6);
    } else if (name === 'bare') toast('속이 드러났다!', 'gold');
    else if (name === 'beaten') (slow = 0.9), toast('모두 끌려온다!', 'gold');
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      $('#hint').hidden = true;
      if (name === 'clear' && !game.index) ArcadePlay.award(0);
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  function setup() {
    for (const k in small) delete small[k];
    $('#score').hidden = !game.endless;
    if (game.endless) $('#score small').textContent = best().mass ? `최고 ${weight(best().mass)} 톤` : '';
    const box = $('#homes');
    box.replaceChildren();
    box.hidden = game.endless || !game.scale.homes.length;
    for (const h of game.scale.homes) {
      const c = paint(document.createElement('canvas'), art.sprite('home', '', 6, h[0] & 7));
      c.dataset.name = h[2];
      box.append(c);
    }
  }
  function hud() {
    const g = game;
    if (set('lives', `${g.hp}/${g.max}/${g.lit}`)) {
      $('#lives').innerHTML = Array.from({ length: g.max }, (_, i) => `<i${i < g.hp ? '' : ' class="gone"'}></i>`).join('') + '<i class="lamp"></i>'.repeat(g.lit);
      $('#lives').ariaLabel = `안정도 ${g.hp} / ${g.max}`;
    }
    if (set('homes', g.homes)) {
      const left = new Set(g.things.filter((o) => o.home).map((o) => o.name));
      for (const c of $('#homes').children) c.classList.toggle('gone', !left.has(c.dataset.name));
      $('#homes').ariaLabel = `남은 불빛 ${g.homes}`;
    }
    const foe = !!g.boss && g.status === 'play';
    if (set('foe', foe)) ($('#foe').hidden = !foe), ($('#size').hidden = foe);
    if (foe) {
      if (set('name', g.scale.boss)) $('#foe small').textContent = bosses[g.scale.boss];
      if (set('life', g.bossLife.toFixed(3))) $('#foe i').style.setProperty('--fill', small.life);
    } else {
      if (set('size', g.size)) {
        if ($('#size span').textContent && g.t > 1) sound.play.grown(), view.word(g.me.x, g.me.y - g.me.R * 2.6, `${g.size}만 해졌다`, '#ffd86a', 1.5);
        $('#size span').textContent = `${g.size}만 한 구멍`;
      }
      if (set('grown', g.grown.toFixed(3))) $('#size i').style.setProperty('--fill', small.grown);
    }
    const count = g.scale.clock && g.clock < 6 && g.status === 'play' ? Math.ceil(g.clock) : 0;
    if (set('clock', count)) ($('#clock').hidden = !count), ($('#clock').textContent = `폭발까지 ${count}`);
    if (g.endless) {
      peak = Math.max(peak, g.mass);
      if (set('mass', weight(g.mass))) $('#score b').textContent = `${small.mass} 톤`;
    }
    const fuel = Math.round(g.disk);
    if (set('fuel', fuel)) {
      $('#jet').style.setProperty('--fill', fuel / 100);
      $('#jet').classList.toggle('ready', fuel > 30);
      $('#jet').ariaLabel = `제트 ${fuel}%`;
    }
    $('#danger').style.opacity = state === 'play' && g.hp === 1 ? 0.55 + (calm ? 0 : Math.sin(g.t * 5) * 0.2) : 0;
    let hint = '';
    if (advice > 0 && g.status === 'play') (advice -= 1 / 60), (hint = ways[g.scale.boss]);
    else if (g.index === 0 && g.status === 'play') {
      if (tasted < 6 && g.t > 1) hint = touch ? '화면을 <b>끌어서</b> 작은 것들 곁으로 가 보세요' : '<b>마우스</b>나 <b>WASD</b>로 작은 것들 곁으로 가 보세요';
      else if (!cutOnce && g.t > 14 && g.disk > 40) hint = touch ? '큰 것을 향해 <b>제트</b>를 누르고 있으면 잘립니다' : '큰 것을 향해 <b>SPACE</b>나 <b>클릭</b>을 누르고 있으면 잘립니다';
      else if (g.things.some((o) => o.home && Math.hypot(o.x - g.me.x, o.y - g.me.y) < 170 * g.pace)) hint = '불빛을 두른 곳에는 <b>누군가 살고 있습니다</b> · 삼킬지 지나칠지 정하세요';
    }
    if (set('hint', hint)) {
      $('#hint').innerHTML = hint;
      $('#hint').hidden = !hint;
    }
  }

  // ---------- input ----------
  const down = new Set(), dirs = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  let mouse = null, // pointer offset from the hole, once a mouse has moved
    stick = null, brief = 0; // a very short tap on the jet still gives a puff
  const jets = new Set();
  function letGo() {
    down.clear();
    jets.clear();
    stick = null;
    brief = 0;
    if (game) game.input = { x: 0, y: 0, jet: false };
  }
  function steer() {
    let x = 0, y = 0;
    for (const k of down) if (dirs[k]) (x += dirs[k][0]), (y += dirs[k][1]);
    if (stick) (x = stick.dx / 38), (y = stick.dy / 38);
    else if (!x && !y && mouse) {
      const s = view.scale, dx = mouse.x - (view.cx + (game.me.x - view.cam.x) * view.zoom) * s, dy = mouse.y - (view.cy + (game.me.y - view.cam.y) * view.zoom) * s, d = Math.hypot(dx, dy);
      if (d > 16) (x = dx / Math.max(d, 70)), (y = dy / Math.max(d, 70));
    }
    Object.assign(game.input, { x, y, jet: jets.size > 0 || performance.now() < brief });
  }
  const fire = (id) => (jets.add(id), (brief = performance.now() + 130));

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
    if (e.code in dirs || e.code === 'Space') e.preventDefault();
    if (e.repeat || state !== 'play') return;
    if (e.code in dirs) down.add(e.code), (mouse = null);
    else if (e.code === 'Space') fire('Space');
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  addEventListener('keyup', (e) => {
    down.delete(e.code);
    jets.delete(e.code);
  });
  addEventListener('blur', () => (pause(), letGo()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('button')) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      mouse = { x: e.clientX, y: e.clientY };
      fire('mouse');
    } else if (!stick) stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  });
  addEventListener('pointermove', (e) => {
    if (state !== 'play') return;
    if (e.pointerType === 'mouse') {
      if (e.movementX || e.movementY) mouse = { x: e.clientX, y: e.clientY };
    } else if (stick?.id === e.pointerId) {
      stick.dx = e.clientX - stick.x;
      stick.dy = e.clientY - stick.y;
      // The stick follows a thumb that wanders off.
      const d = Math.hypot(stick.dx, stick.dy);
      if (d > 58) for (const [k, v] of [['x', 'dx'], ['y', 'dy']]) (stick[k] += stick[v] * (1 - 58 / d)), (stick[v] *= 58 / d);
    }
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      if (e.pointerType === 'mouse') jets.delete('mouse');
      jets.delete(e.pointerId);
      if (stick?.id === e.pointerId) stick = null;
    });
  $('#jet').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state === 'play' && !e.button) fire(e.pointerType === 'mouse' ? 'mouse' : e.pointerId);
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
    slow = Math.max(0, slow - dt);
    const pace = slow && !calm ? 0.35 : 1;
    if (state === 'play') {
      steer();
      left += dt * pace;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP);
      }
      sound.tick(game.jetting && state === 'play', game.disk / 100);
      hud();
    }
    if (state !== 'card') view.draw(dt * pace);
    if (state === 'ending' && now - since > (game.status === 'clear' ? 700 : 1500)) (game.status === 'clear' ? cleared : lost)();
  }
  requestAnimationFrame(frame);
  addEventListener('resize', () => game && view.game && state !== 'menu' && view.draw(0));

  // For automated checks in the browser.
  window.eaterDebug = { get game() { return game; }, get state() { return state; }, view, resume, enter, prepare, load(n, own = {}) { Object.assign(game.traits, own); game.load(n); game.hp = game.max; enter(); } };
})();
