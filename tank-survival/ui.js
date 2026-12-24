'use strict';
(() => {
  const { Battle, Run, parts, hulls, places, acts, turn } = window.Tank;
  const art = window.TankArt,
    sound = window.TankSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.TankView($('#view'), calm);
  document.body.classList.toggle('touch', touch);
  view.margin = touch ? 64 : 0; // room for the thumbs

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let mode = 'normal';
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (mode = b.dataset.mode);
  $('#startBtn').onclick = () => {
    intro.classList.remove('active');
    sound.wake();
    begin();
  };

  let run,
    game,
    state = 'menu', // menu | card | play | ending | pause
    lastTime = 0,
    left = 0,
    since = 0,
    toastTimer;

  // ---------- what is kept ----------
  const SAVE = 'tank_run_',
    HULLS = 'tank_hulls',
    REFLECTS = 'tank_reflects',
    RECORD = 'tank_record_'; // furthest place reached, 12 for a finished run
  const read = (id, other) => {
    try {
      return JSON.parse(ArcadeStorage.getItem(id)) ?? other;
    } catch {
      return other;
    }
  };
  const store = (id, value) => ArcadeStorage.setItem(id, JSON.stringify(value));
  const owned = () => ['thunder', ...read(HULLS, [])];
  let news = []; // hulls unlocked in this run
  function unlock(id) {
    const list = read(HULLS, []);
    if (list.includes(id)) return;
    store(HULLS, [...list, id]);
    news.push(id);
  }

  // ---------- cards ----------
  const card = $('#card');
  function show({ tag = '', title, body, row = [], kind = '' }) {
    card.className = kind;
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#body').replaceChildren(...[body].flat().filter(Boolean).map((b) => (typeof b === 'string' ? html(b) : b)));
    $('#row').replaceChildren(...row.map(([label, action, main]) => button(label, action, main ? 'main' : '')));
    card.hidden = false;
    card.scrollTop = 0;
    $('#hud').hidden = !game || kind.includes('solid');
    $('#toast').hidden = $('#hint').hidden = true;
    release();
    // A key still being hammered must not answer the card straight away.
    since = performance.now();
    (card.querySelector('.main') || card.querySelector('.open, .pick:not(:disabled)') || card.querySelector('button'))?.focus({ preventScroll: true });
  }
  function html(text) {
    const d = document.createElement('div');
    d.innerHTML = text;
    return d;
  }
  function button(label, action, kind = '') {
    const b = document.createElement('button');
    if (label instanceof Node) b.append(label);
    else b.innerHTML = label;
    b.className = kind;
    b.onclick = () => performance.now() - since > 350 && action(b);
    return b;
  }
  // A picture at whole multiples of its pixels
  function picture(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'));
    return c;
  }
  const icon = (id) => picture(18, (c) => c.drawImage(art.icons[id].canvas, 0, 0));
  const portrait = (hull, mounted) =>
    picture(48, (c) => {
      const r = art.rig(hull, mounted),
        put = (s) => c.drawImage(s.canvas, -(s.w >> 1), -(s.h >> 1));
      c.imageSmoothingEnabled = false;
      c.translate(24, 24);
      c.rotate(-Math.PI / 4);
      put(r.hull[0]);
      c.rotate(-0.25);
      put(r.gun);
    });
  function choice(pic, name, text, note, action) {
    const b = button('', action, 'pick');
    b.append(pic, html(name).firstChild && Object.assign(document.createElement('strong'), { innerHTML: name }), Object.assign(document.createElement('span'), { textContent: text }));
    if (note) b.append(Object.assign(document.createElement('em'), { textContent: note }));
    return b;
  }
  function picks(list, two) {
    const d = document.createElement('div');
    d.className = 'picks' + (two ? ' two' : '');
    d.style.setProperty('--n', list.length);
    d.append(...list);
    return d;
  }
  function mounted() {
    const d = document.createElement('div');
    d.className = 'mounted';
    for (const id in run.parts) {
      const s = document.createElement('span');
      s.title = parts[id].name;
      s.append(icon(id));
      if (run.parts[id] > 1) s.append(Object.assign(document.createElement('i'), { textContent: run.parts[id] }));
      d.append(s);
    }
    return d;
  }
  const condition = () => `<div class="state"><span>내구도 <b>${Math.ceil(run.hp)} / ${Math.round(run.stats.hp)}</b></span><span>고철 <b>${run.scrap}</b></span></div>`;
  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const homeButton = ['메인 화면', home];

  // ---------- before the road ----------
  function home() {
    card.hidden = true;
    $('#hud').hidden = true;
    state = 'menu';
    game = null;
    sound.quiet();
    intro.classList.add('active');
  }
  function begin() {
    state = 'card';
    game = null;
    news = [];
    sound.song(4);
    const old = read(SAVE + mode, null),
      saved = old && Run.load(old);
    if (!saved) return garage();
    run = saved;
    show({
      tag: `${run.act + 1}구역 · ${acts[run.act].name}`,
      title: '멈춰 둔 전차가 있습니다',
      body: [condition(), mounted()],
      row: [['이어서 달리기', chart, true], ['새 전차로', garage]],
      kind: 'solid',
    });
  }
  let hull = 'thunder';
  function garage() {
    state = 'card';
    game = null;
    const have = owned();
    if (!have.includes(hull)) hull = 'thunder';
    const list = Object.keys(hulls).map((id) => {
      const h = hulls[id],
        open = have.includes(id);
      const b = choice(portrait(id, h.parts), h.name, open ? h.text : h.need, id === 'mirror' && !open ? `${read(REFLECTS, 0)} / 40` : '', () => {
        hull = id;
        sound.play.pick();
        for (const o of b.parentNode.children) o.classList.toggle('on', o === b);
      });
      b.disabled = !open;
      b.classList.toggle('on', id === hull);
      return b;
    });
    const far = read(RECORD + mode, 0);
    show({
      tag: far >= 12 ? '도시 돌파 성공' : far ? `가장 멀리 간 곳 ${Math.min(3, Math.floor(far / 4) + 1)}구역` : '무너진 도시에 마지막 전차가 남았다',
      title: '어떤 전차로 나설까?',
      body: picks(list, true),
      row: [['출발', () => ((run = new Run(mode, hull)), (news = []), chart()), true], homeButton],
      kind: 'solid',
    });
  }

  // ---------- the map ----------
  function chart() {
    state = 'card';
    game = null;
    sound.song(4);
    store(SAVE + mode, run);
    const rows = run.map[run.act],
      ahead = run.ahead,
      about = document.createElement('div');
    about.id = 'about';
    const tell = (kind) => (about.innerHTML = kind === 'boss' ? `<b>${acts[run.act].boss}</b> · 이 구역의 주인입니다` : `<b>${places[kind].name}</b> · ${places[kind].text}<br>얻는 것: ${places[kind].prize}`);
    const map = document.createElement('div');
    map.id = 'map';
    const nodes = rows.map((row, j) => {
      const col = document.createElement('div');
      col.className = 'column';
      const list = row.map((kind, i) => {
        const open = j === run.row + 1 && ahead.includes(i),
          been = j === run.row && i === run.spot;
        const b = button('', () => enter(i), 'place' + (open ? ' open' : been ? ' been' : ''));
        b.append(icon(kind), kind === 'boss' ? '보스' : places[kind].name);
        b.disabled = !open;
        b.onfocus = b.onpointerenter = () => tell(kind);
        return b;
      });
      col.append(...list);
      map.append(col);
      return list;
    });
    show({ tag: `${run.act + 1} / 3 구역`, title: acts[run.act].name, body: [map, about, condition(), mounted()], row: [homeButton], kind: 'solid' });
    // Roads, once the places have their positions
    const box = map.getBoundingClientRect(),
      mid = (b) => {
        const r = b.getBoundingClientRect();
        return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
      };
    let lines = '';
    for (let j = 0; j < 3; j++)
      nodes[j].forEach((a, i) =>
        nodes[j + 1].forEach((b, k) => {
          if (!run.linked(j, i, k)) return;
          const [x1, y1] = mid(a),
            [x2, y2] = mid(b);
          lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${j === run.row && i === run.spot ? 'way' : ''}"/>`;
        }),
      );
    map.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true">${lines}</svg>`);
  }
  function enter(i) {
    const kind = run.go(i);
    if (kind === 'repair') return repair();
    if (kind === 'shop') return shop();
    fight(kind);
  }
  function repair() {
    const done = (action) => () => (action(), sound.play.mount(), chart());
    const least = Math.min(run.stats.hp, run.hp + run.stats.hp * 0.5);
    show({
      tag: '정비소',
      title: '무엇을 손볼까?',
      body: [
        condition(),
        picks([
          choice(icon('repair'), '수리', '내구도를 절반 채웁니다', `${Math.ceil(run.hp)} → ${Math.ceil(least)}`, done(() => run.mend(0.5))),
          choice(icon('plate'), '보강', '최대 내구도 +18', '', done(() => ((run.bonus += 18), (run.hp += 18)))),
          choice(icon('shop'), '고철 줍기', '버려진 전차를 뜯습니다', '고철 +45', done(() => (run.scrap += 45))),
        ]),
      ],
      kind: 'solid',
    });
  }
  function shop() {
    const wares = run.offer(3);
    let fixed = false;
    const lay = () => {
      const items = wares.map((id) => {
        const cost = run.price(id),
          b = choice(icon(id), parts[id].name, parts[id].text, `고철 ${cost}`, () => {
            run.scrap -= cost;
            run.mount(id);
            wares.splice(wares.indexOf(id), 1);
            sound.play.mount();
            lay();
          });
        b.disabled = run.scrap < cost;
        return b;
      });
      const fix = choice(icon('health'), '응급 수리', '내구도 +30%', fixed ? '다 썼습니다' : '고철 25', () => {
        run.scrap -= 25;
        run.mend(0.3);
        fixed = true;
        sound.play.mount();
        lay();
      });
      fix.disabled = fixed || run.scrap < 25 || run.hp >= run.stats.hp;
      show({ tag: '부품 상점', title: '고철로 삽니다', body: [condition(), picks([...items, fix], true), mounted()], row: [['나가기', chart, true]], kind: 'solid' });
    };
    lay();
  }

  // ---------- fighting ----------
  const orders = { fight: '적을 모두 부수세요', elite: '정예 전차를 부수세요', convoy: '트럭을 동쪽 출구까지 지키세요', fortress: '벽 안의 발전기를 부수세요' };
  function fight(kind) {
    game = new Battle(run.plan(), hear);
    view.load(game, art.rig(run.hull, run.parts));
    view.sightOn = run.stats.aim;
    game.input.aim = aimed.angle = 0;
    sound.song(kind === 'boss' ? 3 : run.act);
    resume();
    for (const k in small) delete small[k];
    $('#boss').hidden = kind !== 'boss';
    $('#aim').hidden = kind === 'boss';
    if (kind === 'boss') {
      $('#boss small').textContent = acts[run.act].boss;
      toast(acts[run.act].boss, '', ['날이 앞을 막습니다. 강철 벽에 들이받게 한 뒤 뒤를 노리세요', '하늘을 납니다. 탄이 빈 틈으로 빠져나가거나 되받아치세요', '붉은 방패는 포탄을 튕깁니다. 내려간 때와 옆구리를 노리세요'][run.act], 4200);
    } else toast(places[kind].name, '', orders[kind], 2600);
    hud();
  }
  function resume() {
    card.hidden = true;
    $('#hud').hidden = false;
    document.activeElement?.blur();
    state = 'play';
    lastTime = left = 0;
    delete small.hint; // the card hid it
  }
  const controls = () =>
    touch
      ? key('왼쪽 스틱', '운전') + key('오른쪽 스틱', '조준하면 저절로 쏩니다') + key('방패', '누르는 순간 닿은 포탄은 되받아칩니다')
      : key('WASD', '운전') + key('마우스 · 방향키', '조준') + key('SPACE · 클릭', '포격') + key('SHIFT', '방패. 올리는 순간 닿은 포탄은 되받아칩니다');
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    show({
      tag: `${run.act + 1}구역 · ${places[game.kind].name}`,
      title: '일시 정지',
      body: [controls(), mounted()],
      row: [['계속하기', resume, true], ['포기하고 새 전차로', () => (ArcadeStorage.removeItem(SAVE + mode), garage())], homeButton],
    });
  }

  function won() {
    const kind = game.kind,
      lost = game.lost;
    const all = run.after(game);
    const count = read(REFLECTS, 0) + game.reflects;
    store(REFLECTS, count);
    if (count >= 40) unlock('mirror');
    if (kind === 'boss') {
      if (run.act >= 1) ArcadePlay.award(0), unlock('lynx');
      if (run.act >= 2) unlock('rhino');
    }
    store(RECORD + mode, Math.max(read(RECORD + mode, 0), all ? 12 : run.depth + 1));
    if (all) return ending();
    if (lost) {
      sound.song(4);
      return show({ tag: '호송 실패', title: '트럭을 잃었습니다', body: '부품을 싣고 있던 트럭이 부서졌습니다. 이번에는 얻는 것 없이 다음 길로 갑니다.', row: [['지도로', chart, true]], kind: 'solid' });
    }
    if (kind === 'fortress') run.scrap += 30;
    prize(kind === 'elite' || kind === 'boss' ? 2 : 1, kind);
  }
  // Choose parts, one card at a time.
  function prize(turns, kind) {
    state = 'card';
    sound.song(4);
    const list = run.offer(turns > 1 ? 4 : 3);
    if (!list.length) return chart();
    const fresh = news.splice(0);
    show({
      tag: fresh.length ? `새 전차가 열렸습니다: ${fresh.map((id) => hulls[id].name).join(', ')}` : kind === 'boss' ? `${acts[run.act - 1].boss} 격파 · 내구도를 많이 되찾았습니다` : `고철 ${run.scrap} · 내구도 ${Math.ceil(run.hp)}`,
      title: turns > 1 ? '부품을 두 개 고르세요' : '부품을 하나 고르세요',
      body: [
        picks(
          list.map((id) => {
            const have = run.parts[id] || 0,
              suits = run.suits(id);
            return choice(icon(id), parts[id].name + (have ? ` ${have + 1}단` : ''), parts[id].text, suits.length ? `어울림: ${suits.map((k) => parts[k].name).join(', ')}` : '', () => {
              run.mount(id);
              sound.play.mount();
              turns > 1 ? prize(turns - 1) : chart();
            });
          }),
          list.length > 3,
        ),
        mounted(),
      ],
      kind: 'solid',
    });
    if (turns === 1 && !kind) $('#title').textContent = '하나 더 고르세요';
  }
  function ending() {
    state = 'card';
    ArcadeStorage.removeItem(SAVE + mode);
    ArcadePlay.award(1);
    if (mode === 'hard') ArcadePlay.award(2);
    sound.quiet();
    sound.play.home();
    const body = [
      `강철 심장이 멎자 도시를 덮던 드론들이 하나둘 내려앉았습니다. 성문 너머로 아침 해가 떠오르고, 전차는 처음으로 포신을 내린 채 달렸습니다.`,
      portraitRow(),
      `<small>${time(run.time)} · 부순 적 ${run.kills} · 되받아친 포탄 ${run.reflects}${mode === 'hard' ? '' : mode === 'normal' ? ' · 어려움에서도 도시를 빠져나갈 수 있을까요?' : ' · 보통 난이도에서도 도전해 보세요'}</small>`,
      mounted(),
    ];
    show({ tag: '도시 돌파', title: '성문이 열렸다', body, row: [['다시 나서기', garage, true], homeButton], kind: 'dawn' });
  }
  function portraitRow() {
    const c = portrait(run.hull, run.parts);
    c.style.cssText = 'display:block;width:144px;margin:8px auto';
    return c;
  }
  const tips = {
    shell: '포탄이 닿기 직전에 방패를 올리면 되받아칩니다. 적에게 뒤를 보이면 두 배 가까이 다칩니다.',
    boom: '바닥에 붉은 원이 보이면 바로 벗어나세요. 기름통 옆은 피하는 편이 좋습니다.',
    ram: '돌진은 옆으로 비켜서세요. 강철 벽을 등지고 있으면 스스로 들이받습니다.',
    other: '모퉁이를 끼고 싸우면 한 번에 상대할 적이 줄어듭니다.',
  };
  function lost() {
    state = 'card';
    ArcadeStorage.removeItem(SAVE + mode);
    store(REFLECTS, read(REFLECTS, 0) + game.reflects);
    if (read(REFLECTS, 0) >= 40) unlock('mirror');
    store(RECORD + mode, Math.max(read(RECORD + mode, 0), run.depth));
    const fresh = news.splice(0);
    show({
      tag: `${run.act + 1}구역 · ${game.boss ? acts[run.act].boss : places[game.kind].name}`,
      title: '전차가 멈췄다',
      body: [
        tips[game.killer] || tips.other,
        fresh.length ? `<b>새 전차가 열렸습니다: ${fresh.map((id) => hulls[id].name).join(', ')}</b>` : '',
        `<small>${time(run.time + game.t)} · 부순 적 ${run.kills + game.kills} · 되받아친 포탄 ${run.reflects + game.reflects}</small>`,
        mounted(),
      ],
      row: [['바로 다시', () => ((hull = run.hull), (run = new Run(mode, hull)), chart()), true], ['전차 고르기', garage], homeButton],
    });
  }

  function toast(text, tone = '', more = '', long = 1600) {
    const el = $('#toast');
    el.textContent = text;
    if (more) el.append(Object.assign(document.createElement('small'), { textContent: more }));
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), long);
  }

  // ---------- events from the battle ----------
  function hear(name, data) {
    view.hear(name, data);
    const s = sound.play;
    if (name === 'mend') return;
    if (name in s) s[name](data);
    if (name === 'reflect') lesson.shield = true;
    if (name === 'hurt' && data > 3 && touch) navigator.vibrate?.(45);
    if (name === 'truckdown') toast('트럭이 부서졌다', 'bad', '남은 적을 정리하세요');
    else if (name === 'stun') toast('지금이다! 뒤를 노리세요', 'gold');
    else if (name === 'over' || name === 'clear') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      $('#hint').hidden = true;
      if (name === 'clear') toast(game.kind === 'boss' ? `${acts[run.act].boss} 격파!` : '구역 확보', 'gold');
      else $('#toast').hidden = true;
    }
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => small[id] !== value && ((small[id] = value), true);
  $('#coins canvas').getContext('2d').drawImage(art.bolt.canvas, 0, 0);
  // The first battle teaches by naming the control when it is needed.
  const lesson = { move: false, fire: false, shield: false, ...(read('tank_taught', false) ? { move: true, fire: true, shield: true } : {}) };
  function hud() {
    const g = game,
      p = g.me,
      h = p.shield;
    const hp = Math.max(0, Math.ceil(p.hp));
    if (set('hp', hp)) {
      $('#life').style.setProperty('--fill', hp / p.max);
      $('#life b').textContent = `${hp} / ${Math.round(p.max)}`;
      $('#life').ariaLabel = `내구도 ${hp}`;
    }
    if (set('power', (h.energy / g.stats.energy).toFixed(2))) $('#power').style.setProperty('--fill', small.power);
    $('#power').classList.toggle('broken', h.broken > 0);
    if (h.broken > 0) $('#power').style.setProperty('--fill', 1 - h.broken / 2.6), delete small.power;
    if (set('scrap', run.scrap + g.scrap)) $('#coins b').textContent = small.scrap;
    if (g.boss) {
      if (set('boss', (Math.max(0, g.boss.hp) / g.boss.max).toFixed(3))) $('#boss .bar').style.setProperty('--fill', small.boss);
    } else {
      const foes = g.tanks.filter((t) => t.team && t.type !== 'core').length + g.beacons.length;
      let text = `적 ${foes}`,
        more = g.waves.length ? `뒤따르는 무리 ${g.waves.length}` : '마지막 무리';
      if (g.kind === 'convoy' && !g.lost) (text = `트럭 ${Math.max(0, Math.round((g.truck.hp / g.truck.max) * 100))}%`), (more = `출구까지 ${Math.max(0, Math.round((g.goal.x - g.truck.x) / 16))}칸`);
      else if (g.kind === 'fortress') (text = '발전기를 부수세요'), (more = `남은 힘 ${Math.max(0, Math.round((g.core.hp / g.core.max) * 100))}%`);
      if (set('aim', text + more)) ($('#aim b').textContent = text), ($('#aim small').textContent = more);
    }
    let hint = '';
    if (!lesson.move) hint = key(touch ? '왼쪽 스틱' : 'WASD', '전차를 몰아 보세요');
    else if (!lesson.fire) hint = key(touch ? '오른쪽 스틱' : '마우스 + SPACE', touch ? '밀면 조준하고 쏩니다' : '조준하고 쏘세요. 방향키로도 겨눌 수 있습니다');
    else if (!lesson.shield) hint = key(touch ? '방패' : 'SHIFT', '포탄이 닿기 직전에 올리면 되받아칩니다');
    if (Math.abs(p.v) > 40) lesson.moved = (lesson.moved || 0) + 1;
    if (lesson.moved > 60) lesson.move = true;
    if (lesson.move && p.cool > 0) lesson.shots = (lesson.shots || 0) + 1;
    if (lesson.shots > 90) lesson.fire = true;
    if (lesson.fire && lesson.shield) store('tank_taught', true);
    if (set('hint', hint)) ($('#hint').innerHTML = hint), ($('#hint').hidden = !hint);
  }

  // ---------- input ----------
  const roads = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
  const looks = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const held = new Set();
  const aimed = { by: 'keys', angle: 0 };
  const sticks = { drive: null, gun: null };
  let clicking = false,
    guarding = null;
  const sum = (map) => [...held].reduce((v, k) => (map[k] ? [v[0] + map[k][0], v[1] + map[k][1]] : v), [0, 0]);
  // Aiming without a mouse is coarse, so the gun settles on an enemy close to the line.
  function assist(a, wide) {
    let best = a,
      least = wide;
    const p = game.me;
    for (const t of game.tanks) {
      if (!t.team) continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y),
        lead = t.still ? 0 : (d / game.stats.shell) * 0.8,
        b = Math.atan2(t.y + Math.sin(t.hull) * t.v * lead - p.y, t.x + Math.cos(t.hull) * t.v * lead - p.x),
        off = Math.abs(turn(b - a)) + (game.sees(p, t) ? 0 : 0.3) + d * 0.0004;
      if (off < least) (least = off), (best = b);
    }
    return best;
  }
  function command() {
    const i = game.input;
    let [x, y] = sum(roads);
    if (sticks.drive) ({ x, y } = sticks.drive);
    const l = Math.hypot(x, y);
    i.x = l > 1 ? x / l : x;
    i.y = l > 1 ? y / l : y;
    const [ax, ay] = sum(looks);
    let fire = held.has('Space') || clicking;
    if (sticks.gun) {
      const { x: gx, y: gy } = sticks.gun,
        far = Math.hypot(gx, gy);
      if (far > 0.2) aimed.angle = Math.atan2(gy, gx);
      i.aim = assist(aimed.angle, 0.3);
      fire = far > 0.45;
    } else if (ax || ay) {
      aimed.by = 'keys';
      aimed.angle = Math.atan2(ay, ax);
      i.aim = assist(aimed.angle, 0.42);
    } else if (aimed.by === 'mouse' && view.pointer) {
      const [wx, wy] = view.world(...view.pointer);
      i.aim = Math.atan2(wy - game.me.y, wx - game.me.x);
    } else i.aim = assist(aimed.angle, touch ? 0.3 : 0.42);
    i.fire = fire;
    i.shield = held.has('ShiftLeft') || held.has('ShiftRight') || held.has('KeyE') || guarding !== null;
  }
  function release() {
    held.clear();
    clicking = false;
    guarding = null;
    for (const id in sticks) stick(id, null);
    fingers.clear();
    $('#guard').classList.remove('held');
  }
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat && ['Enter', 'Space'].includes(e.code)) return e.preventDefault();
      if (state === 'pause' && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) return performance.now() - since > 250 && resume();
      const way = roads[e.code] || looks[e.code];
      if (way) e.preventDefault(), nudge(way);
      else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) e.preventDefault(), (card.querySelector('.main, .open') || card.querySelector('button:not(:disabled)'))?.click();
      return;
    }
    if (e.code in roads || e.code in looks || e.code === 'Space') e.preventDefault();
    if (e.repeat || state !== 'play') return;
    if (e.code === 'KeyP' || e.code === 'Escape') return pause();
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  // Moves the focus to the nearest button in a direction.
  function nudge([dx, dy]) {
    const all = [...card.querySelectorAll('button:not(:disabled)')],
      now = all.includes(document.activeElement) ? document.activeElement : all[0];
    const mid = (b) => {
      const r = b.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const [x, y] = mid(now);
    let best = null,
      least = 1e9;
    for (const b of all) {
      const [bx, by] = mid(b),
        along = (bx - x) * dx + (by - y) * dy,
        aside = Math.abs((bx - x) * dy) + Math.abs((by - y) * dx);
      if (b === now || along < 5) continue;
      if (along + aside * 2 < least) (least = along + aside * 2), (best = b);
    }
    (best || now)?.focus();
  }
  addEventListener('blur', () => (release(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  const stage = $('#stage'),
    fingers = new Map(); // finger -> { id, x, y } of its stick
  function stick(id, at) {
    sticks[id] = at;
    const el = $('#' + id).firstElementChild;
    el.style.setProperty('--x', (at?.x || 0) * 46 + 'px');
    el.style.setProperty('--y', (at?.y || 0) * 46 + 'px');
  }
  stage.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('#pause')) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      if (e.button === 2) guarding = 'mouse';
      else clicking = true;
      return point(e);
    }
    if (e.target.closest('#guard')) {
      guarding = e.pointerId;
      return $('#guard').classList.add('held');
    }
    const id = e.clientX < innerWidth / 2 ? 'drive' : 'gun';
    if (sticks[id]) return;
    fingers.set(e.pointerId, { id, x: e.clientX, y: e.clientY });
    stick(id, { x: 0, y: 0 });
  });
  function point(e) {
    aimed.by = 'mouse';
    view.pointer = [e.clientX, e.clientY];
    document.body.classList.add('aiming');
  }
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') return point(e);
    const f = fingers.get(e.pointerId);
    if (!f) return;
    let x = (e.clientX - f.x) / 46,
      y = (e.clientY - f.y) / 46;
    const l = Math.hypot(x, y);
    if (l > 1) (x /= l), (y /= l);
    stick(f.id, { x, y });
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      if (e.pointerType === 'mouse') {
        if (e.button === 2) guarding = null;
        else clicking = false;
        return;
      }
      if (guarding === e.pointerId) (guarding = null), $('#guard').classList.remove('held');
      const f = fingers.get(e.pointerId);
      if (f) stick(f.id, null), fingers.delete(e.pointerId);
    });
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu') return;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (!game) return sound.tick(null);
    if (state === 'pause') return;
    if (state === 'play') {
      left += dt;
      while (left >= STEP - 0.001 && state === 'play') {
        left -= STEP;
        command();
        game.update(STEP);
      }
      if (state === 'play') sound.tick(Math.abs(game.me.v) / game.me.speed);
      hud();
    } else if (state === 'card') sound.tick(null);
    view.draw(dt);
    if (state === 'ending' && now - since > (game.status === 'clear' ? (game.boss ? 2200 : 1300) : 1500)) (game.status === 'clear' ? won : lost)();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.tankDebug = { get game() { return game; }, get run() { return run; }, set run(r) { run = r; }, get state() { return state; }, fight, chart, view, won, Run };
})();
