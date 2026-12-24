'use strict';
// The home: hangs the drawings of art.js behind the page, keeps the player's records and runs the lift.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const A = window.HomeArt, store = window.ArcadeStorage;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const box = (e) => e.getBoundingClientRect();
  let u = 2; // screen pixels in one art pixel

  // ---------- games and records ----------
  const floors = $$('.floor');
  const games = $$('.cab').map((cab) => {
    const link = $('a', cab), name = $('h3', cab).textContent.trim(), two = !!$('.two', cab), floor = cab.closest('.floor');
    const line = $('p', cab).firstChild.textContent.trim(), genre = $('h2', floor).textContent.replace(/\s+/g, ' ').trim();
    const words = `${name} ${line} ${genre} ${cab.dataset.words} ${two ? '둘이서 2인 친구 multiplayer two player' : ''}`.toLowerCase();
    return { id: cab.dataset.id, cab, link, name, two, floor, line, genre, words, href: link.getAttribute('href'), cover: $('img', cab).getAttribute('src'), a: cab.style.getPropertyValue('--a').trim(), bits: 0 };
  });
  const byId = new Map(games.map((g) => [g.id, g]));

  const list = (key) => {
    try {
      const v = JSON.parse(store.getItem(key));
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const ids = (key) => [...new Set(list(key))].filter((id) => byId.has(id));
  const save = (key, value) => store.setItem(key, JSON.stringify(value));
  const recents = () => list('arcade_recent_v1').filter((r) => byId.has(r?.id) && Number.isFinite(r.at));
  const dayKey = () => {
    const d = new Date(), two = (v) => String(v).padStart(2, '0');
    return `arcade_quest_${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  };
  const count = (bits) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
  // Every game that was ever opened from here, or has a star
  const played = () => {
    const seen = new Set([...recents().map((r) => r.id), ...games.filter((g) => g.bits).map((g) => g.id)]);
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith('arcade_quest_')) ids(key).forEach((id) => seen.add(id));
    } catch { /* storage can be closed */ }
    return seen;
  };
  let liked = new Set(ids('arcade_favorites_v1'));

  // ---------- the page follows the records ----------
  const HEART = '<svg viewBox="0 0 11 10" aria-hidden="true"><path d="M2 0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1V1h1z"/></svg>';
  for (const g of games) {
    const img = $('img', g.cab), heart = el('button', { className: 'heart', type: 'button', innerHTML: HEART });
    g.tube = $('.tube', g.cab), g.heart = heart, g.canvas = el('canvas', { width: 1, height: 1 }), g.note = el('span', { className: 'vh' });
    g.canvas.setAttribute('aria-hidden', 'true'), img.draggable = false;
    g.cab.prepend(g.canvas), g.link.append(g.note), g.cab.append(heart);
    heart.onclick = () => {
      liked.has(g.id) ? liked.delete(g.id) : liked.add(g.id);
      save('arcade_favorites_v1', [...liked]), hearts();
    };
  }
  const hearts = () => games.forEach((g) => {
    const on = liked.has(g.id);
    g.heart.setAttribute('aria-pressed', String(on)), g.heart.setAttribute('aria-label', `${g.name} 찜`), (g.heart.title = on ? '찜 풀기' : '찜하기');
  });
  const ago = (at) => {
    const m = Math.floor((Date.now() - at) / 60000);
    return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
  };
  let lit = 0;
  function refresh() {
    liked = new Set(ids('arcade_favorites_v1')), hearts();
    // stars light the lamps of the machines and the bulbs of the sign
    lit = 0;
    for (const g of games) {
      const bits = Number(store.getItem('arcade_stars_' + g.id)) & 7;
      if (bits !== g.bits) (g.bits = bits), (g.stale = true);
      lit += count(bits), (g.note.textContent = `. 별 3개 중 ${count(bits)}개`);
    }
    $('#total').innerHTML = lit ? `<b>★ ${lit} / ${games.length * 3}</b> ${lit === games.length * 3 ? '간판에 불이 다 들어왔어요' : '별을 모을수록 간판이 밝아져요'}` : `별을 모으면 간판에 불이 들어와요`;
    // the seat last taken
    const past = recents(), last = past[0] && byId.get(past[0].id), go = $('#resume');
    for (const g of games) {
      const here = g === last;
      if (here !== !!g.seat) here ? g.tube.append((g.seat = el('span', { className: 'seat', textContent: '하던 게임' }))) : (g.seat.remove(), (g.seat = null));
      if (g.coin !== here) (g.coin = here), (g.stale = true);
    }
    const next = last || byId.get('jump');
    go.href = next.href, go.dataset.go = next.id;
    go.firstElementChild.replaceChildren(el('small', { textContent: last ? '이어서' : played().size ? '오늘은' : '처음이라면' }), ' ', el('b', { textContent: next.name }));
    const more = past.slice(0, 3);
    $('#recent').hidden = more.length < 2;
    $('#recent-list').replaceChildren(...more.map(({ id, at }) => {
      const g = byId.get(id), a = el('a', { href: g.href }, el('img', { src: g.cover, alt: '' }), el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: ago(at) })));
      a.dataset.go = id;
      return el('li', {}, a);
    }));
    // three stamps a day
    const today = ids(dayKey()).slice(0, 3), full = today.length === 3;
    $$('#stamps li').forEach((li, i) => {
      const g = byId.get(today[i]);
      li.className = g ? 'on' : '';
      li.replaceChildren(...(g ? [el('img', { src: g.cover, alt: g.name })] : [el('span', { className: 'vh', textContent: '빈칸' })]));
    });
    $('.stamp').classList.toggle('full', full);
    $('#stamp-note').textContent = full ? '내일 새 도장판이 나와요' : today.length ? `${3 - today.length}개만 더 하면 다 찍혀요` : '게임 세 개를 하면 다 찍혀요';
    games.forEach((g) => g.stale && g.cab.classList.contains('drawn') && machine(g));
    neon();
  }
  function visit(id) {
    save('arcade_recent_v1', [{ id, at: Date.now() }, ...recents().filter((r) => r.id !== id)].slice(0, 6));
    save(dayKey(), [...new Set([...ids(dayKey()), id])]);
    try { sessionStorage.setItem('arcade_seat', id); } catch { /* fine without it */ }
  }

  // ---------- the drawings ----------
  const art = (canvas, w, h) => ((canvas.style.width = w * u + 'px'), (canvas.style.height = h * u + 'px'));
  const hasShaft = matchMedia('(min-width: 900px)');
  const winter = [11, 0, 1].includes(new Date().getMonth());
  const roof = $('.roof'), word = $('#word'), shaft = $('#shaft'), town = $('#town');
  let letters = null, near = new Set();

  // The machine: its drawing takes its measures from the page
  function machine(g, on = g.on) {
    const c = box(g.cab), t = box(g.tube), w = Math.round(c.width / u), h = Math.round(c.height / u);
    const tube = { x: Math.round((t.left - c.left) / u), y: Math.round((t.top - c.top) / u), w: Math.round(t.width / u), h: Math.round(t.height / u) };
    A.cabinet(g.canvas, { w, h, a: g.a, top: Math.round($('h3', g.cab).offsetHeight / u), tube, deck: { y: tube.y + tube.h + 2, h: 17 }, two: g.two, stars: g.bits, coin: g.coin, on });
    art(g.canvas, w, h), g.cab.classList.add('drawn');
    g.on = on, g.stale = false;
  }

  // Windows look out on the backdrops the games share
  const VIEWS = { space: 'earth', sky: 'sky', brawl: 'factory', sport: 'beach' };
  const pictures = new Map();
  const picture = (name) => {
    if (!pictures.has(name)) {
      const img = new Image();
      img.src = `assets/arcade/${name}.webp`, pictures.set(name, img.decode().then(() => img, () => null));
    }
    return pictures.get(name);
  };
  async function room(floor) {
    const kind = floor.dataset.room, run = (floor.run = (floor.run || 0) + 1), img = VIEWS[kind] && (await picture(VIEWS[kind]));
    if (run !== floor.run) return;
    const f = box(floor), w = Math.round(f.width / u), h = Math.round(f.height / u), mine = games.filter((g) => g.floor === floor);
    const at = mine.map((g) => { const c = box(g.cab); return { x: Math.round((c.left - f.left) / u), w: Math.round(c.width / u), y: Math.round((c.bottom - f.top) / u), a: g.a }; });
    A.room((floor.canvas ||= floor.insertBefore(el('canvas', { width: 1, height: 1 }), floor.firstChild)), kind, { w, h, img, cabs: at, ground: floor.id === 'b1' });
    floor.canvas.setAttribute('aria-hidden', 'true'), art(floor.canvas, w, h);
    mine.forEach((g) => machine(g));
  }
  const watch = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      isIntersecting ? near.add(target) : near.delete(target);
      if (isIntersecting && target.stale) (target.stale = false), room(target);
    }
  }, { rootMargin: '700px 0px' });

  function neon(time = 0) {
    if (letters) A.bulbs(letters, Math.floor((lit * letters.bulbs.length) / (games.length * 3)), time);
  }
  let size = '';
  function build() {
    u = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--u'), 10) || 2;
    const r = box(roof), h1 = box($('h1')), w = Math.ceil(r.width / u), h = Math.round(r.height / u), side = hasShaft.matches ? Math.round(box($('.lift')).width / u) : 0;
    const sign = { x: Math.round((h1.left - r.left) / u), y: Math.round((h1.top - r.top) / u), w: Math.round(h1.width / u), h: Math.round(h1.height / u) };
    const free = [box($('#lucky-open')).right, box($('.board')).left].map((x) => Math.round((x - r.left) / u)), month = new Date().getMonth();
    snow.lamps = A.roof($('#roof'), { w, h, shaft: side, sign, winter, yard: side && [free[0] + 5, free[1] - 5], tree: month === 11 }), art($('#roof'), w, h);
    letters = A.letters(word, { w: sign.w, h: sign.h, word: 'ARCADE' }), art(word, sign.w, sign.h), neon();
    if (side) {
      const s = box($('.lift')), stops = floors.map((f) => Math.round((box(f).bottom - s.top) / u));
      A.shaft(shaft, { w: side, h: Math.round(s.height / u), stops, names: floors.map((f) => $('b', f).textContent) }), art(shaft, side, Math.round(s.height / u));
    }
    // the town reaches from the sky to the bottom of the page
    const full = Math.ceil(document.documentElement.scrollHeight / u), cols = Math.ceil(document.documentElement.clientWidth / u), top = scrollY;
    const deep = Math.round((box($('#b1')).top + top) / u), under = Math.round((box($('footer')).top + top) / u);
    const p = A.town(town, { w: cols, h: full, roof: Math.round((r.bottom + top) / u), street: deep, inner: [r.left / u, r.right / u] });
    A.relics(p, Math.max(56, cols * 0.24), under + 24), A.tapes(p, cols * 0.66, under + 20), art(town, cols, full);
    snow.fit(w, h);
    floors.forEach((f) => (near.has(f) || f.canvas ? room(f) : (f.stale = true)));
    size = `${innerWidth} ${full}`;
  }

  // ---------- what moves ----------
  const flakes = $('#snow');
  const snow = {
    list: [],
    lamps: [],
    fit(w, h) {
      flakes.hidden = !winter || calm.matches;
      if (flakes.hidden) return;
      flakes.width = w, flakes.height = h, art(flakes, w, h);
      this.list = Array.from({ length: Math.round((w * h) / 900) }, (_, i) => ({ x: Math.random() * w, y: Math.random() * h, v: 0.35 + (i % 4) * 0.16, s: i % 7 ? 1 : 2, d: Math.random() * 6 }));
    },
    fall(t) {
      const c = flakes.getContext('2d'), { width: w, height: h } = flakes;
      c.clearRect(0, 0, w, h);
      this.lamps.forEach(([x, y, color], i) => ((c.fillStyle = ((t >> 4) + i) % 4 ? color : '#1a5a40'), c.fillRect(x, y, 2, 2)));
      for (const f of this.list) {
        f.y += f.v * f.s, f.x += Math.sin(t / 9 + f.d) * 0.22 + 0.08;
        if (f.y > h - 8) (f.y = -2), (f.x = Math.random() * w);
        c.fillStyle = f.s > 1 ? '#ffffff' : '#dfe8ffc0', c.fillRect(Math.floor((f.x + w) % w), Math.floor(f.y), f.s, f.s);
      }
    },
  };
  const claw = $('#claw canvas');
  let beat = 0, roofSeen = true;
  new IntersectionObserver(([e]) => (roofSeen = e.isIntersecting)).observe(roof);
  setInterval(() => {
    if (document.hidden || !roofSeen || calm.matches) return;
    beat++;
    if (!flakes.hidden) snow.fall(beat);
    if (beat % 4 === 0) neon(beat / 4);
    if (beat % 8 === 0) A.crane(claw, { x: 0.5 + Math.sin(beat / 40) * 0.42, blink: beat / 8 });
  }, 66);

  // Who stands where: [character, side, distance from that side of the machine, height above the floor, how].
  // `up` ones sit on top of the machine, `wide` ones need a roomy floor, `slim` ones are for a phone.
  const GUESTS = {
    run: [['shield', 'right', 4, 0, 'still wide back'], ['astro', 'right', 3, 1, 'slim']],
    eater: [['hole', 'left', 18, -30, 'up float run slow']],
    defense: [['sat', 'left', 36, -21, 'up float']],
    jump: [['astro', 'right', 6, 1, 'wide']],
    stairs: [['climber', 'left', -25, 0, 'wide'], ['climber', 'right', 2, 0, 'slim']],
    snake: [['serpent', 'left', 0, -31, 'up run slow wide'], ['apple', 'right', -19, -1, 'still wide']],
    2048: [['t512', 'right', 3, 0, 'still wide'], ['t64', 'right', 28, 0, 'still wide'], ['t8', 'right', 14, 22, 'still wide'], ['t64', 'right', 2, 0, 'still slim']],
    othello: [['octo', 'left', 26, -45, 'up still wide']],
    tetris: [['nova', 'left', 28, -45, 'up still wide']],
    'safe-zone': [],
    'tile-fall': [['blue', 'left', 40, -26, 'up wide'], ['yolk', 'right', 0, -1, 'wide'], ['red', 'right', 22, 3, 'wide']],
    'bomb-survival': [['cyan:2', 'left', -17, 0, 'still wide'], ['bomb', 'left', -16, 15, 'still wide'], ['cyan', 'right', 4, 0, 'slim']],
    volleyball: [['spiker', 'right', 4, -2, 'wide'], ['crab', 'right', 52, -4, 'run slow wide']],
    'glow-hockey': [['zero', 'left', -62, -4, 'still wide']],
    'save-the-island': [['captain', 'right', 4, 0, 'wide'], ['mateB', 'right', 17, 2, 'wide'], ['captain', 'right', 6, 0, 'slim']],
    'defend-the-island': [['tower', 'left', 38, -28, 'up still wide'], ['knight', 'left', -13, 0, 'wide'], ['guardA', 'left', -24, 3, 'wide']],
    offload: [['buggy', 'right', 5, -2, 'still wide back']],
    'prison-life': [['warden', 'right', 2, 0, 'still wide back']],
    'mine-escape': [['gemB', 'left', 34, -27, 'up still wide'], ['gemA', 'left', 54, -26, 'up still wide']],
    'rio-horror-school': [['child', 'left', 32, -32, 'up still wide back']],
  };
  function guest(name, side, x, y, how = '') {
    const [who, at] = name.split(':'), [x0, sy, w, h, all] = A.CAST[who], sx = x0 + (at | 0) * w, n = at ? 1 : all, i = el('i', { className: 'who ' + how });
    for (const [k, v] of Object.entries({ sx, sy, w, h, n, y })) i.style.setProperty('--' + k, v);
    if (side) i.style[side] = `calc(${side === 'right' ? -w - x : x} * var(--u))`;
    if (/up/.test(how)) i.style.bottom = 'auto', i.style.top = `calc(${y} * var(--u))`;
    i.setAttribute('aria-hidden', 'true');
    return i;
  }
  for (const g of games) for (const a of GUESTS[g.id] || []) g.cab.append(guest(...a));
  const sky = el('div', { className: 'sky' }, guest('ship', '', 0, 0, 'fly'));
  $('#f7').prepend(sky);
  const rider = guest('astro', '', 0, 1);
  rider.style.left = '50%', rider.style.marginLeft = 'calc(var(--u) * -9)', $('.cabin').append(rider);
  $$('.cloud').forEach((c, i) => {
    const [sx, sy, w, h] = A.CAST[['cloudB', 'cloudC', 'cloudA'][i]];
    c.style.cssText += `width:calc(${w} * var(--u));height:calc(${h} * var(--u));background:url(assets/home/cast.webp) calc(${-sx} * var(--u)) calc(${-sy} * var(--u)) / calc(512 * var(--u)) auto;image-rendering:pixelated`;
  });

  // ---------- the lift ----------
  const buttons = $$('.car a'), level = $('.level');
  let was = scrollY, idle = 0, queued = false, now = null;
  function ride() {
    queued = false;
    const line = innerHeight * 0.45, here = floors.findLast((f) => box(f).top < line) || floors[0];
    if (here !== now) {
      now = here;
      buttons.forEach((b) => (b.hash === '#' + here.id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
      $('#level').textContent = $('b', here).textContent;
    }
    if (scrollY !== was) {
      level.classList.toggle('up', scrollY < was), level.classList.toggle('down', scrollY > was), rider.classList.add('run');
      clearTimeout(idle), (idle = setTimeout(() => (level.classList.remove('up', 'down'), rider.classList.remove('run')), 160));
      was = scrollY;
    }
  }
  addEventListener('scroll', () => queued || ((queued = true), requestAnimationFrame(ride)), { passive: true });

  // ---------- sitting down and getting up ----------
  const whole = () => ({ left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px' });
  const frame = (r) => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  function dive(g, from, href) {
    const sheet = el('div', { className: 'dive' });
    sheet.style.backgroundImage = `url(${g.cover})`, ($('dialog[open]') || document.body).append(sheet); // above an open dialog
    let gone = false;
    const go = () => gone || ((gone = true), (location.href = href));
    sheet.animate([frame(from), whole()], { duration: 380, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'both' }).finished.then(go, go);
    setTimeout(go, 700);
  }
  function rise(g, sheet = el('div', { className: 'dive' })) {
    sheet.getAnimations().forEach((a) => a.cancel());
    sheet.style.backgroundImage = `url(${g.cover})`, document.body.append(sheet);
    const off = () => sheet.remove();
    sheet.animate([whole(), frame(box(g.tube))], { duration: 420, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'both' }).finished.then(off, off);
  }
  function launch(e) {
    const link = e.target.closest('a[data-go]');
    if (!link || (e.type === 'auxclick' && e.button !== 1)) return;
    const g = byId.get(link.dataset.go);
    visit(g.id);
    if (e.type === 'auxclick' || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return refresh();
    if (calm.matches) return;
    e.preventDefault();
    const screen = g.link === link ? g.tube : $('img', link) || $('.prize img') || link;
    dive(g, box(link.closest('.prize') ? $('.prize img') : screen), link.href);
  }
  document.addEventListener('click', launch);
  document.addEventListener('auxclick', launch);

  // Coming back from a game: stand in front of its machine again
  function back() {
    let id = null;
    try { (id = sessionStorage.getItem('arcade_seat')), sessionStorage.removeItem('arcade_seat'); } catch { /* fine without it */ }
    const g = byId.get(id), kind = performance.getEntriesByType('navigation')[0]?.type;
    if (!g || kind !== 'navigate' || !document.referrer.includes(`/${id}/`) || location.hash) return;
    g.cab.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (!calm.matches) rise(g);
    g.link.focus({ preventScroll: true });
  }

  // ---------- lights and keys of the machines ----------
  for (const g of games) {
    const set = (on) => g.on !== on && g.cab.classList.contains('drawn') && machine(g, on);
    g.cab.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && set(true));
    g.cab.addEventListener('pointerleave', () => set(g.link.matches(':focus-visible')));
    g.link.addEventListener('focus', () => set(g.link.matches(':focus-visible')));
    g.link.addEventListener('blur', () => set(false));
  }
  $('#floors').addEventListener('keydown', (e) => {
    const g = games.find((x) => x.link === e.target), i = games.indexOf(g);
    if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
    let to = null;
    if (e.key === 'ArrowRight') to = games[i + 1];
    else if (e.key === 'ArrowLeft') to = games[i - 1];
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const c = box(g.cab), dir = e.key === 'ArrowDown' ? 1 : -1, x = c.left + c.width / 2;
      const far = games.map((o) => { const r = box(o.cab); return { o, dy: (r.bottom - c.bottom) * dir, dx: Math.abs(r.left + r.width / 2 - x) }; }).filter((o) => o.dy > 20);
      const row = Math.min(...far.map((o) => o.dy));
      to = far.filter((o) => o.dy < row + 20).sort((a, b) => a.dx - b.dx)[0]?.o;
    } else return;
    e.preventDefault();
    if (to) to.link.focus({ preventScroll: true }), to.cab.scrollIntoView({ block: 'center' });
  });

  // ---------- dialogs ----------
  for (const d of $$('dialog')) {
    $('.shut', d).onclick = () => d.close();
    d.addEventListener('click', (e) => e.target === d && d.close());
  }
  const touch = matchMedia('(pointer: coarse)'); // a phone would cover the list with its keyboard
  // the page behind stands still, and keeps its width if it had a scrollbar
  const open = (dialog) => (document.documentElement.classList.toggle('bar', innerWidth > document.documentElement.clientWidth), dialog.showModal());
  const finder = $('#finder'), query = $('#query'), results = $('#results');
  let only = 'all';
  const rows = games.map((g) => {
    const text = el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: g.line }));
    const a = el('a', { className: 'hit', href: g.href }, el('img', { src: g.cover, alt: '', loading: 'lazy' }), text);
    a.dataset.go = g.id;
    return { g, a, li: results.appendChild(el('li', {}, a)), name: text.firstChild, mark: text.firstChild.appendChild(el('i')) };
  });
  function search() {
    const words = query.value.trim().toLowerCase().split(/\s+/), done = played();
    const keep = { all: () => true, two: (g) => g.two, liked: (g) => liked.has(g.id), fresh: (g) => !done.has(g.id) }[only];
    let n = 0;
    for (const { g, li, mark } of rows) {
      const show = keep(g) && words.every((w) => g.words.includes(w));
      li.hidden = !show, n += show;
      mark.textContent = [g.genre, count(g.bits) ? '★'.repeat(count(g.bits)) : ''].join(' ').trim();
    }
    $('#hits').textContent = n ? `게임 ${n}개` : only === 'liked' && !liked.size ? '아직 찜한 게임이 없어요. 기계의 하트를 누르면 여기에 모여요.' : only === 'fresh' && done.size === games.length ? '모든 게임을 한 번씩 해 봤어요.' : '맞는 게임이 없어요. 다른 말로 찾아 보세요.';
    $$('.chips button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.only === only)));
  }
  $$('.chips button').forEach((b) => (b.onclick = () => ((only = b.dataset.only), search())));
  query.oninput = search;
  const find = () => ((query.value = ''), (only = 'all'), search(), open(finder), (results.scrollTop = 0), (touch.matches ? $('.shut', finder) : query).focus());
  $('#find-open').onclick = find;
  finder.addEventListener('keydown', (e) => {
    const hits = rows.filter((r) => !r.li.hidden).map((r) => r.a), i = hits.indexOf(document.activeElement);
    if (e.key === 'Enter' && e.target === query && query.value.trim() && hits[0]) e.preventDefault(), hits[0].click();
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const cols = getComputedStyle(results).gridTemplateColumns.split(' ').length, step = i < 0 ? 1 : cols;
    const to = i + (e.key === 'ArrowDown' ? step : -step);
    (i >= 0 && to < 0 ? query : hits[Math.min(to, hits.length - 1)])?.focus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !$('dialog[open]')) e.preventDefault(), find();
  });

  // The claw picks a game, one you have not tried yet if there is any
  const lucky = $('#lucky'), crane = $('#crane'), prize = $('#prize');
  let turn = 0, before = null;
  function pull() {
    const done = played(), others = games.filter((g) => g !== before), fresh = others.filter((g) => !done.has(g.id)), pool = fresh.length ? fresh : others;
    const g = (before = pool[Math.floor(Math.random() * pool.length)]), color = A.BALLS[Math.floor(Math.random() * A.BALLS.length)], to = 0.35 + Math.random() * 0.6, mine = ++turn;
    if (!lucky.open) open(lucky);
    const show = () => {
      if (mine !== turn) return;
      const again = el('button', { className: 'key', type: 'button', onclick: pull }, el('span', { textContent: '다시 뽑기' }));
      const start = el('a', { className: 'key gold', href: g.href }, el('span', { textContent: '시작하기' }));
      start.dataset.go = g.id;
      const card = el('div', { className: 'won' }, el('img', { src: g.cover, alt: '' }), el('h3', { textContent: g.name }), el('p', { textContent: `${g.genre} · ${g.line}` }), el('p', { className: 'go' }, start, again));
      card.style.setProperty('--a', g.a), prize.replaceChildren(card), start.focus({ preventScroll: true });
    };
    if (calm.matches) return A.crane(crane, { x: 0, falling: color }), show();
    prize.replaceChildren(el('p', { className: 'wait', textContent: '무엇이 나올까요?' }));
    const began = performance.now(), ease = (v) => v * v * (3 - 2 * v), part = (t, a, b) => ease(Math.max(0, Math.min(1, (t - a) / (b - a))));
    const step = (time) => {
      if (mine !== turn || !lucky.open) return;
      const t = (time - began) / 2100, grabbed = t > 0.52;
      A.crane(crane, {
        x: grabbed ? to * (1 - part(t, 0.68, 0.88)) : to * part(t, 0, 0.3), drop: part(t, 0.32, 0.5) - part(t, 0.54, 0.68), shut: grabbed && t < 0.91,
        held: grabbed && t < 0.91 ? color : null, falling: t >= 0.95 ? color : null, blink: Math.floor(t * 14),
      });
      t < 1.08 ? requestAnimationFrame(step) : show();
    };
    requestAnimationFrame(step);
  }
  $('#lucky-open').onclick = $('#claw').onclick = pull;
  lucky.addEventListener('close', () => turn++);

  // ---------- open the doors ----------
  build(), refresh(), ride(), back();
  floors.forEach((f) => watch.observe(f));
  A.crane(claw, {});
  const redo = () => (build(), ride());
  A.stage.onload = redo, A.stage.src = 'assets/home/cast.webp';
  document.fonts?.ready.then(() => size !== `${innerWidth} ${Math.ceil(document.documentElement.scrollHeight / u)}` && redo());
  let wait = 0;
  addEventListener('resize', () => {
    clearTimeout(wait);
    wait = setTimeout(() => size.split(' ')[0] !== String(innerWidth) && redo(), 120);
  });
  calm.addEventListener('change', redo);
  addEventListener('storage', refresh);
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    refresh();
    const sheet = $('.dive'), g = recents()[0] && byId.get(recents()[0].id);
    if (sheet) $('dialog[open]')?.close(), g ? rise(g, sheet) : sheet.remove();
  });
})();
