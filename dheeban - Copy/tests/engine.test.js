import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, addPlayer, start, submit, tick, configure, START_LIVES, publicState } from '../src/engine.js';

function game(turnMax = 30) {
  const g = createGame({ turnMax }, () => 0.5);
  addPlayer(g, { id: 'a', nick: 'A' });
  addPlayer(g, { id: 'b', nick: 'B' });
  addPlayer(g, { id: 'c', nick: 'C' });
  start(g, 0);
  return g;
}

test('three lives in multiplayer', () => {
  assert.equal(START_LIVES, 3);
  const g = game();
  assert.ok(g.players.every((p) => p.lives === 3));
});

test('host can set answer time between 10 and 90 seconds', () => {
  const g = createGame({});
  addPlayer(g, { id: 'a', nick: 'A' });
  configure(g, { turnMax: 75 });
  assert.equal(g.settings.turnMax, 75);
  configure(g, { turnMax: 5 });
  assert.equal(g.settings.turnMax, 10);
  configure(g, { turnMax: 500 });
  assert.equal(g.settings.turnMax, 90);
});

test('question changes when the turn comes back to the player who failed', () => {
  const g = game();
  const first = g.prompt.id;
  const holder = g.turn;
  tick(g, g.fuseEnd + 1); // wolf howls on holder
  assert.equal(g.players.find((p) => p.id === holder).lives, 2);
  assert.equal(g.prompt.id, first, 'same question for the next players');
  // the others answer until the turn is back at the failed player
  let t = g.clock;
  let guard = 0;
  while (g.turn !== holder && guard++ < 10) {
    const e = g.prompt.entries.find((x) => !g.used.includes(x.id));
    submit(g, g.turn, e.names[0], ++t);
  }
  assert.equal(g.turn, holder);
  assert.notEqual(g.prompt.id, first, 'new question for the failed player');
  assert.equal(g.used.length, 0);
  assert.ok(publicState(g).round.swapped > 0);
});
