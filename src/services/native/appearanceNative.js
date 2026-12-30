import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';

/** Kotlin side: android/.../plugins/AppearancePlugin.kt */
const WakeUpAppearance = registerPlugin('WakeUpAppearance');

/** For notifications and speech, which run without the page. */
export async function applyNativeLanguage(language) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await WakeUpAppearance.setLanguage({ language });
  } catch (error) {
    console.error('Setting the language for notifications failed', error);
  }
}

/** Android shows its start picture until this call, or for 5 seconds. */
export async function showNativePage() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await WakeUpAppearance.pageReady();
  } catch (error) {
    console.error('Ending the start picture failed', error);
  }
}

export async function applyNativeTheme(theme, dark) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await WakeUpAppearance.setTheme({ theme });
    // "Dark" means light icons for a dark background.
    await SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  } catch (error) {
    console.error('Setting the Android theme failed', error);
  }
}
