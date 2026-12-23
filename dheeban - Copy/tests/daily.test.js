import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyPrompts, DAILY_COUNT } from '../src/daily.js';

const day = (n) => new Date(Date.UTC(2026, 11, 1 + n)).toISOString().slice(0, 10);
const ids = (key) => dailyPrompts(key).map((p) => p.id);

test('each day has new questions: nothing comes back within ten days', () => {
  const all = [];
  for (let n = 0; n < 60; n++) {
    const today = ids(day(n));
    assert.equal(new Set(today).size, DAILY_COUNT);
    const recent = new Set(all.slice(-9).flat());
    assert.deepEqual(today.filter((id) => recent.has(id)), [], day(n));
    all.push(today);
  }
});

test('the same day gives everyone the same questions', () => {
  assert.deepEqual(ids(day(22)), ids(day(22)));
});

test('a practice run still gets a set of its own', () => {
  assert.equal(ids('practice:0.123').length, DAILY_COUNT);
  assert.notDeepEqual(ids('practice:0.123'), ids('practice:0.456'));
});
