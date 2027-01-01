'use strict';
// Rules of the escape. No DOM here, so game.test.cjs can play whole blocks in Node.
(() => {
  // # wall   = bars  % chain-link (both see-through)   P pillar  K shelf  D door
  // c crate  t table  b bunk: waist high, they hide a crouching inmate
  // . floor  , indoor floor of the yard  T power switch  X way out  S start
  // i possible part  j evidence   H locker, set from `hides`
  const blocks = [
    {
      name: '수감동',
      rule: '등 뒤를 노려',
      item: { id: 'key', name: '열쇠', left: '열쇠가' },
      need: 2,
      angle: -Math.PI / 2,
      lamps: [[6, 5], [22, 5], [14, 7], [6, 10], [22, 10]],
      hides: [[8, 3], [20, 3], [8, 11], [20, 11]],
      guards: [
        { key: true, path: [[2, 4], [26, 4], [26, 7], [2, 7]] },
        { key: true, path: [[17, 10], [26, 10], [26, 7], [2, 7], [2, 10]] },
      ],
      map: [
        '#############################',
        '#b..#b..#b.j#b..#b..#b..#b..#',
        '#...#...#...#...#...#...#...#',
        '#==D#==D#==D#==D#==D#==D#==D#',
        '#...........................#',
        '#...........................#',
        '#...ccc...tt..P..tt...ccc...#',
        '#...........................X',
        '#...ccc...tt..P..tt...ccc...#',
        '#...........................#',
        '#...........................#',
        '#==D#==D#==D#==D#==D#==D#==D#',
        '#...#...#...#...#...#...#...#',
        '#bS.#b..#b..#b..#b..#b..#b..#',
        '#############################',
      ],
      evidence: '찢겨 나간 면회 기록 한 장. 307호 지우의 보호자 민재가 밤 8시 40분에 들어와 9시 35분에 나갔다. 간호사의 확인 도장이 선명하다.',
    },
    {
      name: '작업장',
      rule: '발소리를 죽여',
      item: { id: 'part', name: '절단기 부품', left: '부품이' },
      need: 3,
      angle: 0,
      lamps: [[4, 1], [12, 5], [22, 4], [6, 9], [22, 10], [12, 14], [26, 16], [4, 16]],
      hides: [[0, 5], [10, 8], [18, 8], [26, 8], [10, 12], [24, 12], [0, 16]],
      guards: [
        { dog: true, path: [[14, 9], [27, 9], [27, 11], [1, 11], [1, 9]] },
        { path: [[14, 4], [26, 4], [20, 9], [20, 13], [14, 15], [12, 11], [12, 7]] },
      ],
      map: [
        '#############################',
        '#S......#i......#.......i...#',
        '#.......#..tt...#..cc.cc....#',
        '#..cc...D..tt...D..cc.cc..c.#',
        '#..cc...#.......#...........#',
        '#.......#...tt..#..cc.cc..c.#',
        '#####D###i..tt..#..cc.cc....#',
        '#i......#.......#.......j...#',
        '#..KKKK.####D#######D########',
        '#...........................#',
        '#..KKKK.....cc.....cc.......#',
        '#...........................#',
        '#..KKKK.####D#######D########',
        '#.......#.......#...........#',
        '#####D###..tt...#..KK.KK..i.#',
        '#.......#..tt...D..KK.KK....#',
        '#..cc...D.......#...........#',
        '#..cc..i#...tt.i#..KK.KK....#',
        '#.......#.......#...........X',
        '#############################',
      ],
      evidence: '“밤 9시, 소장 전용 차량에 금고를 실었습니다. 운전석에는 소장이 있었습니다. 이제라도 제가 본 것을 적습니다.”',
    },
    {
      name: '통제실',
      rule: '전원을 내려',
      item: { id: 'bolt', name: '차단기', left: '차단기가' },
      need: 3,
      angle: 0,
      // The last number is the circuit: its switch puts out these lamps and cameras.
      lamps: [[4, 2, 1], [11, 2, 0], [18, 4, 0], [25, 4, 0], [5, 8, 1], [14, 8, 1], [23, 8, 2], [4, 14, 1], [13, 14, 2], [24, 14, 2]],
      cameras: [[9.2, 1.2, 0.75, 0], [1.2, 7.2, 0.35, 1], [27.8, 10.8, 3.5, 2], [18.7, 12.3, 2.4, 2]],
      hides: [[0, 3], [10, 6], [19, 6], [28, 8], [6, 11], [13, 11], [20, 11], [28, 4]],
      guards: [
        { path: [[14, 7], [27, 7], [27, 10], [1, 10], [1, 7]] },
        { path: [[19, 5], [25, 4], [23, 7], [17, 12], [9, 16], [17, 12], [23, 7], [25, 4], [10, 5]] },
      ],
      map: [
        '################T############',
        '#S......#............#....j.#',
        '#.......#............#..cc..#',
        '#..cc...D..tt...tt...D..cc..#',
        '#..cc...#..tt...tt...#......#',
        '#.......#............#..cc..#',
        '##D####################D#####',
        '#...........................#',
        '#...........P...P...........#',
        '#...cc......P...P......cc...#',
        '#...........................#',
        '##D#######D######D#####D#####',
        '#......#...........#........#',
        '#..KK..#..tt...tt..#..KK.KK.#',
        'T......D...........D........T',
        '#..KK..#..tt...tt..#..KK.KK.#',
        '#......#...........#........#',
        '##############X##############',
      ],
      evidence: '21시 04분. 차량 적재함을 비추던 카메라에 금고를 여는 손이 잡혔다. 고개를 든 사람은 교도소장이었다.',
    },
    {
      name: '운동장',
      rule: '빛을 피해',
      item: { id: 'bolt', name: '발전기', left: '발전기를' },
      need: 2,
      outdoor: true,
      angle: 0.6,
      lamps: [[27, 4, 0], [3, 15, 1], [22, 7, 0], [8, 15, 1]],
      lights: [
        { x: 11, y: 5, rx: 8, ry: 4, speed: 0.36, turn: 0 },
        { x: 20, y: 14, rx: 8, ry: 4, speed: 0.31, turn: 2.6 },
      ],
      towers: [[33.5, -2.5], [-2.5, 22]],
      hides: [[15, 0], [24, 2], [6, 14], [30, 11], [19, 19]],
      guards: [
        { path: [[22, 2], [22, 12], [12, 12], [12, 2]] },
        { path: [[28, 8], [28, 17], [19, 16], [9, 16], [9, 12], [22, 12]] },
      ],
      map: [
        '###############################',
        '#S.....cc.........cc....#,,,,,#',
        '#......cc....c..........#,,K,,T',
        '#..cc........c....cc....#,,K,,#',
        '#..cc...cc..............D,,,,,#',
        '#.............%%%.%%%...#,,,,,#',
        '#..cc.........%.....%...#######',
        '#..cc...cc....%.....%.........#',
        '#.......cc......c.c......cc...#',
        '#.............%.....%....cc...#',
        '#...cc........%.....%.........#',
        '#...cc........%%%.%%%...cc....#',
        '#.......................cc....#',
        '#######....cc.....cc..........#',
        '#,,,,,#....cc.....cc....cc....#',
        '#,,K,,D.................cc....#',
        'T,,K,,#........cc.............#',
        '#,,,,,#...cc...cc....cc.......#',
        '#,,,j,#...cc.........cc.......#',
        '###########################X###',
      ],
      evidence: '“아빠, 나 이제 퇴원했어. 올해 생일 소원은 종이에 써서 케이크 밑에 숨겨 뒀어. 아빠가 오면 같이 열어 보자.”',
    },
  ];

  const levels = {
    easy: { lives: 5, sight: 0.65, chase: 2.5, patrol: 0.9, dog: 2.8 },
    normal: { lives: 3, sight: 1, chase: 3, patrol: 1.05, dog: 3.2 },
    hard: { lives: 2, sight: 1.4, chase: 3.3, patrol: 1.2, dog: 3.45 },
  };
  const CROUCH = 1.5,
    WALK = 2.2,
    RUN = 3.7,
    BODY = 0.22,
    LEDGE = 0.48;
  const walls = '#KPXHT', // stop everything
    bars = '=%', // stop bodies, not eyes
    low = 'ctb'; // stop bodies, and the eyes of anyone looking for a crouching inmate
  const solid = walls + bars + low;
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const middle = ([x, y]) => ({ x: x + 0.5, y: y + 0.5 });

  // Each suite is seven tiles wide. Both wings open onto the central hall.
  const suites = [
    [
      ['거실', 'c....bc', '......b', '...t..b', '.......', '.......', 'c..S..c'],
      ['주방', 'ccctccc', 'c.....c', '.......', '..ttt..', '.......', 'c.....c'],
      ['다이닝룸', 'c.....c', '.......', '.ttttt.', '.ttttt.', '.......', 'b.....b'],
      ['온실', 'cc...cc', 'c.....c', '...b...', '...b...', '.......', 'c.....c'],
      ['영화관', '.......', 'b.....b', 'b.....b', '.......', '.......', 'ccccccc'],
      ['도서관', '.......', '.c...c.', '.c.t.c.', '.c...c.', '.......', 'bb...bb'],
      ['음악실', '.......', 'b.....b', '.......', '..ttt..', '.......', 'c.....c'],
      ['전시실', '.......', '.c...c.', '.......', '...c...', '.......', '.c...c.'],
    ],
    [
      ['하늘 라운지', 'c.....c', 'b.....b', 'b..t..b', '.......', '.......', 'c..S..c'],
      ['지우의 방', 'c....bb', '.....bb', '.......', '.t.....', '.......', 'cc....c'],
      ['안방', 'c.bbb.c', '..bbb..', '.......', '.......', 't.....t', 'c.....c'],
      ['손님방', 'bb...bb', 'bb...bb', '.......', '...t...', '.......', 'c.....c'],
      ['게임방', '.......', 'c.....c', '.......', '..bbb..', '.......', 'tt...tt'],
      ['작업실', '.......', '.t...t.', '.......', '..ttt..', '.......', 'ccc.ccc'],
      ['수족관', '.......', '.......', 'b.....b', 'b.....b', '.......', 'ccccccc'],
      ['별빛 전망실', '.......', 'c.....c', '.......', '..bbb..', '.......', 'c.....c'],
    ],
  ];
  function houseFloor(floor) {
    const rooms = suites[floor - 1];
    const rows = Array.from({ length: 19 }, (_, y) =>
      Array.from({ length: 33 }, (_, x) => {
        if (!x || x === 32 || !y || y === 18) return '#';
        if (y === 7 || y === 11) return x % 8 >= 3 && x % 8 <= 5 ? '.' : '#';
        if (y > 7 && y < 11) return '.';
        if (x % 8 === 0) return '#';
        const room = rooms[Math.floor(x / 8) + (y > 11 ? 4 : 0)];
        return room[y > 11 ? y - 11 : y][x % 8 - 1];
      }).join(''));
    return {
      floor, map: rows, rooms: rooms.map(([name]) => name),
      name: floor + '층 · ' + rooms[0][0], angle: -Math.PI / 2,
      stairs: middle([8, 5]), entry: floor === 1 ? middle([0, 5]) : null,
    };
  }

  const districts = ['별빛 문화거리', '푸른 공원길', '중앙 시장', '남쪽 분수 광장'];
  const merchandise = {
    film: ['가족 영화 테이프', 25], books: ['그림일기', 15], piano: ['휴대용 피아노', 45],
    paint: ['스케치북', 20], fish: ['미니 수족관', 35], water: ['화분', 15],
    sky: ['별자리 도감', 25], exhibit: ['미술 작품집', 20], game: ['휴대용 게임기', 40],
    dine: ['도시락', 12, true], tea: ['밀크티', 8, true], cook: ['버터 쿠키', 6, true],
    cake: ['조각 케이크', 15, true], bread: ['소금빵', 5, true], bouquet: ['꽃다발', 10],
  };
  const stores = [
    ['별빛극장','film','영화 보기'], ['달빛서점','books','책 읽기'], ['소리악기','piano','피아노 연주'], ['무지개화방','paint','그림 그리기'],
    ['바다수족관','fish','먹이 주기'], ['초록화원','water','화분 돌보기'], ['별빛전망대','sky','별 관찰하기'], ['햇살미술관','exhibit','작품 감상'],
    ['아침식당','dine','식사하기'], ['다락오락실','game','게임하기'], ['구름다방','tea','차 마시기'], ['과자공방','cook','빵 굽기'],
    ['달콤제과','cake','케이크 먹기'], ['햇살빵집','bread','생일 빵 받기'], ['봄날꽃집','bouquet','꽃다발 받기'], ['놀이터','game','카드 놀이'],
  ].map(([name, action, service], id) => ({
    ...middle([6 + id % 4 * 12, 6 + Math.floor(id / 4) * 10]), name, action, service, id,
    product: { name: merchandise[action][0], price: merchandise[action][1], food: !!merchandise[action][2] },
  }));
  const plazas = [12, 22, 32, 42].map(y => middle([28, y]));
  const HELI_HP=999999999999999999n;
  const MAX_CAR_SPEED = 30; // 180 km/h on both roads.
  const garage = middle([12,42]);
  // Clockwise loops keep each block's traffic on its own side of shared streets.
  function townTraffic() {
    const cars=[];
    for (const cx of [18.5,30.5]) for (const cy of [15.5,25.5,35.5]) {
      const path=[];
      for (let corner=0;corner<4;corner++) {
        const x=cx+(corner<2?4:-4), y=cy+(corner===0 || corner===3?-3:3);
        for (let step=0;step<=8;step++) {
          const a=(corner-1+step/8)*Math.PI/2;
          path.push({x:x+1.2*Math.cos(a),y:y+1.2*Math.sin(a),a:a+Math.PI/2});
        }
      }
      for (const start of (cy===35.5 && cx===18.5 ? [2,13] : [0,18])) {
        const id=cars.length;
        cars.push({...path[start],path,next:start+1,color:id%5,speed:1.9+(id%4)*.22,respawn:0});
      }
    }
    return cars;
  }

  function town() {
    const rows = Array.from({length:45}, (_,y) => Array.from({length:49}, (_,x) =>
      !x || x === 48 || !y || y === 44 ? '#' : '.'));
    const props = [];
    const buildings = new Map();
    for (const shop of stores) {
      for (const sign of [-1,1]) {
        props.push({x:shop.x+sign*3.85,y:shop.y+0.7,kind:'tree',height:2.75,name:'나무'});
        props.push({x:shop.x+sign*2.1,y:shop.y+0.85,kind:'flowers',height:0.39,name:'화단'});
      }
      props.push({x:shop.x-1.4,y:shop.y+0.9,kind:'lantern',height:1.35,name:'가로등'});
      for (let y = shop.y - 3.5; y < shop.y; y++)
        for (let x = shop.x - 3.5; x < shop.x + 3; x++) {
          rows[y][x] = '#';
          buildings.set(y * 49 + x, shop);
        }
    }
    for (const spot of plazas) rows[Math.floor(spot.y)][Math.floor(spot.x)] = 'c';
    for (const x of [10,14]) rows[42][x] = rows[43][x] = '#';
    const roads = rows.map((row,y) => row.map((cell,x) => {
      if (cell !== '.') return '';
      const v = [12,24,36].find(cx => Math.abs(x-cx)<=1 && y>=1 && (y<=41 || cx===12));
      const h = [10,20,30,40].find(cy => Math.abs(y-cy)<=1 && x>=2 && x<=46);
      if (v && h) return 'junction';
      if (v) return y === 42 || y === 43 ? 'parking' : 'v' + (x-v+1);
      if (h) return [9,15,21,27,33,39].includes(x) ? 'crossing' : 'h' + (y-h+1);
      return '';
    }));
    rows[42][24] = 'S';
    return { map: rows.map(row => row.join('')), buildings, traffic:townTraffic(), shops: stores.slice(), plazas: plazas.slice(), garage, roads, props, ruins:new Set(), rubble:rows.map(row=>row.map(()=>false)),
      gate: middle([24,44]), angle: -2.06, name: '햇살마을' };
  }

  function townspeople() {
    const names = ['은호','나리','다온','지민','수아','태윤','민서','지안','하늘','유리','서진','정우',
      '하람','시우','세린','다현','가온','도윤','윤슬','지호','해인','주원','다빈','태희',
      '지율','민하','승우','연우','준서','나윤','건우','미소'];
    return stores.flatMap(shop => {
      const {x,y} = shop;
      return [0,1].map(side => {
        const id = shop.id * 2 + side;
        const path = [{x:x-4.5,y:y+2},{x:x+4.5,y:y+2},{x:x+4.5,y:y-5},{x:x-4.5,y:y-5}];
        if (side) path.reverse();
        return {id, name:names[id], path, ...path[0], next:1,
          x: x + (side ? 1 : -1) * (1 + id % 4), steps:0, facing:side ? Math.PI : 0, wait:0};
      });
    });
  }

  function shopInterior(shop) {
    const display = ['#c.......c#','#c.tt.tt.c#','#..b...b..#','#.c.....c.#'][shop.id % 4];
    return {
      shop, name: shop.name, angle: -Math.PI / 2, entry: middle([5,9]),
      map: ['###########','#c.......c#','#.........#','#..ttttt..#','#.........#',
        display,'#.........#','#....S....#','#.........#','###########'],
    };
  }

  class Escape {
    constructor(level = 'normal', emit = () => {}, random = Math.random) {
      this.level = levels[level];
      this.emit = emit;
      this.random = random;
      this.lives = this.level.lives;
      this.skippedMinutes = 0;
      this.lastMealDay = -1;
      this.time = this.catches = this.alarms = this.papers = 0;
      this.load(0);
    }

    enterHome() {
      this.wanted = null;
      this.loot = 0;
      this.robbed = new Set();
      this.bag = new Map();
      this.houseMinutes = 1080;
      this.drawers = new Set();
      this.locals = townspeople();
      this.town = town();
      this.fallingHelis=[];
      this.flight=null;
      this.townTime=0;
      this.wrecks=[];
      this.highwayWrecks=new Map();
      this.airWrecks=new Map();
      this.ambulance=null;
      this.highway = null;
      this.car = {...garage,damage:0,repair:0, a:-Math.PI/2, speed:0};
      this.gifts = new Set();
      this.cake = { x: 4.5, y: 3.5, lit: true };
      this.loadHome(false);
    }

    get flightRoof() {
      const p=this.player;
      if(!p.flying || this.outsideTown)return null;
      return this.block.buildings.get(Math.floor(p.y)*this.w+Math.floor(p.x)) || null;
    }

    roofHeight(shop) {
      return 2.42+(shop.id*7%5)*.3;
    }

    get outsideTown() {
      const p=this.player;
      return p.flying && (p.x<1 || p.x>=48 || p.y<1 || p.y>=44);
    }

    get flightRoad() {
      const {x,y}=this.player;
      if(y>=1)return null;
      const meters=(1-y)/.4;
      // The three north exits converge into the three highway lanes.
      const spread=1.48+10.52*Math.max(0,1-meters/60);
      return Math.min(...[-1,0,1].map(i=>Math.abs(x-24.5-i*spread)))<3 ?
        {meters,tunnel:meters%900>=200 && meters%900<500} : null;
    }

    get roomName() {
      if(this.player.rooftop)return this.player.rooftop.name+' 옥상';
      if(this.outsideTown){
        const road=this.flightRoad;
        return road ? (road.tunnel?'햇살터널 상공 ':'무한 고속도로 상공 ')+(road.meters/1000).toFixed(2)+' km' : '마을 외곽';
      }
      const { floor, rooms, name } = this.block;
      if (this.block.hospital) {
        const {x,y}=this.player;
        return '햇살병원 · '+(y<7 ? (x<9?'응급실':'입원 병동') : y<10?'중앙 복도':x<10?'접수 로비':'대기실');
      }
      if (this.block.village && !this.block.ruins.has(garage) && away(this.player,garage)<2.5) return '남쪽 차고';
      if (this.block.village) return districts[Math.min(3, Math.floor(this.player.y / 10))];
      if (!floor) return name;
      const { x, y } = this.player;
      const room = y >= 7 && y < 12 ? '중앙 복도' : rooms[Math.floor(x / 8) + (y >= 12 ? 4 : 0)];
      return floor + '층 · ' + room;
    }

    // Choose the piece the player is looking at, even in a row of cabinets.
    homeFixture() {
      const {floor} = this.block, p = this.player;
      if ((!floor && (!this.block.outdoor || this.block.village)) || p.airborne) return null;
      let best = null, score = Infinity;
      const consider = (x, y, action) => {
        const spot = middle([x, y]), d = away(p, spot);
        const angle = Math.abs(wrap(toward(p, spot) - p.a));
        if (d > 1.85 || (angle > 1.2 && d > 0.52) || d + angle >= score) return;
        if (this.cell((p.x + spot.x) / 2, (p.y + spot.y) / 2) === '#' && d > 1.45) return;
        score = d + angle;
        best = { ...spot, action, id: [floor, x, y].join('-') };
      };
      for (let y = Math.floor(p.y) - 2; y <= Math.floor(p.y) + 2; y++) {
        for (let x = Math.floor(p.x) - 2; x <= Math.floor(p.x) + 2; x++) {
          const c = this.cell(x, y);
          if (!floor) {
            if (c === 'b' || c === 'c') consider(x, y, c === 'b' ? 'sit' : 'fountain');
            continue;
          }
          if (x <= 0 || x >= 32 || y < 0 || y > 18) continue;
          if (c === '#') {
            const wall = this.houseWall(x, y);
            if (['books','film','fish','sky','game','window'].includes(wall)) consider(x, y, wall);
            continue;
          }
          if (!low.includes(c)) continue;
          const suite = Math.floor(x / 8) + (y >= 12 ? 4 : 0);
          let action = c === 'b' ? 'sit' : c === 'c' ? 'drawer' : 'tea';
          if (floor === 1) {
            if (suite === 0 && c === 't') action = this.cake.lit ? 'wish' : 'cake';
            if (suite === 1 || suite === 2) {
              if (c === 't') action = suite === 1 ? 'cook' : 'dine';
            }
            if (suite === 3 && c === 'c') action = 'water';
            if (suite === 4 && c === 'c') action = 'film';
            if (suite === 5 && c !== 'b') action = 'books';
            if (suite === 6 && c === 't') action = 'piano';
            if (suite === 7) action = 'exhibit';
          } else {
            if (c === 'b' && x > 8 && y < 4) action = 'bed';
            if (suite === 4 && c !== 'b') action = 'game';
            if (suite === 5 && c === 't') action = 'paint';
            if (suite === 6 && c === 'c') action = 'fish';
            if (suite === 7 && c === 'c') action = 'sky';
            if (y === 1 && [1,7,9,23].includes(x)) action = 'water';
          }
          consider(x, y, action);
        }
      }
      return best;
    }

    houseWall(x, y) {
      const { floor } = this.block;
      if (x === 8 && y === 5 && this.player.x < 8) return 'stairs';
      if (y === 7 || y === 11) return x % 8 === 0 ? 'books' : 'wall';
      if (y === 18) {
        if (floor === 1 && x > 8 && x < 16) return 'books';
        if (floor === 1 && x < 8) return 'film';
        if (floor === 2 && x < 8) return 'game';
        if (floor === 2 && x > 16) return x < 24 ? 'fish' : 'sky';
      }
      if (floor === 2 && y === 0 && x < 8) return 'sky';
      if (x % 8 === 0 && x > 0 && x < 32) return y % 3 ? 'wall' : 'books';
      return (x + y) % 4 === 0 ? 'books' : (x + y) % 2 ? 'wall' : 'window';
    }

    walkTown(dt) {
      for (const person of this.locals) {
        if (person.down > 0) { person.down -= dt; continue; }
        if ((person.wait -= dt) > 0) continue;
        const next = person.path[person.next], d = away(person, next);
        const step = Math.min(d, dt * (0.78 + person.id % 5 * 0.14));
        person.facing = toward(person, next);
        person.x += Math.cos(person.facing) * step;
        person.y += Math.sin(person.facing) * step;
        person.steps += step;
        if (d <= step) {
          person.next = (person.next + 1) % person.path.length;
          person.wait = 0.6 + person.id % 3;
        }
      }
    }

    get nearbyShop() {
      return this.block.shops?.find(s => !this.block.ruins.has(s) && this.player.y > s.y && away(this.player, s) < 1.8);
    }
    get neighborInTown() {
      const p = this.player;
      return this.locals.find(person => !(person.down > 0) && away(p,person) < 1.7 &&
        Math.abs(wrap(toward(p,person) - p.a)) < 1.25 && this.clear(p,person));
    }
    get counterService() {
      const { action, service } = this.block.shop;
      if (this.gifts.has(action)) return action === 'bread'
        ? { action:'dine', service:'빵 맛보기' } : { action:'water', service:'화분 돌보기' };
      return { action, service };
    }

    get canOpenBag() {
      const p = this.player;
      return !this.block.hospital && !p.down && !p.driving && !p.flying && this.block.home && this.status === 'play' && !this.wanted && !p.bed && !p.seat && !p.meal && !p.airborne;
    }

    get purchaseError() {
      const shop = this.block.shop;
      if (!this.canOpenBag || !shop || this.homeAction !== 'counter') return '카운터에서 구매할 수 있어요';
      if (!shop.product.food && this.bag.has(shop.action)) return '이미 보유 중';
      if (this.loot < shop.product.price) return (shop.product.price - this.loot) + '코인 부족';
      return '';
    }

    buy() {
      if (this.purchaseError) return false;
      const shop = this.block.shop;
      this.loot -= shop.product.price;
      const item = this.bag.get(shop.action) || { shop, count:0 };
      item.count++;
      this.bag.set(shop.action, item);
      return true;
    }

    usePurchase(action) {
      const item = this.bag?.get(action);
      if (!this.canOpenBag || !item) return false;
      if (item.shop.product.food) {
        if (--item.count === 0) this.bag.delete(action);
        this.player.stamina = 1;
        this.player.tired = false;
        this.player.meal = 1.6;
      }
      return true;
    }

    get crimeTarget() {
      if (this.player.rooftop || this.player.flying || this.player.down || this.player.driving || this.wanted || this.player.meal || this.player.airborne || this.player.z) return null;
      const { shop, village } = this.block;
      if (shop && this.homeAction === 'counter' && !this.robbed.has('shop' + shop.id))
        return { id:'shop' + shop.id, label:'상품 훔치기', value:50 };
      if (village) {
        const person = this.neighborInTown;
        if (person && !this.robbed.has('local' + person.id))
          return { id:'local' + person.id, label:'소매치기', value:20, person };
      }
      return null;
    }

    commitCrime(target) {
      this.robbed.add(target.id);
      this.loot += target.value;
      if (target.person) target.person.wait = 2;
      this.wanted = { hidden:0, delay:this.block.shop ? 4 : 0, officers:[], refresh:0 };
      if (this.block.village) this.dispatch();
      this.emit('crime', target);
    }

    dispatch() {
      const w = this.wanted;
      w.delay = w.refresh = 0;
      w.patrols=[];
      if (this.block.shop) {
        w.officers = [{...middle([5,8]), a:-Math.PI/2, moved:0}];
        return;
      }
      this.fillTownPatrols();
      this.deployHelicopter();
      // Start the pursuit on streets connected to the scene.
      const p = this.player, distances = this.field(p);
      const spots = [];
      for (let i = 0; i < distances.length; i++) {
        if (distances[i] !== 7) continue;
        const at = middle([i % this.w, Math.floor(i / this.w)]);
        if (away(p,at) >= 4) spots.push(at);
      }
      spots.sort((a,b) => away(a,p) - away(b,p));
      const first = spots[0];
      const second = spots.find(s => away(s,first) > 6);
      w.officers = [first,second].filter(Boolean).map(s => ({...s, a:toward(s,p), moved:0}));
    }

    carImpact(person, officer) {
      if (person.down > 0 || Math.abs(this.car.speed) < 0.6 || away(this.car,person) > 0.85 || !this.clear(this.car,person)) return;
      person.down = 8;
      if (!this.wanted) {
        this.wanted = { hidden:0, delay:0, officers:[], refresh:0 };
        this.dispatch();
      }
      this.wanted.hidden = 0;
      this.emit('impact',officer);
    }

    nextFlyby() {
      return 20+this.random()*15;
    }

    deployHelicopter() {
      const w=this.wanted,p=this.player;
      if (!w || !(w.wrecks>=5) || w.helicopter || w.reinforce>0) return;
      const replacement=w.heliTaken || w.heliDestroyed || this.player.flying;
      w.heliTaken=w.heliDestroyed=false;
      const a=p.a-.45;
      w.helicopter={x:p.x+Math.cos(a)*14,y:p.y+Math.sin(a)*14,
        age:0,nextPass:this.nextFlyby(),drop:0,rotor:0,lead:38,offset:-9,yaw:1.1,bank:0};
      this.emit(replacement?'reinforcement':'helicopter');
    }

    interceptHelicopter(heli,dt) {
      const road=this.highway,p=this.player;
      if (road && (this.tunnel.inside || this.tunnel.start<42)) {
        heli.intercept=null;
        heli.drop=0;
        heli.nextPass=Math.max(heli.nextPass,heli.age+5);
        return false;
      }
      if (!heli.intercept && heli.age>=heli.nextPass) {
        heli.nextPass=heli.age+this.nextFlyby();
        const target={x:p.x+Math.cos(p.a)*6,y:p.y+Math.sin(p.a)*6};
        if (!road && (!this.fits(target.x,target.y) || !this.clear(p,target))) {
          heli.nextPass=heli.age+3;
          return false;
        }
        heli.intercept={...target,start:heli.age,offset:road?.offset,meters:road?.meters};
        this.emit('lowPass');
      }
      const pass=heli.intercept;
      if (!pass) return false;
      const age=heli.age-pass.start;
      // Ease into a short low pass, then climb back to cruising altitude.
      const duration=4.5;
      const blend=Math.max(0,Math.min(1,age/.9,(duration-age)/.9));
      heli.drop=blend*blend*(3-2*blend);
      if (age>=duration) {heli.intercept=null;return false;}
      if (road) {
        heli.offset+=(pass.offset-heli.offset)*Math.min(1,dt*5);
        heli.lead=Math.max(4,30-(road.meters-pass.meters)*.53);
      } else {
        heli.x+=(pass.x-heli.x)*Math.min(1,dt*5);
        heli.y+=(pass.y-heli.y)*Math.min(1,dt*5);
      }
      const contact=road ? heli.lead<=5 && Math.abs(heli.offset-road.offset)<2 :
        away(p,heli)<1.65 && this.clear(p,heli);
      if (!p.driving || heli.drop<.8 || !contact || Math.abs(this.car.speed)<1) return false;
      this.wanted.helicopter=null;
      this.wanted.heliDestroyed=true;
      this.wanted.kills=(this.wanted.kills||0)+1;
      this.wanted.reinforce=4;
      this.wanted.hidden=0;
      if (road) {
        this.recordHighwayWreck({helicopter:true,side:heli.offset-road.offset,force:1});
      } else {
        this.wrecks.push({x:heli.x,y:heli.y,a:heli.yaw,helicopter:true,force:1,
          start:this.townTime,dx:Math.cos(p.a),dy:Math.sin(p.a),spin:1});
      }
      this.damageCar(road || this.car,true);
      this.emit('heliCrash');
      return true;
    }

    recordHighwayWreck(hit) {
      const road=this.highway;
      const wreck={...hit,age:0,meters:road.meters,offset:road.offset+hit.side};
      road.impact=wreck;
      const section=Math.floor(road.meters/100);
      if (!this.highwayWrecks.has(section)) this.highwayWrecks.set(section,[]);
      this.highwayWrecks.get(section).push(wreck);
    }

    *nearbyWrecks() {
      const section=Math.floor(this.highway.meters/100);
      for(let i=section-1;i<=section+2;i++) yield* this.highwayWrecks.get(i) || [];
    }

    flyHelicopter(dt) {
      const heli=this.wanted?.helicopter;
      if (!heli) return false;
      heli.age+=dt;
      if (this.interceptHelicopter(heli,dt)) return false;
      let pan=0, distance=0;
      if (this.highway) {
        const road=this.highway;
        const target=road.offset+Math.sin(heli.age*.76-1.3)*9;
        if (!heli.intercept) heli.offset+=(target-heli.offset)*dt*2;
        if (!heli.intercept) heli.lead+=(29+5*Math.cos(heli.age*.65)-heli.lead)*dt;
        pan=(heli.offset-road.offset)/12;
        distance=heli.lead/3;
        if (this.tunnel.inside) return false;
      } else {
        const p=this.player, a=p.a+.47*Math.sin(heli.age*.68-1.25);
        const x=p.x+Math.cos(a)*9, y=p.y+Math.sin(a)*9;
        const fraction=Math.min(1,dt*13/Math.max(.01,Math.hypot(x-heli.x,y-heli.y)));
        if (!heli.intercept) heli.x+=(x-heli.x)*fraction;
        if (!heli.intercept) heli.y+=(y-heli.y)*fraction;
        distance=away(heli,p);
        pan=Math.sin(toward(p,heli)-p.a);
      }
      const heading=Math.max(-1.45,Math.min(1.45,-pan*1.65+.72*Math.cos(heli.age*.72-1.2)));
      const turn=heading-heli.yaw;
      heli.bank+=(Math.max(-.25,Math.min(.25,-turn*.7))-heli.bank)*Math.min(1,dt*4);
      heli.yaw+=turn*Math.min(1,dt*3);
      if ((heli.rotor-=dt)<=0 && distance<24) {
        this.emit('rotor',{pan,level:1-distance/27});
        heli.rotor=.48;
      }
      return !this.highway && distance<14 && this.clear(heli,this.player);
    }

    get patrolLimit() {
      return Math.min(5,this.wanted?.wrecks || 1);
    }

    fillTownPatrols() {
      const cars=this.wanted.patrols ??= [];
      for(let i=cars.length;i<this.patrolLimit;i++) this.sendPatrol();
    }

    sendPatrol() {
      const p=this.player, distances=this.field(p);
      let best=Infinity, start;
      for(let i=0;i<distances.length;i++){
        if(distances[i]<5 || distances[i]>12) continue;
        const at=middle([i%this.w,Math.floor(i/this.w)]);
        if (this.wanted.patrols.some(c=>away(c,at)<2.5)) continue;
        const road=this.block.roads[Math.floor(at.y)][Math.floor(at.x)];
        const score=Math.abs(away(p,at)-7)+4*Math.cos(toward(p,at)-p.a)
          +(road?0:5)+(this.clear(at,p)?0:4)
          +(this.block.traffic.some(c=>!c.respawn && away(c,at)<1.6)?8:0);
        if(score<best){best=score;start=at;}
      }
      if(!start) return;
      const patrol={...start,a:toward(start,p),moved:0,speed:0,siren:0,refresh:0};
      this.aim(patrol,p);
      this.wanted.patrols.push(patrol);
    }

    drivePatrol(dt,patrol,index) {
      const p=this.player;
      if (!patrol || !this.block.village) return false;
      const gap=away(patrol,p);
      const sees=gap<16 && this.clear(patrol,p,p.crouch);
      patrol.refresh-=dt;
      if (patrol.refresh<=0 && (sees || gap<9)) {
        this.aim(patrol,p);
        patrol.refresh=.18;
      }
      const stop=(p.driving?2.3:1.8)+index*1.8;
      const target=Math.min(p.driving?21:5,Math.max(0,(gap-stop)*3));
      patrol.speed+=Math.max(-30*dt,Math.min(12*dt,target-patrol.speed));
      if (gap>stop) this.walk(patrol,Math.min(patrol.speed,(gap-stop)/dt),dt);
      else this.face(patrol,toward(patrol,p),dt);
      if (!index && (patrol.siren-=dt)<=0 && gap<20) {
        this.emit('pursuitSiren',gap/0.6);
        patrol.siren=2.1;
      }
      return sees;
    }

    pursueInTown(dt) {
      const w = this.wanted, p = this.player;
      if (w.delay > 0) {
        w.delay -= dt;
        if (w.delay <= 0) this.dispatch();
        return;
      }
      for (const o of w.officers) {
        if (o.down > 0) o.down -= dt;
        else if (p.driving) this.carImpact(o,true);
      }
      let spotted=this.block.village && this.flyHelicopter(dt);
      for (const [index,car] of (w.patrols || []).entries()) {
        if (this.drivePatrol(dt,car,index)) spotted=true;
      }
      const visible = spotted || w.officers.some(o => !(o.down > 0) && away(p,o) < 9 && this.clear(o,p,p.crouch));
      w.hidden = visible || this.block.shop ? 0 : w.hidden + dt;
      if (w.hidden >= 6) {
        this.wanted = null;
        this.emit('escapedPolice');
        return;
      }
      w.refresh -= dt;
      for (const o of w.officers) {
        if (o.down > 0) continue;
        if (!o.route || (w.refresh <= 0 && (visible || this.block.shop))) this.aim(o,p);
        this.walk(o, this.level.chase * 0.85, dt);
        if (p.driving) this.carImpact(o,true);
        if (!p.driving && !(o.down > 0) && away(o,p) < 0.72 && this.clear(o,p)) {
          this.status = 'arrested';
          this.wanted = null;
          this.loot = 0;
          this.bag.clear();
          this.emit('arrested');
          return;
        }
      }
      if (w.refresh <= 0) w.refresh = 0.25;
    }

    smashTown(x,y) {
      const town = this.block;
      const removeCell = (a,b) => {
        town.rubble[b][a] = true;
        this.cells[b][a] = '.';
        town.map[b] = this.cells[b].join('');
      };
      const burst = (at,name) => {
        this.bursts.push({x:at.x,y:at.y,start:this.clock});
        this.emit('smash',name);
      };
      for (const prop of town.props) {
        if (prop.broken || Math.hypot(prop.x-x,prop.y-y) > 0.59) continue;
        prop.broken = true;
        town.rubble[Math.floor(prop.y)][Math.floor(prop.x)] = true;
        burst(prop,prop.name);
      }
      for (const i of [-0.42,0.42]) for (const j of [-0.42,0.42]) {
        const a=Math.floor(x+i), b=Math.floor(y+j);
        if (a<=0 || b<=0 || a>=this.w-1 || b>=this.h-1 || !this.blocked(a,b)) continue;
        const shop=town.buildings.get(b*this.w+a);
        if (shop) {
          town.ruins.add(shop);
          for (const [key,owner] of town.buildings) {
            if (owner!==shop) continue;
            removeCell(key%this.w,Math.floor(key/this.w));
            town.buildings.delete(key);
          }
          for (const offset of [-2,0,2]) this.bursts.push({x:shop.x+offset,y:shop.y-1,start:this.clock});
          if (!this.wanted) {
            this.wanted = {hidden:0,delay:0,officers:[],refresh:0};
            this.dispatch();
          }
          this.wanted.hidden=0;
        } else if (this.cell(a,b)==='c') {
          town.ruins.add(town.plazas.find(p=>Math.floor(p.x)===a && Math.floor(p.y)===b));
          removeCell(a,b);
        } else {
          town.ruins.add(garage);
          for (const col of [10,14]) for (const row of [42,43]) removeCell(col,row);
        }
        burst(middle([a,b]),shop?.name || (b>=42 && [10,14].includes(a) ? '차고' : '분수'));
        this.car.speed *= 0.72;
      }
    }

    callAmbulance(vehicle) {
      const p=this.player;
      // Approach on a clear stretch of the nearest street, beside the crash.
      let best=null;
      for (const [dx,dy] of near) {
        for (const offset of [-1.65,1.65,0]) {
          const x=p.x+dx*3.65-dy*offset, y=p.y+dy*3.65+dx*offset;
          let length=0;
          for (;length<13;length+=.5) {
            const a=x+dx*length,b=y+dy*length;
            if (!this.block.roads[Math.floor(b)]?.[Math.floor(a)] ||
                this.blocked(a+.55,b+.55) || this.blocked(a-.55,b-.55) ||
                Math.hypot(a-vehicle.x,b-vehicle.y)<1.55) break;
          }
          const score=length+(dx*Math.cos(p.a)+dy*Math.sin(p.a))*3;
          if (length>1 && (!best || score>best.score)) best={x,y,dx,dy,length:length-.5,score};
        }
      }
      const route=best || {x:vehicle.x,y:vehicle.y,dx:Math.cos(vehicle.a),dy:Math.sin(vehicle.a),length:0};
      const {x,y,dx,dy,length}=route;
      this.ambulance={route,x:x+dx*length,y:y+dy*length,a:Math.atan2(-dy,-dx),elapsed:0};
    }

    rescue(dt,input) {
      const van=this.ambulance, p=this.player;
      const {x,y,dx,dy,length}=van.route;
      van.elapsed+=dt;
      const remaining=length*Math.max(0,1-van.elapsed/4);
      van.x=x+dx*remaining;
      van.y=y+dy*remaining;
      if (van.elapsed<4 && !input.turn) p.a=wrap(p.a+wrap(toward(p,van)-p.a)*Math.min(1,dt*4));
      else p.a=wrap(p.a+(input.turn||0));
      if (van.elapsed>=4 && !van.arrived) {
        van.arrived=true;
        this.emit('ambulanceArrived');
      }
      if (van.elapsed<6) return;
      this.ambulance=null;
      this.admitHospital();
    }

    admitHospital() {
      this.load(blocks.length,{
        home:true,hospital:true,name:'햇살병원 · 응급실',angle:-Math.PI/2,
        entry:middle([4,16]),
        map:[
          '###################',
          '#........#........#',
          '#........#.b..b.b.#',
          '#........#.b..b.b.#',
          '#........#........#',
          '#...S....#........#',
          '#..b.....#........#',
          '###...######...####',
          '#.................#',
          '#.................#',
          '###...######...####',
          '#........#........#',
          '#......c.#..bb.bb.#',
          '#......c..........#',
          '#......c.#..bb.bb.#',
          '#........#........#',
          '###################'
        ],
        hides:[],lamps:[],guards:[],need:0
      });
      this.exit=null;
      this.coins=0;
      const patrol=(role,speed,points)=>{
        const path=points.map(([x,y])=>({x,y}));
        return {...path[0],role,speed,path,next:1,a:toward(path[0],path[1]),steps:0,wait:0};
      };
      this.block.people=[
        patrol('doctor',1.08,[[5.35,3.36],[5.35,8.5],[13.3,8.5],[13.3,4.6],[16.4,4.6],[13.3,4.6],[13.3,8.5],[5.35,8.5]]),
        patrol('doctor',.93,[[14.6,5.2],[11,5.2],[11,6.3],[17,6.3],[17,5.2]]),
        patrol('nurse',1.22,[[2.2,2],[6.9,2],[6.9,5],[5.5,5],[5.5,2],[2.2,2],[2.2,5]]),
        patrol('nurse',1.16,[[8.45,13.45],[8.45,11.6],[5.1,11.6],[5.1,9.4],[13.8,9.4],[13.8,11.5],[13.8,9.4],[5.1,9.4],[5.1,11.6],[8.45,11.6]]),
        patrol('patient',.65,[[12.6,5.6],[12.6,8.9],[7,8.9],[12.6,8.9]]),
        patrol('patient',.74,[[2,12],[5.7,12],[5.7,14.7],[2,14.7]]),
        patrol('patient',.68,[[11,13.5],[16.6,13.5],[11,13.5],[11,11.5],[13.2,11.5],[13.2,8.3],[13.2,11.5],[11,11.5]])
      ];
      const equipment=(kind,x,y,height,label)=>({kind,x,y,height,label,radius:.25,medical:true});
      this.furniture.push(
        equipment('monitor',3.1,3.12,1,'심전도 모니터'),
        equipment('iv',6.1,3.8,1.12,'수액 거치대'),
        equipment('cart',1.55,4.6,.82,'응급 카트'),
        equipment('chair',2.1,8.5,.82,'휠체어'),
        equipment('chair',6.45,13.4,.82,'휠체어'),
        equipment('cart',16.2,8.8,.82,'응급 카트'),
        ...[10.5,13.5,15.5].map(x=>equipment('monitor',x,2.4,.92,'심전도 모니터')),
        ...[12.4,15.5,17.55].map(x=>equipment('iv',x,3.55,1.12,'수액 거치대'))
      );
      this.player.inTreatment=true;
      this.emit('hospital');
    }

    walkHospital(dt) {
      for (const person of this.block.people) {
        const target=person.path[person.next];
        if ((person.wait-=dt)>0) continue;
        const dist=away(person,target), step=Math.min(dist,person.speed*dt);
        const a=toward(person,target);
        const at={x:person.x+Math.cos(a)*step,y:person.y+Math.sin(a)*step};
        if (away(at,this.player)<.68 && away(at,this.player)<away(person,this.player)) {
          this.face(person,toward(person,this.player),dt);
          person.wait=.18;
          continue;
        }
        this.face(person,a,dt);
        Object.assign(person,at);
        person.steps+=step;
        if (step>=dist) {
          person.next=(person.next+1)%person.path.length;
          person.wait=person.role==='patient'?1.6:.85;
        }
      }
    }

    get nearbyEquipment() {
      const p=this.player;
      return this.furniture.find(f=>f.medical && away(p,f)<1.6 &&
        Math.abs(wrap(toward(p,f)-p.a))<.85 && this.clear(p,f));
    }

    reportCollision(vehicle) {
      const dx=Math.cos(vehicle.a), dy=Math.sin(vehicle.a);
      for (let i=0;i<6;i++) {
        const x=this.player.x+dx*.18,y=this.player.y+dy*.18;
        if (!this.fits(x,y)) break;
        Object.assign(this.player,{x,y});
      }
      Object.assign(this.player,{down:true,moving:false,running:false,crouch:false,
        airborne:false,z:0,vz:0,spin:0});
      const driver={x:vehicle.x+dx*.4+dy*.95,y:vehicle.y+dy*.4-dx*.95};
      const officer={x:driver.x-dx*5,y:driver.y-dy*5,a:vehicle.a,moved:0};
      if (!this.fits(officer.x,officer.y)) {
        const at=vehicle.path.find(point=>away(point,driver)>4);
        Object.assign(officer,at);
      }
      this.aim(officer,driver);
      vehicle.incident={driver,officer,arrested:false,hold:2};
      this.callAmbulance(vehicle);
      this.emit('pedestrianHit');
    }

    arrestDriver(vehicle,dt) {
      const scene=vehicle.incident;
      const {officer,driver}=scene;
      if (!scene.arrested) {
        this.walk(officer,2.7,dt);
        if (away(officer,driver)>.72) return;
        scene.arrested=true;
        officer.a=toward(officer,driver);
        this.emit('driverArrested');
      } else if ((scene.hold-=dt)<=0) {
        vehicle.incident=null;
        vehicle.respawn=10;
      }
    }

    moveTraffic(dt) {
      const {traffic}=this.block, p=this.player;
      for (const vehicle of traffic) {
        if (vehicle.incident) {
          this.arrestDriver(vehicle,dt);
          continue;
        }
        if (vehicle.respawn>0) {
          vehicle.respawn=Math.max(0,vehicle.respawn-dt);
          if (vehicle.respawn) continue;
          const index=vehicle.path.findIndex(at=>away(at,p)>8 && away(at,this.car)>2 &&
            traffic.every(other=>other===vehicle || other.respawn || away(other,at)>2));
          if (index<0) { vehicle.respawn=1; continue; }
          Object.assign(vehicle,vehicle.path[index],{next:(index+1)%vehicle.path.length});
        }
        const target=vehicle.path[vehicle.next], distance=away(vehicle,target);
        const fraction=Math.min(1,dt*vehicle.speed/Math.max(distance,0.0001));
        const at={x:vehicle.x+(target.x-vehicle.x)*fraction,y:vehicle.y+(target.y-vehicle.y)*fraction};
        const approaching=(obstacle,radius)=>away(at,obstacle)<radius && away(at,obstacle)<away(vehicle,obstacle);
        if (((p.driving || p.down) && approaching(p,1.35)) || approaching(this.car,1.55) ||
            this.locals.some(person=>!(person.down>0) && approaching(person,1.12)) ||
            traffic.some(other=>other!==vehicle && !other.respawn && other.path===vehicle.path && approaching(other,1.95))) continue;
        if (!p.down && !p.driving && !p.flying && !p.rooftop && approaching(p,1.2)) {
          const dx=p.x-at.x, dy=p.y-at.y;
          const forward=dx*Math.cos(vehicle.a)+dy*Math.sin(vehicle.a);
          const lateral=dy*Math.cos(vehicle.a)-dx*Math.sin(vehicle.a);
          if (forward>0 && forward<.98 && Math.abs(lateral)<.61) {
            this.reportCollision(vehicle);
            continue;
          }
        }
        vehicle.a=wrap(vehicle.a+wrap(target.a-vehicle.a)*fraction);
        Object.assign(vehicle,at);
        if (fraction===1) vehicle.next=(vehicle.next+1)%vehicle.path.length;
      }
    }

    hitTraffic(vehicle) {
      const car=this.car;
      if (vehicle.respawn || vehicle.incident || Math.abs(car.speed)<0.6) return;
      // Test both cars' oriented footprints, including side impacts in a turn.
      const delta=car.a-vehicle.a;
      const c=Math.abs(Math.cos(delta)), s=Math.abs(Math.sin(delta));
      const dx=vehicle.x-car.x, dy=vehicle.y-car.y;
      for (const a of [car.a,vehicle.a]) {
        if (Math.abs(dx*Math.cos(a)+dy*Math.sin(a))>.78*(1+c)+.45*s ||
            Math.abs(dy*Math.cos(a)-dx*Math.sin(a))>.45*(1+c)+.78*s) return;
      }
      const patrol=this.wanted?.patrols?.includes(vehicle) || false;
      if (patrol) {
        this.wanted.patrols=this.wanted.patrols.filter(c=>c!==vehicle);
        this.wanted.wrecks=(this.wanted.wrecks || 0)+1;
        this.wanted.hidden=0;
      } else vehicle.respawn=10;
      this.bursts.push({x:vehicle.x,y:vehicle.y,start:this.clock});
      const force=Math.min(1,Math.abs(car.speed)/18);
      const a=toward(car,vehicle);
      this.wrecks.push({x:vehicle.x,y:vehicle.y,a:vehicle.a,color:vehicle.color,patrol,
        force,start:this.townTime,dx:Math.cos(a),dy:Math.sin(a),spin:Math.sin(a-vehicle.a)>=0?1:-1});
      this.damageCar(car,patrol);
    }

    reportVehicleDamage() {
      const first=!this.wanted;
      if (first) this.wanted={hidden:0,delay:0,officers:[],refresh:0};
      this.wanted.hidden=0;
      this.wanted.wrecks=(this.wanted.wrecks || 0)+1;
      if (this.highway) {
        this.startHighwayPatrol();
      } else if (first) {
        this.dispatch();
      } else {
        this.fillTownPatrols();
        for (const officer of this.wanted.officers) this.aim(officer,this.player);
        for (const cop of this.wanted.patrols) this.aim(cop,this.player);
      }
      this.deployHelicopter();
    }

    damageCar(state,patrol=false) {
      if (!patrol) this.reportVehicleDamage();
      state.damage++;
      this.car.speed*=0.35;
      if (state.damage>=3) {
        this.car.speed=0;
        state.repair=3;
      }
      this.emit(patrol?'patrolCrash':'trafficCrash',state.damage);
      this.deployHelicopter();
    }

    get tunnel() {
      if (!this.highway) return null;
      const phase=this.highway.meters%900;
      const start=phase<500 ? 200-phase : 1100-phase;
      return {start,end:start+300,inside:start<=0};
    }

    enterHighway(exitX) {
      const traffic = [];
      for (let lane=0;lane<3;lane++) {
        for (let slot=0;slot<4;slot++) {
          traffic.push({bus:lane===2 && slot%2===0,offset:(lane-1)*3.7, gap:[20,36,13][lane]+slot*90,
            speed:[33,24,19][lane], color:(lane+slot)%5, broken:false});
        }
      }
      if (this.wanted?.helicopter) Object.assign(this.wanted.helicopter,{intercept:null,drop:0,nextPass:Math.max(this.wanted.helicopter.nextPass,this.wanted.helicopter.age+5)});
      this.highway = {exitX,meters:0,offset:0,traffic,patrols:[],damage:0,repair:0,impact:null};
      if (this.wanted) this.startHighwayPatrol();
      this.emit('highway',true);
    }

    startHighwayPatrol() {
      this.wanted.hidden=0;
      this.deployHelicopter();
      const road=this.highway;
      while (road.patrols.length<this.patrolLimit) {
        const i=road.patrols.length;
        const lane=[0,-1,1,-1,1][i];
        road.patrols.push({gap:18+i*3,offset:lane?lane*3.7:road.offset,lane,
          speed:Math.min(42,this.car.speed/0.6+8),siren:0});
      }
    }

    updateTraffic(dt,previousOffset) {
      const road=this.highway, car=this.car;
      for(const wreck of this.nearbyWrecks()) wreck.age=Math.min(4,wreck.age+dt);
      if (road.impact?.age>1.2) road.impact=null;
      const speed=car.speed/0.6;
      for (const other of road.traffic) {
        const before=other.gap;
        other.gap+=(other.speed-speed)*dt;
        // Reuse cars beyond the visible stretch, including after a wreck.
        if (other.gap < -30 || other.gap > 330) {
          other.gap+=other.gap<0 ? 360 : -360;
          other.broken=false;
          other.hidden=false;
          other.color=(other.color+2)%5;
          continue;
        }
        const width=other.bus ? 2.2 : 1.82;
        if (other.broken || other.hidden || Math.abs(other.offset-road.offset)>width) continue;
        const cuttingIn=Math.abs(other.offset-previousOffset)>width;
        if (!cuttingIn && before<0 && other.gap>-(other.bus?9:6)) {
          // Skip blocked spawns from behind without bunching up future traffic.
          other.hidden=true;
          continue;
        }
        if (road.repair || Math.abs(other.gap)>(other.bus?7.2:4.3) || (!cuttingIn && speed<=other.speed)) continue;
        other.broken=true;
        this.recordHighwayWreck({side:other.offset-road.offset,color:other.color,bus:other.bus,
          force:Math.min(1,Math.abs(speed-other.speed)/22)});
        this.damageCar(road);
      }
    }

    pursueOnHighway(dt) {
      const road=this.highway;
      if (!road.patrols.length) return;
      this.flyHelicopter(dt);
      for (const [index,patrol] of road.patrols.entries()) {
        this.followHighway(dt,patrol,index);
      }
      if (road.patrols.every(c=>c.gap>=60)) {
        road.patrols=[];
        this.wanted=null;
        this.emit('escapedPolice');
      }
    }

    followHighway(dt,patrol,index) {
      const road=this.highway;
      const speed=this.car.speed/0.6;
      const lane=patrol.lane?patrol.lane*3.7:road.offset;
      const steer=Math.max(-4,Math.min(4,(lane-patrol.offset)*2));
      patrol.offset+=steer*dt;
      // Match the player's speed at close range and accelerate to close a gap.
      const target=Math.max(0,Math.min(42,speed+(patrol.gap-6-index*3)*1.35));
      patrol.speed+=Math.max(-32*dt,Math.min(10*dt,target-patrol.speed));
      patrol.gap+=dt*(speed-patrol.speed);
      if (patrol.gap<5+index*3) {
        patrol.gap=5+index*3;
        patrol.speed=Math.min(speed,patrol.speed);
      }
      if (!index && (patrol.siren-=dt)<=0) {
        patrol.siren=2.1;
        this.emit('pursuitSiren',patrol.gap);
      }
    }

    driveHighway(dt,input) {
      const road=this.highway, car=this.car;
      if (input.use) {
        const exit={x:road.exitX,y:2.5,a:Math.PI/2};
        Object.assign(car,exit,{speed:0,wheel:0,stopped:false});
        Object.assign(this.player,exit);
        this.highway=null;
        if (this.wanted?.helicopter) Object.assign(this.wanted.helicopter,{intercept:null,drop:0,nextPass:Math.max(this.wanted.helicopter.nextPass,this.wanted.helicopter.age+5)});
        if (this.wanted) this.dispatch();
        this.emit('highway',false);
        return;
      }
      const previousOffset=road.offset;
      if (road.repair>0) {
        road.repair=Math.max(0,road.repair-dt);
        if (!road.repair) {
          road.damage=0;
          this.emit('repaired');
        }
        this.updateTraffic(dt,previousOffset);
        this.pursueOnHighway(dt);
        return;
      }
      const brake=input.run || input.throw || input.y<0;
      car.speed=Math.max(0,Math.min(MAX_CAR_SPEED,car.speed+dt*(brake?-22:input.y>0?7*input.y:-3)));
      const steer=Math.max(-1,Math.min(1,(input.x||0)+(input.turn||0)/Math.max(0.001,dt*2)));
      car.wheel+=(steer-car.wheel)*Math.min(1,dt*9);
      road.offset=Math.max(-4.7,Math.min(4.7,road.offset+steer*dt*Math.min(6,car.speed)));
      road.meters+=car.speed*dt/0.6;
      this.updateTraffic(dt,previousOffset);
      this.pursueOnHighway(dt);
    }

    drive(dt, input) {
      const car = this.car, p = this.player;
      const steer = Math.max(-1, Math.min(1, input.x || 0));
      const wheel = Math.max(-1,Math.min(1,steer + (input.turn || 0)/Math.max(dt*2,0.001)));
      car.wheel = (car.wheel || 0) + (wheel - (car.wheel || 0))*Math.min(1,dt*9);
      car.a = wrap(car.a + steer * dt * 1.85 + (input.turn || 0));
      const throttle = Math.max(-1, Math.min(1, input.y || 0));
      const brake = input.use || input.run || input.throw;
      const goal = brake || car.repair ? 0 : throttle * (throttle < 0 ? 3.2 : MAX_CAR_SPEED);
      // Keep parking speeds gentle, then reach top speed within a town straight.
      const rate = brake ? 48 : throttle < 0 && car.speed > 0 ? 36 :
        throttle > 0 && car.speed >= 7 ? 20 : throttle ? 6 : 12;
      car.speed += Math.sign(goal-car.speed) * Math.min(Math.abs(goal-car.speed), rate*dt);
      const dx = Math.cos(car.a), dy = Math.sin(car.a);
      const x = car.x + dx*car.speed*dt, y = car.y + dy*car.speed*dt;
      if (!input.use && car.speed>0 && y<1.7 && y<car.y) {
        const exitX=[12.5,24.5,36.5].find(center=>Math.abs(x-center)<1.5);
        if (exitX) return this.enterHighway(exitX);
      }
      if (Math.abs(car.speed)>=0.6) this.smashTown(x,y);
      const clear = [-0.42,0.42].every(i => [-0.42,0.42].every(j => !this.blocked(x+i,y+j)));
      if (!clear) {
        // Land at the boundary so holding the throttle cannot restart the car into it.
        if (x<1.42 || x>=this.w-1.42) car.x=Math.max(1.420001,Math.min(this.w-1.420001,x));
        if (y<1.42 || y>=this.h-1.42) car.y=Math.max(1.420001,Math.min(this.h-1.420001,y));
        if (!car.stopped && car.speed) this.emit('brake');
        car.speed = 0;
      } else {
        car.x = x;
        car.y = y;
      }
      car.stopped = !clear;
      for (const cop of this.wanted?.patrols || []) this.hitTraffic(cop);
      for (const vehicle of this.block.traffic) this.hitTraffic(vehicle);
      for (const person of this.locals) this.carImpact(person,false);
      Object.assign(p,{x:car.x,y:car.y,a:car.a});
      if (input.use) {
        car.speed = 0;
        for (const angle of [Math.PI/2,-Math.PI/2,Math.PI,0]) {
          const a = car.a + angle;
          const at = {x:car.x+Math.cos(a)*1.35,y:car.y+Math.sin(a)*1.35};
          if (!this.fits(at.x,at.y) || this.locals.some(i=>away(i,at)<0.5)) continue;
          Object.assign(p,at,{driving:false,a:wrap(a+Math.PI)});
          this.emit('driving', false);
          return;
        }
        this.emit('noParking');
      }
    }

    get boardableHeli() {
      const p=this.player,h=this.wanted?.helicopter,r=this.highway;
      if (!this.block.village || p.flying || p.down || p.airborne || p.meal) return null;
      if (h?.drop>=.8 && (r ? h.lead<=9 && Math.abs(h.offset-r.offset)<2.5 :
          away(p,h)<=6.6 && this.clear(p,h))) return h;
      if(p.roofJump)return null;
      if(p.rooftop)return away(p,this.flight)<2 ? this.flight : null;
      return !r && this.flight && !this.flight.roof && away(p,this.flight)<2 && this.clear(p,this.flight) ? this.flight : null;
    }

    boardHelicopter() {
      const h=this.boardableHeli,p=this.player;
      if (!h) return;
      if (h!==this.flight) {
        this.wanted.helicopter=null;
        this.wanted.heliTaken=true;
        this.wanted.reinforce=3;
      }
      if (this.highway) {
        const {meters,offset}=this.highway;
        this.driveHighway(0,{use:true});
        Object.assign(p,{x:24.5+offset*.4,y:1-meters*.4,a:-Math.PI/2});
      }
      else Object.assign(p,{x:h.x,y:h.y});
      if(!this.wanted)this.wanted={hidden:0,delay:0,officers:[],patrols:[],refresh:0,wrecks:5,reinforce:3};
      this.wanted.wrecks=Math.max(5,this.wanted.wrecks||0);
      this.wanted.hidden=0;
      const chase=this.wanted.helicopter;
      if(chase)Object.assign(chase,{drop:0,intercept:null,attackAt:2,volley:null,shot:null});
      this.car.speed=0;
      const altitude=p.rooftop ? this.roofHeight(p.rooftop) : 1;
      Object.assign(p,{rooftop:null,flying:true,driving:false,z:0,crouch:false});
      this.flight={x:p.x,y:p.y,hp:h===this.flight?h.hp:HELI_HP,altitude,age:0,bank:0,yaw:Math.PI,rotor:0,speed:0};
      this.emit('pilot');
    }

    landingSpot() {
      const p=this.player;
      const clear=(x,y)=>this.fits(x,y) && away({x,y},this.car)>1 &&
        !this.block.traffic.some(v=>!v.respawn && away({x,y},v)<1);
      if (!clear(p.x,p.y)) return null;
      for(let i=0;i<8;i++){
        const a=p.a+i*Math.PI/4,x=p.x+1.5*Math.cos(a),y=p.y+1.5*Math.sin(a);
        if(x>p.x-1.4 && clear(x,y) && this.clear(p,{x,y})) return {x,y,a:wrap(a+Math.PI)};
      }
      return null;
    }

    startRoofJump() {
      const p=this.player,r=p.rooftop;
      // Prefer the edge the player faces when two edges are equally close.
      const edges=[
        [1,0,r.x+3.5-p.x],[-1,0,p.x-r.x+3.5],
        [0,1,r.y+.5-p.y],[0,-1,p.y-r.y+3.5]
      ];
      const score=([x,y,d])=>d-.2*(x*Math.cos(p.a)+y*Math.sin(p.a));
      edges.sort((a,b)=>score(a)-score(b));
      const height=this.roofHeight(r),speed=3.8,gravity=12;
      const duration=(speed+Math.sqrt(speed*speed+2*gravity*height))/gravity;
      for(const [dx,dy,d] of edges){
        if(d>1.25)continue;
        for(const gap of [1.4,1,.65]){
          const x=p.x+dx*(d+gap),y=p.y+dy*(d+gap);
          if(!this.fits(x,y) || away(this.car,{x,y})<1)continue;
          p.roofJump={x,y,fromX:p.x,fromY:p.y,height,speed,gravity,duration,time:0};
          p.a=Math.atan2(dy,dx);
          p.airborne=true;
          p.z=height;
          this.emit('jump');
          return;
        }
      }
      this.emit('roofEdge');
    }

    clearOfHelicopter(x,y) {
      const f=this.flight;
      if(!this.block.village || !f?.landed || f.roof!==this.player.rooftop && (f.roof || this.player.rooftop))return true;
      const lateral=Math.abs(y-f.y);
      return lateral>.89 || x<f.x-1.94 || x>f.x+1.18 || (x<f.x-.52 && lateral>.35);
    }

    walkRoof(dt,input) {
      const p=this.player,r=p.rooftop;
      if(p.roofJump){
        const j=p.roofJump,t=j.time=Math.min(j.duration,j.time+dt);
        p.a=wrap(p.a+(input.turn||0));
        p.x=j.fromX+(j.x-j.fromX)*t/j.duration;
        p.y=j.fromY+(j.y-j.fromY)*t/j.duration;
        p.z=Math.max(0,j.height+j.speed*t-j.gravity*t*t/2);
        if(t>=j.duration){
          Object.assign(p,{x:j.x,y:j.y,z:0,vz:0,airborne:false,rooftop:null,roofJump:null});
          this.emit('land');
        }
        return;
      }
      if(input.jump || input.throw)return this.startRoofJump();
      if(input.use && this.boardableHeli)return this.boardHelicopter();
      p.a=wrap(p.a+(input.turn||0)+(input.back?Math.PI:0));
      const x=(input.x||0)*dt*2.6,y=(input.y||0)*dt*2.6;
      const cx=p.x+Math.cos(p.a)*y-Math.sin(p.a)*x;
      const cy=p.y+Math.sin(p.a)*y+Math.cos(p.a)*x;
      const free=(x,y)=>this.clearOfHelicopter(x,y);
      if(free(cx,p.y))p.x=Math.max(r.x-3.2,Math.min(r.x+3.2,cx));
      if(free(p.x,cy))p.y=Math.max(r.y-3.2,Math.min(r.y+.2,cy));
    }

    *flightTraffic(){
      const meters=(1-this.player.y)/.4;
      if(meters<-230 || Math.abs(this.player.x-24.5)>120)return;
      for(let lane=-1;lane<=1;lane++){
        const step=lane===1?58:36,lead=this.townTime*[33,24,19][lane+1]+18*lane;
        const start=Math.ceil((Math.max(0,meters-210)-lead)/step);
        for(let n=start;n*step+lead<meters+230;n++){
          const m=n*step+lead,id=lane+'/'+n;
          if(this.airWrecks.has(id) || (m%900>=200 && m%900<500))continue;
          yield {id,n,x:24.5+lane*(1.48+10.52*Math.max(0,1-m/60)),y:1-m*.4,bus:lane===1 && n%2===0};
        }
      }
    }

    get flightPitch(){
      return .12+Math.min(1,this.flight.altitude/38)*.84;
    }

    get pursuers(){
      const w=this.wanted;
      return w?.helicopter ? [w.helicopter,...(w.wing||[])] : [];
    }

    updateFallingHelis(dt){
      for(const h of this.fallingHelis){
        h.age+=dt;
        h.fall+=dt;
        h.z-=dt*8*h.fall;
        h.yaw+=dt*4;
        h.bank+=dt*2.3;
        if(h.z>0)continue;
        this.bursts.push({x:h.x,y:h.y,start:this.clock});
        this.wrecks.push({x:h.x,y:h.y,a:h.yaw,helicopter:true,force:0,start:this.townTime,dx:0,dy:0,spin:0});
        this.emit('impactHeli');
      }
      if(this.fallingHelis.length)this.fallingHelis=this.fallingHelis.filter(h=>h.z>0);
    }

    chaseFlight(dt){
      const w=this.wanted;
      if(!w?.helicopter)return;
      const limit=Math.min(5,1+(w.kills||0));
      w.wing??=[];
      if(!w.reinforce && w.wing.length+1<limit){
        const p=this.player,a=p.a+(w.wing.length%2?-.6:.6);
        w.wing.push({x:p.x+14*Math.cos(a),y:p.y+14*Math.sin(a),age:0,
          drop:0,nextPass:this.nextFlyby(),lead:38,offset:0,rotor:0,attackAt:this.flight.age+2+w.wing.length});
        w.reinforce=.85;
      }
      for(const [i,h] of this.pursuers.entries()){
        this.followAircraft(h,i,dt);
        if(this.flight.crash!=null)break;
      }
    }

    followAircraft(h,i,dt){
      const p=this.player;
      h.age+=dt;
      const angle=p.a+Math.sin(h.age*.94+i*1.35)*.49+(i%2?1:-1)*Math.ceil(i/2)*.14;
      const distance=9+1.6*i+2*Math.cos(h.age*.73);
      const x=p.x+Math.cos(angle)*distance,y=p.y+Math.sin(angle)*distance;
      const step=Math.min(1,dt*(14+Math.abs(this.flight.speed)*(p.y<1?.4:1))/Math.max(.01,Math.hypot(x-h.x,y-h.y)));
      h.x+=(x-h.x)*step;
      h.y+=(y-h.y)*step;
      h.yaw=wrap(toward(p,h)-p.a)+.46*Math.sin(h.age*1.6);
      h.bank=.23*Math.cos(h.age*.94);
      const a=this.flightPitch;
      const height=this.flight.altitude+.6-distance*Math.tan(a-.09)+.45*(i%3);
      const goal=Math.max(4.1,height+Math.sin(h.age*2)*.45);
      h.z=(h.z??goal)+(goal-(h.z??goal))*Math.min(1,dt*4);
      h.hp??=8;
      const f=this.flight;
      f.hp??=HELI_HP;
      if(f.landing || f.altitude<4 || away(h,p)>20){
        h.volley=null;
        h.attackAt=f.age+2;
        return;
      }
      h.missileAt??=f.age+9+i*1.6;
      if(f.age>=h.missileAt){
        h.missileAt=f.age+12;
        this.launchMissile(h);
      }
      h.attackAt??=f.age+2;
      if(!h.volley && f.age>=h.attackAt){
        h.volley={x:p.x,y:p.y,z:f.altitude,next:f.age+1,left:4};
        h.attackAt=f.age+4.8;
        this.emit('airWarning');
      }
      const v=h.volley;
      if(!v)return;
      h.yaw=wrap(toward(v,h)-p.a);
      if(f.age<v.next)return;
      const hit=Math.hypot(p.x-v.x,p.y-v.y,f.altitude-v.z)<1.45;
      h.shot={...v,time:f.age,side:v.left%2?1:-1,hit};
      this.emit('gunfire',h.shot.side);
      v.next+=.14;
      if(!--v.left)h.volley=null;
      if(hit)this.damageFlight(1n);
    }

    damageFlight(amount){
      const f=this.flight;
      if(f.crash!=null)return;
      f.hit=f.age;
      f.hp=f.hp>amount?f.hp-amount:0n;
      if(f.hp===0n){
        f.crash=0;
        for(const h of this.pursuers)h.volley=null;
        this.emit('shotDown');
      }
    }

    get gunAim(){
      const p=this.player,a=this.flightPitch;
      const score=h=>Math.abs(wrap(toward(p,h)-p.a));
      const h=this.pursuers.filter(h=>h.z && away(p,h)<24).sort((a,b)=>score(a)-score(b))[0];
      if(h?.z && away(p,h)<24 && Math.abs(wrap(toward(p,h)-p.a))<.26)
        return {x:h.x,y:h.y,z:h.z,heli:h};
      const range=(this.flight.altitude+.6)/Math.tan(a+.035);
      const x=p.x+Math.cos(p.a)*range,y=p.y+Math.sin(p.a)*range;
      const at={x,y,z:0};
      const shop=this.block.buildings.get(Math.floor(y)*this.w+Math.floor(x));
      if(x>=1 && x<48 && y>=1 && y<44 && shop){
        return {...at,z:this.roofHeight(shop),shop};
      }
      for(const v of [...this.block.traffic,...(this.wanted?.patrols||[]),...this.flightTraffic()]){
        if(v.respawn || v.incident || Math.abs(v.x-x)>1 || Math.abs(v.y-y)>(v.bus?2:1))continue;
        return {x:v.x,y:v.y,z:.7,vehicle:v};
      }
      return at;
    }

    launchMissile(enemy=null){
      const p=this.player,f=this.flight;
      const side=f.rail=-(f.rail||1);
      const start=enemy ? {x:enemy.x,y:enemy.y,z:enemy.z} :
        {x:p.x+Math.cos(p.a)-side*Math.sin(p.a)*.72,y:p.y+Math.sin(p.a)+side*Math.cos(p.a)*.72,z:f.altitude-.08};
      let aim={x:p.x,y:p.y,z:f.altitude};
      if(!enemy){
        const angle=h=>Math.abs(wrap(toward(p,h)-p.a));
        const h=this.pursuers.filter(h=>h.z && away(p,h)<24 && angle(h)<.68).sort((a,b)=>angle(a)-angle(b))[0];
        aim=h?{x:h.x,y:h.y,z:h.z,heli:h}:this.gunAim;
        f.reload=f.age+3;
      }
      (f.missiles??=[]).push({start,aim,enemy:!!enemy,time:0,duration:enemy?1.8:.78});
      this.emit(enemy?'incoming':'launch');
    }

    updateMissiles(dt){
      const f=this.flight,p=this.player;
      if(!f.missiles?.length)return;
      f.missiles=f.missiles.filter(m=>{
        const a=m.aim,v=a.vehicle;
        m.time+=dt;
        if(a.heli && a.heli.hp>0)Object.assign(a,{x:a.heli.x,y:a.heli.y,z:a.heli.z});
        if(v && !v.id)Object.assign(a,{x:v.x,y:v.y});
        if(v?.id){
          const moving=[...this.flightTraffic()].find(q=>q.id===v.id);
          if(moving)Object.assign(a,{x:moving.x,y:moving.y});
        }
        if(m.time<m.duration)return true;
        this.bursts.push({x:a.x,y:a.y,z:a.z,start:this.clock});
        this.emit('impactHeli');
        if(m.enemy){
          if(Math.hypot(p.x-a.x,p.y-a.y,f.altitude-a.z)<2.2)this.damageFlight(25n);
        }else if(!a.heli || this.pursuers.includes(a.heli)){
          if(!v || (v.id?!this.airWrecks.has(v.id):!v.respawn && (this.block.traffic.includes(v)||this.wanted?.patrols?.includes(v))))
            this.airImpact(a,8);
        }
        return false;
      });
    }

    fireGuns(){
      const f=this.flight,aim=this.gunAim;
      f.shot={...aim,time:f.age,side:-(f.shot?.side||1)};
      this.emit('gunfire',f.shot.side);
      this.airImpact(aim,1);
    }

    airImpact(aim,damage){
      const f=this.flight,v=aim.vehicle;
      if(aim.heli){
        const h=aim.heli;
        h.hit=f.age;
        if((h.hp-=damage)<=0){
          const w=this.wanted;
          const survivors=this.pursuers.filter(other=>other!==h);
          w.helicopter=survivors.shift()||null;
          w.wing=survivors;
          w.kills=(w.kills||0)+1;
          w.heliDestroyed=!w.helicopter;
          w.reinforce=4;
          w.hidden=0;
          this.fallingHelis.push({...h,fall:0,shot:null,volley:null});
          this.emit('heliCrash');
        }
        return;
      }
      const target=v||aim.shop;
      if(target){
        f.hits=f.target===target || (v?.id && f.target?.id===v.id) ? f.hits+1 : 1;
        f.target=target;
        if(damage===1 && f.hits<(aim.shop?8:v.id?1:2))return;
        f.hits=0;
        if(v){
          if(v.id)this.airWrecks.set(v.id,v);
          else {
            const patrol=this.wanted?.patrols?.includes(v)||false;
            if(patrol)this.wanted.patrols=this.wanted.patrols.filter(q=>q!==v);
            else v.respawn=10;
            this.wrecks.push({x:v.x,y:v.y,a:v.a,color:v.color,patrol,start:this.townTime,force:0,spin:0,dx:0,dy:0});
            this.reportVehicleDamage();
          }
          this.bursts.push({x:v.x,y:v.y,start:this.clock});
          this.emit('smash','차량');
          return;
        }
      }
      if(aim.x>=1 && aim.x<48 && aim.y>=1 && aim.y<44)this.smashTown(aim.x,aim.y);
    }

    pilot(dt,input) {
      const f=this.flight,p=this.player;
      f.age+=dt;
      if ((f.rotor-=dt)<=0) {
        this.emit('rotor',{pan:0,level:.65});
        f.rotor=.48;
      }
      if(f.crash!=null){
        f.crash+=dt;
        f.altitude=Math.max(0,f.altitude-22*f.crash*dt);
        f.bank+=dt*3;
        f.yaw+=dt*5;
        if(f.crash>=1.9){
          this.wrecks.push({x:p.x,y:p.y,a:p.a,helicopter:true,force:0,start:this.townTime,dx:0,dy:0,spin:0});
          this.wanted=null;
          this.flight=null;
          this.admitHospital();
        }
        return;
      }
      this.chaseFlight(dt);
      this.updateMissiles(dt);
      if(f.crash!=null)return;
      if((input.missile || input.back) && !input.use && !f.landing && f.altitude>=4 && f.age>=(f.reload||0))this.launchMissile();
      const firing=input.fire && !f.landing && !input.use && f.altitude>=4;
      f.spin=Math.max(0,Math.min(1,(f.spin||0)+dt*(firing?8:-3)));
      f.angle=((f.angle||0)+f.spin*dt*22)%(Math.PI*2);
      if(input.use && this.outsideTown){
        Object.assign(p,{x:24.5,y:3,a:Math.PI/2});
        Object.assign(f,{x:p.x,y:p.y,speed:0,thrust:0,look:0});
        return;
      }
      if(input.use && !f.landing){
        if(this.flightRoof){
          f.roof=this.flightRoof;
          f.landing=true;
        }else if(this.landingSpot()) f.landing=true;
        else this.emit('noLanding');
      }
      if(f.landing){
        f.speed=0;
        if(f.roof){
          const r=f.roof,z=this.roofHeight(r);
          const slide=(a,b)=>a+Math.max(-dt*5,Math.min(dt*5,b-a));
          p.x=f.x=slide(p.x,r.x);
          p.y=f.y=slide(p.y,r.y-1.5);
          if(p.x!==r.x || p.y!==r.y-1.5)return;
          f.altitude=Math.max(z,f.altitude-dt*5);
          if(f.altitude>z)return;
          Object.assign(f,{landing:false,landed:true,bank:0,yaw:1.1});
          Object.assign(p,{flying:false,rooftop:r,x:r.x+.65,y:r.y+.2,a:-Math.PI/2-.36});
          this.emit("roofArrival");
          return;
        }
        f.altitude=Math.max(0,f.altitude-dt*5);
        if(f.altitude>0) return;
        const exit=this.landingSpot();
        if(!exit){f.landing=false;this.emit('noLanding');return;}
        Object.assign(p,exit,{flying:false});
        Object.assign(f,{landed:true,bank:0,yaw:1.1});
        return;
      }
      const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
      const steer=clamp(input.x||0,-1,1);
      p.a=wrap(p.a+steer*dt*2);
      f.look=wrap((f.look||0)+(input.turn||0));
      if(input.rear)f.look=Math.abs(f.look)>2.5?0:Math.PI;
      if(input.center)f.look=0;
      f.bank+=(steer*.32-f.bank)*Math.min(1,dt*6);
      f.yaw=Math.PI+f.bank;
      const lift=input.climb?1:input.descend?-1:0;
      f.altitude=f.altitude<4 ? Math.min(4,f.altitude+dt*4) : clamp(f.altitude+lift*dt*4,4,38);
      // Short taps allow precise landing approaches. Sustained forward input accelerates to cruise.
      const throttle=clamp(input.y||0,-1,1);
      f.thrust=throttle>.75 && f.altitude>=4 ? (f.thrust||0)+dt : 0;
      const target=throttle*(f.thrust>1.5 ? 400/3.6 : 8);
      const rate=throttle>0 && target>f.speed ? 24 : 64;
      f.speed+=clamp(target-f.speed,-rate*dt,rate*dt);
      if(f.altitude>=4){
        const travel=dt*f.speed*(p.y<1?.4:1);
        f.x=p.x=p.x+Math.cos(p.a)*travel;
        f.y=p.y=p.y+Math.sin(p.a)*travel;
        if(firing && f.age>=(f.nextShot||0)){
          this.fireGuns();
          f.nextShot=f.age+.095;
        }
      }
    }

    updateHouse(dt, input) {
      if (this.block.village) {
        this.walkTown(dt);
        if (!this.highway) this.moveTraffic(dt);
        if (this.car.repair>0) {
          this.car.repair=Math.max(0,this.car.repair-dt);
          if (!this.car.repair) {
            this.car.damage=0;
            this.emit('repaired');
          }
        }
      }
      const p = this.player;
      this.clock += dt;
      if(this.block.village)this.updateFallingHelis(dt);
      if(this.block.village && this.wanted?.reinforce>0){
        this.wanted.reinforce=Math.max(0,this.wanted.reinforce-dt);
        if(!this.wanted.reinforce)this.deployHelicopter();
      }
      if (this.block.village && !this.highway) this.townTime+=dt;
      for (let i=this.wrecks.length-1;this.block.village && !this.highway && i>=0;i--) {
        const wreck=this.wrecks[i],age=this.townTime-wreck.start;
        if (age>.85) break;
        const step=dt*(1+6*wreck.force)*(1-age/.85);
        const x=wreck.x+wreck.dx*step,y=wreck.y+wreck.dy*step;
        if(this.fits(x,y)) {wreck.x=x;wreck.y=y;}
        wreck.a+=wreck.spin*step*.6;
      }
      while (this.bursts.length && this.clock-this.bursts[0].start>0.85) this.bursts.shift();
      this.houseMinutes += dt * 2;
      if (p.down) {
        this.rescue(dt,input);
        return;
      }
      if (this.block.hospital) {
        this.walkHospital(dt);
        if (p.inTreatment) {
          p.a=wrap(p.a+(input.turn||0));
          if (this.clock>=3 && (input.use || input.x || input.y)) {
            p.inTreatment=false;
            p.a=Math.PI/2;
            this.emit('wardWalk');
          }
          return;
        }
        this.move(dt,input);
        if (input.use && this.homeAction==='equipment') {
          const f=this.nearbyEquipment;
          f.active=!f.active;
          this.emit('equipment',f);
        } else if (input.use && this.homeAction==='discharge') {
          this.loadHome(true,true);
          if (this.wanted) this.dispatch();
          this.emit('discharge');
        }
        return;
      }
      if(!p.flying && this.wanted?.wing?.length)this.wanted.wing=[];
      if (p.rooftop) return this.walkRoof(dt,input);
      if (p.flying) return this.pilot(dt,input);
      if (input.use && this.boardableHeli) return this.boardHelicopter();
      if (p.driving) {
        if (this.highway) return this.driveHighway(dt,input);
        this.drive(dt,input);
        if (this.highway) return;
        if (this.wanted) this.pursueInTown(dt);
        return;
      }
      p.meal = Math.max(0, p.meal - dt);
      if (p.meal) return;
      if (p.bed || p.seat) {
        p.a = wrap(p.a + (input.turn || 0));
        const sleep = p.bed && input.sleep;
        if (sleep || input.use) {
          p.a = (p.bed || p.seat).facing;
          p.bed = p.seat = null;
          if (sleep) {
            this.houseMinutes = (Math.floor(this.houseMinutes / 1440) + 1) * 1440 + 420;
            p.stamina = 1;
            p.tired = false;
            this.emit('morning');
          }
        }
        return;
      }
      this.move(dt, input);
      if (this.wanted) {
        this.pursueInTown(dt);
        if (this.status !== 'play') return;
      }
      if (input.crime) {
        const target = this.crimeTarget;
        if (target) this.commitCrime(target);
        return;
      }
      if (!input.use) return;
      const action = this.homeAction;
      if (!action) return;
      if (action === 'ride') {
        Object.assign(p,{x:this.car.x,y:this.car.y,a:this.car.a,driving:true,moving:false,running:false,crouch:false,spin:0});
        this.emit('driving',true);
      } else if (action === 'enterShop' || action === 'leaveShop') {
        const shop = this.block.shop || this.nearbyShop;
        if (action === 'enterShop') this.loadHome(false, false, 1, shop);
        else {
          this.loadHome(true, true);
          Object.assign(this.player, {x:shop.x, y:shop.y+2, a:Math.PI/2});
          if (this.wanted) this.dispatch();
        }
        this.emit('storeDoor', shop);
      } else if (action === 'talk') {
        const person = this.neighborInTown;
        person.wait = 3;
        this.emit('talk', person);
      } else if (action === 'counter') {
        const item = this.counterService.action;
        if (item === 'bread' || item === 'bouquet') {
          this.gifts.add(item);
          this.emit('gift', item);
        } else this.emit('furnishing', {action:item, x:5.5, y:3.5});
      } else if (action === 'upstairs' || action === 'downstairs') {
        this.loadHome(false, false, action === 'upstairs' ? 2 : 1);
        this.emit('stairs');
      } else if (['inside','outside','yard','village'].includes(action)) {
        this.loadHome(action !== 'inside', action === 'village');
        this.emit('frontDoor');
      } else if (action === 'wish') {
        this.cake.lit = false;
        this.emit('wish');
      } else {
        const fixture = this.homeFixture();
        if (action === 'bed' || action === 'sit') {
          if (p.z) return;
          p.running = p.moving = p.crouch = false;
          if (action === 'bed') p.bed = { ...fixture, facing: p.a };
          else p.seat = { fixture, facing: p.a };
          p.a = action === 'bed' ? Math.PI / 2 : toward(fixture, p);
          this.emit('rest', action);
        } else {
          if (action === 'drawer') {
            if (this.drawers.has(fixture.id)) this.drawers.delete(fixture.id);
            else this.drawers.add(fixture.id);
          }
          if (['tea','dine','cake','cook'].includes(action)) {
            p.stamina = 1;
            p.tired = false;
          }
          this.emit('furnishing', fixture);
        }
      }
    }

    get homeAction() {
      if (this.block.hospital) {
        if (this.player.inTreatment) return this.clock>=3 ? 'getUp' : '';
        return away(this.player,this.block.entry)<1.65 ? 'discharge' : this.nearbyEquipment ? 'equipment' : '';
      }
      if (this.player.down) return '';
      if (this.player.rooftop) return this.boardableHeli ? 'pilot' : '';
      if(this.flight?.crash!=null)return '';
      if (this.outsideTown) return 'returnFlight';
      if (this.flightRoof && !this.flight.landing)return 'landRoof';
      if (this.player.flying) return this.flight.landing ? '' : 'landHeli';
      if (this.boardableHeli) return 'pilot';
      if (this.highway) return 'returnTown';
      if (this.player.driving) return 'park';
      if (this.player.bed || this.player.seat) return 'stand';
      if (this.player.meal) return '';
      if (this.wanted && this.block.village && !this.player.airborne && !this.player.z &&
          away(this.player,this.car)<1.95 && this.clear(this.player,this.car)) return 'ride';
      if (this.wanted) return this.block.shop && away(this.player,this.block.entry) < 1.65 ? 'leaveShop' : '';
      const { gate, village } = this.block;
      if (gate && away(this.player, gate) < 1.65) return village ? 'yard' : 'village';
      if (village) {
        if (this.nearbyShop) return 'enterShop';
        if (!this.player.airborne && !this.player.z && away(this.player,this.car)<1.95 && this.clear(this.player,this.car)) return 'ride';
        return this.neighborInTown ? 'talk' : '';
      }
      if (this.block.shop) {
        if (away(this.player,this.block.entry) < 1.65) return 'leaveShop';
        return away(this.player,middle([5,3])) < 2.3 ? 'counter' : '';
      }
      if (this.block.stairs && this.player.x < this.block.stairs.x && away(this.player, this.block.stairs) < 1.65)
        return this.block.floor === 1 ? 'upstairs' : 'downstairs';
      if (this.block.entry && away(this.player, this.block.entry) < 1.65) return this.block.outdoor ? 'inside' : 'outside';
      return this.homeFixture()?.action || '';
    }

    loadHome(outdoor, village = false, floor = 1, shop = null) {
      const fromVillage = this.block.village;
      const returning = !outdoor && this.block.home && this.block.outdoor;
      const changingFloor = !outdoor && this.block.floor;
      const space = shop ? shopInterior(shop) : village ? this.town : outdoor ? {
        gate: middle([12, 0]),
        name: '우리 집 · 대정원', angle: -Math.PI / 2, entry: middle([12, 18]),
        map: Array.from({length: 19}, (_, y) => Array.from({length: 25}, (_, x) => {
          if (!x || x === 24 || !y || y === 18) return '#';
          if (x === 12 && y === 16) return 'S';
          if (y === 9 && (x === 8 || x === 16)) return 'c';
          if ((y === 6 || y === 12) && [4, 5, 19, 20].includes(x)) return 'b';
          return '.';
        }).join('')),
      } : houseFloor(floor);
      this.load(blocks.length, { ...space, home: true, outdoor, village, hides: [], lamps: [], guards: [], need: 0 });
      if (fromVillage && !shop) Object.assign(this.player, middle([12, 2]), { a: Math.PI / 2 });
      if (changingFloor) Object.assign(this.player, middle([6, 5]), { a: Math.PI });
      if (returning && !shop) Object.assign(this.player, middle([2, 5]), { a: 0 });
      this.exit = null;
      this.coins = 0;
    }

    load(index, block = blocks[index]) {
      this.index = index;
      this.block = block;
      this.w = block.map[0].length;
      this.h = block.map.length;
      this.bursts = [];

      this.cells = block.map.map((row) => row.split(''));
      for (const [x, y] of block.hides) this.cells[y][x] = 'H';
      this.doors = new Map();
      this.inmates = [];
      this.furniture = [];
      this.tables = [];
      this.seen = new Uint8Array(this.w * this.h);
      this.switches = [];
      this.evidence = null;
      const spots = [];
      this.cells.forEach((row, y) =>
        row.forEach((c, x) => {
          const at = middle([x, y]);
          if (c === 'b' && index === 0) {
            const inward = y < this.h / 2 ? 1 : -1;
            const back = at.y - inward * 0.37;
            this.furniture.push(
              { kind: 'toilet', gate: { x: at.x + 2, y: at.y + inward * 2 }, inward, x: at.x - 0.09, y: at.y + inward * 1.11, radius: 0.28, height: 0.77 },
              { kind: 'sink', x: at.x + 1.89, y: back, radius: 0.12, height: 0.96 },
              { kind: 'cabinet', x: at.x + 0.92, y: back, height: 0.55, z: 0.46, open: false, searched: false },
            );
          }
          if (c === 'b' && index === 0 && row[x + 1] !== 'S') {
            const dir = y < this.h / 2 ? 1 : -1;
            const gateX = at.x + 2, hallY = at.y + dir * 3;
            // Reuse the same path in reverse for the evening return.
            const stops = [
              { x: at.x + 1, y: at.y },
              { x: gateX, y: at.y },
              { x: gateX, y: hallY },
              { x: at.x + 1, y: hallY },
              { x: at.x + 1, y: hallY + dir },
              { x: 8.5 + (x - 1) / 2, y: hallY + dir },
            ];
            this.inmates.push({ style: this.inmates.length, ...stops[0], bed: at, stops, gate: { x: gateX, y: hallY - dir } });
          }
          if (index === 0 && c === 't') this.tables.push(at);
          if (c === 'S') this.start = at;
          if (c === 'X') this.exit = at;
          if (c === 'i') spots.push(at);
          if (c === 'j') this.evidence = { ...at, taken: false };
          if (c === 'T') this.switches.push({ ...at, work: 0, done: false });
          if (c === 'D')
            this.doors.set(y * this.w + x, {
              ...at,
              manual: row[x - 1] === '=',
              latchedOpen: false,
              flat: (walls + bars).includes(row[x - 1]) && walls.includes(row[x + 1]),
              open: 0,
              hold: 0,
            });
          if ('Sij'.includes(c)) row[x] = row[x + 1] === ',' || row[x - 1] === ',' ? ',' : '.';
        }),
      );
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      this.items = spots.slice(0, block.need).map((p) => ({ ...p, taken: false }));
      this.lamps = block.lamps.map(([x, y, zone]) => ({ x: x + 0.5, y: y + 0.5, zone, on: true }));
      this.cameras = (block.cameras || []).map(([x, y, base, zone]) => ({ x, y, base, a: base, zone, on: true, alert: 0 }));
      this.guards = [];
      this.stolen = block.guards.map(() => false);
      this.got = 0;
      this.cut = 0;
      this.clock = 0;
      this.reset();
    }

    // Everybody returns to their post. Whatever you stole or switched off stays that way.
    reset() {
      this.player = {
        ...this.start,
        a: this.block.angle,
        crouch: false,
        stamina: 1,
        z: 0, vz: 0, airborne: false,
        tired: false,
        spin: 0,
        hidden: null,
        bed: null,
        seat: null,
        meal: 0,
        moving: false,
        running: false,
      };
      for (const i of this.inmates) {
        Object.assign(i, i.stops[0], { stop: 0, moving: false, eating: false });
      }
      const neighbor = this.inmates.find((i) => i.stops[0].y === this.start.y && i.stops[0].x === this.start.x + 4);
      this.neighbor = neighbor;
      this.buddy = { ...(neighbor || this.start), moving: false, waiting: !!neighbor };
      this.trail = [{ ...this.start }];
      const previous = this.guards;
      this.guards = this.block.guards.map((plan, i) => {
        const down = previous.find((g) => g.id === i && g.mode === 'down');
        if (down && !this.daytime) return down;
        const path = plan.path.map(middle);
        return {
          ...path[0],
          path,
          id: i,
          kind: plan.dog ? 'dog' : 'guard',
          key: !!plan.key && !this.stolen[i],
          next: 1,
          a: toward(path[0], path[1]),
          mode: 'patrol', // patrol | check | chase
          alert: 0,
          rest: 0,
          memory: 0,
          moved: 0,
          goal: null,
          route: null,
        };
      });
      this.lights = (this.block.lights || []).map((l) => ({ ...l, cx: l.x, cy: l.y, alert: 0 }));
      this.sweep();
      for (const c of this.cameras) c.alert = 0;
      this.coins = 3;
      this.droppedCoins = [];
      this.coin = null;
      this.calls = [];
      this.grace = 2;
      this.stride = this.scan = this.snip = 0;
      this.danger = this.bearing = this.exposure = 0;
      this.task = null;
      this.status = 'play';
    }

    get open() {
      return this.got >= this.block.need;
    }
    get totalMinutes() {
      return 300 + this.skippedMinutes + Math.floor(this.time * 5);
    }
    get minutes() {
      return this.totalMinutes % 1440;
    }
    get serving() {
      return this.index === 0 && this.lunch && this.lastMealDay !== Math.floor(this.totalMinutes / 1440);
    }
    get daytime() {
      return this.block.home || this.minutes >= 360 && this.minutes < 1080;
    }
    get lunch() {
      return this.minutes >= 720 && this.minutes < 780;
    }
    updateInmates(dt) {
      const destination = !this.daytime || this.minutes >= 1050 ? 0 : this.lunch ? 5 : 3;
      for (const i of this.inmates) {
        if (i === this.neighbor && (!this.buddy.waiting || this.buddy.detained)) continue;
        const x = i.x, y = i.y;
        i.moving = false;
        i.eating = false;
        if (i === this.neighbor && i.stop === 3 && destination === 3) {
          // Walk the corridor between the two cells, pausing briefly at each end.
          const phase = this.clock % 10;
          const offset = Math.min(1, Math.max(0, Math.abs(phase - 5) / 2 - 1.25));
          const goal = i.stops[3].x - 3.1 * offset;
          const step = Math.max(-dt * 1.6, Math.min(dt * 1.6, goal - i.x));
          i.x += step;
          i.moving = Math.abs(step) > 0.0001;
        } else if (i === this.neighbor && i.stop === 3 && i.x < i.stops[3].x - 0.001) {
          // Line up with the gate or the lunch route first.
          i.x += Math.min(dt * 2, i.stops[3].x - i.x);
          i.moving = true;
        } else if (i.stop !== destination) {
          const next = i.stop + Math.sign(destination - i.stop);
          const to = i.stops[next], d = away(i, to);
          const door = this.door(i.gate.x, i.gate.y);
          if (Math.min(i.stop, next) === 1 && away(i, door) < 1.15) {
            this.openDoor(door);
            if (door.open < 0.7) continue;
          }
          const step = Math.min(d, dt * 1.85);
          if (d > 0) {
            i.x += (to.x - i.x) * step / d;
            i.y += (to.y - i.y) * step / d;
            i.moving = true;
          }
          if (d <= step) i.stop = next;
        }
        if (i.moving) {
          i.facing = Math.atan2(i.y - y, i.x - x);
          i.steps = (i.steps || 0) + Math.hypot(i.x - x, i.y - y);
        }
        i.eating = this.lunch && i.stop === 5;
        if (i === this.neighbor) Object.assign(this.buddy, { x: i.x, y: i.y, moving: i.moving, eating: i.eating });
      }
    }
    sleepingAt(inmate) {
      if (this.daytime || (inmate === this.neighbor && (!this.buddy.waiting || this.buddy.detained))) return null;
      return inmate.bed;
    }
    canWalkBetween(from, to) {
      const n = Math.ceil(away(from, to) / 0.08);
      for (let j = 1; j <= n; j++) {
        if (!this.fits(from.x + (to.x - from.x) * j / n, from.y + (to.y - from.y) * j / n)) return false;
      }
      return true;
    }
    // Retrace the player's route around corners. Wait if the player shut a door.
    follow(dt) {
      const b = this.buddy, p = this.player.hidden?.from || this.player;
      if (b.detained) return;
      if (b.waiting) {
        const gate = this.door(b.gate.x, b.gate.y);
        const outside = b.y < gate.y - 0.72;
        if (outside) {
          if (away(b, p) > 1.2 || !this.canWalkBetween(b, p)) return;
          this.trail = [{ x: p.x, y: p.y }];
        } else {
          if (gate.open < 0.7 || !gate.latchedOpen || p.y >= gate.y) return;
          this.trail = [{ x: gate.x, y: b.y }, { x: gate.x, y: gate.y - 1 }];
        }
        b.waiting = b.eating = false;
        this.emit('joined');
      }
      b.crouch = this.player.crouch;
      const path = this.trail;
      if (away(path[path.length - 1], p) >= 0.08) path.push({ x: p.x, y: p.y, z: p.z });
      b.moving = false;
      if (!this.door(b.x, b.y) && away(b, p) < 1.12 && path.length < 16 && this.canWalkBetween(b, p)) {
        if (this.player.moving || this.player.crouch || this.player.hidden || this.player.bed || this.player.seat) {
          b.side = null;
          if (away(b, p) < 0.88) return;
        } else {
          // Step out of the player's sightline when they stop.
          for (const side of b.side ? [b.side, -b.side] : [1, -1]) {
            const angle = p.a + side * 1.8;
            const at = { x: p.x + 0.88 * Math.cos(angle), y: p.y + 0.88 * Math.sin(angle) };
            if (!this.canWalkBetween(p, at) || !this.canWalkBetween(b, at)) continue;
            b.side = side;
            const d = away(b, at);
            if (d > 0.02) {
              const k = Math.min(1, dt * 1.6 / d);
              b.x += (at.x - b.x) * k;
              b.y += (at.y - b.y) * k;
              b.moving = true;
            }
            this.trail = [{ x: p.x, y: p.y }];
            return;
          }
          if (away(b, p) < 0.88) return;
        }
      }
      let budget = dt * 4;
      while (budget > 0 && path.length) {
        const target = path[0], d = away(b, target);
        if (d < 0.001) {
          if (path.length === 1) break;
          path.shift();
          continue;
        }
        const step = Math.min(d, budget, 0.05);
        const x = b.x + (target.x - b.x) * step / d;
        const y = b.y + (target.y - b.y) * step / d;
        if (!this.fits(x, y, target.z || 0)) {
          // A closed gate can split the pair. Rejoin when the player returns.
          if (away(b, p) < 0.3) this.trail = [{ x: p.x, y: p.y }];
          break;
        }
        Object.assign(b, { x, y, z: target.z || 0, moving: true });
        budget -= step;
      }
    }
    get chased() {
      return this.guards.some((g) => g.mode === 'chase');
    }
    cell(x, y) {
      return this.cells[Math.floor(y)]?.[Math.floor(x)] ?? '#';
    }
    door(x, y) {
      return this.doors.get(Math.floor(y) * this.w + Math.floor(x));
    }
    blocked(x, y) {
      const c = this.cell(x, y);
      return solid.includes(c) || (c === 'D' && this.door(x, y).open < 0.7);
    }
    fits(x, y, z = 0) {
      for (const f of this.furniture) {
        if (f.radius && Math.abs(f.x - x) < BODY + f.radius && Math.abs(f.y - y) < BODY + f.radius) return false;
      }
      for (const dx of [-BODY, 0, BODY])
        for (const dy of [-BODY, 0, BODY]) {
          if (z >= LEDGE && 'ct'.includes(this.cell(x + dx, y + dy))) continue;
          if (this.blocked(x + dx, y + dy)) return false;
        }
      return true;
    }
    opaque(x, y, crouch) {
      const c = this.cell(x, y);
      if (c === 'D') {
        const door = this.door(x, y);
        return !door.manual && door.open < 0.5;
      }
      return walls.includes(c) || (crouch && low.includes(c));
    }
    clear(a, b, crouch = false) {
      const n = Math.ceil(away(a, b) * 12);
      for (let i = 1; i < n; i++)
        if (this.opaque(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, crouch)) return false;
      return true;
    }
    // How far a beam of light travels before it meets a wall.
    reach(from, angle, range) {
      const c = Math.cos(angle) / 10,
        s = Math.sin(angle) / 10;
      for (let i = 1; i < range * 10; i++) if (this.opaque(from.x + c * i, from.y + s * i)) return i / 10;
      return range;
    }
    // Walking distance from every cell to a point.
    field(to) {
      const d = new Int16Array(this.w * this.h).fill(-1),
        queue = [Math.floor(to.y) * this.w + Math.floor(to.x)];
      d[queue[0]] = 0;
      for (let i = 0; i < queue.length; i++)
        for (const step of [1, -1, this.w, -this.w]) {
          const n = queue[i] + step;
          if (n < 0 || n >= d.length || d[n] >= 0) continue;
          if (solid.includes(this.cells[Math.floor(n / this.w)][n % this.w])) continue;
          d[n] = d[queue[i]] + 1;
          queue.push(n);
        }
      return d;
    }
    at(d, p) {
      return d[Math.floor(p.y) * this.w + Math.floor(p.x)];
    }
    beside(wall) {
      return near
        .map(([a, b]) => ({ x: wall.x + a, y: wall.y + b }))
        .find((p) => '.,'.includes(this.cell(p.x, p.y)));
    }
    lit(p) {
      return this.daytime || this.lamps.some((l) => l.on && away(l, p) < 2.7 && this.clear(l, p));
    }
    // Crouching right against something waist high, in or out of the searchlight.
    covered() {
      const p = this.player;
      return p.crouch && near.some(([a, b]) => low.includes(this.cell(p.x + a * 0.75, p.y + b * 0.75)));
    }

    // ---------- the inmate ----------
    hidingSpot() {
      const p = this.player,
        x = Math.floor(p.x),
        y = Math.floor(p.y);
      let best = null;
      for (const [a, b] of near) {
        const cell = this.cells[y + b]?.[x + a];
        if (cell !== 'H' && cell !== 'c') continue;
        const center = middle([x + a, y + b]);
        // Looking at a hideout breaks ties where a crate sits beside a locker.
        const score = away(p, center) + 0.35 * Math.abs(wrap(toward(p, center) - p.a));
        if (!best || score < best.score) {
          best = { x: center.x - a * 0.25, y: center.y - b * 0.25, a: Math.atan2(-b, -a),
            kind: cell === 'c' ? 'crate' : 'locker', score };
        }
      }
      return best;
    }
    // What the E key would do right now.
    target() {
      if (this.block.home) return null;
      const p = this.player;
      if (p.meal || p.airborne || p.z) return null;
      if (p.seat) return { type: 'flush' };
      if (p.bed) return { type: 'rise' };
      if (p.hidden) return { type: 'leave' };
      if (this.buddy.detained) {
        const at = this.buddy.gate || this.buddy;
        if (away(p, at) < 1.45 && (this.buddy.gate ? Math.abs(p.x - at.x) < 0.72 : this.canWalkBetween(p, at)))
          return { type: 'rescue' };
      }
      const g = this.guards.find(
        (g) =>
          g.key &&
          g.mode !== 'chase' &&
          away(g, p) < 1.15 &&
          (g.mode === 'down' || Math.abs(wrap(toward(g, p) - g.a)) > 1.5) &&
          this.clear(g, p),
      );
      if (g) return { type: 'steal', guard: g };
      if (this.serving && this.tables.some((table) => away(table, p) < 1.35)) return { type: 'eat' };
      const s = this.switches.find((s) => !s.done && away(s, p) < 1.15);
      if (s) return { type: 'switch', at: s };
      if (this.block.outdoor && this.open && away(this.exit, p) < 1.15) return { type: 'cut' };
      // Aim at a fixture so the bed and gate remain usable in the same small cell.
      let best = 0.51, fixture;
      for (const f of this.furniture) {
        if (Math.abs(f.x - p.x) > 1.75 || Math.abs(f.y - p.y) > 1.75 || away(p, f) > 1.75) continue;
        const angle = Math.abs(wrap(toward(p, f) - p.a));
        if (angle < best && this.clear(p, f)) {
          best = angle;
          fixture = f;
        }
      }
      if (fixture) return { type: fixture.open ? 'closeCabinet' : fixture.kind, fixture };
      for (const door of this.doors.values()) {
        if (!door.manual || Math.abs(p.x - door.x) > 0.72 || away(p, door) > 1.55) continue;
        if (this.inDoorway(door)) continue;
        return { type: door.latchedOpen || door.hold ? 'closeDoor' : 'openDoor', door };
      }
      if (this.index === 0) {
        const x = Math.floor(p.x), y = Math.floor(p.y);
        for (const [dx, dy] of near) {
          if (this.cell(x + dx, y + dy) !== 'b') continue;
          const at = middle([x + dx, y + dy]);
          if (away(p, at) > 1.3) continue;
          if (this.inmates.some((i) => this.sleepingAt(i) && away(i.bed, at) < 0.1)) continue;
          return { type: 'lie', at };
        }
      }
      const spot = this.hidingSpot();
      return spot ? { type: 'hide', spot } : null;
    }
    use() {
      const t = this.target(),
        p = this.player;
      if (!t) return;
      const f = t.fixture;
      if (t.type === 'rescue') {
        const b = this.buddy;
        b.detained = b.waiting = false;
        b.safeUntil = this.clock + 2;
        if (b.gate) {
          const gate = this.door(b.gate.x, b.gate.y);
          gate.latchedOpen = true;
          this.trail = [{ x: gate.x, y: b.y }, { x: gate.x, y: gate.y - 1 }];
        } else this.trail = [{ x: p.x, y: p.y }];
        this.emit('joined');
      } else if (t.type === 'eat') {
        this.lastMealDay = Math.floor(this.totalMinutes / 1440);
        p.meal = 1.6;
        p.moving = p.running = false;
        p.spin = 0;
        this.emit('eat');
      } else if (t.type === 'toilet') {
        p.seat = { fixture: f, facing: p.a };
        p.a = 0;
        p.spin = 0;
        p.moving = p.running = false;
        this.emit('sit');
      } else if (t.type === 'flush') {
        const seat = p.seat;
        p.a = seat.facing;
        p.seat = null;
        seat.fixture.runningUntil = this.clock + 1.3;
        this.noise(seat.fixture, 6);
        this.emit('flush');
      } else if (t.type === 'sink') {
        this.breathe(1);
        f.runningUntil = this.clock + 1.5;
        this.emit('wash');
      } else if (t.type === 'cabinet' || t.type === 'closeCabinet') {
        f.open = !f.open;
        const found = f.open && !f.searched;
        if (found) {
          this.coins++;
          f.searched = true;
        }
        this.emit('cabinet', { found, open: f.open });
      } else if (t.type === 'lie') {
        p.bed = { ...t.at, facing: p.a };
        p.a = t.at.y > this.h / 2 ? -Math.PI / 2 : Math.PI / 2;
        p.moving = p.running = false;
        p.spin = 0;
      } else if (t.type === 'rise') {
        this.rise();
      } else if (t.door) {
        t.door.latchedOpen = t.type === 'openDoor';
        t.door.hold = 0;
      } else if (t.type === 'leave') {
        Object.assign(p, { ...p.hidden.from, hidden: null });
        this.grace = Math.max(this.grace, 0.5);
        this.emit('unhide');
      } else if (t.type === 'steal') {
        t.guard.key = false;
        this.stolen[t.guard.id] = true;
        this.gain();
      } else if (t.type === 'hide') {
        if (this.guards.some((g) => this.sees(g) || (g.mode === 'chase' && away(g, p) < 1.3))) return this.emit('watched');
        const spot = t.spot;
        p.hidden = { kind: spot.kind, from: { x: p.x, y: p.y }, a: spot.a };
        Object.assign(p, { x: spot.x, y: spot.y, a: spot.a, spin: 0, moving: false, running: false });
        this.emit('hide');
      }
    }
    // Jobs that take a while: hold the key down.
    labour(dt, held) {
      const t = held && this.target();
      this.task = null;
      if (!t) return;
      if (t.type === 'switch') {
        const s = t.at;
        s.work = Math.min(1, s.work + dt / 1.8);
        this.task = s.work;
        if (s.work < 1) return;
        s.done = true;
        this.task = null;
        const zone = this.switches.indexOf(s);
        // Circuits are numbered in reading order of the switches on the map.
        for (const l of [...this.lamps, ...this.cameras]) if (l.zone === zone) l.on = false;
        this.gain();
        // Somebody is sent to look at the fuse box.
        this.calls.push({ x: this.beside(s).x, y: this.beside(s).y, wait: 3 });
      } else if (t.type === 'cut') {
        this.cut = Math.min(1, this.cut + dt / 5);
        this.task = this.cut;
        if ((this.snip -= dt) <= 0) {
          this.snip = 0.9;
          this.emit('snip');
          this.noise(this.player, 4.5);
        }
        if (this.cut === 1) this.leave();
      }
    }
    gain() {
      this.got++;
      this.emit('item', this.got);
      if (this.open) this.emit('unlock');
    }
    leave() {
      this.status = this.index === blocks.length - 1 ? 'won' : 'clear';
      this.emit(this.status);
    }

    rise() {
      const p = this.player;
      p.a = p.bed.facing;
      p.bed = null;
    }

    sleep() {
      if (!this.player.bed || this.daytime) return;
      this.skippedMinutes += (360 - this.minutes + 1440) % 1440;
      this.rise();
      this.changeShift(true);
    }

    changeShift(slept = false) {
      if (this.daytime) {
        for (const g of this.guards) {
          Object.assign(g, {
            mode: 'patrol', alert: 0, doubt: false, memory: 0, moved: 0,
            goal: null, route: null, last: null, rest: 0, flushVisit: null, quarry: null,
          });
        }
      }
      this.emit(slept ? 'wake' : 'shift', this.daytime);
    }

    update(dt, input) {
      if (this.status !== 'play') return;
      if (this.block.home) return this.updateHouse(dt, input);
      const wasDay = this.daytime, wasLunch = this.lunch;
      this.time += dt;
      if (wasDay !== this.daytime) this.changeShift();
      if (wasLunch !== this.lunch) this.emit('lunch', this.lunch);
      this.clock += dt;
      this.grace = Math.max(0, this.grace - dt);
      if (input.sleep) this.sleep();
      else if (input.use) this.use();
      if (this.player.meal) {
        this.player.meal = Math.max(0, this.player.meal - dt);
        if (!this.player.meal) {
          this.breathe(1);
          this.emit('fed');
        }
      } else if (this.player.hidden) this.peek(dt, input);
      else if (this.player.bed || this.player.seat) {
        this.player.a = wrap(this.player.a + (input.turn || 0) + (input.back ? Math.PI : 0));
        this.breathe(dt / 4);
      } else this.move(dt, input);
      this.labour(dt, input.hold);
      if (this.status !== 'play') return;
      const buddy = this.buddy, bx = buddy.x, by = buddy.y;
      this.updateInmates(dt);
      this.updateDoors(dt);
      this.follow(dt);
      if (buddy.moving && (buddy.x !== bx || buddy.y !== by)) {
        buddy.facing = Math.atan2(buddy.y - by, buddy.x - bx);
        buddy.steps = (buddy.steps || 0) + Math.hypot(buddy.x - bx, buddy.y - by);
      }
      this.updateCoin(dt);
      if (!this.player.hidden) this.collect();
      if (this.status !== 'play') return;
      for (const call of this.calls)
        if ((call.wait -= dt) <= 0) {
          const free = this.guards.filter((g) => g.kind === 'guard' && g.mode === 'patrol');
          const g = free.sort((a, b) => away(a, call) - away(b, call))[0];
          if (g) this.check(g, call);
        }
      this.calls = this.calls.filter((c) => c.wait > 0);
      this.exposure = 0;
      for (const g of this.guards) {
        this[g.kind](g, dt);
        if (this.status !== 'play') return;
      }
      this.watch(dt);
      this.feel();
      if (!this.player.hidden && (this.scan -= dt) <= 0) this.explore();
    }

    peek(dt, input) {
      const p = this.player,
        turn = wrap(p.a + (input.turn || 0) - p.hidden.a);
      p.a = wrap(p.hidden.a + Math.max(-0.6, Math.min(0.6, turn)));
      this.breathe(dt / 4);
    }
    breathe(amount) {
      const p = this.player;
      p.stamina = Math.max(0, Math.min(1, p.stamina + amount));
      if (!p.stamina && !p.tired) {
        p.tired = true;
        this.emit('tired');
      } else if (p.stamina > 0.35) p.tired = false;
    }

    move(dt, input) {
      const p = this.player;
      if (input.jump && !p.airborne && !p.z) {
        p.crouch = false;
        p.vz = 3.8;
        p.airborne = true;
        this.emit('jump');
      }
      if (p.airborne) {
        p.vz -= dt * 12;
        p.z = Math.max(0, p.z + p.vz * dt);
      }
      if (input.crouch && !p.airborne) {
        p.crouch = !p.crouch;
        this.emit('crouch', p.crouch);
      }
      if (input.back && !p.spin) p.spin = Math.PI;
      const spin = Math.min(p.spin, dt * 14);
      p.spin -= spin;
      p.a = wrap(p.a + spin + (input.turn || 0));
      let f = input.y || 0,
        s = input.x || 0;
      const size = Math.hypot(f, s);
      if (size > 1) {
        f /= size;
        s /= size;
      }
      const moving = size > 0.1;
      const running = !!(moving && input.run && !p.tired);
      if (running) p.crouch = false;
      this.breathe(running ? -dt / 5 : dt / 6);
      p.running = running;
      const v = (running ? RUN : p.crouch ? CROUCH : WALK) * dt,
        c = Math.cos(p.a),
        n = Math.sin(p.a);
      const dx = (c * f - n * s) * v,
        dy = (n * f + c * s) * v,
        ox = p.x,
        oy = p.y;
      if (this.fits(p.x + dx, p.y, p.z) && this.clearOfHelicopter(p.x+dx,p.y)) p.x += dx;
      if (this.fits(p.x, p.y + dy, p.z) && this.clearOfHelicopter(p.x,p.y+dy)) p.y += dy;
      if (moving) {
        const reach = BODY + 0.12;
        for (const [ax, ay] of [[Math.sign(dx) * reach, 0], [0, Math.sign(dy) * reach]]) {
          const door = this.door(p.x + ax, p.y + ay);
          if (door && !door.manual) this.openDoor(door);
        }
      }
      if (p.z || p.airborne) {
        const floor = this.fits(p.x, p.y) ? 0 : LEDGE;
        if (p.vz <= 0 && p.z <= floor) {
          if (p.airborne) {
            this.emit('land');
            this.noise(p, 5);
          }
          p.z = floor;
          p.airborne = false;
          p.vz = 0;
        } else p.airborne = true;
      }
      const gone = Math.hypot(p.x - ox, p.y - oy);
      p.moving = gone > 0.001;
      if (!p.airborne) this.stride += gone;
      if (this.stride > (running ? 1.05 : 0.8)) {
        this.stride = 0;
        this.emit('step', running ? 2 : p.crouch ? 0 : 1);
        if (!p.crouch) this.noise(p, running ? 8 : 3);
      }
      if (input.throw && this.coins && !this.coin) {
        this.coins--;
        this.coin = { x: p.x, y: p.y, z: 0.5, a: p.a, v: 8.5, vz: 1.7, life: 5, rings: 0 };
        this.emit('throw');
      }
    }

    inDoorway(door) {
      return [this.player, ...this.guards, ...this.inmates.filter((i) => i !== this.neighbor), this.buddy].some((a) =>
        Math.abs(a.x - door.x) <= 0.5 + BODY && Math.abs(a.y - door.y) <= 0.5 + BODY);
    }
    openDoor(door) {
      if (door.latchedOpen) return;
      door.hold = 1.4;
    }
    updateDoors(dt) {
      for (const door of this.doors.values()) {
        if (door.hold && ![this.player, ...this.guards].some((a) => away(a, door) < 0.85))
          door.hold = Math.max(0, door.hold - dt);
        const opening = !!(door.latchedOpen || door.hold || (door.open >= 0.7 && this.inDoorway(door)));
        const next = Math.min(1, Math.max(0, door.open + (opening ? dt : -dt) * 3.5));
        if (next === door.open) continue;
        const direction = opening ? 1 : -1;
        if (door.motion !== direction) this.emit('door', { x: door.x, y: door.y, opening });
        door.open = next;
        door.motion = next === 0 || next === 1 ? 0 : direction;
        if (!door.motion) this.emit('doorStop', { x: door.x, y: door.y, opening });
      }
    }
    dropCoin(at) {
      this.droppedCoins.push({ x: at.x, y: at.y });
      this.coin = null;
    }
    updateCoin(dt) {
      const b = this.coin;
      if (!b) return;
      // Keep a reachable landing point if the last bounce ends inside the bars.
      if (!this.blocked(b.x, b.y)) b.lastFloor = { x: b.x, y: b.y };
      const stops = (x, y) => this.blocked(x, y) && !bars.includes(this.cell(x, y));
      const dx = Math.cos(b.a) * b.v * dt,
        dy = Math.sin(b.a) * b.v * dt;
      if (stops(b.x + dx, b.y)) { b.a = Math.PI - b.a; b.bounced = true; }
      else b.x += dx;
      if (stops(b.x, b.y + dy)) { b.a = -b.a; b.bounced = true; }
      else b.y += dy;
      b.vz -= 5 * dt;
      b.z += b.vz * dt;
      if (!this.daytime && !b.bounced && !b.rings && b.z > 0.1 && b.z < 1.08) {
        const hit = this.guards.find((g) => g.kind === 'guard' && g.mode !== 'down' &&
          away(b, g) < 0.33 && this.clear(b, g));
        if (hit) {
          Object.assign(hit, { mode: 'down', quarry: null, alert: 0, doubt: false, memory: 0,
            moved: 0, goal: null, route: null, flushVisit: null });
          this.dropCoin(hit);
          this.emit('knockdown', hit);
          return;
        }
      }
      if (b.z < 0.04) {
        b.z = 0.04;
        if (b.vz < -0.5) {
          this.emit('clink', b);
          // Only the first ring gives the place away; the rest is rolling.
          if (!b.rings++) this.noise(b, 9);
        }
        b.vz *= -0.45;
        b.v *= 0.45;
      }
      if ((b.life -= dt) <= 0 || (b.rings && b.z <= 0.04 && b.v < 1)) {
        this.dropCoin(this.blocked(b.x, b.y) ? b.lastFloor || this.player : b);
      }
    }

    collect() {
      const p = this.player;
      if (!p.bed && !p.seat && !p.z) {
        for (let i = this.droppedCoins.length - 1; i >= 0; i--) {
          const coin = this.droppedCoins[i];
          if (away(coin, p) > 0.68 || !this.clear(p, coin)) continue;
          this.droppedCoins.splice(i, 1);
          this.coins++;
          this.emit('pickup', coin);
        }
      }
      for (const item of this.items)
        if (!item.taken && away(item, p) < 0.65) {
          item.taken = true;
          this.gain();
        }
      const e = this.evidence;
      if (!e.taken && away(e, p) < 0.65) {
        e.taken = true;
        this.papers++;
        this.emit('evidence', this.block.evidence);
      }
      if (away(this.exit, p) < 0.95) {
        if (!this.open) this.emit('locked');
        else if (!this.block.outdoor) this.leave();
      }
    }

    // ---------- the ones looking for you ----------
    noise(from, range) {
      if (this.grace && from.kind !== 'toilet') return;
      for (const g of this.guards) {
        if (g.mode === 'chase' || away(g, from) > range * (g.kind === 'dog' ? 1.5 : 1)) continue;
        if (g.flushVisit && this.insideVisitedCell(g, from)) continue;
        this.check(g, from);
      }
    }
    insideVisitedCell(g, p) {
      const { gate, inward } = g.flushVisit;
      return p.x > gate.x - 2.5 && p.x < gate.x + 0.5 && (p.y - gate.y) * inward < 0;
    }
    // Go and have a look at a place.
    check(g, at) {
      if (g.mode === 'down' || this.sleepingDog(g) || (this.daytime && g.kind === 'guard')) return;
      if (g.mode === 'patrol') this.emit('suspect', g);
      g.mode = 'check';
      g.flushVisit = at.kind === 'toilet' ? at : null;
      if (g.flushVisit) {
        // A routine plumbing sound brings the guard to the corridor, not into the cell.
        g.alert = 0;
        g.doubt = false;
        g.rest = 1.2;
        this.aim(g, { x: at.gate.x, y: at.gate.y + at.inward });
      } else {
        g.rest = 2.6;
        this.aim(g, at);
      }
    }
    aim(g, to) {
      // The nearest place to stand, when the point itself is on a crate.
      const free = (x, y) => !solid.includes(this.cell(x, y));
      let at = { x: to.x, y: to.y };
      if (!free(at.x, at.y)) at = this.beside(middle([Math.floor(at.x), Math.floor(at.y)])) || { x: g.x, y: g.y };
      g.goal = at;
      g.route = this.field(at);
    }
    // Follow the route one cell at a time. Returns true on arrival.
    walk(g, speed, dt) {
      let left = speed * dt;
      while (left > 0) {
        const here = this.at(g.route, g);
        if (here < 0) return true;
        let to = g.goal;
        if (here > 0) {
          const x = Math.floor(g.x),
            y = Math.floor(g.y);
          for (const [a, b] of near) {
            if (g.route[(y + b) * this.w + x + a] !== here - 1) continue;
            to = middle([x + a, y + b]);
            // Line up with the next cell first to keep out of corners.
            const side = a ? y + 0.5 - g.y : x + 0.5 - g.x;
            if (Math.abs(side) > 0.02) to = a ? { x: g.x, y: y + 0.5 } : { x: x + 0.5, y: g.y };
            break;
          }
        }
        const d = away(g, to);
        if (!here && d < 0.02) return true;
        const door = this.door(to.x, to.y);
        if (d > 0.02) this.face(g, toward(g, to), dt);
        if (door) {
          if (door.manual) return true; // Guards stop in the corridor even when the cell is open.
          this.openDoor(door);
          if (door.open < 0.7) return false;
        }
        const step = Math.min(left, d);
        if (d) {
          g.x += ((to.x - g.x) / d) * step;
          g.y += ((to.y - g.y) / d) * step;
        }
        g.moved += step;
        left -= Math.max(step, 0.001);
      }
      return false;
    }
    face(g, angle, dt, speed = 5) {
      g.a = wrap(g.a + Math.max(-dt * speed, Math.min(dt * speed, wrap(angle - g.a))));
    }

    range(g, p = this.player) {
      if (g.kind === 'dog') return 3.4;
      if (g.mode === 'chase') return 9;
      return (this.lit(p) ? 7.5 : 5) * (p.crouch ? 0.8 : 1);
    }
    sees(g, p = this.player) {
      if (g.mode === 'down' || this.sleepingDog(g) || (this.daytime && g.kind === 'guard')) return false;
      const d = away(g, p);
      if (g.flushVisit && this.insideVisitedCell(g, p)) return false;
      if (p.hidden || this.grace || d > this.range(g, p)) return false;
      const off = Math.abs(wrap(toward(g, p) - g.a));
      return off < (g.mode === 'chase' || d < 1.2 ? 1.3 : 0.58) && this.clear(g, p, p.crouch);
    }
    quarry(g) {
      const b = this.buddy;
      if (b.waiting || b.detained || this.clock < (b.safeUntil || 0)) return this.player;
      if (g.mode === 'chase') return g.quarry || this.player;
      if (!this.sees(g) && this.sees(g, b)) return b;
      return this.player;
    }
    captureBuddy() {
      const b = this.buddy;
      const home = this.neighbor ? this.neighbor.stops[0] : this.start;
      Object.assign(b, home, { z: 0, detained: true, waiting: true, moving: false, eating: false });
      if (b.gate) {
        const door = this.door(b.gate.x, b.gate.y);
        if (!this.inDoorway(door)) {
          door.latchedOpen = false;
          door.hold = 0;
        }
      }
      for (const g of this.guards) {
        if (g.quarry !== b) continue;
        Object.assign(g, { mode: 'patrol', quarry: null, alert: 0, doubt: false, memory: 0, rest: 1, goal: null });
      }
      this.emit('buddyCaught', b);
    }
    pursue(g, p = this.player) {
      g.quarry = p;
      g.flushVisit = null;
      if (g.mode !== 'chase') {
        this.alarms++;
        // The shout, or the bark, brings the others over.
        for (const o of this.guards) if (o !== g && o.mode !== 'chase' && away(o, g) < 9) this.check(o, p);
        this.emit('spotted', g);
      }
      g.mode = 'chase';
      g.alert = 1;
      g.memory = 1.1;
      this.aim(g, p);
    }

    guard(g, dt) {
      if (this.daytime || g.mode === 'down') return;
      if (g.flushVisit && g.mode === 'patrol' && away(g, g.flushVisit.gate) > 2.5) g.flushVisit = null;
      const p = this.quarry(g),
        d = away(g, p),
        seen = this.sees(g, p);
      g.moved = 0;
      if (seen && d < 0.65) return p === this.buddy ? this.captureBuddy() : this.capture(g);
      if (seen) {
        g.last = { x: p.x, y: p.y };
        g.alert = Math.min(1, g.alert + dt * this.level.sight * (1.7 - (1.2 * d) / this.range(g, p)) * (p.crouch ? 0.7 : 1));
        if (g.alert === 1) this.pursue(g, p);
      } else if (g.mode !== 'chase') g.alert = Math.max(0, g.alert - dt * 0.4);
      this.exposure = Math.max(this.exposure, g.alert);

      if (g.mode === 'chase') return this.chase(g, dt, seen, this.level.chase);
      if (g.alert > 0.3 && seen) {
        // Not sure yet: he stops and stares.
        this.face(g, toward(g, p), dt, 2.5);
        g.doubt = g.alert > 0.55;
        return;
      }
      if (g.doubt) {
        g.doubt = false;
        this.check(g, g.last);
      }
      this.round(g, dt, 1.7);
    }
    sleepingDog(g) {
      return g.kind === 'dog' && this.minutes >= 360 && this.minutes < 720;
    }
    dog(g, dt) {
      if (this.sleepingDog(g)) return;
      const p = this.quarry(g),
        d = away(g, p),
        seen = this.sees(g, p) || (!p.hidden && !this.grace && d < 1.25 && this.clear(g, p, p.crouch));
      g.moved = 0;
      if (seen && d < 0.65) return p === this.buddy ? this.captureBuddy() : this.capture(g);
      if (seen) {
        g.alert = Math.min(1, g.alert + dt * this.level.sight * 2.2);
        if (g.alert === 1) this.pursue(g, p);
      } else if (g.mode !== 'chase') g.alert = Math.max(0, g.alert - dt * 0.6);
      this.exposure = Math.max(this.exposure, g.alert);
      if (g.mode === 'chase') return this.chase(g, dt, seen, this.level.dog);
      this.round(g, dt, 2.3);
    }
    chase(g, dt, seen, speed) {
      const p = g.quarry || this.player;
      if (seen) g.memory = 1.1;
      // For a moment after losing sight of you he still knows which way you went.
      if (g.memory > 0 && !p.hidden) this.aim(g, p);
      g.memory -= dt;
      const there = this.walk(g, speed, dt);
      if (seen) this.face(g, toward(g, p), dt, 8);
      else if (there) {
        this.emit('lost', g);
        g.quarry = null;
        g.mode = 'check';
        g.rest = 3.2;
        g.alert = 0.5;
      }
    }
    round(g, dt, hurry) {
      if (g.mode === 'check') {
        if (!this.walk(g, hurry, dt)) return;
        if (g.flushVisit) this.face(g, toward(g, g.flushVisit.gate), dt);
        else g.a = wrap(g.a + dt * 1.9);
        if ((g.rest -= dt) > 0) return;
        g.mode = 'patrol';
        g.goal = null;
      }
      if ((g.rest -= dt) > 0) return;
      if (!g.goal) this.aim(g, g.path[g.next]);
      if (!this.walk(g, this.level.patrol * (g.kind === 'dog' ? 1.2 : 1), dt)) return;
      g.next = (g.next + 1) % g.path.length;
      g.goal = null;
      g.rest = 1.3;
    }

    // Cameras and searchlights cannot catch you, but they call everybody who can.
    sweep() {
      const hurry = this.open ? 1.35 : 1;
      this.lights.forEach((l) => {
        const t = this.clock * l.speed * hurry + l.turn;
        l.x = l.cx + Math.sin(t) * l.rx;
        l.y = l.cy + Math.sin(t * 2 + l.turn) * l.ry;
      });
      for (const c of this.cameras) c.a = c.base + Math.sin(this.clock * 0.7 + c.x) * 0.75;
    }
    watch(dt) {
      this.sweep();
      const p = this.player,
        free = !p.hidden && !this.grace;
      for (const c of this.cameras) {
        const seen =
          free && c.on && away(c, p) < 5.5 && Math.abs(wrap(toward(c, p) - c.a)) < 0.36 && this.clear(c, p, p.crouch);
        this.trip(c, seen, dt, 1);
      }
      for (const l of this.lights)
        this.trip(l, free && away(l, p) < 1.5 && this.cell(p.x, p.y) === '.' && !this.covered(), dt, 1.25);
    }
    trip(eye, seen, dt, speed) {
      eye.alert = Math.max(0, Math.min(1, eye.alert + (seen ? dt * speed * this.level.sight : -dt * 0.7)));
      this.exposure = Math.max(this.exposure, eye.alert);
      if (eye.alert < 1) return;
      eye.alert = 0.4;
      this.alarms++;
      this.emit('alarm', eye);
      for (const g of this.guards) if (g.mode !== 'chase') this.check(g, this.player);
    }

    // Which side the nearest danger is on.
    feel() {
      const p = this.player;
      this.danger = 0;
      for (const g of this.guards) {
        if (g.mode === 'down' || this.sleepingDog(g) || (this.daytime && g.kind === 'guard')) continue;
        const k = Math.max(0, 1 - away(g, p) / (g.mode === 'chase' ? 9 : 5)) * (g.mode === 'chase' ? 1 : 0.35 + g.alert * 0.6);
        if (k > this.danger) {
          this.danger = k;
          this.bearing = wrap(toward(p, g) - p.a);
        }
      }
    }
    // Do you know where this guard is? Either you see him or you hear his boots.
    known(g) {
      const p = this.player,
        d = away(g, p);
      return (g.moved > 0 && d < 6.5) || (d < 14 && Math.abs(wrap(toward(p, g) - p.a)) < 0.8 && this.clear(p, g, p.crouch));
    }

    capture(g) {
      this.lives--;
      this.catches++;
      this.status = this.lives ? 'caught' : 'over';
      this.killer = g.kind;
      this.emit('caught', g);
    }

    explore() {
      this.scan = 0.12;
      const p = this.player;
      for (let i = -14; i <= 14; i++) {
        const a = p.a + i * 0.045;
        for (let r = 0; r < 9; r += 0.25) {
          const x = p.x + Math.cos(a) * r,
            y = p.y + Math.sin(a) * r;
          if (this.cell(x, y) !== '#' || (x >= 0 && y >= 0 && x < this.w && y < this.h))
            this.seen[Math.floor(y) * this.w + Math.floor(x)] = 1;
          if (this.opaque(x, y, p.crouch)) break;
        }
      }
    }
  }

  const api = { Escape, blocks, levels, walls, bars, low, solid, wrap, away, toward };
  if (typeof module === 'object') module.exports = api;
  else window.Prison = api;
})();
