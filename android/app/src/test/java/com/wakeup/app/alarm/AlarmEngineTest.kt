package com.wakeup.app.alarm

import android.app.AlarmManager
import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.UserManager
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.entity.AlarmOccurrenceEntity
import com.wakeup.app.data.entity.MissionAttemptEntity
import com.wakeup.app.data.repository.AlarmRepository
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

@RunWith(AndroidJUnit4::class)
class AlarmEngineTest {
    private val app: Application = ApplicationProvider.getApplicationContext()
    private val db = AppDatabase.open(app)
    private val android = shadowOf(app.getSystemService(AlarmManager::class.java))
    private val shown = app.getSystemService(NotificationManager::class.java)

    /** Monday 5 January 2026, 06:00 in Dhaka. */
    private var clock = Clock.fixed(Instant.parse("2026-01-05T00:00:00Z"), ZoneId.of("Asia/Dhaka"))
    private var engine = AlarmEngine(app, db, { clock })
    private val alarms = AlarmRepository(db) { clock }

    /** The test tool starts without the exact alarm permission; a real phone starts with it. */
    @Before fun allowExactAlarms() = ShadowAlarmManager.setCanScheduleExactAlarms(true)

    @After fun close() = db.close()

    private fun at(time: String, zone: ZoneId = clock.zone) {
        clock = Clock.fixed(Instant.parse(time), zone)
    }

    private fun later(minutes: Long) {
        clock = Clock.offset(clock, Duration.ofMinutes(minutes))
    }

    private fun save(alarm: AlarmEntity) = runBlocking { engine.change { alarms.create(alarm) } }
    private fun sync(mayRing: Boolean = true) = runBlocking { engine.sync(mayRing) }
    private fun history() = runBlocking { db.occurrences().getHistory(100) }
    private fun reload(id: Long) = runBlocking { alarms.get(id) }

    /** Address and time of everything Android will wake us for. */
    private fun scheduled() = android.scheduledAlarms.associate {
        shadowOf(it.operation).savedIntent.data.toString() to it.triggerAtMs
    }

    private fun soundStarted() = generateSequence { shadowOf(app).nextStartedService }
        .any { it.component?.className == AlarmPlaybackService::class.java.name }

    private val daily = AlarmEntity(hour = 7, minute = 0, label = "Work", repeatMask = 127)
    private val sevenToday = Instant.parse("2026-01-05T01:00:00Z").toEpochMilli()
    private val day = Duration.ofDays(1).toMillis()

    @Test fun savingGivesTheTimeToAndroidAsAClockAlarm() {
        val alarm = save(daily)
        assertEquals(mapOf("wakeup://alarm/${alarm.id}" to sevenToday), scheduled())
        assertEquals(sevenToday, android.scheduledAlarms.single().alarmClockInfo?.triggerTime)
    }

    @Test fun changingKeepsOneAlarmAndTurningOffRemovesIt() {
        val alarm = save(daily)
        runBlocking { engine.change { alarms.update(alarm.id) { it.copy(hour = 8) } } }
        assertEquals(mapOf("wakeup://alarm/${alarm.id}" to sevenToday + 3_600_000), scheduled())
        runBlocking { engine.change { alarms.update(alarm.id) { it.copy(enabled = false) } } }
        assertTrue(scheduled().isEmpty())
    }

    @Test fun dueAlarmRingsAndTheNextDayIsScheduled() {
        val alarm = save(daily)
        at("2026-01-05T01:00:00Z")
        sync()
        assertEquals("Work", engine.state.value.ringing?.occurrence?.label)
        assertTrue(soundStarted())
        assertEquals(sevenToday + day, scheduled()["wakeup://alarm/${alarm.id}"])
        assertTrue("a second look is planned in case of a crash", "wakeup://session" in scheduled())
    }

    @Test fun repeatedBroadcastsNeverMakeASecondSession() {
        save(daily)
        at("2026-01-05T01:00:00Z")
        repeat(3) { sync() }
        val first = engine.state.value.ringing!!.occurrence
        runBlocking { engine.stop(first.id) }
        repeat(3) { sync() }
        assertNull(engine.state.value.ringing)
        assertEquals(1, history().size)
    }

