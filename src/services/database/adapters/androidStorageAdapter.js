import { WakeUpStorage } from '../../native/storageNative.js';

/** Room, through the native plugin. This is the only adapter used on Android. */
export const androidStorageAdapter = {
  getAlarms: async () => (await WakeUpStorage.getAlarms()).alarms,
  getAlarmById: async (id) => (await WakeUpStorage.getAlarmById({ id })).alarm,
  // Without missions the plugin leaves the saved ones alone.
  saveAlarm: async (alarm, missions) => (await WakeUpStorage.saveAlarm({ alarm, missions })).alarm,
  updateAlarm: async (alarm, missions) => (await WakeUpStorage.updateAlarm({ alarm, missions })).alarm,
  getMissions: async (alarmId) => (await WakeUpStorage.getMissions({ alarmId })).missions,
  setAlarmEnabled: async (id, enabled) => (await WakeUpStorage.setAlarmEnabled({ id, enabled })).alarm,
  duplicateAlarm: async (id) => (await WakeUpStorage.duplicateAlarm({ id })).alarm,
  deleteAlarm: async (id) => {
    await WakeUpStorage.deleteAlarm({ id });
  },
  getSleepSessions: async () => (await WakeUpStorage.getSleepSessions()).sessions,
  getSleepSession: (id) => WakeUpStorage.getSleepSession({ id }),
  deleteSleepSession: async (id) => {
    await WakeUpStorage.deleteSleepSession({ id });
  },
  // Enough for many months. The plugin does not give more.
  getHistory: async () => (await WakeUpStorage.getAlarmHistory({ limit: 1000 })).history,
};
