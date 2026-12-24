'use strict';
// The islands. Rows run to the lower left of the screen, columns to the lower right.
//   - deep sea   , flat: sea at high tide, sand at low tide   . beach   p path   C castle
//   g grass   y palm   building ground: o meadow, T terrace, r reef   w/W water for a whirlpool (W on a flat)
// Lane: where ships come in, and the shore they make for at each tide.
// Wave: ship letter, number, lane letter, then an optional delay in seconds.
(() => {
  const islands = [
    {
      name: '첫 물때', at: [15, 72], power: 1, gold: 170, tide: [26, 22], towers: ['ballista', 'cannon'],
      about: '붉은 돛 함대가 물길을 따라 옵니다. 썰물에는 멀리 내려 갯벌을 걷고, 밀물에는 해변까지 들어옵니다.',
      goal: ['drown', 6, '밀물로 해적 6명 휩쓸기'],
      map: `
------------------
------------------
------------------
----.gggyg.-------
---.gTCCCgy.------
---.ggCCCog.------
---.ygCCCpg.------
---.gTppppgT.-----
---..gpgoggg.,----
----.gpTggy..,,---
----.gpppgo.,,,---
----..gopg..,,----
------..pT.,,-----
----r--..,,,,-----
--------,,,-------
------------------
------------------
------------------`,
      lanes: [{ from: [17, 10], high: [8, 13], low: [12, 13] }],
      waves: ['s2a', 's3a', 's3a l2a:5', 's5a', 'l4a s3a:6', 's4a g1a:5', 'l5a s4a:4 g1a:9', 's5a g2a:4 l4a:12'],
    },
    {
      name: '두 갈래 만', at: [31, 50], power: 1.05, gold: 190, tide: [24, 24], towers: ['tavern'], spell: 'storm',
      about: '밀물이면 석호가 열려 배가 성벽 바로 앞까지 옵니다. 주막의 민병은 길목을 막아섭니다.',
      goal: ['strand', 4, '썰물에 배 4척 좌초시키기'],
      map: `
------------------
------------------
-----gggyg--------
----gTgoggT.------
---yggCCCggg.-----
---.ogCCCogg.,----
--..ggCCCgTp.,,---
--,..ppppppp..,---
-,,,.pTgogg..,----
--,,.pgggyg.------
-,,,.poggT.-------
--,,..pgg..-------
---,,.pTg.--------
----,,.po.--------
-----,..p.---r----
-------,..--------
------------------
------------------`,
      lanes: [{ from: [0, 9], high: [3, 7], low: [7, 15] }, { from: [17, 8], high: [12, 6], low: [14, 6] }],
      waves: ['s3a', 's3b s2a:5', 'l4a s2b:3', 's4a s4b:4', 'g2b l4a:4', 's5a g1b:3 l3b:9', 'g2a s4b:4', 'l6b g2a:4 s4a:9', 'g3a g2b:5 l6a:12'],
    },
    {
      name: '안개 곶', at: [22, 24], power: 1.2, gold: 210, tide: [22, 22], towers: ['light'],
      about: '안개 배는 불빛이 닿기 전에는 겨눌 수 없습니다. 등대로 비추거나, 짐작해서 직접 쏘세요.',
      goal: ['hero', 25, '성의 대포로 25번 격파'],
      map: `
------------------
------------------
--------ggyg------
-------goTgog-----
----r--gggCCCg----
------.ygTCCCy----
--,,,..ggoCCCg.---
--,,,.ppppppppo.--
--,,,.pggTgggpg.--
---r,.poggoggpT.--
-----..pppyg.p..,-
------.ogppg..p.,-
-------.Tgp.,..,--
--------.op.,,,---
---------.p..,,---
----r-----..,,----
------------------
------------------`,
      lanes: [{ from: [0, 5], high: [5, 7], low: [2, 7] }, { from: [17, 15], high: [14, 12], low: [13, 15] }],
      waves: ['s3a s2b:4', 'f3a', 's4b f2a:4', 'l5a f3b:4', 'g2b f3a:5', 's5a s4b:3 f3b:9', 'f6a g1b:4', 'g2a l5b:3 f4b:9', 'f5a f5b:4 g3a:10'],
    },
    {
      name: '모래톱 요새', at: [45, 71], power: 0.92, gold: 270, tide: [20, 24], towers: ['oil'], spell: 'moon',
      about: '썰물이면 모래톱이 작은 섬까지 이어집니다. 이제 <b>달의 부름</b>으로 물때를 뒤집을 수 있습니다.',
      goal: ['drown', 5, '밀물로 해적 5명 휩쓸기'],
      map: `
------------------
------------------
---o.-------------
---.g.,-----------
--.yg.,,,---------
---..,,,,,..------
----,,,,,..gyg.---
-----,,,,.goTgg.--
------,,..pgggo.--
--r----,.ppCCCg.--
--------.gpCCCT.--
-------.ogpCCCg.--
------..gTppppp.--
------.yggogogp.,-
-------.ggTggpp.,,
--------..yg.p.,,-
----------...,,---
------------------`,
      lanes: [{ from: [0, 6], high: [8, 8], low: [3, 5] }, { from: [17, 12], high: [15, 13], low: [16, 13] }],
      waves: ['s4a', 's4b l3a:4', 'g2a s3b:4', 'l6a f3b:4', 's6a g2b:5', 'u1b s5a:3', 'g3a l6b:5', 'u2a f5b:4 s4b:10', 'g3b s6a:4 u1b:9', 'I1a s3b:6 l4a:16 s4b:24'],
    },
    {
      name: '산호 고리', at: [57, 40], power: 1.8, gold: 260, tide: [22, 26], towers: ['whirl'],
      about: '썰물이면 산호 고리가 닫혀, 배들은 남과 북의 틈으로 돌아 들어옵니다. 틈에 소용돌이를 놓으세요.',
      goal: ['ashore', 30, '상륙한 해적 30명 이하로 막기'],
      map: `
------------------
-------r--r-------
----r,,,,w,,,r----
---,,------,,,----
---,---..---w,r---
--r,--.ygo.--,----
--,--.oTggg.--,---
--,w.ggCCCpp.-,---
-r,-.gpCCCgp.w,---
--,-.ppCCCTp.-,---
--,--.ppppogp.,r--
--r,w-.gTgyp.-,---
---,--.go.p.-,----
---,,--....-,,----
----r,--w---r-----
-------r-r--------
------------------
------------------`,
      lanes: [{ from: [0, 9], high: [4, 8], low: [4, 8] }, { from: [17, 8], high: [12, 8], low: [12, 8] }],
      waves: ['s4a s3b:4', 'l5b s3a:4', 'g2a f3b:4', 's6b u1a:4', 'f5a l5b:4', 'g3b s5a:4', 'u2a u1b:4 l5a:9', 'g3a f5b:4 s5b:10', 'l8a g3b:3 u2a:9', 'g4a g3b:4 f6a:10 l6b:16'],
    },
    {
      name: '쌍둥이 섬', at: [72, 66], power: 1.18, gold: 300, tide: [22, 24], towers: ['bell'],
      about: '두 섬 사이 해협은 밀물에만 열립니다. 크라켄을 길들인 범선이 촉수로 탑을 붙잡으니, 종탑으로 깨우세요.',
      goal: ['towers', 12, '탑 12개 이하로 지키기'],
      map: `
------------------
---------.gg.-----
--------.goTgg----
-------.ygCCCgo.--
-------.TgCCCgg.--
--------ooCCCpp.--
-------.pppppgp.--
------w,.pgToyp.--
------,,.pgg..p.--
--.-.,,,.p.-,,..,-
-.yT.w,,,,,,,,w,--
-.goppp,,,---,,---
.gyp.gpp,,--------
-.gpgTop.,w-------
--.pppog.---------
---.ygg.--------r-
---....,----------
------------------`,
      lanes: [{ from: [9, 17], high: [8, 9], low: [6, 16] }, { from: [17, 6], high: [15, 9], low: [16, 9] }],
      waves: ['s5a', 's4b l4a:4', 'g2a f4b:4', 'u2b s5a:4', 'b3b g2a:4', 'l8a f5b:4', 'g4a u1b:4', 'b4b s7a:4 g2b:10', 'u3a f6b:4 l6a:10', 'g4a b3b:4 s6b:10', 'K1a s5b:4 g2b:14 l6b:22'],
    },
    {
      name: '불의 어귀', at: [82, 34], power: 1.08, gold: 380, tide: [15, 15], towers: [],
      about: '물때가 두 배 빨리 바뀌고 세 방향에서 몰려옵니다. 불배는 탑에 부딪혀 꺼지지 않는 불을 옮깁니다.',
      goal: ['early', 5, '다음 물결 5번 앞당기기'],
      map: `
------------------
--------w,,-------
-----..,,,,..-----
----.gpp..pgg.----
---.goTppppToy.---
--,.ggggppgggg.,--
-w,,ppToppoTgp.,,-
-,,..pgCCCgppp.,,-
--,,.poCCCop.g.,--
---..ppCCCTppp.---
----.gppppppyp.---
----.yToggpoTp.---
-----.ggp.pggp.---
------.op..po.,---
-------p,,,..,,---
-------.,,,,,,----
--------,,w,------
------------------`,
      lanes: [{ from: [9, 0], high: [8, 3], low: [9, 1] }, { from: [0, 8], high: [3, 7], low: [1, 7] }, { from: [10, 17], high: [9, 13], low: [9, 16] }],
      waves: ['s4a s3b:4', 'b3b l5c:4', 'g3c s4a:4', 'u2a f4b:4', 'b4a g2c:4 l4b:8', 'g3b f5c:4', 's6a s5b:3 s5c:6', 'u3c b4a:4 g2b:9', 'g4a l8c:4 f5b:10', 'b5c u2b:4 g3a:9 s6c:15', 'I1b g2c:5 l7a:14 b3c:24'],
    },
    {
      name: '달의 문', at: [92, 10], power: 0.98, gold: 520, tide: [18, 18], towers: [],
      about: '달의 종을 훔친 유령선이 여기 있습니다. 물때가 바뀔 때마다 물길을 갈아타니 불빛을 넓게 비추세요.',
      goal: ['strand', 10, '썰물에 배 10척 좌초시키기'],
      map: `
------------------
----w,,----,,w----
---,,..gyg..,,----
--,,.goggTog.,,---
-w,.ppppppppp.,w--
-,,.gpgogopgT.,---
--,.opTggTpog.----
---.gppCCCppg.----
--r-.goCCCog.-r---
---.gppCCCppg.----
--,.opTgoTpog.----
-,,.gpgogopgT.,---
-w,.ppppppppp.,w--
--,,.gyopoyg.,,---
---,,.ogpgo.,,----
----w,..p..,w-----
-------,,,--------
--------w---------`,
      lanes: [{ from: [0, 3], high: [3, 4], low: [2, 4] }, { from: [17, 3], high: [13, 4], low: [14, 4] }, { from: [0, 13], high: [3, 12], low: [2, 12] }, { from: [10, 17], high: [8, 15], low: [8, 16] }],
      waves: ['s4a s4b:4', 'l5c f4d:4', 'g2a g2d:4', 'b4b u2c:4', 's6d f5a:4 l5b:8', 'g3c g3b:4', 'u3a b4d:4 f4c:9', 'l8b g3a:3 s6c:9', 'u3c s5b:6 f4d:14', 'g4d b4a:4 u2b:9', 'f6a f5b:4 g3c:10 l8d:15', 'G1a g2d:6 s5c:14 b2b:20 l6a:28'],
    },
  ];
  // The endless siege: the fire mouth seen from the other side.
  const rows = (map) => map.trim().split('\n');
  const flip = ([a, b]) => [b, a];
  const mouth = rows(islands[6].map);
  const storm = {
    name: '폭풍의 눈', power: 1.1, gold: 280, tide: [20, 20], towers: [], endless: true, waves: [],
    about: '돛이 끝없이 몰려옵니다. 물결이 거듭될수록 배가 단단해집니다. 몇 물결이나 버틸 수 있을까요?',
    map: mouth.map((_, y) => mouth.map((r) => r[y]).join('')).join('\n'),
    lanes: islands[6].lanes.map((l) => ({ from: flip(l.from), high: flip(l.high), low: flip(l.low) })),
  };
  const api = { islands, storm, rows };
  if (typeof module !== 'undefined') module.exports = api;
  else window.IslandMaps = api;
})();
