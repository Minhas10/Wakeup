package com.wakeup.app.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.wakeup.app.alarm.AlarmEngine.Companion.runEngine

/** Sets all alarms again after an app update. */
class PackageUpdateReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) runEngine(context) { sync(mayRing = false) }
    }
}
