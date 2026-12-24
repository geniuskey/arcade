'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Board, Match, boards, cards, EMPTY, BLACK, WHITE, WALL, ICE, ANCHOR, LIGHT } = require('./game.js');
const { think } = require('./brain.js');
const { folks, risky, slots, howOf } = require('./folks.js');
const { seeded } = require('./bot.cjs');

// Sets up a position from rows of . B W
function lay(id, rows, turn = BLACK) {
  const b = new Board(id);
  rows.forEach((row, y) => [...row].forEach((c, x) => b.cells[b.at(x, y)] !== WALL && (b.cells[b.at(x, y)] = c === 'B' ? BLACK : c === 'W' ? WHITE : EMPTY)));
  b.turn = turn;
  b.rehash();
  return b;
}
const wrap = (b, options) => Object.assign(new Match(b.id, options), { board: b });

test('the number of games matches the known counts', () => {
  const b = new Board();
  const count = (d) => {
    if (!d) return 1;
    const m = b.moves();
    let n = 0;
    for (const s of m) b.make(s), (n += count(d - 1)), b.unmake();
    return n;
  };
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(count), [4, 12, 56, 244, 1396, 8200]);
});
test('taking a move back restores everything, on every board', () => {
  const random = seeded(5);
  for (const id in boards) {
    const b = new Board(id),
      states = [];
    const photo = () => [b.cells.join(''), b.armor.join(''), b.turn, b.ply, b.h1, b.h2].join('|');
    while (!b.over) {
      const m = b.moves();
      if (!m.length) {
        states.push(['pass', photo()]);
        b.pass();
        continue;
      }
      states.push(['move', photo()]);
      b.make(m[Math.floor(random() * m.length)]);
      const [h1, h2] = [b.h1, b.h2];
      b.rehash();
      assert.deepEqual([b.h1, b.h2], [h1, h2], id);
    }
    for (const [kind, before] of states.reverse()) {
      kind === 'pass' ? b.pass() : b.unmake();
      assert.equal(photo(), before, id);
    }
  }
});
test('a side that cannot move passes, and the game ends when neither can', () => {
  const b = lay('six', ['BW....', '......', '......', '......', '......', 'BW....']);
  const m = wrap(b, {});
  const move = m.play(b.at(2, 0));
  assert.equal(move.passes, WHITE);
  assert.equal(m.turn, BLACK);
  m.play(b.at(2, 5));
  assert.ok(m.over);
  assert.equal(m.result().mine, 6);
});
test('lines do not cross a hole', () => {
  const b = lay('shell', ['........', '........', '....W...', '........', '........', '........', '........', '........']);
  b.cells[b.at(3, 2)] = BLACK;
  assert.equal(b.legal(b.at(5, 2)), false);
  assert.equal(b.cells[b.at(5, 2)], WALL);
});
test('a disc on ice cracks first and turns the second time', () => {
  const b = new Board('ice'),
    s = b.at(2, 0);
  assert.ok(b.ice[s]);
  const c = lay('ice', ['.WB.....', '........', '........', '........', '........', '........', '........', '........'], WHITE);
  c.cells[c.at(1, 0)] = WHITE;
  c.guard(s, ICE);
  c.make(c.at(3, 0));
  assert.equal(c.cells[s], BLACK);
  assert.equal(c.armor[s], 0);
  c.unmake();
  assert.equal(c.armor[s], ICE);
});
test('the tide turns every fifth disc and spares an anchored one', () => {
  const b = new Board('tide');
  const [a, z] = b.tide;
  b.cells[a] = BLACK;
  b.cells[z] = BLACK;
  b.guard(z, ANCHOR);
  for (let i = 0; i < 4; i++) b.make(b.moves()[0]);
  assert.equal(b.wait, 1);
  const before = b.cells[a];
  b.make(b.moves().find((s) => !b.lines(s).flat().includes(a)));
  assert.equal(b.cells[a], 3 - before);
  assert.equal(b.cells[z], BLACK);
});
test('lighthouses count three', () => {
  const b = lay('light', ['........', '.B......', '........', '........', '........', '........', '........', 'W.......']);
  assert.equal(b.score(BLACK), LIGHT);
  assert.equal(b.score(WHITE), 1);
});
test('corners are found on odd shapes too', () => {
  assert.equal(new Board('eight').corners.length, 4);
  assert.equal(new Board('reef').corners.length, 8);
  assert.equal(new Board('isles').corners.length, 8);
  // and a disc there really never turns
  const random = seeded(11);
  for (const id of ['reef', 'isles', 'shell', 'eight']) {
    const b = new Board(id),
      held = new Map();
    while (!b.over) {
      const m = b.moves();
      if (!m.length) b.pass();
      else b.make(m[Math.floor(random() * m.length)]);
      for (const s of b.corners) if (b.cells[s]) assert.equal(held.get(s) ?? b.cells[s], b.cells[s]), held.set(s, b.cells[s]);
    }
  }
});

