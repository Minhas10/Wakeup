import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useAlarms } from '../../hooks/useAlarms.js';
import { useNow } from '../../hooks/useNow.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useRingStore } from '../../store/ringStore.js';
import { formatNumber } from '../../utils/timeUtils.js';
import AlarmList from '../alarm/AlarmList.jsx';
import SnoozedCard from '../ringing/SnoozedCard.jsx';
import WakeCheckCard from '../ringing/WakeCheckCard.jsx';
import AlarmWarning from './AlarmWarning.jsx';
import NextAlarmCard from './NextAlarmCard.jsx';

const SHOWN = 3;

export default function HomePage() {
  const { t, language } = useTranslation();
  const now = useNow();
  const snoozed = useRingStore((state) => state.snoozed);
  const checking = useRingStore((state) => state.checking);
  const { alarms, status, next, reload } = useAlarms(now);
  return (
    <div className="space-y-4 pb-20">
      <NextAlarmCard now={now} next={next} />
      {next && <AlarmWarning />}
      {snoozed.map((alarm) => <SnoozedCard key={alarm.id} alarm={alarm} />)}
      {checking.map((alarm) => <WakeCheckCard key={alarm.id} alarm={alarm} />)}
      <h2 className="px-1 pt-2 text-xl font-semibold">{t('home.alarms')}</h2>
      <AlarmList alarms={alarms.slice(0, SHOWN)} status={status} now={now} onRetry={reload} />
      {alarms.length > SHOWN && (
        <Link to="/alarms" className="flex min-h-12 items-center justify-center font-semibold text-accent">
          {t('home.seeAll', { count: formatNumber(alarms.length, language) })}
        </Link>
      )}
      {/* With no alarms the button also shows its name, because the text above speaks about it. */}
      <Link to="/alarms/new" aria-label={t('alarm.new')} className="brand-fill fixed right-5 bottom-[calc(var(--safe-bottom)+6rem)] z-1 flex h-16 min-w-16 items-center justify-center gap-2 rounded-full px-5 font-semibold shadow-lg active:scale-95">
        <Plus aria-hidden className="size-7" />
        {status === 'ready' && alarms.length === 0 && t('alarm.new')}
      </Link>
    </div>
  );
}