    @Test fun aSmallClockCorrectionDoesNotRingTwice() {
        save(daily)
        at("2026-01-05T01:00:00Z")
        sync()
        runBlocking { engine.stop(engine.state.value.ringing!!.occurrence.id) }
        at("2026-01-05T00:59:58Z")
        sync()
        at("2026-01-05T01:00:00Z")
        sync()
        assertNull(engine.state.value.ringing)
        assertEquals(1, history().size)
        assertEquals(sevenToday + day, scheduled().values.single())
    }

    @Test fun aClockSetBackRingsAgainAtTheAlarmTime() {
        save(daily)
        at("2026-01-05T01:00:00Z")
        sync()
        runBlocking { engine.stop(engine.state.value.ringing!!.occurrence.id) }
        at("2026-01-05T00:30:00Z")
        sync()
        at("2026-01-05T01:00:00Z")
        sync()
        assertNotNull(engine.state.value.ringing)
    }

    @Test fun oneTimeAlarmTurnsOffWhenItRings() {
        val alarm = save(daily.copy(repeatMask = 0))
        at("2026-01-05T01:00:00Z")
        sync()
        assertNotNull(engine.state.value.ringing)
        assertFalse(reload(alarm.id).enabled)
        assertEquals(setOf("wakeup://session"), scheduled().keys)
    }

    @Test fun snoozeRingsAgainUntilTheLimit() {
        save(daily.copy(snoozeMinutes = 5, snoozeLimit = 2))
        at("2026-01-05T01:00:00Z")
        sync()
        val id = engine.state.value.ringing!!.occurrence.id
        for (left in listOf(1, 0)) {
            later(1)
            runBlocking { engine.snooze(id) }
            assertNull(engine.state.value.ringing)
            assertEquals(1, engine.state.value.snoozed.size)
            assertEquals(clock.millis() + 5 * 60_000, scheduled()["wakeup://session"])
            later(5)
            sync()
            assertEquals(left, engine.state.value.ringing!!.snoozesLeft)
        }
        runBlocking { engine.snooze(id) }
        assertNotNull("no snooze is left", engine.state.value.ringing)
        later(1)
        runBlocking { engine.stop(id) }
        val row = history().single()
        assertEquals(AlarmOccurrenceEntity.STOPPED, row.outcome)
        assertEquals(2, row.snoozeCount)
        assertEquals(3 * 60_000L, row.ringingDurationMs)
        assertFalse("wakeup://session" in scheduled())
    }

    @Test fun buttonsOfAnEndedAlarmDoNothing() {
        save(daily)
        at("2026-01-05T01:00:00Z")
        sync()
        val id = engine.state.value.ringing!!.occurrence.id
        runBlocking { engine.stop(id) }
        val before = history()
        runBlocking { engine.snooze(id); engine.stop(id); engine.stop(999) }
        assertEquals(before, history())
        assertEquals(AlarmState(), engine.state.value)
    }

    @Test fun unansweredAlarmStopsByItselfAndIsReported() {
        save(daily.copy(autoDismissMinutes = 10))
        at("2026-01-05T01:00:00Z")
        sync()
        later(9)
        sync()
        assertNotNull(engine.state.value.ringing)
        later(1)
        sync()
        assertNull(engine.state.value.ringing)
        assertEquals(AlarmOccurrenceEntity.TIMED_OUT, history().single().outcome)
        assertEquals(1, shown.activeNotifications.size)
    }

    @Test fun twoAlarmsAtTheSameTimeRingOneAfterTheOther() {
        save(daily)
        save(daily.copy(label = "Second"))
        at("2026-01-05T01:00:00Z")
        sync()
        val first = engine.state.value.ringing!!.occurrence
        runBlocking { engine.stop(first.id) }
        val second = engine.state.value.ringing!!.occurrence
        assertEquals(setOf("Work", "Second"), setOf(first.label, second.label))
        runBlocking { engine.stop(second.id) }
        assertNull(engine.state.value.ringing)
    }

