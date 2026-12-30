import { expect, test } from 'vitest';
import { dictionaries, translate } from '../../src/locales/translate.js';

test('English and Bangla have the same keys and no empty text', () => {
  expect(Object.keys(dictionaries.bn).sort()).toEqual(Object.keys(dictionaries.en).sort());
  for (const dictionary of Object.values(dictionaries)) {
    for (const [key, text] of Object.entries(dictionary)) expect(text.trim(), key).not.toBe('');
  }
});

test('an unknown language uses English and an unknown key shows itself', () => {
  expect(translate('xx', 'nav.home')).toBe('Home');
  expect(translate('en', 'no.such.key')).toBe('no.such.key');
});
