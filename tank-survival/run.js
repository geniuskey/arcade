'use strict';
// A run through the city: the branching map, the parts bolted on along the way and the hulls to start with.
(() => {
  const { START } = typeof module !== 'undefined' ? require('./game.js') : window.Tank;

  // add changes the numbers in place; n is how many are mounted. with: parts it works well with.
  const parts = {
    bounce: { name: '도탄 코일', text: '포탄이 강철 벽에서 한 번 더 튕깁니다', max: 3, with: ['heat', 'home'], add: (s, n) => (s.bounce += n) },
    heat: { name: '달군 포탄', text: '포탄이 튕길 때마다 피해 +40%', max: 2, with: ['bounce'], add: (s, n) => (s.heat += n) },
    twin: { name: '쌍열 포신', text: '포탄을 한 발 더 쏩니다. 한 발의 피해는 줄어듭니다', max: 3, with: ['burn', 'chain'], add: (s, n) => (s.count += n) },
    loader: { name: '자동 장전기', text: '장전 시간 -17%', max: 4, with: ['burn', 'blast'], add: (s, n) => (s.cool *= 0.83 ** n) },
    calibre: { name: '큰 구경', text: '포탄 피해 +25%', max: 4, with: ['charge', 'aim'], add: (s, n) => (s.dmg *= 1 + 0.25 * n) },
    blast: { name: '고폭탄', text: '포탄이 터지며 둘레까지 피해를 줍니다', max: 3, with: ['boom', 'twin'], add: (s, n) => (s.blast += 14 + n * 9) },
    boom: { name: '화약 상자', text: '포탄 폭발, 지뢰, 기름통이 40% 더 크고 강합니다', max: 2, with: ['blast', 'mines'], add: (s, n) => (s.boom += 0.4 * n) },
    burn: { name: '소이탄', text: '맞은 적이 3초 동안 불탑니다', max: 3, with: ['twin', 'loader'], add: (s, n) => (s.burn += n) },
    pierce: { name: '철갑탄', text: '적 하나를 뚫고 나가고, 앞 장갑을 절반 무시합니다', max: 2, with: ['calibre'], add: (s, n) => (s.pierce += n) },
    aim: { name: '조준 레이저', text: '포탄이 튕길 길이 보입니다. 뒤를 맞히면 피해가 더 큽니다', max: 2, with: ['bounce', 'calibre'], add: (s, n) => (s.aim += n) },
    home: { name: '자석 포탄', text: '포탄이 가까운 적 쪽으로 휩니다', max: 2, with: ['bounce', 'mirror'], add: (s, n) => (s.home += n) },
    chain: { name: '번개 탑', text: '맞은 적에게서 가까운 적으로 번개가 옮습니다', max: 3, with: ['twin', 'loader'], add: (s, n) => (s.chain += n) },
    plate: { name: '덧댄 앞장갑', text: '최대 내구도 +20, 앞에서 받는 피해가 크게 줄어듭니다', max: 3, with: ['ram'], add: (s, n) => ((s.hp += 20 * n), (s.front *= 0.7 ** n)) },
    ram: { name: '충각', text: '달려서 들이받으면 적이 다치고 벽이 부서집니다', max: 2, with: ['turbo', 'plate'], add: (s, n) => (s.ram += n) },
    turbo: { name: '터보 엔진', text: '속도 +16%', max: 3, with: ['ram', 'mines'], add: (s, n) => ((s.speed *= 1 + 0.16 * n), (s.turn *= 1 + 0.1 * n)) },
    cell: { name: '육각 전지', text: '방패 전력 +30, 튕겨내는 때가 넉넉해집니다', max: 3, with: ['mirror', 'charge', 'wave'], add: (s, n) => ((s.energy += 30 * n), (s.window += 0.07 * n)) },
    mirror: { name: '거울 장갑', text: '튕겨낸 포탄의 피해 +80%', max: 3, with: ['cell', 'home'], add: (s, n) => (s.mirror *= 1 + 0.8 * n) },
    wave: { name: '충격 방출기', text: '제때 튕겨내면 충격파로 둘레의 적을 밀어냅니다', max: 2, with: ['cell', 'mirror'], add: (s, n) => (s.wave += n) },
    charge: { name: '과충전 회로', text: '방패 전력이 가득하면 다음 포탄 피해 +60%', max: 2, with: ['cell', 'calibre'], add: (s, n) => (s.charge += n) },
    drones: { name: '호위 드론', text: '둘레를 도는 드론이 적을 쏩니다', max: 3, with: ['bounce'], add: (s, n) => (s.drones += n) },
    mines: { name: '지뢰 살포기', text: '달리는 동안 지뢰를 떨어뜨립니다', max: 2, with: ['boom', 'turbo'], add: (s, n) => (s.mines += n) },
    heal: { name: '수리 로봇', text: '적을 부술 때마다 내구도 +2.5', max: 3, with: ['loader'], add: (s, n) => (s.heal += n) },
  };
  const hulls = {
    thunder: { name: '천둥', text: '무엇이든 무난한 전차', need: '', set: {}, parts: {} },
    lynx: { name: '살쾡이', text: '빠르고 약합니다. 충각을 달고 나섭니다', need: '첫 보스를 부수면 열립니다', set: { hp: 75, speed: 84, turn: 5, front: 0.7 }, parts: { ram: 1 } },
    rhino: { name: '코뿔소', text: '느리지만 앞이 단단하고 포가 무겁습니다', need: '두 번째 보스를 부수면 열립니다', set: { hp: 140, speed: 52, turn: 2.9, front: 0.25, dmg: 27, cool: 0.68 }, parts: {} },
    mirror: { name: '거울', text: '포는 약하지만 방패가 강합니다', need: '포탄을 모두 40번 튕겨내면 열립니다', set: { hp: 85, dmg: 14, energy: 140, window: 0.32 }, parts: { mirror: 1 } },
  };
  const places = {
    fight: { name: '교전', text: '몰려오는 적을 모두 부수세요', prize: '부품 하나' },
    elite: { name: '정예', text: '이름난 전차가 길을 막습니다', prize: '좋은 부품과 많은 고철' },
    convoy: { name: '호송', text: '트럭이 도시를 빠져나갈 때까지 지키세요', prize: '부품 하나와 수리' },
    fortress: { name: '요새', text: '벽을 뚫고 들어가 발전기를 부수세요', prize: '부품 하나와 많은 고철' },
    repair: { name: '정비소', text: '싸움 없이 전차를 손봅니다', prize: '수리 또는 강화' },
    shop: { name: '부품 상점', text: '고철로 부품을 삽니다', prize: '고철을 씁니다' },
    boss: { name: '보스', text: '구역의 주인', prize: '다음 구역으로' },
  };
  const acts = [
    { name: '무너진 도심', boss: '강철 불도저' },
    { name: '불타는 공장', boss: '말벌 여왕' },
    { name: '검은 성벽', boss: '강철 심장' },
  ];

  class Run {
    constructor(mode, hull = 'thunder', random = Math.random) {
      Object.assign(this, { mode, hull, random, parts: { ...hulls[hull].parts }, scrap: 20, bonus: 0, act: 0, row: -1, spot: 0, time: 0, kills: 0, reflects: 0 });
      this.map = acts.map((_, a) => this.chart(a));
      this.hp = this.stats.hp;
    }
    // Three rows to choose from, then the boss.
    chart(a) {
      const pick = (list) => list.splice(Math.floor(this.random() * list.length), 1)[0];
      const second = ['convoy', 'shop', 'elite', 'fight'],
        third = ['repair', 'fortress', 'elite', 'convoy'];
      const middle = [pick(second), pick(second), pick(second)];
      const last = ['repair', 'fortress', this.random() < 0.5 ? 'shop' : 'elite'].sort(() => this.random() - 0.5);
      return [a ? ['fight', third[1 + Math.floor(this.random() * 3)]] : ['fight', 'fight'], middle, last, ['boss']];
    }
    get stats() {
      const s = { ...START, ...hulls[this.hull].set };
      s.hp += this.bonus;
      for (const id in this.parts) parts[id].add(s, this.parts[id]);
      return s;
    }
    get depth() {
      return this.act * 4 + this.row;
    }
    get place() {
      return this.map[this.act][this.row][this.spot];
    }
    // Which places of the next row a road leads to.
    get ahead() {
      const next = this.map[this.act][this.row + 1];
      if (!next) return [];
      return next.map((_, i) => i).filter((i) => this.row < 0 || this.linked(this.row, this.spot, i));
    }
    linked(row, i, j) {
      const m = this.map[this.act],
        x = (n, k) => (n < 2 ? 0.5 : k / (n - 1));
      return Math.abs(x(m[row].length, i) - x(m[row + 1].length, j)) <= 0.5;
    }
    go(i) {
      this.row++;
      this.spot = i;
      return this.place;
    }
    plan() {
      return { kind: this.place, depth: this.depth, mode: this.mode, stats: this.stats, hp: this.hp };
    }
    // Takes the outcome of a battle. True when the whole run is won.
    after(battle) {
      this.hp = Math.min(this.stats.hp, battle.me.hp);
      this.scrap += battle.scrap;
      this.kills += battle.kills;
      this.reflects += battle.reflects;
      this.time += battle.t;
      if (battle.kind === 'convoy' && !battle.lost) this.mend(0.25);
      else if (battle.kind !== 'boss') this.mend(0.08); // field repairs
      if (battle.kind !== 'boss') return false;
      this.mend(0.6);
      this.act++;
      this.row = -1;
      return this.act >= acts.length;
    }
    mend(share) {
      this.hp = Math.min(this.stats.hp, this.hp + this.stats.hp * share);
    }
    // Different parts to choose from. Those that suit what is mounted come up more often.
    offer(n = 3) {
      const bag = Object.keys(parts)
        .filter((id) => (this.parts[id] || 0) < parts[id].max)
        .map((id) => ({ id, w: this.random() * (this.suits(id).length ? 1.5 : 1) * (this.parts[id] ? 1.15 : 1) }));
      return bag.sort((a, b) => b.w - a.w).slice(0, n).map((o) => o.id);
    }
    suits(id) {
      return parts[id].with.filter((k) => this.parts[k]);
    }
    mount(id) {
      const had = this.stats.hp;
      this.parts[id] = (this.parts[id] || 0) + 1;
      this.hp += Math.max(0, this.stats.hp - had);
    }
    price(id) {
      return 34 + this.act * 10 + (this.parts[id] || 0) * 8;
    }
    toJSON() {
      const { random, ...state } = this;
      return state;
    }
    static load(state) {
      const run = Object.assign(Object.create(Run.prototype), state, { random: Math.random });
      return run.map?.length === acts.length && hulls[run.hull] && run.act < acts.length ? run : null;
    }
  }
  const api = { Run, parts, hulls, places, acts };
  if (typeof module !== 'undefined') module.exports = api;
  else Object.assign(window.Tank, api);
})();
