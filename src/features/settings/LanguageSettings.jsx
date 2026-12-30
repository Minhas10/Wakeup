import OptionGroup from '../../components/common/OptionGroup.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { translate } from '../../locales/translate.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { LANGUAGES } from '../../utils/constants.js';

export default function LanguageSettings() {
  const { t, language } = useTranslation();
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  // Each language shows its own name, so a user can always find theirs.
  const options = LANGUAGES.map((value) => ({ value, lang: value, label: translate(value, 'language.name') }));
  return <OptionGroup label={t('settings.language')} options={options} value={language} onChange={setLanguage} />;
}
