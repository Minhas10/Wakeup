import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation.js';
import { formatDay, formatNumber, formatShortDay, formatTook } from '../../utils/timeUtils.js';

/** One bar for each day: how long the alarm rang before the user stopped it. */
export default function DayChart({ days }) {
  const { t, language } = useTranslation();
  const [chosen, setChosen] = useState(null);
  const most = Math.max(...days.map(({ averageMs }) => averageMs ?? 0), 1);
  const day = chosen === null ? null : days[chosen];
  const words = ({ alarms, answered, averageMs }) => {
    if (alarms === 0) return t('statistics.chart.none');
    const count = t('statistics.chart.stopped', { answered: formatNumber(answered, language), count: formatNumber(alarms, language) });
    return averageMs === null ? count : `${formatTook(averageMs, language)} · ${count}`;
  };
  const readout = day ? `${formatDay(day.date, language)}: ${words(day)}` : t('statistics.chart.touch');
  const week = days.length <= 7;
  const labels = week ? days : [days[0], days[Math.floor(days.length / 2)], days.at(-1)];
  return (
    <figure>
      <p aria-hidden className="mb-1 text-xs text-muted">{formatTook(most, language)}</p>
      <div className="relative">
        <div aria-hidden className="flex h-32 items-end gap-0.5 border-t border-b border-line">
          {days.map(({ date, averageMs }, index) => (
            <div key={date.getTime()} className={`flex h-full flex-1 items-end justify-center ${chosen !== null && chosen !== index ? 'opacity-40' : ''}`}>
              {averageMs !== null && <div className="min-h-0.5 w-full max-w-6 rounded-t-sm bg-accent" style={{ height: `${(averageMs / most) * 100}%` }} />}
            </div>
          ))}
        </div>
        {/* An invisible slider over the chart gives touch, keyboard and TalkBack in one. */}
        <input
          type="range"
          min="0"
          max={days.length - 1}
          value={chosen ?? days.length - 1}
          aria-label={t('statistics.chart.day')}
          aria-valuetext={readout}
          onPointerDown={() => setChosen(chosen ?? days.length - 1)}
          onChange={(event) => setChosen(Number(event.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <div aria-hidden className={`mt-1 flex text-xs text-muted ${week ? 'gap-0.5' : 'justify-between'}`}>
        {labels.map(({ date }) => <span key={date.getTime()} className={week ? 'flex-1 text-center' : ''}>{formatShortDay(date, language, week)}</span>)}
      </div>
      <figcaption className="mt-3 min-h-10 text-center text-sm">{readout}</figcaption>
    </figure>
  );
}
