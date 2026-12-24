import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as api from 'kurdigo-kurmanji-utils';

test('the package imports by its public name without a build, DOM, or dependencies', async () => {
  assert.equal(api.isKurmanjiLetter('ê'), true);
  assert.equal(typeof api.attachKurmanjiKeyboard, 'function');
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.version, '0.1.0');
  assert.equal(pkg.license, 'MIT');
  assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0);
  assert.equal(Object.keys(pkg.devDependencies ?? {}).length, 0);
});
