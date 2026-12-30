import { expect, test } from 'vitest';
import { summarizeAlarms, summarizeNights, timeToStop } from '../../src/services/statistics/statisticsService.js';
import { formatShortDay, formatTook } from '../../src/utils/timeUtils.js';

const now = new Date(2026, 0, 10, 12);
const at = (day, hour = 7, minute = 0) => new Date(2026, 0, day, hour, minute).getTime();
const MINUTE = 60_000;
const alarm = (day, change = {}) => ({
  id: day, scheduledAt: at(day), startedAt: at(day), stoppedAt: at(day) + 4 * MINUTE, outcome: 'stopped', snoozeCount: 0, missions: [], ...change,
});
const missed = { outcome: 'missed', startedAt: null, stoppedAt: null };
const mission = (missionType, seconds, status = 'completed') => ({ missionType, status, startedAt: 1000, completedAt: status === 'started' ? null : 1000 + seconds * 1000 });

test('only alarms of the chosen days count, today included', () => {
  const history = [alarm(10), alarm(4, { scheduledAt: at(4, 0) }), alarm(3, { scheduledAt: at(3, 23, 59) })];
  expect(summarizeAlarms(history, 7, now)).toMatchObject({ alarms: 2, answered: 2 });
  expect(summarizeAlarms(history, 30, now)).toMatchObject({ alarms: 3 });
  const { days } = summarizeAlarms(history, 7, now);
  expect(days.map(({ alarms }) => alarms)).toEqual([1, 0, 0, 0, 0, 0, 1]);
  expect(days[0].date).toEqual(new Date(2026, 0, 4));
  expect(days[1].averageMs).toBeNull();
});

test('unanswered alarms count, but do not change the average time', () => {
  const history = [
    alarm(10), alarm(10, { stoppedAt: at(10) + 8 * MINUTE, snoozeCount: 2, outcome: 'emergency' }), alarm(9, missed),
    alarm(9, { outcome: 'timedOut', stoppedAt: at(9) + 30 * MINUTE, snoozeCount: 1 }),
  ];
  const result = summarizeAlarms(history, 7, now);
  expect(result).toMatchObject({ alarms: 4, answered: 2, snoozes: 3, averageMs: 6 * MINUTE });
  expect(result.days.at(-1)).toMatchObject({ alarms: 2, answered: 2, averageMs: 6 * MINUTE });
  expect(result.days.at(-2)).toMatchObject({ alarms: 2, answered: 0, averageMs: null });
});

test('a clock that was set back gives no negative time', () => {
  expect(timeToStop(alarm(10, { stoppedAt: at(9) }))).toBe(0);
  expect(timeToStop(alarm(10, missed))).toBeNull();
});

test('only finished missions count, the most used first', () => {
  const history = [
    alarm(10, { missions: [mission('math', 20), mission('shake', 5), mission('photo', 9, 'replaced')] }),
    alarm(9, { missions: [mission('shake', 15), mission('typing', 0, 'started')] }),
    alarm(1, { missions: [mission('math', 99)] }),
  ];
  expect(summarizeAlarms(history, 7, now).missions).toEqual([{ missionType: 'shake', count: 2, averageMs: 10_000 }, { missionType: 'math', count: 1, averageMs: 20_000 }]);
});

test('no alarms and no nights give no numbers', () => {
  expect(summarizeAlarms([], 7, now)).toMatchObject({ alarms: 0, averageMs: null, missions: [] });
  expect(summarizeNights([], 7, now)).toEqual({ nights: 0, averageMs: null, averageScore: null });
});

test('nights without an estimate are left out', () => {
  const night = (day, hours, sleepScore) => ({ endedAt: at(day), estimatedSleepMs: hours === null ? null : hours * 60 * MINUTE, sleepScore });
  expect(summarizeNights([night(10, 8, 90), night(9, 6, null), night(8, null, null), night(1, 2, 10)], 7, now)).toEqual({ nights: 2, averageMs: 7 * 60 * MINUTE, averageScore: 90 });
});

test('short times are shown in seconds', () => {
  expect(formatTook(0, 'en')).toBe('0 sec');
  expect(formatTook(59_400, 'en')).toBe('59 sec');
  expect(formatTook(59_600, 'en')).toBe('1 min');
  expect(formatTook(61 * MINUTE, 'en')).toBe('1 hr 1 min');
  expect(formatShortDay(new Date(2026, 0, 10), 'en', true)).toBe('Sat');
  expect(formatShortDay(new Date(2026, 0, 10), 'en', false)).toBe('Jan 10');
});
