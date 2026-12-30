import { useEffect } from 'react';
import { applyNativeLanguage } from '../../services/native/appearanceNative.js';
import { useSettingsStore } from '../../store/settingsStore.js';

/** Keeps <html lang> correct for screen readers and fonts, and tells the native part. */
export default function LanguageProvider({ children }) {
  const language = useSettingsStore((state) => state.language);
  const ready = useSettingsStore((state) => state.ready);
  useEffect(() => {
    document.documentElement.lang = language;
    if (ready) applyNativeLanguage(language);
  }, [language, ready]);
  return children;
}
