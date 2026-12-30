import { useEffect } from 'react';
import { useAlarmStore } from '../store/alarmStore.js';

/** Alarm list that stays fresh: on open, on return to the app, and when an alarm time passes. */
export function useAlarms(now) {
  const alarms = useAlarmStore((state) => state.alarms);
  const status = useAlarmStore((state) => state.status);
  const load = useAlarmStore((state) => state.load);

  useEffect(() => {
    load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const next = alarms.reduce((best, alarm) => {
    if (alarm.nextAt === null) return best;
    return best === null || alarm.nextAt < best.nextAt ? alarm : best;
  }, null);

  const passed = next !== null && next.nextAt <= now.getTime();
  useEffect(() => {
    if (passed) load();
  }, [passed, load]);

  return { alarms, status, next: passed ? null : next, reload: load };
}
