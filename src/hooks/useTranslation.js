import { useCallback } from 'react';
import { translate } from '../locales/translate.js';
import { useSettingsStore } from '../store/settingsStore.js';

export function useTranslation() {
  const language = useSettingsStore((state) => state.language);
  const t = useCallback((key, params) => translate(language, key, params), [language]);
  return { t, language };
}
