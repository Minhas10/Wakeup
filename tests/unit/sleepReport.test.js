import { expect, test } from 'vitest';
import { nightParts, noScoreKey, totalOf } from '../../src/services/sleep/sleepReportService.js';
import { minutesLeft } from '../../src/services/sleep/sleepSoundService.js';
import { formatLength } from '../../src/utils/timeUtils.js';

const MINUTE = 60_000;
const night = { startedAt: 0, endedAt: 40 * MINUTE };

test('every movement counts once, in the part where it happened', () => {
  const events = [
    { eventType: 'movement', occurredAt: 0, durationMs: 20_000 },
    { eventType: 'movement', occurredAt: 9 * MINUTE, durationMs: 5_000 },
    { eventType: 'movement', occurredAt: 10 * MINUTE, durationMs: 3_000 },
    // The last minute can start at the very end.
    { eventType: 'movement', occurredAt: 40 * MINUTE, durationMs: 1_000 },
  ];
  expect(nightParts(night, events, 4).map(({ moving }) => moving)).toEqual([25_000, 3_000, 0, 1_000]);
});

test('a long event marks every part it touches, and no other', () => {
  const parts = nightParts(night, [
    { eventType: 'gap', occurredAt: 5 * MINUTE, durationMs: 15 * MINUTE },
    { eventType: 'snore', occurredAt: 30 * MINUTE, durationMs: MINUTE },
  ], 4);
  expect(parts.map(({ gap }) => gap)).toEqual([true, true, false, false]);
  expect(parts.map(({ snore }) => snore)).toEqual([false, false, false, true]);
  expect(parts.some(({ awake }) => awake)).toBe(false);
});

test('totals use only their own kind', () => {
  const events = [{ eventType: 'gap', durationMs: 2 }, { eventType: 'snore', durationMs: 5 }, { eventType: 'gap', durationMs: 3 }];
  expect(totalOf(events, 'gap')).toBe(5);
  expect(totalOf([], 'snore')).toBe(0);
});

test('the reason for a missing score fits the night', () => {
  const gap = [{ eventType: 'gap', durationMs: 5 }];
  expect(noScoreKey({ trackingMode: 'time', estimatedSleepMs: null }, gap)).toBe('night.noScore.sensor');
  expect(noScoreKey({ trackingMode: 'movement', estimatedSleepMs: 0 }, [])).toBe('night.noScore.noSleep');
  expect(noScoreKey({ trackingMode: 'movement', estimatedSleepMs: null }, gap)).toBe('night.noScore.gap');
  expect(noScoreKey({ trackingMode: 'movement', estimatedSleepMs: null }, [])).toBe('night.noScore.still');
});

test('a running timer keeps its end when the volume changes', () => {
  expect(minutesLeft(null, 0)).toBe(0);
  expect(minutesLeft(10 * MINUTE, 0)).toBe(10);
  expect(minutesLeft(10 * MINUTE, 9.5 * MINUTE)).toBe(1);
  // Zero would mean: no timer.
  expect(minutesLeft(10 * MINUTE, 11 * MINUTE)).toBe(1);
});

test('a length can be zero and has no seconds', () => {
  expect(formatLength(0, 'en')).toMatch(/^0/);
  expect(formatLength(7 * 60 * MINUTE + 29_000, 'en')).toMatch(/7/);
  expect(formatLength(5 * MINUTE, 'bn')).toContain('৫');
});
