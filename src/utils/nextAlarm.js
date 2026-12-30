/**
 * Browser-preview twin of AlarmCalculator.kt. On Android the Kotlin result is used.
 * Both pass tests/fixtures/next-alarm-cases.json.
 */
function momentAt(year, month, day, hour, minute) {
  const moment = new Date(year, month, day, hour, minute);
  if (moment.getHours() === hour && moment.getMinutes() === minute) return moment;
  // The clock skipped this time. Walk back to the first minute after the jump.
  const offset = moment.getTimezoneOffset();
  let time = moment.getTime();
  while (new Date(time - 60_000).getTimezoneOffset() === offset) time -= 60_000;
  return new Date(time);
}

const pad = (number) => String(number).padStart(2, '0');

export function oneShotDate(hour, minute, now) {
  const ahead = momentAt(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute) > now;
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (ahead ? 0 : 1), 12);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function nextTrigger({ enabled = true, hour, minute, repeatMask, oneShotDate: date }, now) {
  if (!enabled) return null;
  if (repeatMask === 0) {
    if (!date) return null;
    const [year, month, day] = date.split('-').map(Number);
    const moment = momentAt(year, month - 1, day, hour, minute);
    return moment > now ? moment : null;
  }
  for (let add = 0; add <= 7; add += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, 12);
    const bit = (day.getDay() + 6) % 7; // Monday is bit 0
    if (repeatMask & (1 << bit)) {
      const moment = momentAt(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
      if (moment > now) return moment;
    }
  }
  return null;
}
