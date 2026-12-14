'use strict';

const $ = (selector) => document.querySelector(selector);
const dialog = $('dialog'),
  draw = createRenderer($('canvas'));
const bestKey = 'prison_life_047_time',
  soundKey = 'prison_life_sound';
let enabled = ArcadeStorage.getItem(soundKey) !== 'off',
  audio,
  game,
  previous,
  frame,
  beat = 0;
let best = Number(ArcadeStorage.getItem(bestKey)) || 0;
const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
const two = (n) => String(n).padStart(2, '0');
function format(time) {
  const ticks = Math.floor(time * 100);
  return two(Math.floor(ticks / 6000)) + ':' + two(Math.floor(ticks / 100) % 60) + '.' + two(ticks % 100);
}

for (let i = 0; i < 50; i++) {
  const star = document.createElement('i');
  star.style.cssText =
    'left:' +
    Math.random() * 99 +
    '%;top:' +
    Math.random() * 43 +
    '%;animation-delay:-' +
    Math.random() * 6 +
    's';
  $('#sky').append(star);
}

const notes = {
  start: [330, 494, 660],
  item: [659, 988],
  open: [523, 659, 784, 1047],
  star: [880, 1319, 1760],
  clear: [523, 659, 784, 987, 1047, 1319],
  alarm: [220, 147, 220, 147],
  caught: [220, 196, 147, 98, 55],
  dash: [170, 230],
  hide: [247, 165],
  click: [554],
};
function tone(hz, type, volume, length, delay = 0) {
  const at = audio.currentTime + delay,
    oscillator = audio.createOscillator(),
    gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = hz;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + length);
}
function sound(name) {
  if (!enabled || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  notes[name].forEach((hz, i) =>
    tone(hz, hz > 300 ? 'square' : 'triangle', hz > 300 ? 0.033 : 0.11, 0.22, i * 0.085),
  );
}

// The same pulse doubles in speed during pursuit. Use the mission clock
// so pausing or switching tabs never queues missed notes.
function soundtrack() {
  const tick = Math.floor(game.clock / 0.15625);
  if (!enabled || !audio || tick === beat || game.status !== 'playing') return;
  beat = tick;
  const root = [73.42, 65.41, 55, 58.27][Math.floor(beat / 16) % 4];
  if (game.chased) {
    tone(root * (beat % 2 ? 2 : 1), 'triangle', 0.075, 0.2);
    if (beat % 4 === 0) tone(880, 'square', 0.012, 0.08);
  } else if (beat % 4 === 0 || beat % 8 === 3) {
    tone(root * (beat % 8 === 3 ? 2 : 1), 'triangle', 0.069, 0.45);
    if (beat % 16 === 4 || beat % 16 === 12) tone(root * (beat % 16 === 4 ? 6 : 4), 'sine', 0.024, 0.66);
  }
}
function updateAudio() {
  $('#sound').innerHTML = icon(enabled ? 'volume' : 'muted');
  $('#sound').ariaLabel = enabled ? '소리 끄기' : '소리 켜기';
}
function toggleAudio() {
  enabled = !enabled;
  ArcadeStorage.setItem(soundKey, enabled ? 'on' : 'off');
  updateAudio();
  sound('click');
}
updateAudio();
$('#sound').onclick = toggleAudio;
$('#full').hidden = !document.fullscreenEnabled;
$('#full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('#full').hidden = true;
  }
};
document.onfullscreenchange = () => {
  $('#full').innerHTML = icon(document.fullscreenElement ? 'collapse' : 'expand');
  $('#full').ariaLabel = document.fullscreenElement ? '전체 화면 종료' : '전체 화면';
};

const touch = () => getComputedStyle($('#controls')).display !== 'none';
const keys = new Set(),
  stick = $('#stick');
let dx = 0,
  dy = 0,
  pointer = null,
  use = false,
  dash = false;
