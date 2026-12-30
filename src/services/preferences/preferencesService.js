import { Preferences } from '@capacitor/preferences';
import { DEFAULT_SETTINGS, LANGUAGES, THEMES } from '../../utils/constants.js';
import { SLEEP_TIMERS } from '../sleep/sleepSoundService.js';

const KEY = 'settings.v1';

/** Keeps only known, valid values, so damaged or old data can never break the app. */
export function sanitizeSettings(raw) {
  const value = raw !== null && typeof raw === 'object' ? raw : {};
  return {
    theme: THEMES.includes(value.theme) ? value.theme : DEFAULT_SETTINGS.theme,
    language: LANGUAGES.includes(value.language) ? value.language : DEFAULT_SETTINGS.language,
    onboardingDone: value.onboardingDone === true,
    sleepSnoring: value.sleepSnoring === true,
    sleepVolume: Number.isInteger(value.sleepVolume) && value.sleepVolume >= 5 && value.sleepVolume <= 100 ? value.sleepVolume : DEFAULT_SETTINGS.sleepVolume,
    sleepMinutes: SLEEP_TIMERS.includes(value.sleepMinutes) ? value.sleepMinutes : DEFAULT_SETTINGS.sleepMinutes,
  };
}

export async function loadSettings() {
  const { value } = await Preferences.get({ key: KEY });
  return sanitizeSettings(value ? JSON.parse(value) : null);
}

export async function saveSettings(settings) {
  await Preferences.set({ key: KEY, value: JSON.stringify(sanitizeSettings(settings)) });
}
