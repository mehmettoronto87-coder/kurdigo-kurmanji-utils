/** The 31-letter Latin (Hawar) alphabet used for Kurmancî. */
export const KURMANJI_ALPHABET = 'abcçdeêfghiîjklmnopqrsştuûvwxyz';
export const KURMANJI_UPPERCASE_ALPHABET = 'ABCÇDEÊFGHIÎJKLMNOPQRSŞTUÛVWXYZ';

const lowerLetters = Array.from(KURMANJI_ALPHABET);
const upperLetters = Array.from(KURMANJI_UPPERCASE_ALPHABET);
const letters = new Set([...lowerLetters, ...upperLetters]);
const lowerMap = new Map(upperLetters.map((letter, index) => [letter, lowerLetters[index]]));
const upperMap = new Map(lowerLetters.map((letter, index) => [letter, upperLetters[index]]));
const order = new Map(lowerLetters.map((letter, index) => [letter, index]));

function requireString(value) {
  if (typeof value !== 'string') throw new TypeError('Expected a string.');
  return value;
}

/** Normalize Unicode without stripping accents, punctuation, or other scripts. */
export function normalizeUnicode(text, form = 'NFC') {
  return requireString(text).normalize(form);
}

/** Convert only Kurmancî letters; leave characters outside the alphabet unchanged. */
export function toKurmanjiLowerCase(text) {
  return Array.from(normalizeUnicode(text), letter => lowerMap.get(letter) ?? letter).join('');
}

export function toKurmanjiUpperCase(text) {
  return Array.from(normalizeUnicode(text), letter => upperMap.get(letter) ?? letter).join('');
}

/** A decomposed spelling such as e + circumflex is accepted as one NFC letter. */
export function isKurmanjiLetter(value) {
  return letters.has(normalizeUnicode(value));
}

function whitespaceOption(options) {
  if (options === undefined) return false;
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Expected an options object.');
  }
  if (options.allowWhitespace !== undefined && typeof options.allowWhitespace !== 'boolean') {
    throw new TypeError('allowWhitespace must be a boolean.');
  }
  return options.allowWhitespace === true;
}

/** Unique invalid NFC characters, in first-occurrence order. No characters are deleted. */
export function getInvalidCharacters(text, options) {
  const normalized = normalizeUnicode(text);
  const allowWhitespace = whitespaceOption(options);
  return [...new Set(Array.from(normalized).filter(letter =>
    !letters.has(letter) && !(allowWhitespace && /\s/u.test(letter))))];
}

/** Requires at least one letter; whitespace is rejected unless explicitly allowed. */
export function isKurmanjiText(text, options) {
  const normalized = normalizeUnicode(text);
  return getInvalidCharacters(normalized, options).length === 0 &&
    Array.from(normalized).some(letter => letters.has(letter));
}

/** Case-insensitive, accent-sensitive lexicographic ordering, independent of ICU/locale. */
export function compareKurmanji(left, right) {
  const a = Array.from(toKurmanjiLowerCase(left));
  const b = Array.from(toKurmanjiLowerCase(right));
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    const rankA = order.get(a[index]) ?? 31 + a[index].codePointAt(0);
    const rankB = order.get(b[index]) ?? 31 + b[index].codePointAt(0);
    if (rankA !== rankB) return rankA < rankB ? -1 : 1;
  }
  return Math.sign(a.length - b.length);
}

/** Return a sorted copy, preserving original spelling and stable case-equivalent ties. */
export function sortKurmanji(values) {
  if (!Array.isArray(values)) throw new TypeError('Expected an array of strings.');
  for (const value of values) requireString(value);
  return [...values].sort(compareKurmanji);
}

/** Opt-in physical Alt-key shortcuts. Shift produces the corresponding uppercase letter. */
export const KEYBOARD_SHORTCUTS = Object.freeze({ c: 'ç', e: 'ê', i: 'î', s: 'ş', u: 'û' });

export function characterFromShortcut(event) {
  if (!event || typeof event !== 'object' || event.altKey !== true || event.ctrlKey ||
      event.metaKey || event.isComposing || event.defaultPrevented ||
      (typeof event.getModifierState === 'function' && event.getModifierState('AltGraph'))) {
    return null;
  }
  // event.code remains useful when the OS changes event.key for an Alt combination.
  const physical = typeof event.code === 'string' && /^Key[CEISU]$/u.test(event.code)
    ? event.code.slice(3).toLowerCase() : null;
  const key = physical ?? (typeof event.key === 'string' ? event.key.toLowerCase() : '');
  const character = Object.hasOwn(KEYBOARD_SHORTCUTS, key) ? KEYBOARD_SHORTCUTS[key] : null;
  if (!character) return null;
  return event.shiftKey ? toKurmanjiUpperCase(character) : character;
}

function requireSelection(text, start, end) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > text.length) {
    throw new RangeError('Selection must be ordered UTF-16 offsets within the text.');
  }
  for (const index of [start, end]) {
    if (index > 0 && index < text.length && /[\uD800-\uDBFF]/u.test(text[index - 1]) &&
        /[\uDC00-\uDFFF]/u.test(text[index])) {
      throw new RangeError('Selection must not split a surrogate pair.');
    }
  }
}

/** Pure editing helper for controlled inputs. null means that the shortcut was not handled. */
export function applyKeyboardShortcut(text, selectionStart, selectionEnd, event) {
  requireString(text);
  requireSelection(text, selectionStart, selectionEnd);
  const character = characterFromShortcut(event);
  if (!character) return null;
  const caret = selectionStart + character.length;
  return {
    value: text.slice(0, selectionStart) + character + text.slice(selectionEnd),
    selectionStart: caret,
    selectionEnd: caret,
  };
}

/** Attach to a text input or textarea. Returns a cleanup function; no DOM access at import. */
export function attachKurmanjiKeyboard(element) {
  if (!element || typeof element.addEventListener !== 'function' ||
      typeof element.removeEventListener !== 'function' || typeof element.setRangeText !== 'function' ||
      typeof element.dispatchEvent !== 'function' || typeof element.value !== 'string') {
    throw new TypeError('Expected a text input or textarea.');
  }
  const editEvent = (type, character, cancelable) => {
    const view = element.ownerDocument?.defaultView ?? globalThis;
    const event = typeof view.InputEvent === 'function'
      ? new view.InputEvent(type, { bubbles: true, composed: true, cancelable, inputType: 'insertText', data: character })
      : new view.Event(type, { bubbles: true, composed: true, cancelable });
    return element.dispatchEvent(event);
  };
  const onKeyDown = event => {
    if (element.disabled || element.readOnly) return;
    const character = characterFromShortcut(event);
    if (!character || typeof element.selectionStart !== 'number' || typeof element.selectionEnd !== 'number') return;
    // Do not consume an event if a malformed selection would prevent insertion.
    try { requireSelection(element.value, element.selectionStart, element.selectionEnd); }
    catch { return; }
    event.preventDefault();
    if (!editEvent('beforeinput', character, true)) return;
    if (element.disabled || element.readOnly) return;
    // A beforeinput listener may have updated the selection.
    try { requireSelection(element.value, element.selectionStart, element.selectionEnd); }
    catch { return; }
    element.setRangeText(character, element.selectionStart, element.selectionEnd, 'end');
    editEvent('input', character, false);
  };
  element.addEventListener('keydown', onKeyDown);
  return () => element.removeEventListener('keydown', onKeyDown);
}
