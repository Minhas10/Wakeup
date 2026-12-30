import { AlarmClock } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import Loading from '../../components/common/Loading.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useAlarmStore } from '../../store/alarmStore.js';
import AlarmCard from './AlarmCard.jsx';

export default function AlarmList({ alarms, status, now, onRetry }) {
  const { t } = useTranslation();
  const toggleErrorKey = useAlarmStore((state) => state.toggleErrorKey);
  if (status === 'loading') return <div className="h-40"><Loading /></div>;
  if (status === 'error') return <ErrorState onRetry={onRetry} />;
  if (alarms.length === 0) return <EmptyState icon={AlarmClock} title={t('home.empty.title')} body={t('home.empty.body')} />;
  return (
    <div className="space-y-3">
      {toggleErrorKey && <Notice tone="danger">{t(toggleErrorKey)}</Notice>}
      <ul className="space-y-3">
        {alarms.map((alarm) => <AlarmCard key={alarm.id} alarm={alarm} now={now} />)}
      </ul>
    </div>
  );
}
