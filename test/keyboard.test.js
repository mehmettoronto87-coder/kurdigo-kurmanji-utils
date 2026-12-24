import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEYBOARD_SHORTCUTS, characterFromShortcut, applyKeyboardShortcut, attachKurmanjiKeyboard,
} from '../src/index.js';

for (const [key, expected] of [['c','ç'], ['e','ê'], ['i','î'], ['s','ş'], ['u','û']]) {
  test(`Alt+${key} and Alt+Shift+${key} support both cases`, () => {
    assert.equal(characterFromShortcut({ altKey: true, key }), expected);
    assert.equal(characterFromShortcut({ altKey: true, key, shiftKey: true }), expected.toUpperCase());
    assert.equal(characterFromShortcut({ altKey: true, code: `Key${key.toUpperCase()}`, key: 'OS-modified' }), expected);
  });
}

test('ordinary input, IME, AltGraph, Ctrl, Meta and already handled events are untouched', () => {
  for (const event of [null, 'c', {}, { key: 'c' }, { altKey: true, key: 'a' },
    { altKey: true, key: 'toString' }, { altKey: true, key: 'c', ctrlKey: true },
    { altKey: true, key: 'c', metaKey: true }, { altKey: true, key: 'c', isComposing: true },
    { altKey: true, key: 'c', defaultPrevented: true },
    { altKey: true, key: 'c', getModifierState: modifier => modifier === 'AltGraph' }]) {
    assert.equal(characterFromShortcut(event), null);
  }
  assert.equal(Object.isFrozen(KEYBOARD_SHORTCUTS), true);
});

test('the pure helper inserts, replaces a selection and places the caret using UTF-16 offsets', () => {
  assert.deepEqual(applyKeyboardShortcut('ab', 1, 1, { altKey: true, key: 'c' }),
    { value: 'açb', selectionStart: 2, selectionEnd: 2 });
  assert.deepEqual(applyKeyboardShortcut('abc', 0, 2, { altKey: true, key: 'e', shiftKey: true }),
    { value: 'Êc', selectionStart: 1, selectionEnd: 1 });
  assert.deepEqual(applyKeyboardShortcut('🙂ab', 2, 4, { altKey: true, key: 'u' }),
    { value: '🙂û', selectionStart: 3, selectionEnd: 3 });
  assert.equal(applyKeyboardShortcut('ab', 0, 0, { key: 'c' }), null);
});

test('out-of-bounds, inverted, fractional or surrogate-splitting selections are rejected', () => {
  for (const [start, end] of [[-1,0], [2,1], [0,4], [0.5,1], [null,1], [0,NaN]]) {
    assert.throws(() => applyKeyboardShortcut('abc', start, end, {}), RangeError);
  }
  assert.throws(() => applyKeyboardShortcut('🙂', 1, 1, {}), RangeError);
  assert.throws(() => applyKeyboardShortcut(null, 0, 0, {}), TypeError);
});

class TestInputEvent extends Event {
  constructor(type, options) { super(type, options); this.data = options.data; this.inputType = options.inputType; }
}
class TextField extends EventTarget {
  value = 'ab';
  selectionStart = 1;
  selectionEnd = 1;
  disabled = false;
  readOnly = false;
  ownerDocument = { defaultView: { InputEvent: TestInputEvent, Event } };
  setRangeText(text, start, end, mode) {
    assert.equal(mode, 'end');
    this.value = this.value.slice(0, start) + text + this.value.slice(end);
    this.selectionStart = this.selectionEnd = start + text.length;
  }
  key(options = {}) {
    const event = new Event('keydown', { cancelable: true });
    Object.assign(event, { altKey: true, key: 'c', ...options });
    this.dispatchEvent(event);
    return event;
  }
}

test('DOM integration inserts and emits cancelable beforeinput followed by input; detach cleans up', () => {
  const field = new TextField(), events = [];
  field.addEventListener('beforeinput', event => events.push([event.type, event.data, event.cancelable]));
  field.addEventListener('input', event => events.push([event.type, event.data, event.bubbles]));
  const detach = attachKurmanjiKeyboard(field);
  assert.equal(field.key().defaultPrevented, true);
  assert.equal(field.value, 'açb');
  assert.equal(field.selectionStart, 2);
  assert.deepEqual(events, [['beforeinput', 'ç', true], ['input', 'ç', true]]);
  detach(); detach();
  assert.equal(field.key().defaultPrevented, false);
  assert.equal(field.value, 'açb');
});

test('a canceled beforeinput prevents editing and no input event is emitted', () => {
  const field = new TextField(); let inputs = 0;
  field.addEventListener('beforeinput', event => event.preventDefault());
  field.addEventListener('input', () => inputs++);
  const detach = attachKurmanjiKeyboard(field);
  assert.equal(field.key().defaultPrevented, true);
  assert.equal(field.value, 'ab');
  assert.equal(inputs, 0); detach();
});

test('read-only, disabled and unsupported inputs are not consumed', () => {
  for (const change of [{ readOnly: true }, { disabled: true }, { selectionStart: null, selectionEnd: null },
    { value: '🙂', selectionStart: 1, selectionEnd: 1 }]) {
    const field = Object.assign(new TextField(), change), before = field.value;
    const detach = attachKurmanjiKeyboard(field);
    assert.equal(field.key().defaultPrevented, false);
    assert.equal(field.value, before); detach();
  }
  for (const value of [null, {}, 'input']) assert.throws(() => attachKurmanjiKeyboard(value), TypeError);
});

test('plain input and composition do not emit synthetic input events', () => {
  const field = new TextField(); let inputs = 0;
  field.addEventListener('input', () => inputs++);
  const detach = attachKurmanjiKeyboard(field);
  field.key({ altKey: false }); field.key({ isComposing: true });
  assert.equal(field.value, 'ab'); assert.equal(inputs, 0); detach();
});

test('DOM event fallback works without InputEvent or a live ownerDocument window', () => {
  for (const ownerDocument of [{ defaultView: { Event } }, { defaultView: null }]) {
    const field = Object.assign(new TextField(), { ownerDocument }); let inputs = 0;
    field.addEventListener('input', () => inputs++);
    const detach = attachKurmanjiKeyboard(field); field.key();
    assert.equal(field.value, 'açb'); assert.equal(inputs, 1); detach();
  }
});

test('beforeinput selection changes and readonly changes are respected', () => {
  const field = new TextField();
  field.addEventListener('beforeinput', () => { field.selectionStart = 0; field.selectionEnd = 2; });
  const detach = attachKurmanjiKeyboard(field); field.key();
  assert.equal(field.value, 'ç'); detach();
  const locked = new TextField();
  locked.addEventListener('beforeinput', () => { locked.readOnly = true; });
  const stop = attachKurmanjiKeyboard(locked); locked.key(); assert.equal(locked.value, 'ab'); stop();
});
