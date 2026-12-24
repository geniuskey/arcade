'use strict';
// Who guards the galaxy, what can be found there, and the way through it. No DOM.
(() => {
  const { Fight } = typeof module !== 'undefined' ? require('./game.js') : window.Cosmic;

  // A plan is a round of [deed, moves until it happens, how much].
  // rock: a meteor falls   freeze   pit: a hole for a while   swap   pull: everything slides
  // roar: a heart is lost unless enough damage is done in time (in % of its strength)
  // lock: a direction is barred   shield: weak merges bounce off   walk: goes to another side
  const guardians = {
    fox: { name: '꼬리별 여우', hp: 1, plan: [['rock', 4, 1], ['walk', 4], ['roar', 8], ['rock', 3, 1], ['walk', 3]] },
    owl: { name: '서리 부엉이', hp: 1, plan: [['freeze', 4, 1], ['walk', 4], ['freeze', 4, 2], ['roar', 8]] },
    turtle: { name: '돌등 거북', hp: 1.1, plan: [['shield', 4, 16], ['rock', 4, 2], ['walk', 4], ['roar', 8], ['rock', 4, 1]] },
    crab: { name: '나침반 게', hp: 1, plan: [['lock', 4], ['rock', 3, 2], ['roar', 8], ['walk', 4], ['lock', 4]] },
    moth: { name: '거울 나방', hp: 0.95, plan: [['swap', 3], ['walk', 3], ['roar', 8], ['swap', 3], ['freeze', 4, 2]] },
    jelly: { name: '구멍 해파리', hp: 1, plan: [['pit', 3, 1], ['walk', 4], ['roar', 8], ['pit', 4, 2], ['swap', 3]] },
    whale: { name: '물결 고래', hp: 1.1, plan: [['pull', 3], ['rock', 4, 2], ['roar', 8], ['pull', 3], ['walk', 3]] },
  };
  const bosses = [
    {
      id: 'hares', name: '쌍둥이 달토끼', hp: 740, memory: 128, pair: true, boss: true,
      rows: ['#...#', '.....', '.....', '.....', '#...#'],
      plan: [['rock', 4, 2], ['walk', 4], ['roar', 8], ['swap', 4]],
      late: [['rock', 3, 2], ['walk', 3], ['roar', 7], ['swap', 3]],
    },
    {
      id: 'stag', name: '서리 왕관 사슴', hp: 2000, memory: 256, boss: true,
      rows: ['.....', '.....', '#...#', '.....', '.....'],
      plan: [['freeze', 4, 2], ['walk', 4], ['roar', 8], ['lock', 4], ['shield', 4, 16]],
      late: [['freeze', 3, 3], ['roar', 7], ['walk', 3], ['shield', 3, 16], ['pull', 3]],
    },
    {
      id: 'lion', name: '검은 태양 사자', hp: 3600, memory: 256, boss: true,
      rows: ['.....', '.....', '..#..', '.....', '.....'],
      plan: [['pit', 4, 2], ['walk', 4], ['roar', 8], ['rock', 3, 2], ['pull', 3]],
      late: [['pit', 3, 2], ['roar', 7], ['walk', 3], ['freeze', 3, 2], ['swap', 3], ['shield', 3, 32]],
    },
  ];
  const acts = [
    { name: '붉은 모래 은하', pool: ['fox', 'owl', 'turtle'], hp: [240, 330, 420] },
    { name: '얼음 고리 은하', pool: ['crab', 'moth', 'turtle', 'owl'], hp: [600, 760, 920] },
    { name: '잠든 심장 은하', pool: ['jelly', 'whale', 'moth', 'crab'], hp: [1150, 1400, 1650] },
  ];
  // How many of the same can be held is the second word.
  const relics = {
    corner: ['모서리 대장간', 2, '모서리에서 합치면 두 배로 때립니다.'],
    chain: ['잇단 불꽃', 1, '합친 조각이 같은 조각과 이어지면 한 번에 또 합쳐집니다.'],
    triple: ['세 겹 단조', 1, '같은 조각 셋이 나란히 만나면 한 번에 네 배가 됩니다.'],
    wild: ['무지개 조각', 2, '무엇과도 합쳐지는 조각이 가끔 나옵니다.'],
    heavy: ['무거운 별', 2, '32 이상을 빚으면 절반만큼 더 때립니다.'],
    small: ['잔별 다발', 2, '8 이하를 빚을 때마다 6씩 더 때립니다.'],
    twin: ['나란한 빛', 2, '한 번에 여럿 합칠 때 붙는 힘이 두 배가 됩니다.'],
    mirror: ['달 거울', 2, '빗나간 빛도 35%만큼 때립니다.'],
    bowl: ['깊은 빛그릇', 2, '빛을 3만큼 더 담고, 2만큼 더 채워 시작합니다.'],
    cheap: ['가벼운 망치', 1, '망치와 자리 바꿈에 드는 빛이 1 줄어듭니다.'],
    first: ['잉걸불', 2, '싸움마다 32 조각 하나를 놓고 시작합니다.'],
    clock: ['느린 시계', 1, '수호자의 모든 행동이 한 수씩 늦어집니다.'],
    warm: ['따뜻한 손', 1, '얼어붙은 조각이 두 수 만에 녹습니다.'],
    crush: ['돌 먹는 별', 2, '바위나 얼음을 깰 때마다 14만큼 때리고 빛을 얻습니다.'],
    room: ['너른 하늘', 2, '빈칸 하나마다 5%씩 더 때립니다.'],
    breath: ['마지막 숨', 2, '싸움마다 한 번, 막혀도 심장을 잃지 않습니다.'],
    wait: ['벼린 인내', 1, '때리지 않은 수마다 다음 빛이 15%씩 세집니다. 열 번까지 쌓입니다.'],
    low: ['작은 융합', 1, '2와 4도 합쳐져 8이 됩니다.'],
    seed: ['굵은 씨앗', 2, '4가 훨씬 자주 나옵니다.'],
    sand: ['되감는 모래', 1, '싸움마다 세 번, 빛 없이 되돌립니다.'],
    echo: ['겹울림', 1, '같은 원소끼리 합치면 효과가 한 번 더 울립니다.'],
    psun: ['태양 주머니', 2, '태양 조각이 더 나옵니다. 합칠 때 두 배로 때립니다.'],
    pice: ['얼음 주머니', 2, '얼음 조각이 더 나옵니다. 합치면 수호자가 한 수 늦어집니다.'],
    pstone: ['돌 주머니', 2, '돌 조각이 더 나옵니다. 합치면 둘레의 바위, 얼음과 방패를 깹니다.'],
    pvoid: ['공허 주머니', 2, '공허 조각이 더 나옵니다. 합치면 가장 작은 조각을 삼켜 더 때립니다.'],
  };
  const sparks = {
    sun: ['태양 불씨', '태양 조각은 합칠 때 두 배로 때립니다.'],
    ice: ['얼음 불씨', '얼음 조각을 합치면 수호자의 행동이 한 수 늦어집니다.'],
    stone: ['돌 불씨', '돌 조각을 합치면 둘레의 바위와 얼음, 방패가 깨집니다.'],
    void: ['공허 불씨', '공허 조각을 합치면 가장 작은 조각을 삼켜 더 때립니다.'],
  };
  const levels = {
    easy: { hearts: 5, power: 0.7, slow: 1 },
    normal: { hearts: 4, power: 1, slow: 0 },
    hard: { hearts: 3, power: 1.35, slow: 0 },
  };

  class Run {
    constructor(level = 'normal', spark = 'sun', seed = 1) {
      Object.assign(this, { level, spark, seed: seed >>> 0 || 1, act: 0, row: -1, spot: 0, relics: {}, memories: 0, moves: 0, glow: 0, best: 0 });
      this.hearts = this.max = levels[level].hearts;
      this.chart();
      this.mark();
    }
    random() {
      this.seed = (Math.imul(this.seed, 48271) >>> 0) % 2147483647 || 1;
      return this.seed / 2147483647;
    }
    pick(list) {
      return list[Math.floor(this.random() * list.length)];
    }
    // Four steps to an act: two fights to choose from, two rows of all sorts, the boss.
    chart() {
      const foes = [...acts[this.act].pool].sort(() => this.random() - 0.5),
        foe = (k) => foes[k % foes.length];
      const mix = (list) => list.sort(() => this.random() - 0.5);
      this.map = [
        [{ kind: 'fight', foe: foe(0) }, { kind: 'fight', foe: foe(1) }],
        mix([{ kind: 'fight', foe: foe(2) }, { kind: 'gate' }, { kind: 'fight', foe: foe(3) }]),
        mix([{ kind: 'elite', foe: this.pick(foes) }, { kind: 'rest' }, { kind: 'fight', foe: foe(1) }]),
        [{ kind: 'boss' }],
      ];
      this.map.forEach((row) => row.forEach((n) => (n.seed = Math.floor(this.random() * 1e9))));
      this.row = -1;
      this.spot = 0;
    }
    get open() {
      if (this.row < 0) return [0, 1];
      if (this.row === 0) return this.spot ? [1, 2] : [0, 1];
      if (this.row === 1) return [this.spot - 1, this.spot, this.spot + 1].filter((k) => k >= 0 && k < 3);
      return this.row === 2 ? [0] : [];
    }
    get node() {
      return this.map[this.row]?.[this.spot];
    }
    go(spot) {
      this.row++;
      this.spot = spot;
      return this.node;
    }
    foe(node) {
      if (node.kind === 'boss') return bosses[this.act];
      const g = guardians[node.foe],
        elite = node.kind === 'elite';
      const row = this.map.findIndex((r) => r.includes(node));
      // the very first guardian only shows its tricks
      const calm = !this.act && !row;
      return { ...g, id: node.foe, elite, name: (elite ? '성난 ' : '') + g.name, hp: g.hp * acts[this.act].hp[Math.min(2, row)] * (elite ? 1.35 : 1), plan: elite ? g.plan.map(([k, c, n]) => [k, c - 1, k === 'shield' || !n ? n : n + 1]) : calm ? g.plan.filter((p) => p[0] !== 'roar') : g.plan };
    }
    fight(node = this.node) {
      const l = levels[this.level];
      const f = new Fight({ foe: this.foe(node), own: { ...this.relics, glow: this.glow }, spark: this.spark, hearts: this.hearts, power: l.power, slow: l.slow, seed: node.seed });
      this.glow = 0;
      return f;
    }
    // After a fight. Returns how many things may be chosen, 0 at the very end.
    finish(f) {
      this.hearts = f.hearts;
      this.moves += f.turn;
      this.best = Math.max(this.best, f.top);
      const kind = this.node.kind;
      if (kind === 'boss') {
        if (f.memory) this.memories |= 1 << this.act;
        this.hearts = Math.min(this.max, this.hearts + 1);
        if (this.act === 2) return 0;
      }
      return kind === 'fight' ? 1 : 2;
    }
    nextAct() {
      this.act++;
      this.chart();
      this.mark();
    }
    offer(n = 3) {
      const list = Object.keys(relics).filter((id) => (this.relics[id] || 0) < relics[id][1]);
      // echo is useless without a pouch
      const fit = list.filter((id) => id !== 'echo' || ['psun', 'pice', 'pstone', 'pvoid'].some((p) => this.relics[p]));
      return fit.map((id) => [this.random(), id]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
    }
    take(id) {
      this.relics[id] = (this.relics[id] || 0) + 1;
    }
    heal() {
      this.hearts = Math.min(this.max, this.hearts + 1);
    }
    // An act can be tried again from its beginning.
    mark() {
      this.start = null;
      this.start = JSON.stringify(this);
    }
    again() {
      const start = this.start;
      Object.assign(this, JSON.parse(start), { start });
      this.hearts = Math.max(this.hearts, Math.min(this.max, 2));
      // a different sky each time
      this.seed = (this.seed + this.moves * 7 + 12345) >>> 0;
      this.chart();
    }
    static load(text) {
      const d = JSON.parse(text);
      if (!d || !levels[d.level] || !Array.isArray(d.map) || !(d.act >= 0 && d.act < 3)) return null;
      return Object.assign(Object.create(Run.prototype), d);
    }
  }

  const api = { guardians, bosses, acts, relics, sparks, levels, Run };
  if (typeof module !== 'undefined') module.exports = api;
  else window.CosmicJourney = api;
})();
