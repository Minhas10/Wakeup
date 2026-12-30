import { useEffect } from 'react';
import { applyNativeTheme } from '../../services/native/appearanceNative.js';
import { useSettingsStore } from '../../store/settingsStore.js';

export default function ThemeProvider({ children }) {
  const theme = useSettingsStore((state) => state.theme);
  const ready = useSettingsStore((state) => state.ready);

  useEffect(() => {
    const applyTheme = (dark) => {
      document.documentElement.classList.toggle('dark', dark);
      // Android gets the theme only when the user's choice is known.
      if (ready) applyNativeTheme(theme, dark);
    };
    // Before the settings are read the theme is "system", so a dark phone never sees a white page.
    if (theme !== 'system') {
      applyTheme(theme === 'dark');
      return undefined;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [ready, theme]);

  return children;
}
