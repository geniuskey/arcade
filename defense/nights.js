'use strict';
// What falls on which night, and what there is to choose in the morning.
(() => {
  // Waves: [seconds to arrive, { kind: count }]. Rocks end in their size: rock1, magma2 …
  const chapters = [
    { name: '달의 밤', sky: 'moon' },
    { name: '고리의 밤', sky: 'ring' },
    { name: '구멍 난 밤', sky: 'gate' },
    { name: '혜성의 밤', sky: 'comet' },
  ];
  const nights = [
    { name: '첫 유성우', waves: [[14, { rock1: 6 }], [20, { rock1: 7, rock2: 3 }]] },
    { name: '약탈선의 그림자', waves: [[20, { rock1: 7, rock2: 4, scout: 2 }], [24, { rock1: 8, rock2: 5, scout: 3 }]] },
    { name: '두더지 채굴선', boss: 'mole', waves: [[18, { rock1: 7, rock2: 4, scout: 2 }]] },
    { name: '얼음과 불', waves: [[20, { rock2: 5, magma1: 7, scout: 1 }], [24, { ice2: 4, magma2: 6, rock1: 6, hauler: 1 }]] },
    { name: '들러붙는 것들', waves: [[22, { leech: 6, magma2: 5, rock1: 6 }], [26, { leech: 6, magma2: 6, ice2: 4, hauler: 2 }]] },
    { name: '얼음 성채', boss: 'fort', waves: [[20, { magma2: 6, rock2: 5, leech: 4, scout: 2 }]] },
    { name: '두 개의 문', waves: [[24, { metal2: 6, magma1: 7, guard: 2 }], [26, { metal2: 7, magma2: 6, leech: 4, scout: 3 }]] },
    { name: '강철 비', waves: [[24, { metal2: 8, ice1: 7, bomber: 2 }], [28, { metal3: 3, metal1: 7, magma2: 6, guard: 2, hauler: 1 }]] },
    { name: '쌍둥이 문지기', boss: 'twins', waves: [[22, { metal2: 7, ice2: 6, bomber: 3 }]] },
    { name: '수정 소나기', waves: [[26, { crystal2: 7, magma2: 7, scout: 3 }], [28, { crystal2: 7, metal2: 6, ice2: 4, bomber: 3, guard: 2 }]] },
    { name: '가장 긴 밤', waves: [[26, { crystal1: 9, rock3: 4, hauler: 2, leech: 5 }], [28, { magma3: 4, metal2: 7, crystal2: 6, guard: 2, scout: 3 }], [28, { ice2: 6, magma2: 6, metal2: 6, crystal2: 6, bomber: 3 }]] },
    { name: '혜성 여왕', boss: 'queen', waves: [[22, { crystal2: 6, magma2: 7, metal2: 5, guard: 2 }]] },
  ];
  const upgrades = {
    reach: { name: '긴 줄', text: '더 멀리 있는 운석도 붙잡습니다.', max: 2 },
    arm: { name: '힘센 팔', text: '던지는 속도가 25% 빨라집니다.', max: 3 },
    twin: { name: '두 갈래 줄', text: '운석을 하나 더 붙잡아 한꺼번에 던집니다.', max: 2 },
    engine: { name: '빠른 위성', text: '위성이 궤도를 더 빨리 돕니다.', max: 2 },
    panel: { name: '두꺼운 방어막', text: '방어막 조각이 한 번 더 버팁니다.', max: 2 },
    regen: { name: '스스로 고치기', text: '깨진 방어막이 시간이 지나면 되살아납니다.', max: 2 },
    split: { name: '쪼개는 별', text: '던진 운석이 부서질 때 파편이 더 나옵니다.', max: 2 },
    blast: { name: '큰 반응', text: '원소가 만났을 때 일어나는 반응이 커집니다.', max: 2 },
    ember: { name: '불씨 줄', text: '평범한 돌을 붙잡으면 용암이 됩니다.', max: 1 },
    pulse: { name: '빠른 중력파', text: '중력파가 더 빨리 모이고 더 멀리 밀어냅니다.', max: 2 },
    seek: { name: '끌리는 별', text: '던진 운석이 목표 쪽으로 더 휩니다.', max: 2 },
    trade: { name: '별돌 상인', text: '별돌을 절반 더 얻습니다.', max: 1 },
    tower: { name: '요격 탑', text: '중앙 탑이 다가오는 것을 스스로 쏩니다.', max: 2 },
  };
  const api = { chapters, nights, upgrades };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Nights = api;
})();