    @Test fun afterARestartAlarmsAreScheduledAgain() {
        val alarm = save(daily)
        for (old in android.scheduledAlarms.toList()) app.getSystemService(AlarmManager::class.java).cancel(old.operation!!)
        engine = AlarmEngine(app, db, { clock })
        sync(mayRing = false)
        assertEquals(mapOf("wakeup://alarm/${alarm.id}" to sevenToday), scheduled())
    }

    @Test fun afterARestartALateAlarmRingsThroughAnAlarmBroadcast() {
        save(daily)
        at("2026-01-05T01:05:00Z")
        engine = AlarmEngine(app, db, { clock })
        sync(mayRing = false)
        assertFalse("Android forbids starting sound from a restart broadcast", soundStarted())
        assertTrue("wakeup://session" in scheduled())
        sync()
        assertTrue(soundStarted())
    }

    @Test fun aLongOutageReportsOneMissedAlarm() {
        save(daily)
        at("2026-01-08T00:00:00Z")
        sync(mayRing = false)
        assertNull(engine.state.value.ringing)
        assertEquals(listOf(AlarmOccurrenceEntity.MISSED), history().map { it.outcome })
        assertEquals(Instant.parse("2026-01-08T01:00:00Z").toEpochMilli(), scheduled().values.single())
    }

    @Test fun ringingContinuesAfterACrash() {
        save(daily)
        at("2026-01-05T01:00:00Z")
        sync()
        val id = engine.state.value.ringing!!.occurrence.id
        soundStarted()
        engine = AlarmEngine(app, db, { clock })
        sync()
        assertEquals(id, engine.state.value.ringing?.occurrence?.id)
        assertTrue(soundStarted())
    }

    @Test fun aNewTimeZoneMovesTheAlarmWithoutAMissedReport() {
        save(daily)
        at("2026-01-05T00:30:00Z", ZoneId.of("Asia/Tokyo")) // 09:30 there, so today's 07:00 is over
        sync(mayRing = false)
        assertEquals(Instant.parse("2026-01-05T22:00:00Z").toEpochMilli(), scheduled().values.single())
        assertTrue(history().isEmpty())
    }

    @Test fun aOneTimeAlarmSkippedByATimeZoneIsReported() {
        val alarm = save(daily.copy(repeatMask = 0))
        at("2026-01-05T00:30:00Z", ZoneId.of("Asia/Tokyo"))
        sync(mayRing = false)
        assertEquals(AlarmOccurrenceEntity.MISSED, history().single().outcome)
        assertFalse(reload(alarm.id).enabled)
    }

    @Test fun editingOrDeletingEndsASnooze() {
        val alarm = save(daily)
        at("2026-01-05T01:00:00Z")
        sync()
        runBlocking { engine.snooze(engine.state.value.ringing!!.occurrence.id) }
        runBlocking { engine.change { alarms.update(alarm.id) { it.copy(label = "New") } } }
        assertTrue(engine.state.value.snoozed.isEmpty())
        runBlocking {
            engine.change { alarms.delete(alarm.id); engine.scheduler.cancelAlarm(alarm.id) }
        }
        assertTrue(scheduled().isEmpty())
        val row = history().single()
        assertNull(row.alarmId)
        assertEquals("the history keeps the old name", "Work", row.label)
    }

    @Test fun aTestRingsButIsNotHistory() {
        val alarm = save(daily)
        runBlocking { engine.startTest(alarm.id); engine.startTest(alarm.id) }
        assertEquals(1, engine.state.value.snoozed.size)
        clock = Clock.offset(clock, Duration.ofSeconds(10))
        sync()
        assertTrue(engine.state.value.ringing!!.occurrence.test)
        runBlocking { engine.stop(engine.state.value.ringing!!.occurrence.id) }
        assertTrue(history().isEmpty())
        assertEquals(sevenToday, scheduled().values.single())
    }

    @Test fun moreAlarmsThanAndroidAllowsAreSafe() {
        runBlocking { engine.change { repeat(600) { alarms.create(daily.copy(hour = it % 24, minute = it % 60)) } } }
        assertTrue(scheduled().size in 1..400)
        assertEquals(runBlocking { alarms.getAll() }.minOf { it.armedFor!! }, scheduled().values.min())
    }

