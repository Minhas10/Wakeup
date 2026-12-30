import { nextTrigger, oneShotDate } from '../../../utils/nextAlarm.js';

/** IndexedDB copy of the native contract, for browser development only. Never used on Android. */
const DEFAULTS = {
  label: '', enabled: true, repeatMask: 0, soundRef: 'default', volume: 80, fadeDuration: 30, vibration: true,
  snoozeMinutes: 5, snoozeLimit: 3, voiceLabel: false, autoDismissMinutes: 30, wakeCheckMinutes: 0,
};

function promise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

let database;
function open() {
  if (!database) {
    const request = indexedDB.open('wakeup-preview', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('alarms', { keyPath: 'id', autoIncrement: true });
    database = promise(request).catch((error) => {
      database = undefined;
      throw error;
    });
  }
  return database;
}

async function store(mode) {
  return (await open()).transaction('alarms', mode).objectStore('alarms');
}

function notFound(id) {
  return Object.assign(new Error(`Alarm ${id} does not exist`), { code: 'NOT_FOUND' });
}

function prepare(alarm) {
  const now = new Date();
  return {
    ...alarm,
    oneShotDate: alarm.enabled && alarm.repeatMask === 0 ? oneShotDate(alarm.hour, alarm.minute, now) : null,
    timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    updatedAt: now.getTime(),
  };
}

const withNext = (alarm) => ({ ...alarm, nextAt: nextTrigger(alarm, new Date())?.getTime() ?? null });

async function getAlarmById(id) {
  const alarm = await promise((await store('readonly')).get(id));
  if (!alarm) throw notFound(id);
  return withNext(alarm);
}

async function saveAlarm(alarm, missions = []) {
  const row = prepare({ ...DEFAULTS, ...alarm, missions, createdAt: Date.now() });
  delete row.id;
  delete row.nextAt;
  const id = await promise((await store('readwrite')).add(row));
  return withNext({ ...row, id });
}

async function updateAlarm(change, missions) {
  const alarms = await store('readwrite');
  const old = await promise(alarms.get(change.id));
  if (!old) throw notFound(change.id);
  const row = prepare({ ...old, ...change, missions: missions ?? old.missions, createdAt: old.createdAt });
  delete row.nextAt;
  await promise(alarms.put(row));
  return withNext(row);
}

export const browserStorageAdapter = {
  getAlarms: async () => {
    const alarms = await promise((await store('readonly')).getAll());
    return alarms.sort((a, b) => a.hour - b.hour || a.minute - b.minute || a.id - b.id).map(withNext);
  },
  getAlarmById,
  saveAlarm,
  updateAlarm,
  getMissions: async (id) => (await getAlarmById(id)).missions ?? [],
  setAlarmEnabled: (id, enabled) => updateAlarm({ id, enabled }),
  duplicateAlarm: async (id) => {
    const alarm = await getAlarmById(id);
    return saveAlarm({ ...alarm, enabled: false }, alarm.missions);
  },
  deleteAlarm: async (id) => {
    await getAlarmById(id);
    await promise((await store('readwrite')).delete(id));
  },
  // Nothing rings and nobody sleeps in a browser, so there are never records.
  getSleepSessions: async () => [],
  getSleepSession: async (id) => {
    throw notFound(id);
  },
  deleteSleepSession: async (id) => {
    throw notFound(id);
  },
  getHistory: async () => [],
};
