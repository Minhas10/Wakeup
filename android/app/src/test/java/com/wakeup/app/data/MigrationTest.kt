package com.wakeup.app.data

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.entity.MissionAttemptEntity
import com.wakeup.app.data.entity.SleepSessionEntity
import java.io.File
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class MigrationTest {
    private val context: Context = ApplicationProvider.getApplicationContext()

    /** Builds a real old file from the exported schema, as users of that version have it. */
    private fun create(version: Int, vararg rows: String) {
        val schema = JSONObject(File("schemas/${AppDatabase::class.java.name}/$version.json").readText()).getJSONObject("database")
        val file = context.createDeviceProtectedStorageContext().getDatabasePath(AppDatabase.FILE_NAME)
        file.parentFile!!.mkdirs()
        SQLiteDatabase.openOrCreateDatabase(file, null).use { db ->
            val tables = schema.getJSONArray("entities")
            for (i in 0 until tables.length()) {
                val table = tables.getJSONObject(i)
                val name = table.getString("tableName")
                db.execSQL(table.getString("createSql").replace("\${TABLE_NAME}", name))
                val indices = table.optJSONArray("indices") ?: JSONArray()
                for (j in 0 until indices.length()) {
                    db.execSQL(indices.getJSONObject(j).getString("createSql").replace("\${TABLE_NAME}", name))
                }
            }
            val setup = schema.getJSONArray("setupQueries")
            for (i in 0 until setup.length()) db.execSQL(setup.getString(i))
            rows.forEach(db::execSQL)
            db.version = version
        }
    }

    @Test fun version1KeepsAlarmsAndMissions() = runBlocking {
        create(
            version = 1,
            "INSERT INTO alarms VALUES (4, 6, 15, 'কাজ', 1, 31, NULL, 'Asia/Dhaka', 'default', 70, 30, 1, 5, 3, 0, 30, 100, 200)",
            "INSERT INTO alarm_missions VALUES (9, 4, 'math', 0, '{}', 1)",
        )
        val db = AppDatabase.open(context)
        val alarm = db.alarms().getAll().single()
        assertEquals(listOf(4L, 6, 15, "কাজ", 31, 70), alarm.run { listOf(id, hour, minute, label, repeatMask, volume) })
        assertNull(alarm.armedFor)
        assertEquals("math", db.missions().getForAlarm(4).single().missionType)
        assertTrue(db.occurrences().getHistory(10).isEmpty())
        assertTrue(db.media().getAll("sound").isEmpty())
        db.close()
    }

    /** Version 2 is app version 0.3, which real phones already use. */
    @Test fun version2KeepsHistoryAndSoundsAndCanStoreMissions() = runBlocking {
        create(
            version = 2,
            "INSERT INTO alarms (id, hour, minute, label, enabled, repeatMask, timeZoneId, soundRef, volume, fadeDuration, " +
                "vibration, snoozeMinutes, snoozeLimit, voiceLabel, autoDismissMinutes, createdAt, updatedAt, armedFor) " +
                "VALUES (4, 16, 45, 'Work', 1, 16, 'Asia/Dhaka', 'media:2', 80, 30, 1, 5, 3, 0, 30, 100, 200, 300)",
            "INSERT INTO alarm_missions VALUES (9, 4, 'math', 0, '{}', 1)",
            "INSERT INTO alarm_occurrences (id, alarmId, scheduledAt, outcome, snoozeCount, ringingDurationMs, createdAt, label, isTest) " +
                "VALUES (7, 4, 250, 'stopped', 1, 9000, 250, 'Work', 0)",
            "INSERT INTO media_assets VALUES (2, 'sound', 'Song', 'sounds/x', 'x', 50)",
        )
        val db = AppDatabase.open(context)
        assertEquals(300L, db.alarms().getAll().single().armedFor)
        assertEquals(9000L, db.occurrences().getHistory(10).single().ringingDurationMs)
        assertEquals("Song", db.media().getAll("sound").single().displayName)
        assertTrue(db.attempts().getAll(7).isEmpty())
        db.attempts().insert(MissionAttemptEntity(occurrenceId = 7, missionId = 9, missionType = "math", status = "started", startedAt = 1))
        assertEquals("math", db.attempts().getAll(7).single().missionType)
        db.close()
    }

    /** Version 3 is app version 0.4.0. */
    @Test fun version3KeepsMissionProgressAndAllowsANewRound() = runBlocking {
        create(
            version = 3,
            "INSERT INTO alarms (id, hour, minute, label, enabled, repeatMask, timeZoneId, soundRef, volume, fadeDuration, " +
                "vibration, snoozeMinutes, snoozeLimit, voiceLabel, autoDismissMinutes, createdAt, updatedAt, armedFor) " +
                "VALUES (4, 16, 45, 'Work', 1, 16, 'Asia/Dhaka', 'default', 80, 30, 1, 5, 3, 0, 30, 100, 200, 300)",
            "INSERT INTO alarm_missions VALUES (9, 4, 'math', 0, '{}', 1)",
            "INSERT INTO alarm_occurrences (id, alarmId, scheduledAt, outcome, snoozeCount, ringingDurationMs, createdAt, label, isTest) " +
                "VALUES (7, 4, 250, 'stopped', 0, 9000, 250, 'Work', 0)",
            "INSERT INTO mission_attempts (occurrenceId, missionId, missionType, status, attempts, score, startedAt, completedAt) " +
                "VALUES (7, 9, 'math', 'completed', 3, 100, 260, 270)",
        )
        val db = AppDatabase.open(context)
        assertEquals("Work", db.alarms().getAll().single().label)
        val old = db.attempts().getAll(7).single()
        assertEquals(listOf("completed", 3, 100, 0), old.run { listOf(status, attempts, score, round) })
        assertEquals("the same round only once", -1L, db.attempts().insert(old.copy(id = 0)))
        db.attempts().insert(old.copy(id = 0, round = 1))
        assertEquals(2, db.attempts().getAll(7).size)
        db.close()
    }

    /** Version 4 is app versions 0.4.1 to 0.5.0. */
    @Test fun version4KeepsAlarmsAndCanStoreNights() = runBlocking {
        create(
            version = 4,
            "INSERT INTO alarms (id, hour, minute, label, enabled, repeatMask, timeZoneId, soundRef, volume, fadeDuration, " +
                "vibration, snoozeMinutes, snoozeLimit, voiceLabel, autoDismissMinutes, createdAt, updatedAt, armedFor) " +
                "VALUES (4, 16, 45, 'Work', 1, 16, 'Asia/Dhaka', 'default', 80, 30, 1, 5, 3, 0, 30, 100, 200, 300)",
            "INSERT INTO alarm_missions VALUES (9, 4, 'squat', 0, '{}', 1)",
        )
        val db = AppDatabase.open(context)
        assertEquals("Work", db.alarms().getAll().single().label)
        assertEquals("squat", db.missions().getForAlarm(4).single().missionType)
        assertTrue(db.sleep().getFinished(10).isEmpty())
        val id = db.sleep().insert(SleepSessionEntity(startedAt = 1, trackingMode = "movement", lastSeenAt = 1))
        assertEquals(id, db.sleep().getOpen()?.id)
        db.close()
    }

    /** Version 5 is app version 0.6.0. */
    @Test fun version5KeepsEverythingAndHasNoWakeUpCheck() = runBlocking {
        create(
            version = 5,
            "INSERT INTO alarms (id, hour, minute, label, enabled, repeatMask, timeZoneId, soundRef, volume, fadeDuration, " +
                "vibration, snoozeMinutes, snoozeLimit, voiceLabel, autoDismissMinutes, createdAt, updatedAt, armedFor) " +
                "VALUES (4, 6, 7, 'Work', 0, 127, 'Asia/Dhaka', 'default', 10, 30, 1, 5, 3, 0, 30, 100, 200, NULL)",
            "INSERT INTO alarm_missions VALUES (9, 4, 'shake', 0, '{}', 1)",
            "INSERT INTO alarm_occurrences (id, alarmId, scheduledAt, startedAt, stoppedAt, outcome, snoozeCount, ringingDurationMs, createdAt, label, isTest) " +
                "VALUES (7, 4, 250, 250, 900, 'emergency', 1, 650, 250, 'Work', 0)",
            "INSERT INTO mission_attempts (occurrenceId, missionId, missionType, status, attempts, score, startedAt, completedAt, round) " +
                "VALUES (7, 9, 'shake', 'completed', 3, 100, 260, 270, 1)",
            "INSERT INTO sleep_sessions (id, startedAt, endedAt, trackingMode, audioEnabled, lastSeenAt) VALUES (2, 10, 20, 'time', 0, 20)",
        )
        val db = AppDatabase.open(context)
        val alarm = db.alarms().getAll().single()
        assertEquals(listOf(false, 10, 0), alarm.run { listOf(enabled, volume, wakeCheckMinutes) })
        val row = db.occurrences().getHistory(10).single()
        assertEquals(listOf("emergency", 1, 0), row.run { listOf(outcome, snoozeCount, checkCount) })
        assertEquals(1, db.attempts().getForHistory(10).single().round)
        assertEquals(2L, db.sleep().getFinished(10).single().id)
        db.close()
    }
}
