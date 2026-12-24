'use strict';
// Who waits along the coast: boards, ways of playing, words and wishes. No DOM.
(() => {
  const inNode = typeof module !== 'undefined';
  const { BLACK } = inNode ? require('./game.js') : window.Othello;
  const count = (m, test) => m.board.squares.filter((s) => m.board.cells[s] === m.me && test(s)).length;
  // Squares touching a corner diagonally
  const risky = (b) => {
    const d = b.dirs;
    return new Set(b.corners.flatMap((c) => [d[0], d[2], d[5], d[7]].map((k) => c + k)));
  };

  // how: see think() in brain.js. at: place on the chart in percent, wide screen and tall screen.
  const folks = [
    {
      id: 'crab', name: '꽃게 집게', board: 'six', at: [[9, 74], [20, 88]], gift: 'anchor',
      how: { depth: 1, end: 2, slip: 120, style: { disc: 40, mob: 0, front: 0, corner: 0, near: 0, edge: 0 } },
      hello: '한 번에 많이 집는 쪽이 이기는 거야. 그렇지?',
      lesson: '초반에는 돌이 많을수록 불리합니다. 뒤집을 돌이 많은 쪽은 둘 곳이 줄어듭니다. 모서리 돌은 절대 뒤집히지 않습니다.',
      wish: '모서리 두 곳 이상 차지하고 이기기', ok: (m) => count(m, (s) => m.board.corner(s)) >= 2,
      talk: { mine: '모서리? 그냥 구석이잖아. 응?', yours: '구석에 숨는 거야? 겁쟁이!', big: '우와, 내 집게보다 크게 집었어!', hit: '와르르! 다 내 거!', pass: '집을 게 없네. 네 차례야.', last: '돌이 이만큼이나 있는데, 왜 불안하지?' },
      won: '많이 집었는데 왜 졌지? 이 닻을 줄게. 난 옆으로만 걸어서 필요 없어.', lost: '봤지? 많이 집으면 이기는 거야!',
    },
    {
      id: 'gull', name: '갈매기 끼룩', board: 'eight', at: [[17, 44], [44, 80]], gift: 'glass',
      how: { depth: 2, end: 4, slip: 260, style: { edge: 130, near: 0.1, mob: 60, front: 2, corner: 200 } },
      hello: '가장자리가 최고야! 바람이 잘 불거든. 끼룩!',
      lesson: '모서리와 대각선으로 붙은 칸은 가장 위험합니다. 그 칸을 내주는 쪽이 모서리도 내줍니다.',
      wish: '모서리의 대각선 옆 칸에 한 번도 두지 않고 이기기', ok: (m) => { const r = risky(m.board); return !m.record.some((q) => q.who === m.me && r.has(q.s)); },
      talk: { mine: '전망 좋은 자리 찾았다!', yours: '어, 그 자리 내가 앉으려고 했는데!', big: '깃털이 다 날아가네!', hit: '날개 한 번에 이만큼!', pass: '앉을 데가 없어. 한 바퀴 돌고 올게.', last: '슬슬 배고픈데 끝낼까?' },
      won: '높이서 보면 다 보이는 줄 알았는데. 이 망원경은 네가 써.', lost: '끼룩끼룩! 바람을 읽어야지!',
    },
    {
      id: 'octo', name: '문어 선장 여덟다리', board: 'reef', at: [[29, 70], [74, 74]], boss: true,
      how: { depth: 2, end: 5, slip: 240, style: { mob: 560, front: 14, near: 0.5 } },
      hello: '이 암초에는 모서리가 없네. 대신 내 다리가 자네 갈 길을 하나씩 막지.',
      lesson: '내가 둘 곳은 넓히고 상대가 둘 곳은 줄이세요. 둘 곳이 없으면 나쁜 자리라도 두어야 합니다. 이 판에서는 가장자리 끝 여덟 칸이 모서리입니다.',
      wish: '상대를 한 번 이상 쉬게 하고 이기기', ok: (m) => m.passed[3 - m.me] > 0,
      talk: { mine: '다리 하나 걸쳤네.', yours: '호오, 암초 끝을 아는군.', big: '먹물이 필요하겠어!', hit: '여덟 다리로 한꺼번에!', pass: '내 다리가 묶이다니?', last: '자네, 둘 곳이 몇 군데나 남았나?' },
      won: '내 다리를 다 묶다니. 항구 밖으로 나가도 좋네. 이제 월패를 두 장 들고 가게.', lost: '둘 곳이 없으면 가라앉는 법이지.',
    },
    {
      id: 'seal', name: '물범 얼음코', board: 'ice', at: [[34, 28], [42, 64]], gift: 'wave',
      how: { depth: 2, end: 6, slip: 190, style: { front: 34, mob: 160, edge: 30 } },
      hello: '음… 얼음 위의 돌은 두 번 밀어야 넘어가. 천천히 두자.',
      lesson: '빈칸과 맞닿은 돌이 적을수록 좋습니다. 안쪽 돌을 조용히 뒤집으면 상대가 뒤집을 돌도 줄어듭니다. 얼음 칸의 돌은 처음에 금만 갑니다.',
      wish: '얼음을 세 번 이상 깨고 이기기', ok: (m) => m.cracks[m.me] >= 3,
      talk: { mine: '여기 시원하다.', yours: '앗, 내 낮잠 자리.', big: '우르르… 잠이 다 깼네.', hit: '쭈욱 미끄러졌어.', pass: '음… 쉬어 갈게.', last: '코가 시려. 거의 끝났다.' },
      won: '조용히 잘 두네. 물결 하나 줄게. 얼음 밑에서 주웠어.', lost: '음… 바깥 돌이 너무 많았어.',
    },
    {
      id: 'keeper', name: '등대지기 노을', board: 'light', at: [[46, 58], [16, 54]], gift: 'lamp',
      how: { depth: 3, end: 6, slip: 150, style: { light: 170, near: 0.7 } },
      hello: '달이 백 일째 지지 않는구나. 등대 불은 세 점이란다. 욕심을 내 보렴.',
      lesson: '등대 칸은 3점이지만 모서리의 대각선 옆에 있습니다. 모서리를 먼저 잡거나, 상대가 모서리로 갈 길이 없을 때 들어가세요.',
      wish: '등대 세 곳 이상 차지하고 이기기', ok: (m) => count(m, (s) => m.board.worth[s] > 1) >= 3,
      talk: { mine: '구석부터 밝혀야지.', yours: '눈이 밝은 아이구나.', big: '불빛이 휘청하네!', hit: '한 줄로 비추면 이렇게 된단다.', pass: '늙은이는 한숨 돌리마.', last: '등대 불을 잘 세어 보렴.' },
      won: '달은 상대를 기다리느라 지지 못하는 거란다. 이 등불을 들고 가거라.', lost: '불빛만 보고 달려들면 배가 부서진단다.',
    },
    {
      id: 'twins', name: '쌍둥이 소라와 조가비', board: 'isles', at: [[57, 24], [46, 44]], gift: 'ebb',
      how: { depth: 2, end: 6, slip: 150, style: { disc: 18, mob: 120 } }, other: { depth: 3, end: 6, slip: 110, style: { mob: 520, front: 16 } },
      hello: '“나는 많이 뒤집을래!” “나는 조금만 뒤집을래.” 우리 번갈아 둘게!',
      lesson: '두 섬은 가운데 길로만 이어집니다. 한 섬을 끝낼 때 누가 먼저 다른 섬에 들어가야 하는지 세어 보세요.',
      wish: '두 섬 모두에서 앞서며 이기기', ok: (m) => [0, 1].every((side) => {
        let d = 0;
        for (const s of m.board.squares) {
          const x = m.board.xy(s)[0];
          if (side ? x > 5 : x < 4) d += m.board.cells[s] === m.me ? 1 : m.board.cells[s] ? -1 : 0;
        }
        return d > 0;
      }),
      talk: { mine: '“내가 잡았어!” “우리가 잡은 거야.”', yours: '“네 탓이야!” “네 차례였잖아!”', big: '“으악!” “…아프다.”', hit: '“봤지? 이게 내 방식!”', pass: '“네가 둬.” “네가 둬.” 둘 곳이 없네.', last: '“이기고 있어?” “세는 중이야.”' },
      won: '“둘이서 졌네.” “다음엔 셋이서 하자.” 썰물을 줄게!', lost: '“둘이라서 이겼다!”',
    },
    {
      id: 'ghost', name: '유령선장 물때', board: 'tide', at: [[66, 60], [78, 36]], boss: true,
      how: { depth: 3, end: 7, slip: 130, style: { edge: 24, corner: 380 } },
      hello: '다섯 수마다 물때가 바뀐다. 내 배도 그때마다 뒤집혔지.',
      lesson: '물결 칸의 돌은 다섯 수마다 색이 바뀝니다. 바뀌기 직전에 상대에게 넘겨주면 내 돌이 됩니다. 남은 수는 판 옆에 보입니다.',
      wish: '물결 칸 다섯 곳 이상 차지하고 이기기', ok: (m) => count(m, (s) => m.board.tide.includes(s)) >= 5,
      talk: { mine: '닻을 내렸다. 여긴 내 무덤이야.', yours: '산 자가 제법이군.', big: '돛이 찢어진다!', hit: '밀물이다! 모두 삼켜라!', pass: '유령도 갈 곳이 없군.', last: '물때를 세어라. 마지막 파도가 온다.', tide: '물이 뒤집힌다!' },
      won: '백 년 만에 졌다. 먼바다로 가라. 월패는 이제 세 장까지 들 수 있다.', lost: '너도 내 배에 타게 되겠군.',
    },
    {
      id: 'whale', name: '고래 큰바다', board: 'ten', at: [[76, 30], [40, 26]], gift: 'twice',
      how: { depth: 2, end: 8, slip: 90, style: { mob: 320, front: 16 } },
      hello: '서두르지 마라, 작은 배야. 바다는 넓고 밤은 길다.',
      lesson: '큰 판에서는 가운데 싸움이 깁니다. 가장자리에 먼저 닿기보다 상대가 먼저 다가오게 만드세요.',
      wish: '20점 이상 앞서며 이기기', ok: (m) => m.result().mine - m.result().theirs >= 20,
      talk: { mine: '깊은 곳에 닿았다.', yours: '좋은 물길을 골랐구나.', big: '내 등이 다 흔들리는구나.', hit: '숨을 크게 내쉬마.', pass: '잠시 잠수하마.', last: '이제 해가 뜨는 쪽이 보이느냐.' },
      won: '작은 배가 큰 파도를 넘었구나. 두 걸음을 줄 테니 멀리 가거라.', lost: '바다는 기다려 준다. 다시 오너라.',
    },
    {
      id: 'turtle', name: '거북 백년', board: 'shell', at: [[81, 68], [76, 17]],
      how: { depth: 2, end: 14, slip: 130, style: { mob: 220 } },
      hello: '마지막 열네 수는 내가 다 외우고 있지. 그 전에 끝내야 할 게야.',
      lesson: '이 판은 빈칸이 홀수라 흑이 마지막 돌을 놓습니다. 남은 구역마다 빈칸을 홀수로 만들어 들어가면 마지막 수를 가져옵니다.',
      wish: '마지막 돌을 놓고 이기기', ok: (m) => m.record.at(-1)?.who === m.me,
      talk: { mine: '백 년 전에도 여기 두었지.', yours: '허허, 좋은 자리야.', big: '등딱지가 간지럽구먼.', hit: '느려도 한 번에 가지.', pass: '한 수 쉬는 것도 수라네.', last: '자, 여기서부터는 내가 틀리지 않아.' },
      won: '백 년을 두고도 새 수를 보는구먼. 달이 저기 있네.', lost: '끝을 먼저 세어 보게.',
    },
    {
      id: 'moon', name: '달', board: 'moon', at: [[90, 20], [28, 9]], boss: true,
      how: { depth: 4, end: 10, slip: 90, style: { light: 90 } },
      hello: '백 일을 기다렸다. 나는 차고 기우는 법을 잊었다. 한 판이면 된다.',
      lesson: '모서리는 3점이고, 물결 칸은 일곱 수마다 색이 바뀝니다. 지금까지 만난 모두를 떠올려 보세요.',
      wish: '월패를 쓰지 않고 이기기', ok: (m) => m.hand.every((c) => !c.used),
      talk: { mine: '한쪽이 찼다.', yours: '한쪽이 기운다.', big: '바다가 흔들린다.', hit: '차오른다.', pass: '구름이 지나간다.', last: '곧 저문다. 너냐, 나냐.', tide: '차고, 기운다.' },
      won: '아, 이제 기울 수 있겠다. 고맙다, 뱃사람.', lost: '밤은 아직 길다.',
    },
    {
      id: 'dawn', name: '새벽', board: 'eight', at: [[97, 52], [60, 1]], boss: true, hidden: true,
      how: { depth: 5, end: 12, slip: 60 },
      hello: '너희가 모두의 소원을 들어줬구나. 그래서 나도 한 판 두러 왔어. 아무 장치도 없이.',
      lesson: '기본 판입니다. 월패는 쓸 수 없습니다.',
      wish: '새벽에게 이기기', ok: () => true,
      talk: { mine: '첫 빛이 닿았어.', yours: '거긴 네 자리야.', big: '하늘이 뒤집혔네!', hit: '밝아진다!', pass: '눈이 부셔서 못 두겠어.', last: '거의 아침이야.' },
      won: '좋은 아침이야.', lost: '조금만 더 있다가 뜰게.',
    },
  ];
  // Free games: five strengths
  const levels = [
    { name: '잔물결', how: { depth: 1, end: 2, slip: 420, style: { mob: 80, near: 0.3 } } },
    { name: '산들바람', how: { depth: 2, end: 6, slip: 160 } },
    { name: '너울', how: { depth: 4, end: 10, slip: 70 } },
    { name: '높은 파도', how: { depth: 5, end: 12, slip: 40 } },
    { name: '폭풍', how: { depth: 12, end: 16, nodes: 7e5, slip: 0 } },
  ];
  // A little mercy after two defeats
  const mild = (how) => ({ ...how, depth: Math.max(1, how.depth - 2), end: Math.min(6, how.end), slip: how.slip + 150 });
  const howOf = (f, turn, soft) => {
    const how = f.other && turn % 2 ? f.other : f.how;
    return soft ? mild(how) : how;
  };
  const slots = (beaten) => (beaten.includes('ghost') ? 3 : beaten.includes('octo') ? 2 : 1);
  const api = { folks, levels, howOf, slots, risky, BLACK };
  if (inNode) module.exports = api;
  else window.OthelloFolks = api;
})();
