import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, addPlayer, start, submit, tick, configure, publicState, rematch,
  COUNTDOWN_MS, POP_FREEZE_MS, CATEGORY_THRESHOLD, METER_BY_TIER,
} from '../src/engine.js';

function game(settings = {}, n = 3) {
  const g = createGame(settings, () => 0.5);
  for (let i = 0; i < n; i++) addPlayer(g, { id: 'abc'[i], nick: 'ABC'[i] });
  start(g, 0);
  return g;
}
const fresh = (g) => g.prompt.entries.find((x) => !g.used.includes(x.id) && x.tier === 1) || g.prompt.entries.find((x) => !g.used.includes(x.id));

test('defaults: 3 hearts, fuse 10-30 s, 8 s minimum turn, 600 points per heart', () => {
  const g = game();
  assert.ok(g.players.every((p) => p.lives === 3));
  assert.deepEqual(
    { turnMax: g.settings.turnMax, minTurn: g.settings.minTurn, maxLives: g.settings.maxLives, meterTarget: g.settings.meterTarget },
    { turnMax: 30, minTurn: 8, maxLives: 5, meterTarget: 600 },
  );
  const fuse = g.fuseEnd - COUNTDOWN_MS;
  assert.ok(fuse >= 10000 && fuse <= 30000);
});

test('nobody can answer during the 3 s countdown', () => {
  const g = game();
  assert.equal(submit(g, g.turn, fresh(g).names[0], 1000).reason, 'wait');
  assert.equal(submit(g, g.turn, fresh(g).names[0], COUNTDOWN_MS + 1).ok, true);
});

test('passing keeps the remaining fuse, but never less than the minimum turn', () => {
  const g = game();
  const t = g.fuseEnd - 2000; // 2 s left
  submit(g, g.turn, fresh(g).names[0], t);
  assert.equal(g.fuseEnd - t, 8000);
  const t2 = t + 1000; // 7 s left -> back to 8
  submit(g, g.turn, fresh(g).names[0], t2);
  assert.equal(g.fuseEnd - t2, 8000);
});

test('a pop costs a heart, then a new question, a new fuse and a short freeze', () => {
  const g = game();
  const holder = g.turn;
  const before = g.prompt.id;
  const at = g.fuseEnd;
  tick(g, at);
  assert.equal(g.players.find((p) => p.id === holder).lives, 2);
  assert.notEqual(g.turn, holder);
  assert.notEqual(g.prompt.id, before);
  assert.equal(g.freezeUntil, at + POP_FREEZE_MS);
  assert.equal(publicState(g).round.why, 'pop');
  assert.equal(submit(g, g.turn, fresh(g).names[0], at + 100).reason, 'wait');
});

test('the question changes after enough accepted answers', () => {
  const g = game();
  const first = g.prompt.id;
  let t = COUNTDOWN_MS;
  for (let i = 0; i < CATEGORY_THRESHOLD; i++) { t = Math.max(t, g.freezeUntil) + 10; submit(g, g.turn, fresh(g).names[0], t); }
  assert.notEqual(g.prompt.id, first);
  assert.equal(publicState(g).round.why, 'cleared');
});

test('the meter fills by rarity and a full meter gives a heart', () => {
  const g = game({ meterTarget: 50 });
  const p = g.players.find((x) => x.id === g.turn);
  p.lives = 2;
  let t = COUNTDOWN_MS;
  const id = g.turn;
  while (p.lives === 2) {
    t = Math.max(t, g.freezeUntil) + 10;
    if (g.turn !== id) { submit(g, g.turn, fresh(g).names[0], t); continue; }
    const r = submit(g, id, fresh(g).names[0], t);
    assert.ok(r.ok);
  }
  assert.equal(p.lives, 3);
  assert.ok(p.meter < 50);
  assert.equal(METER_BY_TIER[3] > METER_BY_TIER[1], true);
});

test('last player standing wins; placings follow the order players went out', () => {
  const g = game({ lives: 1 });
  const out1 = g.turn;
  tick(g, g.fuseEnd);
  const out2 = g.turn;
  tick(g, g.fuseEnd);
  assert.equal(g.phase, 'over');
  const st = publicState(g);
  const winner = st.players.find((p) => p.alive);
  assert.equal(st.result.winnerId, winner.id);
  assert.deepEqual(st.ranking, [winner.id, out2, out1]);
  rematch(g);
  assert.equal(g.phase, 'lobby');
});

test('host settings are clamped to their ranges', () => {
  const g = createGame({});
  addPlayer(g, { id: 'a', nick: 'A' });
  configure(g, { turnMax: 5, minTurn: 99, maxLives: 2, lives: 9, meterTarget: 77 });
  assert.equal(g.settings.turnMax, 10);
  assert.equal(g.settings.minTurn, 15);
  assert.equal(g.settings.maxLives, 2);
  assert.equal(g.settings.lives, 2);
  assert.equal(g.settings.meterTarget, 100);
});
