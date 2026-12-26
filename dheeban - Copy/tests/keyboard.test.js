import test from 'node:test';
import assert from 'node:assert/strict';
import { keyboardTop } from '../src/keyboard.js';

const shown = (top, height, a, b) => a >= top && b <= top + height;

test('with room, the question, the box and the message are all on screen', () => {
  const at = { promptTop: 220, formBottom: 470, toastBottom: 502, height: 330 };
  const top = keyboardTop(at);
  assert.ok(shown(top, at.height, at.promptTop, at.toastBottom));
});

test('short of room, the question and the box win over the message', () => {
  const at = { promptTop: 220, formBottom: 500, toastBottom: 540, height: 300 };
  const top = keyboardTop(at);
  assert.ok(shown(top, at.height, at.promptTop, at.formBottom));
});

test('with hardly any room (phone on its side) the box still shows', () => {
  const at = { promptTop: 220, formBottom: 500, toastBottom: 540, height: 150 };
  const top = keyboardTop(at);
  assert.ok(shown(top, at.height, at.formBottom - 56, at.formBottom));
});

test('never asks for a place above the page', () => {
  assert.equal(keyboardTop({ promptTop: 50, formBottom: 200, toastBottom: 230, height: 600 }), 0);
});
