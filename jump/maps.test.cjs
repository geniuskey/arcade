const { test } = require('node:test');
const assert = require('node:assert/strict');
const { stages } = require('./game.js');
const { voyage, crossings } = require('./bot.cjs');

test('every star, every gem and the launch star can be reached', () => {
  stages.forEach((s, index) => {
    const g = voyage(index),
      edges = crossings(index),
      seen = new Set([0]);
    for (let more = true; more; ) {
      more = false;
      for (const e of edges) if (seen.has(e.from) && !seen.has(e.to)) seen.add(e.to), (more = true);
    }
    for (const p of g.planets) assert.ok(seen.has(p.id), `${s.name}: planet ${p.name}`);
    // and back again, so nobody is stranded before the stars are complete
    const home = new Set([g.goal ? g.goal.p.id : 0]);
    for (let more = true; more; ) {
      more = false;
      for (const e of edges) if (home.has(e.to) && !home.has(e.from)) home.add(e.from), (more = true);
    }
    for (const p of g.planets) assert.ok(home.has(p.id), `${s.name}: no way on from ${p.name}`);
    g.items.filter((i) => i.kind !== 'dust').forEach((item, i) => {
      assert.ok(edges.some((e) => e.got.includes(i)), `${s.name}: ${item.kind} on ${item.p.name}`);
    });
  });
});
