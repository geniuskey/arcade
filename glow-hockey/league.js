'use strict';
// The ten rivals of the underground league, their tables and what they say.
(() => {
  const L = 384,
    W = 200;
  // Things are given for the left half and turned about the middle for the right one.
  const twin = (list) => [...list, ...list.map((o) => ({ ...o, x: L - o.x - (o.w || 0), y: W - o.y - (o.h || 0) }))];
  const wall = twin([0, 1, 2, 3].map((i) => ({ x: 34, y: 56 + i * 22.5, w: 8, h: 20.5 })));

  const tables = {
    plain: {},
    pins: { bumpers: twin([{ x: 142, y: 42, r: 11 }, { x: 166, y: 134, r: 11 }]) },
    ice: { zones: [{ kind: 'ice', x: 96, y: 0, w: 192, h: 62 }, { kind: 'ice', x: 96, y: 138, w: 192, h: 62 }] },
    gate: { slide: { reach: 40, rate: 1.25 } },
    dark: { dark: true },
    snail: { zones: twin([{ kind: 'slow', x: 92, y: 20, w: 70, h: 62 }]), bricks: wall },
    twins: { pucks: 2 },
    door: { gates: [[{ x: 150, y: 26 }, { x: 234, y: 174 }], [{ x: 150, y: 174 }, { x: 234, y: 26 }]], bumpers: [{ x: 192, y: 100, r: 13 }] },
    comet: { wells: [{ x: 192, y: 100, r: 78, pull: 900 }], slide: { reach: 24, rate: 0.9 } },
  };

  const rivals = [
    {
      id: 'mochi', name: '모찌', place: '첫 번째 불빛 · 떡집 골목', tone: '#ff8fc0', s: -0.12, to: 5, shot: 'curve', mallet: 'blue', table: tables.plain, song: 'soft',
      trait: '아무것도 없는 판',
      style: { strike: (v) => v * 0.85 },
      hello: '어, 새 얼굴이다! 저도 배운 지 얼마 안 됐어요. 살살… 아니, 열심히 할게요!',
      lose: '으아, 말랑해졌어요. 불빛은 가져가세요. 골목이 환해지면 저도 좋거든요.',
      win: '이겼다! 어, 울지 마세요. 한 판 더 할까요?',
      respect: '제 샷을 되받아치다니! 그거 어떻게 하는 거예요?',
      gift: null,
    },
    {
      id: 'pin', name: '용팔 영감', place: '두 번째 불빛 · 오락실 거리', tone: '#ffb347', s: 0.1, to: 5, shot: 'curve', mallet: 'blue', table: tables.pins, song: 'bounce',
      trait: '범퍼에 맞은 퍽은 빨라집니다',
      style: { bank: 0.75 },
      hello: '똑바로 치는 건 재미없지. 벽이랑 범퍼도 내 편이거든. 어디 읽어 보게나.',
      lose: '허허, 벽을 나보다 잘 쓰는구먼. 이 깃털 말렛은 자네가 쓰게.',
      win: '각도를 봐야지, 각도를. 다시 오게.',
      respect: '내 샷을 뺏어? 옛날에 딱 한 사람, 그러는 걸 봤지.',
      gift: { mallet: 'feather' },
    },
    {
      id: 'pengu', name: '빙글', place: '세 번째 불빛 · 얼음 창고', tone: '#7fe3ff', s: 0.24, to: 5, shot: 'heavy', mallet: 'feather', table: tables.ice, song: 'quick',
      trait: '얼음 위에서 퍽이 점점 빨라집니다',
      style: { speed: (v) => v * 1.2, forward: 0.75, charge: (v) => v * 0.8 },
      hello: '미끄러우니까 조심해. 나는 넘어져도 안 아파. 너는 아플걸?',
      lose: '어라, 내가 미끄러졌네. 좋아, 갈래 샷 치는 법을 알려 줄게.',
      win: '얼음에서는 가장자리를 막아야지. 가운데만 보면 늦어.',
      respect: '와, 되받는 소리 시원하다! 한 번 더 해 봐!',
      gift: { shot: 'split' },
    },
    {
      id: 'gate', name: '철문 장군', place: '네 번째 불빛 · 남쪽 성문', tone: '#ff6a5a', s: 0.36, to: 7, boss: true, shot: 'heavy', mallet: 'wide', table: tables.gate, song: 'boss',
      trait: '양쪽 골대가 움직입니다',
      style: { strike: (v) => v * 1.15, speed: (v) => v * 0.92, home: 30 },
      hello: '이 문은 삼 년 동안 열린 적이 없다. 골대가 움직이는 것은 네 사정이다. 와라.',
      lose: '…열렸군. 문은 언젠가 열리려고 있는 것이다. 무쇠 말렛을 받아라.',
      win: '문은 닫혀 있다. 무거운 샷은 몸으로 막지 말고 닿는 순간에 눌러라.',
      respect: '내 무쇠를 되돌려 보냈다. 기억해 두겠다.',
      gift: { mallet: 'iron' },
    },
    {
      id: 'luna', name: '루나', place: '다섯 번째 불빛 · 꺼진 정원', tone: '#c79bff', s: 0.46, to: 5, shot: 'ghost', mallet: 'glass', table: tables.dark, song: 'night',
      trait: '퍽과 말렛 둘레만 보입니다',
      style: { charge: (v) => v * 1.3, err: (v) => v * 0.65, lapse: (v) => v * 0.5 }, // at home in the dark
      hello: '불을 끄면 소리가 잘 들려요. 퍽이 벽에 닿는 소리, 당신이 숨을 참는 소리도요.',
      lose: '눈부셔라… 그래도 싫지 않네요. 유령 샷은 이제 당신 거예요.',
      win: '눈으로만 따라오면 늦어요. 벽에 닿는 소리를 들어 보세요.',
      respect: '보이지 않는 걸 잡았네요. 어떻게 알았어요?',
      gift: { shot: 'ghost' },
    },
    {
      id: 'snail', name: '끈끈 여사', place: '여섯 번째 불빛 · 온실 시장', tone: '#a5e65a', s: 0.54, to: 5, shot: 'curve', mallet: 'wide', table: tables.snail, song: 'bounce',
      trait: '끈끈한 바닥 · 골 앞 벽은 부서집니다',
      style: { charge: (v) => v * 1.25, home: 54, forward: 0.3 },
      hello: '어머, 뭐가 그리 급하담. 벽부터 천천히 허물어 보렴. 난 시간이 많단다.',
      lose: '어머나, 벽을 다 헐었네. 접시 말렛은 선물이야. 장 볼 때도 쓴단다.',
      win: '벽은 내가 골을 먹어야 다시 선단다. 하나씩 깨 두렴.',
      respect: '내 것을 가로채다니, 버릇이 없네. 마음에 들어.',
      gift: { mallet: 'wide' },
    },
    {
      id: 'hop', name: '깡과 총', place: '일곱 번째 불빛 · 달맞이 언덕', tone: '#ff9ae0', s: 0.55, to: 7, shot: 'split', mallet: 'feather', table: tables.twins, song: 'quick',
      trait: '퍽이 두 개입니다',
      style: { speed: (v) => v * 1.12, lapse: (v) => v * 1.6 },
      hello: '우리는 둘이니까 퍽도 둘! 하나는 깡이 보고, 하나는 총이 보고. 너는 눈이 몇 개야?',
      lose: '둘이서 졌어. 그럼 반씩만 진 거다? 유리 말렛은 네가 가져.',
      win: '하나를 붙잡아 두면 나머지 하나만 보면 되는데! 앗, 말해 버렸다.',
      respect: '셋 중에 진짜를 골랐어! 깡, 봤어? 총, 봤어!',
      gift: { mallet: 'glass' },
    },
    {
      id: 'octo', name: '문 박사', place: '여덟 번째 불빛 · 지하 연구소', tone: '#ff5fa8', s: 0.66, to: 7, boss: true, shot: 'curve', mallet: 'star', table: tables.door, song: 'boss',
      trait: '문으로 들어간 퍽은 짝이 되는 문으로 나옵니다',
      style: { steal: (v) => Math.min(0.8, v * 1.35) },
      hello: '나는 문을 여덟 개 만들었네. 다리도 여덟 개지. 우연일까? 연구 중일세. 자네 샷은 내가 뺏겠네.',
      lose: '흥미로운 결과군. 별 말렛을 가져가게. 제로에게는 그게 필요할 걸세.',
      win: '색이 든 샷을 함부로 보내면 돌려받는 법. 내가 다른 데를 볼 때 치게.',
      respect: '뺏은 것을 다시 뺏다니. 이건 논문감이야.',
      gift: { mallet: 'star' },
    },
    {
      id: 'comet', name: '유성', place: '아홉 번째 불빛 · 천문대', tone: '#ffd94a', s: 0.74, to: 7, shot: 'heavy', mallet: 'iron', table: tables.comet, song: 'race',
      trait: '가운데가 퍽을 끌어당깁니다',
      style: { strike: (v) => v * 1.12, forward: 0.95, home: 44, lapse: (v) => v * 1.5 },
      hello: '제로랑 붙기 전에 나부터. 나는 막지 않아, 먼저 치지. 눈 깜빡이면 끝이야.',
      lose: '하, 내가 느린 날도 있네. 가. 제로는 웃지도 화내지도 않아. 그게 제일 무서워.',
      win: '앞으로 나온 만큼 뒤가 비어. 나도 알아. 그런데 네가 못 노렸잖아.',
      respect: '…방금 그거, 제로가 쓰는 기술인데.',
      gift: null,
    },
    {
      id: 'zero', name: '제로', place: '마지막 불빛 · 도시의 심장', tone: '#ff3d9a', s: 0.8, to: 7, boss: true, shot: 'ghost', mallet: 'star', table: tables.plain, song: 'zero',
      trait: '골을 내줄 때마다 판을 바꿉니다',
      phases: [
        { at: 0, name: '', table: { slide: { reach: 34, rate: 1.4 } } },
        { at: 3, name: '문을 열고 불을 끈다', table: { dark: true, gates: tables.door.gates } },
        { at: 5, name: '모든 것을 건다', table: { pucks: 2, wells: [{ x: 192, y: 100, r: 66, pull: 700 }], slide: { reach: 30, rate: 1 } } },
      ],
      hello: '도전자 확인. 승률 계산 중. 불빛 아홉 개를 되찾은 도전자는 처음이다. 시작한다.',
      lose: '패배. 기록에 없는 결과. 불빛을 모두 돌려준다.',
      win: '예상한 결과. 그러나… 다시 와도 된다.',
      respect: '그 되받아치기. 기록에 있다. 이름: 할머니.',
      gift: null,
    },
  ];
  const api = { rivals, tables };
  if (typeof module !== 'undefined') module.exports = api;
  else window.HockeyLeague = api;
})();
