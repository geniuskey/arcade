'use strict';
// The people, the beaches and what is said along the way.
(() => {
  // Looks: hair style, colours and one thing they wear. Used by art.js for both the sprite and the portrait.
  const look = (style, hair, skin, eye, item = '') => ({ style, hair, skin, eye, item });
  const people = {
    dahong: { name: '다홍', look: look('pony', '#8a3b24', '#f4b98a', '#6a3a1c', 'ribbon'), jump: 1.05 },
    bori: { name: '보리', look: look('bob', '#d9a441', '#ffd7b0', '#3c7a4a', 'pin'), touch: 1.15, about: '손끝이 고와서 토스가 정확합니다' },
    dodam: { name: '도담', look: look('crop', '#2c2a3a', '#c98a5c', '#3a2a20', 'band'), speed: 0.93, jump: 1.08, reach: 3, block: 1, about: '키가 크고 네트 앞이 든든합니다' },
    yeoul: { name: '여울', look: look('braid', '#24707c', '#f4c49c', '#24606c', 'flower'), speed: 1.16, reach: 2, about: '발이 빨라 웬만한 공은 살려 냅니다' },
    maru: { name: '마루', look: look('spike', '#c4482c', '#d99a68', '#5a2a1a', 'plaster'), power: 1.14, jump: 1.04, touch: 0.9, about: '때리면 모래가 파입니다' },
  };
  const foe = (name, l, more = {}) => ({ name, look: l, ...more });

  // Every ribbon has its own condition; "done" looks at our side's tally after a win.
  const beaches = [
    {
      name: '조개 해변', scene: 'day', rule: '', level: 0.08, song: 0, colors: ['#3f7fd0', '#ffffff'], team: '소라 남매',
      players: [foe('소라', look('buns', '#6a4a9a', '#ffd7b0', '#5a3a8a', 'pin')), foe('고둥', look('bowl', '#4a3424', '#f0bc90', '#3a2a20', 'band'))],
      say: '우리도 오늘 처음 나왔어! 살살 하는 거 없기야.',
      after: '졌지만 재밌었어. 다음 해변은 바람이 세니까 머리끈 꽉 묶어!',
      lesson: '공이 <b>손에 닿는 순간</b> 누르세요. 받고, 올리고, 때리면 됩니다.',
      ribbon: ['딱 맞춘 터치 8번', (s) => s.perfect >= 8],
    },
    {
      name: '바람 언덕', scene: 'wind', rule: 'gust', level: 0.2, song: 0, colors: ['#2f9c8c', '#f4ffe0'], team: '연날리기 부부', trick: 'float', style: { jumpServe: 0.1 },
      players: [foe('높새', look('swept', '#e8e4d8', '#f0bc90', '#2a6a5a', 'scarf')), foe('마파', look('long', '#5a3a2c', '#ffd7b0', '#2a5a4a', 'scarf'))],
      say: '바람은 편을 안 들어요. 다만 우리는 얘를 십 년 봤죠.',
      after: '깃발을 읽을 줄 아네요. 연 하나 들고 가세요.',
      lesson: '<b>돌풍</b>이 공을 밀어냅니다. 네트 위 깃발이 먼저 돌아섭니다. 상대 서브는 흔들리며 옵니다.',
      ribbon: ['서브로 바로 득점 1번', (s) => s.ace >= 1],
    },
    {
      name: '소나기 해변', scene: 'rain', rule: 'wet', level: 0.32, song: 1, colors: ['#e0b02c', '#4a4a5a'], team: '노란 장화',
      players: [foe('장마', look('crop', '#38405a', '#e8b088', '#3a4a6a', 'hood')), foe('우비', look('bob', '#7a4a34', '#ffd7b0', '#5a3a2a', 'hood'))], style: { tip: 0.25, sharp: 0.4 },
      say: '젖은 모래에서는 다들 발이 느려져. 짧게 떨어뜨리면… 끝이지.',
      after: '그 공을 몸을 던져 살린다고? 감기 조심해.',
      lesson: '<b>물웅덩이</b> 위에서는 느려지고 덜 뜁니다. 상대는 짧은 공을 좋아합니다. 공이 멀면 눌러서 <b>몸을 던지세요</b>.',
      ribbon: ['몸을 던져 2번 살리기', (s) => s.dive >= 2], gift: 'dodam',
    },
    {
      name: '게 마을', scene: 'dusk', rule: 'crabs', level: 0.3, song: 1, colors: ['#d8622c', '#ffe0b0'], team: '집게 형제', trick: 'wall',
      players: [foe('왕집게', look('bald', '#3a2a24', '#c98a5c', '#2a1a14', 'mustache'), { reach: 4, jump: 1.05, speed: 0.9, block: 1 }), foe('작은집게', look('bowl', '#3a2a24', '#c98a5c', '#2a1a14', 'mustache'), { speed: 1.05 })],
      say: '이 네트 위로는 갈매기도 못 지나간다.',
      after: '벽에도 문이 있었군. 게들이 너희를 좋아한다.',
      lesson: '공이 <b>게</b> 위로 떨어지면 다시 튀어 오릅니다. 상대는 벽처럼 막습니다. 위를 누르고 때리면 벽을 <b>살짝 넘깁니다</b>.',
      ribbon: ['블로킹 득점 1번', (s) => s.block >= 1],
    },
    {
      name: '밀물 해변', scene: 'day', rule: 'tide', level: 0.46, song: 1, colors: ['#1f4fa0', '#7fe0ff'], team: '갯바위 잠수부', trick: 'dive',
      players: [foe('미역', look('long', '#1c5a48', '#d99a68', '#1c4a3c', 'goggles'), { speed: 1.08, reach: 3 }), foe('다시마', look('swept', '#2c4a38', '#c98a5c', '#1c3a2c', 'goggles'), { speed: 1.05, reach: 3 })],
      say: '물이 차면 코트가 줄어들어. 우리는 물속이 더 편하고.',
      after: '숨 한 번 안 쉬고 싸웠네. 여울이가 너희랑 가고 싶다던데?',
      lesson: '점수가 날 때마다 <b>밀물</b>이 들고 나며 코트 길이가 바뀝니다. 줄 밖으로 갈 공은 그냥 두세요.',
      ribbon: ['둘이 하나 공격으로 2점', (s) => s.combo >= 2], gift: 'yeoul',
    },
    {
      name: '물놀이 축제', scene: 'fair', rule: 'beachball', level: 0.55, song: 2, colors: ['#c43c9c', '#fff07a'], team: '알록달록 광대', style: { tip: 0.4, quick: 0.3, pipe: 0.25 },
      players: [foe('방울', look('curly', '#e85a9c', '#ffd7b0', '#a03a7a', 'nose'), { touch: 1.2, speed: 1.08, power: 1.1, reach: 3 }), foe('딸랑', look('curly', '#3aa8d8', '#ffd7b0', '#2a6a9a', 'nose'), { touch: 1.2, speed: 1.06, power: 1.08, jump: 1.1, block: 1 })],
      say: '세게 칠까, 살살 놓을까? 맞혀 보세요!',
      after: '속은 건 우리였네요. 축제 끝까지 놀다 가요!',
      lesson: '한 점마다 가벼운 <b>비치볼</b>로 바뀝니다. 천천히 떨어지니 서두르지 마세요. 상대는 때리는 척 살짝 놓습니다.',
      ribbon: ['살짝 넘기기로 2점', (s) => s.tip >= 2],
    },
    {
      name: '달빛 해변', scene: 'moon', rule: 'moon', level: 0.54, song: 3, colors: ['#8a7ad8', '#fff6d8'], team: '달토끼', trick: 'rhythm', style: { quick: 0.35, pipe: 0.3 },
      players: [foe('옥토', look('long', '#f0ecff', '#ffe4cc', '#a03a5a', 'ears'), { jump: 1.12 }), foe('방아', look('bob', '#d8d0f4', '#ffe4cc', '#a03a5a', 'ears'), { jump: 1.08, touch: 1.15 })],
      say: '오늘 밤은 몸이 가볍죠? 달이 가까워서 그래요.',
      after: '둘의 박자가 달까지 들렸어요. 마지막 해변으로 가 보세요.',
      lesson: '달이 가까워 공도 사람도 <b>천천히 떨어집니다</b>. 상대는 박자를 빨리 쌓습니다.',
      ribbon: ['네트를 8번 넘나드는 랠리', (s) => s.long >= 8], gift: 'maru',
    },
    {
      name: '큰물결 경기장', scene: 'stadium', rule: 'fickle', level: 0.74, song: 4, colors: ['#2050c8', '#ffffff'], team: '파랑과 너울', trick: 'rhythm', style: { jumpServe: 0.95, quick: 0.25, pipe: 0.2 },
      players: [foe('파랑', look('spike', '#4a2e20', '#e8a878', '#4a2a1a', 'band'), { power: 1.08, jump: 1.08 }), foe('너울', look('pony', '#1c2a5a', '#f4c49c', '#2a4a9a', 'visor'), { speed: 1.05, touch: 1.15 })],
      say: '여기까지 온 팀은 많았어. 돌아갈 때 웃은 팀은 없었고.',
      after: '…웃는 거, 나도 해 볼까. 올여름은 너희 거야.',
      lesson: '날씨가 <b>세 점마다</b> 바뀝니다. 바람, 소나기, 밀물. 지금까지 배운 것을 모두 꺼내세요.',
      ribbon: ['3점 차 이상으로 이기기', (s) => s.margin >= 3],
    },
    {
      name: '노을 진 빙수 가게 앞', scene: 'sunset', rule: '', level: 0.98, song: 5, colors: ['#7a2c4a', '#ffd84f'], team: '빙수 할머니들', style: { jumpServe: 0.3, quick: 0.3, pipe: 0.25 },
      players: [foe('단팥', look('perm', '#d8d4dc', '#f0bc90', '#5a3a2a', 'glasses'), { touch: 1.4, block: 1, speed: 1.08, reach: 2 }), foe('연유', look('bun', '#f0ecf0', '#ffd7b0', '#5a3a2a', 'glasses'), { touch: 1.4, reach: 3, speed: 1.08, jump: 1.05 })],
      say: '리본 여덟 개를 다 모은 팀은 사십 년 만이구나. 첫 여름 우승팀이 누구였는지 아니?',
      after: '빙수 두 그릇 내주마. 팥은 많이, 이야기는 더 많이.',
      lesson: '해변마다 빙수를 갈던 두 분이 <b>첫 여름의 우승팀</b>입니다. 힘은 세지 않지만 공이 갈 곳을 이미 알고 있습니다.',
      ribbon: null,
    },
  ];
  const drills = [
    { id: 'power', name: '모래주머니', text: '스파이크와 서브가 더 빨라집니다', step: 0.045 },
    { id: 'jump', name: '계단 뛰기', text: '더 높이 뜁니다', step: 0.055 },
    { id: 'speed', name: '물가 달리기', text: '모래 위에서 발이 빨라집니다', step: 0.045 },
    { id: 'touch', name: '벽 치기', text: '빗맞아도 공이 덜 튑니다', step: 0.13 },
  ];
  const order = ['bori', 'dodam', 'yeoul', 'maru'];
  // How hard the other side plays, by the setting on the first screen
  const strength = (mode, level) => (mode === 'easy' ? level * 0.72 - 0.06 : mode === 'hard' ? 0.16 + level * 0.86 : level);

  // The two teams of one story match
  function pairing(index, { mode = 'normal', mate = 'bori', train = {} } = {}) {
    const b = beaches[index];
    const grown = (p) => {
      const q = { ...p };
      for (const d of drills) q[d.id] = (q[d.id] ?? 1) + d.step * (train[d.id] || 0);
      return q;
    };
    return {
      mode,
      rule: b.rule,
      sides: [
        { players: [{ ...grown(people.dahong), human: true }, grown(people[mate])], level: Math.min(0.85, 0.42 + index * 0.045), colors: ['#e0342c', '#ffffff'] },
        { players: b.players, level: strength(mode, b.level), trick: b.trick, style: b.style, colors: b.colors },
      ],
    };
  }
  const api = { people, beaches, drills, order, strength, pairing, levels: [0.05, 0.25, 0.45, 0.65, 0.85] };
  if (typeof module === 'object') module.exports = api;
  else window.VolleyStory = api;
})();
