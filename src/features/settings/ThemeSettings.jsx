import OptionGroup from '../../components/common/OptionGroup.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { THEMES } from '../../utils/constants.js';

export default function ThemeSettings() {
  const { t } = useTranslation();
  const theme = useSettingsStore((state) => state.theme);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const options = THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }));
  return <OptionGroup label={t('settings.theme')} options={options} value={theme} onChange={setTheme} />;
}
