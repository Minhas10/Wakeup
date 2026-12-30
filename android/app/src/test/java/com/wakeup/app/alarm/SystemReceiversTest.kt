package com.wakeup.app.alarm

import android.app.Application
import android.content.Intent
import android.content.pm.PackageManager
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** The manifest must connect each system event, also before the first unlock. */
@RunWith(AndroidJUnit4::class)
class SystemReceiversTest {
    private val app: Application = ApplicationProvider.getApplicationContext()

    @Test fun everyEventHasItsReceiver() {
        val expected = mapOf(
            Intent.ACTION_BOOT_COMPLETED to BootReceiver::class,
            Intent.ACTION_LOCKED_BOOT_COMPLETED to BootReceiver::class,
            Intent.ACTION_TIME_CHANGED to TimeChangeReceiver::class,
            Intent.ACTION_TIMEZONE_CHANGED to TimeChangeReceiver::class,
            "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED" to TimeChangeReceiver::class,
            Intent.ACTION_MY_PACKAGE_REPLACED to PackageUpdateReceiver::class,
        )
        for ((action, receiver) in expected) {
            val found = app.packageManager.queryBroadcastReceivers(Intent(action).setPackage(app.packageName), 0)
            assertEquals(action, listOf(receiver.java.name), found.map { it.activityInfo.name })
        }
    }

    @Test fun alarmPartsWorkBeforeTheFirstUnlock() {
        val info = app.packageManager.getPackageInfo(
            app.packageName,
            PackageManager.GET_RECEIVERS or PackageManager.GET_SERVICES or PackageManager.MATCH_DIRECT_BOOT_UNAWARE,
        )
        val parts = (info.receivers!!.toList() + info.services!!.toList()).filter { it.name.startsWith("com.wakeup.app.alarm") }
        assertEquals(5, parts.size)
        for (part in parts) assertTrue(part.name, part.directBootAware && !part.exported)
    }
}
