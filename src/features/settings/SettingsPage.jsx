import AppHeader from '../../components/common/AppHeader.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { version } from '../../../package.json';
import LanguageSettings from './LanguageSettings.jsx';
import PhoneCheck from './PhoneCheck.jsx';
import ThemeSettings from './ThemeSettings.jsx';

export default function SettingsPage() {
  const { t } = useTranslation();
  const storageError = useSettingsStore((state) => state.storageError);
  return (
    <>
      <AppHeader title={t('settings.title')} />
      <div className="space-y-4">
        {storageError && (
          <p role="alert" className="rounded-2xl border border-danger bg-surface p-4">{t('settings.storageError')}</p>
        )}
        <PhoneCheck />
        <ThemeSettings />
        <LanguageSettings />
        <section className="card p-5">
          <h2 className="font-semibold">{t('settings.about')}</h2>
          <p className="mt-2 text-muted">{t('app.tagline')}</p>
          <p className="mt-2 leading-relaxed text-muted">{t('settings.free')}</p>
          <p className="mt-3 text-sm text-muted">{t('settings.version')} {version}</p>
        </section>
      </div>
    </>
  );
}
