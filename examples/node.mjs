import {
  KURMANJI_ALPHABET, normalizeUnicode, isKurmanjiText, getInvalidCharacters,
  sortKurmanji, toKurmanjiUpperCase, applyKeyboardShortcut,
} from '../src/index.js';

console.log(KURMANJI_ALPHABET); // 31 letters
console.log(normalizeUnicode('e\u0302')); // ê
console.log(isKurmanjiText('Roj baş', { allowWhitespace: true })); // true
console.log(getInvalidCharacters('öğrenci')); // [ 'ö', 'ğ' ]
console.log(sortKurmanji(['ş', 's', 'ê', 'e', 'ç', 'c'])); // c, ç, e, ê, s, ş
console.log(toKurmanjiUpperCase('î i')); // Î I (not Turkish İ)
console.log(applyKeyboardShortcut('roj ', 4, 4, { altKey: true, key: 's' }));
// { value: 'roj ş', selectionStart: 5, selectionEnd: 5 }
