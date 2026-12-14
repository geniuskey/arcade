(() => {
  'use strict';
  const game = window.ArcadeGame;
  const key = 'arcade_stars_' + game.id;
  const query = (s) => document.querySelector(s);
  let earned = Number(ArcadeStorage.getItem(key)) & 7;
  let selected = game.selected ?? 1,
    role = 0;
  let root, menu, notice, audio, sound, noticeTimer;
  let muted = ArcadeStorage.getItem('arcade_mute_' + game.id) === '1';
  const $ = (selector) => root.querySelector(selector);
  const host = document.createElement('arcade-play');
  const image = new URL('../assets/thumbnails/' + game.id + '.webp', document.baseURI).href;
  document.documentElement.style.setProperty('--cover', 'url("' + image + '")');
  document.documentElement.style.setProperty('--accent', game.color);
  document.documentElement.classList.add('arcade-opening');

  function chime(notes) {
    if (muted || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    notes.forEach((hz, i) => {
      const at = audio.currentTime + 0.075 * i,
        node = audio.createOscillator(),
        volume = audio.createGain();
      node.type = 'square';
      node.frequency.value = hz;
      volume.gain.setValueAtTime(0.024, at);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      node.connect(volume).connect(audio.destination);
      node.start(at);
      node.stop(at + 0.22);
    });
  }
  function stars() {
    return game.goals
      .map(
        (_, i) => '<span class="' + (earned & (1 << i) ? 'gold' : 'empty') + '">' + icon('star') + '</span>',
      )
      .join('');
  }
  function notify(text) {
    if (!notice || menu.open) return;
    notice.innerHTML = stars() + '<strong></strong>';
    $('aside strong').textContent = text;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (notice.hidden = true), 2000);
  }
  // Each bit is a permanent, independent achievement. Replays never reset it.
  function award(index) {
    if (!menu || menu.open || earned & (1 << index)) return;
    earned |= 1 << index;
    ArcadeStorage.setItem(key, earned);
    $('#stars').innerHTML = stars();
    notify(game.goals[index] + ' 성공!');
    chime(earned === 7 ? [392, 523, 659, 784, 1047] : [523, 659, 880]);
  }
  const backdrops = {
    run: 'observatory',
    jump: 'sky',
    stairs: 'stairway',
    volleyball: 'beach',
    defense: 'earth',
    eater: 'galaxy',
    snake: 'galaxy',
    tetris: 'observatory',
    'tile-fall': 'crater',
    'safe-zone': 'crater',
    'bomb-survival': 'factory',
  };
  const backdrop = new Image();
  if (backdrops[game.id]) backdrop.src = '../assets/arcade/' + backdrops[game.id] + '.webp';
  function scene(ctx, w, h, opacity) {
    if (!backdrop.naturalWidth) return;
    const zoom = Math.max(w / backdrop.width, h / backdrop.height);
    const width = Math.ceil(backdrop.width * zoom),
      height = Math.ceil(backdrop.height * zoom);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(backdrop, Math.floor((w - width) / 2), Math.floor((h - height) / 2), width, height);
    ctx.restore();
  }
  window.ArcadePlay = {
    award,
    notify,
    chime,
    scene,
    get ready() {
      return menu && !menu.open;
    },
    get muted() {
      return muted;
    },
  };

  // Each glyph is seven rows of five bits. Thicken the stems for the title.
  const font = {
    A: [14, 17, 17, 31, 17, 17, 17],
    B: [30, 17, 17, 30, 17, 17, 30],
    C: [15, 16, 16, 16, 16, 16, 15],
    D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31],
    F: [31, 16, 16, 30, 16, 16, 16],
    G: [15, 16, 16, 23, 17, 17, 15],
    H: [17, 17, 17, 31, 17, 17, 17],
    I: [31, 4, 4, 4, 4, 4, 31],
    J: [7, 2, 2, 2, 2, 18, 12],
    K: [17, 18, 20, 24, 20, 18, 17],
    L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17],
    N: [17, 25, 25, 21, 19, 19, 17],
    O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13],
    R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30],
    T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4],
    W: [17, 17, 17, 21, 21, 21, 10],
    X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4],
    Z: [31, 1, 2, 4, 8, 16, 31],
    2: [30, 1, 1, 14, 16, 16, 31],
    0: [14, 17, 17, 17, 17, 17, 14],
    4: [18, 18, 18, 31, 2, 2, 2],
    8: [14, 17, 17, 14, 17, 17, 14],
  };
  function lettering(word, accent) {
    let x = 0,
      path = '';
    for (const c of word) {
      if (c === ' ') {
        x += 5;
        continue;
      }
      font[c].forEach((row, y) => {
        for (let bit = 0; bit < 5; bit++)
          if (row & (16 >> bit)) path += 'M' + (x + bit * 2) + ' ' + y * 2 + 'h3v3h-3z';
      });
      x += 13;
    }
    const width = x - 2,
      wing = word.length <= 4 ? 12 : 0;
    if (wing)
      for (let i = 0; i < 3; i++) {
        const length = 10 - i * 2;
        path +=
          'M-3 ' +
          (3 + i * 4) +
          'h-' +
          length +
          'v2h' +
          length +
          'zM' +
          (width + 3) +
          ' ' +
          (3 + i * 4) +
          'h' +
          length +
          'v2h-' +
          length +
          'z';
      }
    const id = accent ? 'bright' : 'white';
    return (
      '<svg class="word ' +
      id +
      '" viewBox="' +
      (-wing - 1) +
      ' 0 ' +
      (width + 2 * wing + 2) +
      ' 18" preserveAspectRatio="none" aria-hidden="true"><defs><path id="' +
      id +
      '" d="' +
      path +
      '"/></defs>' +
      '<use href="#' +
      id +
      '" y="2" class="deep"/><use href="#' +
      id +
      '" y="1" class="rim"/><use href="#' +
      id +
      '"/></svg>'
    );
  }
  const paths = {
    back: 'M7 2h2v3H7v2h8v2H7v2h2v3H7v-2H5v-2H3V9H1V7h2V6h2V4h2z',
    play: 'M3 1h2v1h2v2h2v1h2v2h2v2h-2v2H9v1H7v2H5v1H3z',
    star: 'M7 0h2v3h1v2h6v2h-1v1h-2v1h-1v3h1v3h-2v-1H9v-1H7v1H5v1H3v-3h1V9H3V8H1V7H0V5h6V3h1z',
    help: 'M4 2h8v1h2v5h-2v1h-2v2H7V8h2V7h2V5H5v2H2V3h2zm3 11h3v2H7z',
    sound: 'M1 6h3V4h2V2h2v12H6v-2H4v-2H1zm9-1h2v6h-2zm2-3h2v2h-2zm2 2h2v8h-2zm-2 8h2v2h-2z',
    mute: 'M1 6h3V4h2V2h2v12H6v-2H4v-2H1zm9-1h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
    screen: 'M1 1h5v2H3v3H1zm14 0v5h-2V3h-3V1zM1 15v-5h2v3h3v2zm14 0h-5v-2h3v-3h2z',
  };
  function icon(id) {
    return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + paths[id] + '"/></svg>';
  }

  function setAudio(next) {
    muted = next;
    $('#audio').innerHTML = icon(muted ? 'mute' : 'sound');
    $('#audio').ariaLabel = muted ? '소리 켜기' : '소리 끄기';
    ArcadeStorage.setItem('arcade_mute_' + game.id, muted ? '1' : '0');
  }
  function choose(i) {
    selected = i;
    if (game.selector === '#player-role-select') {
      const select = query(game.selector);
      select.selectedIndex = i;
      select.dispatchEvent(new Event('change'));
    } else document.querySelectorAll(game.selector)[i].click();
    if (game.id === '2048') $('#resume').hidden = query('#continue-btn').disabled;
  }
  function options(id, list, initial, select) {
    if (!list) return;
    const el = $(id);
    el.hidden = false;
    for (const [i, label] of list.entries()) {
      const button = document.createElement('button');
      button.textContent = label;
      button.setAttribute('aria-pressed', i === initial);
      button.onclick = () => {
        select(i);
        chime([440]);
        for (const b of el.children) b.setAttribute('aria-pressed', button === b);
      };
      el.append(button);
    }
  }
  function start(selector) {
    const button = selector && query(selector);
    if (button?.disabled) return;
    menu.close();
    document.documentElement.classList.remove('arcade-opening');
    chime([330, 494, 660]);
    button?.click();
    if (game.id === 'mine-escape' && query('#overlay').classList.contains('active')) open();
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  }
  function open() {
    if (menu.open) return;
    notice.hidden = true;
    document.documentElement.classList.add('arcade-opening');
    menu.showModal();
    $('#play').focus({ preventScroll: true });
  }
  function help(show) {
    $('#options').hidden = show;
    $('#guide').hidden = !show;
    if (show) {
      const controls = game.controls || [
        '1P 이동 · ' + game.action + '|WASD · Space',
        '2P 이동 · ' + game.action + '|방향키 · Enter',
        '일시 정지|P · Esc',
      ];
      $('#details').innerHTML =
        '<p>' +
        game.tip +
        '</p>' +
        controls.map((line) => '<div>' + line.replace('|', '<b>') + '</b></div>').join('') +
        '<h3>별 도전</h3>' +
        game.goals
          .map(
            (g, i) =>
              '<label class="' + (earned & (1 << i) ? 'gold' : '') + '">' + icon('star') + g + '</label>',
          )
          .join('');
      if (game.id === '2048') {
        const records = query('#start-screen .leaderboard-list');
        if (records)
          $('#details').insertAdjacentHTML('beforeend', '<h3>내 기록</h3><p>' + records.innerText + '</p>');
      }
    }
    $(show ? '#close' : '#play').focus({ preventScroll: true });
    $('#guide').scrollTop = 0;
  }
  function mount() {
    document.body.append(host);
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML =
      '<link rel="stylesheet" href="../assets/arcade/menu.css">' +
      '<dialog><div class="art"></div><nav><a href="../">' +
      icon('back') +
      'ARCADE</a><button id="audio"></button><button id="full" aria-label="전체 화면">' +
      icon('screen') +
      '</button></nav>' +
      '<main id="options"><h1 aria-label="' +
      game.title.join(' ') +
      '">' +
      lettering(game.title[0], false) +
      lettering(game.title[1], true) +
      '</h1>' +
      '<div id="roles" class="row modes" hidden></div><div id="modes" class="row modes" hidden></div>' +
      '<div class="row"><button id="play" class="primary" autofocus>' +
      icon('play') +
      (game.two ? '1P vs AI' : '게임 시작') +
      '</button>' +
      (game.two ? '<button id="versus">2P 대전</button>' : '') +
      '<button id="resume" hidden>이어하기</button></div>' +
      '<button id="help">' +
      icon('help') +
      '게임 방법</button><button id="quests" aria-label="별 도전 보기"><span id="stars">' +
      stars() +
      '</span>별 도전</button></main>' +
      '<section id="guide" hidden><h2>게임 방법</h2><div id="details"></div><button class="primary" id="close">확인</button></section></dialog>' +
      '<aside role="status" hidden></aside>';
    menu = $('dialog');
    notice = $('aside');
    menu.oncancel = (e) => {
      e.preventDefault();
      help(false);
    };
    const nativeStart = game.start === null ? null : game.start || '#start';
    const original = query(game.menu || '#main-menu');
    if (original) {
      // The original start panel remains responsible for options and transitions.
      original.style.visibility = 'hidden';
      new MutationObserver(() => {
        if (
          original.classList.contains('active') ||
          original.classList.contains('show') ||
          (game.roles && !original.classList.contains('hidden'))
        )
          open();
      }).observe(original, { attributes: true, attributeFilter: ['class'] });
    }
    if (game.roles) {
      const pick = (i) => {
        role = i;
        document.querySelectorAll('[data-role]')[role].click();
      };
      options('#roles', game.roles, role, pick);
      pick(role);
    }
    if (game.selector && game.selector !== '#player-role-select') {
      const active = Array.from(document.querySelectorAll(game.selector)).findIndex((b) =>
        b.classList.contains('active'),
      );
      if (active >= 0) selected = active;
    }
    options('#modes', game.modes, selected, choose);
    // Multiplayer games play a sound on difficulty changes. Keep their
    // initial selection without triggering audio before the first gesture.
    if (game.modes && !game.two) choose(selected);
    sound = query('#sound,#soundBtn');
    setAudio(muted);
    if (sound) {
      if (muted) sound.click();
      sound.addEventListener('click', () => setAudio(!muted));
    }
    $('#audio').onclick = () => {
      if (sound) sound.click();
      else setAudio(!muted);
      chime([660]);
    };
    $('#full').hidden = !document.fullscreenEnabled;
    $('#full').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        $('#full').hidden = true;
      }
    };
    $('#play').onclick = () => start(nativeStart);
    if (game.two) $('#versus').onclick = () => start('#versus');
    $('#resume').onclick = () => start('#continue-btn');
    $('#help').onclick = $('#quests').onclick = () => {
      help(true);
      chime([494]);
    };
    $('#close').onclick = () => help(false);
    if (game.id === 'mine-escape') {
      const button = query(nativeStart);
      const sync = () => {
        $('#play').disabled = button.disabled;
        $('#play').textContent = button.textContent;
      };
      new MutationObserver(sync).observe(button, { attributes: true, childList: true });
      sync();
    }
    // Isolate keyboard and swipe shortcuts from gameplay while in the menu.
    for (const type of [
      'keydown',
      'keyup',
      'touchstart',
      'touchmove',
      'touchend',
      'pointerdown',
      'pointerup',
      'click',
    ]) {
      menu.addEventListener(type, (e) => e.stopPropagation());
    }
    open();
  }
  document.addEventListener('DOMContentLoaded', mount);
})();
