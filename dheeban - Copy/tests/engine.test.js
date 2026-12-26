import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, addPlayer, removePlayer, restoreGame, start, submit, tick, configure, publicState, rematch,
  COUNTDOWN_MS, POP_FREEZE_MS, CATEGORY_THRESHOLD, METER_BY_TIER, vote, rekey,
} from '../src/engine.js';

function game(settings = {}, n = 3) {
  const g = createGame(settings, () => 0.5);
  for (let i = 0; i < n; i++) addPlayer(g, { id: 'abcde'[i], nick: 'ABCDE'[i] });
  start(g, 0);
  return g;
}
const fresh = (g) => g.prompt.entries.find((x) => !g.used.includes(x.id) && x.tier === 1) || g.prompt.entries.find((x) => !g.used.includes(x.id));

test('defaults: 3 hearts, 20 s a turn, 300 points per heart', () => {
  const g = game();
  assert.ok(g.players.every((p) => p.lives === 3));
  assert.deepEqual(
    { turnMax: g.settings.turnMax, maxLives: g.settings.maxLives, meterTarget: g.settings.meterTarget },
    { turnMax: 20, maxLives: 5, meterTarget: 300 },
  );
  assert.equal(g.fuseEnd - COUNTDOWN_MS, 20000);
});

test('nobody can answer during the 3 s countdown', () => {
  const g = game();
  assert.equal(submit(g, g.turn, fresh(g).names[0], 1000).reason, 'wait');
  assert.equal(submit(g, g.turn, fresh(g).names[0], COUNTDOWN_MS + 1).ok, true);
});

test('every player gets a full timer of their own when the wolf reaches them', () => {
  const g = game();
  const full = g.settings.turnMax * 1000;
  assert.equal(g.fuseEnd - COUNTDOWN_MS, full);
  const t = g.fuseEnd - 2000; // 2 s left
  submit(g, g.turn, fresh(g).names[0], t);
  assert.equal(g.fuseEnd - t, full);
  submit(g, g.turn, fresh(g).names[0], t + 1000);
  assert.equal(g.fuseEnd - (t + 1000), full);
});

test('a question already asked is not asked again in the next game', () => {
  const g = game();
  const seen = [g.prompt.id];
  for (let i = 0; i < 20; i++) {
    tick(g, g.fuseEnd);
    if (g.phase === 'over') { rematch(g); assert.ok(start(g, g.clock)); }
    seen.push(g.prompt.id);
  }
  assert.equal(new Set(seen).size, seen.length);
});

test('two questions in a row come from different categories', () => {
  const g = game({ lives: 9, maxLives: 9 });
  for (let i = 0; i < 15; i++) {
    const before = g.category.id;
    tick(g, g.fuseEnd);
    assert.notEqual(g.category.id, before);
  }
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
  configure(g, { turnMax: 5, maxLives: 2, lives: 9, meterTarget: 77 });
  assert.equal(g.settings.turnMax, 10);
  assert.equal(g.settings.maxLives, 2);
  assert.equal(g.settings.lives, 2);
  assert.equal(g.settings.meterTarget, 100);
});

test('only the player holding the wolf can answer', () => {
  const g = game();
  const other = g.players.find((p) => p.id !== g.turn).id;
  assert.equal(submit(g, other, fresh(g).names[0], COUNTDOWN_MS + 1).reason, 'not_turn');
});

test('if the holder leaves, the next player starts with a full timer', () => {
  const g = game();
  const t = g.fuseEnd - 1000;
  const holder = g.turn;
  removePlayer(g, holder, t);
  assert.notEqual(g.turn, holder);
  assert.ok(g.players.some((p) => p.id === g.turn && p.alive));
  assert.equal(g.fuseEnd - t, g.settings.turnMax * 1000);
  assert.equal(g.phase, 'round');
});

test('when everyone else leaves, the last player wins', () => {
  const g = game();
  removePlayer(g, 'b', COUNTDOWN_MS + 10);
  removePlayer(g, 'c', COUNTDOWN_MS + 20);
  assert.equal(g.phase, 'over');
  assert.equal(g.result.winnerId, 'a');
});

test('a new host keeps the question, the turn and the answers already given', () => {
  const g = game();
  const t = COUNTDOWN_MS + 1;
  const said = fresh(g);
  submit(g, g.turn, said.names[0], t);
  const st = publicState(g);
  const h = restoreGame(st, () => 0.5, undefined, t + 500);
  assert.equal(h.phase, 'round');
  assert.equal(h.prompt.id, g.prompt.id);
  assert.equal(h.turn, g.turn);
  assert.equal(submit(h, h.turn, said.names[0], t + 600).reason, 'duplicate');
  const left = h.fuseEnd - (t + 500);
  assert.ok(left >= 10000 && left <= 30000);
});

// What a new host gets: the published state after a trip through the relay as JSON.
const handOver = (g) => restoreGame(JSON.parse(JSON.stringify(publicState(g))), () => 0.5, undefined, g.clock);

test('questions asked before the host changes are not asked again by the new host', () => {
  const g = game({ lives: 9, maxLives: 9 });
  const seen = [g.prompt.id];
  for (let i = 0; i < 4; i++) { tick(g, g.fuseEnd); seen.push(g.prompt.id); }
  // a second handover checks that the new host passes the list on too
  const h = handOver(g);
  for (let i = 0; i < 5; i++) { tick(h, h.fuseEnd); seen.push(h.prompt.id); }
  const k = handOver(h);
  for (let i = 0; i < 5; i++) { tick(k, k.fuseEnd); seen.push(k.prompt.id); }
  assert.equal(k.phase, 'round');
  assert.equal(new Set(seen).size, 15, seen.join(' '));
});

