'use strict';
// A driver that plays with the same inputs as a person. It proves the jobs can be done.
const { Night, newSave, pilot, lane, speed, far } = require('./game.js');
const city = require('./city.js');
const STEP = 1 / 60;
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function drive(g, skill) {
  const me = g.me;
  if (g.goal?.van) {
    // Keep a good distance behind the van.
    const van = g.goal, d = far(me, van);
    if (!me.path || (me.think -= STEP) <= 0) {
      me.path = lane(city.route(me.x, me.y, van.x, van.y), 22);
      me.leg = me.path.length > 2 ? 1 : 0;
      me.think = 0.5;
    }
    return pilot(me, me.path, STEP, { pace: d < 190 ? (d < 130 ? 0 : 90) : 100 + (d - 190), corner: 140, dodge: g.cars, stop: d < 200 });
  }
  let goal = g.goal;
  if (g.stars && !goal) {
    // Run away: far corners first, then somewhere under a roof or behind houses.
    if (!me.hide || far(me, me.hide) < 90 || (me.age -= STEP) <= 0) {
      const cops = g.cars.filter((c) => c.role === 'cop' || c.role === 'block');
      const score = (n) => {
        const way = city.route(me.x, me.y, n.x, n.y)[1] || n;
        const near = Math.min(900, ...cops.map((c) => far(c, n))), first = Math.min(300, ...cops.map((c) => far(c, way)));
        const turn = Math.cos(Math.atan2(way.y - me.y, way.x - me.x) - me.a) * Math.min(1, far(me, way) / 60);
        return near * 0.7 + first + turn * 420 - far(me, n) * 0.1 + g.random() * 150;
      };
      me.hide = city.nodes.filter((n) => far(me, n) > 350 && far(me, n) < 1500).map((n) => [score(n), n]).sort((a, b) => b[0] - a[0])[0][1];
      me.age = 6;
      me.path = null;
    }
    goal = me.hide;
  }
  if (!goal) return {};
  if (me.to !== goal || !me.path || (me.think -= STEP) <= 0) {
    me.to = goal;
    let points = city.route(me.x, me.y, goal.x, goal.y);
    if (g.rivals && g.gates[me.gate + 1]) {
      const n = g.gates[me.gate + 1];
      points = points.concat(city.route(goal.x, goal.y, n.x, n.y));
    }
    me.path = lane(points, 13);
    me.leg = me.path.length > 1 ? 1 : 0;
    me.think = 1.5;
  }
  const i = pilot(me, me.path, STEP, { corner: skill.corner, pace: skill.pace, dodge: g.cars, hand: skill.hand, stop: !!goal.stop });
  return i;
}
const good = { corner: 105, pace: 400, hand: false },
  plain = { corner: 90, pace: 170, hand: false };

// Plays one job, trying each step again after a failure. Returns what happened.
function play(index, { level = 'normal', seed = 1, skill = good, save = newSave(), tries = 6, limit = 400 } = {}) {
  const log = { tries: 1, fails: [], hits: 0, tricks: 0, heat: 0, t: 0, caught: 0 };
  save.job = Math.max(save.job, index);
  const g = new Night({ level, save, random: dice(seed * 7919 + index), emit: (e, a) => {
    if (e === 'hit') log.hits++;
    if (e === 'trick') log.tricks++;
    if (e === 'won') log.pay = a;
    if (e === 'failed') log.fails.push(g.k + a);
  } });
  g.start(index);
  while (g.over !== 'won' && log.t < limit) {
    g.update(STEP, drive(g, skill));
    log.t += STEP;
    log.heat = Math.max(log.heat, g.heat);
    if (g.over === 'failed') {
      if (log.tries >= tries) break;
      log.tries++;
      g.retry();
    }
  }
  log.won = g.over === 'won';
  log.save = save;
  return log;
}
function endless({ seed = 1, skill = good, limit = 600 } = {}) {
  let end = null;
  const g = new Night({ random: dice(seed * 911), emit: (e, a) => e === 'finished' && (end = a) });
  g.endless();
  let t = 0;
  while (!end && t < limit) g.update(STEP, drive(g, skill)), (t += STEP);
  return { t, ...end };
}
module.exports = { play, endless, drive, dice, good, plain, STEP };
if (require.main === module) {
  const [from = 0, to = 13, seeds = 2, level = 'normal', who = 'good'] = process.argv.slice(2);
  for (let i = +from; i <= +to; i++)
    for (let s = 1; s <= +seeds; s++) {
      const r = play(i, { seed: s, level, skill: who === 'good' ? good : plain });
      console.log(i, level, who, r.won ? 'won' : 'LOST', r.t.toFixed(0) + 's', 'tries', r.tries, r.fails.join(','), 'hits', r.hits, 'tricks', r.tricks, 'heat', r.heat.toFixed(0), JSON.stringify(r.pay || ''));
    }
}
