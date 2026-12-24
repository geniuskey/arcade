'use strict';
(() => {
  const { Duel, Solo, rivals, FULL } = window.Nova;
  const art = window.NovaArt,
    sound = window.NovaSound,
    names = window.NovaNames;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const view = new window.NovaView($('#view'), $('#sky'), calm);
  document.body.classList.toggle('touch', touch);

  // The intro belongs to ../assets/arcade/play.js. It drives these hidden controls.
  const intro = $('#startScreen');
  let mode = 'story';
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => (mode = b.dataset.mode);
  $('#startBtn').onclick = () => {
    intro.classList.remove('active');
    sound.wake();
    document.body.classList.toggle('solo', mode !== 'story');
    if (mode !== 'story') return solo();
    if (!save.seen) return prologue();
    map();
  };

  // ---------- words ----------
  const cast = {
    kong: {
      hello: '삐약! 나 엄청 빨라. 한눈팔면 별똥이 머리 위로 떨어진다!',
      lose: '어라, 내가 졌어? 그럼 별똥 부르는 법 알려 줄게.',
      friend: '내 별똥비를 멈춘 건 네가 처음이야! 우리 친구 하자, 응?',
      win: '삐약삐약! 내가 이겼다!',
      trick: '<b>별똥비</b>가 세 곳에 떨어져 박힙니다. 튀어나온 별은 줄을 채워 함께 지우세요.',
    },
    mong: {
      hello: '으음… 조금만 더 잘래. 이불 덮을 거니까 건드리지 마…',
      lose: '하암, 졌네. 이 이불 가져가. 폭신해.',
      friend: '누가 날 깨워 준 거, 백 년 만이야. 고마워.',
      win: '잘 자…',
      trick: '<b>안개</b>가 아래쪽을 덮습니다. 한 줄만 지우면 걷혀요.',
    },
    musoe: {
      hello: '…무겁다. …단단하다. …지지 않는다.',
      lose: '…졌다. 망치… 준다.',
      friend: '…내 무쇠, 막았다. …좋은 녀석. …친구.',
      win: '…이겼다.',
      trick: '<b>무쇠 줄</b> 두 개를 밀어 올립니다. 한 번 채우면 금이 가고, 다음에 사라집니다.',
    },
    seori: {
      hello: '손끝까지 얼려 줄까? 걱정 마, 별로 안 아파.',
      lose: '흥, 오늘은 조금 따뜻했을 뿐이야.',
      friend: '내 얼음을 깨다니… 너, 손이 따뜻하구나.',
      win: '거봐, 얼었지?',
      trick: '<b>얼음 기둥</b>이 한 줄을 막습니다. 바로 옆에 세 번 내리꽂으면 깨집니다.',
    },
    kkamak: {
      hello: '반짝이는 건 다 내 거야. 네 보관함도 마찬가지고.',
      lose: '쳇, 훔친 걸 도로 뺏기다니. 비법은 돌려줄게.',
      friend: '도둑질을 들킨 건 처음인데… 이상하게 기분이 좋네.',
      win: '잘 챙겨 간다, 꼬마 별!',
      trick: '<b>별 도둑</b>이 보관한 블록을 가져갑니다. 세 줄을 지우면 되찾습니다.',
    },
    pulse: {
      hello: '출렁, 출렁~ 같이 흔들리면 하나도 안 무서워.',
      lose: '와, 똑바로 서 있네? 물결 타는 법을 가르쳐 줄게.',
      friend: '내 물결을 잠재웠어! 네 옆은 참 고요하구나.',
      win: '출렁출렁, 재미있었어~',
      trick: '<b>출렁임</b>이 블록을 한쪽으로 밉니다. 반대쪽을 누르고 있으면 버틸 수 있어요.',
    },
    twin: {
      hello: '하나야, 저 애 왔어. / 두나야, 왼쪽이야. / 아니, 오른쪽이야!',
      lose: '둘이서도 졌네. / 하나 더 있으면 이겼을걸?',
      friend: '우리를 안 헷갈린 건 너뿐이야! / 셋이서 놀자!',
      win: '왼쪽? / 오른쪽! / 땡!',
      trick: '<b>거울 별</b>이 좌우를 바꿉니다. 한 줄만 지우면 돌아옵니다.',
    },
    nox: {
      hello: '작은 빛이 또 왔구나. 모두 여기서 꺼졌다. 너도 그럴 테지.',
      lose: '…왜 도망치지 않았지?',
      friend: '이렇게 많은 빛이… 나를 보러 온 거야?',
      win: '봐라. 결국 모두 어두워진다.',
      trick: '지금까지 본 <b>모든 기술</b>을 씁니다. 한 번 쓰러져도 <b>다시 일어납니다</b>.',
    },
  };
  const skills = {
    clean: '맨 아래 세 줄을 지웁니다.',
    fill: '별 아홉 개가 가장 낮은 칸을 메웁니다.',
    fog: '상대가 앞을 못 보고 자주 실수합니다.',
    hammer: '다음 블록이 망치가 되어 아래를 전부 부숩니다.',
    freeze: '상대가 6초 동안 멈춥니다.',
    return: '올라오는 돌을 모두 되돌리고 세 줄을 더 보냅니다.',
    calm: '12초 동안 블록이 떨어지지 않습니다.',
    twin: '14초 동안 공격이 두 배가 됩니다.',
  };
  const skies = ['sky', 'observatory', 'crater', 'observatory', 'stairway', 'sky', 'galaxy', 'galaxy'];
  const tunes = ['play', 'odd', 'play', 'quick', 'odd', 'quick', 'quick', 'dark'];
  const speech = (s) => s.split(' / ').map((l) => `<q>${l}</q>`).join('');

  // ---------- progress ----------
  const SAVE = 'nova_story',
    MARATHON = 'nova_marathon_best',
    SPRINT = 'nova_sprint_best';
  let save = { beaten: 0, friends: 0, skill: 'clean', falls: {}, seen: false };
  try {
    const s = JSON.parse(ArcadeStorage.getItem(SAVE));
    if (s && typeof s === 'object') save = { ...save, ...s };
  } catch {}
  const keep = () => ArcadeStorage.setItem(SAVE, JSON.stringify(save));
  const has = (bits, i) => (bits >> i) & 1;
  const known = () => ['clean', ...rivals.slice(0, 7).filter((_, i) => has(save.beaten, i)).map((r) => r.skill)];
  const friends = () => rivals.slice(0, 7).filter((_, i) => has(save.friends, i)).length;
  if (!known().includes(save.skill)) save.skill = 'clean';
  const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

  let game,
    index = 0,
    state = 'menu', // menu | card | count | play | ending | pause
    last = 0,
    left = 0,
    since = 0,
    wait = 0,
    toastTimer;

  // ---------- cards ----------
  const card = $('#card');
  let onConfirm;
  function show({ face, tag, title, text = '', ok, confirm, extra, kind = '' }) {
    card.className = kind;
    $('#face').hidden = !face;
    if (face) {
      const c = $('#face').getContext('2d');
      c.clearRect(0, 0, 48, 48);
      c.drawImage(face.canvas, 0, 0);
    }
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#map').hidden = $('#picks').hidden = true;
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
  const homeButton = ['메인 화면', home];
  function home() {
    card.hidden = true;
    state = 'menu';
    sound.quiet();
    intro.classList.add('active');
  }
  const key = (k, text) => `<span class="key"><kbd>${k}</kbd>${text}</span>`;
  const keys = () =>
    touch
      ? key('끌기', '블록 옮기기 · 천천히 내리기') + key('두드리기', '회전') + key('튕기기', '아래로 낙하 · 위로 보관')
      : key('← →', '옮기기') + key('↑ · Z', '오른쪽 · 왼쪽 회전') + key('SPACE', '바로 떨어뜨리기') + key('C', '보관') + (mode === 'story' ? key('E', '노바 쓰기') : '');

  function prologue() {
    state = 'card';
    backdrop();
    show({
      face: art.portrait('nova'),
      tag: '별자리 여행',
      title: '하늘이 무너진 밤',
      text: `검은 별 녹스가 깨어나자 별자리가 조각나 떨어집니다. 꼬마 별 <b>노바</b>는 조각을 쌓아 하늘을 되돌리기로 했습니다. 줄을 지우면 상대에게 돌을 보내고, 게이지가 차면 <b>노바</b>를 쓸 수 있어요.${keys()}`,
      ok: '여행 시작',
      confirm() {
        save.seen = true;
        keep();
        map();
      },
      extra: [homeButton],
    });
  }
  // Something quiet to look at behind the cards.
  function backdrop() {
    game = new Solo('marathon', () => {});
    view.load(game, { sky: 'galaxy', touch, bare: true });
    sound.song('map');
  }

  function map() {
    state = 'card';
    backdrop();
    const open = (i) => (i < 7 ? i === 0 || has(save.beaten, i - 1) || has(save.beaten, i) : (save.beaten & 127) === 127);
    const done = save.beaten === 255,
      all = friends() === 7;
    // After the journey: first the stars that are not friends yet, then Nox again.
    const next = done ? (all ? 7 : rivals.findIndex((_, i) => !has(save.friends, i))) : rivals.findIndex((_, i) => !has(save.beaten, i));
    show({
      tag: `친구가 된 별 ${friends()} / 7`,
      title: '별자리 지도',
      text: done && all ? '여덟 별이 모두 제자리에서 빛납니다. 누구와든 다시 겨뤄 보세요.' : done ? '상대가 모으는 기술을 <b>끊고 이기면</b> 친구가 됩니다. 일곱 별과 모두 친구가 되어 녹스를 다시 만나 보세요.' : '기술을 모으는 동안 <b>두 줄 이상</b> 지우면 끊을 수 있습니다. 한 번이라도 끊고 이기면 친구가 됩니다.',
      ok: `${rivals[next].name} 만나러 가기`,
      confirm: () => meet(next),
      extra: [homeButton],
      kind: 'wide',
    });
    const box = $('#map');
    box.hidden = false;
    box.replaceChildren();
    rivals.forEach((r, i) => {
      const b = document.createElement('button'),
        s = art.portrait(r.id, (i === 7 ? done && all : has(save.friends, i)) ? 'happy' : 'calm'),
        c = document.createElement('canvas');
      c.width = c.height = 48;
      c.getContext('2d').drawImage(s.canvas, 0, 0);
      b.append(c, open(i) ? r.name : '?');
      b.disabled = !open(i);
      if (i === next && !done) b.classList.add('now');
      if (has(save.beaten, i)) {
        const mark = document.createElement('i');
        if (!(i === 7 ? all : has(save.friends, i))) mark.className = 'half';
        b.append(mark);
      }
      b.ariaLabel = open(i) ? `${r.name}${has(save.friends, i) ? ', 친구' : has(save.beaten, i) ? ', 이김' : ''}` : '아직 만나지 못한 별';
      b.onclick = () => meet(i);
      box.append(b);
    });
  }

  function meet(i) {
    index = i;
    const r = rivals[i],
      w = cast[r.id];
    state = 'card';
    sound.play.talk(i);
    const ease = Math.min(2, Math.floor((save.falls[r.id] || 0) / 2));
    show({
      face: art.portrait(r.id),
      tag: r.title,
      title: r.name,
      text: speech(w.hello) + w.trick + (r.id === 'nox' && friends() === 7 ? ' <b>일곱 친구</b>가 곁에 있습니다.' : ''),
      ok: '겨루기',
      confirm: () => fight(0),
      extra: [...(ease ? [['느긋하게 겨루기', () => fight(ease)]] : []), ['지도', map]],
    });
    const box = $('#picks'),
      list = known();
    box.hidden = false;
    const note = document.createElement('p');
    const tell = () => (note.innerHTML = `내 노바 · <b>${names.novas[save.skill]}</b> — ${skills[save.skill]}`);
    box.replaceChildren(note);
    tell();
    if (list.length > 1)
      for (const id of list) {
        const b = document.createElement('button'),
          c = document.createElement('canvas');
        c.width = c.height = 16;
        c.getContext('2d').drawImage(art.icon(id).canvas, 0, 0);
        b.append(c);
        b.ariaLabel = names.novas[id];
        b.setAttribute('aria-pressed', id === save.skill);
        b.onclick = () => {
          save.skill = id;
          keep();
          for (const o of box.querySelectorAll('button')) o.setAttribute('aria-pressed', o === b);
          tell();
        };
        box.append(b);
      }
  }

  // ---------- playing ----------
  let ease = 0;
  function fight(slow) {
    ease = slow;
    game = new Duel({ index, skill: save.skill, ease, helped: index === 7 && friends() === 7, emit: hear });
    view.load(game, { rival: rivals[index], sky: skies[index], touch });
    sound.song(tunes[index]);
    ready();
  }
  const record = () => Number(ArcadeStorage.getItem(mode === 'sprint' ? SPRINT : MARATHON)) || 0;
  function solo() {
    game = new Solo(mode, hear);
    const best = record();
    view.load(game, { sky: mode === 'sprint' ? 'observatory' : 'stairway', best: best && (mode === 'sprint' ? clock(best) : best), touch });
    sound.song(mode === 'sprint' ? 'quick' : 'alone');
    state = 'card';
    show({
      face: art.portrait('nova'),
      tag: mode === 'sprint' ? '40줄' : '마라톤',
      title: mode === 'sprint' ? (best ? `최고 ${clock(best)}` : '마흔 줄, 가장 빠르게') : best ? `최고 ${best}점` : '얼마나 높이 갈 수 있을까',
      text: (mode === 'sprint' ? '마흔 줄을 지우는 데 걸린 시간을 겨룹니다.' : '열 줄마다 빨라집니다. 네 줄을 한 번에 지우거나 T 스핀을 이으면 점수가 크게 오릅니다.') + keys(),
      ok: '시작',
      confirm: ready,
      extra: [homeButton],
    });
  }
  function ready() {
    card.hidden = true;
    document.activeElement?.blur();
    state = 'count';
    wait = 1.1;
    toast('준비…', 1000);
    last = left = 0;
  }
  function resume() {
    card.hidden = true;
    document.activeElement?.blur();
    state = 'count';
    wait = 0.6;
    last = left = 0;
  }
  function pause() {
    if (state !== 'play' && state !== 'count') return;
    state = 'pause';
    sound.quiet();
    show({
      tag: mode === 'story' ? `상대 · ${rivals[index].name}` : mode === 'sprint' ? `남은 줄 ${game.left}` : `${game.me.score}점`,
      title: '일시 정지',
      text: keys(),
      ok: '계속하기',
      confirm: resume,
      extra: [['다시 시작', () => (mode === 'story' ? fight(ease) : again())], ...(mode === 'story' ? [['지도', map]] : [homeButton])],
      kind: 'plain',
    });
  }
  function again() {
    solo();
    ready();
  }

  function finished() {
    state = 'card';
    if (mode !== 'story') return soloEnd();
    const r = rivals[index],
      w = cast[r.id];
    if (game.status === 'lost') {
      const n = (save.falls[r.id] = (save.falls[r.id] || 0) + 1);
      keep();
      const slow = Math.min(2, Math.floor(n / 2));
      sound.play.talk(index);
      return show({
        face: art.portrait(r.id, 'happy'),
        tag: `${clock(game.t)} · 보낸 돌 ${game.me.sent}줄`,
        title: '별빛이 꺼졌다',
        text: speech(w.win) + (game.broken ? '기술은 잘 끊었어요. 돌이 올라오기 전에 줄을 지우면 그만큼 막아 낼 수 있습니다.' : w.trick + ' 모으는 동안 두 줄을 지우면 아예 끊을 수 있어요.'),
        ok: '다시 겨루기',
        confirm: () => fight(ease),
        extra: [...(slow > ease ? [['느긋하게 겨루기', () => fight(slow)]] : []), ['지도', map]],
      });
    }
    if (index === 7) return ending();
    const { first, fresh } = game,
      befriended = game.broken > 0;
    sound.play.talk(index);
    show({
      face: art.portrait(r.id, 'happy'),
      tag: `${clock(game.t)} · 보낸 돌 ${game.me.sent}줄 · 기술 끊기 ${game.broken}번`,
      title: fresh ? `${r.name}, 친구가 되다` : `${r.name}에게 이겼다`,
      text:
        speech(befriended ? w.friend : w.lose) +
        (first ? `새 노바 <b>${names.novas[r.skill]}</b>를 배웠습니다. ${skills[r.skill]}` : '') +
        (befriended ? '' : '<small>기술을 모을 때 두 줄을 지워 끊고 이기면 친구가 될 수 있습니다.</small>'),
      ok: '지도로',
      confirm: map,
      extra: [['다시 겨루기', () => meet(index)]],
    });
  }
  function ending() {
    const all = friends() === 7;
    sound.play.home();
    show({
      face: art.portrait('nox', all ? 'happy' : 'calm'),
      tag: all ? '진짜 결말' : '검은 별이 잠들다',
      title: all ? '아홉 번째 별자리' : '다시 뜬 별자리',
      text:
        speech(all ? cast.nox.friend : cast.nox.lose) +
        (all
          ? '녹스는 혼자 남는 게 무서워 빛을 삼켜 왔다. 일곱 별이 곁에 둘러앉자 검은 별의 고리가 처음으로 따뜻하게 빛났다. 그날부터 밤하늘에는 새 별자리가 하나 더 떠오른다.'
          : '조각난 하늘이 제자리를 찾았다. 하지만 녹스는 여전히 혼자다. 일곱 별과 모두 <b>친구</b>가 되어 함께 찾아온다면 무언가 달라질까?') +
        `<small>마지막 대결 ${clock(game.t)} · 친구 ${friends()}/7</small>`,
      ok: '지도로',
      confirm: map,
      extra: [homeButton],
      kind: all ? 'dawn' : '',
    });
  }
  function soloEnd() {
    const best = record(),
      sprint = mode === 'sprint',
      won = game.status === 'won';
    const value = sprint ? Number(game.t.toFixed(2)) : game.me.score;
    const better = sprint ? won && (!best || value < best) : value > best;
    if (better) ArcadeStorage.setItem(sprint ? SPRINT : MARATHON, value);
    show({
      face: art.portrait('nova', better || won ? 'happy' : 'hurt'),
      tag: better ? '최고 기록' : best ? `최고 ${sprint ? clock(best) : best + '점'}` : sprint ? '40줄' : '마라톤',
      title: sprint ? (won ? clock(value) : `${game.left}줄 남기고 멈췄다`) : `${value}점`,
      text: sprint ? `블록 ${game.me.pieces}개 · 초당 ${(game.me.pieces / game.t).toFixed(2)}개` : `${game.me.lines}줄 · ${game.me.level}단계 · ${clock(game.t)}`,
      ok: '한 번 더',
      confirm: again,
      extra: [homeButton],
    });
  }

  function toast(text, time = 1500) {
    const el = $('#toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), time);
  }

  // ---------- events from the game ----------
  const loud = new Set(['tell', 'broken', 'trick', 'revive']); // heard from the rival's side too
  function hear(name, data, side) {
    view.hear(name, data, side);
    if (side !== 'foe' || loud.has(name)) sound.play[name]?.(data);
    if (side === 'me' && name === 'clear' && data.n === 4 && touch) navigator.vibrate?.(40);
    if (name === 'level') toast(`${data}단계`);
    else if (name === 'ready' && side === 'me' && mode === 'story') toast(touch ? '노바를 쓸 수 있다!' : '노바 준비! E 키', 1200);
    else if (name === 'revive') toast(data ? '친구들이 빛을 나눠 준다!' : '녹스가 다시 일어났다!', 2200);
    else if (name === 'won' || name === 'lost') {
      state = 'ending';
      since = performance.now();
      sound.quiet();
      $('#toast').hidden = true;
      if (name === 'won' && mode === 'story') {
        // Saved here, so closing the page on the next card loses nothing.
        game.first = !has(save.beaten, index);
        game.fresh = index < 7 && game.broken > 0 && !has(save.friends, index);
        save.beaten |= 1 << index;
        if (game.fresh) save.friends |= 1 << index;
        if (game.first && index < 7) save.skill = rivals[index].skill;
        ArcadePlay.award(0);
        if (index === 7) {
          ArcadePlay.award(1);
          if (friends() === 7) ArcadePlay.award(2);
        }
        delete save.falls[rivals[index].id];
        keep();
      }
    }
  }

  // ---------- input ----------
  const ways = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const held = new Map(); // key or finger -> direction; the newest wins
  const live = () => state === 'play';
  const steer = () => game?.me.steer([...held.values()].pop() || 0);
  const acts = {
    turn: () => game.me.turn(1),
    back: () => game.me.turn(-1),
    drop: () => game.me.drop(),
    hold: () => game.me.keep(),
    nova: () => game.nova(),
  };
  const taps = { ArrowUp: 'turn', KeyX: 'turn', KeyW: 'turn', KeyZ: 'back', Space: 'drop', KeyC: 'hold', ShiftLeft: 'hold', ShiftRight: 'hold', KeyE: 'nova', KeyF: 'nova' };
  function letGo() {
    held.clear();
    if (game?.me) steer(), (game.me.soft = false);
    for (const b of document.querySelectorAll('#touch .held')) b.classList.remove('held');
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
    if (e.code in ways || e.code in taps || e.code === 'ArrowDown') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape') return pause();
    if (e.code in ways) {
      held.set(e.code, ways[e.code]);
      if (live()) steer(); // held during the countdown: it takes hold at the start
    } else if (!live()) return;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') game.me.soft = true;
    else if (e.code in taps) acts[taps[e.code]]();
  });
  addEventListener('keyup', (e) => {
    if (held.delete(e.code) && live()) steer();
    if ((e.code === 'ArrowDown' || e.code === 'KeyS') && game) game.me.soft = false;
  });
  addEventListener('blur', () => (letGo(), pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // Buttons for thumbs, and gestures anywhere else: drag, tap, flick.
  const fingers = new Map();
  $('#stage').addEventListener('pointerdown', (e) => {
    if (!live() || e.target.closest('#pause') || e.button > 0) return;
    const b = e.target.closest('#touch button');
    if (b) {
      e.preventDefault();
      if (b.hasPointerCapture?.(e.pointerId)) b.releasePointerCapture(e.pointerId);
      b.classList.add('held');
      fingers.set(e.pointerId, { b });
      const what = b.dataset.do;
      if (what === 'left' || what === 'right') held.set(e.pointerId, what === 'left' ? -1 : 1), steer();
      else acts[what]();
    } else if (e.pointerType !== 'mouse') fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), piece: game.me.pieces });
  });
  $('#stage').addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || f.b || !live()) return;
    const w = game.me,
      unit = Math.max(16, view.at.me.T * view.scale * 0.9);
    // A new piece must not inherit the pull that brought the last one down.
    if (f.piece !== w.pieces) Object.assign(f, { piece: w.pieces, y0: e.clientY, x: e.clientX }), (w.soft = false);
    while (Math.abs(e.clientX - f.x) >= unit) {
      const d = Math.sign(e.clientX - f.x);
      f.x += d * unit;
      f.moved = true;
      if (w.shift(w.fx.mirror ? -d : d)) sound.play.move();
    }
    if (!f.moved || w.soft) w.soft = e.clientY - f.y0 > 30 && performance.now() - f.at > 190;
    if (w.soft) f.pulled = true;
  });
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      fingers.delete(e.pointerId);
      if (f.b) {
        f.b.classList.remove('held');
        if (held.delete(e.pointerId) && live()) steer();
        return;
      }
      game.me.soft = false;
      if (!live() || type === 'pointercancel') return;
      const dx = e.clientX - f.x0,
        dy = e.clientY - f.y0,
        quick = performance.now() - f.at < 260;
      if (quick && Math.abs(dy) > 42 && Math.abs(dy) > Math.abs(dx)) acts[dy > 0 ? 'drop' : 'hold']();
      else if (quick && !f.moved && !f.pulled && Math.hypot(dx, dy) < 14) acts.turn();
    });
  $('#pause').onclick = pause;
  addEventListener('contextmenu', (e) => state !== 'menu' && e.preventDefault());

  // ---------- frame ----------
  const STEP = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    if (state === 'menu' || !game) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : STEP;
    last = now;
    if (state === 'pause') return;
    if (state === 'count' && (wait -= dt) <= 0) {
      state = 'play';
      steer();
    }
    if (state === 'play') {
      left += dt;
      while (left >= STEP && state === 'play') {
        left -= STEP;
        game.update(STEP);
      }
      $('[data-do=nova]').classList.toggle('full', game.me.charge >= FULL);
    }
    if (state === 'play' || state === 'count' || (state === 'card' && mode === 'story')) sound.tick(state === 'play' ? Math.max(0, (Math.max(...game.me.heights()) - 11) / 9) : 0);
    view.draw(dt);
    if (state === 'ending' && now - since > 1700) finished();
  }
  requestAnimationFrame(frame);

  // For automated checks in the browser.
  window.novaDebug = { get game() { return game; }, get state() { return state; }, get save() { return save; }, meet, map, view };
})();
