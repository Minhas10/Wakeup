import { Capacitor } from '@capacitor/core';
import { WakeUpAlarm } from '../native/alarmNative.js';

/** Alarms ring only in the Android app. A browser shows the screens without them. */
export const canRing = () => Capacitor.isNativePlatform();

/** Calls onChange with { ringing, snoozed, checking } now and after every change. */
export async function watchActiveAlarm(onChange) {
  if (!canRing()) return;
  await WakeUpAlarm.addListener('activeAlarmChanged', onChange);
  onChange(await WakeUpAlarm.getActiveAlarm());
}

export const snoozeAlarm = (occurrenceId) => WakeUpAlarm.snoozeAlarm({ occurrenceId });
export const stopAlarm = (occurrenceId) => WakeUpAlarm.stopAlarm({ occurrenceId });
/** The answer to the wake-up check. */
export const confirmAwake = (occurrenceId) => WakeUpAlarm.confirmAwake({ occurrenceId });
/** Remembers when the mission was opened. */
export const startMission = (occurrenceId, missionId) => WakeUpAlarm.startMission({ occurrenceId, missionId });
/** result: { attempts, score, replaced, snooze }. The last mission ends the alarm. With snooze, it sleeps instead. */
export const completeMission = (occurrenceId, missionId, result) => WakeUpAlarm.completeMission({ occurrenceId, missionId, ...result });
export const emergencyStop = (occurrenceId) => WakeUpAlarm.emergencyStop({ occurrenceId });
export const testAlarm = (alarmId) => WakeUpAlarm.testAlarm({ alarmId });

/**
 * { exactAlarm, notifications, fullScreen, volume, battery }: true means fine.
 * Xiaomi phones also have autostart: 'on', 'off' or 'unknown'.
 */
export const checkPhone = () => WakeUpAlarm.checkAlarmPermission();
export const askForNotifications = () => WakeUpAlarm.requestAlarmPermission();
export const openPhoneSettings = (name) => WakeUpAlarm.openAlarmSettings({ name });
