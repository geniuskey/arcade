const test = require('node:test'),
  assert = require('node:assert/strict');
const { campaign } = require('./bot.cjs');
const lostCities = (r) => r.log.some((l) => !/:6c/.test(l));

test('a good player keeps all six cities on normal', () => {
  for (const seed of [11, 222, 3333]) {
    const r = campaign('normal', seed, { react: 0.25, blur: 0.06 });
    assert.equal(r.log.length - r.tries, 12);
    assert.ok(r.tries === 0 && r.g.living === 6, r.log.join(' '));
  }
});
test('a clumsy player loses cities on normal, yet reaches the dawn', () => {
  let falls = 0;
  for (const seed of [11, 222, 3333]) {
    const r = campaign('normal', seed, { react: 0.8, blur: 0.4 });
    assert.equal(r.log.length - r.tries, 12, r.log.join(' '));
    assert.ok(lostCities(r));
    falls += r.tries;
  }
  assert.ok(falls > 0);
});
test('easy forgives a slow beginner', () => {
  for (const seed of [11, 222, 3333]) assert.ok(campaign('easy', seed, { react: 1.1, blur: 0.6 }).tries <= 1);
});
test('the keys alone are enough', () => {
  for (const seed of [11, 222]) {
    const r = campaign('normal', seed, { keys: true, react: 0.3 });
    assert.equal(r.log.length - r.tries, 12, r.log.join(' '));
  }
});
