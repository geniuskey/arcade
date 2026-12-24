'use strict';
// The rules of Othello on any board: holes, lighthouses, ice and tides included. No DOM.
(() => {
  const EMPTY = 0,
    BLACK = 1,
    WHITE = 2,
    WALL = 3;
  const ICE = 1,
    ANCHOR = 2; // what may protect a disc
  const LIGHT = 3; // points for a lighthouse square
  // . square   # hole   * lighthouse   i ice   ~ tide   B W first discs
  const boards = {
    eight: { name: '기본 8×8', rows: ['........', '........', '........', '...WB...', '...BW...', '........', '........', '........'] },
    six: { name: '작은 6×6', rows: ['......', '......', '..WB..', '..BW..', '......', '......'] },
    ten: { name: '큰 10×10', rows: ['..........', '..........', '..........', '..........', '....WB....', '....BW....', '..........', '..........', '..........', '..........'] },
    reef: { name: '모서리 없는 암초', rows: ['##....##', '#......#', '........', '...WB...', '...BW...', '........', '#......#', '##....##'] },
    ice: { name: '얼음판', rows: ['..i..i..', '........', 'i......i', '...WB...', '...BW...', 'i......i', '........', '..i..i..'] },
    light: { name: '등대판', rows: ['........', '.*....*.', '........', '...WB...', '...BW...', '........', '.*....*.', '........'] },
    isles: { name: '두 섬', rows: ['....##....', '....##....', '..........', '....WB....', '....BW....', '..........', '....##....', '....##....'] },
    tide: { name: '물때판', every: 5, rows: ['...~~...', '........', '........', '~..WB..~', '~..BW..~', '........', '........', '...~~...'] },
    shell: { name: '홀수 판', rows: ['#.......', '........', '.....#..', '...WB...', '...BW...', '..#.....', '........', '........'] },
    moon: { name: '달의 판', every: 7, rows: ['*......*', '...~~...', '........', '.~.WB.~.', '.~.BW.~.', '........', '...~~...', '*......*'] },
  };

  // Hash keys: two 32-bit numbers for every thing a square can hold.
  let seed = 0x2f6e2b1;
  const dice = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed | 0;
  };
  const CELLS = 144; // 12 x 12, the largest board with its rim
  const Z1 = Int32Array.from({ length: CELLS * 5 }, dice),
    Z2 = Int32Array.from({ length: CELLS * 5 }, dice);
  const T1 = dice(),
    T2 = dice();

  class Board {
    constructor(id = 'eight') {
      const plan = boards[id];
      this.id = id;
      this.h = plan.rows.length;
      this.w = plan.rows[0].length;
      this.stride = this.w + 2;
      const n = this.stride * (this.h + 2);
      this.cells = new Uint8Array(n).fill(WALL);
      this.armor = new Uint8Array(n);
      this.worth = new Uint8Array(n).fill(1);
      this.ice = new Uint8Array(n);
      this.tide = [];
      this.every = plan.every || 0;
      this.squares = [];
      this.ply = 0; // discs placed so far
      this.turn = BLACK;
      this.dirs = [-this.stride - 1, -this.stride, -this.stride + 1, -1, 1, this.stride - 1, this.stride, this.stride + 1];
      plan.rows.forEach((row, y) =>
        [...row].forEach((c, x) => {
          if (c === '#') return;
          const s = this.at(x, y);
          this.squares.push(s);
          this.cells[s] = c === 'B' ? BLACK : c === 'W' ? WHITE : EMPTY;
          if (c === '*') this.worth[s] = LIGHT;
          if (c === 'i') this.ice[s] = 1;
          if (c === '~') this.tide.push(s);
        }),
      );
      this.log = []; // undo stack
      this.rehash();
    }
    at(x, y) {
      return (y + 1) * this.stride + x + 1;
    }
    xy(s) {
      return [(s % this.stride) - 1, Math.floor(s / this.stride) - 1];
    }
    clone() {
      const b = Object.create(Board.prototype);
      Object.assign(b, this);
      for (const k of ['cells', 'armor', 'worth', 'ice']) b[k] = this[k].slice();
      b.squares = this.squares.slice();
      b.log = [];
      return b;
    }
    // A plain object survives the trip to the worker; this puts the methods back.
    static from(o) {
      return Object.assign(Object.create(Board.prototype), o);
    }
    rehash() {
      let a = 0,
        b = 0;
      for (const s of this.squares) {
        const c = this.cells[s];
        if (c === BLACK || c === WHITE) (a ^= Z1[s * 5 + c]), (b ^= Z2[s * 5 + c]);
        if (this.armor[s]) (a ^= Z1[s * 5 + 2 + this.armor[s]]), (b ^= Z2[s * 5 + 2 + this.armor[s]]);
      }
      if (this.turn === WHITE) (a ^= T1), (b ^= T2);
      this.h1 = a;
      this.h2 = b;
    }
    legal(s, who = this.turn) {
      const { cells, dirs } = this,
        foe = 3 - who;
      if (cells[s] !== EMPTY) return false;
      for (let k = 0; k < 8; k++) {
        const d = dirs[k];
        let i = s + d;
        if (cells[i] !== foe) continue;
        do i += d;
        while (cells[i] === foe);
        if (cells[i] === who) return true;
      }
      return false;
    }
    moves(who = this.turn) {
      const out = [];
      for (const s of this.squares) if (this.cells[s] === EMPTY && this.legal(s, who)) out.push(s);
      return out;
    }
    can(who = this.turn) {
      for (const s of this.squares) if (this.cells[s] === EMPTY && this.legal(s, who)) return true;
      return false;
    }
    // The discs a move takes, line by line from the new disc outwards.
    lines(s, who = this.turn) {
      const out = [],
        { cells, dirs } = this;
      if (cells[s] !== EMPTY) return out;
      for (const d of dirs) {
        const line = [];
        let i = s + d;
        while (cells[i] === 3 - who) line.push(i), (i += d);
        if (line.length && cells[i] === who) out.push(line);
      }
      return out;
    }
    flip(s) {
      const c = this.cells[s];
      this.cells[s] = 3 - c;
      this.h1 ^= Z1[s * 5 + 1] ^ Z1[s * 5 + 2];
      this.h2 ^= Z2[s * 5 + 1] ^ Z2[s * 5 + 2];
    }
    guard(s, kind) {
      const old = this.armor[s];
      if (old) (this.h1 ^= Z1[s * 5 + 2 + old]), (this.h2 ^= Z2[s * 5 + 2 + old]);
      if (kind) (this.h1 ^= Z1[s * 5 + 2 + kind]), (this.h2 ^= Z2[s * 5 + 2 + kind]);
      this.armor[s] = kind;
    }
    pass() {
      this.turn = 3 - this.turn;
      this.h1 ^= T1;
      this.h2 ^= T2;
    }
    // Places a disc. The log keeps what changed: +s flipped, -s cracked, then the count and the square.
    make(s) {
      const { cells, dirs, armor, log } = this,
        who = this.turn,
        foe = 3 - who;
      let n = 0;
      for (let k = 0; k < 8; k++) {
        const d = dirs[k];
        let i = s + d;
        if (cells[i] !== foe) continue;
        do i += d;
        while (cells[i] === foe);
        if (cells[i] !== who) continue;
        for (i -= d; i !== s; i -= d) {
          if (!armor[i]) this.flip(i), log.push(i), n++;
          else if (armor[i] === ICE) this.guard(i, 0), log.push(-i), n++;
        }
      }
      cells[s] = who;
      this.h1 ^= Z1[s * 5 + who];
      this.h2 ^= Z2[s * 5 + who];
      if (this.ice[s]) this.guard(s, ICE);
      this.ply++;
      if (this.every && this.ply % this.every === 0)
        for (const t of this.tide) if (cells[t] !== EMPTY && cells[t] !== WALL && armor[t] !== ANCHOR) this.flip(t), log.push(t), n++;
      log.push(n, s);
      this.pass();
      return n;
    }
    unmake() {
      const { log } = this,
        s = log.pop();
      let n = log.pop();
      this.pass();
      while (n--) {
        const i = log.pop();
        if (i > 0) this.flip(i);
        else this.guard(-i, ICE);
      }
      if (this.armor[s]) this.guard(s, 0);
      this.h1 ^= Z1[s * 5 + this.cells[s]];
      this.h2 ^= Z2[s * 5 + this.cells[s]];
      this.cells[s] = EMPTY;
      this.ply--;
    }
    score(who) {
      let n = 0;
      for (const s of this.squares) if (this.cells[s] === who) n += this.worth[s];
      return n;
    }
    get empties() {
      let n = 0;
      for (const s of this.squares) if (!this.cells[s]) n++;
      return n;
    }
    get over() {
      return !this.can(1) && !this.can(2);
    }
    // Discs until the tide turns
    get wait() {
      return this.every ? this.every - (this.ply % this.every) : 0;
    }
    // A square that can never be taken back: one side of each of its four axes is closed.
    corner(s) {
      const d = this.dirs;
      for (let k = 0; k < 4; k++) if (this.cells[s + d[k]] !== WALL && this.cells[s + d[7 - k]] !== WALL) return false;
      return true;
    }
    get corners() {
      return this.squares.filter((s) => this.corner(s));
    }
  }

  // Moon cards. `spot` says which squares may be chosen; without it the card works at once.
  const cards = {
    anchor: { name: '닻', text: '내 돌 하나가 끝까지 뒤집히지 않습니다', spot: (b, s, me) => b.cells[s] === me && !b.armor[s], use: (b, s) => b.guard(s, ANCHOR) },
    glass: { name: '망원경', text: '이번 차례에 자리를 가리키면 상대의 답이 보입니다' },
    wave: { name: '물결', text: '모서리가 아닌 상대 돌 하나를 뒤집습니다', spot: (b, s, me) => b.cells[s] === 3 - me && !b.armor[s] && !b.corner(s), use: (b, s) => b.flip(s) },
    lamp: { name: '등불', text: `모서리가 아닌 칸 하나를 ${LIGHT}점짜리 등대로 만듭니다`, spot: (b, s) => b.cells[s] !== WALL && b.worth[s] === 1 && !b.corner(s), use: (b, s) => (b.worth[s] = LIGHT) },
    ebb: { name: '썰물', text: '모서리가 아닌 빈칸 하나를 없앱니다', spot: (b, s) => b.cells[s] === EMPTY && !b.corner(s), use: (b, s) => ((b.cells[s] = WALL), (b.squares = b.squares.filter((q) => q !== s)), (b.tide = b.tide.filter((q) => q !== s))) },
    twice: { name: '두 걸음', text: '이번 차례에 두 번 둡니다. 둘째 수는 모서리에 둘 수 없습니다' },
  };

  // One game between two sides, with cards, takebacks and a record for the review.
  class Match {
    constructor(id, { cards: hand = [], me = BLACK, emit = () => {} } = {}) {
      this.id = id;
      this.board = new Board(id);
      this.me = me;
      this.hand = hand.map((c) => ({ id: c, used: false }));
      this.emit = emit;
      this.record = []; // { who, s, board } with the board before the move
      this.past = []; // states for taking back
      this.script = []; // moves and cards, enough to play the game again
      this.double = 0; // 2 before the first of two steps, 1 before the second
      this.glass = false;
      this.last = null;
      this.passed = { 1: 0, 2: 0 };
      this.cracks = { 1: 0, 2: 0 };
      this.took = { 1: 0, 2: 0 }; // most discs in one move
      this.helped = false;
    }
    get turn() {
      return this.board.turn;
    }
    get over() {
      return this.board.over;
    }
    moves() {
      const m = this.board.moves();
      return this.double === 1 ? m.filter((s) => !this.board.corner(s)) : m;
    }
    keep() {
      this.past.push({ script: this.script.length, board: this.board.clone(), hand: this.hand.map((c) => ({ ...c })), record: this.record.length, double: this.double, glass: this.glass, last: this.last, passed: { ...this.passed }, cracks: { ...this.cracks }, took: { ...this.took } });
    }
    // Back to the last time `who` was to move.
    back(who) {
      return this.rewind(this.past.findLastIndex((p) => p.board.turn === who));
    }
    // To the state just before move n of the record
    before(n) {
      return this.rewind(this.past.findLastIndex((p) => p.record === n));
    }
    rewind(i) {
      const p = this.past[i];
      if (!p) return false;
      this.past.length = i;
      this.record.length = p.record;
      this.script.length = p.script;
      const { board, hand, double, glass, last, passed, cracks, took } = p;
      Object.assign(this, { board, hand, double, glass, last, passed, cracks, took });
      return true;
    }
    play(s) {
      const b = this.board,
        who = b.turn;
      if (!this.moves().includes(s)) return null;
      this.keep();
      this.script.push([s]);
      this.record.push({ who, s, board: b.clone() });
      const lines = b.lines(s),
        armor = b.armor.slice(),
        turning = b.every && b.wait === 1,
        before = b.cells.slice();
      b.make(s);
      const cracked = lines.flat().filter((q) => armor[q] === ICE);
      const tide = turning ? b.tide.filter((q) => before[q] !== EMPTY || q === s).filter((q) => b.armor[q] !== ANCHOR) : [];
      const took = lines.flat().filter((q) => !armor[q]).length;
      this.cracks[who] += cracked.length;
      this.took[who] = Math.max(this.took[who], took);
      this.last = s;
      this.glass = false;
      const move = { who, s, lines: lines.map((l) => l.filter((q) => armor[q] !== ANCHOR)), cracked, tide, took, corner: b.corner(s), again: false, passes: 0 };
      if (this.double && --this.double) {
        b.pass();
        if (this.moves().length) move.again = true;
        else (this.double = 0), b.pass();
      }
      if (!move.again && !b.can()) {
        if (b.can(3 - b.turn)) this.passed[b.turn]++, (move.passes = b.turn), b.pass();
      }
      this.emit('move', move);
      return move;
    }
    // Cards are played before the move, by the side that holds them.
    spots(id) {
      const c = cards[id];
      return c.spot ? this.board.squares.filter((s) => c.spot(this.board, s, this.me)) : [];
    }
    use(id, s) {
      const card = this.hand.find((c) => c.id === id && !c.used);
      if (!card || this.turn !== this.me || this.double) return false;
      if (cards[id].spot && !this.spots(id).includes(s)) return false;
      this.keep();
      this.script.push([id, s || 0]);
      card.used = true;
      if (id === 'glass') this.glass = true;
      else if (id === 'twice') this.double = 2;
      else cards[id].use(this.board, s);
      this.board.rehash();
      this.emit('card', { id, s });
      // the last move may have been taken away
      if (!this.board.can() && this.board.can(3 - this.turn)) this.passed[this.turn]++, this.board.pass(), this.emit('stuck');
      return true;
    }
    replay(script) {
      for (const [a, b] of script) if (typeof a === 'number' ? !this.play(a) : !this.use(a, b)) return false;
      return true;
    }
    result() {
      const a = this.board.score(this.me),
        b = this.board.score(3 - this.me);
      return { mine: a, theirs: b, won: a > b, draw: a === b };
    }
  }

  const api = { Board, Match, boards, cards, EMPTY, BLACK, WHITE, WALL, ICE, ANCHOR, LIGHT };
  if (typeof module !== 'undefined') module.exports = api;
  else self.Othello = api;
})();
