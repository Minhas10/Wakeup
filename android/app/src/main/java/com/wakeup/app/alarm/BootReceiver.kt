package com.wakeup.app.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.wakeup.app.alarm.AlarmEngine.Companion.runEngine

/** Android forgets all alarms when it restarts. This runs before the first unlock and again after it. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action in ACTIONS) runEngine(context) { sync(mayRing = false) }
    }

    private companion object {
        val ACTIONS = setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_LOCKED_BOOT_COMPLETED)
    }
}
