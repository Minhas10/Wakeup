package com.wakeup.app.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.repository.AlarmNotFoundException
import com.wakeup.app.data.repository.AlarmRepository
import java.time.Clock
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AlarmRepositoryTest {
    private val context: Context = ApplicationProvider.getApplicationContext()
    private var db = AppDatabase.open(context)

    /** Monday 5 January 2026, 06:00 in Dhaka. */
    private var clock = Clock.fixed(Instant.parse("2026-01-05T00:00:00Z"), ZoneId.of("Asia/Dhaka"))
    private var repository = AlarmRepository(db) { clock }

    @After fun close() = db.close()

    private fun missionsOf(vararg types: String) = types.map {
        AlarmMissionEntity(alarmId = 0, missionType = it, sortOrder = 99, configJson = "{}")
    }

    @Test fun alarmsSurviveARestart() = runBlocking {
        val saved = repository.create(AlarmEntity(hour = 7, minute = 5, label = "কাজ", repeatMask = 31, volume = 60))
        db.close()
        db = AppDatabase.open(context)
        repository = AlarmRepository(db) { clock }
        assertEquals(listOf(saved), repository.getAll())
    }

    @Test fun databaseIsReadableBeforeFirstUnlock() = runBlocking {
        repository.create(AlarmEntity(hour = 7, minute = 0))
        val file = context.createDeviceProtectedStorageContext().getDatabasePath(AppDatabase.FILE_NAME)
        assertTrue(file.path, file.exists())
        assertFalse(context.getDatabasePath(AppDatabase.FILE_NAME).path == file.path)
    }

    @Test fun alarmsAreSortedByTime() = runBlocking {
        for ((hour, minute) in listOf(9 to 0, 6 to 30, 6 to 5)) repository.create(AlarmEntity(hour = hour, minute = minute))
        assertEquals(listOf(6 to 5, 6 to 30, 9 to 0), repository.getAll().map { it.hour to it.minute })
    }

    @Test fun oneTimeAlarmGetsItsDateAgainWhenTurnedOn() = runBlocking {
        val alarm = repository.create(AlarmEntity(hour = 7, minute = 0))
        assertEquals("2026-01-05", alarm.oneShotDate)
        assertNull(repository.update(alarm.id) { it.copy(enabled = false) }.oneShotDate)

        clock = Clock.fixed(Instant.parse("2026-01-05T02:00:00Z"), clock.zone)
        val on = repository.update(alarm.id) { it.copy(enabled = true) }
        assertEquals("2026-01-06", on.oneShotDate)
        assertEquals(Instant.parse("2026-01-06T01:00:00Z").toEpochMilli(), repository.nextTriggerAt(on))
    }

    @Test fun repeatingAlarmHasNoSingleDate() = runBlocking {
        assertNull(repository.create(AlarmEntity(hour = 7, minute = 0, repeatMask = 127)).oneShotDate)
    }

    @Test fun updateKeepsIdAndCreationTime() = runBlocking {
        val alarm = repository.create(AlarmEntity(hour = 7, minute = 0))
        clock = Clock.fixed(clock.instant().plusSeconds(60), clock.zone)
        val changed = repository.update(alarm.id) { it.copy(id = 999, hour = 8, createdAt = 1) }
        assertEquals(alarm.id, changed.id)
        assertEquals(alarm.createdAt, changed.createdAt)
        assertEquals(alarm.updatedAt + 60_000, changed.updatedAt)
        assertEquals(listOf(changed), repository.getAll())
    }

    @Test fun duplicateIsOffAndCopiesMissions() = runBlocking {
        val alarm = repository.create(AlarmEntity(hour = 7, minute = 0, label = "Gym"), missionsOf("math", "shake"))
        val copy = repository.duplicate(alarm.id)
        assertTrue(copy.id != alarm.id)
        assertEquals("Gym", copy.label)
        assertFalse(copy.enabled)
        assertEquals(listOf("math", "shake"), repository.getMissions(copy.id).map { it.missionType })
        assertEquals(2, repository.getMissions(alarm.id).size)
    }

    @Test fun missionsAreReplacedInListOrder() = runBlocking {
        val id = repository.create(AlarmEntity(hour = 7, minute = 0), missionsOf("math", "shake")).id
        repository.update(id, missionsOf("typing", "math", "math")) { it }
        val saved = repository.getMissions(id)
        assertEquals(listOf("typing" to 0, "math" to 1, "math" to 2), saved.map { it.missionType to it.sortOrder })
    }

    @Test fun turningAnAlarmOffKeepsItsMissions() = runBlocking {
        val id = repository.create(AlarmEntity(hour = 7, minute = 0), missionsOf("math")).id
        repository.update(id) { it.copy(enabled = false) }
        assertEquals(1, repository.getMissions(id).size)
    }

    @Test fun deletingAnAlarmDeletesItsMissions() = runBlocking {
        val id = repository.create(AlarmEntity(hour = 7, minute = 0), missionsOf("math")).id
        repository.delete(id)
        assertTrue(repository.getAll().isEmpty())
        assertTrue(db.missions().getForAlarm(id).isEmpty())
    }

    @Test fun unknownAlarmIsAnError() {
        val actions = listOf<suspend () -> Unit>(
            { repository.get(5) },
            { repository.update(5) { it } },
            { repository.delete(5) },
            { repository.duplicate(5) },
            { repository.getMissions(5) },
            { repository.update(5, emptyList()) { it } },
        )
        for (action in actions) {
            assertThrows(AlarmNotFoundException::class.java) { runBlocking { action() } }
        }
    }
}