    @Test @Config(sdk = [31]) fun withoutTheExactPermissionTheAlarmIsStillScheduled() {
        ShadowAlarmManager.setCanScheduleExactAlarms(false)
        val alarm = save(daily)
        assertFalse(engine.scheduler.canBeExact())
        assertEquals(setOf("wakeup://alarm/${alarm.id}"), scheduled().keys)
        assertNull(android.scheduledAlarms.single().alarmClockInfo)
    }

    @Test fun aRefusedServiceFallsBackToANotificationWithSound() {
        val refusing = object : android.content.ContextWrapper(app) {
            override fun startForegroundService(service: Intent) = throw IllegalStateException("not allowed")
            override fun getApplicationContext(): Context = this
        }
        engine = AlarmEngine(refusing, db, { clock })
        save(daily)
        at("2026-01-05T01:00:00Z")
        sync()
        val note = shown.activeNotifications.single().notification
        assertEquals(AlarmNotificationManager.FALLBACK, note.channelId)
        assertNotNull(shown.getNotificationChannel(note.channelId).sound)
        assertEquals(2, note.actions.size)
        runBlocking { engine.stop(engine.state.value.ringing!!.occurrence.id) }
        assertTrue(shown.activeNotifications.isEmpty())
    }

    @Test fun notificationHasButtonsAndUsesTheAppLanguage() {
        val notes = AlarmNotificationManager(app)
        val row = AlarmOccurrenceEntity(id = 3, alarmId = 1, scheduledAt = sevenToday, outcome = "ringing", createdAt = 0, label = "Work")
        fun titles(limit: Int) = notes.ringing(ActiveAlarm(row, daily.copy(snoozeLimit = limit))).actions.map { it.title.toString() }
        assertEquals(listOf("Snooze", "Stop"), titles(3))
        assertEquals(listOf("Stop"), titles(0))
        AppLanguage.set(app, "bn")
        assertEquals(listOf("স্নুজ", "বন্ধ করুন"), titles(3))
        assertNotNull(notes.ringing(ActiveAlarm(row, daily)).fullScreenIntent)
        AppLanguage.set(app, "en")
    }

    /** Rings a daily alarm with these missions and returns it. */
    private fun ringWithMissions(vararg types: String, alarm: AlarmEntity = daily): ActiveAlarm {
        val missions = types.map { AlarmMissionEntity(alarmId = 0, missionType = it, sortOrder = 0, configJson = "{}") }
        runBlocking { engine.change { alarms.create(alarm, missions) } }
        at("2026-01-05T01:00:00Z")
        sync()
        return engine.state.value.ringing!!
    }

    private fun complete(alarm: ActiveAlarm, mission: Int, replaced: Boolean = false, snooze: Boolean = false) =
        runBlocking { engine.completeMission(alarm.occurrence.id, alarm.missions[mission].id, 6, 83, replaced, snooze) }

    private fun attempts(alarm: ActiveAlarm) = runBlocking { db.attempts().getAll(alarm.occurrence.id) }

    @Test fun theLastMissionStopsTheAlarm() {
        val alarm = ringWithMissions("math", "shake")
        runBlocking { engine.stop(alarm.occurrence.id) }
        assertNotNull("Stop does nothing while missions are open", engine.state.value.ringing)
        runBlocking { engine.startMission(alarm.occurrence.id, alarm.missions[0].id) }
        later(1)
        complete(alarm, 0)
        assertEquals(listOf("shake"), engine.state.value.ringing!!.openMissions.map { it.missionType })
        runBlocking { engine.stop(alarm.occurrence.id) }
        assertNotNull(engine.state.value.ringing)
        complete(alarm, 1, replaced = true)
        assertNull(engine.state.value.ringing)
        assertEquals(AlarmOccurrenceEntity.STOPPED, history().single().outcome)
        val (math, shake) = attempts(alarm)
        assertEquals(listOf("math", MissionAttemptEntity.COMPLETED, 6, 83), math.run { listOf(missionType, status, attempts, score) })
        assertEquals("the start time is the first opening", 60_000L, math.completedAt!! - math.startedAt)
        assertEquals(MissionAttemptEntity.REPLACED, shake.status)
    }

