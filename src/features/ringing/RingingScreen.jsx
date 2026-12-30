import { AlarmClock, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import Notice from '../../components/common/Notice.jsx';
import { useNow } from '../../hooks/useNow.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useRingStore } from '../../store/ringStore.js';
import MissionIcon from '../mission/MissionIcon.jsx';
import MissionRunner from '../mission/MissionRunner.jsx';
import { formatClock, formatDay, formatDuration, formatNumber } from '../../utils/timeUtils.js';
import EmergencyStop from './EmergencyStop.jsx';

/** Covers the whole app while an alarm rings, or while the user does the missions of a snoozed alarm. */
export default function RingingScreen({ alarm }) {
  const { t, language } = useTranslation();
  const now = useNow();
  const { snooze, stop, startMission, completeMission, emergencyStop, openEarly } = useRingStore.getState();
  const ringing = useRingStore((state) => state.ringing?.id === alarm.id);
  // Why the user does missions now: 'stop', 'snooze' or null for the alarm page.
  const [goal, setGoal] = useState(ringing ? null : 'stop');
  const failed = useRingStore((state) => state.failed);
  const [busy, setBusy] = useState(false);
  // A half-asleep user may be tapping already. Short delay, so this first tap cannot stop the alarm.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 700);
    return () => clearTimeout(id);
  }, []);

  const run = async (action) => {
    setBusy(true);
    await action(alarm.id);
    setBusy(false);
  };

  const snoozeText = { duration: formatDuration(alarm.snoozeMinutes * 60_000, language) };
  const snoozing = goal === 'snooze';
  if (snoozing ? !alarm.snoozable : goal === 'stop' && !alarm.stoppable) {
    return (
      <MissionRunner
        // Snooze costs only the first mission.
        missions={snoozing ? alarm.missions.slice(0, 1) : alarm.missions}
        note={snoozing ? t('mission.thenSnooze', snoozeText) : null}
        failed={failed}
        onStart={(missionId) => startMission(alarm.id, missionId)}
        onComplete={(missionId, result) => completeMission(alarm.id, missionId, { ...result, snooze: snoozing })}
        onBack={() => (ringing ? setGoal(null) : openEarly(null))}
      >
        <EmergencyStop onConfirm={() => emergencyStop(alarm.id)} />
      </MissionRunner>
    );
  }

  const open = alarm.missions.filter(({ done }) => !done).length;
  const label = alarm.label || t('ringing.title');
  const planned = formatClock(new Date(alarm.scheduledAt), language);
  return (
    <main className="page-fill flex h-full flex-col overflow-y-auto px-6 pt-[calc(var(--safe-top)+2rem)] pb-[calc(var(--safe-bottom)+2rem)] text-center">
      <div className="m-auto w-full max-w-md py-6">
        <span className="ring-pulse brand-fill mx-auto grid size-24 place-items-center rounded-full shadow-lg">
          <AlarmClock aria-hidden className="size-12" />
        </span>
        <p className="mt-8 text-[clamp(2.75rem,17vw,4.5rem)] leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums">{formatClock(now, language)}</p>
        <p className="mt-2 text-muted">{formatDay(now, language)}</p>
        <h1 className="mt-6 text-2xl font-semibold wrap-break-word" role="alert">{label}</h1>
        <p className="mt-1 text-muted">{t(alarm.test ? 'ringing.test' : 'ringing.planned', { time: planned })}</p>
        {alarm.missions.length > 0 && (
          <ul className="mt-6 flex flex-wrap justify-center gap-2">
            {alarm.missions.map(({ id, missionType, done }) => (
              <li key={id} className={`card flex items-center gap-2 rounded-full py-1 pr-4 pl-1 text-sm font-medium ${done ? 'opacity-60' : ''}`}>
                <MissionIcon type={missionType} className="size-8" iconClassName="size-4" />
                {t(`mission.${missionType}`)}
                {done && <Check aria-hidden className="size-4 text-success" />}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mx-auto w-full max-w-md space-y-3">
        {failed && <div className="text-left"><Notice tone="danger">{t('ringing.error')}</Notice></div>}
        {alarm.snoozesLeft > 0 && (
          <button type="button" disabled={busy || !ready} onClick={() => (alarm.snoozable ? run(snooze) : setGoal('snooze'))} className="brand-fill min-h-20 w-full rounded-full px-6 active:scale-[0.98]">
            <span className="block text-xl font-bold">{t('ringing.snooze', snoozeText)}</span>
            <span className="block text-sm">{t(alarm.snoozable ? 'ringing.snoozesLeft' : 'ringing.snoozeMission', { count: formatNumber(alarm.snoozesLeft, language) })}</span>
          </button>
        )}
        <button type="button" disabled={busy || !ready} onClick={() => (alarm.stoppable ? run(stop) : setGoal('stop'))} className="min-h-16 w-full rounded-full border-2 border-ink/60 px-6 text-xl font-bold active:scale-[0.98]">
          {alarm.stoppable ? t('ringing.stop') : t('ringing.missions', { count: formatNumber(open, language) })}
        </button>
        {!alarm.stoppable && <EmergencyStop onConfirm={() => emergencyStop(alarm.id)} />}
      </div>
    </main>
  );
}
