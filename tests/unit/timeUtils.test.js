import { expect, test } from 'vitest';
import { formatClock, greetingKey } from '../../src/utils/timeUtils.js';

const at = (hour, minute = 0) => new Date(2026, 0, 5, hour, minute);

test.each([
  [4, 'night'], [5, 'morning'], [11, 'morning'], [12, 'afternoon'],
  [16, 'afternoon'], [17, 'evening'], [20, 'evening'], [21, 'night'], [0, 'night'],
])('hour %i is %s', (hour, part) => {
  expect(greetingKey(at(hour))).toBe(`home.greeting.${part}`);
});

test('the clock uses Bangla digits in Bangla', () => {
  expect(formatClock(at(6, 5), 'en')).toMatch(/^6:05\sAM$/);
  expect(formatClock(at(6, 5), 'bn')).toContain('৬:০৫');
});