    @Test fun missionsCannotBeSkippedOrFinishedTwice() {
        val alarm = ringWithMissions("math", "memory", "shake")
        complete(alarm, 2)
        assertEquals("the order is fixed", 3, engine.state.value.ringing!!.openMissions.size)
        repeat(3) { complete(alarm, 0) }
        assertEquals(2, engine.state.value.ringing!!.openMissions.size)
        runBlocking { engine.completeMission(alarm.occurrence.id, 999, 1, 100, false) }
        assertEquals(1, attempts(alarm).size)
    }

    @Test fun finishedMissionsSurviveACrashButNotASnooze() {
        val alarm = ringWithMissions("math", "shake")
        val id = alarm.occurrence.id
        runBlocking { engine.snooze(id) }
        assertNotNull("Snooze does nothing before the first mission", engine.state.value.ringing)
        complete(alarm, 0)
        engine = AlarmEngine(app, db, { clock })
        sync()
        assertEquals(1, engine.state.value.ringing!!.openMissions.size)
        runBlocking { engine.snooze(id) }
        assertEquals("a new round begins", 2, engine.state.value.snoozed.single().openMissions.size)
        runBlocking { engine.stop(id) }
        assertEquals("a snooze is no way around the missions", 1, engine.state.value.snoozed.size)
        complete(alarm, 0)
        complete(alarm, 1)
        assertEquals("missions can be done during the snooze", AlarmState(), engine.state.value)
        assertEquals(sevenToday + day, scheduled().values.single())
        assertEquals("the statistics keep both rounds", listOf(0, 1, 1), attempts(alarm).map { it.round })
    }

    @Test fun oneMissionSnoozesUntilTheLimit() {
        val alarm = ringWithMissions("math", alarm = daily.copy(snoozeMinutes = 5, snoozeLimit = 2))
        for (round in 1..2) {
            runBlocking { engine.startMission(alarm.occurrence.id, alarm.missions[0].id) }
            complete(alarm, 0, snooze = true)
            val snoozed = engine.state.value.snoozed.single()
            assertEquals(round, snoozed.occurrence.snoozeCount)
            assertEquals(1, snoozed.openMissions.size)
            later(5)
            sync()
            assertFalse("the mission is needed again", engine.state.value.ringing!!.run { snoozable || stoppable })
        }
        complete(alarm, 0, snooze = true)
        assertEquals("without a snooze left the last mission stops it", AlarmState(), engine.state.value)
        assertEquals(3, attempts(alarm).size)
    }

    /** A mission done during the snooze is not lost when the alarm rings again. */
    @Test fun earlyMissionsCountForTheNextRing() {
        val alarm = ringWithMissions("math", "shake")
        complete(alarm, 0, snooze = true)
        complete(alarm, 0)
        later(5)
        sync()
        assertEquals(listOf("shake"), engine.state.value.ringing!!.openMissions.map { it.missionType })
        runBlocking { engine.snooze(alarm.occurrence.id) }
        assertEquals(2, engine.state.value.snoozed.single().openMissions.size)
    }

    @Test fun emergencyStopAlwaysWorksAndIsInTheHistory() {
        val alarm = ringWithMissions("math")
        runBlocking { engine.emergencyStop(alarm.occurrence.id) }
        assertNull(engine.state.value.ringing)
        assertEquals(AlarmOccurrenceEntity.EMERGENCY, history().single().outcome)
        runBlocking { engine.emergencyStop(alarm.occurrence.id) }
        complete(alarm, 0)
        assertEquals(1, history().size)
        assertTrue(attempts(alarm).isEmpty())
    }

    @Test fun beforeTheFirstUnlockTheStopButtonWorksWithoutMissions() {
        val alarm = ringWithMissions("math")
        val user = shadowOf(app.getSystemService(UserManager::class.java))
        user.setUserUnlocked(false)
        val note = AlarmNotificationManager(app).ringing(engine.state.value.ringing)
        assertEquals(listOf("Snooze", "Stop"), note.actions.map { it.title.toString() })
        runBlocking { engine.stop(alarm.occurrence.id) }
        user.setUserUnlocked(true)
        assertNull(engine.state.value.ringing)
    }

