package com.wakeup.app.alarm

import android.app.Application
import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationManager
import android.content.Intent
import android.os.Looper
import android.os.PowerManager
import android.os.UserManager
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.repository.AlarmRepository
import java.time.Duration
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.Shadows.shadowOf

@RunWith(AndroidJUnit4::class)
class AlarmPlaybackServiceTest {
    private val app: Application = ApplicationProvider.getApplicationContext()
    private val user = shadowOf(app.getSystemService(UserManager::class.java))

    /** All tests use the one engine of the app, so no alarm may be left over. */
    @After fun deleteAlarms() = runBlocking {
        val db = AppDatabase.get(app)
        AlarmEngine.get(app).change { for (alarm in db.alarms().getAll()) AlarmRepository(db).delete(alarm.id) }
    }

    private fun ringingNotification() = app.getSystemService(NotificationManager::class.java).activeNotifications
        .single { it.id == AlarmNotificationManager.RINGING_ID }.notification

    private fun shownText() = ringingNotification().extras.getCharSequence(Notification.EXTRA_TEXT).toString()

    /** An alarm that began before the first unlock must come to the screen when the phone is unlocked. */
    @Test fun unlockingShowsTheRingingAlarmAgain() {
        user.setUserUnlocked(false)
        runBlocking {
            val due = System.currentTimeMillis() - 1_000
            AppDatabase.get(app).alarms().insert(AlarmEntity(hour = 7, minute = 0, label = "Work", armedFor = due))
            AlarmEngine.get(app).sync()
        }
        val service = Robolectric.buildService(AlarmPlaybackService::class.java).create().startCommand(0, 1)
        assertNull("the app cannot open yet", ringingNotification().fullScreenIntent)
        assertTrue("it says where the buttons are", "arrow" in shownText())

        user.setUserUnlocked(true)
        app.sendBroadcast(Intent(Intent.ACTION_USER_PRESENT))
        shadowOf(Looper.getMainLooper()).idle()
        assertNotNull(ringingNotification().fullScreenIntent)
        assertFalse("arrow" in shownText())
        service.destroy()
    }

    /** The banner would cover the top of the ringing page. */
    @Test fun theBannerIsShownOnlyWhileThePageIsNotVisible() {
        ringWithMission()
        AlarmPlaybackService.pageOpen = true
        val service = Robolectric.buildService(AlarmPlaybackService::class.java).create().startCommand(0, 1)
        fun banner() = ringingNotification().run { (channelId == AlarmNotificationManager.RINGING) to (fullScreenIntent != null) }
        assertEquals("page visible", false to false, banner())
        assertTrue("the buttons are still in the list", ringingNotification().actions.isNotEmpty())

        val power = shadowOf(app.getSystemService(PowerManager::class.java))
        power.turnScreenOn(false)
        AlarmPlaybackService.pageOpen = false
        assertEquals("only the screen was turned off", false to false, banner())
        AlarmPlaybackService.pageOpen = true
        power.turnScreenOn(true)

        AlarmPlaybackService.pageOpen = false
        assertEquals("another app is open", true to true, banner())
        AlarmPlaybackService.pageOpen = true
        shadowOf(app.getSystemService(KeyguardManager::class.java)).setKeyguardLocked(true)
        AlarmPlaybackService.pageOpen = false
        assertEquals("a locked phone is not asked twice", true to false, banner())
        service.destroy()
    }

    private fun ringWithMission() {
        runBlocking {
            val alarm = AlarmEntity(hour = 7, minute = 0, repeatMask = 127, armedFor = System.currentTimeMillis() - 1_000)
            val id = AppDatabase.get(app).alarms().insert(alarm)
            AppDatabase.get(app).missions()
                .insertAll(listOf(AlarmMissionEntity(alarmId = id, missionType = "math", sortOrder = 0, configJson = "{}")))
            AlarmEngine.get(app).sync()
        }
    }

    @Test fun theEmergencyButtonNeedsTimeAndGoesAwayAgain() {
        ringWithMission()
        val service = Robolectric.buildService(AlarmPlaybackService::class.java).create().startCommand(0, 1)
        val main = shadowOf(Looper.getMainLooper())
        main.idle()
        fun buttons() = ringingNotification().actions.orEmpty().map { it.title.toString() }
        assertEquals(listOf("Emergency stop"), buttons())
        AlarmPlaybackService.askEmergency()
        main.idleFor(Duration.ofSeconds(9))
        assertTrue("nothing can be pressed yet", buttons().isEmpty())
        AlarmPlaybackService.askEmergency()
        main.idleFor(Duration.ofSeconds(2))
        assertEquals(listOf("Stop without missions"), buttons())
        main.idleFor(Duration.ofSeconds(30))
        assertEquals(listOf("Emergency stop"), buttons())
        service.destroy()
    }
}
