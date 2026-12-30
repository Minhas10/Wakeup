import { Preferences } from '@capacitor/preferences';
import { beforeEach, expect, test, vi } from 'vitest';
import { loadSettings, sanitizeSettings } from '../../src/services/preferences/preferencesService.js';
import { useSettingsStore } from '../../src/store/settingsStore.js';

const store = useSettingsStore;
beforeEach(() => store.setState(store.getInitialState(), true));

test('bad values become safe defaults', () => {
  const defaults = { theme: 'system', language: 'en', onboardingDone: false, sleepSnoring: false, sleepVolume: 50, sleepMinutes: 30 };
  expect(sanitizeSettings(null)).toEqual(defaults);
  expect(sanitizeSettings({ theme: 'pink', language: 7, onboardingDone: 'yes', sleepSnoring: 1, sleepVolume: 400, sleepMinutes: 7, extra: 1 })).toEqual(defaults);
});

test('settings survive a restart', async () => {
  await store.getState().setTheme('dark');
  await store.getState().setLanguage('bn');
  await store.getState().finishOnboarding();
  store.setState(store.getInitialState(), true);
  await store.getState().hydrate();
  expect(store.getState()).toMatchObject({ theme: 'dark', language: 'bn', onboardingDone: true, ready: true });
});

test('fast changes keep the last value', async () => {
  store.getState().setTheme('dark');
  await store.getState().setTheme('light');
  expect((await loadSettings()).theme).toBe('light');
});

test('damaged saved data opens the app with defaults and reports it', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await Preferences.set({ key: 'settings.v1', value: '{broken' });
  await store.getState().hydrate();
  expect(store.getState()).toMatchObject({ theme: 'system', ready: true, storageError: true });
  expect(log).toHaveBeenCalled();
});

test('a failed save is reported, and a later good save clears it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error('disk full');
  });
  await store.getState().setTheme('dark');
  expect(store.getState().storageError).toBe(true);
  await store.getState().setTheme('light');
  expect(store.getState().storageError).toBe(false);
});
