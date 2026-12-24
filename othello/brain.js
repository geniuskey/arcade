'use strict';
// The one who thinks: alpha-beta with a table, exact near the end. Runs in a worker, and in node for the tests.
(() => {
  const inNode = typeof module !== 'undefined';
  const page = !inNode && typeof window !== 'undefined';
  if (!inNode && !page) importScripts('game.js');
  const { Board, WALL } = inNode ? require('./game.js') : self.Othello;

  const WIN = 20000;
  const SIZE = 1 << 17;
  const k1 = new Int32Array(SIZE),
    k2 = new Int32Array(SIZE),
    val = new Int32Array(SIZE),
    info = new Int32Array(SIZE); // move | depth << 8 | kind << 14 | age << 16
  let age = 0;

  // What each player cares about. Everything is in hundredths of a disc, roughly.
  const plain = { corner: 320, near: 1, edge: 14, mob: 260, front: 11, disc: 0, light: 60, stable: 60 };

  class Mind {
    constructor(board, style = {}) {
      this.b = board;
      this.style = { ...plain, ...style };
      this.nodes = 0;
      this.limit = Infinity;
      const { dirs, cells, squares } = board;
      this.table = new Int16Array(cells.length);
      this.rank = new Int16Array(cells.length); // for trying good squares first
      const corner = new Set(board.corners);
      this.corners = [...corner];
      this.beside = this.corners.map((c) => {
        const out = [];
        dirs.forEach((d, k) => {
          if (cells[c + d] !== WALL && !corner.has(c + d)) out.push([c + d, [0, 2, 5, 7].includes(k) ? 110 : 45]);
        });
        return out;
      });
      for (const s of squares) {
        let closed = 0;
        for (let k = 0; k < 4; k++) if (cells[s + dirs[k]] === WALL || cells[s + dirs[7 - k]] === WALL) closed++;
        this.table[s] = closed === 3 ? this.style.edge : closed === 4 ? this.style.corner : 0;
        this.rank[s] = closed === 4 ? 900 : closed === 3 ? 60 : 10;
      }
      for (const list of this.beside) for (const [s, v] of list) this.rank[s] = -v;
      age = (age + 1) & 0x3fff;
    }
    // Worth of the position for the side to move
    judge() {
      const { b, style, table } = this,
        { cells, dirs, squares, worth, armor } = b,
        me = b.turn,
        foe = 3 - me;
      let v = 0,
        front = 0,
        mine = 0,
        theirs = 0,
        discs = 0;
      for (let q = 0; q < squares.length; q++) {
        const s = squares[q],
          c = cells[s];
        if (!c) {
          let a = false,
            z = false;
          for (let k = 0; k < 8; k++) {
            const d = dirs[k];
            let i = s + d,
              n = cells[i];
            if (n === 0 || n === WALL) continue;
            if (n === me) front++;
            else front--;
            if (n === me ? z : a) continue;
            const first = n;
            do n = cells[(i += d)];
            while (n === first);
            if (n === 3 - first) first === me ? (z = true) : (a = true);
          }
          if (a) mine++;
          if (z) theirs++;
        } else {
          const w = table[s] + style.disc * worth[s] + (worth[s] - 1) * style.light + (armor[s] ? 25 : 0);
          v += c === me ? w : -w;
          discs++;
        }
      }
      v += (style.mob * (mine - theirs)) / (mine + theirs + 2);
      v -= front * style.front;
      for (let k = 0; k < this.corners.length; k++) {
        const own = cells[this.corners[k]],
          list = this.beside[k];
        for (let j = 0; j < list.length; j++) {
          const c = cells[list[j][0]];
          if (!c) continue;
          if (!own) v += (c === me ? -1 : 1) * list[j][1] * style.near;
          else if (c === own) v += (c === me ? 1 : -1) * style.stable;
        }
      }
      return v | 0;
    }
    final() {
      const { b } = this,
        me = b.turn;
      let d = 0;
      for (const s of b.squares) {
        const c = b.cells[s];
        if (c) d += c === me ? b.worth[s] : -b.worth[s];
      }
      return d * 100 + (d > 0 ? WIN : d < 0 ? -WIN : 0);
    }
    // `depth` counts plies; `free` is the number of empty squares. exact: search to the very end.
    seek(depth, alpha, beta, free, exact) {
      if (++this.nodes > this.limit) throw this;
      const { b } = this;
      if (!free) return this.final();
      if (!exact && depth <= 0) return this.judge();
      const deep = exact ? 63 : depth;
      const slot = (b.h1 ^ (b.h2 >>> 7)) & (SIZE - 1);
      let best0 = 0;
      const store = deep > 1;
      if (store && k1[slot] === b.h1 && k2[slot] === b.h2 && (info[slot] >>> 16 & 0x3fff) === age) {
        const n = info[slot];
        best0 = n & 255;
        if (((n >> 8) & 63) >= deep) {
          const kind = (n >> 14) & 3,
            v = val[slot];
          if (kind === 0 || (kind === 1 && v >= beta) || (kind === 2 && v <= alpha)) return v;
        }
      }
      const list = [],
        { squares, cells } = b;
      for (let q = 0; q < squares.length; q++) if (!cells[squares[q]] && b.legal(squares[q])) list.push(squares[q]);
      if (!list.length) {
        if (!b.can(3 - b.turn)) return this.final();
        b.pass();
        const v = -this.seek(depth, -beta, -alpha, free, exact);
        b.pass();
        return v;
      }
      if (list.length > 1) {
        const mark = this.rank;
        if (exact ? free > 6 : depth > 2) {
          // the fewer answers, the better
          const n = new Map();
          for (const s of list) {
            b.make(s);
            let k = 0;
            for (let q = 0; q < squares.length; q++) if (!cells[squares[q]] && b.legal(squares[q])) k++;
            b.unmake();
            n.set(s, (s === best0 ? 1e5 : 0) + mark[s] - k * 40);
          }
          list.sort((x, y) => n.get(y) - n.get(x));
        } else list.sort((x, y) => (y === best0 ? 1e5 : mark[y]) - (x === best0 ? 1e5 : mark[x]));
      }
      let best = -1e9,
        move = 0,
        low = alpha;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        b.make(s);
        let v;
        if (i && deep > 2) {
          v = -this.seek(depth - 1, -low - 1, -low, free - 1, exact);
          if (v > low && v < beta) v = -this.seek(depth - 1, -beta, -low, free - 1, exact);
        } else v = -this.seek(depth - 1, -beta, -low, free - 1, exact);
        b.unmake();
        if (v > best) (best = v), (move = s);
        if (v > low) low = v;
        if (low >= beta) break;
      }
      if (store) {
        k1[slot] = b.h1;
        k2[slot] = b.h2;
        val[slot] = best;
        info[slot] = move | (deep << 8) | ((best >= beta ? 1 : best <= alpha ? 2 : 0) << 14) | (age << 16);
      }
      return best;
    }
    // Values of the root moves, best first. `full` gives every move its true value.
    root(moves, depth, exact, full) {
      const { b } = this,
        free = b.empties;
      let low = -1e9;
      const out = [];
      for (const s of moves) {
        b.make(s);
        let v;
        if (full || !out.length) v = -this.seek(depth - 1, -1e9, 1e9, free - 1, exact);
        else {
          v = -this.seek(depth - 1, -low - 1, -low, free - 1, exact);
          if (v > low) v = -this.seek(depth - 1, -1e9, -low, free - 1, exact);
        }
        b.unmake();
        low = Math.max(low, v);
        out.push({ s, v });
      }
      return out.sort((x, y) => y.v - x.v);
    }
  }

  // depth: plies looked ahead; end: empty squares from which it plays perfectly; nodes: a ceiling on the work;
  // slip: how far its judgement wavers.
  function think(board, { depth = 4, end = 8, nodes = 3e5, slip = 0, style, moves, full = false } = {}, random = Math.random) {
    const b = Board.from(board).clone(),
      mind = new Mind(b, style),
      free = b.empties;
    const mark = mind.rank;
    let list = (moves || b.moves()).slice().sort((x, y) => mark[y] - mark[x]);
    if (!list.length) return null;
    let best = list.map((s) => ({ s, v: 0 })),
      done = 0,
      exact = false;
    mind.limit = nodes;
    const wide = full || slip > 0;
    try {
      const most = Math.min(depth, free);
      for (let d = 1; d <= most; d++) {
        best = mind.root(list, d, false, wide);
        list = best.map((m) => m.s);
        done = d;
      }
      if (free <= end) {
        mind.limit = mind.nodes + nodes * 4;
        best = mind.root(list, 99, true, wide);
        exact = true;
      }
    } catch (e) {
      if (e !== mind) throw e;
    }
    if (slip && !exact) for (const m of best) m.v += (random() + random() - 1) * slip;
    if (slip) best.sort((x, y) => y.v - x.v);
    return { s: best[0].s, v: best[0].v, list: best, depth: done, exact, nodes: mind.nodes };
  }

  // How good was a move? Used by the review after a game.
  function review(board, played) {
    const r = think(board, { depth: 5, end: 11, nodes: 2e5, full: true });
    const mine = r.list.find((m) => m.s === played);
    return { best: r.s, value: r.v, played: mine ? mine.v : r.v, exact: r.exact };
  }

  const api = { think, review, plain };
  if (inNode) module.exports = api;
  else if (page) self.OthelloBrain = api;
  else
    self.onmessage = ({ data: { id, kind, board, how, played } }) => self.postMessage({ id, out: kind === 'review' ? review(board, played) : think(board, how) });
})();