test('questions asked in an earlier game of the room survive a host change in the lobby', () => {
  const g = game({ lives: 1 }, 2);
  const first = g.prompt.id;
  tick(g, g.fuseEnd);
  assert.equal(g.phase, 'over');
  rematch(g);
  assert.deepEqual(handOver(g).usedPromptIds, [first]);
});

test("the published state gives away neither upcoming questions nor the host's own history", () => {
  const g = createGame({ lives: 9, maxLives: 9 }, () => 0.5);
  g.usedPromptIds = ['food-dishes', 'food-sweets']; // from this browser's earlier rooms
  for (const id of ['a', 'b']) addPlayer(g, { id, nick: id });
  start(g, 0);
  const seen = [g.prompt.id];
  for (let i = 0; i < 4; i++) { tick(g, g.fuseEnd); seen.push(g.prompt.id); }
  assert.deepEqual(handOver(g).usedPromptIds.sort(), seen.sort());
});

test('once every question was asked, the round-again list is what gets handed over', () => {
  const g = game({ lives: 9, maxLives: 9, categories: ['names'] }); // 2 questions
  tick(g, g.fuseEnd);
  tick(g, g.fuseEnd); // both were asked, so the list starts over
  assert.deepEqual(handOver(g).usedPromptIds, [g.prompt.id]);
});

test('a missing or malformed asked list still restores the current question', () => {
  const g = game();
  for (const asked of [undefined, null, 7, '', 'zz', 'f'.repeat(5000)]) {
    const h = restoreGame({ ...publicState(g), asked }, () => 0.5);
    assert.equal(h.prompt.id, g.prompt.id);
    assert.deepEqual(h.usedPromptIds, [g.prompt.id]);
  }
});

test('offensive nicknames are replaced, ordinary ones kept', async () => {
  const { isOffensive } = await import('../src/blocklist.js');
  for (const bad of ['شرموط', 'ش ر م و ط', 'Fuuuck you', 'كس', 'B.i.t.c.h']) assert.equal(isOffensive(bad), true, bad);
  for (const ok of ['مكسيك', 'كسرى', 'Dickens', 'فهد', 'Sexton', 'زقزوق']) assert.equal(isOffensive(ok), false, ok);
  const g = createGame({}, () => 0.5);
  addPlayer(g, { id: 'x', nick: 'شرموط' });
  assert.equal(g.players[0].nick, 'لاعب');
});

test('daily challenge turns over at midnight Riyadh time and shares as squares', async () => {
  const { dailyKey, dailyNumber, msToNextDaily, dailyGrid } = await import('../src/daily.js');
  assert.equal(dailyKey(new Date(Date.UTC(2026, 11, 21, 20, 59))), '2026-12-21'); // 23:59 Riyadh
  assert.equal(dailyKey(new Date(Date.UTC(2026, 11, 21, 21, 0))), '2026-12-22');  // 00:00 Riyadh
  assert.equal(dailyNumber('2026-12-01'), 1);
  assert.equal(dailyNumber('2026-12-22'), 22);
  assert.equal(msToNextDaily(Date.UTC(2026, 11, 21, 20, 0)), 3600000);
  assert.deepEqual(dailyGrid([{ tiers: [1, 3] }, { tiers: [] }, { tiers: [2] }]), ['🟩🟪', '⬛', '🟨']);
});

// play until the current holder is out of the game
function knockOut(g) {
  const id = g.turn;
  g.players.find((p) => p.id === id).lives = 1;
  tick(g, g.fuseEnd);
  return id;
}

test('a knocked-out player picks the category of the next question, once', () => {
  const g = game();
  const out = knockOut(g);
  const want = g.bank.find((c) => c.id !== g.category.id).id;
  assert.equal(vote(g, out, want), true);
  assert.equal(publicState(g).votes[out], want);
  tick(g, g.fuseEnd);
  assert.equal(g.category.id, want);
  assert.deepEqual(publicState(g).votes, {});
});

test('only knocked-out players may pick, and only an enabled category', () => {
  const g = game({ categories: ['food', 'animals'] });
  assert.equal(vote(g, g.turn, 'food'), false);
  const out = knockOut(g);
  assert.equal(vote(g, out, 'geo'), false);
  addPlayer(g, { id: 'z', nick: 'Z' });
  assert.equal(vote(g, 'z', 'food'), false);
});

test('the most picked category wins, and a pick follows its player to a new connection', () => {
  const g = game({}, 5);
  const outs = [knockOut(g), knockOut(g), knockOut(g)];
  const [x, y] = g.bank.filter((c) => c.id !== g.category.id).map((c) => c.id);
  vote(g, outs[0], x);
  vote(g, outs[1], y);
  vote(g, outs[2], y);
  rekey(g, outs[2], 'new', g.clock);
  assert.equal(publicState(g).votes.new, y);
  tick(g, g.fuseEnd);
  assert.equal(g.category.id, y);
});

test('an answer within 3 s of getting the wolf fills the meter by half as much again', () => {
  const g = game();
  const first = g.players.find((p) => p.id === g.turn);
  const a = fresh(g);
  submit(g, first.id, a.names[0], COUNTDOWN_MS + 3000);
  assert.equal(first.meter, METER_BY_TIER[a.tier] * 1.5);
  assert.equal(first.score, METER_BY_TIER[a.tier]);
  assert.equal(g.last.fast, true);
  const second = g.players.find((p) => p.id === g.turn);
  const b = fresh(g);
  submit(g, second.id, b.names[0], COUNTDOWN_MS + 3000 + 3001);
  assert.equal(second.meter, METER_BY_TIER[b.tier]);
  assert.equal(g.last.fast, false);
});
