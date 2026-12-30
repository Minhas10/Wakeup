import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { timeToStop } from '../../services/statistics/statisticsService.js';
import { formatClock, formatDay, formatNumber, formatTook } from '../../utils/timeUtils.js';

const COLOR = { stopped: 'text-success', emergency: 'text-warning', timedOut: 'text-warning', missed: 'text-danger' };
const STEP = 10;

/** Finished alarms, newest first. */
export default function AlarmHistory({ history }) {
  const { t, language } = useTranslation();
  const [shown, setShown] = useState(STEP);
  return (
    <section>
      <h2 className="mb-3 px-1 pt-2 text-xl font-semibold">{t('history.title')}</h2>
      <ul className="space-y-3">
        {history.slice(0, shown).map((row) => {
          const time = new Date(row.scheduledAt);
          const took = timeToStop(row);
          return (
            <li key={row.id} className="card p-5">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-xl font-bold tabular-nums">{formatClock(time, language)}</span>
                <span className={`font-semibold ${COLOR[row.outcome]}`}>{t(`history.${row.outcome}`)}</span>
              </p>
              {row.label && <p className="mt-1 truncate font-medium">{row.label}</p>}
              <p className="mt-1 text-sm text-muted">
                {formatDay(time, language)}
                {took !== null && ` · ${t('history.after', { duration: formatTook(took, language) })}`}
                {row.snoozeCount > 0 && ` · ${t('history.snoozes', { count: formatNumber(row.snoozeCount, language) })}`}
              </p>
            </li>
          );
        })}
      </ul>
      {history.length > shown && <Button variant="outline" className="mt-3 w-full" onClick={() => setShown(shown + 5 * STEP)}>{t('history.more')}</Button>}
    </section>
  );
}
