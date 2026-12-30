import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import DetailLayout from '../../app/layouts/DetailLayout.jsx';
import { useAlarms } from '../../hooks/useAlarms.js';
import { useNow } from '../../hooks/useNow.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import AlarmList from './AlarmList.jsx';

export default function AlarmListPage() {
  const { t } = useTranslation();
  const now = useNow();
  const { alarms, status, reload } = useAlarms(now);
  const add = (
    <Link to="/alarms/new" aria-label={t('alarm.new')} className="grid size-12 place-items-center rounded-full brand-fill">
      <Plus aria-hidden className="size-6" />
    </Link>
  );
  return (
    <DetailLayout title={t('alarm.all')} action={add}>
      <AlarmList alarms={alarms} status={status} now={now} onRetry={reload} />
    </DetailLayout>
  );
}
