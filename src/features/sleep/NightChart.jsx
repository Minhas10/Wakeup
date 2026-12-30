import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation.js';
import { nightParts } from '../../services/sleep/sleepReportService.js';
import { formatClock } from '../../utils/timeUtils.js';

/** One row per kind of event, each with its name, so no colour has to be explained. */
export default function NightChart({ night, events }) {
  const { t, language } = useTranslation();
  const [chosen, setChosen] = useState(null);
  const parts = nightParts(night, events);
  const most = Math.max(...parts.map(({ moving }) => moving), 1);
  const rows = ['awake', 'snore', 'gap'].filter((type) => parts.some((part) => part[type]));
  const clock = (time) => formatClock(new Date(time), language);
  const part = chosen === null ? null : parts[chosen];
  const words = part && [
    ...rows.filter((type) => part[type]).map((type) => t(`night.chart.${type}`)),
    ...(part.gap ? [] : [t(part.moving === 0 ? 'night.chart.still' : part.moving > most / 2 ? 'night.chart.much' : 'night.chart.little')]),
  ].join(', ');
  const readout = part ? `${clock(part.from)} – ${clock(part.to)}: ${words}` : t('night.chart.touch');
  return (
    <figure>
      <div className="relative">
        <p className="mb-1 text-sm text-muted">{t('night.chart.movement')}</p>
        <div aria-hidden className="flex h-24 items-end gap-0.5 border-b border-line">
          {parts.map(({ from, moving }, index) => (
            <div key={from} className={`flex-1 rounded-t-sm bg-accent ${chosen !== null && chosen !== index ? 'opacity-40' : ''}`} style={{ height: `${(moving / most) * 100}%` }} />
          ))}
        </div>
        {rows.map((type) => (
          <div key={type} className="mt-3">
            <p className="mb-1 text-sm text-muted">{t(`night.chart.${type}`)}</p>
            <div aria-hidden className="flex h-2 gap-0.5">
              {parts.map((one, index) => (
                <div key={one.from} className={`flex-1 rounded-xs ${one[type] ? 'bg-accent' : 'bg-line'} ${chosen !== null && chosen !== index ? 'opacity-40' : ''}`} />
              ))}
            </div>
          </div>
        ))}
        {/* An invisible slider over the chart gives touch, keyboard and TalkBack in one. */}
        <input
          type="range"
          min="0"
          max={parts.length - 1}
          value={chosen ?? 0}
          aria-label={t('night.chart.time')}
          aria-valuetext={readout}
          onPointerDown={() => setChosen(chosen ?? 0)}
          onChange={(event) => setChosen(Number(event.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-xs text-muted tabular-nums">
        <span>{clock(night.startedAt)}</span><span>{clock((night.startedAt + night.endedAt) / 2)}</span><span>{clock(night.endedAt)}</span>
      </div>
      <figcaption className="mt-3 min-h-10 text-center text-sm">{readout}</figcaption>
    </figure>
  );
}
