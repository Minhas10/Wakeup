import { create } from 'zustand';
import * as service from '../services/alarm/ringService.js';
import { useAlarmStore } from './alarmStore.js';

/** Shows what the native alarm engine reports. The engine decides; this store never does. */
export const useRingStore = create((set) => {
  const show = ({ ringing, snoozed, checking = [] }) => {
    // When the alarm rings again, its page is open anyway and must close after the next snooze.
    set(({ early }) => ({ ringing, snoozed, checking, early: snoozed.some(({ id }) => id === early) ? early : null }));
    // A one-time alarm turns itself off when it rings.
    useAlarmStore.getState().load();
  };

  async function run(action) {
    set({ failed: false });
    try {
      show(await action());
    } catch (error) {
      console.error('The alarm action failed', error);
      set({ failed: true });
    }
  }

  let started = false;
  return {
    ringing: null,
    snoozed: [],
    /** Stopped alarms that will ask, or are asking, if the user is awake. */
    checking: [],
    failed: false,
    /** Id of a snoozed alarm whose missions the user does before it rings again. */
    early: null,
    openEarly: (early) => set({ early }),
    start: async () => {
      if (started) return;
      started = true;
      try {
        await service.watchActiveAlarm(show);
      } catch (error) {
        console.error('Watching the alarm failed', error);
      }
    },
    snooze: (id) => run(() => service.snoozeAlarm(id)),
    stop: (id) => run(() => service.stopAlarm(id)),
    confirmAwake: (id) => run(() => service.confirmAwake(id)),
    completeMission: (id, missionId, result) => run(() => service.completeMission(id, missionId, result)),
    emergencyStop: (id) => run(() => service.emergencyStop(id)),
    startMission: (id, missionId) => {
      // Only a note for the statistics. The mission goes on without it.
      service.startMission(id, missionId).catch((error) => console.error('Saving the mission start failed', error));
    },
    /** Throws, because the form that starts it shows its own message. */
    test: async (alarmId) => show(await service.testAlarm(alarmId)),
  };
});
