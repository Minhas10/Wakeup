import Button from '../../components/common/Button.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useRingStore } from '../../store/ringStore.js';
import { formatClock } from '../../utils/timeUtils.js';

/** An alarm that will ring again soon. */
export default function SnoozedCard({ alarm }) {
  const { t, language } = useTranslation();
  const { stop, openEarly } = useRingStore.getState();
  return (
    <section role="status" className="card flex items-center gap-4 p-5 outline-2 outline-primary">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{t(alarm.test ? 'snoozed.test' : 'snoozed.title', { time: formatClock(new Date(alarm.ringAt), language) })}</h2>
        {alarm.label && <p className="truncate text-muted">{alarm.label}</p>}
      </div>
      {alarm.stoppable
        ? <Button variant="outline" onClick={() => stop(alarm.id)}>{t('ringing.stop')}</Button>
        : <Button variant="outline" onClick={() => openEarly(alarm.id)}>{t('snoozed.missions')}</Button>}
    </section>
  );
}
