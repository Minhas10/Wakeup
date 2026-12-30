import { getStorage } from '../database/databaseService.js';
import { alarmSchema } from '../../utils/validation.js';

/** Every alarm also gets missionTypes, its missions in order, for the icons in the list. */
export async function listAlarms() {
  const alarms = await (await getStorage()).getAlarms();
  return Promise.all(alarms.map(async (alarm) => ({ ...alarm, missionTypes: (await getMissions(alarm.id)).map(({ missionType }) => missionType) })));
}

/** Finished alarms with their missions, newest first. */
export async function listHistory() {
  return (await getStorage()).getHistory();
}

export async function getAlarm(id) {
  return (await getStorage()).getAlarmById(id);
}

/** The mission sequence of an alarm: [{ missionType, config }]. */
export async function getMissions(alarmId) {
  return (await (await getStorage()).getMissions(alarmId)).map(({ missionType, config }) => ({ missionType, config }));
}

/** Saving always turns the alarm on: the user just chose when it should ring. */
export async function saveAlarm(values, id) {
  const { missions, ...alarm } = { ...alarmSchema.parse(values), enabled: true };
  const storage = await getStorage();
  return id === undefined ? storage.saveAlarm(alarm, missions) : storage.updateAlarm({ ...alarm, id }, missions);
}

export async function setAlarmEnabled(id, enabled) {
  return (await getStorage()).setAlarmEnabled(id, enabled);
}

export async function duplicateAlarm(id) {
  return (await getStorage()).duplicateAlarm(id);
}

export async function deleteAlarm(id) {
  return (await getStorage()).deleteAlarm(id);
}

/** Translation key for an error from storage. */
export function alarmErrorKey(error) {
  if (error?.code === 'NOT_FOUND') return 'alarm.error.notFound';
  if (error?.code === 'INVALID_INPUT' || error?.name === 'ZodError') return 'alarm.error.invalid';
  return 'alarm.error.storage';
}
