import { beforeEach, expect, test } from 'vitest';
import * as service from '../../src/services/alarm/alarmService.js';
import { alarmFormSchema, alarmSchema } from '../../src/utils/validation.js';

const values = {
  hour: 7, minute: 30, label: ' Work ', repeatMask: 31, volume: 80, fadeDuration: 30, vibration: true, snoozeMinutes: 5, snoozeLimit: 3,
  soundRef: 'default', voiceLabel: false, autoDismissMinutes: 30, wakeCheckMinutes: 0,
};

beforeEach(async () => {
  for (const { id } of await service.listAlarms()) await service.deleteAlarm(id);
});

test('save, read, change and delete an alarm', async () => {
  const alarm = await service.saveAlarm(values);
  expect(alarm).toMatchObject({ hour: 7, label: 'Work', enabled: true, oneShotDate: null });
  expect(alarm.nextAt).toBeGreaterThan(Date.now());
  expect(await service.getAlarm(alarm.id)).toMatchObject({ id: alarm.id, label: 'Work' });

  await service.saveAlarm({ ...values, hour: 8 }, alarm.id);
  const all = await service.listAlarms();
  expect(all.map(({ id, hour }) => [id, hour])).toEqual([[alarm.id, 8]]);

  await service.deleteAlarm(alarm.id);
  expect(await service.listAlarms()).toEqual([]);
});

test('turning off removes the next time, and saving turns on again', async () => {
  const { id } = await service.saveAlarm({ ...values, repeatMask: 0 });
  expect(await service.setAlarmEnabled(id, false)).toMatchObject({ enabled: false, nextAt: null, oneShotDate: null });
  expect(await service.saveAlarm(values, id)).toMatchObject({ enabled: true });
});

test('a copy is a new alarm that is off', async () => {
  const alarm = await service.saveAlarm(values);
  const copy = await service.duplicateAlarm(alarm.id);
  expect(copy).toMatchObject({ label: 'Work', hour: 7, enabled: false, nextAt: null });
  expect(copy.id).not.toBe(alarm.id);
});

test('a missing alarm gives a clear error', async () => {
  await expect(service.deleteAlarm(12345)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(service.alarmErrorKey({ code: 'NOT_FOUND' })).toBe('alarm.error.notFound');
  expect(service.alarmErrorKey(new Error('x'))).toBe('alarm.error.storage');
});

test.each([
  { hour: 24 }, { hour: 6.5 }, { hour: NaN }, { minute: 60 }, { minute: -1 }, { repeatMask: 128 }, { volume: 0 },
  { label: 'x'.repeat(61) }, { snoozeMinutes: 0 }, { snoozeLimit: 21 }, { vibration: 'yes' },
  { soundRef: '../secret' }, { soundRef: 'media:' }, { autoDismissMinutes: 0 }, { wakeCheckMinutes: 61 }, { voiceLabel: 1 },
])('bad value is refused before storage: %o', async (bad) => {
  expect(alarmSchema.safeParse({ ...values, ...bad }).success).toBe(false);
  await expect(service.saveAlarm({ ...values, ...bad })).rejects.toThrow();
  expect(await service.listAlarms()).toEqual([]);
});

test('the form refuses an empty or impossible time', () => {
  const form = (time) => alarmFormSchema.safeParse({ ...values, time }).success;
  expect(form('07:30')).toBe(true);
  for (const time of ['', '7:30', '24:00', '12:60']) expect(form(time)).toBe(false);
});
