package com.wakeup.app.alarm

import com.wakeup.app.data.entity.AlarmEntity
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

/** Pure date and time rules. src/utils/nextAlarm.js follows the same shared test cases. */
object AlarmCalculator {
    /** Next moment this alarm should ring, strictly after now, or null if there is none. */
    fun nextTrigger(alarm: AlarmEntity, clock: Clock): Instant? {
        if (!alarm.enabled) return null
        val now = clock.instant()
        val time = LocalTime.of(alarm.hour, alarm.minute)
        if (alarm.repeatMask == 0) {
            val date = alarm.oneShotDate?.let(LocalDate::parse) ?: return null
            return instantAt(date, time, clock.zone).takeIf { it > now }
        }
        val today = LocalDate.now(clock)
        return (0L..7L).asSequence()
            .map(today::plusDays)
            .filter { alarm.repeatMask and (1 shl (it.dayOfWeek.value - 1)) != 0 }
            .map { instantAt(it, time, clock.zone) }
            .firstOrNull { it > now }
    }

    /** Today if the time is still ahead, otherwise tomorrow. */
    fun oneShotDate(hour: Int, minute: Int, clock: Clock): LocalDate {
        val today = LocalDate.now(clock)
        val stillAhead = instantAt(today, LocalTime.of(hour, minute), clock.zone) > clock.instant()
        return if (stillAhead) today else today.plusDays(1)
    }

    /**
     * A time skipped by a clock change rings at the first moment after the gap.
     * A time that happens twice uses the first one.
     */
    private fun instantAt(date: LocalDate, time: LocalTime, zone: ZoneId): Instant {
        val local = date.atTime(time)
        val change = zone.rules.getTransition(local)
        return if (change != null && change.isGap) change.instant else local.atZone(zone).toInstant()
    }
}
