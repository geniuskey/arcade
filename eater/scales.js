'use strict';
// Six scales of one universe. The hole starts every scale 10 units wide; what filled the last one is now a speck.
(() => {
  // sky: picture and how far its colours are turned
  // fields: [kind, element or 0 for any, count, smallest, largest, shape …]
  //   shape: 'ring', inner, outer  |  'at', x, y, spread  |  'arc', radius, from, to (in turns)
  const scales = [
    {
      name: '버려진 궤도', sky: ['earth', 0], sizes: ['구슬', '사과', '축구공', '자동차'], start: [0, 0], flow: 0.035, boss: 'broom',
      hunt: { from: 19, every: 15, most: 3, kinds: ['net'] },
      homes: [[-560, -430, '온실 정거장'], [610, 390, '등대 캡슐']],
      fields: [
        ['dust', 0, 34, 2.1, 3.2, 'at', 0, 0, 150], ['dust', 0, 271, 2.1, 3.6, 'ring', 130, 830], ['chip', 'ice', 84, 3, 5, 'ring', 100, 680],
        ['bolt', 'iron', 84, 3, 5, 'ring', 120, 780], ['tank', 'fire', 54, 5, 8, 'ring', 210, 910], ['sat', 'iron', 64, 7, 11, 'ring', 260, 990],
        ['rock', 0, 31, 9, 16, 'ring', 390, 1070], ['module', 'iron', 15, 18, 26, 'ring', 470, 1010],
        ['chip', 'ice', 14, 3, 6, 'at', 490, -390, 90], ['tank', 'fire', 12, 5, 8, 'at', -490, 430, 90],
      ],
    },
    {
      name: '소행성 골목', sky: ['galaxy', 0], sizes: ['집', '운동장', '산', '섬'], start: [0, 0], flow: 0, boss: 'gulp',
      hunt: { from: 22, every: 17, most: 4, kinds: ['gun', 'net'] },
      homes: [[0, -730, '이끼 마을'], [730, 320, '광부들의 집']],
      fields: [
        ['dust', 0, 40, 2.1, 3.4, 'at', 0, 0, 170], ['dust', 0, 197, 2.3, 3.6, 'ring', 160, 910], ['chip', 'ice', 99, 3, 6, 'ring', 80, 340], ['rock', 'iron', 59, 4, 8, 'ring', 80, 350],
        // Walls to cut through; the good things are behind them
        ['rock', 'iron', 17, 28, 36, 'arc', 430, 0.04, 0.42], ['rock', 'ice', 17, 28, 36, 'arc', 430, 0.54, 0.92],
        ['rock', 'fire', 16, 32, 42, 'arc', 780, 0.3, 0.62], ['rock', 'ice', 16, 32, 42, 'arc', 780, 0.8, 1.1],
        ['rock', 'fire', 84, 6, 13, 'ring', 510, 730], ['chip', 'ice', 59, 5, 9, 'ring', 510, 730], ['module', 'iron', 12, 14, 20, 'ring', 520, 1070],
        ['rock', 0, 44, 9, 19, 'ring', 830, 1120],
      ],
    },
    {
      name: '작은 행성들', sky: ['galaxy', -65], sizes: ['제주도', '달', '지구', '목성'], start: [0, 830], flow: 0.045, boss: 'fort',
      hunt: { from: 16, every: 14, most: 5, kinds: ['net', 'gun', 'mine'] },
      homes: [[-550, 210, '푸른 물방울'], [430, -560, '두 달의 나라']],
      sun: 62,
      fields: [
        ['dust', 0, 36, 2.1, 3.4, 'at', 0, 830, 150], ['dust', 0, 222, 2.3, 3.8, 'ring', 230, 1090], ['rock', 0, 148, 3, 7, 'ring', 620, 1040],
        ['moon', 'ice', 59, 6, 10, 'ring', 340, 1010], ['moon', 'iron', 49, 6, 11, 'ring', 340, 1010], ['planet', 'fire', 15, 11, 19, 'ring', 230, 680],
        ['planet', 'ice', 17, 12, 21, 'ring', 550, 1040], ['planet', 'iron', 12, 14, 22, 'ring', 420, 990], ['gas', 'fire', 8, 30, 40, 'ring', 550, 990],
      ],
    },
    {
      name: '별의 요람', sky: ['galaxy', 35], sizes: ['태양', '큰 별', '지구 궤도', '태양계'], start: [0, 0], flow: 0.02, boss: 'keeper', beat: 1.2,
      hunt: { from: 24, every: 18, most: 4, kinds: ['gun', 'mine'] },
      homes: [[-730, 80, '붉은 별의 아이들'], [550, 550, '고리 도시']],
      rival: { at: [680, -550], who: 'grump', R: 20, from: 20 },
      fields: [
        ['dust', 'light', 40, 2.1, 3.4, 'at', 0, 0, 170], ['dust', 0, 246, 2.3, 3.8, 'ring', 160, 1070], ['planet', 0, 123, 3, 7, 'ring', 90, 1010],
        ['star', 'fire', 64, 8, 13, 'ring', 290, 1070], ['star', 'light', 27, 12, 19, 'ring', 430, 1090], ['star', 'fire', 10, 30, 38, 'ring', 560, 1040],
        ['cloud', 'light', 44, 8, 15, 'ring', 260, 1040], ['pulsar', 'iron', 1, 11, 11, 'at', -390, -340, 5], ['pulsar', 'iron', 1, 11, 11, 'at', 430, 80, 5], ['pulsar', 'iron', 1, 12, 12, 'at', -180, 650, 5],
      ],
    },
    {
      name: '마지막 별의 시계', sky: ['galaxy', 85], sizes: ['혜성 구름', '성운', '별자리', '별무리'], start: [0, 860], flow: 0.03, boss: 'white', clock: 21,
      hunt: { from: 20, every: 15, most: 5, kinds: ['net', 'gun', 'mine'] },
      homes: [[-680, 430, '긴 방주'], [700, -310, '마지막 등불']],
      sun: 74,
      fields: [
        ['dust', 0, 40, 2.1, 3.4, 'at', 0, 860, 150], ['dust', 'light', 222, 2.3, 3.8, 'ring', 260, 1120], ['planet', 'ice', 113, 3, 7, 'ring', 340, 1090],
        ['star', 'fire', 59, 6, 12, 'ring', 310, 1070], ['cloud', 'ice', 37, 9, 17, 'ring', 340, 1070], ['cloud', 'light', 31, 10, 19, 'ring', 340, 1070],
        // Shelter from the star
        ['rock', 'iron', 20, 24, 32, 'ring', 390, 600], ['rock', 'iron', 20, 26, 36, 'ring', 730, 1040],
      ],
    },
    {
      name: '은하의 심장', sky: ['galaxy', -25], sizes: ['은하의 팔', '작은 은하', '은하', '은하단'], start: [0, 910], flow: 0.075, spiral: 6, boss: 'first',
      hunt: { from: 24, every: 20, most: 4, kinds: ['gun', 'mine'] },
      homes: [],
      fields: [
        ['dust', 'light', 46, 2.1, 3.4, 'at', 0, 910, 150], ['dust', 'light', 296, 2.3, 4, 'ring', 260, 1120], ['star', 'fire', 109, 4, 8, 'ring', 310, 1120],
        ['cluster', 'light', 51, 8, 15, 'ring', 340, 1120], ['cloud', 'fire', 34, 9, 17, 'ring', 340, 1090], ['cloud', 'ice', 31, 9, 17, 'ring', 340, 1090],
        ['galaxy', 'light', 27, 17, 27, 'ring', 430, 1090], ['galaxy', 'ice', 12, 28, 38, 'ring', 620, 1070], ['pulsar', 'iron', 1, 12, 12, 'at', 730, 130, 5], ['pulsar', 'iron', 1, 12, 12, 'at', -730, -130, 5],
      ],
      beat: 1.1,
    },
  ];

  // What a scale's meals can turn into. need: the elements it grows from.
  const traits = {
    ice: { name: '서리 고리', need: ['ice'], max: 3, text: '가까이 온 사냥꾼과 탄이 느려집니다' },
    iron: { name: '무거운 심장', need: ['iron'], max: 3, text: '중력이 더 멀리까지 닿습니다' },
    fire: { name: '타는 제트', need: ['fire'], max: 3, text: '제트가 더 길고 뜨거워집니다' },
    light: { name: '별빛 껍질', need: ['light'], max: 3, text: '안정도가 한 칸 늘고 빨리 회복합니다' },
    moons: { name: '쇠얼음 달', need: ['ice', 'iron'], max: 1, text: '달 두 개가 돌며 사냥꾼을 부숩니다' },
    steam: { name: '증기 폭발', need: ['ice', 'fire'], max: 1, text: '제트로 자른 것이 터져 둘레를 부숩니다' },
    melt: { name: '쇳물 원반', need: ['iron', 'fire'], max: 1, text: '원반이 닿는 것을 두 배로 갈아 냅니다' },
    slow: { name: '늘어진 시간', need: ['ice', 'light'], max: 1, text: '다치면 잠시 둘레의 시간이 느려집니다' },
    magnet: { name: '빛의 그물', need: ['iron', 'light'], max: 1, text: '날아오는 탄을 4초마다 하나 삼킵니다' },
    nova: { name: '초신성 심지', need: ['fire', 'light'], max: 1, text: '원반이 가득 차면 불꽃 고리가 퍼집니다' },
  };
  const api = { scales, traits, ELEMENTS: ['ice', 'iron', 'fire', 'light'] };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Scales = api;
})();
