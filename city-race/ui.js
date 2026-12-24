'use strict';
(() => {
  const { Night, cars, parts, PRICES, newSave, buyCar, buyPart, speed, far, clamp, swing } = window.CityRace;
  const { people, jobs, letters } = window.CityStory;
  const city = window.CityMap,
    art = window.CityArt,
    sound = window.CitySound;
  const STEP = 1 / 60;
  const $ = (s, from = document) => from.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);
  const view = new window.CityView($('#view'), calm);
  const won = (n) => Math.round(n).toLocaleString('ko-KR');

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let mode = 'normal';
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (mode = b.dataset.mode);
  $('#startBtn').onclick = async () => {
    intro.classList.remove('active');
    sound.wake();
    // Signs are painted with this font, so it has to be there first.
    await Promise.race([document.fonts.load('16px ArcadePixel', '차고A'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
    save = load();
    mode === 'endless' ? endlessCard() : save.job || save.letters.length ? hub() : prologue();
  };

  let game = null,
    save,
    state = 'menu', // menu | card | play | pause
    lastTime = 0,
    left = 0,
    since = 0,
    spin = 0,
    chat = [];

  // ---------- what is kept ----------
  const read = (id) => {
    try {
      return JSON.parse(ArcadeStorage.getItem(id));
    } catch {
      return null;
    }
  };
  const slot = () => 'cityrace_' + (mode === 'easy' ? 'easy' : 'normal');
  function load() {
    const s = read(slot());
    return s && Array.isArray(s.own) && s.job >= 0 ? { ...newSave(), ...s } : newSave();
  }
  const keep = () => ArcadeStorage.setItem(slot(), JSON.stringify(save));
  const best = () => read('cityrace_best') || { sum: 0, count: 0 };

  // ---------- cards ----------
  const card = $('#card'),
    face = $('#face');
  let moving = null; // draws the picture on the card again and again
  const portrait = (who) => ({ w: 48, h: 48, draw: (c) => art.face(c, who) });
  const sunrise = { w: 150, h: 100, wide: true, draw: (c) => art.sunrise(c, save.paint.coupe) };
  function show({ pic, tag, title, text, buttons, click }) {
    state = state === 'pause' ? 'pause' : 'card';
    face.hidden = !pic;
    moving = null;
    if (pic) {
      face.width = pic.w;
      face.height = pic.h;
      face.classList.toggle('wide', !!pic.wide);
      const c = face.getContext('2d');
      c.imageSmoothingEnabled = false;
      pic.draw(c);
      if (pic.moving) moving = () => pic.draw(c);
    }
    $('#tag').textContent = tag || '';
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#text').onclick = click || null;
    $('#row').replaceChildren(
      ...buttons.filter(Boolean).map(([label, action], i) => {
        const b = document.createElement('button');
        b.textContent = label;
        if (!i) b.className = 'main';
        // A key still being hammered must not dismiss the card straight away.
        b.onclick = () => performance.now() - since > 350 && (sound.wake(), action());
        return b;
      }),
    );
    card.hidden = false;
    card.scrollTop = 0;
    $('#touch').hidden = true;
    if (state === 'card') $('#hud').hidden = true;
    release();
    $('#row').firstChild.focus({ preventScroll: true });
    since = performance.now();
  }
  function home() {
    card.hidden = true;
    state = 'menu';
    game = null;
    sound.quiet();
    $('#hud').hidden = true;
    intro.classList.add('active');
  }
  const homeButton = ['메인 화면', home];
  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  const pedals = () =>
    touch
      ? key('스틱', '가고 싶은 쪽으로 기울이면 달립니다') + key('드리프트', '모퉁이에서 누르며 스틱을 꺾으면 미끄러집니다') + key('브레이크', '멈추고, 더 누르면 뒤로 갑니다')
      : key('W · ↑', '가속') + key('S · ↓', '브레이크, 더 누르면 후진') + key('A D · ← →', '방향') + key('SPACE', '손 브레이크. 모퉁이에서 미끄러집니다');
  // A parked city behind the cards
  function park(at) {
    game = new Night({ level: mode === 'easy' ? 'easy' : 'normal', save, emit: () => {} });
    game.free(at || city.places.garage);
    game.goal = game.way = null;
    view.load(game);
    $('#hud').hidden = true;
  }
  function prologue() {
    park();
    sound.song('garage');
    show({
      pic: portrait('haru'),
      tag: '비가 그치지 않는 도시',
      title: '우체국이 문을 닫은 밤',
      text: '회사 오닉스가 우체국을 사들여 문을 닫았습니다. 밤마다 멈춘 소식과 저녁밥을 대신 나르는 사람들이 생겼습니다.<br>당신은 <b>하루</b>. 오늘 밤 첫 출근을 한 배달원입니다.',
      buttons: [['시작하기', () => brief(0)], homeButton],
    });
  }
  const chapterLeft = () => `${save.job} / ${jobs.length}`;
  function hub() {
    park(save.job < jobs.length ? city.places[jobs[save.job].from] : city.places.garage);
    sound.song('garage');
    const next = jobs[save.job];
    show({
      pic: portrait(next ? next.who : 'haru'),
      tag: next ? next.chapter : '비가 그친 도시',
      title: next ? `다음 일: ${next.title}` : '어디로 갈까요?',
      text: `${next ? `${people[next.who]}의 연락이 와 있습니다.` : '도시는 조용해졌지만 배달은 계속됩니다.'}<small>마친 일 ${chapterLeft()} · 편지 ${save.letters.length} / ${letters.length} · 돈 ${won(save.money)}</small>`,
      buttons: [next && ['일 받기', () => brief(save.job)], ['도시 달리기', () => roam()], ['차고', () => garage(hub)], save.job > 0 && ['지난 일', again], homeButton],
    });
  }
  function brief(i) {
    const job = jobs[i];
    park(city.places[job.from]);
    const kinds = { go: '배달', race: '경주', tail: '미행', lose: '도주', decoy: '유인' };
    const list = [...new Set(job.steps.map((s) => Object.keys(kinds).find((k) => s[k] !== undefined)))].map((k) => kinds[k]).join(' · ');
    show({
      pic: portrait(job.who),
      tag: `${job.chapter} · ${list}`,
      title: job.title,
      text: `${people[job.who]}: “${job.text}”<small>보수 ${won(job.pay)}${save.best[i] ? ` · 최고 ${won(save.best[i])}` : ''}</small>${i ? '' : pedals()}`,
      buttons: [['출발', () => begin((g) => g.start(i))], i || save.job ? ['돌아가기', hub] : homeButton],
    });
  }
  function again() {
    show({
      tag: `마친 일 ${chapterLeft()}`,
      title: '지난 일 다시 하기',
      text: `<div class="list">${jobs.slice(0, save.job).map((j, i) => `<button data-job="${i}"><span>${j.title}<small>${j.chapter}</small></span><span>최고 ${won(save.best[i] || 0)}</span></button>`).join('')}</div>`,
      buttons: [['돌아가기', hub]],
      click: (e) => {
        const b = e.target.closest('[data-job]');
        if (b && performance.now() - since > 350) brief(Number(b.dataset.job));
      },
    });
  }
  function endlessCard() {
    save = { ...newSave(), ...(read('cityrace_normal') || {}) };
    park();
    sound.song('garage');
    const b = best();
    show({
      pic: garagePic(),
      tag: '무한 배달',
      title: '해가 뜰 때까지',
      text: `배달을 마칠 때마다 시간이 늘어납니다. 뒤로 갈수록 시간은 짧아지고 경찰은 늘어납니다. 열기가 높을수록 보수도 큽니다.<small>차고에 있는 차로 달립니다 · 최고 기록 ${won(b.sum)} (${b.count}건)</small>${pedals()}`,
      buttons: [['출발', () => begin((g) => g.endless())], homeButton],
    });
  }

  // ---------- garage ----------
  const garagePic = () => ({
    w: 96,
    h: 96,
    moving: true,
    draw: (c) => {
      c.fillStyle = '#1a1c40';
      c.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 6; i++) (c.fillStyle = '#23264e'), c.fillRect(i * 16, 0, 14, 40);
      c.fillStyle = '#ff7063';
      c.fillRect(16, 5, 64, 2);
      c.fillStyle = '#2c3060';
      c.fillRect(0, 42, 96, 54);
      c.fillStyle = '#3a3f7c';
      c.beginPath();
      c.ellipse(48, 66, 42, 21, 0, 0, 7);
      c.fill();
      const m = cars[save.car], s = art.carAt(save.car, m, save.paint[save.car], calm ? 0.6 : spin), k = 2;
      c.drawImage(s.c, 48 - s.x * k, 68 - s.y * k, s.c.width * k, s.c.height * k);
    },
  });
  function garage(back) {
    sound.song('garage');
    const draw = (focus) => {
      const rate = (id, k, a, b) => `<i style="--fill:${clamp((cars[id][k] - a) / (b - a), 0.08, 1)}"></i>`;
      const bars = (id) => `<span class="bars">속도${rate(id, 'top', 205, 270)}가속${rate(id, 'accel', 150, 245)}회전${rate(id, 'turn', 2.6, 4.1)}접지${rate(id, 'grip', 3, 7.8)}</span>`;
      const list = Object.entries(cars).map(([id, m]) => {
        const own = save.own.includes(id);
        return `<button data-car="${id}" class="${save.car === id ? 'on' : ''}" ${!own && save.money < m.price ? 'disabled' : ''}><span>${m.name}<small>${m.note}</small>${bars(id)}</span><span>${save.car === id ? '타는 중' : own ? '고르기' : won(m.price)}</span></button>`;
      });
      const more = Object.entries(parts).map(([id, p]) => {
        const n = save.up[id];
        return `<button data-part="${id}" ${n === PRICES.length || save.money < PRICES[n] ? 'disabled' : ''}><span>${p.name} ${'■'.repeat(n)}${'□'.repeat(PRICES.length - n)}<small>${p.note}</small></span><span>${n === PRICES.length ? '최고' : won(PRICES[n])}</span></button>`;
      });
      const paint = save.paint[save.car] || art.usual[save.car];
      const swatches = ['red', 'blue', 'white', 'black', 'gold', 'mint', 'pink', 'silver'].map((p) => `<button data-paint="${p}" class="${p === paint ? 'on' : ''}" aria-label="${p}" style="background:${art.paints[p]}"></button>`);
      show({
        pic: garagePic(),
        tag: `돈 ${won(save.money)}`,
        title: `차고 · ${cars[save.car].name}`,
        text: `<div class="paints">${swatches.join('')}</div><div class="list">${list.join('')}${more.join('')}</div>`,
        buttons: [['나가기', back]],
        click: (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          const { car, part, paint } = b.dataset;
          const top = $('.list').scrollTop;
          if (car && save.own.includes(car)) save.car = car;
          else if (car ? buyCar(save, car) : part ? buyPart(save, part) : false) sound.play.buy();
          else if (paint) save.paint[save.car] = paint;
          else return;
          keep();
          draw(car ? `[data-car="${car}"]` : part ? `[data-part="${part}"]` : `[data-paint="${paint}"]`);
          $('.list').scrollTop = top;
        },
      });
      if (focus) $(focus)?.focus({ preventScroll: true });
    };
    draw();
  }

  // ---------- driving ----------
  function begin(go) {
    game = new Night({ level: mode === 'easy' ? 'easy' : 'normal', save, emit: hear });
    chat = [];
    fields = {};
    toast();
    go(game);
    view.load(game);
    resume();
  }
  const roam = (at) => begin((g) => (g.free(at || (save.job < jobs.length ? city.places[jobs[save.job].from] : city.places.garage)), say('haru', save.job < jobs.length ? `둘러보다가 노란 고리에 서면 다음 일을 받을 수 있어.` : '오늘은 그냥 달려 볼까.')));
  function resume() {
    card.hidden = true;
    $('#hud').hidden = false;
    document.activeElement?.blur();
    state = 'play';
    lastTime = left = 0;
    $('#touch').hidden = !touch;
    tune();
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    const m = game.mode;
    const quit = () => ((state = 'card'), keep(), m === 'endless' ? endlessCard() : hub());
    show({
      tag: m === 'job' ? game.job.title : m === 'endless' ? `무한 배달 · ${game.drops}건` : '도시 달리기',
      title: '일시 정지',
      text: pedals() + (m === 'free' ? '' : `<small>${m === 'job' ? game.step.say : '노란 고리에 멈추면 배달 완료입니다.'}</small>`),
      buttons: [['계속하기', resume], m !== 'free' && ['다시 하기', () => (game.retry(), view.load(game), toast(), resume())], ['그만하기', quit], homeButton],
    });
  }
  const tune = () => sound.song(!game ? 'garage' : game.stars ? 'chase' : game.rivals ? 'race' : game.mode === 'free' ? 'night' : 'job');

  const why = {
    time: ['늦었습니다', '차 사이를 스치고 미끄러져 열기를 올리면 차가 더 빨라집니다.'],
    cargo: ['짐이 부서졌습니다', '모퉁이에 들어가기 전에 먼저 속도를 줄이세요.'],
    caught: ['붙잡혔습니다', '막히면 후진으로 빠져나오세요. 멈춰 있으면 붙잡힙니다.'],
    beaten: ['한발 늦었습니다', '열기는 최고 속도를 올려 줍니다. 앞차를 아슬아슬하게 스쳐 보세요.'],
    noticed: ['들켰습니다', '빨간 원 밖에서 따라가세요.'],
    gone: ['놓쳤습니다', '노란 원 안에 머물러야 합니다.'],
  };
  function hear(e, a, b) {
    const p = sound.play;
    if (e === 'say' || e === 'step') {
      if (a.say) say(a.say.startsWith('…') || game.job.who !== 'zero' ? game.job.who : 'haru', a.say);
      if (game.k) p.step(), toast('다음!', 'good');
      tune();
    } else if (e === 'part') toast('도착!', 'good');
    else if (e === 'count') toast(a ? String(a) : '출발!', 'count', 0.9), a ? p.count() : p.go();
    else if (e === 'hit') {
      view.hit(a.power, a.x, a.y);
      p.hit(a.power);
      if (touch && a.power > 80) navigator.vibrate?.(40);
    } else if (e === 'crack') p.crack(), view.say(`짐 ${Math.ceil(a)}%`, a < 40 ? '#ff7a7a' : '#ffd0a0');
    else if (e === 'trick') {
      const name = { drift: '드리프트', near: '스치기', facing: '정면 스치기', cop: '경찰 스치기' }[a];
      view.say(name + (b.n > 1 ? ` ×${b.n}` : ''), { drift: '#ffc65a', near: '#8af0ff', facing: '#ff9ad0', cop: '#ff9a8a' }[a]);
      a === 'drift' ? p.drift(b.n) : p.near(b.n);
    } else if (e === 'bank') p.bank(), view.say(`+${won(a)}`, '#ffd84a', b > 3);
    else if (e === 'drop') p.drop(), view.say('연속 끊김', '#a8acd8');
    else if (e === 'star') p.star(), toast(a > 1 ? `수배 ${a}단계` : '경찰이 쫓아옵니다', 'bad'), tune();
    else if (e === 'lost') p.lost(), toast('따돌렸습니다', 'good'), tune();
    else if (e === 'held') toast('멈추면 붙잡힙니다!', 'bad', 1);
    else if (e === 'block') say('yuri', '앞에 경찰차가 길을 막고 있어. 빈 쪽으로 빠져!');
    else if (e === 'flat') p.flat(), toast('타이어 펑크!', 'bad');
    else if (e === 'honk') far(a, game.me) < 260 && p.honk();
    else if (e === 'hurry') game.clock <= 10 && game.clock > 9 && p.hurry();
    else if (e === 'gate') p.gate();
    else if (e === 'order') toast(`${a.name}까지`, 'good');
    else if (e === 'drop off') p.step(), view.say(`+${won(a)}`, '#ffd84a', true);
    else if (e === 'letter') {
      p.letter();
      keep();
      toast(`편지 ${save.letters.length} / ${letters.length}`, 'good');
      say('haru', letters[a]);
      if (save.letters.length === letters.length && save.done) later(epilogue);
    } else if (e === 'offer') keep(), brief(a);
    else if (e === 'garage') keep(), garage(() => roam(city.places.garage));
    else if (e === 'won') later(() => paid(a), 0.7), p.win(), toast('완료!', 'good', 2);
    else if (e === 'failed') later(() => failed(a), 0.8), p.lose(), toast(why[a][0], 'bad', 2);
    else if (e === 'fined') later(() => fined(a), 0.8), p.lose(), toast('붙잡혔습니다', 'bad', 2);
    else if (e === 'finished') later(() => finished(a), 0.8), p.lose(), toast(why[a.why][0], 'bad', 2);
  }
  let soon = null;
  const later = (run, wait = 2.5) => (soon = { run, wait, game });

  function paid(pay) {
    const i = game.index, job = game.job;
    keep();
    if (i === 0) ArcadePlay.award(0);
    if (job.last) return ending(pay);
    const row = (name, n) => (n ? `<tr><td>${name}</td><td>${won(n)}</td></tr>` : '');
    show({
      pic: portrait(job.who),
      tag: job.chapter,
      title: `${job.title} 완료`,
      text: `<table>${row('보수', pay.base)}${row('남은 시간', pay.time)}${row('짐 상태', pay.care)}${row('운전 솜씨', pay.tips)}<tr class="sum"><td>합계${pay.best && save.best[i] !== pay.base ? ' · 최고 기록' : ''}</td><td>${won(pay.sum)}</td></tr></table>`,
      buttons: [
        i + 1 === save.job && save.job < jobs.length ? ['다음 일로', () => brief(save.job)] : ['돌아가기', hub],
        ['여기서 달리기', () => roam({ x: game.me.x, y: game.me.y, a: game.me.a })],
        ['차고', () => garage(hub)],
        homeButton,
      ],
    });
    sound.song('garage');
  }
  function failed(reason) {
    const [title, tip] = why[reason];
    show({
      pic: portrait(game.job.who),
      tag: game.job.title,
      title,
      text: `${tip}${game.k ? '<small>이번 구간부터 다시 시작합니다</small>' : ''}`,
      buttons: [['다시 하기', () => (game.retry(), view.load(game), toast(), resume())], ['그만하기', hub], homeButton],
    });
  }
  function fined(n) {
    keep();
    show({ tag: '도시 달리기', title: '붙잡혔습니다', text: n ? `벌금으로 ${won(n)}을 냈습니다.` : '다행히 주의만 받고 풀려났습니다.', buttons: [['다시 달리기', () => roam(city.places.garage)], ['돌아가기', hub], homeButton] });
  }
  function finished(r) {
    const old = best(), top = r.sum > old.sum;
    if (top) ArcadeStorage.setItem('cityrace_best', JSON.stringify({ sum: r.sum, count: r.count }));
    show({
      pic: garagePic(),
      tag: `무한 배달 · ${why[r.why][0]}`,
      title: top && r.sum ? '새 최고 기록!' : `${won(r.sum)}`,
      text: `<table><tr><td>배달</td><td>${r.count}건</td></tr><tr class="sum"><td>번 돈</td><td>${won(r.sum)}</td></tr></table><small>최고 기록 ${won(Math.max(old.sum, r.sum))}</small>`,
      buttons: [['다시 하기', () => begin((g) => g.endless())], homeButton],
    });
  }
  function ending(pay) {
    ArcadePlay.award(1);
    sound.song('dawn');
    const all = save.letters.length === letters.length;
    show({
      pic: sunrise,
      tag: '마지막 밤 · 새벽',
      title: '비가 그쳤습니다',
      text: `장부가 온 도시에 방송됐습니다. 오닉스의 문이 닫히고, 부두와 시장은 그대로 남았습니다. 다리를 건너는 붉은 차 뒤로 해가 떠오릅니다.<small>${all ? '차 안에는 아직 전하지 못한 편지 스무 통이 있습니다.' : `빗속에 날아간 편지 가운데 ${letters.length - save.letters.length}통이 아직 골목에 남아 있습니다.`} · 보수 ${won(pay.sum)}</small>`,
      buttons: [all ? ['편지를 전하러', epilogue] : ['돌아가기', hub], homeButton],
    });
  }
  function epilogue() {
    ArcadePlay.award(2);
    sound.song('dawn');
    show({
      pic: sunrise,
      tag: '스무 통의 편지',
      title: '새 우체국',
      text: '젖은 편지 스무 통이 모두 주인을 찾았습니다. 편지를 받은 사람들이 돈을 모아 닫힌 우체국의 문을 다시 열었습니다. 유리와 쇠망치, 헬멧을 벗은 제로까지 줄을 섰습니다.<br>새 간판 아래 첫 번째 배달원의 이름은 <b>하루</b>입니다.',
      buttons: [['돌아가기', hub], homeButton],
    });
  }

  // ---------- readings ----------
  let fields = {},
    toastLeft = 0;
  // Touches the page only when something changed
  const put = (sel, value) => {
    if (fields[sel] === value) return;
    fields[sel] = value;
    $(sel).textContent = value;
  };
  const flag = (sel, name, on) => $(sel).classList.toggle(name, on);
  function toast(text = '', kind = '', time = 1.8) {
    const el = $('#big');
    el.hidden = !text;
    el.textContent = text;
    el.className = kind;
    toastLeft = time;
  }
  function say(who, text) {
    chat = [{ who, text, t: 0 }];
    const el = $('#radio');
    art.face($('canvas', el).getContext('2d'), who);
    $('b', el).textContent = people[who];
    $('span', el).textContent = text;
    el.hidden = false;
    sound.play.radio();
  }
  function hud(dt) {
    const g = game, me = g.me, goal = g.goal;
    if (toastLeft > 0 && (toastLeft -= dt) <= 0) $('#big').hidden = true;
    if (chat[0] && (chat[0].t += dt) > 3.5 + chat[0].text.length * 0.07) (chat = []), ($('#radio').hidden = true);
    const job = g.mode === 'job', step = job && g.step;
    let where = goal?.name || '';
    if (g.rivals) where = `${Math.min(g.gates.length, me.gate + 1)} / ${g.gates.length} 관문`;
    else if (g.van) where = '승합차를 따라가세요';
    else if (step?.lose) where = '경찰을 따돌리세요';
    else if (step?.decoy) where = '붙잡히지 말고 버티세요';
    else if (g.mode === 'free') where = goal ? `다음 일: ${goal.name}` : '도시 달리기';
    put('#where', where);
    const rest = Math.max(0, g.clock);
    const clock = g.rivals ? `${g.place}위` : g.clock !== null && g.clock !== undefined && g.mode !== 'free' ? (rest < 10 ? rest.toFixed(1) : String(Math.ceil(rest))) : '';
    put('#clock', clock);
    flag('#clock', 'late', !g.rivals && g.clock < 10 && !step?.decoy);
    const length = goal && !goal.van && g.way ? city.length([me, ...g.way.slice(1)]) : 0;
    put('#far', g.mode === 'endless' ? `${g.drops}건 · ${won(g.earned + g.tips)}` : length ? `${Math.round(length / 50) * 10}m` : '');
    const m = $('#meter');
    const bar = g.van ? (g.lost > 0.02 ? ['멀어지는 중', g.lost, '#ffc65a'] : ['의심', g.notice, '#ff4a5e']) : g.cargo !== null && step?.cargo ? [step.cargo, g.cargo / 100, g.cargo < 40 ? '#ff4a5e' : '#7dffc4'] : null;
    m.hidden = !bar;
    if (bar) {
      $('span', m).textContent = bar[0];
      m.style.setProperty('--fill', bar[1].toFixed(2));
      m.style.setProperty('--bar', bar[2]);
    }
    $('#heat').style.setProperty('--fill', (g.heat / 100).toFixed(3));
    flag('#heat', 'full', g.heat > 75);
    const chain = $('#chain');
    chain.hidden = !g.chain;
    if (g.chain) put('#chain', `×${g.chain.n}  +${won(g.chain.money)}`);
    if (fields.stars !== g.stars) (fields.stars = g.stars), $('#stars').replaceChildren(...Array.from({ length: g.stars ? 5 : 0 }, (_, i) => Object.assign(document.createElement('i'), { className: i < g.stars ? 'on' : '' }))), $('#stars').setAttribute('aria-label', g.stars ? `수배 ${g.stars}단계` : '');
    flag('#stars', 'seen', g.seen && Math.floor(g.t * 5) % 2 === 0);
    const cool = $('#cool');
    cool.hidden = !g.stars || g.seen || step?.decoy;
    cool.style.setProperty('--fill', (1 - g.cool).toFixed(2));
    put('#money', g.mode === 'free' ? won(save.money) : '');
    put('#speed b', String(Math.round(speed(me) * 0.62)));
    const hint = $('#hint');
    // The first minute teaches; after that the road does.
    const lesson = !(job && g.index === 0) ? '' : g.k === 0 ? (speed(me) < 60 && g.t < 12 ? (touch ? '스틱을 기울여 출발하세요' : 'W 또는 ↑ 로 출발하세요') : far(me, goal) < 260 ? '노란 고리 안에서 속도를 줄이세요' : '') : g.heat < 5 && !touch ? '모퉁이에서 SPACE 와 방향키를 함께!' : '';
    hint.hidden = !lesson;
    if (lesson) put('#hint', lesson);
    view.radar($('#radar').getContext('2d'), g, 132, 100, 0.062);
  }

  // ---------- controls ----------
  const down = new Set(),
    fresh = new Set(); // pressed since the last frame, so that a very quick tap still counts
  const pad = { brake: false, hand: false, x: 0, y: 0, id: null };
  function release() {
    down.clear();
    fresh.clear();
    Object.assign(pad, { brake: false, hand: false, x: 0, y: 0, id: null });
    for (const b of document.querySelectorAll('#touch button')) b.classList.remove('held');
    $('#stick i').style.transform = '';
  }
  function wheel() {
    const on = (...codes) => codes.some((k) => down.has(k) || fresh.has(k));
    const i = { gas: on('KeyW', 'ArrowUp') ? 1 : 0, brake: on('KeyS', 'ArrowDown') || pad.brake ? 1 : 0, steer: (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0), hand: on('Space') || pad.hand };
    const push = Math.hypot(pad.x, pad.y);
    if (push > 0.25) {
      // The stick says where to go; the car turns until it points there.
      const off = swing(Math.atan2(pad.y, pad.x) - game.me.a);
      i.steer = clamp(off * 2.4, -1, 1);
      if (!pad.brake) i.gas = Math.abs(off) > 2 && speed(game.me) > 120 ? 0 : Math.min(1, push * 1.15);
    }
    fresh.clear();
    return i;
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state === 'play') pause();
      else if (state === 'pause') resume();
      return;
    }
    if (state !== 'play') {
      // Arrows move between the buttons of a card.
      if (state !== 'menu' && /^Arrow/.test(e.code)) {
        const list = [...card.querySelectorAll('button:enabled')], i = list.indexOf(document.activeElement);
        const to = list[(i + (/Right|Down/.test(e.code) ? 1 : -1) + list.length) % list.length];
        to?.focus();
        e.preventDefault();
      }
      return;
    }
    if (/^(Arrow|Space|Key[WASD])/.test(e.code)) {
      e.preventDefault();
      if (!e.repeat) down.add(e.code), fresh.add(e.code);
    }
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  for (const b of document.querySelectorAll('#touch button')) {
    const k = b.dataset.k;
    b.onpointerdown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      pad[k] = true;
      b.classList.add('held');
    };
    b.onpointerup = b.onpointercancel = () => ((pad[k] = false), b.classList.remove('held'));
  }
  // The stick wakes wherever the left thumb lands.
  const zone = $('#touch'),
    stick = $('#stick');
  function push(e) {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.x - R) / (R * 0.8), y = (e.clientY - r.y - R) / (R * 0.8);
    const l = Math.max(1, Math.hypot(x, y));
    (pad.x = x /= l), (pad.y = y /= l);
    $('i', stick).style.transform = `translate(${x * R * 0.7}px,${y * R * 0.7}px)`;
  }
  zone.onpointerdown = (e) => {
    if (pad.id !== null || e.clientX > innerWidth * 0.55) return;
    e.preventDefault();
    pad.id = e.pointerId;
    try {
      zone.setPointerCapture(e.pointerId);
    } catch {}
    push(e);
  };
  zone.onpointermove = (e) => e.pointerId === pad.id && push(e);
  zone.onpointerup = zone.onpointercancel = (e) => {
    if (e.pointerId !== pad.id) return;
    Object.assign(pad, { x: 0, y: 0, id: null });
    $('i', stick).style.transform = '';
  };
  $('#pause').onclick = pause;
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('resize', () => view.resize());

  // ---------- the clock ----------
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - (lastTime || now)) / 1000);
    lastTime = now;
    if (state === 'menu' || !game) return;
    spin += dt * 0.8;
    if (state === 'pause') return;
    if (state === 'card') {
      sound.tick(null);
      if (!game.over) for (left += dt; left >= STEP; left -= STEP) game.update(STEP, {});
      view.draw(dt, game);
      moving?.();
      return;
    }
    if (soon && soon.game === game && (soon.wait -= dt) <= 0) {
      const { run } = soon;
      soon = null;
      run();
      return;
    }
    let input = {};
    if (dt) input = wheel();
    game.me.brake = input.brake;
    for (left += dt; left >= STEP && state === 'play'; left -= STEP) game.update(STEP, input);
    if (state !== 'play') return;
    view.draw(dt, game);
    hud(dt);
    sound.tick(game, input.gas);
  }
  requestAnimationFrame(frame);

  window.cityDebug = {
    get game() {
      return game;
    },
    get state() {
      return state;
    },
    get save() {
      return save;
    },
    view,
    begin,
    brief,
    hub,
    keep,
  };
})();
