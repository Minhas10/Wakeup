import { create } from 'zustand';
import { askForNotifications, canRing, checkPhone } from '../services/alarm/ringService.js';

/** Phone settings that alarms need. One shared copy, so every screen changes together. */
export const usePhoneStore = create((set) => {
  const read = (question) => async () => {
    if (!canRing()) return;
    try {
      set({ check: await question() });
    } catch (error) {
      console.error('Checking the phone settings failed', error);
    }
  };
  return {
    /** Null while unknown, and always in a browser. */
    check: null,
    refresh: read(checkPhone),
    /** Shows the Android question if it is still open. */
    ask: read(askForNotifications),
  };
});
