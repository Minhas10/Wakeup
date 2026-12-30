import { create } from 'zustand';
import { loadSettings, sanitizeSettings, saveSettings } from '../services/preferences/preferencesService.js';
import { DEFAULT_SETTINGS } from '../utils/constants.js';

export const useSettingsStore = create((set, get) => {
  // Saves run one after another, so an older save can never overwrite a newer one.
  let queue = Promise.resolve();

  function update(patch) {
    set(patch);
    queue = queue.then(async () => {
      try {
        await saveSettings(get());
        set({ storageError: false });
      } catch (error) {
        console.error('Saving settings failed', error);
        set({ storageError: true });
      }
    });
    return queue;
  }

  return {
    ...DEFAULT_SETTINGS,
    ready: false,
    storageError: false,
    hydrate: async () => {
      try {
        set({ ...(await loadSettings()), ready: true });
      } catch (error) {
        console.error('Loading settings failed, using defaults', error);
        set({ ...sanitizeSettings(null), ready: true, storageError: true });
      }
    },
    setTheme: (theme) => update({ theme }),
    setLanguage: (language) => update({ language }),
    /** sleepSnoring, sleepVolume or sleepMinutes. */
    setSleep: (part) => update(part),
    finishOnboarding: () => update({ onboardingDone: true }),
  };
});
