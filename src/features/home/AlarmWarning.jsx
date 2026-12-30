import { Link } from 'react-router';
import Notice from '../../components/common/Notice.jsx';
import { usePhoneCheck } from '../../hooks/usePhoneCheck.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing } from '../../services/alarm/ringService.js';

/** Shown only if an alarm is on and something can stop it from being seen or heard. */
export default function AlarmWarning() {
  const { t } = useTranslation();
  const check = usePhoneCheck();
  if (!canRing()) return <Notice>{t('check.browser')}</Notice>;
  if (!check || (check.notifications && check.fullScreen && check.exactAlarm && check.volume && check.autostart !== 'off')) return null;
  return (
    <Notice tone="danger">
      {t('check.problem')}{' '}
      <Link to="/settings" className="inline-block py-2 font-semibold text-accent underline">{t('check.fix')}</Link>
    </Notice>
  );
}
