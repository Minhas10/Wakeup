package com.wakeup.app.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.PendingIntentCompat
import com.wakeup.app.MainActivity

/** Gives ringing times to Android. Every alarm has its own fixed address, so a new time replaces the old one. */
class AlarmScheduler(private val context: Context) {
    private val manager = context.getSystemService(AlarmManager::class.java)

    /** False only on Android 12 when the user removed the permission. Checked before every scheduling. */
    fun canBeExact() = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()

    fun apply(plan: AlarmPlan, mayRing: Boolean) {
        // Android allows 500 alarms per app. Each ring runs this again, so later alarms always get their turn.
        val armed = plan.alarms.filter { it.armedFor != null }.sortedBy { it.armedFor }.take(MAX_ARMED)
        for (alarm in armed) setClock(alarm.armedFor!!, broadcast(alarmAddress(alarm.id))!!)
        for (alarm in plan.alarms - armed.toSet()) cancelAlarm(alarm.id)
        applySessions(plan, mayRing)
    }

    fun cancelAlarm(id: Long) = cancel(alarmAddress(id))

    /** The bedtime reminder. Null removes it. */
    fun setReminder(at: Long?) {
        if (at == null) cancel(BEDTIME, AlarmReceiver.BEDTIME) else setQuiet(at, broadcast(BEDTIME, action = AlarmReceiver.BEDTIME)!!)
    }

    private fun applySessions(plan: AlarmPlan, mayRing: Boolean) {
        val now = System.currentTimeMillis()
        val next = (plan.snoozed + plan.checking).mapNotNull { it.wakeAt }.minOrNull()
        when {
            // Only an alarm broadcast may start the sound after a restart, so ask for one at once.
            plan.ringing.isNotEmpty() && !mayRing -> setClock(now + 1_000, broadcast(SESSION)!!)
            // While ringing, look again soon. If the app crashed, this starts the sound again.
            plan.ringing.isNotEmpty() -> setQuiet(minOf(now + CHECK_AGAIN, next ?: Long.MAX_VALUE), broadcast(SESSION)!!)
            next != null -> setClock(next, broadcast(SESSION)!!)
            else -> cancel(SESSION)
        }
    }

    /** Exact, works in Doze, and shows the alarm icon in the status bar. */
    private fun setClock(at: Long, intent: PendingIntent) = exactly(at, intent) {
        manager.setAlarmClock(AlarmManager.AlarmClockInfo(at, openApp(context)), intent)
    }

    private fun setQuiet(at: Long, intent: PendingIntent) = exactly(at, intent) {
        manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
    }

    /** Without the permission a late alarm is still better than none. The app shows a warning. */
    private fun exactly(at: Long, intent: PendingIntent, set: () -> Unit) {
        try {
            if (canBeExact()) return set()
        } catch (error: SecurityException) {
            Log.w("AlarmScheduler", "The exact alarm permission was just removed", error)
        }
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
    }

    private fun cancel(address: Uri, action: String = AlarmReceiver.CHECK) {
        val intent = broadcast(address, PendingIntent.FLAG_NO_CREATE, action) ?: return
        manager.cancel(intent)
        intent.cancel()
    }

    private fun broadcast(address: Uri, flags: Int = PendingIntent.FLAG_UPDATE_CURRENT, action: String = AlarmReceiver.CHECK): PendingIntent? =
        PendingIntentCompat.getBroadcast(
            context,
            0,
            Intent(context, AlarmReceiver::class.java).setAction(action).setData(address),
            flags,
            false,
        )

    companion object {
        private const val MAX_ARMED = 100
        private const val CHECK_AGAIN = 15_000L
        private val SESSION: Uri = Uri.parse("wakeup://session")
        private val BEDTIME: Uri = Uri.parse("wakeup://bedtime")

        fun alarmAddress(id: Long): Uri = Uri.parse("wakeup://alarm/$id")

        fun openApp(context: Context): PendingIntent = PendingIntentCompat.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT,
            false,
        )!!
    }
}
