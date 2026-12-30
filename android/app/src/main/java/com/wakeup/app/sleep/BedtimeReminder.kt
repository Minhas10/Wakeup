package com.wakeup.app.sleep

import android.content.Context
import com.wakeup.app.alarm.AlarmCalculator
import com.wakeup.app.alarm.AlarmNotificationManager
import com.wakeup.app.alarm.AlarmScheduler
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.repository.AlarmRepository
import java.time.Clock

data class Bedtime(val enabled: Boolean = false, val hour: Int = 22, val minute: Int = 30, val repeatMask: Int = 127)

/** Reminds the user to go to bed. Android keeps the time, so this works with the app closed and after a restart. */
class BedtimeReminder(private val context: Context, private val clock: () -> Clock = Clock::systemDefaultZone) {
    // Readable before the first unlock after a restart, like the alarms.
    private val store = context.createDeviceProtectedStorageContext().getSharedPreferences("bedtime", Context.MODE_PRIVATE)

    fun get() = Bedtime().let {
        Bedtime(
            store.getBoolean("enabled", it.enabled), store.getInt("hour", it.hour),
            store.getInt("minute", it.minute), store.getInt("repeatMask", it.repeatMask),
        )
    }

    fun set(bedtime: Bedtime) {
        store.edit().putBoolean("enabled", bedtime.enabled).putInt("hour", bedtime.hour)
            .putInt("minute", bedtime.minute).putInt("repeatMask", bedtime.repeatMask).apply()
        schedule()
    }

    /** Runs with every check of the alarms, so also after a restart and a change of the clock. */
    fun schedule() {
        val next = nextAt()
        if (next == null) store.edit().remove("due").apply() else store.edit().putLong("due", next).apply()
        AlarmScheduler(context).setReminder(next)
    }

    fun nextAt(): Long? = get().run {
        // The same rules as for a weekly alarm. Without a day there is no reminder.
        if (repeatMask == 0) return null
        AlarmCalculator.nextTrigger(AlarmEntity(hour = hour, minute = minute, enabled = enabled, repeatMask = repeatMask), clock())?.toEpochMilli()
    }

    suspend fun remind() {
        val now = clock().millis()
        val due = store.getLong("due", 0)
        schedule()
        // Much too late, turned off, or the user sleeps already.
        if (!get().enabled || now - due !in 0..LATEST || SleepEngine.get(context).records.getOpen() != null) return
        val alarms = AlarmRepository(AppDatabase.get(context), clock)
        val alarm = alarms.getAll().mapNotNull(alarms::nextTriggerAt).minOrNull()?.takeIf { it - now < 24 * 60 * 60_000L }
        SleepNotifications(context).showBedtime(alarm?.let(AlarmNotificationManager(context)::clockText))
    }

    private companion object {
        const val LATEST = 60 * 60_000L
    }
}