const after = (hand) => {
  const m = new Match('eight', { cards: hand });
  m.play(m.moves()[0]);
  m.play(m.moves()[0]);
  return m;
};
test('each card works once, and only on allowed squares', () => {
  let m = after(['anchor']);
  const s = m.spots('anchor')[0];
  assert.equal(m.use('anchor', m.board.moves()[0]), false);
  assert.ok(m.use('anchor', s));
  assert.equal(m.use('anchor', m.spots('anchor')[0]), false);
  const random = seeded(3);
  while (!m.over) {
    const l = m.moves();
    m.play(l[Math.floor(random() * l.length)]);
    assert.equal(m.board.cells[s], BLACK, 'anchored to the end');
  }
  m = after(['wave']);
  const w = m.spots('wave')[0];
  m.use('wave', w);
  assert.equal(m.board.cells[w], BLACK);
  m = after(['lamp']);
  assert.ok(!m.spots('lamp').some((q) => m.board.corner(q)));
  const l = m.spots('lamp')[0];
  m.use('lamp', l);
  assert.equal(m.board.worth[l], LIGHT);
  m = after(['ebb']);
  const e = m.spots('ebb')[0],
    n = m.board.empties;
  m.use('ebb', e);
  assert.equal(m.board.empties, n - 1);
  assert.equal(m.board.legal(e), false);
});
test('two steps: the same side moves twice, not into a corner', () => {
  const m = after(['twice']);
  m.use('twice');
  assert.ok(m.play(m.moves()[0]).again);
  assert.equal(m.turn, BLACK);
  assert.ok(m.moves().every((s) => !m.board.corner(s)));
  const last = m.play(m.moves()[0]);
  assert.ok(!last.again);
  assert.equal(m.turn, WHITE);
});
test('taking back, going back to a move, and playing a script again', () => {
  const m = after(['lamp', 'ebb']);
  m.use('lamp', m.spots('lamp')[3]);
  const photo = (q) => q.board.cells.join('') + q.board.worth.join('') + q.board.turn + q.hand.map((c) => c.used);
  const here = photo(m);
  m.play(m.moves()[0]);
  m.play(m.moves()[0]);
  const again = new Match('eight', { cards: ['lamp', 'ebb'] });
  assert.ok(again.replay(m.script));
  assert.equal(photo(again), photo(m));
  assert.ok(m.back(BLACK));
  assert.equal(photo(m), here);
  assert.ok(m.back(BLACK));
  assert.ok(!m.hand[0].used, 'a card comes back as well');
  assert.ok(again.before(1));
  assert.equal(again.record.length, 1);
  assert.equal(again.turn, WHITE);
});
test('the mind takes a free corner and never offers an illegal move', () => {
  const b = lay('eight', ['.WB.....', '........', '........', '...WB...', '...BWB..', '........', '........', '........']);
  assert.equal(think(b, { depth: 3 }).s, b.at(0, 0));
  const random = seeded(8);
  for (const f of folks) {
    const m = new Match(f.board);
    for (let i = 0; i < 12 && !m.over; i++) {
      const r = think(m.board, howOf(f, i, i > 6), random);
      assert.ok(m.moves().includes(r.s), f.id);
      m.play(r.s);
    }
  }
});
test('near the end it plays perfectly', () => {
  // compare with a plain search of every line
  const random = seeded(21);
  for (let g = 0; g < 6; g++) {
    const b = new Board('six');
    while (b.empties > 7 && !b.over) {
      const m = b.moves();
      if (m.length) b.make(m[Math.floor(random() * m.length)]);
      else b.pass();
    }
    if (b.over || !b.can()) continue;
    const full = () => {
      const m = b.moves();
      if (!m.length) {
        if (!b.can(3 - b.turn)) return b.score(b.turn) - b.score(3 - b.turn);
        b.pass();
        const v = -full();
        b.pass();
        return v;
      }
      let best = -99;
      for (const s of m) b.make(s), (best = Math.max(best, -full())), b.unmake();
      return best;
    };
    const v = full(),
      r = think(b, { depth: 2, end: 8 });
    assert.ok(r.exact);
    assert.equal(r.v, v * 100 + Math.sign(v) * 20000);
  }
});
test('the coast is complete', () => {
  assert.equal(folks.length, 11);
  assert.deepEqual([slots([]), slots(['octo']), slots(['octo', 'ghost'])], [1, 2, 3]);
  assert.deepEqual(folks.map((f) => f.gift).filter(Boolean).sort(), Object.keys(cards).sort());
  for (const f of folks) {
    assert.ok(boards[f.board] && f.wish && f.hello && f.lesson && f.won && f.lost, f.id);
    assert.equal(!!f.talk.tide, !!boards[f.board].every, f.id);
  }
  assert.equal(risky(new Board()).size >= 4, true);
});
