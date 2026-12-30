package com.wakeup.app.alarm

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.os.Process
import android.util.Log

/**
 * Xiaomi phones have a setting "Autostart". While it is off, the phone may not start a closed app for its alarm.
 * There is no official way to read it, so the answer can be [UNKNOWN].
 */
object Autostart {
    const val ON = "on"
    const val OFF = "off"
    const val UNKNOWN = "unknown"

    /** Xiaomi's own number for this setting. */
    private const val XIAOMI_OP = 10008

    /** The page of the phone where the user can change it. */
    fun settingsPage() = Intent("miui.intent.action.OP_AUTO_START").addCategory(Intent.CATEGORY_DEFAULT)

    /** Null on phones without this setting. */
    fun state(context: Context): String? {
        if (settingsPage().resolveActivity(context.packageManager) == null) return null
        return try {
            val check = AppOpsManager::class.java
                .getMethod("checkOpNoThrow", Int::class.javaPrimitiveType, Int::class.javaPrimitiveType, String::class.java)
            val ops = context.getSystemService(AppOpsManager::class.java)
            stateOf(check.invoke(ops, XIAOMI_OP, Process.myUid(), context.packageName) as Int)
        } catch (error: ReflectiveOperationException) {
            Log.w("Autostart", "Cannot read the setting", error)
            UNKNOWN
        }
    }

    fun stateOf(mode: Int) = when (mode) {
        AppOpsManager.MODE_ALLOWED -> ON
        AppOpsManager.MODE_IGNORED, AppOpsManager.MODE_ERRORED -> OFF
        else -> UNKNOWN
    }
}
