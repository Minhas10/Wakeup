import { afterEach, describe, expect, test } from 'vitest';
import { nextTrigger, oneShotDate } from '../../src/utils/nextAlarm.js';
import cases from '../fixtures/next-alarm-cases.json';

const zone = process.env.TZ;
afterEach(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

describe('next alarm time (same cases as the Kotlin test)', () => {
  test.each(cases.nextTrigger)('$name', (item) => {
    process.env.TZ = item.zone;
    const result = nextTrigger(item, new Date(item.now));
    expect(result?.toISOString() ?? null).toBe(item.expected && new Date(item.expected).toISOString());
  });

  test.each(cases.oneShotDate)('one time: $name', (item) => {
    process.env.TZ = item.zone;
    expect(oneShotDate(item.hour, item.minute, new Date(item.now))).toBe(item.expected);
  });
});
