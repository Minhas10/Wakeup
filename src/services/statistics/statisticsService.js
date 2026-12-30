export const PERIODS = [7, 30];

const average = (values) => (values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length);

/** The user stopped it, with or without the missions. */
const answered = ({ outcome }) => outcome === 'stopped' || outcome === 'emergency';

/** From the first ring to the stop, with all snoozes. Null if nobody stopped it. */
export const timeToStop = (row) => (answered(row) && row.startedAt !== null && row.stoppedAt !== null ? Math.max(0, row.stoppedAt - row.startedAt) : null);

const known = (values) => values.filter((value) => value !== null);

/** The first moment of the day that is `back` days before now. Calendar days, because a day can have 23 or 25 hours. */
const dayStart = (now, back) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);

/** What happened with the alarms on the last `count` days, today included. */
export function summarizeAlarms(history, count, now) {
  const first = dayStart(now, count - 1).getTime();
  const rows = history.filter(({ scheduledAt }) => scheduledAt >= first && scheduledAt <= now.getTime());
  const days = Array.from({ length: count }, (_, index) => {
    const date = dayStart(now, count - 1 - index);
    const end = dayStart(now, count - 2 - index);
    const own = rows.filter(({ scheduledAt }) => scheduledAt >= date.getTime() && scheduledAt < end.getTime());
    return { date, alarms: own.length, answered: own.filter(answered).length, averageMs: average(known(own.map(timeToStop))) };
  });

  const missions = new Map();
  for (const { missionType, status, startedAt, completedAt } of rows.flatMap((row) => row.missions)) {
    if (status !== 'completed') continue;
    missions.set(missionType, [...(missions.get(missionType) ?? []), Math.max(0, completedAt - startedAt)]);
  }
  return {
    alarms: rows.length,
    answered: rows.filter(answered).length,
    snoozes: rows.reduce((sum, { snoozeCount }) => sum + snoozeCount, 0),
    averageMs: average(known(rows.map(timeToStop))),
    days,
    /** Most used first. */
    missions: [...missions].map(([missionType, times]) => ({ missionType, count: times.length, averageMs: average(times) })).sort((a, b) => b.count - a.count),
  };
}

/** The nights with an estimate that ended on the last `count` days. averageMs is null if there is none. */
export function summarizeNights(nights, count, now) {
  const first = dayStart(now, count - 1).getTime();
  const own = nights.filter(({ endedAt, estimatedSleepMs }) => endedAt >= first && estimatedSleepMs !== null);
  return { nights: own.length, averageMs: average(own.map(({ estimatedSleepMs }) => estimatedSleepMs)), averageScore: average(known(own.map(({ sleepScore }) => sleepScore))) };
}
