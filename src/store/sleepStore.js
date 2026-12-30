import { create } from 'zustand';
import { watchSleep } from '../services/sleep/sleepService.js';

/** Shows what the native sleep engine reports. It never decides itself. */
export const useSleepStore = create((set) => {
  let started = false;
  return {
    /** The running night, or null. */
    session: null,
    listening: false,
    sound: null,
    microphoneAllowed: false,
    feelsMovement: true,
    start: async () => {
      if (started) return;
      started = true;
      try {
        await watchSleep((state) => set(state));
      } catch (error) {
        console.error('Watching the sleep state failed', error);
      }
    },
    allowMicrophone: (microphoneAllowed) => set({ microphoneAllowed }),
  };
});