    @Test fun beforeTheFirstUnlockSnoozeNeedsNoMission() {
        val alarm = ringWithMissions("math")
        val user = shadowOf(app.getSystemService(UserManager::class.java))
        user.setUserUnlocked(false)
        runBlocking { engine.snooze(alarm.occurrence.id) }
        user.setUserUnlocked(true)
        assertEquals(1, engine.state.value.snoozed.size)
    }

    @Test fun aWaitingTestCanBeCancelledButARingingTestHasMissions() {
        val missions = listOf(AlarmMissionEntity(alarmId = 0, missionType = "math", sortOrder = 0, configJson = "{}"))
        val alarm = runBlocking { engine.change { alarms.create(daily, missions) } }
        runBlocking { engine.startTest(alarm.id) }
        assertTrue(engine.state.value.snoozed.single().stoppable)
        runBlocking { engine.stop(engine.state.value.snoozed.single().occurrence.id) }
        assertEquals(AlarmState(), engine.state.value)

        runBlocking { engine.startTest(alarm.id) }
        clock = Clock.offset(clock, Duration.ofSeconds(10))
        sync()
        val test = engine.state.value.ringing!!
        assertFalse(test.stoppable)
        complete(test, 0, snooze = true)
        assertFalse(engine.state.value.snoozed.single().stoppable)
        complete(test, 0)
        assertEquals(AlarmState(), engine.state.value)
        assertTrue(history().isEmpty())
    }

    @Test fun missionsReplaceTheStopButtonInNotifications() {
        val alarm = ringWithMissions("math", "shake")
        val notes = AlarmNotificationManager(app)
        fun titles(step: EmergencyStep) = notes.ringing(engine.state.value.ringing, step).actions.orEmpty().map { it.title.toString() }
        assertEquals(listOf("Emergency stop"), titles(EmergencyStep.OFFERED))
        assertEquals(emptyList<String>(), titles(EmergencyStep.WAITING))
        assertEquals(listOf("Stop without missions"), titles(EmergencyStep.READY))
        complete(alarm, 0)
        assertEquals(listOf("Snooze", "Emergency stop"), titles(EmergencyStep.OFFERED))
        runBlocking { engine.snooze(alarm.occurrence.id) }
        val snoozed = shown.activeNotifications.single { it.tag?.startsWith("snooze") == true }.notification
        assertNull("no Stop button here either", snoozed.actions)
    }

    private val checked = daily.copy(wakeCheckMinutes = 5)
    private fun checkNotes() = shown.activeNotifications.filter { it.id == AlarmNotificationManager.CHECK_ID }.map { it.notification }
    private fun stopRinging() = runBlocking { engine.stop(engine.state.value.ringing!!.occurrence.id) }
    private val minute = 60_000L

    /** Rings and stops an alarm with a wake-up check. Returns the session. */
    private fun stopWithCheck(alarm: AlarmEntity = checked): ActiveAlarm {
        save(alarm)
        at("2026-01-05T01:00:00Z")
        sync()
        later(2)
        stopRinging()
        return engine.state.value.checking.single()
    }

