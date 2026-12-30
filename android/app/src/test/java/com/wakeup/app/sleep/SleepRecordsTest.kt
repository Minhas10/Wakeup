package com.wakeup.app.sleep

import android.app.Application
import android.app.Notification
import android.app.NotificationManager
import android.Manifest
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.alarm.ActiveAlarm
import com.wakeup.app.alarm.AlarmState
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.SleepEventEntity
import com.wakeup.app.data.entity.SleepSessionEntity
import java.time.Clock
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf

private const val MINUTE = 60_000L
private const val START = 1_800_000_000_000L

@RunWith(AndroidJUnit4::class)
class SleepRecordsTest {
    private val app: Application = ApplicationProvider.getApplicationContext()
    private val db = Room.inMemoryDatabaseBuilder(app, AppDatabase::class.java).allowMainThreadQueries().build()
    private val records = SleepRepository(db)

    @After fun close() = db.close()

    private suspend fun start() = records.start(SleepSessionEntity.MOVEMENT, false, START)

    @Test fun thereIsOnlyOneOpenSession() = runBlocking {
        val first = start()
        assertEquals(first.id, records.start(SleepSessionEntity.MOVEMENT, true, START + MINUTE).id)
        assertEquals(emptyList<SleepSessionEntity>(), records.getFinished(10))
    }

    @Test fun aNightIsSavedMinuteByMinuteAndEstimated() = runBlocking {
        val id = start().id
        for (minute in 1..420) records.minute(id, if (minute < 12) 30 else if (minute % 30 == 0) 6 else 0, START + minute * MINUTE)
        records.snored(id, SnoreEpisodes.Episode(START + 100 * MINUTE, START + 103 * MINUTE, 0.7f))
        val done = records.finish(id, START + 420 * MINUTE)!!
        assertEquals(START + 420 * MINUTE, done.endedAt)
        assertTrue("${done.sleepLatencyMs}", done.sleepLatencyMs!! / MINUTE in 11..13)
        assertTrue("${done.sleepScore}", done.sleepScore!! > 90)
        assertEquals(done, records.getFinished(10).single())
        assertEquals(1, records.getEvents(id).count { it.eventType == SleepEventEntity.SNORE })
        assertNull(records.getOpen())
        assertEquals("a second end changes nothing", done, records.finish(id, START + 500 * MINUTE))
        records.delete(id)
        assertTrue(records.getEvents(id).isEmpty())
        try {
            records.get(id)
            fail()
        } catch (_: SleepNotFoundException) {
        }
    }

    @Test fun aCrashLeavesAGapAndNoInventedSleep() = runBlocking {
        val id = start().id
        for (minute in 1..60) records.minute(id, 2, START + minute * MINUTE)
        // The app was dead for five hours. The first minute after it belongs to the gap.
        records.minute(id, 0, START + 360 * MINUTE)
        val gap = records.getEvents(id).single { it.eventType == SleepEventEntity.GAP }
        assertEquals(START + 60 * MINUTE to 300 * MINUTE, gap.occurredAt to gap.durationMs)
        assertNull(records.finish(id, START + 361 * MINUTE)!!.estimatedSleepMs)
    }

    @Test fun aVeryShortSessionIsNotKept() = runBlocking {
        assertNull(records.finish(start().id, START + 5 * MINUTE))
        assertNull(records.getOpen())
        assertTrue(records.getFinished(10).isEmpty())
    }

    @Test fun withoutASensorOnlyTheTimeIsKnown() = runBlocking {
        val session = records.start(SleepSessionEntity.TIME, false, START)
        val done = records.finish(session.id, START + 2 * MINUTE + 10 * MINUTE)!!
        assertEquals(listOf(null, null, null, null), done.run { listOf(estimatedSleepMs, sleepLatencyMs, awakeDurationMs, sleepScore) })
    }

    @Test fun onlyAStoppedAlarmAfterAnHourEndsTheNight() = runBlocking {
        val real = AppDatabase.get(app)
        val sleep = SleepRepository(real)
        suspend fun ring(sinceMinutes: Long, outcome: String): Boolean {
            val now = System.currentTimeMillis()
            val session = sleep.start(SleepSessionEntity.MOVEMENT, false, now - sinceMinutes * MINUTE)
            val row = com.wakeup.app.data.entity.AlarmOccurrenceEntity(alarmId = null, scheduledAt = now, outcome = outcome, createdAt = now, label = "")
            val id = real.occurrences().insert(row)
            val ringing = AlarmState(ActiveAlarm(row.copy(id = id), AlarmEntity(hour = 7, minute = 0)))
            SleepEngine.onAlarmChange(app, ringing, AlarmState())
            var left = 40
            while (sleep.getOpen() != null && left-- > 0) Thread.sleep(25)
            val ended = sleep.getOpen() == null
            sleep.delete(session.id)
            return ended
        }
        assertTrue("stopped", ring(400, "stopped"))
        assertTrue("emergency", ring(400, "emergency"))
        assertTrue("the wake-up check is after the night", ring(400, "checking"))
        assertTrue("nobody woke up", !ring(400, "timedOut"))
        assertTrue("too soon after going to bed", !ring(20, "stopped"))
    }

    @Test fun theReminderComesOnTheRightDaysAndNotWhileSleeping() = runBlocking {
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        val zone = ZoneId.of("Asia/Dhaka")
        var now = Instant.parse("2026-12-25T15:00:00Z") // Friday 21:00 in Dhaka
        val reminder = BedtimeReminder(app) { Clock.fixed(now, zone) }
        val manager = app.getSystemService(NotificationManager::class.java)
        assertNull("off at first", reminder.nextAt())
        reminder.set(Bedtime(enabled = true, hour = 22, minute = 30, repeatMask = 0b0101111)) // not on Friday and Sunday
        assertEquals("Saturday", Instant.parse("2026-12-26T16:30:00Z").toEpochMilli(), reminder.nextAt())
        now = Instant.parse("2026-12-26T16:30:05Z")
        reminder.remind()
        val shown = manager.activeNotifications.single { it.id == SleepNotifications.BEDTIME_ID }.notification
        assertEquals("Time for bed", shown.extras.getCharSequence(Notification.EXTRA_TITLE).toString())
        assertEquals("Monday", Instant.parse("2026-12-28T16:30:00Z").toEpochMilli(), reminder.nextAt())
        manager.cancelAll()

        val sleep = SleepRepository(AppDatabase.get(app))
        val session = sleep.start(SleepSessionEntity.MOVEMENT, false, START)
        now = Instant.parse("2026-12-28T16:30:05Z")
        reminder.remind()
        assertTrue("sleeps already", manager.activeNotifications.isEmpty())
        sleep.delete(session.id)
        now = Instant.parse("2026-12-29T20:00:00Z")
        reminder.remind()
        assertTrue("hours too late", manager.activeNotifications.isEmpty())
        reminder.set(Bedtime(enabled = false))
        assertNull(reminder.nextAt())
        assertNotNull(session)
    }
}
