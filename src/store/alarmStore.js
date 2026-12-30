import { create } from 'zustand';
import * as service from '../services/alarm/alarmService.js';
import { usePhoneStore } from './phoneStore.js';

export const useAlarmStore = create((set, get) => {
  let latestLoad = 0;

  /** Runs a change, then reads the list again so the screen always shows what is really saved. */
  async function change(action) {
    const result = await action();
    await get().load();
    return result;
  }

  return {
    alarms: [],
    status: 'loading',
    toggleErrorKey: null,
    load: async () => {
      latestLoad += 1;
      const mine = latestLoad;
      try {
        const alarms = await service.listAlarms();
        if (mine === latestLoad) set({ alarms, status: 'ready' });
      } catch (error) {
        console.error('Loading alarms failed', error);
        if (mine === latestLoad) set({ status: 'error' });
      }
    },
    save: async (values, id) => {
      const alarm = await change(() => service.saveAlarm(values, id));
      // Asked here, because now the user sees why. A "no" keeps the alarm; Home then shows a warning.
      usePhoneStore.getState().ask();
      return alarm;
    },
    duplicate: (id) => change(() => service.duplicateAlarm(id)),
    remove: (id) => change(() => service.deleteAlarm(id)),
    toggle: async (id, enabled) => {
      set({ toggleErrorKey: null });
      try {
        await change(() => service.setAlarmEnabled(id, enabled));
      } catch (error) {
        console.error('Turning the alarm on or off failed', error);
        set({ toggleErrorKey: service.alarmErrorKey(error) });
        await get().load();
      }
    },
  };
});
