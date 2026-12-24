'use strict';
// Every floor of the game. A cell is two letters: the tile and what stands on it.
// Columns are 24 wide; odd columns sit half a tile lower.
//   p purple   r rock   A pillar   i ice   m moss   s spring   b bomb crystal   c glass   * switch   = bridge   E gate
//   @ start   o fire seed   R rainbow shard   g stone foe   k lost kid   B boss   2 the blue one
(() => {
  // A hexagon-shaped floor of the given radius with single cells replaced: { 'q,r': 'xy' } from its middle.
  const disc = (n, fill = 'p ', put = {}, W = 2 * n + 1) => {
    const rows = Array.from({ length: W + 1 }, () => Array(W).fill('  ')),
      mid = (W - 1) / 2;
    for (let q = -n; q <= n; q++)
      for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) {
        const c = q + mid;
        // axial to staggered columns
        const row = r + (q + ((mid + q) & 1 ? -1 : 0) + (mid & 1 ? 1 : 0)) / 2 + mid;
        rows[Math.round(row)][c] = put[q + ',' + r] || (typeof fill === 'function' ? fill(q, r, Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))) : fill);
      }
    return rows.map((r) => r.join(''));
  };
  const rim = (n, a, b) => (q, r, d) => (d === n ? a : b);
  const corners = (n, x = 'A ') => ({ [`${n},0`]: x, [`${-n},0`]: x, [`0,${n}`]: x, [`0,${-n}`]: x, [`${n},${-n}`]: x, [`${-n},${n}`]: x });

  // Long roads are laid from pieces eight rows high with an even number of columns.
  const pieces = {
    start: ['        ', '        ', 'p p p   ', 'p p p p ', 'p p@p p ', 'p p p p ', '  p     ', '        '],
    yard: ['        ', 'p   p p ', 'p p p p ', 'p p p p ', 'p p p p ', 'p p p p ', '  p p   ', '        '],
    // one tile missing: a hop
    gap: ['            ', '  p p   p   ', 'p p p   p p ', 'p p p   p p ', 'p p p   p p ', 'p p p   p p ', '  p     p   ', '            '],
    // two missing: hold the button
    wide: ['            ', '    p     p ', 'p p p     p ', 'p p p     p ', 'p p p     p ', 'p p p     p ', '    p     p ', '            '],
    isles: ['                ', '    p p     p   ', '  p p p   p p   ', 'p p         p p ', '  p     p p     ', 'p p p   p p p p ', '    p     p   p ', '                '],
    // a mossy way round to something hidden
    moss: ['            ', '    p p     ', '  p p p p   ', 'p p p p p p ', 'p p     p p ', '    m m     ', '    m m     ', '      mR    '],
    ice: ['            ', '  i i i i   ', 'p i i i i p ', 'i i i i i i ', 'i i i i i i ', 'p i i i i p ', '  i i i i   ', '            '],
    bend: ['                ', '  i i i         ', 'i i r i i       ', 'i i   i i i i i ', 'i       i i r i ', '        i i i i ', '          i i   ', '                '],
    split: ['                ', '  i i i i i i   ', 'i i r     r i i ', 'i               ', 'i i r i i r i i ', '  i i i i i i i ', '                ', '                '],
    bomb: ['            ', '  p b p p   ', 'p p p p b p ', 'b p p b p p ', 'p p b p p p ', 'p b p p b p ', '  p p b p   ', '            '],
    fork: ['                ', '  p p p p p p   ', 'p p b     b p p ', 'p               ', 'p p p p b p p p ', '  p b p p p p p ', '                ', '                '],
    end: ['        ', '  p     ', 'p p p r ', 'p p r r ', 'p p r E ', 'p p r r ', '  p   r ', '        '],
  };
  const road = (...names) => names.reduce((rows, n) => rows.map((row, i) => row + pieces[n][i]), Array(8).fill(''));

  const worlds = [
    { name: '보랏빛 마당', tone: 0 },
    { name: '얼음 층계', tone: 1 },
    { name: '이끼 정원', tone: 2 },
    { name: '붉은 수정 굴', tone: 3 },
    { name: '불의 심장', tone: 4 },
  ];

  const stages = [
    // ---------- 1 ----------
    {
      name: '첫 걸음', goal: { kind: 'seeds', need: 9 },
      floors: [
        ['    p     p     ', '  p pop p pop   ', 'p p p p p p p p ', 'p pop p@p p pop ', 'p p p p p p p p ', '  p pop p pop   ', '    p     p     '],
        ['    p p p p     ', '  p p p p p p   ', 'p pop p p pop p ', 'p p p pop p p p ', 'p p p p p p p p ', '  p p pop p p   ', '    p p p p     '],
      ],
    },
    {
      name: '건너뛰기', goal: { kind: 'gate' }, sweep: { speed: 27, wait: 4 },
      floors: [road('start', 'gap', 'yard', 'gap', 'wide', 'moss', 'isles', 'yard', 'wide', 'end')],
    },
    {
      name: '땅 가르기', goal: { kind: 'drop', need: 7, first: 2, packs: [2, 3] },
      floors: [
        ['  p p p     p p p   ', 'p p pgp p p p pgp p ', 'A p p p p p p p p p ', 'p p@p p p p p pgp p ', 'A p p p p p p p p p ', 'p p pgp p p p pgp p ', '  p p p     p p p   '],
      ],
    },
    {
      name: '쿵돌이', goal: { kind: 'boss', boss: 'thud' },
      floors: [disc(4, 'p ', { ...corners(4), '0,2': 'p@', '0,-2': 'pB' }), disc(4, 'p ', { ...corners(4), '0,0': 'r ' }), disc(4, 'p ', { '4,0': 'A ', '-4,0': 'A ', '0,4': 'A ', '0,-4': 'A ' })],
    },
    // ---------- 2 ----------
    {
      name: '미끄럼 길', goal: { kind: 'seeds', need: 11 },
      floors: [
        ['  i ioi     p p     ', 'i i i i i p poi p   ', 'p p@i ioi i i i p   ', 'i i i i i p i i i   ', '  ioi i     p ioi   ', '    i         i     '],
        ['    p p p p p p     ', '  i i i poi i i i   ', 'p ioi i i i ioi p   ', 'p i i r r i i i p   ', '  i i ioi i i ioi   ', '    p p p p p p     '],
        ['      i i     p     ', 'pRi   i ioi i i     ', 'p     p i i ioi     ', '      ioi i i p     ', '        i i         '],
      ],
    },
    {
      name: '한 붓 그리기', goal: { kind: 'stroke' },
      floors: [
        ['            ', '  c c c     ', 'c c   c c   ', '  c@  c     ', '            '],
        ['  c c c     ', 'c c   c c   ', 'c@c c c c   ', 'c c c   c   ', '  c   c     '],
        ['  c   c c   ', 'c c c c c   ', 'c   c@    c ', 'c c c c c c ', '  c   c c   '],
      ],
    },
    {
      name: '눈사태', goal: { kind: 'gate' }, sweep: { speed: 36, wait: 3.5 },
      floors: [road('start', 'ice', 'bend', 'gap', 'split', 'ice', 'wide', 'bend', 'ice', 'split', 'end')],
    },
    {
      name: '빙글 거북', goal: { kind: 'boss', boss: 'shell' },
      floors: [
        disc(4, rim(4, 'p ', 'i '), { ...corners(4), '0,2': 'p@', '0,-2': 'iB' }),
        disc(4, rim(4, 'p ', 'i '), { ...corners(4), '1,1': 'r ', '-1,-1': 'r ' }),
        disc(4, 'i ', { '4,-4': 'A ', '-4,4': 'A ', '0,0': 'r ' }),
      ],
    },
    // ---------- 3 ----------
    {
      name: '거꾸로 오르기', goal: { kind: 'gate' }, start: 4,
      floors: [
        ['                ', '    m m p p     ', '  m m m m p p r ', '  m m     p p E ', '    m m p p   r ', '                '],
        ['      m m       ', '  s m m m m m   ', '  m m     m m m ', '  m m     m m m ', '    m m m m m   ', '                '],
        ['    m   m m     ', '  m m m m m m   ', 'm m m p p   m m ', '      p p   m m ', '            m s ', '                '],
        ['      m m       ', '  m m m m m     ', 'm m   m   m m   ', 's m       m m m ', '            m m ', '                '],
        ['      m m       ', '  p m m m m m   ', 'p p@m m m m m m ', 'p p m m m m m s ', '  p m m m m m   ', '      m m       '],
      ],
    },
    {
      name: '꼬마들 데려오기', goal: { kind: 'kids', need: 3 },
      floors: [
        [
          '      m mkm             m m                 mkm         ',
          'p p p m m m   m m     p p m   p p   m m   m m m   m     ',
          'p p@p p m m m m m m p p m m m m p p m m m m m m m r r   ',
          'p p p r r r p m m p r r m m p r r p p p r r p m r r E   ',
          'p p p m m p   m m m m m   p m m p   p m m   m m m r r   ',
          '    m mkm       p p       m mkm       p p             p ',
          '      m m                 m m                           ',
          '                                                        ',
        ],
        [
          '                                                        ',
          '  p p p p p p p p p p p p p p p p p p p p p p p p p p p ',
          'p p p p p p p p p p p p p p p p p p p p p p p p p p p p ',
          'p p s p p p s p p p s p p p s p p p s p p p s p p p s p ',
          'p p p p p p p p p p p p p p p p p p p p p p p p p p p p ',
          '  p p p p p p p p p p p p p p p p p p p p p p p p p p p ',
          'm m                                                     ',
          'mRm                                                     ',
        ],
      ],
    },
    {
      name: '돌쿵이 떼', goal: { kind: 'drop', need: 12, first: 3, packs: [4, 5] },
      floors: [
        ['  m m pgp p pgm m   ', 'm m p p p p p p m m ', 'A p pgp p p pgp p A ', 'm p p p p@p p p p m ', 'm p pgp p p pgp p m ', 'm m p p p p p p m m ', '  m m p p p p m m   '],
      ],
    },
    {
      name: '이끼 할멈', goal: { kind: 'boss', boss: 'moss' },
      floors: [
        disc(4, rim(4, 'm ', 'p '), { ...corners(4), '0,2': 'p@', '0,-2': 'pB' }),
        disc(4, (q, r, d) => (d & 1 ? 'm ' : 'p '), { ...corners(4), '0,0': 's ' }),
        disc(4, rim(4, 'm ', 'p '), { '4,-2': 'A ', '-4,2': 'A ' }),
      ],
    },
    // ---------- 4 ----------
    {
      name: '건드리면 쾅', goal: { kind: 'seeds', need: 11 },
      floors: [
        ['  p p p b p p p   ', 'p pop b p b pop p ', 'p p b p p p b p p ', 'p b pop p@pop b p ', 'p p b p p p b p p ', 'p pop b p b pop p ', '  p p p b p p p   '],
        ['p p p p p p p p p ', 'p b pop p pop b p ', 'p p p b p b p p p ', 'p p p p pop p p p ', 'p p p b p b p p p ', 'p b pop p pop b p ', 'p p p p p p p p p '],
        ['  p     r     p   ', 'p p p   bRr   p p ', 'p b pop b pop b p ', 'p p p p p p p p p ', '  p             p '],
      ],
    },
    {
      name: '다리 놓는 붓', goal: { kind: 'stroke' },
      floors: [
        ['            ', '  c c c c c ', 'c c   = c * ', 'c@c     c c ', '  c         ', '            '],
        ['  c c c     c c   ', 'c c c c   c c c   ', 'c@c   c = c   c   ', 'c c * c   c c c   ', '  c c       c     '],
        ['    c c     c c   ', '  c c c   = c c c ', '* =   c c c   c c ', 'c c@  c   c c =   ', 'c c c c     c c   ', '  c           c   '],
      ],
    },
    {
      name: '퐁당과 경주', goal: { kind: 'race' },
      floors: [road('start', 'yard', 'bomb', 'gap', 'fork', 'wide', 'bomb', 'isles', 'fork', 'gap', 'bomb', 'end').map((r, i) => (i === 3 ? 'p2' + r.slice(2) : r))],
    },
    {
      name: '재에 홀린 퐁당', goal: { kind: 'duel' },
      floors: [
        disc(4, 'p ', { '4,0': 'A ', '-4,0': 'A ', '-3,1': 'p@', '3,-1': 'p2', '0,0': 'b ', '0,2': 'b ', '0,-2': 'b ' }),
        disc(4, 'p ', { '0,4': 'A ', '0,-4': 'A ', '2,0': 'b ', '-2,0': 'b ' }),
        disc(3, 'p ', { '0,0': 'A ' }, 9),
      ],
    },
    // ---------- 5 ----------
    {
      name: '불비 속에서', goal: { kind: 'time', time: 45 }, ally: true, spit: { every: 1.5, count: 2 },
      floors: [disc(4, rim(4, 'm ', 'p '), { '0,0': 'A@', '1,0': 'p2' }), disc(4, (q, r, d) => (d === 2 ? 'm ' : 'p ')), disc(3, 'm ', { '0,0': 's ' }, 9)],
    },
    {
      name: '마지막 붓', goal: { kind: 'stroke' },
      floors: [
        ['  c   c   c     ', 'c c c c c c c   ', 'c@  c   c   c   ', 'c c c c c c c   ', '    c   c       ', '                '],
        ['    c c         ', '  c c c c = c c ', 'c c   c   c   c ', 'c@c * c   c c c ', 'c c   c c   c   ', '  c   c     c   '],
        ['    c c   c c     ', 'c c c c = c c c   ', 'c c   c   c   c c ', 'c@c * c     c c c ', 'c c   c =     c   ', '  c c c c c c c   '],
      ],
    },
    {
      name: '무너지는 탑', goal: { kind: 'gate' }, start: 6, rise: { speed: 10.5, wait: 4 },
      floors: [
        ['                ', '      m m p     ', '    m m m p p r ', '  m m m   p p E ', '    m m p p   r ', '                '],
        ['    p p s       ', '  p p b p p     ', 'p p p p p p p   ', 'p b p p p b p   ', '  p p p p p     ', '      p p       '],
        ['      p p       ', '  p p p p p p   ', 'p p     p b p p ', 'p p     p p p p ', '  p s p p p p   ', '    p p         '],
        ['  mRm           ', '      i i i     ', '  i i i i i i   ', 'i i r i i r i i ', 'i i i i i i s i ', '  i i i i i i   '],
        ['    p b p p     ', '  s p p p p p   ', '  p b p   p b p ', '    p     p p p ', '        p p p   ', '                '],
        ['      m m       ', '  m m   m m m   ', 'm m m   m m s   ', 'm m     m m m   ', '  m m m m m     ', '    m m m       '],
        ['      m m       ', '  p p p p p p   ', 'p p@p p p p p p ', 'p p p p p p p p ', '  s p p p p p   ', '    p p p p     '],
      ],
    },
    {
      name: '재의 왕', goal: { kind: 'boss', boss: 'king' }, ally: true,
      floors: [
        disc(4, 'p ', { ...corners(4), '-1,3': 'p@', '1,2': 'p2', '0,-2': 'pB' }),
        disc(4, (q, r, d) => (d === 3 ? 'i ' : 'p '), { ...corners(4), '0,0': 'b ' }),
        disc(4, (q, r, d) => (d === 4 ? 'm ' : 'p '), { '4,0': 'A ', '-4,0': 'A ', '2,-2': 'b ', '-2,2': 'b ' }),
        disc(4, 'p ', { '4,-4': 'A ', '-4,4': 'A ', '0,0': 'r ' }),
      ],
    },
  ];

  const spots = { '-3,0': '@', '3,0': '2', '0,-3': '3', '0,3': '4' };
  const four = (n, fill, put = {}, W) => disc(n, fill, Object.fromEntries([...Object.entries(put), ...Object.entries(spots).map(([k, v]) => [k, (put[k] || (typeof fill === 'function' ? 'p' : fill))[0] + v])]), W);
  const arenas = [
    { name: '세 층 마당', text: '밟은 자리는 무너집니다', floors: [four(4, 'p '), disc(4), disc(3, 'p ', {}, 9)] },
    { name: '기둥 섬', text: '기둥과 끊어진 땅은 떨어집니다', floors: [four(4, 'p ', { '4,-2': 'A ', '-4,2': 'A ' }), disc(4, 'p ', { '0,0': 'A ' })] },
    { name: '얼음판', text: '미끄러지니 일찍 멈추세요', floors: [four(4, rim(4, 'p ', 'i ')), disc(4, 'i ', { '0,0': 'r ' }), disc(3, 'i ', {}, 9)] },
    { name: '이끼 마당', text: '이끼는 다시 돋습니다', floors: [four(4, (q, r, d) => (d & 1 ? 'p ' : 'm ')), disc(3, (q, r, d) => (d & 1 ? 'm ' : 'p '), {}, 9)] },
    { name: '수정 밭', text: '붉은 수정은 둘레까지 무너뜨립니다', floors: [four(4, 'p ', { '0,0': 'b ', '2,0': 'b ', '-2,0': 'b ', '0,2': 'b ', '0,-2': 'b ', '2,-2': 'b ', '-2,2': 'b ' }), disc(4, 'p ', { '1,1': 'b ', '-1,-1': 'b ' }), disc(3, 'p ', {}, 9)] },
    { name: '용수철 탑', text: '용수철을 밟으면 위층으로 돌아갑니다', floors: [four(4, (q, r, d) => (d === 2 && !((q + 9) % 2) ? '  ' : 'p ')), disc(4, 'p ', { ...corners(2, 's ') }), disc(3, 'p ', { '0,0': 's ' }, 9)] },
  ];
  stages.forEach((s, i) => (s.world = i >> 2));
  arenas.forEach((s, i) => (s.world = [0, 4, 1, 2, 3, 0][i]));
  const api = { worlds, stages, arenas, disc };
  if (typeof module !== 'undefined') module.exports = api;
  else window.TileMaps = api;
})();
