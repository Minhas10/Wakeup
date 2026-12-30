package com.wakeup.app.alarm

import android.app.AppOpsManager
import android.app.Application
import android.content.ComponentName
import android.content.IntentFilter
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf

@RunWith(AndroidJUnit4::class)
class AutostartTest {
    private val app: Application = ApplicationProvider.getApplicationContext()

    @Test fun phonesWithoutThisSettingSayNothing() = assertNull(Autostart.state(app))

    @Test fun phonesWithThisSettingAlwaysAnswer() {
        val page = ComponentName("com.miui.securitycenter", "Autostart")
        shadowOf(app.packageManager).run {
            addActivityIfNotPresent(page)
            addIntentFilterForActivity(page, IntentFilter(Autostart.settingsPage().action).apply { addCategory("android.intent.category.DEFAULT") })
        }
        assertNotNull(Autostart.state(app))
    }

    @Test fun onlyAClearNoIsOff() {
        assertEquals(Autostart.ON, Autostart.stateOf(AppOpsManager.MODE_ALLOWED))
        assertEquals(Autostart.OFF, Autostart.stateOf(AppOpsManager.MODE_IGNORED))
        assertEquals(Autostart.OFF, Autostart.stateOf(AppOpsManager.MODE_ERRORED))
        assertEquals(Autostart.UNKNOWN, Autostart.stateOf(AppOpsManager.MODE_DEFAULT))
    }
}
