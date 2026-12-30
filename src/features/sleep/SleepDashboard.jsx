import { AudioLines, BellRing, ChevronRight, Moon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import AppHeader from '../../components/common/AppHeader.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing } from '../../services/alarm/ringService.js';
import { getBedtime, listNights } from '../../services/sleep/sleepService.js';
import { useSleepStore } from '../../store/sleepStore.js';
import { formatAlarmTime, formatClock, formatDay, formatLength, formatNumber } from '../../utils/timeUtils.js';
import SleepNow from './SleepNow.jsx';

function Row({ to, icon: Icon, tone, title, text }) {
  return (
    <Link to={to} className="card flex items-center gap-4 p-4">
      <span className="orb grid size-12 shrink-0 place-items-center" style={{ '--tone': tone }}><Icon aria-hidden className="size-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
    </Link>
  );
}

function Nights() {
  const { t, language } = useTranslation();
  const session = useSleepStore((state) => state.session);
  const [nights, setNights] = useState(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  // An alarm can end the night while this page is open, so the list is read again then.
  const running = session?.id;
  useEffect(() => {
    let active = true;
    listNights().then(
      (rows) => active && setNights(rows),
      (error) => {
        console.error('Loading the nights failed', error);
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [round, running]);
  if (failed) {
    return (
      <ErrorState
        onRetry={() => {
          setFailed(false);
          setRound(round + 1);
        }}
      />
    );
  }
  if (!nights) return null;
  if (nights.length === 0) return running ? null : <EmptyState icon={Moon} title={t('sleep.empty.title')} body={t('sleep.empty.body')} />;
  return (
    <section>
      <h2 className="mb-3 px-1 pt-2 text-xl font-semibold">{t('sleep.nights')}</h2>
      <ul className="space-y-3">
        {nights.map((night) => (
          <li key={night.id}>
            <Link to={`/sleep/${night.id}`} className="card flex items-center justify-between gap-3 p-5">
              <span className="min-w-0">
                <span className="block font-semibold">{formatDay(new Date(night.endedAt), language)}</span>
                <span className="block text-sm text-muted">
                  {formatClock(new Date(night.startedAt), language)} – {formatClock(new Date(night.endedAt), language)}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-lg font-bold tabular-nums">{formatLength(night.estimatedSleepMs ?? night.endedAt - night.startedAt, language)}</span>
                <span className="block text-sm text-muted">
                  {night.estimatedSleepMs === null ? t('night.inBed') : t('night.asleep')}
                  {night.sleepScore !== null && ` · ${formatNumber(night.sleepScore, language)}`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function SleepDashboard() {
  const { t, language } = useTranslation();
  const sound = useSleepStore((state) => state.sound);
  const [bedtime, setBedtime] = useState(null);
  useEffect(() => {
    if (!canRing()) return undefined;
    let active = true;
    getBedtime().then((value) => active && setBedtime(value), (error) => console.error('Reading the bedtime failed', error));
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      <AppHeader title={t('sleep.title')} subtitle={t('sleep.subtitle')} />
      {canRing() ? (
        <div className="space-y-4">
          <SleepNow />
          <Row to="/sleep/sounds" icon={AudioLines} tone="#0f766e" title={t('sleepSound.title')} text={sound ? t('sleepSound.playing', { sound: t(`sleepSound.${sound.name}`) }) : t('sleepSound.about')} />
          <Row to="/sleep/bedtime" icon={BellRing} tone="#b45309" title={t('bedtime.title')} text={bedtime?.enabled ? formatAlarmTime(bedtime.hour, bedtime.minute, language) : t('bedtime.off')} />
          <Nights />
        </div>
      ) : <Notice>{t('sleep.browser')}</Notice>}
    </>
  );
}
