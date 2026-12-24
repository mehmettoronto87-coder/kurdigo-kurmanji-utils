# kurdigo-kurmanji-utils

A small, dependency-free JavaScript library for the 31-letter Latin (Hawar) alphabet used for Kurmancî Kurdish.

Validate letters and text, normalize Unicode, sort in alphabet order, and add opt-in keyboard shortcuts. The library is written as native ES modules: no build step, framework, network requests, or runtime dependencies.

## Scope

This is a standalone project associated with KurdîGo, implemented independently. It contains no KurdîGo application source, course content, user records, recordings, artwork, credentials, or commercial assets.

The utilities check **alphabet membership**, not whether a word is correctly spelled or grammatically valid. They cover the standard 31-letter Hawar alphabet, not every Kurdish writing system or extended orthography.

## Install

Version **0.1.0** is distributed through this GitHub repository. It is not currently published to the npm registry.

```sh
npm install github:mehmettoronto87-coder/kurdigo-kurmanji-utils#v0.1.0
```

Use ESM in Node.js (`.mjs` or a project with `"type": "module"`):

```js
import {
  isKurmanjiLetter,
  isKurmanjiText,
  normalizeUnicode,
  sortKurmanji,
} from 'kurdigo-kurmanji-utils';

isKurmanjiLetter('Ê');                              // true
isKurmanjiLetter('e\u0302');                        // true: decomposed ê
isKurmanjiLetter('ö');                              // false
isKurmanjiText('Roj baş', { allowWhitespace: true }); // true
normalizeUnicode('s\u0327');                        // 'ş'
sortKurmanji(['ş', 's', 'ê', 'e', 'ç', 'c']);         // ['c', 'ç', 'e', 'ê', 's', 'ş']
```

The library also works as a native browser module; see [the browser example](examples/browser.html). CommonJS `require()` is not an entry point in v0.1.0.

## Alphabet and casing

```text
abcçdeêfghiîjklmnopqrsştuûvwxyz
ABCÇDEÊFGHIÎJKLMNOPQRSŞTUÛVWXYZ
```

