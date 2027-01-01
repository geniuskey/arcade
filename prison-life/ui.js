'use strict';
(() => {
  const { Escape, away, wrap, toward } = window.Prison;
  const art = window.PrisonArt,
    sound = window.PrisonSound;
  const $ = (s) => document.querySelector(s);
  const canvas = $('#view'),
    view = new window.PrisonView(canvas),
    map = $('#map').getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let level = 'normal';
  for (const b of document.querySelectorAll('[data-diff]')) b.onclick = () => (level = b.dataset.diff);
  $('#startBtn').onclick = () => {
    intro.classList.remove('active');
    sound.wake();
    game = new Escape(level, hear);
    evidenceLog.clear();
    enter(0);
  };

  const rules = [
    ['guard', '가구를 바라보고 <b>E · 행동</b>으로 사용하세요. 밤에 동전을 맞은 경비는 아침까지 쓰러집니다. 동전은 다가가면 다시 주워요. 아침에 죄수들이 나오면 청록색 동료에게 다가가세요. 12~13시에는 중앙 식탁에서 밥을 먹을 수 있어요. <b>06시~18시</b>에는 경비가 봐도 쫓아오지 않습니다. 경비 두 명의 뒤에서 열쇠를 빼내세요.', 'C', '앉아서 조용히 걷기'],
    ['dog', '<b>경비견</b>은 걷는 소리도 멀리서 듣습니다. 앉아서 움직이고, 동전을 던져 다른 곳으로 보내세요. 부품을 모으면 절단기가 됩니다.', 'SPACE', '동전 던지기'],
    ['camera', '붉은 빛은 <b>CCTV</b>의 시야입니다. 벽의 차단기를 내리면 그 구역의 불과 카메라가 꺼져요. 곧 경비가 확인하러 오니 자리를 피하세요.', 'E', '길게 눌러 차단기 내리기'],
    ['tower', '<b>탐조등</b>이 지나갈 때는 상자 옆에 붙어 앉으세요. 발전기 두 대를 끄면 전기 철조망을 자를 수 있습니다.', 'E', '길게 눌러 철조망 자르기'],
  ];
  const touchNames = { C: '앉기', SPACE: '동전', E: '행동' };

  let game,
    state = 'menu', // menu | card | play | caught | pause
    fx,
    clock = 0,
    walk = 0,
    since = 0,
    lastTime = 0,
    left = 0,
    toastTimer;
  const keys = new Set(),
    stick = { x: 0, y: 0 },
    once = {};
  let turn = 0,
    pitch = 0;

  // ---------- screens ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text, ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) {
      const c = $('#face').getContext('2d');
      c.clearRect(0, 0, 80, 80);
      c.drawImage(face.canvas, (80 - face.w) / 2, (80 - face.h) / 2);
    }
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
    $('#bedActions').hidden = true;
    card.hidden = false;
    $('#toast').hidden = true;
    release();
    $('#ok').focus({ preventScroll: true });
    // A key held from play must not dismiss the card straight away.
    since = performance.now();
  }
  function confirm() {
    if (performance.now() - since < 350) return;
    onConfirm();
  }
  $('#ok').onclick = confirm;
  function hide() {
    card.hidden = true;
    document.activeElement?.blur();
  }
  function resume() {
    hide();
    state = 'play';
    lastTime = 0;
    lock();
  }

  const chapters = [
    {
      title: '아홉 시의 알리바이',
      lines: [
        ['047번 · 민재', '사건이 난 밤 아홉 시, 나는 병원에서 딸의 손을 잡고 있었다. 그 시각 교도소 작업장에서 금고가 사라졌다. 출입 기록에 남은 이름은 내 것 하나였다.'],
        ['052번 · 준호', '“민재 씨. 그날 출입 기록을 고친 사람, 나예요. 소장이 시켰어요.”<br>옆 감방에서 쪽지가 밀려왔다. 뒷면엔 경비 두 명의 순찰 경로가 그려져 있었다.'],
      ],
      goal: '경비 두 명에게서 열쇠를 하나씩 빼내자.',
      clue: '병원 면회 기록부',
      reaction: '“여기 지우가 그린 별이 있어. 그날 내 이름 옆에 그려 놓은 거야.”',
    },
    {
      title: '작업반의 마지막 주문',
      lines: [
        ['052번 · 준호', '“소장이 내일 작업장을 비우라고 했어요. 금고를 실어 나른 트럭도, 그걸 본 반장도 아침이면 사라질 거예요. 제가 숨겨 둔 절단기를 찾아요. 수색에 걸릴까 봐 세 조각으로 나눠 뒀어요.”'],
      ],
      goal: '절단기 부품 세 개를 모아 통제실로 가자.',
      clue: '작업반장의 진술서',
      reaction: '진술서 밑에 손으로 꾹 눌러 쓴 숫자가 있었다. ‘통제실 3번 카메라. 21시 04분.’',
    },
    {
      title: '지워지지 않은 4분',
      lines: [
        ['052번 · 준호', '“그날 녹화 테이프를 지우라는 지시도 받았어요. 빈 테이프를 대신 내밀었죠. 원본은 아직 여기 있어요.”<br>준호의 손이 떨렸다. 민재는 그 손에 손전등을 쥐여 주었다. “이번엔 같이 하자.”'],
      ],
      goal: '차단기 세 개를 내려 운동장으로 나가자.',
      clue: '3번 카메라 원본 테이프',
      reaction: '영상 속 소장이 금고에서 꺼낸 봉투에는 ‘재소자 가족 의료 지원금’이라고 적혀 있었다.',
    },
    {
      title: '보내지 못한 답장',
      lines: [
        ['047번 · 민재', '철조망 너머로 공중전화가 보였다. 지우의 생일마다 둘은 초를 불기 전 소원을 하나씩 말하곤 했다. 올해 지우가 무슨 소원을 빌었는지, 민재는 아직 듣지 못했다.'],
      ],
      goal: '발전기 두 대를 끄고 절단기로 철조망을 자르자.',
      clue: '반송된 지우의 편지',
      reaction: '편지 뒷면에는 변호사의 전화번호가 적혀 있었다. ‘아빠, 이분이 아빠 얘기를 들어 주신대.’',
    },
  ];
  const evidenceLog = new Set();
  function scene(index, page = 0) {
    const chapter = chapters[index], [speaker, words] = chapter.lines[page];
    const more = page + 1 < chapter.lines.length;
    show({
      tag: '제' + (index + 1) + '장 · ' + game.block.name,
      title: chapter.title,
      face: speaker.startsWith('052') ? art.companionPortrait : art.faces.hero,
      text: '<div class="speaker">' + speaker + '</div>' + words +
        (more ? '' : '<div class="objective">' + chapter.goal + '</div>'),
      ok: more ? '다음' : '작전 확인',
      confirm: () => more ? scene(index, page + 1) : briefing(index),
      extra: [['건너뛰기', resume]],
      kind: 'story',
    });
  }
  function journal() {
    const entries = chapters.slice(0, game.index + 1).map((chapter, index) => {
      const found = evidenceLog.has(index);
      return '<div class="entry"><b>' + (index + 1) + '장 · ' + chapter.title + '</b>' +
        (found ? '<p>' + chapter.clue + '</p>' + window.Prison.blocks[index].evidence +
          '<small>' + chapter.reaction + '</small>' : '<p>증거 미발견</p>') + '</div>';
    });
    show({
      tag: '아홉 시의 알리바이 · 증거 ' + game.papers + ' / 4',
      title: '사건 수첩',
      text: entries.join('') + '<div class="objective">' + chapters[game.index].goal + '</div>',
      ok: '계속하기',
      confirm: resume,
      extra: [['돌아가기', () => { state = 'play'; pause(); }]],
      kind: 'plain journal',
    });
  }

  function enter(index, retry = false) {
    game.load(index);
    ready();
    if (index === 1) ArcadePlay.award(0);
    state = 'card';
    if (retry) briefing(index);
    else scene(index);
  }
  function briefing(index) {
    const { name, rule } = game.block;
    const [face, text, key, action] = rules[index];
    show({
      face: art.faces[face],
      tag: `${index + 1}구역 · ${name}`,
      title: rule,
      text: `${text}<span class="key"><kbd>${touch ? touchNames[key] : key}</kbd>${action}</span><span class="key safe"><kbd>${touch ? '행동' : 'E'}</kbd>나무 상자 · 사물함에 숨기</span>`,
      ok: index ? '들어가기' : '시작하기',
      confirm: resume,
    });
  }
  // Reset the picture for a fresh start on the current block.
  function ready() {
    view.load(game);
    sound.restart();
    pitch = 0;
    fx = { pitch: 0, bob: 0, sway: 0, eye: 0.6, reach: 0, calm };
    $('#floor').textContent = game.block.name;
    $('#sleepBtn').textContent = game.block.home ? '자기 (R)' : '자기';
    $('#stage').classList.toggle('in-house', !!game.block.floor || !!game.block.village || !!game.block.hospital);
    $('#stage').classList.toggle('at-home', !!game.block.home);
    if (!game.block.home) $('#item').src = art.props[game.block.item.id].canvas.toDataURL();
    hud();
  }
  function home() {
    hide();
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }
  const homeButton = ['메인 화면', home];

  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    sound.quiet();
    if (game.block.home) return show({
      tag: game.roomName, title: '일시 정지',
      text: game.block.hospital ? '치료가 끝나면 일어나 병원을 둘러보세요. 지도의 빨간 점은 남쪽 로비 출구예요.' : game.highway?.patrols.length ? '경찰차와 60m 이상 거리를 벌리면 수배가 풀려요. 마을로 복귀하면 경찰이 계속 추격해요.' : game.wanted ? '거리에서 경찰 시야를 6초간 벗어나면 수배가 풀려요. 수배 중에는 마당이나 가게에 들어갈 수 없어요. 체포되면 돈과 물건을 잃고 수감동으로 돌아갑니다.'
        : game.block.shop ? '카운터에서 점원과 대화하거나 구매 버튼으로 물건을 살 수 있어요. 들어온 문으로 돌아가면 거리로 나갈 수 있어요.'
        : game.block.village ? '북쪽 초록색 표지판을 향해 달리면 무한 고속도로에 진입해요.<br>남쪽 빨간 대문 왼쪽에 차고가 있어요. 하늘색 점은 주차한 차예요.<br>북쪽부터 차례로 내려오는 가게 안내도예요.<br><br>' +
          [0,4,8,12].map(i => game.block.shops.slice(i,i+4).map(s => game.block.ruins.has(s) ? "폐허" : s.name).join(' · ')).join('<br>') +
          '<br><br>노란 점은 입구, 초록 점은 주민이에요. 남쪽 빨간 대문으로 집에 돌아가세요.'
        : game.block.outdoor ? '돌길 끝 빨간 대문은 햇살마을로, 유리창이 달린 현관문은 거실로 이어져요.'
        : '<b>' + game.block.rooms.slice(0, 4).join(' · ') + '</b><br>━━ 중앙 복도 ━━<br><b>' +
          game.block.rooms.slice(4).join(' · ') + '</b><br><br>지도 왼쪽 위 방의 오른쪽 벽에 노란 계단이 있어요. 가까이 가서 층을 바꾸세요.' +
          (game.block.floor === 1 ? ' 빨간 표시는 마당으로 통하는 현관이에요.' : ''),
      ok: '계속하기', confirm: resume, extra: [['다시 하기', again], homeButton],
    });
    show({
      tag: `${game.block.name} · ${game.block.rule}`,
      title: '일시 정지',
      text: help(),
      ok: '계속하기',
      confirm: resume,
      extra: [['사건 수첩', journal], homeButton],
      kind: 'plain',
    });
  }
  const help = () =>
    touch
      ? '왼쪽을 끌어 이동 · 오른쪽을 끌어 둘러보기'
      : '<span class="keys"><kbd>WASD</kbd>이동<kbd>마우스 ← →</kbd>둘러보기<kbd>C</kbd>앉기<kbd>SHIFT</kbd>달리기<kbd>E</kbd>행동 · 숨기<kbd>J</kbd>점프<kbd>SPACE</kbd>동전 던지기<kbd>Q</kbd>뒤돌아보기<kbd>M</kbd>지도</span>';

  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function won() {
    state = 'card';
    sound.quiet();
    const key = 'prison_escape_best_' + level,
      best = Number(ArcadeStorage.getItem(key)) || Infinity;
    if (game.time < best) ArcadeStorage.setItem(key, game.time.toFixed(1));
    const record = `<small>탈출 ${time(game.time)} · 최고 ${time(Math.min(best, game.time))} · 발각 ${game.alarms}번 · 체포 ${game.catches}번 · 증거 ${game.papers}/4</small>`;
    ArcadePlay.award(1);
    const all = game.papers === 4;
    if (all) {
      ArcadePlay.award(2);
      sound.play.home();
    } else sound.play.clear();
    show({
      face: art.faces.hero,
      tag: all ? '진짜 결말' : '탈옥 성공',
      title: all ? '누명을 벗다' : '철조망 너머로',
      text: all
        ? '민재는 편지에 적힌 번호로 전화를 걸었다. 준호는 재판에서 자신이 고친 기록을 한 줄씩 읽었다. 원본 테이프가 재생되자 소장이 고개를 떨궜다.<br><br>무죄 판결이 난 날, 지우가 케이크에 초를 꽂았다. “아빠, 내 소원은 벌써 이뤄졌어. 이번엔 아빠 차례야.”' + record
        : '철조망 밖 공중전화에서 딸의 목소리가 들렸다. “아빠, 이제 집에 오는 거야?” 민재는 주머니 속 구겨진 종이를 만지작거렸다. “응. 오늘은 아빠가 초에 불을 붙여 줄게.” 집에 도착하니 지우가 케이크 옆에서 기다리고 있었다.<br><br>네 구역의 <b>증거 4개</b>를 모으면 재판의 결말이 달라집니다.' + record,
      ok: '집으로 돌아가기',
      confirm: () => {
        game.enterHome();
        ready();
        resume();
        toast('지우  “아빠, 여기야! 같이 초 불자.”', 'good');
      },
      extra: [['다시 하기', again], homeButton],
      kind: all ? 'dawn' : '',
    });
  }
  function again() {
    game = new Escape(level, hear);
    evidenceLog.clear();
    enter(0);
  }
  function lost() {
    state = 'card';
    const index = game.index,
      papers = game.papers - (game.evidence.taken ? 1 : 0);
    show({
      face: art.faces[game.killer],
      tag: `${game.block.name}에서 붙잡혔다`,
      title: '독방으로',
      text: {
        guard: '쫓기면 모퉁이를 돌아 시야를 끊고 상자나 사물함에 숨으세요. 느낌표가 물음표로 바뀌면 경비가 놓친 겁니다.',
        dog: '경비견 근처에서는 꼭 앉아서 움직이세요. 동전을 반대쪽으로 던지면 그쪽으로 달려갑니다.',
      }[game.killer],
      ok: '이 구역부터 다시',
      confirm() {
        // Evidence from earlier blocks stays with you; the clock keeps running.
        const { time: spent, skippedMinutes, lastMealDay, catches, alarms } = game;
        game = new Escape(level, hear);
        Object.assign(game, { time: spent, skippedMinutes, lastMealDay, catches, alarms, papers });
        evidenceLog.delete(index);
        enter(index, true);
      },
      extra: [homeButton],
    });
  }

  function toast(text, tone = '') {
    const el = $('#toast');
    el.textContent = text;
    el.className = tone;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2400);
  }

  // ---------- events from the game ----------
  const place = (at) => {
    const p = game.player,
      a = wrap(toward(p, at) - p.a);
    return { pan: Math.sin(a) * 0.85, level: Math.max(0, 1 - away(at, p) / 11) ** 1.5 };
  };
  let lockedAt = 0;
  const furnishingLabels = {
    bed: '침대에 눕기', stand: '일어나기', sit: '앉기', drawer: '서랍 열기', books: '책 읽기',
    cake: '케이크 먹기', cook: '빵 굽기', dine: '식사하기', tea: '차 마시기', game: '게임하기',
    piano: '피아노 연주하기', paint: '그림 그리기', fish: '물고기 먹이 주기', water: '물 주기',
    film: '영화 보기', sky: '별 관찰하기', exhibit: '전시품 살펴보기', window: '밖 내다보기',
    fountain: '소원 빌기',
  };

  function activity(title, text, extra = []) {
    state = 'card';
    show({ kind: 'plain activity', tag: game.roomName, title, text, ok: '돌아가기', confirm: resume, extra });
  }

  function pairs() {
    const deck = ['★','◆','♥','☀','★','◆','♥','☀'];
    for (let i = 7; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    activity('별빛 짝 찾기', '<div id="score">같은 그림을 찾아보세요 · 숫자 1~8 또는 터치</div><div id="pairs"></div>', [['다시 섞기', pairs]]);
    const board = $('#pairs'), score = $('#score');
    let first, count = 0, turns = 0, busy = false;
    deck.forEach((symbol, i) => {
      const button = document.createElement('button');
      button.textContent = i + 1;
      button.onclick = () => {
        if (busy || first === button || button.disabled) return;
        sound.play.clink(0, 0.35);
        button.textContent = symbol;
        button.className = 'flipped';
        if (!first) { first = button; return; }
        turns++;
        const pair = first;
        first = null;
        if (pair.textContent === symbol) {
          pair.disabled = button.disabled = true;
          count++;
        } else {
          busy = true;
          setTimeout(() => {
            for (const b of [pair, button]) {
              b.className = '';
              b.textContent = Array.from(board.children).indexOf(b) + 1;
            }
            busy = false;
          }, 720);
        }
        score.textContent = count + '/4쌍 · ' + turns + '번 시도';
        if (count === 4) {
          game.bestPairs = Math.min(turns, game.bestPairs || Infinity);
          score.textContent = '성공! ' + turns + '번 만에 완성 · 최고 기록 ' + game.bestPairs + '번';
          sound.play.home();
        }
      };
      board.append(button);
    });
  }

  function useFurniture(f) {
    const s = sound.play;
    if (f.action === 'game') return pairs();
    if (f.action === 'piano') {
      activity('거실의 작은 연주회', '숫자 1~8 또는 건반을 눌러 보세요.<div id="keys"></div>');
      [...'도레미파솔라시도'].forEach((note, i) => {
        const button = document.createElement('button');
        button.textContent = note;
        button.onclick = () => s.key(i);
        $('#keys').append(button);
      });
      return;
    }
    if (f.action === 'paint') {
      activity('내 그림', '칸을 눌러 색칠하거나 지우세요.<div id="pixels"></div>', [['지우기', () => { game.picture.clear(); useFurniture(f); }]]);
      game.picture ??= new Set();
      for (let i = 0; i < 96; i++) {
        const b = document.createElement('button');
        b.classList.toggle('ink', game.picture.has(i));
        b.onclick = () => b.classList.toggle('ink') ? game.picture.add(i) : game.picture.delete(i);
        $('#pixels').append(b);
      }
      return;
    }
    if (f.action === 'drawer') {
      s.door(0, 0.35, game.drawers.has(f.id));
      return toast(game.drawers.has(f.id) ? '서랍을 열었어요' : '서랍을 닫았어요');
    }
    if (['tea','cake','dine','cook'].includes(f.action)) {
      game.player.meal = 1.6;
      s.clink(0, 0.5);
      return toast({tea:'따뜻한 차를 마셨어요', cake:'지우와 케이크를 나눠 먹었어요', dine:'식사를 마쳤어요', cook:'갓 구운 빵을 맛봤어요'}[f.action] + ' · 체력 회복', 'good');
    }
    if (f.action === 'water' || f.action === 'fish' || f.action === 'fountain') {
      s.water(false);
      game.splash = { ...f, block: game.block, until: game.clock + 2.5 };
      return toast({water:'꽃에 물을 주었어요', fish:'물고기들이 먹이를 따라 모여들어요', fountain:'“내년에도 지우와 함께 이곳에 오게 해 주세요.”'}[f.action], 'good');
    }
    const pages = {
      books: ['지우의 그림일기', '오늘은 아빠가 자전거 뒤를 잡아 줬다. 모퉁이에서 돌아보니 아빠는 저 멀리서 손을 흔들고 있었다.', '혼자서도 탈 수 있었다. 그래도 내일 아빠랑 또 타야지.'],
      film: ['오래된 가족 영화', '화면 속 어린 지우가 첫걸음을 뗀다. 카메라가 흔들리고 민재의 웃음소리가 들린다.', '지우가 렌즈를 손으로 덮기 직전, 두 사람의 웃는 얼굴이 창문에 비친다.'],
      sky: ['별빛 전망실', '일곱 개의 별을 이으면 커다란 국자 모양이 된다.', '국자 끝 두 별을 이어 다섯 배쯤 뻗으면 북극성을 찾을 수 있다.'],
      exhibit: ['가족 전시실', '지우가 찰흙으로 빚은 작은 집. 지붕 밑에 두 사람의 이름이 새겨져 있다.', '작품 제목은 “아빠가 돌아오는 날”.'],
      window: ['창가에서', '돌길 양쪽에 꽃이 피었다. 대문 너머로 햇살마을 빵집이 보인다.', '오늘은 지우와 마당을 산책해 볼까?'],
    };
    const [title, a, b] = pages[f.action];
    const image = { film: art.room.screens[3], sky: art.room.screens[0], window: art.room.window, books: art.room.books, exhibit: art.room.bouquet }[f.action];
    const page = i => activity(title, '<img class="story-object" src="' + image.canvas.toDataURL() + '">' + (i ? b : a),
      [[i ? '처음으로' : '다음 장면', () => page(!i)]]);
    page(false);
  }

  function hear(name, data) {
    const s = sound.play;
    if (name === 'pedestrianHit') {
      pitch=0;
      s.smash();
      s.alarm();
      return toast('교통사고 발생 · 구급차와 경찰이 출동했어요','bad');
    }
    if (name === 'ambulanceArrived') {
      s.door(0,0.6,true);
      return toast('119 구급대 도착 · 햇살병원으로 이송합니다','good');
    }
    if (name === 'equipment') {
      s.door(0,.22,data.active);
      const states={cart:['서랍 닫힘','서랍 열림'],chair:['브레이크 해제','브레이크 잠금'],monitor:['기본 화면','상세 화면'],iv:['낮게 조절','높게 조절']};
      return toast(data.label+' · '+states[data.kind][Number(data.active)],'good');
    }
    if (name === 'wardWalk') {
      pitch=0;
      return toast('병원을 둘러보세요 · 남쪽 로비 빨간 문에서 퇴원','good');
    }
    if (name === 'hospital' || name === 'discharge') {
      ready();
      $('#stage').animate([{opacity:0},{opacity:1}],{duration:calm?0:550});
      return toast(name==='hospital'?'햇살병원 응급실에 도착했어요':'퇴원 완료 · 햇살마을로 돌아왔어요','good');
    }
    if (name === 'driverArrested') return toast('경찰이 사고 운전자를 체포했어요','good');
    if (name === 'launch' || name === 'incoming'){
      s.missile(name==='incoming');
      if(name==='incoming')toast('미사일 접근! 이동하거나 고도를 바꾸세요','bad');
      return;
    }
    if (name === 'gunfire') return s.gunfire(data);
    if (name === 'pilot') return toast(touch?'발사 버튼으로 연사 · 미사일 버튼으로 발사':'W 가속 · A/D 회전 · 마우스 시선 · Q 뒤보기 · C 정면');
    if (name === 'roofArrival') {
      pitch=0;
      return toast(touch?'옥상 가장자리에서 점프 버튼으로 뛰어내리기':'옥상 가장자리에서 Space 또는 J로 뛰어내리기');
    }
    if (name === 'roofEdge') return toast('빈 공간이 있는 옥상 가장자리로 이동하세요');
    if (name === 'noLanding') return toast('빈 곳이나 상점 옥상에 착륙하세요','bad');
    if (name === 'lowPass') return toast('헬기 저공비행 · 가까워지면 E로 탑승','bad');
    if (name === 'impactHeli') return s.smash();
    if (name === 'heliCrash') {
      s.smash();
      return toast('경찰 헬기 파괴!','good');
    }
    if (name === 'rotor') return s.rotor(data);
    if (name === 'airWarning') return toast('기관총 조준 중 · 이동하거나 고도를 바꾸세요!','bad');
    if (name === 'shotDown') {
      s.smash();
      return toast('헬기 파괴 · 응급실로 이송 중','bad');
    }
    if (name === 'reinforcement') return toast(game.player.flying?'추격 헬기 출동 · 정면에 맞추고 연사하세요':'경찰 지원 헬기 출동!','bad');
    if (name === 'helicopter') return toast('차량 5대 파괴 · 경찰 헬기 출동!', 'bad');
    if (name === 'patrolCrash') {
      s.metalCrash();
      return toast('경찰차 파괴! · '+(data===3?'내 차 수리 중 · 3초':'내 차 손상 '+data+'/3'),'bad');
    }
    if (name === 'trafficCrash') {
      s.metalCrash();
      return toast('차량 파괴 신고 · 경찰 출동! '+(data===3 ? '내 차 수리 중 · 3초' : '내 차 손상 '+data+'/3'),'bad');
    }
    if (name === 'repaired') return toast('수리 완료 · 다시 출발하세요','good');
    if (name === 'pursuitSiren') return s.pursuit(data);
    if (name === 'highway') {
      pitch=0;
      if (game.highway?.patrols.length) return toast('경찰차 추격! 60m 이상 거리를 벌리세요','bad');
      return toast(data ? '무한 고속도로 · 최고 시속 180km' : '햇살마을로 돌아왔어요','good');
    }
    if (name === 'driving') {
      pitch = 0;
      s.door(0,0.55,true);
      return toast(data ? (touch ? '스틱으로 운전 · 브레이크로 정지' : 'W/S 전진·후진   A/D 방향   Space 제동') : '주차 완료 · 지도에 차 위치를 표시했어요', 'good');
    }
    if (name === 'smash') {
      s.smash();
      return toast(data + ' 파괴!', 'bad');
    }
    if (name === 'brake') return toast('장애물에 막혔어요');
    if (name === 'impact') {
      s.alarm();
      return toast(data ? '경찰이 쓰러졌어요' : '주민이 쓰러졌어요 · 경찰 출동', 'bad');
    }
    if (name === 'noParking') return toast('내릴 공간이 부족해요');
    if (name === 'crime') {
      s.alarm();
      return toast(data.label + ' 신고! ' + (game.block.shop ? '뒤쪽 출구로 나가세요' : '경찰 시야를 6초간 벗어나세요'), 'bad');
    }
    if (name === 'escapedPolice') {
      s.unlock();
      if (game.highway) return toast('경찰차를 따돌렸어요 · 수배 해제','good');
      return toast('수배 해제 · 다시 가게와 마당에 갈 수 있어요','good');
    }
    if (name === 'arrested') {
      state = 'card';
      sound.quiet();
      s.caught();
      return show({
        face: art.faces.guard, tag:'햇살마을 경찰서', title:'다시 감옥으로',
        text:'경찰에게 붙잡혀 돈과 가방 속 물건을 모두 압수당했어요. 수감동에서 다시 탈옥해야 합니다.',
        ok:'감방으로', confirm: () => {
          game = new Escape(level,hear);
          evidenceLog.clear();
          ready();
          resume();
        }, extra:[homeButton],
      });
    }
    if (name === 'furnishing') return useFurniture(data);
    if (name === 'rest') return s.crouch(true);
    if (name === 'morning') {
      $('#stage').animate([{opacity:0},{opacity:1}], {duration:calm ? 0 : 950});
      s.home();
      return toast('다음 날 아침 7시 · 푹 자고 일어났어요', 'good');
    }
    if (name === 'talk') {
      const tips = [
        '남쪽 대문 옆 빵집에서 오늘 아침에 구운 빵 냄새가 나요.',
        '중앙 시장 오락실에서 네 쌍을 한 번에 맞춰 봤어요?',
        '피아노를 치고 싶으면 북쪽 소리악기에 가 봐요.',
        '저는 푸른 공원길 수족관에 먹이를 주러 가요.',
        '지우 생일이지요? 봄날꽃집에서 꽃을 준비해 뒀대요.',
        '분수를 따라 남쪽으로 걸어가면 집으로 가는 대문이 나와요.',
      ];
      return activity(data.name + '의 인사', '“' + tips[data.id % tips.length] + '”');
    }
    if (name === 'storeDoor') {
      ready();
      s.door(0,0.55,true);
      if (game.wanted) return toast('경찰 추격 중 · 6초간 시야 벗어나기', 'bad');
      return toast(game.block.shop ? data.name + ' · 카운터에서 대화하거나 물건을 살 수 있어요.' : data.name + ' 앞 거리', 'good');
    }
    if (name === 'stairs') {
      ready();
      s.step(1);
      toast(game.block.floor === 2 ? '2층 하늘 라운지 · 뒤쪽 계단으로 내려갈 수 있어요' : '1층 거실 · 정면에 빨간 현관이 있어요', 'good');
      return;
    }
    if (name === 'gift') {
      s.clink(0, 0.55);
      toast(data === 'bread' ? '빵집 주인  “지우 생일이지? 방금 구운 빵이야.”' : '꽃집 주인  “생일 축하한다고 전해 줘요!”', 'good');
      return;
    }
    if (name === 'frontDoor') {
      ready();
      s.door(0, 0.55, true);
      toast(game.block.village ? '햇살마을 · 분수 너머에 빵집과 꽃집이 있어요'
        : game.block.outdoor ? '마당 · 돌길 끝 대문으로 나가면 햇살마을이에요' : '거실로 돌아왔어요', 'good');
      return;
    }
    if (name === 'wish') {
      s.home();
      toast('민재  “내 소원은 매년 네 생일을 함께 보내는 거야.”', 'good');
      return;
    }
    if (name === 'jump' || name === 'land') s[name]();
    else if (name === 'pickup') {
      s.clink(0, 0.55);
      toast('동전을 주웠다 +1', 'good');
    } else if (name === 'knockdown') {
      const { pan, level } = place(data);
      s.knockdown(pan, level);
      toast('동전 명중! 경비가 아침 6시까지 쓰러진다', 'good');
    } else if (name === 'sit') s.crouch(true);
    else if (name === 'flush' || name === 'wash') {
      s.water(name === 'flush');
      toast(name === 'flush' ? '물을 내렸다. 경비는 감방 앞만 확인하고 돌아간다' : '세수를 하고 체력을 회복했다');
    } else if (name === 'cabinet') {
      s.clink(0, 0.55);
      toast(data.found ? '수납장에서 동전 1개를 찾았다' : data.open ? '빈 수납장이다' : '수납장을 닫았다');
    } else if (name === 'eat') {
      s.clink(0, 0.4);
      toast('점심 먹는 중…');
    } else if (name === 'fed') toast('잘 먹었다! 달리기 체력이 가득 찼다', 'good');
    else if (name === 'lunch') toast(data ? (game.serving ? '점심시간 · 지도에 표시된 노란 식탁에서 밥 먹기' : '점심시간') : '점심시간이 끝났다');
    else if (name === 'buddyCaught') {
      s.spotted(0, false);
      toast(data.gate ? '동료가 잡혔다! 옆 감방 문 앞에서 구출하자' : '동료가 잡혔다! 구역 시작 지점에서 구출하자', 'bad');
    }
    else if (name === 'joined') toast('동료가 합류했다!', 'good');
    else if (name === 'wake') toast('아침 6시 · 침대에서 푹 자고 일어났다', 'good');
    else if (name === 'shift') toast(data ? '아침 · 18시까지 경비가 쫓아오지 않는다' : '밤 · 경비가 순찰을 시작했다');
    else if (name === 'step' || name === 'crouch') s[name](data);
    else if (name === 'door' || name === 'doorStop' || name === 'clink') {
      const { pan, level: loud } = place(data);
      if (loud > 0.02) s[name](pan, loud, data.opening);
    } else if (['hide', 'unhide', 'throw', 'tired', 'snip'].includes(name)) s[name]();
    else if (name === 'watched') toast('경비가 보고 있다! 시야를 먼저 끊자', 'bad');
    else if (name === 'suspect') {
      s.suspect(place(data).pan, data.kind === 'dog');
      toast(data.kind === 'dog' ? '경비견이 귀를 세웠다' : '경비가 살피러 온다');
    } else if (name === 'spotted') {
      s.spotted(place(data).pan, data.kind === 'dog');
      toast(data.quarry === game.buddy ? '동료가 쫓기고 있다!' :
        data.kind === 'dog' ? '경비견이 달려온다!' : '들켰다! 시야를 끊고 숨자', 'bad');
    } else if (name === 'alarm') {
      s.alarm();
      const warning = game.block.outdoor ? '탐조등에 걸렸다!' : 'CCTV에 찍혔다!';
      toast(game.daytime ? warning : warning + ' 경비가 온다', 'bad');
    } else if (name === 'lost') toast('따돌렸다. 아직 근처를 찾고 있다');
    else if (name === 'item') {
      if (game.switches.length) s.power();
      else s.item(data);
      if (!game.open) toast(`${game.block.item.name} ${data} / ${game.block.need}`);
    } else if (name === 'unlock') {
      s.unlock();
      toast(game.block.outdoor ? '전기가 끊겼다! 초록 불빛의 철조망을 자르자' : '출구를 열 수 있다! 초록 불빛으로 가자', 'good');
    } else if (name === 'locked') {
      if (clock - lockedAt < 2.5) return;
      lockedAt = clock;
      s.locked();
      toast(game.block.outdoor ? '전기가 흐른다. 발전기부터 끄자' : `잠겨 있다. ${game.block.item.left} ${game.block.need - game.got}개 더 필요해`);
    } else if (name === 'evidence') {
      evidenceLog.add(game.index);
      s.evidence();
      state = 'card';
      show({
        face: art.props.evidence,
        tag: `증거 ${game.papers} / 4`,
        title: chapters[game.index].clue,
        text: data + '<small>' + chapters[game.index].reaction + '</small>',
        ok: '챙기기',
        confirm: resume,
        kind: 'paper',
      });
    } else if (name === 'caught') {
      state = 'caught';
      $('#hud').hidden = $('#slats').hidden = true;
      since = performance.now();
      sound.quiet();
      if (data.kind === 'dog') s.bite();
      else s.caught();
      if (touch) navigator.vibrate?.(250);
    } else if (name === 'clear') {
      s.clear();
      enter(game.index + 1);
    } else if (name === 'won') won();
  }

  // ---------- HUD ----------
  const small = {};
  const set = (id, value) => {
    if (small[id] === value) return;
    small[id] = value;
    return true;
  };
  function openBag(receipt = '') {
    if (!game.canOpenBag) return;
    const shop = game.homeAction === 'counter' ? game.block.shop : null;
    activity(shop ? shop.name + ' · 구매' : '내 가방',
      '<div class="balance">보유 금액 <b>' + game.loot + '코인</b></div>' +
      '<div id="stock"></div><div id="receipt" role="status"></div><div class="bag-title">내 가방</div><div id="contents"></div>');
    const row = (parent, store, description, label, click) => {
      const el = document.createElement('div'), image = document.createElement('img');
      el.className = 'stock-row';
      image.alt = '';
      image.src = art.storefront(store).goods.canvas.toDataURL();
      const name = document.createElement('div'), sub = document.createElement('small');
      name.textContent = store.product.name;
      sub.textContent = description;
      name.append(sub);
      const button = document.createElement('button');
      button.textContent = label;
      button.disabled = !click;
      if (click) button.onclick = click;
      el.append(image,name,button);
      $(parent).append(el);
    };
    if (shop) {
      const error = game.purchaseError;
      row('#stock', shop, shop.product.food ? '먹으면 체력 회복 · 1회용' : '어디서든 사용 · 재사용 가능',
        shop.product.price + '코인 구매', error ? null : () => {
          if (!game.buy()) return;
          sound.play.clink(0,0.7);
          openBag(shop.product.name + ' 구매 완료 · −' + shop.product.price + '코인');
        });
      $('#receipt').textContent = [receipt,error].filter(Boolean).join(' · ');
    }
    if (!game.bag.size) $('#contents').textContent = '가방이 비어 있어요. 가게 카운터에서 물건을 살 수 있어요.';
    for (const [action, item] of game.bag) {
      const product = item.shop.product;
      row('#contents',item.shop,product.food ? item.count + '개' : item.shop.name,product.food ? '먹기' : '사용', () => {
        if (!game.usePurchase(action)) return;
        if (product.food) {
          resume();
          sound.play.clink(0,0.5);
          toast(product.name + ' · 체력을 모두 회복했어요','good');
        } else if (['water','fish','bouquet'].includes(action)) {
          const picture = art.storefront(item.shop).goods.canvas.toDataURL();
          activity(product.name, '<img class="story-object" src="' + picture + '">' +
            ({water:'화분에 물을 주었어요.',fish:'작은 물고기에게 먹이를 주었어요.',bouquet:'꽃다발에서 봄 향기가 나요.'})[action],
            [['가방 보기', () => openBag()]]);
        } else useFurniture({ action });
      });
    }
  }

  function townHud() {
    const w = game.wanted;
    const bag = $('#bagButton');
    bag.hidden = state !== 'play' || !game.canOpenBag;
    if (!bag.hidden) {
      const shopping = game.homeAction === 'counter';
      const label = (touch ? '' : 'B · ') + (shopping ? '물건 구매' : '가방') + '  |  ' + game.loot + '코인';
      if (label !== bag.textContent) bag.textContent = label;
    }
    const target = state === 'play' && (game.block.village || game.block.shop) && game.crimeTarget;
    const button = $('#crime'), status = $('#wanted');
    button.hidden = !target;
    if (target && button.dataset.label !== target.label) {
      button.dataset.label = target.label;
      button.textContent = (touch ? '' : 'F · ') + target.label + '  +' + target.value;
    }
    status.hidden = !game.block.home || !w;
    if (status.hidden) return;
    status.classList.toggle('chasing', !!w);
    if(game.player.flying || w.reinforce>0){
      status.textContent=game.player.flying && w.helicopter?'추격 '+game.pursuers.length+'대 · 격추 '+(w.kills||0)+'대':w.reinforce>0?'지원 헬기 도착 '+Math.ceil(w.reinforce)+'초':w.helicopter?'헬기 추격 중 · '+(w.helicopter.hp??8)+'/8':'수배 중';
      return;
    }
    const air=w.helicopter ? (w.helicopter.drop>=.8?'저공 헬기 + ':'헬기 + ') : '';
    if (game.highway?.patrols.length) {
      const cars=game.highway.patrols;
      status.textContent=air+'경찰차 '+cars.length+'대 · '+Math.floor(Math.min(...cars.map(c=>c.gap)))+'m / 도주 60m';
      return;
    }
    if (game.block.village && w.patrols?.length && !w.hidden) {
      const distance=Math.ceil(Math.min(...w.patrols.map(c=>Math.hypot(c.x-game.player.x,c.y-game.player.y)))/.6);
      status.textContent=air+'경찰차 '+w.patrols.length+'대 추격 중 · '+distance+'m · '+game.loot+'코인';
      return;
    }
    const message = !w ? '' : w.delay > 0 ? '경찰 도착 ' + Math.ceil(w.delay) + '초 · ' :
      game.block.shop ? '경찰 진입! 출구로 이동 · ' :
      w.hidden > 0 ? '수배 해제까지 ' + Math.ceil(6-w.hidden) + '초 · ' : '수배 중 · 경찰 시야 벗어나기 · ';
    const label = air + message + game.loot + '코인';
    if (status.textContent !== label) status.textContent = label;
  }
  function hud() {
    townHud();
    const down=game.player.down || 0;
    $('#stage').classList.toggle('knocked-down',down>0);
    if (down) $('#stage').dataset.recovery=game.ambulance.arrived?'햇살병원으로 이송 중':'구급차 도착까지 '+Math.ceil(4-game.ambulance.elapsed)+'초';
    if (game.block.hospital) {
      const caption=game.player.inTreatment ? (game.clock<3?'햇살병원 · 치료 중 '+Math.ceil(3-game.clock)+'초':'햇살병원 · 치료 완료') : game.roomName;
      if ($('#floor').textContent!==caption) $('#floor').textContent=caption;
      drawMap();
    }
    $('#stage').classList.toggle('air-chase',!!game.wanted?.helicopter);
    const flying=!!game.player.flying;
    if ($('#stage').classList.contains('flying')!==flying){
      $('#stage').classList.toggle('flying',flying);
      $('[data-act=back]').textContent=flying?'미사일':'뒤돌기';
      $('[data-act=throw]').textContent=flying?'발사':'동전';
      $('[data-act=jump]').textContent=flying?'상승':'점프';
      $('[data-act=crouch]').textContent=flying?'하강':'앉기';
    }
    const driving = !!game.player.driving;
    if ($('#stage').classList.contains('driving') !== driving) {
      $('#stage').classList.toggle('driving', driving);
      $('[data-act=run]').textContent = driving ? '브레이크' : '달리기';
    }
    if (game.block.home) {
      $('#stage').classList.toggle('highway',!!game.highway);
      const lying = !!game.player.bed;
      $('#stage').classList.toggle('resting', lying);
      $('#bedActions').hidden = !lying || state !== 'play';
      $('#lieBtn').hidden = true;
      $('#sleepBtn').hidden = $('#riseBtn').hidden = !lying;
      if (lying && document.pointerLockElement) {
        hadLock = false;
        document.exitPointerLock();
      }
      if (game.block.floor || game.block.village) {
        const minutes = Math.floor(game.houseMinutes);
        const timeText = [Math.floor(minutes / 60) % 24, minutes % 60].map(n => String(n).padStart(2,'0')).join(':');
        const caption = game.highway ? (game.tunnel.inside ? '햇살터널 · 출구 '+Math.ceil(game.tunnel.end)+' m  ' : '무한 고속도로  ') + (game.highway.meters/1000).toFixed(2)+' km' : game.roomName + '  ' + timeText;
        if ($('#floor').textContent !== caption) $('#floor').textContent = caption;
        if (!game.highway) drawMap();
      }
      const action = game.homeAction;
      const opened = action === 'drawer' && game.drawers.has(game.homeFixture().id);
      let prompt = '';
      if (action === 'equipment') prompt=game.nearbyEquipment.label+' 조작';
      if (action === 'getUp') prompt='침대에서 일어나기';
      if (action === 'discharge') prompt='퇴원하고 마을로 돌아가기';
      if (action === 'ride') prompt = '자동차 타기';
      if (action === 'pilot') prompt='경찰 헬기 탑승';
      if (action === 'landRoof') prompt=game.flightRoof.name+' 옥상 착륙';
      if (action === 'returnFlight') prompt='마을 상공으로 복귀';
      if (action === 'landHeli') prompt='착륙하고 내리기';
      if (action === 'returnTown') prompt = '마을로 복귀';
      if (action === 'park') prompt = '주차하고 내리기';
      if (action === 'enterShop') prompt = game.nearbyShop.name + ' 들어가기';
      if (action === 'leaveShop') prompt = '거리로 나가기';
      if (action === 'counter') prompt = '점원과 대화 · ' + game.counterService.service;
      if (action === 'talk') prompt = game.neighborInTown.name + '에게 말 걸기';
      if (set('hint', 'home-' + action + opened + prompt)) {
        const label = prompt || {
          upstairs: '2층으로 올라가기', downstairs: '1층으로 내려가기',
          village: '햇살마을로 나가기', yard: '우리 집 마당으로', bread: '생일 빵 받기', bouquet: '꽃다발 받기',
          outside: '마당으로 나가기', inside: '집에 들어가기', wish: '함께 초 불기' }[action] || (opened ? '서랍 닫기' : furnishingLabels[action]) || '';
        $('#hint').hidden = $('#use').hidden = !action;
        $('#hint').innerHTML = '<kbd>E</kbd>' + label;
        $('#use').textContent = label;
      }
      return;
    }
    const detained = !!game.buddy.detained;
    const chased = game.guards.some((g) => g.mode === 'chase' && g.quarry === game.buddy);
    const status = detained ? '구금' : chased ? '추격 중' : '동료';
    if (set('buddyState', status)) {
      $('#buddy').textContent = (detained || chased ? '! ' : '◆ ') + status;
      $('#buddy').classList.toggle('alert', detained || chased);
    }
    if (set('minutes', game.minutes)) {
      const pad = (v) => String(v).padStart(2, '0');
      $('#watch').textContent = pad(Math.floor(game.minutes / 60)) + ':' + pad(game.minutes % 60);
      $('#period').textContent = game.daytime ? (game.lunch ? '점심' : game.minutes < 720 ? '아침' : '오후') : '밤';
      $('#shift').classList.toggle('day', game.daytime);
    }
    if (set('lives', game.lives))
      $('#lives').innerHTML = '<i></i>'.repeat(game.lives) + '<i class="gone"></i>'.repeat(game.level.lives - game.lives);
    $('#lives').ariaLabel = `남은 기회 ${game.lives}번`;
    if (set('got', game.got + '/' + game.block.need)) $('#count').textContent = `${game.got} / ${game.block.need}`;
    if (set('papers', game.papers)) $('#papers').textContent = game.papers;
    if (set('coins', game.coins)) $('#coins b').textContent = game.coins;
    const p = game.player,
      target = game.target(),
      job = target?.type;
    const [label, hold] = {

      eat: ['밥 먹기'],
      rescue: ['동료 구출'],
      toilet: ['변기에 앉기'],
      flush: ['물 내리고 일어나기'],
      sink: ['세수하기'],
      cabinet: ['수납장 열기'],
      closeCabinet: ['수납장 닫기'],
      openDoor: ['감방 문 열기'],
      closeDoor: ['감방 문 닫기'],
      leave: [p.hidden?.kind === 'crate' ? '상자에서 나오기' : '나가기'],
      hide: [target?.spot?.kind === 'crate' ? '상자에 숨기' : '사물함에 숨기'],
      steal: ['열쇠 빼내기'],
      switch: [game.block.outdoor ? '발전기 끄기' : '차단기 내리기', true],
      cut: ['철조망 자르기', true],
    }[job] || [''];
    if (set('hint', label)) {
      $('#hint').hidden = $('#use').hidden = !label;
      $('#hint').innerHTML = `<kbd>E</kbd>${label}${hold ? ' <small>길게</small>' : ''}`;
      $('#use').innerHTML = label + (hold ? '<small>길게 누르기</small>' : '');
    }
    const resting = !!p.bed;
    $('#bedActions').hidden = state !== 'play' || (!resting && job !== 'lie');
    $('#lieBtn').hidden = resting;
    $('#riseBtn').hidden = !resting;
    $('#sleepBtn').hidden = !resting || game.daytime;
    $('#stage').classList.toggle('resting', resting);
    if ((resting || job === 'lie') && document.pointerLockElement) {
      hadLock = false;
      document.exitPointerLock();
    }
    $('#task').hidden = game.task === null;
    $('#task').style.setProperty('--fill', (game.task || 0).toFixed(3));
    // The eye opens as somebody makes you out.
    $('#eye').style.setProperty('--open', game.exposure.toFixed(2));
    $('#eye').className = game.chased ? 'chase' : game.exposure > 0.05 ? 'seen' : p.hidden || p.crouch ? 'calm' : '';
    $('[data-act=crouch]').classList.toggle('on', p.crouch);
    $('#slats').hidden = !p.hidden;
    $('#slats').classList.toggle('crate', p.hidden?.kind === 'crate');
    $('#stamina').style.setProperty('--fill', p.stamina.toFixed(3));
    $('#stamina').classList.toggle('tired', p.tired);
    $('#stamina').classList.toggle('full', p.stamina === 1);
    // Red closes in from the side the danger is on, for playing without sound.
    const danger = Math.max(0, game.danger - 0.3);
    const el = $('#danger').style;
    el.setProperty('--level', danger.toFixed(2));
    el.setProperty('--x', `${(50 + Math.sin(game.bearing) * 62).toFixed(0)}%`);
    el.setProperty('--y', `${(50 - Math.cos(game.bearing) * 62).toFixed(0)}%`);
    drawMap();
  }
  function drawMap() {
    const { w, h, player: p } = game,
      n = 5;
    if (map.canvas.width !== w * n || map.canvas.height !== h * n) {
      map.canvas.width = w * n;
      map.canvas.height = h * n;
    }
    map.clearRect(0, 0, w * n, h * n);
    const dot = (at, color, r) => {
      map.fillStyle = color;
      map.fillRect(Math.round(at.x * n) - r, Math.round(at.y * n) - r, r * 2, r * 2);
    };
    if(game.outsideTown){
      map.fillStyle='#324e47';map.fillRect(0,0,w*n,h*n);
      const x=w/2+24.5-p.x,y=h/2+1-p.y;
      map.fillStyle='#596779';map.fillRect((x-2.6)*n,0,5.2*n,Math.max(0,y*n));
      map.fillStyle='#293349';map.fillRect((x-23.5)*n,y*n,47*n,43*n);
      const scale=Math.min(1,21/Math.abs(x-w/2),19/Math.abs(y-h/2));
      dot({x:w/2+(x-w/2)*scale,y:h/2+(y-h/2)*scale},'#ffcd62',5);
      return drawPlayer({x:w/2,y:h/2,a:p.a},n);
    }
    const colors = { '#': '#7a8396', '=': '#a8b4c6', '%': '#8595ad', K: '#59667a', H: '#3f9fd8', P: '#7a8396', T: '#ffb347', D: '#d9894a', c: '#7d5a36', t: '#5d6978', b: '#4d6350', ',': '#262b3a', '.': '#1a2338' };
    // He has worked in every one of these blocks: the plan is known, the details are not.
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = game.cells[y][x];
        map.globalAlpha = game.block.home || game.seen[y * w + x] ? 1 : 0.38;
        map.fillStyle = game.block.village && game.block.roads[y][x] ? '#485a71' : c === 'X' ? (game.open ? '#9dffc0' : '#ff2d3f') : colors[c];
        map.fillRect(x * n, y * n, n, n);
      }
    map.globalAlpha = 1;
    if (game.block.village) {
      for (const x of [12.5,24.5,36.5]) dot({x,y:1.5},'#31ff87',5);
      for (const shop of game.block.shops) if (!game.block.ruins.has(shop)) dot(shop,'#ffd76a',3);
      for(const heli of game.pursuers)dot(heli,'#ffae42',6);
      if (game.ambulance) dot(game.ambulance,'#fffdf5',6);
      for (const car of game.block.traffic) if (car.incident) dot(car.incident.officer,'#69afff',5);
      for (const person of game.locals) dot(person,'#64efbc',2);
      for (const plaza of game.block.plazas) if (!game.block.ruins.has(plaza)) dot(plaza,'#70cbff',4);
      if (!game.block.ruins.has(game.block.garage)) dot(game.block.garage,'#ffb14e',5);
      if (game.flight?.landed) dot(game.flight,'#ffae42',7);
      if (!game.player.driving) dot(game.car,'#49deff',4);
      dot(game.block.gate,'#ff475c',5);
      for (const cop of game.wanted?.patrols || []) dot(cop,Math.floor(clock*4)%2?'#ff3344':'#508bff',7);
      if (game.wanted) for (const officer of game.wanted.officers) dot(officer,'#ff224f',5);
      return drawPlayer(p,n);
    }
    if (game.block.hospital) {
      for (const person of game.block.people) dot(person,{doctor:'#fffdf5',nurse:'#4de6ce',patient:'#f8b46d'}[person.role],3);
      dot(game.block.entry,'#ff475c',6);
      return drawPlayer(p,n);
    }
    if (game.block.floor) {
      dot(game.block.stairs, '#ffce45', 4);
      if (game.block.entry) dot(game.block.entry, '#ff475c', 4);
      return drawPlayer(p, n);
    }
    const known = (at) => game.seen[Math.floor(at.y) * w + Math.floor(at.x)];
    for (const coin of game.droppedCoins) dot(coin, '#ffcc49', 2);
    if (game.serving) for (const table of game.tables) dot(table, '#ffdf69', 3);
    for (const i of game.inmates) {
      const at = game.sleepingAt(i) || i;
      if (i !== game.neighbor && known(at)) dot(at, '#fca274', 2);
    }
    if (game.buddy.detained) {
      dot(game.buddy, '#ff4357', 4);
      dot(game.buddy, '#fff9ea', 2);
    } else dot((game.neighbor && game.sleepingAt(game.neighbor)) || game.buddy, '#70f6cd', 3);
    for (const i of game.items) if (!i.taken && known(i)) dot(i, '#ffd76a', 2);
    for (const s of game.switches) if (!s.done && Math.floor(clock * 3) % 2) dot(s, '#fffdf5', 2);
    if (!game.evidence.taken && known(game.evidence)) dot(game.evidence, '#ff9a5c', 2);
    if (game.open && Math.floor(clock * 4) % 2) dot(game.exit, '#9dffc0', 4);
    for (const l of game.lights) {
      map.fillStyle = '#fff2c066';
      map.beginPath();
      map.arc(l.x * n, l.y * n, 1.5 * n, 0, 7);
      map.fill();
    }
    const cone = (at, range, half, color) => {
      map.fillStyle = color;
      map.beginPath();
      map.moveTo(at.x * n, at.y * n);
      map.arc(at.x * n, at.y * n, range * n, at.a - half, at.a + half);
      map.fill();
    };
    for (const c of game.cameras) if (c.on && known(c)) cone(c, 4, 0.36, '#ff2d3f77');
    // Guards you can see or hear.
    for (const g of game.guards)
      if (game.known(g)) {
        if (g.mode === 'down' || game.sleepingDog(g)) {
          dot(g, '#818fa9', 3);
          if (g.key) dot(g, '#ffd76a', 1);
          continue;
        }
        const hot = g.mode === 'chase';
        if (!game.daytime && g.kind === 'guard') cone(g, 3.4, 0.58, hot ? '#ff2d3f77' : '#ffe9a855');
        dot(g, hot ? '#ff2d3f' : g.mode === 'check' ? '#ffd76a' : '#ffb347', 3);
        if (g.key) dot(g, '#fffdf5', 1);
      }
    drawPlayer(p, n);
  }
  function drawPlayer(p, n) {
    map.save();
    map.translate(p.x * n, p.y * n);
    map.rotate(p.a);
    map.fillStyle = '#fffdf5';
    map.beginPath();
    map.moveTo(6, 0);
    map.lineTo(-4, -4);
    map.lineTo(-4, 4);
    map.fill();
    map.restore();
  }

  // ---------- input ----------
  const moveKeys = {
    KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0],
  };
  const press = { KeyX:'missile', KeyB: 'bag', KeyF: 'crime', KeyQ: 'back', KeyC: 'crouch', KeyE: 'use', Space: 'throw', KeyJ: 'jump', KeyM: 'map', KeyP: 'pause', Escape: 'pause' };
  function act(name) {
    if (state !== 'play') return;
    if (name === 'bag') openBag();
    else if (name === 'pause') pause();
    else if (name === 'map') $('#map').classList.toggle('off');
    else once[name] = true;
  }
  function release() {
    keys.clear();
    stick.x = stick.y = turn = 0;
    $('#knob').style.transform = '';
    for (const k in once) delete once[k];
    for (const b of document.querySelectorAll('.held')) b.classList.remove('held');
    if (state !== 'play' && document.pointerLockElement) { hadLock = false; document.exitPointerLock(); }
  }
  addEventListener('keydown', (e) => {
    if (state === 'menu' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!card.hidden) {
      if (e.repeat) return e.preventDefault();
      if (card.classList.contains('activity')) {
        if (e.code === 'Escape') { e.preventDefault(); resume(); return; }
        if (/^[1-8]$/.test(e.key)) {
          document.querySelectorAll('#pairs button, #keys button')[Number(e.key) - 1]?.click();
          return;
        }
      }
      if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) confirm();
      else if (['Enter', 'Space'].includes(e.code) && !card.contains(document.activeElement)) {
        e.preventDefault();
        confirm();
      }
      return;
    }
    if (game.block.home && game.player.bed && e.code === 'KeyR') act('sleep');
    if (e.code in moveKeys || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
    if(game.player.flying && (e.code==='KeyQ'||e.code==='KeyC')){
      if(!e.repeat)act(e.code==='KeyQ'?'rear':'center');
      return;
    }
    if (!e.repeat && press[e.code]) act(press[e.code]);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => (state === 'play' ? pause() : release()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  let hadLock = false;
  async function lock() {
    if (touch || game?.player.bed || game?.target()?.type === 'lie' || document.pointerLockElement) return;
    try {
      await canvas.requestPointerLock();
    } catch {
      // Dragging still turns the view, and a click asks again.
    }
  }
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) hadLock = true;
    else if (hadLock) {
      hadLock = false;
      pause();
    }
  });
  const look = (dx, dy, k) => {
    turn += dx * k;
    pitch = Math.max(-46, Math.min(46, pitch - dy * k * 90));
  };
  addEventListener('mousemove', (e) => {
    if (state === 'play' && document.pointerLockElement) look(e.movementX, e.movementY, 0.0024);
  });

  // Left half of the screen is a floating stick, the rest turns the head.
  const fingers = new Map();
  const pad = $('#pad');
  $('#stage').addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.target.closest('button')) return;
    if (e.pointerType === 'mouse') lock();
    const moves = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && ![...fingers.values()].some((f) => f.moves);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, moves });
    if (moves) {
      pad.style.left = e.clientX + 'px';
      pad.style.top = e.clientY + 'px';
      pad.classList.add('live');
    }
  });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || state !== 'play' || document.pointerLockElement) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    if (f.moves) {
      const size = Math.max(1, Math.hypot(dx, dy) / 44);
      stick.x = dx / 44 / size;
      stick.y = -dy / 44 / size;
      $('#knob').style.transform = `translate(${dx / size}px,${dy / size}px)`;
    } else {
      look(dx, dy, e.pointerType === 'mouse' ? 0.005 : 0.0075);
      f.x = e.clientX;
      f.y = e.clientY;
    }
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      if (fingers.get(e.pointerId)?.moves) {
        stick.x = stick.y = 0;
        $('#knob').style.transform = '';
        pad.removeAttribute('style');
        pad.classList.remove('live');
      }
      fingers.delete(e.pointerId);
    });
  for (const b of document.querySelectorAll('[data-act]')) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('held');
      b.setPointerCapture(e.pointerId);
      if (b.dataset.act !== 'run') act(b.dataset.act);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(type, () => b.classList.remove('held'));
  }
  $('#lieBtn').onclick = $('#riseBtn').onclick = () => act('use');
  $('#sleepBtn').onclick = () => act('sleep');
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  function read(dt) {
    let { x, y } = stick;
    for (const [code, [a, b]] of Object.entries(moveKeys))
      if (keys.has(code)) {
        x += a;
        y += b;
      }
    const arrows = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const input = {
      x,
      y,
      turn: turn + arrows * 2.7 * dt,
      rear:game.player.flying && !!once.rear,
      center:game.player.flying && !!once.center,
      fire: game.player.flying && (keys.has('KeyR') || !!$('[data-act=throw].held')),
      climb: keys.has('Space') || !!$('[data-act=jump].held'),
      descend: keys.has('ShiftLeft') || keys.has('ShiftRight') || !!$('[data-act=crouch].held'),
      run: (game.player.driving && keys.has('Space')) || keys.has('ShiftLeft') || keys.has('ShiftRight') || !!$('[data-act=run].held'),
      hold: keys.has('KeyE') || !!$('[data-act=use].held'),
      ...once,
    };
    turn = 0;
    for (const k in once) delete once[k];
    return input;
  }

  // ---------- frame ----------
  function fit() {
    const box = canvas.getBoundingClientRect();
    if (box.width && box.height) view.resize(box.width / box.height);
  }
  addEventListener('resize', fit);
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : STEP;
    lastTime = now;
    fit();
    if (state === 'caught') {
      const k = (now - since) / 1250;
      if (k < 1) return view.caught(game.killer, k, calm);
      $('#hud').hidden = false;
      hud();
      if (game.status === 'over') return lost();
      game.reset();
      ready();
      state = 'play';
      toast(`끌려 돌아왔다. 남은 기회 ${game.lives}번`, 'bad');
      return;
    }
    if (state === 'play') {
      clock += dt;
      left += dt;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP, read(STEP));
      }
      if (state === 'caught' || state === 'menu') return;
      const p = game.player;
      walk += p.moving ? dt * (p.running ? 12 : 7.5) : 0;
      const amount = calm ? 0 : p.moving ? (p.running ? 4 : 2) : 0;
      fx.bob += (Math.sin(walk) * amount - fx.bob) * Math.min(1, dt * 14);
      fx.sway += (Math.cos(walk / 2) * amount * 2.4 - fx.sway) * Math.min(1, dt * 9);
      fx.pitch = Math.round(pitch);
      fx.eye += ((p.down ? 0.15 : p.hidden?.kind === 'crate' ? 0.32 : p.crouch && !p.hidden ? 0.4 : 0.6) - fx.eye) * Math.min(1, dt * 11);
      fx.reach += ((game.coin ? 1 : 0) - fx.reach) * Math.min(1, dt * 8);
      if (state === 'play' && !game.block.home) sound.ambience(game, clock, place);
      hud();
    }
    view.draw(clock, fx);
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.prisonDebug = { get game() { return game; }, get state() { return state; }, enter, view };
})();
