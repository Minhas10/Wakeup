import { ChartNoAxesColumn } from 'lucide-react';
import { useEffect, useState } from 'react';
import AppHeader from '../../components/common/AppHeader.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import Loading from '../../components/common/Loading.jsx';
import OptionGroup from '../../components/common/OptionGroup.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { listHistory } from '../../services/alarm/alarmService.js';
import { listNights } from '../../services/sleep/sleepService.js';
import { PERIODS, summarizeAlarms, summarizeNights } from '../../services/statistics/statisticsService.js';
import { formatLength, formatNumber, formatTook } from '../../utils/timeUtils.js';
import AlarmHistory from '../history/AlarmHistory.jsx';
import MissionIcon from '../mission/MissionIcon.jsx';
import DayChart from './DayChart.jsx';

function Tile({ label, value }) {
  return (
    <div className="card flex flex-col-reverse justify-end p-4">
      <dt className="mt-1 text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
    </div>
  );
}

function Summary({ history, nights }) {
  const { t, language } = useTranslation();
  const [count, setCount] = useState(PERIODS[0]);
  // The page shows one moment. It is read again each time the page opens.
  const [now] = useState(() => new Date());
  const alarms = summarizeAlarms(history, count, now);
  const sleep = summarizeNights(nights, count, now);
  const number = (value) => formatNumber(value, language);
  const days = (value) => t('statistics.days', { count: number(value) });
  return (
    <div className="space-y-4">
      <OptionGroup label={t('statistics.period')} options={PERIODS.map((value) => ({ value, label: days(value) }))} value={count} onChange={setCount} />
      {alarms.alarms === 0 ? <p className="card p-5 text-muted">{t('statistics.noAlarms')}</p> : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <Tile label={t('statistics.answered')} value={t('statistics.of', { part: number(alarms.answered), count: number(alarms.alarms) })} />
            <Tile label={t('statistics.time')} value={alarms.averageMs === null ? '–' : formatTook(alarms.averageMs, language)} />
            <Tile label={t('statistics.snoozes')} value={number(alarms.snoozes)} />
            <Tile label={t('statistics.missions')} value={number(alarms.missions.reduce((sum, mission) => sum + mission.count, 0))} />
          </dl>
          <section className="card p-5">
            <h2 className="mb-1 font-semibold">{t('statistics.chart')}</h2>
            <p className="mb-3 text-sm text-muted">{t('statistics.chart.about')}</p>
            <DayChart key={count} days={alarms.days} />
          </section>
        </>
      )}
      {alarms.missions.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">{t('statistics.missions')}</h2>
          <ul className="space-y-3">
            {alarms.missions.map((mission) => (
              <li key={mission.missionType} className="flex items-center gap-3">
                <MissionIcon type={mission.missionType} className="size-10" iconClassName="size-5" />
                <span className="min-w-0 flex-1 font-medium">{t(`mission.${mission.missionType}`)}</span>
                <span className="text-right text-sm text-muted">{t('statistics.mission', { count: number(mission.count), duration: formatTook(mission.averageMs, language) })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {sleep.averageMs !== null && (
        <section className="card p-5">
          <h2 className="font-semibold">{t('statistics.sleep')}</h2>
          <p className="mt-1 text-2xl font-bold">{formatLength(sleep.averageMs, language)}</p>
          <p className="mt-1 text-sm text-muted">
            {t('statistics.sleep.nights', { count: number(sleep.nights) })}
            {sleep.averageScore !== null && ` · ${t('statistics.sleep.score', { score: number(Math.round(sleep.averageScore)) })}`}
          </p>
          <p className="mt-2 text-sm text-muted">{t('statistics.sleep.estimate')}</p>
        </section>
      )}
      {history.length > 0 && <AlarmHistory history={history} />}
    </div>
  );
}

/** Real records from this phone only. */
export default function StatisticsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([listHistory(), listNights()]).then(
      ([history, nights]) => active && setData({ history, nights }),
      (error) => {
        console.error('Loading the statistics failed', error);
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [round]);
  const retry = () => {
    setFailed(false);
    setRound(round + 1);
  };

  let content = <div className="h-40"><Loading /></div>;
  if (failed) content = <ErrorState onRetry={retry} />;
  else if (data && data.history.length + data.nights.length === 0) content = <EmptyState icon={ChartNoAxesColumn} title={t('statistics.empty.title')} body={t('statistics.empty.body')} />;
  else if (data) content = <Summary {...data} />;
  return (
    <>
      <AppHeader title={t('statistics.title')} subtitle={t('statistics.subtitle')} />
      {content}
    </>
  );
}
