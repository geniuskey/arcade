'use strict';
// Ties the rules, the thinking, the picture and the sound together.
(() => {
  const { Board, Match, boards, cards, BLACK, WHITE } = window.Othello;
  const { folks, levels, howOf, slots } = window.OthelloFolks;
  const { portrait, icon, paper, disc } = window.OthelloArt;
  const sound = window.OthelloSound;
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view = new window.OthelloView($('#view'), calm);
  const touch = matchMedia('(pointer: coarse)').matches;
  const json = (key, base) => {
    try {
      return { ...base, ...JSON.parse(ArcadeStorage.getItem(key) || '{}') };
    } catch {
      return base;
    }
  };
  const save = json('othello_voyage', { beaten: [], wishes: [], falls: {}, seen: false, picks: [] });
  const free = json('othello_free', { level: 1, side: BLACK, board: 'eight' });
  const keep = () => ArcadeStorage.setItem('othello_voyage', JSON.stringify(save));

  let state = 'menu',
    kind = 'voyage', // voyage, free or two
    mode = 0,
    match = null,
    foe = null, // the opponent of a voyage game
    side = BLACK, // the side of the first player
    soft = false,
    undos = 0,
    advices = 0,
    job = 0, // number of the thought we wait for
    wait = 0, // seconds before the next thing may happen
    card = null, // the card being placed
    cursor = 0,
    spoke = {},
    notes = null; // the review

  // ---------- thinking happens elsewhere, so the picture never stops ----------
  let worker = null,
    ticket = 0;
  const open = new Map();
  try {
    worker = new Worker('brain.js');
    worker.onmessage = ({ data }) => {
      const f = open.get(data.id);
      open.delete(data.id);
      f?.(data.out);
    };
    worker.onerror = () => {
      worker = null;
      for (const [id, f] of open) f.again();
      open.clear();
    };
  } catch {
    worker = null;
  }
  function ask(message) {
    const here = () => (message.kind === 'review' ? window.OthelloBrain.review(message.board, message.played) : window.OthelloBrain.think(message.board, message.how));
    if (!worker) return new Promise((done) => setTimeout(() => done(here()), 30));
    return new Promise((done) => {
      const id = ++ticket,
        f = (out) => done(out);
      f.again = () => done(here());
      open.set(id, f);
      const { log, ...board } = message.board;
      worker.postMessage({ ...message, id, board: { ...board, log: [] } });
    });
  }

  // ---------- cards on the screen ----------
  let ready = 0;
  function show({ tag = '', title, text = '', ok, go, more = [], face, scene = false, picks }) {
    $('#card').hidden = false;
    $('#card').className = (face ? '' : 'plain ') + (scene ? 'scene' : '');
    $('#face').hidden = !face;
    if (face) paint($('#face'), face[0], face[1]);
    $('#tag').textContent = tag;
    $('#title').textContent = title;
    $('#text').innerHTML = text;
    $('#picks').hidden = !picks;
    $('#picks').innerHTML = '';
    picks?.($('#picks'));
    $('#ok').textContent = ok;
    $('#ok').onclick = go;
    $('#more').innerHTML = '';
    for (const [label, run] of more) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = run;
      $('#more').append(b);
    }
    $('#card').scrollTop = 0;
    ready = performance.now() + 250;
    $('#ok').focus({ preventScroll: true });
  }
  function hide() {
    $('#card').hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function paint(canvas, id, mood = 'calm') {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 48, 48);
    if (typeof id === 'number') {
      const d = disc(19, 0.86, id);
      c.drawImage(d.canvas, 24 - d.w / 2, 24 - d.h / 2);
    } else c.drawImage(portrait(id, mood).canvas, 0, 0);
  }
  let toastTimer;
  function toast(text, long = 1500) {
    $('#toast').textContent = text;
    $('#toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($('#toast').hidden = true), long);
  }
  const key = (k, text) => `<div class="key"><kbd>${k}</kbd>${text}</div>`;
  function only(...ids) {
    for (const id of ['table', 'chart', 'review', 'pause']) $('#' + id).hidden = !ids.includes(id);
    $('#stage').classList.toggle('looking', ids.includes('review'));
    $('#gain').hidden = $('#toast').hidden = true;
  }
  function home() {
    job = ++ticket;
    state = 'menu';
    only();
    hide();
    sound.quiet();
    $('#startScreen').classList.remove('active');
    $('#startScreen').classList.add('active');
  }

  // ---------- the voyage ----------
  const open_ = (i) => (folks[i].hidden ? save.wishes.length >= 10 && save.beaten.includes('moon') : i === 0 || save.beaten.includes(folks[i - 1].id));
  const hand = () => folks.filter((f) => f.gift && save.beaten.includes(f.id)).map((f) => f.gift);
  function chart() {
    kind = 'voyage';
    state = 'chart';
    match = null;
    hide();
    only('chart');
    sound.song('chart');
    view.mode = 'chart';
    view.who = 'moon';
    view.moon = save.beaten.includes('moon') ? 0.4 : 1;
    const list = folks.filter((f, i) => !f.hidden || open_(i));
    const next = list.findIndex((f) => !save.beaten.includes(f.id));
    view.next = next < 0 ? list.length : next;
    const box = $('#stops');
    box.innerHTML = '';
    list.forEach((f, i) => {
      const b = document.createElement('button'),
        c = document.createElement('canvas'),
        s = document.createElement('span');
      c.width = c.height = 48;
      const beaten = save.beaten.includes(f.id);
      paint(c, f.id, beaten ? 'glad' : 'calm');
      b.disabled = !open_(folks.indexOf(f));
      s.textContent = b.disabled ? '?' : f.name;
      b.append(c, s);
      if (save.wishes.includes(f.id)) b.append(document.createElement('i'));
      b.className = i === next ? 'now' : '';
      b.onclick = () => (sound.play.pick(), brief(f));
      box.append(b);
    });
    $('#chart p').textContent = save.beaten.includes('moon')
      ? save.wishes.length >= 10 ? '모두의 소원이 이루어졌습니다. 동쪽에 누군가 와 있습니다.' : `소원 ${save.wishes.length} / 10 · 모두 이루면 새벽이 찾아옵니다`
      : save.wishes.length ? `소원 ${save.wishes.length} / 10` : '';
    place();
    (box.querySelector('.now') || box.querySelector('button'))?.focus({ preventScroll: true });
  }
  function place() {
    if (state !== 'chart' && view.mode !== 'chart') return;
    const tall = innerHeight > innerWidth,
      nodes = [...$('#stops').children];
    view.fit($('#field').getBoundingClientRect());
    view.stops = nodes.map((b, i) => {
      const [x, y] = folks[i].at[tall ? 1 : 0];
      // room for the heading above and the button below
      const X = (0.02 + x * 0.0096) * innerWidth,
        Y = innerHeight * (tall ? 0.13 + y * 0.0077 : 0.2 + y * 0.0082);
      b.style.left = X + 'px';
      b.style.top = Y + 'px';
      return [X / view.k, (Y - 8) / view.k];
    });
  }
  function brief(f) {
    foe = f;
    state = 'brief';
    const mine = f.hidden ? [] : hand(),
      room = slots(save.beaten),
      falls = save.falls[f.id] || 0;
    let picked = save.picks.filter((c) => mine.includes(c)).slice(0, room);
    let gentle = false;
    show({
      face: [f.id, 'calm'],
      tag: `${folks.indexOf(f) + 1}번째 섬 · ${boards[f.board].name}`,
      title: f.name,
      text: `<q>${f.hello}</q>${f.lesson}<div class="wish">${save.wishes.includes(f.id) ? '이룬 소원' : '소원'}: ${f.wish}</div>`,
      ok: '한 판 두기',
      go: () => {
        save.picks = picked;
        keep();
        begin('voyage', { board: f.board, hand: picked, gentle });
      },
      more: [['해도로', chart]],
      picks: mine.length || falls > 1
        ? (box) => {
            const row = document.createElement('div'),
              say = document.createElement('em');
            if (mine.length) {
              const p = document.createElement('p');
              p.textContent = `가져갈 월패 (${room}장까지, 한 판에 한 번씩)`;
              box.append(p);
            }
            const draw = () => [...row.children].forEach((b) => b.dataset.id && b.setAttribute('aria-pressed', picked.includes(b.dataset.id)));
            for (const id of mine) {
              const b = document.createElement('button');
              b.dataset.id = id;
              const c = document.createElement('canvas');
              c.width = c.height = 24;
              c.getContext('2d').drawImage(icon(id).canvas, 0, 0);
              b.append(c, cards[id].name);
              b.onclick = () => {
                picked = picked.includes(id) ? picked.filter((q) => q !== id) : [...picked, id].slice(-room);
                say.textContent = cards[id].text;
                sound.play.pick();
                draw();
              };
              row.append(b);
            }
            draw();
            box.append(row);
            if (mine.length) (say.textContent = picked.length ? cards[picked[0]].text : ''), box.append(say);
            if (falls > 1) {
              const b = document.createElement('button');
              b.textContent = '조금 봐 달라고 하기';
              b.setAttribute('aria-pressed', false);
              b.onclick = () => ((gentle = !gentle), b.setAttribute('aria-pressed', gentle), sound.play.pick());
              row.append(b);
            }
          }
        : null,
    });
  }
  function prologue() {
    state = 'story';
    only();
    view.board = null;
    view.who = 'crab';
    view.mode = 'chart';
    view.stops = [];
    view.moon = 1;
    sound.song('chart');
    show({
      scene: true,
      face: ['me', 'calm'],
      tag: '달빛 해안',
      title: '백 일째 지지 않는 달',
      text: '보름달이 지지 않아 물때가 멈췄습니다. 등대지기는 달이 오셀로 상대를 기다린다고 합니다. 돌 한 벌을 싣고 달이 있는 바다 끝까지 가 보세요.',
      ok: '배를 띄우기',
      go: () => ((save.seen = true), keep(), chart()),
    });
  }

  // ---------- free games ----------
  function setup(two) {
    kind = two ? 'two' : 'free';
    state = 'brief';
    only();
    view.board = null;
    view.mode = 'chart';
    view.stops = [];
    view.moon = 1;
    view.who = 'gull';
    sound.song('chart');
    const list = Object.keys(boards).filter((id) => ['eight', 'six', 'ten'].includes(id) || folks.some((f) => f.board === id && save.beaten.includes(f.id)));
    if (!list.includes(free.board)) free.board = 'eight';
    const choice = (box, label, items, now, set) => {
      const p = document.createElement('p'),
        row = document.createElement('div');
      p.textContent = label;
      for (const [value, name] of items) {
        const b = document.createElement('button');
        b.textContent = name;
        b.setAttribute('aria-pressed', value === now);
        b.onclick = () => {
          set(value);
          sound.play.pick();
          for (const q of row.children) q.setAttribute('aria-pressed', q === b);
        };
        row.append(b);
      }
      box.append(p, row);
    };
    show({
      tag: two ? '한 기기에서 번갈아 둡니다' : '월패 없는 순수한 한 판',
      title: two ? '2인 대국' : '자유 대국',
      ok: '시작',
      go: () => {
        ArcadeStorage.setItem('othello_free', JSON.stringify(free));
        begin(two ? 'two' : 'free', { board: free.board });
      },
      more: [['메인 화면', home]],
      picks: (box) => {
        if (!two) {
          choice(box, '상대의 세기', levels.map((l, i) => [i, l.name]), free.level, (v) => (free.level = v));
          choice(box, '내 돌', [[BLACK, '흑 (먼저)'], [WHITE, '백']], free.side, (v) => (free.side = v));
        }
        choice(box, list.length < 9 ? '판 (항해에서 이기면 늘어납니다)' : '판', list.map((id) => [id, boards[id].name]), free.board, (v) => (free.board = v));
      },
    });
  }

  // ---------- at the table ----------
  const store = () => {
    if (!match || match.over) return ArcadeStorage.removeItem('othello_match');
    ArcadeStorage.setItem('othello_match', JSON.stringify({ kind, foe: foe?.id, board: match.id, hand: match.hand.map((c) => c.id), side, level: free.level, soft, undos, advices, helped: match.helped, script: match.script }));
  };
  function begin(what, { board, hand: held = [], gentle = false, resume }) {
    kind = what;
    if (kind !== 'voyage') foe = null;
    side = resume?.side ?? (kind === 'free' ? free.side : BLACK);
    soft = resume?.soft ?? gentle;
    match = new Match(board, { cards: held, me: side });
    if (resume && !match.replay(resume.script)) match = new Match(board, { cards: held, me: side });
    undos = resume?.undos ?? (kind === 'voyage' ? 3 : Infinity);
    advices = resume?.advices ?? (kind === 'voyage' ? 2 : Infinity);
    match.helped = !!resume?.helped;
    if (resume && kind === 'free') free.level = resume.level;
    spoke = {};
    notes = null;
    card = after = parked = null;
    advised = 0;
    reply = {};
    thinking = false;
    job = ++ticket;
    hide();
    only('table', 'pause');
    $('#stage').classList.toggle('two', kind === 'two');
    seats();
    view.moon = foe?.hidden ? 0.2 : 1;
    view.load(match.board, foe?.id || ['gull', 'octo', 'seal', 'keeper', 'moon'][kind === 'two' ? 0 : free.level]);
    view.last = match.last;
    sound.song(foe ? (foe.id === 'moon' ? 'moon' : foe.hidden ? 'dawn' : foe.boss ? 'dark' : folks.indexOf(foe) % 2 ? 'jig' : 'calm') : kind === 'two' || free.level < 3 ? 'calm' : 'dark');
    state = 'play';
    wait = 0.5;
    cursor = match.board.at(match.board.w >> 1, (match.board.h >> 1) - 1);
    mood('calm');
    if (kind === 'voyage' && !match.record.length) say(first[foe.id]);
    if (match.over) return finish();
    refresh();
  }
  const first = { crab: '초록 점이 네가 둘 수 있는 자리야. 어서 둬!', gull: '너부터! 끼룩!', octo: '먼저 두게, 젊은이.', seal: '음… 너 먼저.', keeper: '어서 두렴.', twins: '“먼저 둬!” “먼저 둬.”', ghost: '산 자가 먼저다.', whale: '먼저 노를 저어라.', turtle: '자네가 먼저일세.', moon: '두어라.', dawn: '네가 먼저야.' };
  function seats() {
    const names = kind === 'two' ? ['1P', '2P'] : ['나', foe?.name || levels[free.level].name];
    $('#me .name').textContent = names[0];
    $('#foe .name').textContent = names[1];
    $('#me i').className = side === WHITE ? 'white' : '';
    $('#foe i').className = side === WHITE ? '' : 'white';
    paint($('#me .face'), kind === 'two' ? BLACK : 'me');
    paint($('#foe .face'), foe ? foe.id : 3 - side);
    $('#bubble').hidden = true;
  }
  const human = () => kind === 'two' || match.turn === side;
  let moodTimer;
  function mood(m, long = 0) {
    if (kind === 'two') return;
    clearTimeout(moodTimer);
    if (foe) paint($('#foe .face'), foe.id, m);
    paint($('#me .face'), 'me', m === 'hurt' ? 'glad' : m === 'glad' ? 'hurt' : 'calm');
    if (long) moodTimer = setTimeout(() => mood('calm'), long);
  }
  let talkTimer;
  function say(text) {
    if (!text) return;
    $('#bubble').textContent = text;
    $('#bubble').hidden = false;
    clearTimeout(talkTimer);
    talkTimer = setTimeout(() => ($('#bubble').hidden = true), 5200);
    sound.play.talk(folks.indexOf(foe));
  }
  function refresh() {
    if (!match) return;
    const b = match.board,
      mine = state === 'play' && human() && !view.busy;
    $('#me b').textContent = b.score(side);
    $('#foe b').textContent = b.score(3 - side);
    $('#me').classList.toggle('on', match.turn === side && !match.over);
    $('#foe').classList.toggle('on', match.turn !== side && !match.over);
    $('#tide').hidden = !b.every;
    if (b.every) {
      $('#tide').classList.toggle('soon', b.wait === 1);
      $('#tide small').textContent = b.wait === 1 ? '이번 수에 바뀝니다' : `물때까지 ${b.wait}수`;
      $('#tide span').innerHTML = Array.from({ length: b.every }, (_, i) => `<i class="${i < b.wait ? 'left' : ''}"></i>`).join('');
    }
    $('#undo').textContent = undos === Infinity ? '되돌리기' : `되돌리기 ${undos}`;
    $('#advice').textContent = advices === Infinity ? '훈수' : `훈수 ${advices}`;
    $('#undo').disabled = !undos || !match.past.some((p) => kind === 'two' || p.board.turn === side) || state !== 'play';
    $('#advice').disabled = !advices || !mine;
    const box = $('#hand');
    if (box.children.length !== match.hand.length) {
      box.innerHTML = '';
      match.hand.forEach((h, i) => {
        const el = document.createElement('button'),
          c = document.createElement('canvas'),
          note = document.createElement('small');
        c.width = c.height = 24;
        c.getContext('2d').drawImage(icon(h.id).canvas, 0, 0);
        note.textContent = cards[h.id].text;
        el.append(c, cards[h.id].name, note);
        el.onclick = () => pick(i);
        box.append(el);
      });
    }
    match.hand.forEach((h, i) => {
      box.children[i].disabled = h.used || !mine || match.double > 0;
      box.children[i].classList.toggle('on', card === h.id || (h.id === 'glass' && match.glass) || (h.id === 'twice' && match.double > 0));
    });
    hints();
  }
  let reply = {}; // what the spyglass has seen
  function hints() {
    view.marks = [];
    view.glow = null;
    view.ghost = 0;
    $('#gain').hidden = true;
    if (state !== 'play' || !human() || view.busy) return (view.hover = 0);
    const legal = card ? match.spots(card) : match.moves(),
      color = card ? '#ffd76a' : match.turn === BLACK ? '#5aefa8' : '#e8fff4';
    view.marks = legal.map((s) => ({ s, color }));
    if (advised && !card) view.marks.push({ s: advised, big: true, color: '#ffe28a' });
    view.hover = cursor && (keys || pointing) ? cursor : 0;
    view.aim = legal.includes(cursor);
    if (!view.aim && !keys) view.hover = 0;
    if (!view.hover || !view.aim || card) return;
    const lines = match.board.lines(cursor);
    view.glow = new Set(lines.flat().filter((q) => match.board.armor[q] !== 2));
    view.ghost = match.turn;
    const p = view.spot(cursor);
    $('#gain').hidden = false;
    $('#gain').textContent = '+' + view.glow.size;
    $('#gain').style.left = p.x * view.k + 'px';
    $('#gain').style.top = p.y * view.k + 'px';
    if (match.glass) {
      const at = cursor;
      if (reply[at]) return view.marks.push({ s: reply[at], big: true, color: '#ff7a7a' });
      if (at in reply) return;
      reply[at] = 0;
      const b = match.board.clone(),
        book = reply;
      b.make(at);
      if (b.can()) ask({ kind: 'move', board: b, how: { ...howOf(foe, match.record.length >> 1, soft), slip: 0 } }).then((r) => ((book[at] = r.s), hints()));
    }
  }

  let advised = 0;
  function pick(i) {
    const h = match.hand[i];
    if (!h || h.used || state !== 'play' || !human() || view.busy || match.double) return;
    if (!cards[h.id].spot) {
      match.use(h.id);
      sound.play.card();
      toast(h.id === 'glass' ? '놓을 자리를 가리켜 보세요' : '이번 차례에 두 번 둡니다');
      reply = {};
      store();
      return refresh();
    }
    card = card === h.id ? null : h.id;
    sound.play.pick();
    if (card) toast(match.spots(card).length ? '노란 점 하나를 고르세요' : '지금은 쓸 곳이 없습니다');
    if (card && !match.spots(card).length) card = null;
    refresh();
  }
  function put(s) {
    if (state !== 'play' || !human() || view.busy) return;
    if (card) {
      if (!match.spots(card).includes(s)) return sound.play.no();
      const id = card;
      card = null;
      match.use(id, s);
      sound.play.card();
      view.sync(match.board);
      view.key = '';
      view.fit($('#field').getBoundingClientRect());
      view.burst(s, 18, '#ffe28a');
      view.ring(s, '#ffe28a');
      wait = 0.4;
      store();
      // the card may have taken the last move away
      if (match.over) return finish();
      if (match.turn !== side) toast('나는 둘 곳이 없어 쉽니다'), sound.play.pass();
      return refresh();
    }
    if (!match.moves().includes(s)) return sound.play.no();
    advised = 0;
    move(s);
  }
  function move(s) {
    const who = match.turn,
      m = match.play(s);
    if (!m) return;
    reply = {};
    view.last = s;
    view.show(m, match.board, (id, data) => sound.play[id](data));
    view.board = match.board;
    store();
    after = () => {
      if (foe) react(m, who);
      if (m.again) toast('한 번 더 두세요');
      if (m.passes) {
        sound.play.pass();
        toast((kind === 'two' ? (m.passes === BLACK ? '흑은' : '백은') : m.passes === side ? '나는' : '상대는') + ' 둘 곳이 없어 쉽니다');
        wait = 0.9;
      }
      if (match.over) return finish();
      refresh();
    };
    refresh();
  }
  let after = null;
  function react(m, who) {
    const mine = who === side,
      t = foe.talk;
    let id = null;
    if (m.passes === 3 - side) id = 'pass';
    else if (m.corner) id = mine ? 'yours' : 'mine';
    else if (m.tide.length && t.tide) id = 'tide';
    else if (m.took >= 7) id = mine ? 'big' : 'hit';
    else if (match.board.empties <= 12) id = 'last';
    if (m.corner || m.took >= 7) mood(mine ? 'hurt' : 'glad', 2600);
    // nobody repeats himself all the time
    if (!id || (spoke[id] ?? -9) > match.record.length - (id === 'last' ? 99 : 14)) return;
    spoke[id] = match.record.length;
    say(t[id]);
  }
  function answer() {
    const mine = (job = ++ticket),
      n = match.record.length;
    const how = foe ? howOf(foe, n >> 1, soft) : levels[free.level].how;
    const t0 = performance.now();
    if (foe && match.board.empties < match.board.squares.length - 10) paint($('#foe .face'), foe.id, 'sly');
    const list = match.moves();
    ask({ kind: 'move', board: match.board, how }).then((r) => {
      const rest = Math.max(0, (calm ? 300 : 520 + Math.min(700, list.length * 50)) - (performance.now() - t0));
      setTimeout(function go() {
        if (job !== mine || !match) return;
        if (state !== 'play') return (parked = go); // paused: play it afterwards
        if (foe) paint($('#foe .face'), foe.id, 'calm');
        thinking = false;
        move(r.s);
      }, rest);
    });
  }
  let thinking = false,
    parked = null;
  function takeBack() {
    if ($('#undo').disabled || !undos) return;
    const who = kind === 'two' ? match.record.at(-1)?.who ?? match.turn : side;
    if (!match.back(who)) return;
    undos--;
    job = ++ticket;
    thinking = false;
    after = null;
    card = null;
    advised = 0;
    reply = {};
    view.sync(match.board);
    view.key = '';
    view.last = match.last;
    sound.play.back();
    mood('calm');
    wait = 0.2;
    store();
    refresh();
  }
  function advise() {
    if ($('#advice').disabled) return;
    advices--;
    const n = match.past.length;
    $('#advice').disabled = true;
    ask({ kind: 'move', board: match.board, how: { depth: 8, end: 13, nodes: 4e5 }, }).then((r) => {
      if (match && match.past.length === n && state === 'play') {
        advised = match.double === 1 && match.board.corner(r.s) ? 0 : r.s;
        sound.play.pick();
        store();
        refresh();
      }
    });
  }

  // ---------- the end of a game ----------
  function finish() {
    state = 'over';
    wait = 0;
    job = ++ticket;
    ArcadeStorage.removeItem('othello_match');
    refresh();
    view.marks = [];
    const r = match.result(),
      done = match;
    const won = r.won;
    if (kind !== 'two') mood(won ? 'hurt' : r.draw ? 'calm' : 'glad');
    toast(kind === 'two' ? (r.draw ? '비겼습니다' : `${r.won ? '흑' : '백'} 승리`) : r.draw ? '비겼습니다' : won ? '이겼습니다!' : '졌습니다', 1500);
    won || kind === 'two' ? sound.play.won() : sound.play.lost();
    if (won) for (const s of match.board.squares.filter((_, i) => i % 5 === 0)) view.burst(s, 4, '#ffe28a');
    setTimeout(() => match === done && state === 'over' && verdict(), 1700);
  }
  const score = (r) => `<b>${r.mine}</b> 대 <b>${r.theirs}</b>`;
  function verdict() {
    const r = match.result();
    const look = ['복기하기', () => review()];
    if (kind === 'two')
      return show({ tag: '2인 대국', title: r.draw ? '비겼습니다' : r.won ? '흑의 승리' : '백의 승리', text: score(r), ok: '한 판 더', go: () => begin('two', { board: match.id }), more: [look, ['판 바꾸기', () => setup(true)], ['메인 화면', home]] });
    if (kind === 'free') {
      if (r.won) {
        const best = Number(ArcadeStorage.getItem('othello_best_margin')) || 0;
        if (r.mine - r.theirs > best) ArcadeStorage.setItem('othello_best_margin', r.mine - r.theirs);
      }
      const best = Number(ArcadeStorage.getItem('othello_best_margin')) || 0;
      return show({ tag: `자유 대국 · ${levels[free.level].name}`, title: r.draw ? '비겼습니다' : r.won ? '이겼습니다' : '졌습니다', text: score(r) + (best ? `<small>가장 크게 이긴 차이 ${best}점</small>` : ''), ok: '한 판 더', go: () => begin('free', { board: match.id }), more: [look, ['바꾸기', () => setup(false)], ['메인 화면', home]] });
    }
    if (!r.won) {
      save.falls[foe.id] = (save.falls[foe.id] || 0) + 1;
      keep();
      return show({
        face: [foe.id, 'glad'],
        tag: `${foe.name} · ${r.draw ? '무승부' : '패배'}`,
        title: r.draw ? '승부가 나지 않았다' : '다시 두면 된다',
        text: `<q>${foe.lost}</q>${score(r)}. 복기하면 승부가 갈린 수를 보고 그 자리부터 다시 둘 수 있습니다.`,
        ok: '복기하기',
        go: () => review(),
        more: [['다시 두기', () => brief(foe)], ['해도로', chart]],
      });
    }
    const fresh = !save.beaten.includes(foe.id),
      granted = !match.helped && !soft && foe.ok(match),
      newWish = granted && !save.wishes.includes(foe.id);
    if (fresh) save.beaten.push(foe.id);
    if (newWish) save.wishes.push(foe.id);
    save.falls[foe.id] = 0;
    keep();
    const lines = [];
    if (fresh && foe.gift) lines.push(`새 월패 <b>${cards[foe.gift].name}</b>: ${cards[foe.gift].text}.`);
    if (fresh && foe.id === 'octo') lines.push('이제 월패를 <b>두 장</b> 들 수 있습니다.');
    if (fresh && foe.id === 'ghost') lines.push('이제 월패를 <b>세 장</b> 들 수 있습니다.');
    const wish = newWish ? `<div class="wish">소원을 이루었습니다: ${foe.wish}</div>` : save.wishes.includes(foe.id) ? '' : `<small>아직 이루지 못한 소원: ${foe.wish}${match.helped || soft ? ' (도움 없이 이겨야 합니다)' : ''}</small>`;
    const end = foe.id === 'moon' || foe.id === 'dawn';
    show({
      face: [foe.id, 'hurt'],
      tag: `${foe.name} · 승리`,
      title: r.mine - r.theirs > 20 ? '큰 승리' : '승리',
      text: `<q>${foe.won}</q>${score(r)}. ${lines.join(' ')}${wish}`,
      ok: end ? '바다를 보기' : '해도로',
      go: end ? () => ending(foe.id) : chart,
      more: [look],
    });
    if (foe.id === 'crab') ArcadePlay.award(0);
    if (foe.id === 'moon') ArcadePlay.award(1);
    if (foe.id === 'dawn') ArcadePlay.award(2);
  }
  function ending(id) {
    state = 'story';
    only();
    match = null;
    view.board = null;
    const day = id === 'dawn';
    view.mode = day ? 'dawn' : 'chart';
    view.stops = [];
    view.who = 'moon';
    view.moon = day ? 1 : 0.1;
    sound.song(day ? 'dawn' : 'chart');
    sound.play.ending();
    show({
      scene: true,
      face: [day ? 'dawn' : 'moon', day ? 'glad' : 'calm'],
      tag: day ? '진짜 결말' : '항해의 끝',
      title: day ? '모두의 아침' : '달이 지는 밤',
      text: day
        ? '해가 떠오르자 항구의 배들이 한꺼번에 돛을 올렸습니다. 게는 옆으로, 갈매기는 위로, 거북은 천천히. 뱃전에는 돌 한 벌이 아직 따뜻합니다. 내일 밤에는 달도 다시 떠서, 한 판 더 두자고 할 것입니다.'
        : `백 일 만에 달이 기울고 물때가 다시 움직입니다. 바다는 고요하지만 동쪽은 아직 어둡습니다.${save.wishes.length >= 10 ? ' 그런데 해도 끝에 불빛 하나가 새로 켜졌습니다.' : ` 모두의 소원을 이루면 새벽이 올지도 모릅니다. (소원 ${save.wishes.length} / 10)`}`,
      ok: '해도로',
      go: chart,
      more: [['메인 화면', home]],
    });
  }

  // ---------- the review ----------
  const lean = (v) => Math.tanh(v / 420);
  function review() {
    state = 'review';
    hide();
    only('table', 'review');
    notes = { list: match.record.map(() => null), at: match.record.length - 1, end: match, worst: -1, left: 0 };
    const mineOnly = kind !== 'two';
    const todo = match.record.map((q, i) => i).filter((i) => !mineOnly || match.record[i].who === side);
    notes.left = todo.length;
    const book = notes;
    const next = () => {
      const i = todo.shift();
      if (notes !== book) return;
      if (i === undefined) return settle();
      const q = match.record[i];
      ask({ kind: 'review', board: q.board, played: q.s }).then((r) => {
        if (notes !== book) return;
        const sign = q.who === side ? 1 : -1;
        book.list[i] = { ...r, now: sign * lean(r.played), loss: lean(r.value) - lean(r.played) };
        book.left = todo.length;
        if (book.worst < 0 || book.list[i].loss > book.list[book.worst].loss) book.worst = i;
        look(book.at);
        next();
      });
    };
    look(notes.at);
    next();
  }
  function settle() {
    if (notes.worst >= 0 && notes.list[notes.worst].loss < 0.14) notes.worst = -1;
    look(notes.worst >= 0 ? notes.worst : notes.at);
  }
  // Why a move was bad, in the words of the lessons
  function why(q, r) {
    const a = q.board.clone(),
      b = q.board.clone();
    a.make(q.s);
    b.make(r.best);
    const corner = (x) => x.moves().some((s) => x.corner(s));
    if (q.board.corner(r.best)) return '모서리를 잡을 수 있었습니다.';
    if (corner(a) && !corner(b)) return '상대에게 모서리로 가는 길을 열어 주었습니다.';
    const more = a.moves().length - b.moves().length;
    if (more >= 3) return `상대가 둘 곳을 ${more}곳 더 늘려 주었습니다.`;
    if (r.exact) return '끝까지 세어 보면 여기서 점수가 갈렸습니다.';
    return '이 수 뒤로 흐름이 기울었습니다.';
  }
  function look(i) {
    const list = match.record;
    notes.at = i = Math.max(0, Math.min(list.length - 1, i));
    const q = list[i],
      r = notes.list[i];
    view.sync(q.board);
    view.key = '';
    view.last = i ? list[i - 1].s : null;
    view.hover = 0;
    view.glow = null;
    view.ghost = 0;
    view.marks = [{ s: q.s, big: true, color: r && r.loss > 0.14 ? '#ff7a7a' : '#ffffff' }];
    if (r && r.best !== q.s && r.loss > 0.05) view.marks.push({ s: r.best, big: true, color: '#7affb0' });
    $('#me b').textContent = q.board.score(side);
    $('#foe b').textContent = q.board.score(3 - side);
    $('#me').classList.toggle('on', q.who === side);
    $('#foe').classList.toggle('on', q.who !== side);
    const who = kind === 'two' ? (q.who === BLACK ? '흑' : '백') : q.who === side ? '나' : '상대';
    let text = `<b>${i + 1}수</b> ${who}. `;
    if (r && r.loss > 0.14) text += (i === notes.worst && !notes.left ? '승부처입니다. ' : '') + why(q, r) + ' 초록 고리가 더 나은 자리입니다.';
    else if (r) text += '좋은 수입니다.';
    else if (notes.left) text += `기보를 읽는 중입니다. (${notes.left}수 남음)`;
    else if (notes.worst < 0) text += '큰 실수가 없는 한 판이었습니다.';
    $('#review p').innerHTML = text;
    $('#turning').disabled = notes.left > 0 || notes.worst < 0;
    const lost = kind === 'free' || (kind === 'voyage' && !match.result().won);
    $('#again').hidden = !lost;
    $('#again').disabled = q.who !== side;
    graph();
  }
  function graph() {
    const c = $('#graph'),
      w = (c.width = Math.max(60, Math.round(c.clientWidth / 2))),
      h = (c.height = 22),
      g = c.getContext('2d'),
      n = notes.list.length;
    g.fillStyle = '#0c2a3e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a5a6c';
    g.fillRect(0, h / 2, w, 1);
    let last = 0;
    notes.list.forEach((r, i) => {
      const x = Math.floor((i / n) * w),
        dx = Math.max(1, Math.ceil(w / n));
      if (r) last = r.now;
      const y = Math.round(-last * (h / 2 - 1));
      g.fillStyle = last >= 0 ? '#3ad89a' : '#d8606a';
      g.fillRect(x, h / 2 + Math.min(0, y), dx, Math.max(1, Math.abs(y)));
      if (i === notes.worst && !notes.left) (g.fillStyle = '#ffd76a'), g.fillRect(x, 0, dx, h);
      if (i === notes.at) (g.fillStyle = '#ffffff'), g.fillRect(x, 0, 1, h);
    });
  }
  $('#graph').onpointerdown = (e) => {
    const r = $('#graph').getBoundingClientRect();
    look(Math.floor(((e.clientX - r.left) / r.width) * notes.list.length));
  };
  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => look(notes.at + Number(b.dataset.go));
  $('#turning').onclick = () => look(notes.worst);
  $('#close').onclick = () => closeReview();
  function closeReview() {
    notes = null;
    view.sync(match.board);
    view.last = match.last;
    view.marks = [];
    only('table', 'pause');
    state = 'over';
    const won = kind === 'voyage' && match.result().won;
    // the reward has been handed out already
    if (won) {
      if (foe.id === 'moon' || foe.id === 'dawn') return ending(foe.id);
      return chart();
    }
    if (kind === 'voyage') save.falls[foe.id]--;
    verdict();
  }
  $('#again').onclick = () => {
    const i = notes.at;
    notes = null;
    if (!match.before(i)) return;
    match.helped = true;
    only('table', 'pause');
    state = 'play';
    thinking = false;
    after = null;
    spoke = {};
    view.sync(match.board);
    view.key = '';
    view.last = match.last;
    mood('calm');
    wait = 0.3;
    job = ++ticket;
    store();
    refresh();
  };

  // ---------- pausing ----------
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    card = null;
    sound.quiet();
    hints();
    show({
      tag: foe ? foe.name : kind === 'two' ? '2인 대국' : `자유 대국 · ${levels[free.level].name}`,
      title: '일시 정지',
      text:
        (foe ? foe.lesson + `<div class="wish">소원: ${foe.wish}</div>` : '상대 돌의 양끝을 막으면 사이의 돌이 모두 뒤집힙니다. 둘 곳이 없으면 쉬고, 둘 다 없으면 끝납니다.') +
        (touch ? '' : key('클릭 · ENTER', '초록 점에 돌 놓기') + key('U', '되돌리기') + (kind === 'two' ? '' : key('H', '훈수')) + (match.hand.length ? key('1 · 2 · 3', '월패 쓰기') : '')),
      ok: '계속하기',
      go: resume,
      more: [['처음부터', () => (foe ? brief(foe) : begin(kind, { board: match.id }))], [foe ? '해도로' : '메인 화면', foe ? chart : home]],
    });
  }
  function resume() {
    hide();
    state = 'play';
    refresh();
    const go = parked;
    parked = null;
    go?.();
  }
  $('#pause').onclick = pause;
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // ---------- hands ----------
  let keys = false,
    pointing = false;
  const under = (e) => (match ? view.pick(e.clientX / view.k, e.clientY / view.k) : 0);
  $('#view').addEventListener('pointermove', (e) => {
    if (state !== 'play') return;
    keys = false;
    pointing = e.pointerType === 'mouse' || e.buttons > 0;
    const s = under(e);
    if (s !== cursor || !view.hover) (cursor = s), hints();
    $('#view').style.cursor = view.aim && view.hover ? 'pointer' : 'default';
  });
  $('#view').addEventListener('pointerdown', (e) => {
    sound.wake();
    if (state !== 'play') return;
    keys = false;
    pointing = true;
    cursor = under(e);
    hints();
  });
  $('#view').addEventListener('pointerup', (e) => {
    if (state !== 'play' || !pointing) return;
    const s = under(e);
    pointing = e.pointerType === 'mouse';
    if (s) put(s);
    hints();
  });
  $('#view').addEventListener('pointercancel', () => ((pointing = false), hints()));
  $('#view').addEventListener('pointerleave', () => ((pointing = false), keys || hints()));
  $('#undo').onclick = takeBack;
  $('#advice').onclick = advise;
  $('#leave').onclick = home;
  addEventListener('keydown', (e) => {
    if (state === 'menu' || !ArcadePlay.ready) return;
    sound.wake();
    const go = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[e.code];
    const back = e.code === 'Escape' || e.code === 'KeyP';
    if (state === 'chart' || !$('#card').hidden) {
      if (state === 'pause' && back && !e.repeat) return e.preventDefault(), resume();
      const box = state === 'chart' ? $('#chart') : $('#card');
      if (go) {
        // the arrows walk through the buttons
        const list = [...box.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent),
          i = list.indexOf(document.activeElement);
        list[(i + go[0] + go[1] + list.length) % list.length]?.focus();
        e.preventDefault();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (e.repeat || performance.now() < ready) return e.preventDefault();
        if (!box.contains(document.activeElement)) e.preventDefault(), $('#ok').offsetParent && $('#ok').click();
      }
      return;
    }
    if (state === 'review') {
      if (go) e.preventDefault(), look(notes.at + (go[0] || go[1]));
      if (back) closeReview();
      return;
    }
    if (state !== 'play') return;
    if (back) return e.preventDefault(), pause();
    if (go) {
      e.preventDefault();
      const b = match.board;
      let [x, y] = cursor ? b.xy(cursor) : [b.w >> 1, b.h >> 1];
      if (keys || !cursor) {
        x = Math.max(0, Math.min(b.w - 1, x + go[0]));
        y = Math.max(0, Math.min(b.h - 1, y + go[1]));
      }
      keys = true;
      cursor = b.at(x, y);
      hints();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      if (document.activeElement instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (!e.repeat && cursor) (keys = true), put(cursor);
    } else if (!e.repeat && e.code === 'KeyU') takeBack();
    else if (!e.repeat && e.code === 'KeyH') advise();
    else if (/^Digit[123]$/.test(e.code)) pick(Number(e.code[5]) - 1);
  });
  // a button must not keep the Enter key once it has done its work
  $('#table').addEventListener('click', (e) => e.target.closest('button')?.blur());

  // ---------- from the shared start screen ----------
  document.querySelectorAll('[data-mode]').forEach((b, i) => (b.onclick = () => (mode = i)));
  function start(two) {
    $('#startScreen').classList.remove('active');
    sound.wake();
    const old = json('othello_match', null);
    const wanted = two ? 'two' : mode ? 'free' : 'voyage';
    const fresh = () => (two ? setup(true) : mode ? setup(false) : save.seen ? chart() : prologue());
    if (old?.kind === wanted && old.script?.length && boards[old.board] && (wanted !== 'voyage' || folks.some((f) => f.id === old.foe))) {
      state = 'story';
      only();
      view.board = null;
      view.mode = 'chart';
      view.stops = [];
      sound.song('chart');
      const f = folks.find((q) => q.id === old.foe);
      return show({
        face: f && [f.id, 'calm'],
        tag: `${old.script.length}수까지 두었습니다`,
        title: '두던 판이 있습니다',
        text: f ? `${f.name}, ${boards[old.board].name}` : boards[old.board].name,
        ok: '이어서 두기',
        go: () => ((foe = f), begin(wanted, { board: old.board, hand: old.hand, resume: old })),
        more: [[wanted === 'voyage' ? '해도로' : '새로 두기', () => (ArcadeStorage.removeItem('othello_match'), fresh())]],
      });
    }
    fresh();
  }
  $('#solo').onclick = () => start(false);
  $('#versus').onclick = () => start(true);

  // ---------- every frame ----------
  let then = performance.now(),
    was = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - then) / 1000);
    then = now;
    if (state === 'menu') return;
    if (state !== 'pause') sound.tick();
    view.draw(state === 'pause' ? 0 : dt, $('#field').getBoundingClientRect());
    if (state !== 'play') return;
    const busy = view.busy;
    if (was && !busy) {
      const run = after;
      after = null;
      run?.();
      if (state !== 'play') return (was = false);
      hints();
    }
    was = busy;
    if (busy) return;
    if ((wait -= dt) > 0) return;
    if (!human() && !thinking) (thinking = true), answer();
  }
  requestAnimationFrame(frame);
  addEventListener('resize', () => {
    if (!$('#chart').hidden) place();
    if (notes) graph();
    if (match) hints();
  });

  window.othelloDebug = {
    view, save, folks, begin, chart, brief, put, finish, ending, review,
    get state() { return state; },
    get match() { return match; },
    get notes() { return notes; },
    get thinking() { return thinking; },
    set foe(id) { foe = folks.find((f) => f.id === id); },
    keep,
  };
})();
