const BUCKETS = 48;

/**
 * Cuts a night into equal parts for the chart. Every part has: from, to, moving (milliseconds with movement),
 * awake, snore and gap (true if it happened in this part).
 */
export function nightParts({ startedAt, endedAt }, events, count = BUCKETS) {
  const length = (endedAt - startedAt) / count;
  const parts = Array.from({ length: count }, (_, index) => ({
    from: startedAt + index * length, to: startedAt + (index + 1) * length, moving: 0, awake: false, snore: false, gap: false,
  }));
  for (const { eventType, occurredAt, durationMs } of events) {
    if (eventType === 'movement') {
      const part = parts[Math.min(count - 1, Math.max(0, Math.floor((occurredAt - startedAt) / length)))];
      part.moving += durationMs;
    } else {
      for (const part of parts) if (occurredAt < part.to && occurredAt + durationMs > part.from) part[eventType] = true;
    }
  }
  return parts;
}

/** Sum of all events of one kind in milliseconds. */
export const totalOf = (events, type) => events.filter(({ eventType }) => eventType === type).reduce((sum, { durationMs }) => sum + durationMs, 0);

/** Translation key for the reason why there is no score. */
export function noScoreKey({ trackingMode, estimatedSleepMs }, events) {
  if (trackingMode === 'time') return 'night.noScore.sensor';
  if (estimatedSleepMs === 0) return 'night.noScore.noSleep';
  if (totalOf(events, 'gap') > 0) return 'night.noScore.gap';
  return 'night.noScore.still';
}