function resetStick() {
  pointer = null;
  dx = dy = 0;
  stick.firstElementChild.style.transform = '';
}
function resetInput() {
  keys.clear();
  use = dash = false;
  resetStick();
}
function moveStick(e) {
  if (e.pointerId !== pointer) return;
  const r = stick.getBoundingClientRect(),
    limit = r.width * 0.33;
  const x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2;
  const d = Math.hypot(x, y);
  const factor = Math.max(d, limit);
  dx = Math.abs(x) < d * 0.28 ? 0 : x / factor;
  dy = Math.abs(y) < d * 0.28 ? 0 : y / factor;
  stick.firstElementChild.style.transform = 'translate(' + dx * limit + 'px,' + dy * limit + 'px)';
}
stick.onpointerdown = (e) => {
  pointer = e.pointerId;
  stick.setPointerCapture(pointer);
  moveStick(e);
};
stick.onpointermove = moveStick;
stick.onlostpointercapture = (e) => {
  if (e.pointerId === pointer) resetStick();
};
$('#dash').onpointerdown = () => (dash = true);
$('#use').onpointerdown = () => (use = true);
const held = (a, b) => Number(keys.has(a) || keys.has(b));
window.addEventListener('keydown', (e) => {
  if (dialog.open && game?.status === 'playing' && e.code === 'KeyP' && !e.repeat)
    return $('#confirm').click();
  if (dialog.open) return;
  if (!game) {
    if (e.code === 'Enter' && e.target === document.body && !e.repeat) start();
    return;
  }
  if (['Escape', 'KeyP'].includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) pause();
    return;
  }
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (['KeyH', 'KeyE', 'Space'].includes(e.code)) use = true;
  if (['ShiftLeft', 'ShiftRight', 'KeyX'].includes(e.code)) dash = true;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

function setText(selector, text) {
  const node = $(selector);
  if (node.textContent !== text) node.textContent = text;
}

function render() {
  draw(game);
  const { player, nearby, level, stars, catches, required } = game;
  const left = game.targets.length;
  const key = touch() ? '행동' : 'E';
  const action = player.hidden
    ? '나오기'
    : nearby?.type === 'L'
      ? '숨기'
      : nearby?.type === 'T'
        ? '차단'
        : '행동';
  let hint = level.tip;
  if (game.clock > 4)
    hint = touch() ? '파란 사물함에서 숨을 수 있어요' : '이동 WASD / 방향키　 대시 Shift　 행동 E';
  if (game.chased) hint = '추격 중! 경비의 시야를 벗어나세요';
  if (left && distance(player, game.exit) < 1.25) hint = '잠긴 출구입니다. 임무를 완료하세요';

  if (!player.hidden && nearby?.type === 'T') hint = '초록 칸에 맞춰 [' + key + '] 전원 차단';
  if (game.noticeTime > 0) hint = game.notice;
  if (!game.respawn && (player.hidden || nearby?.type === 'L'))
    hint = '[' + key + '] 사물함 ' + (player.hidden ? '나오기' : '숨기');
  if (!left && distance(player, game.exit) < 1.7) hint = '출구로 들어가세요';
  setText('#hint', hint);
  setText(
    '#objective',
    left ? level.task + (required > 1 ? '  ' + (required - left) + '/' + required : '') : '열린 출구로 이동',
  );
  setText('#use', action);
  $('#dash').classList.toggle('cooldown', player.cooldown > 0);
  setText('time', format(game.time));
  if ($('#lives').dataset.lost !== String(catches)) {
    $('#lives').dataset.lost = catches;
    $('#lives').innerHTML = icon('heart').repeat(3);
    [...$('#lives').children].forEach((heart, i) => heart.classList.toggle('lost', i >= 3 - catches));
    $('#lives').ariaLabel = '남은 기회 ' + (3 - catches);
  }
  if ($('#stars').textContent !== stars + '/3') $('#stars').innerHTML = icon('star') + stars + '/3';
}

function loop(now) {
  let dt = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  const x = dx + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
  const y = dy + held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
  while (dt > 0 && game.status === 'playing') {
    const step = Math.min(dt, 1 / 90);
    game.update(step, { x, y, dash, use });
    dash = use = false;
    dt -= step;
  }
  render();
  soundtrack();
  if (game.status === 'playing') frame = requestAnimationFrame(loop);
  else finish();
}

function panel(caption, title, body, confirm, proceed, cancel) {
  cancelAnimationFrame(frame);
  resetInput();
  setText('#caption', caption);
  setText('#heading', title);
  $('#info').innerHTML = body;
  $('#cancel').hidden = !cancel;
  setText('#confirm', confirm);
  $('#confirm').onclick = () => {
    dialog.close();
    proceed();
  };
  $('#cancel').onclick = () => {
    dialog.close();
    menu();
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (!game || game.status === 'playing') $('#confirm').click();
  };
  dialog.showModal();
  $('#confirm').focus({ preventScroll: true });
  dialog.scrollTop = 0;
}
function row(label, value) {
  return '<div>' + label + '<b>' + value + '</b></div>';
}
function menu() {
  document.body.dataset.screen = 'menu';
  $('#run').hidden = true;
  game = null;
  setText('#best', best ? format(best) : '--:--.--');
}
function resume() {
  document.activeElement.blur();
  previous = performance.now();
  frame = requestAnimationFrame(loop);
}
function beginStage() {
  $('#stage').innerHTML = two(game.index + 1) + '<b>' + game.level.name + '</b>';
  render();
  sound('start');
  resume();
}
function start() {
  game = new Escape(sound);
  document.body.dataset.screen = 'game';
  $('#run').hidden = false;
  beginStage();
}
function pause() {
  if (!game || dialog.open || game.status !== 'playing') return;
  panel(
    'PAUSED',
    '일시 정지',
    '<p>' + game.level.tip + '</p>' + '<button id="pause-sound"></button>',
    '계속하기',
    resume,
    true,
  );
  const button = $('#pause-sound');
  const label = () => (button.textContent = enabled ? '소리 끄기' : '소리 켜기');
  button.onclick = () => {
    toggleAudio();
    label();
  };
  label();
}
function finish() {
  if (game.status === 'clear') {
    const next = blocks[game.index + 1];
    const tip =
      game.index === 0
        ? '양쪽 단말기에서 커서가 초록 칸에 올 때 <b>' +
          (touch() ? '행동 버튼' : 'E 키') +
          '</b>을 누르세요. 실패하면 경비가 쫓아옵니다.'
        : '오른쪽 위의 열쇠를 얻고 정문으로 탈출하세요. 탐조등에 오래 머물면 즉시 붙잡힙니다.';
    panel(
      'STAGE ' + two(game.index + 1) + ' CLEAR',
      game.level.name + ' 통과',
      row('누적 시간', format(game.time)) + row('보너스 별', game.stars + ' / 3') + '<p>' + tip + '</p>',
      next.name + ' 진입',
      () => {
        game.load(game.index + 1);
        beginStage();
      },
      true,
    );
    return;
  }
  const won = game.status === 'won';
  if (won) {
    const collected = (1 << game.stars) - 1;
    const previous = Number(ArcadeStorage.getItem('arcade_stars_prison-life'));
    ArcadeStorage.setItem('arcade_stars_prison-life', previous | collected);
  }
  const record = won && (!best || game.time < best);
  if (record) {
    best = game.time;
    ArcadeStorage.setItem(bestKey, best);
  }
  const rank =
    game.stars === 3 && !game.catches && !game.alarms
      ? 'S'
      : !game.catches
        ? 'A'
        : game.catches === 1
          ? 'B'
          : 'C';
  panel(
    won ? (record ? 'NEW RECORD' : 'ESCAPED') : 'GAME OVER',
    won ? '탈옥 성공!　' + rank + '등급' : '탈옥 실패',
    row(won ? '탈출 시간' : '도달 구역', won ? format(game.time) : game.level.name) +
      row('보너스 별', game.stars + ' / 3') +
      row('발각 / 체포', game.alarms + ' / ' + game.catches) +
      (won
        ? row('최고 기록', format(best))
        : '<p>경비와 닿으면 붙잡힙니다.<br>사물함에 숨거나 대시로 거리를 벌리세요.</p>'),
    '다시 도전',
    start,
    true,
  );
}

$('#start').onclick = start;
$('#pause').onclick = pause;
$('#help').onclick = () => {
  sound('click');
  const controls = touch()
    ? [
        ['이동', '왼쪽 스틱'],
        ['대시', '대시 버튼'],
        ['숨기 / 나오기 / 전원 차단', '행동'],
      ]
    : [
        ['이동', 'WASD / 방향키'],
        ['대시', 'Shift'],
        ['숨기 / 나오기 / 전원 차단', 'E / Space'],
        ['일시 정지', 'Esc / P'],
      ];
  panel(
    'HOW TO PLAY',
    '게임 방법',
    '<p>키카드 두 장을 모아 수감동을 나가고<br>통제실과 운동장을 지나 탈옥하세요.</p>' +
      controls.map((r) => row(...r)).join('') +
      '<p>노란 시야에 머물면 경비가 쫓아옵니다.<br>파란 사물함에 숨어 추격을 피하세요.<br>세 번 붙잡히면 도전이 끝납니다.</p>' +
      '<p><b>★ S등급</b>　발각과 체포 없이 별 3개 수집</p>',
    '확인',
    () => sound('click'),
    false,
  );
};
menu();