    @Test fun theWakeUpCheckAsksLaterAndTheAnswerEndsIt() {
        val session = stopWithCheck()
        val id = session.occurrence.id
        assertNull(engine.state.value.ringing)
        assertFalse(session.asking)
        assertEquals(sevenToday + 7 * minute, scheduled()["wakeup://session"])
        assertEquals("the note is quiet", AlarmNotificationManager.QUIET, checkNotes().single().channelId)
        assertTrue("not in the history yet", history().isEmpty())
        runBlocking { engine.confirmAwake(id) }
        assertEquals("nobody can answer before the question", 1, engine.state.value.checking.size)

        later(5)
        sync()
        assertTrue(engine.state.value.checking.single().asking)
        assertEquals("then the sound comes again", sevenToday + 8 * minute, scheduled()["wakeup://session"])
        val note = checkNotes().single()
        assertEquals(AlarmNotificationManager.CHECK, note.channelId)
        val channel = shown.getNotificationChannel(note.channelId)
        assertEquals("android.resource://${app.packageName}/raw/wake_check", channel.sound.toString())
        assertEquals("heard on a silent phone too", AudioAttributes.USAGE_ALARM, channel.audioAttributes.usage)
        assertEquals(listOf("I'm awake"), note.actions.map { it.title.toString() })

        later(1)
        runBlocking { engine.confirmAwake(id); engine.confirmAwake(id) }
        assertEquals(AlarmState(), engine.state.value)
        assertTrue(checkNotes().isEmpty())
        val row = history().single()
        assertEquals(AlarmOccurrenceEntity.STOPPED, row.outcome)
        assertEquals("the end is the stop, not the answer", sevenToday + 2 * minute, row.stoppedAt)
        assertEquals(2 * minute, row.ringingDurationMs)
        assertEquals(sevenToday + day, scheduled().values.single())
    }

    @Test fun theQuestionMakesItsSoundTwice() {
        val id = stopWithCheck().occurrence.id
        fun tag() = shown.activeNotifications.single { it.id == AlarmNotificationManager.CHECK_ID }.tag
        later(5)
        sync()
        val rings = engine.state.value.checking.single().nextAt
        assertEquals("ask-$id", tag())
        clock = Clock.offset(clock, Duration.ofSeconds(59))
        sync()
        assertEquals("opening the app does not repeat it", "ask-$id", tag())
        clock = Clock.offset(clock, Duration.ofSeconds(1))
        sync()
        assertEquals("a new notification, so a new sound", "again-$id", tag())
        assertNull("the alarm does not ring yet", engine.state.value.ringing)
        assertEquals("the time to answer stays the same", rings, engine.state.value.checking.single().nextAt)
        assertEquals("then it rings again", sevenToday + 9 * minute, scheduled()["wakeup://session"])
        runBlocking { engine.confirmAwake(id) }
        assertTrue(checkNotes().isEmpty())
        assertEquals(sevenToday + day, scheduled().values.single())
    }

    @Test fun theChannelOfTheOldSoundGoesAway() {
        shown.createNotificationChannel(NotificationChannel("alarm_check", "Old", NotificationManager.IMPORTANCE_HIGH))
        stopWithCheck()
        assertNull(shown.getNotificationChannel("alarm_check"))
    }

    @Test fun withoutAnAnswerTheAlarmRingsAgain() {
        val id = stopWithCheck().occurrence.id
        later(5)
        sync()
        soundStarted()
        later(2)
        sync()
        assertEquals(id, engine.state.value.ringing?.occurrence?.id)
        assertTrue(soundStarted())
        assertTrue(checkNotes().isEmpty())
        runBlocking { engine.confirmAwake(id) }
        assertNotNull("a late answer does not stop the alarm", engine.state.value.ringing)
        later(1)
        stopRinging()
        later(5)
        sync()
        runBlocking { engine.confirmAwake(id) }
        val row = history().single()
        assertEquals(sevenToday + 10 * minute, row.stoppedAt)
        assertEquals("both rings count", 3 * minute, row.ringingDurationMs)
    }

    @Test fun missionsAreNeededAgainAfterAnUnansweredCheck() {
        val alarm = ringWithMissions("math", alarm = checked)
        complete(alarm, 0)
        val id = alarm.occurrence.id
        assertEquals(1, engine.state.value.checking.size)
        runBlocking { engine.startMission(id, alarm.missions[0].id); engine.stop(id); engine.emergencyStop(id); engine.snooze(id) }
        complete(alarm, 0)
        assertEquals("nothing can be done in advance", 1, engine.state.value.checking.size)
        assertEquals(1, attempts(alarm).size)
        later(7)
        sync()
        assertFalse(engine.state.value.ringing!!.stoppable)
        complete(alarm, 0)
        assertEquals(1, engine.state.value.checking.size)
        assertEquals(listOf(0, 1), attempts(alarm).map { it.round })
    }

