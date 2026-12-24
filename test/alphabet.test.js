import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KURMANJI_ALPHABET, KURMANJI_UPPERCASE_ALPHABET, normalizeUnicode,
  toKurmanjiLowerCase, toKurmanjiUpperCase, isKurmanjiLetter,
  isKurmanjiText, getInvalidCharacters, compareKurmanji, sortKurmanji,
} from '../src/index.js';

const expected = ['a','b','c','ç','d','e','ê','f','g','h','i','î','j','k','l','m','n','o','p','q','r','s','ş','t','u','û','v','w','x','y','z'];

test('the independent 31-letter reference is complete, unique, and ordered', () => {
  assert.deepEqual(Array.from(KURMANJI_ALPHABET), expected);
  assert.equal(new Set(KURMANJI_ALPHABET).size, 31);
  assert.equal(Array.from(KURMANJI_UPPERCASE_ALPHABET).length, 31);
});

for (const letter of expected) {
  test(`validates and round-trips both cases of U+${letter.codePointAt(0).toString(16)}`, () => {
    const upper = letter.toUpperCase();
    assert.equal(isKurmanjiLetter(letter), true);
    assert.equal(isKurmanjiLetter(upper), true);
    assert.equal(toKurmanjiLowerCase(upper), letter);
    assert.equal(toKurmanjiUpperCase(letter), upper);
  });
}

test('NFC accepts canonically equivalent decomposed special letters', () => {
  for (const letter of ['ç','ê','î','ş','û','Ç','Ê','Î','Ş','Û']) {
    const decomposed = letter.normalize('NFD');
    assert.equal(normalizeUnicode(decomposed), letter);
    assert.equal(isKurmanjiLetter(decomposed), true);
    assert.equal(normalizeUnicode(normalizeUnicode(decomposed)), letter);
  }
});

test('all four Unicode normalization forms are explicit and accents are preserved', () => {
  assert.equal(normalizeUnicode('ê', 'NFD'), 'e\u0302');
  assert.equal(normalizeUnicode('ｅ', 'NFKC'), 'e');
  assert.equal(normalizeUnicode('ê', 'NFKD'), 'e\u0302');
  assert.equal(normalizeUnicode('ｅ'), 'ｅ');
  assert.equal(normalizeUnicode('ç ê î ş û'), 'ç ê î ş û');
  assert.throws(() => normalizeUnicode('a', 'invalid'), RangeError);
});

test('characters outside Hawar are not silently accepted or transliterated', () => {
  for (const value of ['', 'ab', 'ı', 'İ', 'ğ', 'ö', 'ü', 'ß', 'é', 'ع', '1', '🙂', '\u200B', '\uFEFF']) {
    assert.equal(isKurmanjiLetter(value), false, JSON.stringify(value));
  }
  assert.equal(toKurmanjiLowerCase('I Î İ ı Ö 🙂'), 'i î İ ı Ö 🙂');
  assert.equal(toKurmanjiUpperCase('i î İ ı ö 🙂'), 'I Î İ ı ö 🙂');
});

test('text validation is strict, whitespace is opt-in, and empty text has no letters', () => {
  assert.equal(isKurmanjiText('Kurmancî'), true);
  assert.equal(isKurmanjiText('Roj baş'), false);
  assert.equal(isKurmanjiText('Roj baş\n', { allowWhitespace: true }), true);
  for (const value of ['', ' ', '\n\t']) assert.equal(isKurmanjiText(value, { allowWhitespace: true }), false);
  assert.equal(isKurmanjiText('Roj baş!', { allowWhitespace: true }), false);
  assert.equal(isKurmanjiText('123'), false);
});

test('invalid characters are normalized, unique, and reported in original encounter order', () => {
  assert.deepEqual(getInvalidCharacters('e\u0302🙂🙂!ğ! '), ['🙂','!','ğ',' ']);
  assert.deepEqual(getInvalidCharacters('e\u0302 🙂!', { allowWhitespace: true }), ['🙂','!']);
  assert.deepEqual(getInvalidCharacters('Î Ş'), [' ']);
});

test('invalid input types and malformed validation options fail clearly', () => {
  for (const value of [null, undefined, 7, {}, [], new String('a')]) {
    for (const fn of [normalizeUnicode, toKurmanjiLowerCase, toKurmanjiUpperCase, isKurmanjiLetter, isKurmanjiText, getInvalidCharacters]) {
      assert.throws(() => fn(value), TypeError);
    }
  }
  for (const options of [null, [], true, { allowWhitespace: 'yes' }]) {
    assert.throws(() => isKurmanjiText('a', options), TypeError);
  }
});

test('sorting follows all 31 reference letters and does not mutate the input', () => {
  const reversed = [...expected].reverse();
  assert.deepEqual(sortKurmanji(reversed), expected);
  assert.deepEqual(reversed, [...expected].reverse());
});

test('case and canonical-equivalent ties are stable; original strings are preserved', () => {
  const words = ['Ê','e\u0302','ê','E','e','Ç','c','ç'];
  assert.deepEqual(sortKurmanji(words), ['c','Ç','ç','E','e','Ê','e\u0302','ê']);
  assert.equal(compareKurmanji('Ê', 'e\u0302'), 0);
  assert.equal(compareKurmanji('I', 'i'), 0);
});

test('prefixes, empty strings, nonletters and numeric-looking strings have documented order', () => {
  assert.deepEqual(sortKurmanji(['û', 'u', 'î', 'i', 'ş', 's']), ['i','î','s','ş','u','û']);
  assert.deepEqual(sortKurmanji(['aa', 'a', '']), ['', 'a', 'aa']);
  assert.deepEqual(sortKurmanji(['🙂', '2', '10', '!', 'z']), ['z', '!', '10', '2', '🙂']);
  assert.deepEqual(sortKurmanji([]), []);
});

test('the comparator is reflexive, antisymmetric and transitive over mixed input', () => {
  const values = ['', 'a', 'A', 'ç', 'c', 'ê', 'e\u0302', 'i', 'î', 'ş', 'z', '!', '10', '2', '🙂'];
  for (const a of values) {
    assert.equal(compareKurmanji(a, a), 0);
    for (const b of values) {
      assert.equal(compareKurmanji(a, b) + compareKurmanji(b, a), 0);
      for (const c of values) {
        if (compareKurmanji(a, b) <= 0 && compareKurmanji(b, c) <= 0) assert(compareKurmanji(a, c) <= 0);
      }
    }
  }
});

test('sorting rejects every non-string, including a single invalid item or sparse array', () => {
  for (const input of [null, 'abc', {}, [1], [undefined], new Array(1)]) {
    assert.throws(() => sortKurmanji(input), TypeError);
  }
  assert.throws(() => compareKurmanji(null, 'a'), TypeError);
  assert.throws(() => compareKurmanji('a', 1), TypeError);
});
