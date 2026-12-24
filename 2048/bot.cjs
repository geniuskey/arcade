// A player for the tests: looks two moves ahead with the rules a person sees.
const { Fight, Board, Classic } = require('./game.js');
const { Run } = require('./journey.js');

const ring = {};
// How comfortable is this board? Room, order along a snake from the best corner, big neighbours.
function comfort(b) {
  let free = 0,
    bad = 0,
    near = 0,
    top = 0,
    at = 0;
  const lg = b.cells.map((t, i) => {
    if (!b.open[i] || b.pits[i]) return -1;
    if (!t) return free++, 0;
    if (t.rock) return bad++, -1;
    const l = Math.log2(t.v) - (t.ice ? 0.5 : 0);
    if (l > top) (top = l), (at = i);
    return l;
  });
  ring[b.w + 'x' + b.h] ??= lg.map((_, i) => b.beside(i));
  const beside = ring[b.w + 'x' + b.h];
  lg.forEach((l, i) => {
    if (l <= 0) return;
    for (const j of beside[i]) if (j > i && lg[j] > 0) near -= Math.abs(l - lg[j]) * Math.min(l, lg[j]) * 0.35;
      else if (j > i && lg[j] < 0) near -= l * 0.2;
  });
  const edge = beside[at].length;
  return Math.min(free, 9) * 2.4 + (free < 3 ? -12 * (3 - free) : 0) + near - bad * 3 + (edge === 2 ? top : edge === 3 ? 0 : -top);
}
const quick = (f) => Fight.prototype.copy.call(f);
// want: 'win' strikes whenever it can, 'memory' saves its blows for the right side
function value(f, dir, want, deep) {
  const c = quick(f);
  c.past = [];
  c.lock = f.lock && { ...f.lock };
  c.shield = f.shield && { ...f.shield };
  c.intent = { ...f.intent };
  const hp = c.hp,
    light = c.light,
    hearts = c.hearts;
  if (c.blocked(dir)) return null;
  const e = c.move(dir);
  if (!e) return null;
  if (c.status === 'won') return want === 'memory' && !c.memory ? -400 : 500;
  if (c.status === 'lost') return -900;
  let v = (want === 'memory' ? -26 : 34) * ((hp - c.hp) / Math.min(hp + 40, 260)) + (c.light - light) * 0.5 - (hearts - c.hearts) * 160;
  if (f.intent.kind === 'roar' && f.intent.left > 0 && want !== 'memory') v += 22 * Math.min(1, (hp - c.hp) / f.intent.left);
  // what is announced will come: count it a little already
  const i = c.intent;
  if (i.cells) for (const k of i.cells) if (c.cells[k] && !c.cells[k].rock) v -= Math.log2(Math.max(2, c.cells[k].v)) * (i.kind === 'swap' ? 0.4 : 1) * (3 / (i.count + 1));
  if (deep) {
    let best = -Infinity;
    for (let d = 0; d < 4; d++) {
      const w = value(c, d, want, deep - 1);
      if (w !== null && w > best) best = w;
    }
    return v + (best === -Infinity ? -100 : best);
  }
  return v + comfort(c);
}
function play(f, { want = 'win', deep = 1, slip = 0, limit = 700, tools = true } = {}) {
  let n = 0,
    s = 7;
  const chance = () => (s = (s * 16807) % 2147483647) / 2147483647;
  while (f.status === 'play' && n++ < limit) {
    const list = [0, 1, 2, 3].map((d) => [value(f, d, want, deep), d]).filter((x) => x[0] !== null);
    if (tools && f.free().length < 2 && f.ready('hammer')) {
      const trash = f.cells.flatMap((t, i) => (t ? [i] : [])).sort((a, b) => (f.cells[a].rock ? 0 : f.cells[a].v) - (f.cells[b].rock ? 0 : f.cells[b].v))[0];
      f.use('hammer', [trash]);
      continue;
    }
    if (!list.length) break;
    list.sort((a, b) => b[0] - a[0]);
    f.move((slip && chance() < slip ? list[Math.floor(chance() * list.length)] : list[0])[1]);
  }
  return f;
}
// A whole journey. Goes where a person would: rests when hurt, strong foes when well.
function travel(level, seed, { spark = 'sun', memory = false, ...skill } = {}) {
  const run = new Run(level, spark, seed),
    log = [];
  const like = ['chain', 'first', 'twin', 'heavy', 'corner', 'triple', 'clock', 'room', 'psun', 'breath', 'low', 'mirror', 'cheap'];
  const choose = () => {
    const o = run.offer(3);
    run.take(o.sort((a, b) => ((like.indexOf(a) + 99) % 99) - ((like.indexOf(b) + 99) % 99))[0]);
  };
  for (;;) {
    const open = run.open,
      kinds = open.map((k) => run.map[run.row + 1][k].kind);
    let k = kinds.indexOf('rest');
    if (k < 0 || run.hearts === run.max) k = Math.max(0, kinds.indexOf('gate') >= 0 ? kinds.indexOf('gate') : kinds.indexOf('fight'));
    const node = run.go(open[k]);
    if (node.kind === 'rest') {
      run.heal();
      continue;
    }
    if (node.kind === 'gate') {
      choose();
      continue;
    }
    const f = play(run.fight(), { ...skill, want: memory && node.kind === 'boss' ? 'memory' : 'win' });
    log.push(`${run.act}${node.kind === 'boss' ? 'B' : node.kind === 'elite' ? 'E' : ''}${f.foe.id}:${f.turn}t h${f.hearts} ${f.top}${f.memory ? 'M' : ''}`);
    if (f.status !== 'won') return { won: false, run, log, at: `${run.act}.${run.row}` };
    const n = run.finish(f);
    if (!n) return { won: true, run, log };
    for (let i = 0; i < n; i++) choose();
    if (node.kind === 'boss') run.nextAct();
  }
}
module.exports = { play, travel, comfort };