    @Test fun theCheckEndsAfterThreeTimes() {
        stopWithCheck()
        repeat(3) {
            assertEquals(1, engine.state.value.checking.size)
            later(7)
            sync()
            stopRinging()
        }
        assertEquals(AlarmState(), engine.state.value)
        assertEquals(AlarmOccurrenceEntity.STOPPED, history().single().outcome)
    }

    @Test fun anUnansweredSecondRingIsReported() {
        stopWithCheck()
        later(7)
        sync()
        later(30)
        sync()
        assertEquals(AlarmState(), engine.state.value)
        assertEquals(AlarmOccurrenceEntity.TIMED_OUT, history().single().outcome)
    }

    @Test fun theCheckSurvivesARestartButDoesNotRingHoursLater() {
        stopWithCheck()
        engine = AlarmEngine(app, db, { clock })
        later(5)
        sync(mayRing = false)
        assertTrue(engine.state.value.checking.single().asking)
        later(180)
        engine = AlarmEngine(app, db, { clock })
        sync(mayRing = false)
        assertEquals(AlarmState(), engine.state.value)
        val row = history().single()
        assertEquals("the user did stop it", listOf(AlarmOccurrenceEntity.STOPPED, sevenToday + 2 * minute), listOf(row.outcome, row.stoppedAt))
    }

    @Test fun aClockSetBackDoesNotDelayTheCheck() {
        stopWithCheck()
        at("2025-12-01T00:00:00Z")
        sync()
        assertEquals(clock.millis() + 5 * minute, engine.state.value.checking.single().nextAt)
    }

    @Test fun editingEmergencyAndTestsNeedNoCheck() {
        val id = stopWithCheck().occurrence.alarmId!!
        runBlocking { engine.change { alarms.update(id) { it.copy(label = "New") } } }
        assertEquals(AlarmState(), engine.state.value)
        assertEquals(sevenToday + 2 * minute, history().single().stoppedAt)

        runBlocking { engine.startTest(id) }
        clock = Clock.offset(clock, Duration.ofSeconds(10))
        sync()
        stopRinging()
        assertEquals(AlarmState(), engine.state.value)

        at("2026-01-06T01:00:00Z")
        sync()
        runBlocking { engine.emergencyStop(engine.state.value.ringing!!.occurrence.id) }
        assertEquals(AlarmState(), engine.state.value)
        assertEquals(AlarmOccurrenceEntity.EMERGENCY, history().first().outcome)
    }

    @Test fun stoppingDuringASnoozeIsCheckedToo() {
        save(checked)
        at("2026-01-05T01:00:00Z")
        sync()
        val id = engine.state.value.ringing!!.occurrence.id
        runBlocking { engine.snooze(id); engine.stop(id) }
        assertEquals(1, engine.state.value.checking.size)
        assertTrue(engine.state.value.snoozed.isEmpty())
    }

    @Test fun theHistoryKnowsItsMissions() {
        val alarm = ringWithMissions("math", "shake")
        complete(alarm, 0)
        assertTrue("a running alarm is not history", runBlocking { db.attempts().getForHistory(10) }.isEmpty())
        complete(alarm, 1)
        assertEquals(listOf("math", "shake"), runBlocking { db.attempts().getForHistory(10) }.map { it.missionType })
        assertTrue(runBlocking { db.attempts().getForHistory(0) }.isEmpty())
    }

    @Test fun volumeRisesSlowly() {
        val alarm = daily.copy(volume = 80, fadeDuration = 30)
        assertEquals(0.04f, AlarmPlayer.gain(alarm, 0), 0.001f)
        assertEquals(0.8f, AlarmPlayer.gain(alarm, 30_000), 0.001f)
        assertEquals(0.8f, AlarmPlayer.gain(alarm, 900_000), 0.001f)
        assertEquals(0.8f, AlarmPlayer.gain(alarm.copy(fadeDuration = 0), 0), 0.001f)
        assertTrue(AlarmPlayer.gain(alarm, 10_000) < AlarmPlayer.gain(alarm, 20_000))
    }
}
