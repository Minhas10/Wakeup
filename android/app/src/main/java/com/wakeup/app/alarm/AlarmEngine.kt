package com.wakeup.app.alarm

import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.core.os.UserManagerCompat
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.sleep.BedtimeReminder
import com.wakeup.app.sleep.SleepEngine
import java.time.Clock
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

data class AlarmState(
    val ringing: ActiveAlarm? = null,
    val snoozed: List<ActiveAlarm> = emptyList(),
    /** Waiting for the wake-up check or its answer. */
    val checking: List<ActiveAlarm> = emptyList(),
)

/**
 * The centre of the alarm system. Every event (alarm time, restart, clock change, app start, button) ends in
 * [sync], which makes AlarmManager, sound and notifications match the database. This is also the recovery.
 */
class AlarmEngine(
    private val context: Context,
    db: AppDatabase,
    clock: () -> Clock = Clock::systemDefaultZone,
    /** Gets the state before and after every change. */
    private val changed: (AlarmState, AlarmState) -> Unit = { _, _ -> },
) {
    private val sessions = AlarmOccurrenceManager(db, clock)
    private val notifications = AlarmNotificationManager(context)
    private val lock = Mutex()
    private val _state = MutableStateFlow(AlarmState())

    val scheduler = AlarmScheduler(context)
    val state: StateFlow<AlarmState> = _state.asStateFlow()

    suspend fun snooze(id: Long) = change { sessions.snooze(id, UserManagerCompat.isUserUnlocked(context)) }
    suspend fun stop(id: Long) = change { sessions.stop(id, UserManagerCompat.isUserUnlocked(context)) }
    suspend fun emergencyStop(id: Long) = change { sessions.emergencyStop(id) }
    suspend fun confirmAwake(id: Long) = change { sessions.confirmAwake(id) }
    suspend fun startMission(id: Long, missionId: Long) = change { sessions.startMission(id, missionId) }
    suspend fun completeMission(id: Long, missionId: Long, attempts: Int, score: Int, replaced: Boolean, snooze: Boolean = false) =
        change { sessions.completeMission(id, missionId, attempts, score, replaced, snooze) }
    suspend fun startTest(alarmId: Long) = change { sessions.startTest(alarmId) }

    /** [mayRing] is false after a restart: Android does not let those broadcasts start alarm sound. */
    suspend fun sync(mayRing: Boolean = true) {
        change(mayRing) {}
        BedtimeReminder(context).schedule()
    }

    /** Runs a database change and then brings the phone in line with it. Changes run one after another. */
    suspend fun <T> change(mayRing: Boolean = true, action: suspend () -> T): T = lock.withLock {
        val result = action()
        val plan = sessions.settle()
        scheduler.apply(plan, mayRing)
        val before = _state.value
        _state.value = AlarmState(plan.ringing.firstOrNull(), plan.snoozed, plan.checking)
        changed(before, _state.value)
        notifications.showSnoozed(plan.snoozed)
        notifications.showChecks(plan.checking)
        plan.unanswered.forEach(notifications::showUnanswered)
        if (plan.ringing.isEmpty()) notifications.cancelRinging() else if (mayRing) startSound(plan.ringing.first())
        result
    }

    private fun startSound(alarm: ActiveAlarm) {
        if (AlarmPlaybackService.running) return
        try {
            ContextCompat.startForegroundService(context, Intent(context, AlarmPlaybackService::class.java))
        } catch (error: IllegalStateException) {
            // Possible on Android 12+ when the exact alarm permission is missing.
            Log.e("AlarmEngine", "Android refused the sound service, using a notification", error)
            notifications.showFallback(alarm)
        }
    }

    companion object {
        private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

        // Holds only the application context.
        @SuppressLint("StaticFieldLeak")
        @Volatile private var instance: AlarmEngine? = null

        fun get(context: Context): AlarmEngine = instance ?: synchronized(this) {
            instance ?: context.applicationContext.let { app ->
                AlarmEngine(app, AppDatabase.get(app)) { before, now -> SleepEngine.onAlarmChange(app, before, now) }
            }.also { instance = it }
        }

        /** Keeps a broadcast (and the phone) awake until the work is done. */
        fun BroadcastReceiver.runEngine(context: Context, work: suspend AlarmEngine.() -> Unit) {
            val pending = goAsync()
            scope.launch {
                try {
                    get(context).work()
                } catch (error: Exception) {
                    Log.e("AlarmEngine", "Handling a broadcast failed", error)
                } finally {
                    pending.finish()
                }
            }
        }
    }
}
