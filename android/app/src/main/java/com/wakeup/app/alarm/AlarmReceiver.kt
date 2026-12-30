package com.wakeup.app.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.wakeup.app.alarm.AlarmEngine.Companion.runEngine
import com.wakeup.app.sleep.BedtimeReminder

/** Alarm times from AlarmManager and the buttons of the notifications. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val occurrence = intent.data?.lastPathSegment?.toLongOrNull()
        when (intent.action) {
            CHECK -> runEngine(context) { sync() }
            SNOOZE -> if (occurrence != null) runEngine(context) { snooze(occurrence) }
            STOP -> if (occurrence != null) runEngine(context) { stop(occurrence) }
            AWAKE -> if (occurrence != null) runEngine(context) { confirmAwake(occurrence) }
            ASK_EMERGENCY -> AlarmPlaybackService.askEmergency()
            EMERGENCY -> if (occurrence != null) runEngine(context) { emergencyStop(occurrence) }
            // The user swiped the notification away. The alarm still rings, so its buttons must stay reachable.
            SHOW -> AlarmPlaybackService.showAgain()
            BEDTIME -> runEngine(context) { BedtimeReminder(context).remind() }
        }
    }

    companion object {
        const val CHECK = "com.wakeup.app.CHECK"
        const val SNOOZE = "com.wakeup.app.SNOOZE"
        const val STOP = "com.wakeup.app.STOP"
        const val AWAKE = "com.wakeup.app.AWAKE"
        const val ASK_EMERGENCY = "com.wakeup.app.ASK_EMERGENCY"
        const val EMERGENCY = "com.wakeup.app.EMERGENCY"
        const val SHOW = "com.wakeup.app.SHOW"
        const val BEDTIME = "com.wakeup.app.BEDTIME"
    }
}
