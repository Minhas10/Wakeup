import { Link } from 'react-router';
import Switch from '../../components/common/Switch.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useAlarmStore } from '../../store/alarmStore.js';
import { describeRepeat, formatAlarmTime } from '../../utils/timeUtils.js';
import MissionIcon from '../mission/MissionIcon.jsx';

export default function AlarmCard({ alarm, now }) {
  const { t, language } = useTranslation();
  const toggle = useAlarmStore((state) => state.toggle);
  const time = formatAlarmTime(alarm.hour, alarm.minute, language);
  const missions = alarm.missionTypes.map((type) => t(`mission.${type}`)).join(' · ');
  return (
    <li className="card flex items-center pr-3">
      <Link to={`/alarms/${alarm.id}`} className={`flex min-w-0 flex-1 items-center gap-4 rounded-3xl p-4 ${alarm.enabled ? '' : 'text-muted'}`}>
        <MissionIcon type={alarm.missionTypes[0]} className={`size-12 ${alarm.enabled ? '' : 'opacity-50'}`} />
        <span className="min-w-0">
          <span className="block text-[clamp(1.5rem,7.5vw,1.875rem)] leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums">{time}</span>
          {alarm.label && <span className="block truncate font-medium">{alarm.label}</span>}
          {missions && <span className="block truncate text-sm text-muted">{missions}</span>}
          <span className="block text-sm text-muted">{describeRepeat(alarm, now, language, t)}</span>
        </span>
      </Link>
      <Switch
        label={t('alarm.toggle', { time })}
        checked={alarm.enabled}
        onChange={(event) => toggle(alarm.id, event.target.checked)}
      />
    </li>
  );
}
