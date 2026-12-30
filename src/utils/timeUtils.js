const LOCALES = { en: 'en-US', bn: 'bn-BD' };

export const EVERY_DAY = 127;

/** Translation key for a greeting that fits the local hour. */
export function greetingKey(date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'home.greeting.morning';
  if (hour >= 12 && hour < 17) return 'home.greeting.afternoon';
  if (hour >= 17 && hour < 21) return 'home.greeting.evening';
  return 'home.greeting.night';
}

export function formatClock(date, language) {
  return new Intl.DateTimeFormat(LOCALES[language], { hour: 'numeric', minute: '2-digit' }).format(date);
}

/** Clock text for a wall-clock time. A fixed winter day avoids clock-change gaps. */
export function formatAlarmTime(hour, minute, language) {
  return formatClock(new Date(2026, 0, 5, hour, minute), language);
}

export function formatDay(date, language) {
  return new Intl.DateTimeFormat(LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}

/** For the axis of a chart: the weekday, or the day and month. */
export const formatShortDay = (date, language, weekday) =>
  new Intl.DateTimeFormat(LOCALES[language], weekday ? { weekday: 'short' } : { day: 'numeric', month: 'short' }).format(date);

export function formatNumber(value, language, options) {
  return new Intl.NumberFormat(LOCALES[language], options).format(value);
}

/** Monday first, matching the bits of repeatMask. */
export function weekdayNames(language, width) {
  const format = new Intl.DateTimeFormat(LOCALES[language], { weekday: width });
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2026, 0, 5 + index, 12)));
}

/** "1 day 3 hr 5 min", rounded up so it never says 0 before the alarm. */
export function formatDuration(ms, language) {
  const total = Math.max(1, Math.ceil(ms / 60_000));
  const parts = [
    [Math.floor(total / 1440), 'day'],
    [Math.floor((total % 1440) / 60), 'hour'],
    [total % 60, 'minute'],
  ];
  return parts
    .filter(([value]) => value > 0)
    .map(([value, unit]) => formatNumber(value, language, { style: 'unit', unit, unitDisplay: 'short' }))
    .join(' ');
}

/** Time that has passed, in whole minutes. It can be zero. */
export const formatLength = (ms, language) => {
  const minutes = Math.round(ms / 60_000);
  return minutes < 1 ? formatNumber(0, language, { style: 'unit', unit: 'minute', unitDisplay: 'short' }) : formatDuration(minutes * 60_000, language);
};

/** Like formatLength, but with seconds below one minute. */
export function formatTook(ms, language) {
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? formatNumber(seconds, language, { style: 'unit', unit: 'second', unitDisplay: 'short' }) : formatLength(ms, language);
}

/** A short time, such as "30 seconds" or "2 minutes". */
export const formatSeconds = (value, language) => (value < 60 || value % 60 !== 0
  ? formatNumber(value, language, { style: 'unit', unit: 'second', unitDisplay: 'long' })
  : formatNumber(value / 60, language, { style: 'unit', unit: 'minute', unitDisplay: 'long' }));

/** When an alarm rings, in words. */
export function describeRepeat(alarm, now, language, t) {
  if (alarm.repeatMask === EVERY_DAY) return t('repeat.everyDay');
  if (alarm.repeatMask !== 0) {
    return weekdayNames(language, 'short').filter((_, bit) => alarm.repeatMask & (1 << bit)).join(', ');
  }
  if (!alarm.enabled) return t('repeat.once');
  if (alarm.nextAt === null) return t('repeat.passed');
  const next = new Date(alarm.nextAt);
  if (next.toDateString() === now.toDateString()) return t('repeat.today');
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
  return next.toDateString() === tomorrow.toDateString() ? t('repeat.tomorrow') : formatDay(next, language);
}
