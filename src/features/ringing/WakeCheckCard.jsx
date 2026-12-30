import { useTranslation } from '../../hooks/useTranslation.js';
import { formatClock } from '../../utils/timeUtils.js';

/** A stopped alarm that will ask soon if the user is awake. */
export default function WakeCheckCard({ alarm }) {
  const { t, language } = useTranslation();
  return (
    <section role="status" className="card p-5 outline-2 outline-primary">
      <h2 className="font-semibold">{t('wakeCheck.waiting', { time: formatClock(new Date(alarm.nextAt), language) })}</h2>
      <p className="text-sm text-muted">{t('wakeCheck.waiting.about')}</p>
    </section>
  );
}
