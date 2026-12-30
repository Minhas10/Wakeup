import { useTranslation } from '../../hooks/useTranslation.js';
import { describeRepeat, formatAlarmTime, formatClock, formatDay, formatDuration, greetingKey } from '../../utils/timeUtils.js';
import MissionIcon from '../mission/MissionIcon.jsx';

/** Greeting with the clock, and the next alarm in large type. */
export default function NextAlarmCard({ now, next }) {
  const { t, language } = useTranslation();
  return (
    <>
      <header className="flex items-center justify-between gap-4 px-1">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{t(greetingKey(now))}</h1>
          <p className="text-muted">{formatDay(now, language)}</p>
        </div>
        <p className="card shrink-0 rounded-full px-4 py-2 font-semibold tabular-nums">{formatClock(now, language)}</p>
      </header>
      {next && (
        <section aria-label={t('home.next')} className="card p-6">
          <h2 className="text-sm font-semibold text-muted">{t('home.next')}</h2>
          <p className="mt-2 text-[clamp(2.25rem,14vw,3.75rem)] leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums">{formatAlarmTime(next.hour, next.minute, language)}</p>
          <p className="mt-2 font-semibold text-accent">{t('home.nextIn', { duration: formatDuration(next.nextAt - now.getTime(), language) })}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {next.missionTypes.map((type, index) => (
              <span key={index} className="flex items-center gap-2 rounded-full bg-surface py-1 pr-4 pl-1 text-sm font-medium">
                <MissionIcon type={type} className="size-8" iconClassName="size-4" />
                {t(`mission.${type}`)}
              </span>
            ))}
            <span className="ml-auto text-sm text-muted">{describeRepeat(next, now, language, t)}</span>
          </div>
        </section>
      )}
    </>
  );
}