Both exported strings contain 31 letters. The order follows the alphabet chart in [Îbrahîm Remezan Zaxoyî's *Rêzmana Kurdî*, “Elîfbê ya kurdî”](https://bnk.institutkurde.org/images/pdf/5B1LG2C4VY.pdf#page=19), hosted by the Kurdish Institute of Paris.

Kurmancî `i` pairs with `I`; `î` pairs with `Î`. Turkish `ı`, `İ`, `ğ`, `ö`, and `ü` are outside this alphabet. Case conversion changes only the 31 supported letter pairs, leaving other characters untouched.

```js
import { toKurmanjiLowerCase, toKurmanjiUpperCase } from 'kurdigo-kurmanji-utils';

toKurmanjiLowerCase('I Î'); // 'i î'
toKurmanjiUpperCase('i î'); // 'I Î'
toKurmanjiUpperCase('ö');   // 'ö': outside the supported alphabet
```

## API

All text arguments must be primitive strings. Invalid types throw `TypeError`; no implicit string coercion is performed.

| Export | Behavior |
| --- | --- |
| `KURMANJI_ALPHABET` | Lowercase alphabet string, in alphabet order. |
| `KURMANJI_UPPERCASE_ALPHABET` | Corresponding uppercase alphabet string. |
| `normalizeUnicode(text, form = 'NFC')` | Native Unicode normalization: `NFC`, `NFD`, `NFKC`, or `NFKD`. Invalid forms throw `RangeError`. |
| `toKurmanjiLowerCase(text)` | Normalize to NFC and lowercase supported Kurmancî letters only. |
| `toKurmanjiUpperCase(text)` | Normalize to NFC and uppercase supported Kurmancî letters only. |
| `isKurmanjiLetter(text)` | Whether the NFC result is exactly one supported uppercase or lowercase letter. |
| `isKurmanjiText(text, options?)` | Whether text contains at least one supported letter and no disallowed characters. |
| `getInvalidCharacters(text, options?)` | Unique disallowed NFC characters in first-occurrence order. |
| `compareKurmanji(left, right)` | Comparator returning `-1`, `0`, or `1`; case-insensitive and accent-sensitive. |
| `sortKurmanji(strings)` | Stable sorted copy of an array of strings; does not mutate it or rewrite spellings. |
| `KEYBOARD_SHORTCUTS` | Frozen mapping of base keys `c`, `e`, `i`, `s`, `u` to special letters. |
| `characterFromShortcut(event)` | Resolve a supported keyboard event to a letter, or return `null`. |
| `applyKeyboardShortcut(text, start, end, event)` | Pure text editing helper; returns updated text and selection, or `null` for an unhandled shortcut. |
| `attachKurmanjiKeyboard(element)` | Attach to a text input/textarea; return a function that removes the listener. |

### Validation options

`isKurmanjiText` and `getInvalidCharacters` accept `{ allowWhitespace: true }`. It defaults to `false`. Whitespace uses JavaScript's `\s` definition, including newlines and non-breaking spaces. Empty or whitespace-only text is never valid text, although its invalid-character list may be empty.

Digits, punctuation, emoji, unsupported combining marks, and other scripts are rejected. Zero-width space is not whitespace. NFC combines equivalent sequences; it does not strip accents or silently transliterate characters.

```js
import { getInvalidCharacters, isKurmanjiText } from 'kurdigo-kurmanji-utils';

getInvalidCharacters('e\u0302🙂!🙂'); // ['🙂', '!']
isKurmanjiText('');                  // false
isKurmanjiText('abc1');              // false
```

### Sorting policy

Comparison uses explicit alphabet ranks, not `Intl.Collator`, the operating system's locale, or an ICU installation. Prefixes sort before longer strings. Case-equivalent and canonically equivalent strings compare equal; ties preserve input order.

Characters outside the alphabet sort **after all supported letters**, by Unicode code point. Numbers are compared lexicographically (`'10'` before `'2'`); this is not natural-number sorting or full CLDR collation. Validate inputs first if you need letter-only ordering.

### Keyboard shortcuts

| Shortcut | Letter | With Shift |
| --- | --- | --- |
| Alt+C | ç | Ç |
| Alt+E | ê | Ê |
| Alt+I | î | Î |
| Alt+S | ş | Ş |
| Alt+U | û | Û |

Shortcuts are opt-in and never rewrite ordinary text. Physical `event.code` is preferred when recognized; `event.key` is the fallback. Ctrl/Meta combinations, AltGraph, IME composition, and already canceled events are ignored. Shift selects uppercase. Browsers and operating systems may reserve these combinations before a page receives them; universal shortcut availability is not guaranteed.

For a plain DOM field:

```js
import { attachKurmanjiKeyboard } from 'kurdigo-kurmanji-utils';

const detach = attachKurmanjiKeyboard(document.querySelector('textarea'));
// When the component/page is removed:
// detach();
```

The adapter preserves the current selection, skips disabled/read-only fields, emits a cancelable `beforeinput` event, and then emits `input` after inserting. Canceling `beforeinput` prevents insertion. Only inputs supporting `selectionStart`, `selectionEnd`, and `setRangeText` are supported; not `contenteditable` or numeric/email fields. The module does not access the DOM until you call the adapter.

For framework-controlled inputs, use the pure helper in your key handler and update your state yourself:

```js
import { applyKeyboardShortcut } from 'kurdigo-kurmanji-utils';

const result = applyKeyboardShortcut('ab', 1, 1, {
  altKey: true, key: 'c', shiftKey: true,
});
// { value: 'aÇb', selectionStart: 2, selectionEnd: 2 }
```

Selections use JavaScript/DOM **UTF-16 offsets** into the original text. Invalid ranges and positions splitting a surrogate pair throw `RangeError`. The pure editing helper preserves the rest of the input exactly; it does not normalize the entire field. Undo behavior and framework integration depend on the host application.

## Run locally

Requires Node.js 18.14 or newer for the development commands. GitHub Actions tests maintained Node.js versions 22, 24, and 26.

```sh
git clone https://github.com/mehmettoronto87-coder/kurdigo-kurmanji-utils.git
cd kurdigo-kurmanji-utils
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run check
npm run example
```

There are no dependencies or devDependencies. Tests use the built-in `node:test` and `node:assert` modules. They cover all 31 letter pairs, decomposed Unicode, invalid input, comparator properties, keyboard editing, event cancellation, composition, selection boundaries, and cleanup. DOM tests use an in-memory event target; they do not claim real-device keyboard coverage.

To try the browser example, serve the cloned repository over HTTP, for example with `python3 -m http.server 8080`, then open `http://localhost:8080/examples/browser.html`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Small, tested improvements and clear language references are welcome. Breaking API changes will be documented in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE).
