import { expect, test } from 'vitest';
import { translate } from '../../src/locales/translate.js';
import { describeRepeat, formatDuration, weekdayNames } from '../../src/utils/timeUtils.js';

const t = (key, params) => translate('en', key, params);
const now = new Date(2026, 0, 5, 22, 0);
const describeAlarm = (alarm) => describeRepeat({ enabled: true, nextAt: null, ...alarm }, now, 'en', t);

test('time left is rounded up and skips empty parts', () => {
  expect(formatDuration(1, 'en')).toBe('1 min');
  expect(formatDuration(60 * 60_000, 'en')).toBe('1 hr');
  expect(formatDuration((1440 + 125) * 60_000, 'en')).toBe('1 day 2 hr 5 min');
  expect(formatDuration(5 * 60_000, 'bn')).toContain('৫');
});

test('the week starts on Monday', () => {
  expect(weekdayNames('en', 'long')[0]).toBe('Monday');
  expect(weekdayNames('en', 'long')[6]).toBe('Sunday');
});

test('repeat text', () => {
  expect(describeAlarm({ repeatMask: 127 })).toBe('Every day');
  expect(describeAlarm({ repeatMask: 0b1000001 })).toBe('Mon, Sun');
  expect(describeAlarm({ repeatMask: 0, enabled: false })).toBe('Once');
  expect(describeAlarm({ repeatMask: 0 })).toBe('This time has passed');
  expect(describeAlarm({ repeatMask: 0, nextAt: new Date(2026, 0, 5, 23).getTime() })).toBe('Today');
  expect(describeAlarm({ repeatMask: 0, nextAt: new Date(2026, 0, 6, 6).getTime() })).toBe('Tomorrow');
});

test('names inside translated text are filled in', () => {
  expect(t('home.nextIn', { duration: '1 hr' })).toBe('in 1 hr');
});
