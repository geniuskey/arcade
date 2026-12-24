'use strict';
(() => {
  const { Race, tracks, rivals, parts, PRICES, POINTS, PRIZE, road, newSeason, score, table, buy, mod, clamp } = window.Offroad;
  const art = window.OffroadArt,
    sound = window.OffroadSound;
  const STEP = 1 / 60;
  const $ = (s, from = document) => from.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.OffroadView($('#view'), calm);
  document.body.classList.toggle('touch', touch);

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let level = 'normal';
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (level = b.dataset.mode);
  const leave = (next) => () => {
    intro.classList.remove('active');
    sound.wake();
    sound.song('garage');
    season = load();
    next();
  };
  $('#solo').onclick = leave(() => hub());
  $('#versus').onclick = leave(() => versus());

  let race,
    season,
    kind = 'season', // season | trial | versus
    state = 'menu', // menu | card | race | pause
    lastTime = 0,
    left = 0,
    since = 0,
    ghost = null,
    trace = [];

  // ---------- what is kept ----------
  const LEVELS = { easy: '쉬움', normal: '보통', hard: '어려움' };
  const read = (id) => {
    try {
      return JSON.parse(ArcadeStorage.getItem(id));
    } catch {
      return null;
    }
  };
  const write = (id, data) => ArcadeStorage.setItem(id, JSON.stringify(data));
  const slot = () => 'offroad_season_' + level;
  function load() {
    const s = read(slot());
    return s && s.round < tracks.length && s.points?.p1 >= 0 ? s : newSeason();
  }
  const bestLap = (i) => Number(ArcadeStorage.getItem('offroad_lap_' + tracks[i].id)) || 0;

  // ---------- cards ----------
  const card = $('#card');
  const names = Object.fromEntries([...rivals.map((r) => [r.id, r]), ['p1', { name: '나', color: 'yellow' }]]);
  const swatch = (color) => `<i style="background:${art.paints[color][0]}"></i>`;
  const time = (t) => (t ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : '--:--');
  const won = (n) => n.toLocaleString('ko-KR');
  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  // buttons: [label, action, disabled]; the first is the main one
  // Behind the cards a race goes on by itself.
  let demo = null;
  function parade(track) {
    if (demo?.track === track) return;
    demo = new Race({ track, level, laps: 99, solo: false });
    for (let i = 0; i < 60 * 8; i++) roll();
    view.load(demo);
  }
  function roll() {
    const me = demo.players[0];
    demo.update(STEP, [demo.t > 0 ? demo.think(me, rivals[1], STEP) : {}]);
  }
  function show({ face, tag, title, text, buttons }) {
    state = state === 'pause' ? 'pause' : 'card';
    $('#face').hidden = !face;
    if (face) face($('#face').getContext('2d'));
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    const row = $('#row');
    row.replaceChildren(
      ...buttons.map(([label, action], i) => {
        const b = document.createElement('button');
        b.textContent = label;
        if (!i) b.className = 'main';
        // A key still being hammered must not dismiss the card straight away.
        b.onclick = () => performance.now() - since > 400 && action();
        return b;
      }),
    );
    card.hidden = false;
    card.scrollTop = 0;
    release();
    row.firstChild.focus({ preventScroll: true });
    since = performance.now();
  }
  // A postcard of the track
  const postcard = (i, color = 'yellow', yaw = 0.3, pitch = 0.25) => (c) => {
    const l = art.lands[tracks[i].id];
    c.imageSmoothingEnabled = false;
    l.sky.forEach((s, k) => ((c.fillStyle = s), c.fillRect(0, k * 15, 150, 20)));
    for (const [k, s] of l.layers.entries()) c.drawImage(s.canvas, [330, 60][k], 0, 260, art.H, 0, 62 - art.H * 0.58, 150, art.H * 0.58);
    for (let y = 60; y < 100; y++) {
      const z = 260 / (y - 56),
        band = Math.floor(z * 0.5) % 2,
        w = (y - 56) * 1.9,
        x = 75 + (100 - y) ** 2 * 0.02;
      c.fillStyle = l.verge[band];
      c.fillRect(0, y, 150, 1);
      c.fillStyle = l.edge[band];
      c.fillRect(Math.round(x - w - 2), y, Math.round(w * 2 + 4), 1);
      c.fillStyle = l.road[band];
      c.fillRect(Math.round(x - w), y, Math.round(w * 2), 1);
    }
    c.fillStyle = '#12081c66';
    c.fillRect(48, 90, 54, 4);
    const s = art.buggy(color, yaw, pitch, 0);
    c.drawImage(s.canvas, 75 - s.w * 0.4, 84 - s.foot * 0.8, s.w * 0.8, s.h * 0.8);
  };

  function home() {
    card.hidden = true;
    state = 'menu';
    race = demo = null;
    sound.quiet();
    huds.replaceChildren();
    $('#line').hidden = true;
    intro.classList.add('active');
  }
  const homeButton = ['메인 화면', home];
  // From the road back to the paddock
  function park(track) {
    race = null;
    huds.replaceChildren();
    $('#line').hidden = true;
    parade(track);
  }
  function hub() {
    park(season.round);
    const i = season.round,
      list = table(season),
      place = list.findIndex(([id]) => id === 'p1') + 1;
    const lead = list[0][0] === 'p1' ? list[1] : list[0];
    show({
      face: postcard(i),
      tag: `시즌 ${i + 1} / ${tracks.length} · ${LEVELS[level]}`,
      title: tracks[i].name,
      text:
        tracks[i].note +
        `<small>${i ? `종합 ${place}위 ${season.points.p1}점 · ${lead[0] === list[0][0] ? '선두' : '2위'} ${names[lead[0]].name} ${lead[1]}점` : '여섯 경기의 점수를 모두 더해 우승자를 가립니다'}<br>상금 ${won(season.money)}</small>`,
      buttons: [['출발', () => (i || read('offroad_taught') ? start('season', i) : lesson(i))], ['차고', garage], ['타임 트라이얼', trials], ...(i ? [['새 시즌', fresh]] : []), homeButton],
    });
  }
  function fresh() {
    show({
      tag: `시즌 ${season.round + 1} / ${tracks.length}`,
      title: '처음부터 다시 달릴까요?',
      text: '지금 시즌의 점수와 상금, 부품이 사라집니다.',
      buttons: [['그대로 두기', hub], ['새 시즌 시작', () => ((season = newSeason()), write(slot(), season), hub())]],
    });
  }
  const pedals = () =>
    touch
      ? key('◀ ▶', '방향. 가속은 저절로 됩니다') + key('드리프트', '굽이에서 방향과 함께 누르면 미끄러지며 니트로가 찹니다') + key('공중에서', '코를 들거나 내려 땅의 기울기에 맞추세요')
      : key('W · ↑', '가속. 공중에서는 코 내리기') + key('S · ↓', '방향과 함께 누르면 드리프트. 공중에서는 코 들기') + key('A D · ← →', '방향') + key('SPACE', '니트로');
  function lesson(i) {
    write('offroad_taught', 1);
    show({
      face: postcard(i, 'yellow', 0.5, 0.4),
      tag: '첫 경기를 앞두고',
      title: '날고, 맞추고, 미끄러지고',
      text: `언덕을 빠르게 넘으면 차가 떠오릅니다. 차를 <b>내려앉을 땅의 기울기</b>에 맞추면 속도와 니트로를 얻고, 어긋나면 크게 느려집니다.${pedals()}`,
      buttons: [['출발', () => start('season', i)]],
    });
  }
  function garage() {
    const draw = () =>
      show({
        face: (c) => {
          c.fillStyle = '#3c2836';
          c.fillRect(0, 0, 150, 100);
          for (let x = 0; x < 150; x += 15) (c.fillStyle = '#4c3444'), c.fillRect(x, 0, 13, 58);
          c.fillStyle = '#5c4450';
          c.fillRect(0, 60, 150, 40);
          c.fillStyle = '#ffe08a';
          c.fillRect(45, 4, 60, 3);
          const s = art.buggy('yellow', 0.52, 0, 0);
          c.imageSmoothingEnabled = false;
          c.drawImage(s.canvas, 75 - s.w / 2, 90 - s.foot);
        },
        tag: `상금 ${won(season.money)}`,
        title: '차고',
        text:
          '<div class="list">' +
          Object.entries(parts)
            .map(([id, p]) => {
              const n = season.up[id],
                full = n === PRICES.length;
              return `<button data-part="${id}" ${full || season.money < PRICES[n] ? 'disabled' : ''}><span>${p.name} <span class="pips">${'■'.repeat(n)}${'□'.repeat(PRICES.length - n)}</span><small>${p.note}</small></span><span>${full ? '최고' : won(PRICES[n])}</span></button>`;
            })
            .join('') +
          '</div>',
        buttons: [['돌아가기', hub]],
      });
    draw();
    $('#text').onclick = (e) => {
      const id = e.target.closest('[data-part]')?.dataset.part;
      if (!id || !buy(season, id)) return;
      sound.play.buy();
      write(slot(), season);
      draw();
      $(`[data-part="${id}"]`)?.focus({ preventScroll: true });
    };
  }
  function pick(tag, title, text, note, go, back) {
    show({
      tag,
      title,
      text: `${text}<div class="list tracks" style="margin-top:10px">${tracks.map((t, i) => `<button data-track="${i}"><span>${t.name}</span><small>${note(i)}</small></button>`).join('')}</div>`,
      buttons: [['돌아가기', back]],
    });
    $('#text').onclick = (e) => {
      const b = e.target.closest('[data-track]');
      if (b && performance.now() - since > 400) go(Number(b.dataset.track));
    };
    $('[data-track]').focus({ preventScroll: true });
  }
  const trials = () => park(season.round) || pick('혼자 달리기', '타임 트라이얼', '가장 빨랐던 바퀴가 푸른 유령이 되어 함께 달립니다.', (i) => time(bestLap(i)), (i) => start('trial', i), hub);
  const versus = () => {
    park(0);
    pick('2P 대전', '어디서 겨룰까요?', touch ? '화면 위가 1P, 아래가 2P입니다.' : '1P는 WASD와 Space, 2P는 방향키와 Enter를 씁니다.', (i) => `${((road(i).length * 2) / 1000).toFixed(1)}km`, (i) => start('versus', i), home);
  };

  // ---------- race ----------
  const huds = $('#huds');
  function start(what, track) {
    kind = what;
    demo = null;
    $('#text').onclick = null;
    race = new Race({ track, level, emit: hear, players: what === 'versus' ? 2 : 1, laps: what === 'versus' ? 2 : 0, solo: what === 'trial', up: what === 'versus' ? { engine: 1, tyres: 1, springs: 1, tank: 1 } : season.up, round: what === 'season' ? season.round : what === 'versus' ? 1 : 0 });
    for (const p of race.players) p.auto = touch;
    trace = [];
    ghost = what === 'trial' ? { path: read('offroad_ghost_' + tracks[track].id), now: null } : null;
    view.load(race, ghost);
    sound.song(tracks[track].id);
    huds.replaceChildren(...race.players.map((_, i) => board(i)));
    huds.classList.toggle('two', what === 'versus');
    const line = $('#line');
    line.hidden = what !== 'season';
    line.replaceChildren(...race.cars.map((c) => Object.assign(document.createElement('i'), { className: c.player === 0 ? 'me' : '', style: 'background:' + art.paints[c.color][0] })));
    taught = { air: 0, drift: 0, nitro: 0 };
    resume();
  }
  function board(i) {
    const el = document.createElement('div');
    el.className = 'hud';
    el.innerHTML = `<div class="place"></div><div class="time"></div><div class="speed"><b></b><small>km/h</small><div class="tank"><i></i></div></div><div class="toast" hidden></div><div class="hint" hidden></div>
      <div class="pad" aria-hidden="true"><button data-k="left" tabindex="-1">◀</button><button data-k="right" tabindex="-1">▶</button><button data-k="brake" tabindex="-1"></button><button data-k="nitro" tabindex="-1"></button></div>`;
    el.dataset.p = i;
    return el;
  }
  function resume() {
    card.hidden = true;
    document.activeElement?.blur();
    state = 'race';
    lastTime = left = 0;
  }
  function pause() {
    if (state !== 'race') return;
    state = 'pause';
    sound.quiet();
    const back = () => ((state = 'card'), stop(), kind === 'versus' ? versus() : kind === 'trial' ? trials() : hub());
    show({
      tag: `${tracks[race.track].name} · ${kind === 'trial' ? '타임 트라이얼' : `${Math.min(race.laps, race.players[0].lap + 1)} / ${race.laps}바퀴`}`,
      title: '일시 정지',
      text: kind === 'versus' ? key('1P', 'WASD · SPACE') + key('2P', '방향키 · ENTER') : pedals(),
      buttons: [['계속하기', resume], ['다시 출발', () => start(kind, race.track)], ['그만하기', back], ['메인 화면', home]],
    });
  }
  function stop() {
    sound.quiet();
    sound.song('garage');
  }

  function finished() {
    stop();
    const order = race.order;
    // Cars still on the road are given the time they were heading for.
    const total = (c) => c.done || race.t + Math.max(0, race.goal - c.s) / 48;
    if (kind === 'versus') {
      const [a, b] = race.players,
        first = a.place < b.place ? a : b;
      sound.play.win();
      return show({
        face: postcard(race.track, first.color, 0.3, 0),
        tag: `${tracks[race.track].name} · 2P 대전`,
        title: `${first.name} 승리!`,
        text: `${results(order, total)}<small>완벽한 착지 1P ${a.perfects}번 · 2P ${b.perfects}번</small>`,
        buttons: [['다시 겨루기', () => start('versus', race.track)], ['트랙 고르기', versus], homeButton],
      });
    }
    const me = race.players[0];
    if (me.place === 1) ArcadePlay.award(1);
    sound.play[me.place <= 3 ? 'win' : 'finish']();
    const tip = me.place <= 3 ? '' : me.perfects < 5 ? '공중에서 초록색이 될 때까지 코를 맞춰 보세요.' : me.best > 30 ? '굽이에 들어서며 브레이크와 방향을 함께 눌러 미끄러지세요.' : '니트로는 곧은 길에서 오래 쓰는 편이 좋습니다.';
    show({
      tag: `${tracks[race.track].name} · 완벽한 착지 ${me.perfects}번 · 가장 빠른 바퀴 ${time(me.best)}`,
      title: me.place === 1 ? '1위로 들어왔습니다!' : `${me.place}위`,
      text: results(order, total, true) + `<small>상금 +${won(PRIZE[me.place - 1] + me.perfects * 15)}${tip ? '<br>' + tip : ''}</small>`,
      buttons: [
        ['결과 받기', () => {
          score(season, order);
          write(slot(), season);
          standings();
        }],
        ['다시 달리기', () => start('season', race.track)],
        homeButton,
      ],
    });
  }
  const results = (order, total, points) =>
    `<table>${order.map((c, i) => `<tr class="${c.player !== undefined ? 'me' : ''}"><td>${i + 1}</td><td>${swatch(c.color)}${c.name}</td><td class="num">${i ? '+' + (total(c) - total(order[0])).toFixed(2) : time(total(c))}</td>${points ? `<td>${POINTS[i]}점</td>` : ''}</tr>`).join('')}</table>`;
  function standings() {
    const list = table(season),
      end = season.round === tracks.length;
    show({
      tag: `${season.round} / ${tracks.length}경기 종료`,
      title: '종합 순위',
      text: `<table>${list.map(([id, n], i) => `<tr class="${id === 'p1' ? 'me' : ''}"><td>${i + 1}</td><td>${swatch(names[id].color)}${names[id].name}</td><td>${n}점</td></tr>`).join('')}</table>`,
      buttons: [[end ? '시상식' : '다음 경기', end ? ending : hub], ...(end ? [] : [['차고', garage]])],
    });
  }
  function ending() {
    const place = table(season).findIndex(([id]) => id === 'p1') + 1,
      champion = place === 1;
    ArcadeStorage.removeItem(slot());
    if (champion && level !== 'easy') ArcadePlay.award(2);
    if (champion) sound.play.win();
    const detail = `<small>${LEVELS[level]} · ${season.points.p1}점 · 우승한 경기 ${season.wins}번</small>`;
    show({
      face: postcard(champion ? 0 : 5, 'yellow', champion ? 0.5 : 0.3, champion ? 0.45 : 0),
      tag: champion ? '시즌 우승' : `종합 ${place}위`,
      title: champion ? '황야의 새 이름' : place <= 3 ? '시상대에 서다' : '먼지는 가라앉고',
      text:
        (champion
          ? '마지막 결승선 너머로 폭죽이 올랐다. 그림자가 먼저 다가와 장갑을 벗고 손을 내밀었다. 노란 버기는 흙투성이인 채로 해가 뜨는 협곡을 향해 한 바퀴를 더 돌았다.'
          : place <= 3
            ? '손에 쥔 트로피는 작았지만 묵직했다. 맨 윗자리의 그림자가 고개를 끄덕였다. 다음 시즌에는 저 자리에서 협곡을 내려다볼 차례다.'
            : '관중이 떠난 결승선에 바퀴 자국만 남았다. 정비 상자를 닫으며 다시 지도를 펼친다. 협곡은 늘 그 자리에 있다.') + detail,
      buttons: [['새 시즌', () => ((season = newSeason()), hub())], homeButton],
    });
  }

  // ---------- events from the race ----------
  const say = (i, text, tone = '', time = 1100) => {
    const el = huds.children[i]?.querySelector('.toast');
    if (!el) return;
    el.textContent = text;
    el.className = 'toast ' + tone;
    el.hidden = false;
    clearTimeout(el.timer);
    el.timer = setTimeout(() => (el.hidden = true), time);
  };
  let taught = {};
  function hear(name, data) {
    if (name === 'count') {
      sound.play.count();
      return race?.players.forEach((_, i) => say(i, data, 'big', 900));
    }
    if (name === 'go') {
      sound.play.go();
      return race.players.forEach((_, i) => say(i, '출발!', 'big', 700));
    }
    view.hear(name, data);
    const mine = data.player !== undefined;
    if (name === 'bump' && race.players.some((p) => Math.abs(p.s - data.s) < 5)) return sound.play.bump();
    if (!mine) return;
    sound.play[name]?.();
    if (touch && ['rough', 'crash', 'fall', 'burn'].includes(name)) navigator.vibrate?.(60);
    const i = data.player;
    if (name === 'perfect') {
      say(i, '완벽한 착지!', 'good');
      if (kind !== 'versus') ArcadePlay.award(0);
    } else if (name === 'rough') say(i, '거친 착지', 'bad', 800);
    else if (name === 'crash') say(i, '쾅!', 'bad', 800);
    else if (name === 'fall') say(i, '구덩이에 빠졌습니다', 'bad');
    else if (name === 'finish') say(i, `${data.place}위!`, 'big', 1600);
    else if (name === 'lap') {
      if (kind === 'trial') lapDone(data);
      else if (data.lap === race.laps - 1) say(i, '마지막 바퀴!', 'good');
      else if (data.lap < race.laps) say(i, time(data.last));
    }
  }
  function lapDone(c) {
    const id = tracks[race.track].id,
      old = bestLap(race.track);
    // The first lap starts from a standstill, but it counts all the same.
    if (!old || c.last < old) {
      ArcadeStorage.setItem('offroad_lap_' + id, c.last.toFixed(2));
      ghost.path = trace;
      write('offroad_ghost_' + id, trace);
      say(0, `새 기록 ${time(c.last)}`, 'good', 1800);
    } else say(0, `${time(c.last)} · +${(c.last - old).toFixed(2)}`, '', 1800);
    trace = [];
  }
  // Ten places a second along the best lap
  function haunt() {
    const c = race.players[0],
      t = race.t - c.lapAt;
    if (race.t < 0) return;
    while (trace.length <= t * 10) trace.push([c.s - c.lap * race.road.length, c.x, c.y, c.pitch].map((v) => Math.round(v * 100) / 100));
    const p = ghost.path,
      i = Math.floor(t * 10),
      u = t * 10 - i;
    if (!p || i + 1 >= p.length) return (ghost.now = null);
    const [s, x, y, pitch] = p[i].map((v, k) => v + (p[i + 1][k] - v) * u);
    ghost.now = { s, x, y, pitch };
  }

  // ---------- HUD ----------
  const LABEL = { brake: ['드리프트', '코 들기'], nitro: ['니트로', '코 내리기'] };
  function hud() {
    race.players.forEach((c, i) => {
      const el = huds.children[i];
      const set = (s, html) => {
        const e = $(s, el);
        if (e.was !== html) (e.innerHTML = html), (e.was = html);
      };
      set('.place', kind === 'trial' ? '' : `<b>${c.place}</b> / ${race.cars.length}`);
      const t = Math.max(0, kind === 'trial' ? race.t - c.lapAt : c.done || race.t);
      set('.time', kind === 'trial' ? `${time(t || 0.001)}<small>최고 ${time(bestLap(race.track))}</small>` : `${Math.min(race.laps, c.lap + 1)} / ${race.laps}바퀴<small>${time(t || 0.001)}</small>`);
      set('.speed b', String(Math.round(c.v * 3.6)));
      const tank = $('.tank', el);
      tank.style.setProperty('--fill', (c.nitro / race.tank(c)).toFixed(2));
      tank.classList.toggle('ready', c.nitro > 0.3);
      el.classList.toggle('flying', c.air && c.flown > 0.1);
      if (touch) for (const k in LABEL) set(`[data-k="${k}"]`, LABEL[k][c.air && c.flown > 0.1 ? 1 : 0]);
      if (!i) hint(c, el);
    });
    if (kind === 'season') {
      const lead = race.players[0].s,
        dots = $('#line').children;
      race.cars.forEach((c, i) => (dots[i].style.left = clamp(50 + (c.s - lead) / 4, 0, 100) + '%'));
    }
  }
  // The first races name the key at the moment it helps.
  function hint(c, el) {
    let text = '';
    if (kind === 'season' && season.round === 0 && race.t > 0 && !c.done) {
      const bend = race.road.seg(c.s + 30).curve,
        hard = Math.abs(bend) > 1 / 130;
      if (c.air && c.flown > 0.15 && taught.air < 6) text = key(touch ? '코 들기 · 내리기' : 'W · S', '땅의 기울기에 맞추세요');
      else if (c.drift && taught.drift < 5) text = key(touch ? (c.drift > 0 ? '▶' : '◀') : c.drift > 0 ? 'D' : 'A', '누르고 있으면 계속 미끄러집니다');
      else if (hard && taught.drift < 5) text = key(touch ? `${bend > 0 ? '▶' : '◀'} + 드리프트` : `${bend > 0 ? 'D' : 'A'} + S`, '미끄러지며 돌기');
      else if (!c.air && c.nitro > 0.9 && !c.burn && taught.nitro < 3) text = key(touch ? '니트로' : 'SPACE', '곧은 길에서 쓰세요');
      if (c.air !== taught.was && c.air) taught.air++;
      if (!!c.drift !== taught.slid && c.drift) taught.drift++;
      if (c.burn && !taught.burnt) taught.nitro++;
      Object.assign(taught, { was: c.air, slid: !!c.drift, burnt: c.burn });
    }
    const h = $('.hint', el);
    if (h.was !== text) (h.innerHTML = text), (h.was = text), (h.hidden = !text);
  }

  // ---------- input ----------
  const left1 = { KeyW: 'gas', KeyS: 'brake', KeyA: 'left', KeyD: 'right', Space: 'nitro' },
    right2 = { ArrowUp: 'gas', ArrowDown: 'brake', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'nitro' };
  const held = new Map(); // key or finger -> [player, pedal]
  function pedal(code) {
    if (code in left1) return [0, left1[code]];
    if (code in right2) return [kind === 'versus' ? 1 : 0, right2[code]];
    if (code.startsWith('Shift') && kind !== 'versus') return [0, 'nitro'];
  }
  function inputs() {
    return race.players.map((c, i) => {
      const on = (k) => [...held.values()].some(([p, name]) => p === i && name === k);
      const steer = (on('right') ? 1 : 0) - (on('left') ? 1 : 0),
        brake = on('brake');
      return { gas: on('gas') || (c.auto && !(brake && !steer)), brake, steer, nitro: on('nitro') };
    });
  }
  function release() {
    held.clear();
    for (const b of document.querySelectorAll('.held')) b.classList.remove('held');
  }
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat) return e.preventDefault();
      if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resume();
      else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) {
        e.preventDefault();
        $('#row .main').click();
      } else if (e.code.startsWith('Arrow')) {
        // Arrows walk through the buttons of a card.
        const all = [...card.querySelectorAll('button:enabled')],
          i = all.indexOf(document.activeElement);
        e.preventDefault();
        all[mod(i + (e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : -1), all.length)]?.focus();
      }
      return;
    }
    const p = pedal(e.code);
    if (p) {
      e.preventDefault();
      held.set(e.code, p);
    } else if (!e.repeat && (e.code === 'KeyP' || e.code === 'Escape')) pause();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => (release(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // Thumbs may slide from one button to the next.
  const fingers = new Map();
  function feel(e) {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pad button'),
      old = fingers.get(e.pointerId);
    if (!b || b === old) return;
    old?.classList.remove('held');
    fingers.set(e.pointerId, b);
    b.classList.add('held');
    held.set(e.pointerId, [Number(b.closest('.hud').dataset.p), b.dataset.k]);
  }
  huds.addEventListener('pointerdown', (e) => {
    if (state !== 'race' || !e.target.closest('.pad button')) return;
    e.preventDefault();
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    feel(e);
  });
  addEventListener('pointermove', (e) => state === 'race' && fingers.has(e.pointerId) && feel(e));
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      fingers.get(e.pointerId)?.classList.remove('held');
      fingers.delete(e.pointerId);
      held.delete(e.pointerId);
    });
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  let pilot; // a stand-in driver for the checks in the browser
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    if (state === 'card') sound.tick();
    if (state === 'card' && demo && !race) {
      if (!calm) roll();
      view.draw(dt);
    }
    if (state !== 'race' || !race) return;
    left += dt;
    while (left >= STEP) {
      left -= STEP;
      race.update(STEP, pilot ? pilot(race) : inputs());
      if (ghost) haunt();
    }
    sound.tick(race);
    hud();
    view.draw(dt);
    if (race.over) finished();
  }
  requestAnimationFrame(frame);

  window.offroadDebug = { get race() { return race; }, get state() { return state; }, get season() { return season; }, set pilot(f) { pilot = f; }, start, view, finished };
})();
