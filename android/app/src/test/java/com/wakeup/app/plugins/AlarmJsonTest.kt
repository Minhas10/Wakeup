package com.wakeup.app.plugins

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmOccurrenceEntity
import com.wakeup.app.data.entity.MissionAttemptEntity
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AlarmJsonTest {
    private fun rejects(json: String) {
        assertThrows(json, InvalidInputException::class.java) { JSONObject(json).toNewAlarm() }
    }

    @Test fun newAlarmNeedsOnlyATime() {
        assertEquals(AlarmEntity(hour = 6, minute = 30), JSONObject("""{"hour":6,"minute":30}""").toNewAlarm())
    }

    @Test fun wholeDoublesAreAccepted() {
        assertEquals(6, JSONObject("""{"hour":6.0,"minute":0}""").toNewAlarm().hour)
    }

    @Test fun badValuesAreRejected() {
        rejects("""{"minute":0}""")
        rejects("""{"hour":6}""")
        val bad = listOf(
            "\"hour\":24", "\"hour\":-1", "\"hour\":6.5", "\"hour\":\"6\"", "\"hour\":null", "\"minute\":60",
            "\"repeatMask\":128", "\"repeatMask\":-1", "\"volume\":0", "\"volume\":101", "\"snoozeMinutes\":0",
            "\"snoozeLimit\":-1", "\"fadeDuration\":601", "\"autoDismissMinutes\":0", "\"vibration\":1",
            "\"enabled\":\"true\"", "\"label\":5", "\"label\":null", "\"label\":\"${"x".repeat(61)}\"",
            "\"soundRef\":\"../secret\"", "\"soundRef\":\"media:1/../x\"", "\"wakeCheckMinutes\":-1", "\"wakeCheckMinutes\":61", "\"hour\":4294967302",
        )
        for (field in bad) {
            val base = JSONObject("""{"hour":6,"minute":30}""")
            val change = JSONObject("{$field}")
            change.keys().forEach { base.put(it, change.get(it)) }
            rejects(base.toString())
        }
    }

    @Test fun updateKeepsFieldsThatWereNotSent() {
        val old = AlarmEntity(id = 4, hour = 6, minute = 0, label = "Old", voiceLabel = true, volume = 40)
        val new = JSONObject("""{"id":4,"hour":7,"label":"  New  "}""").applyTo(old)
        assertEquals(old.copy(hour = 7, label = "New"), new)
    }

    @Test fun alarmSurvivesTheTripThroughJson() {
        val alarm = AlarmEntity(
            hour = 23, minute = 59, label = "ঘুম \"থেকে\"", enabled = false, repeatMask = 65, volume = 10, fadeDuration = 0,
            vibration = false, snoozeMinutes = 60, snoozeLimit = 0, voiceLabel = true, autoDismissMinutes = 1, wakeCheckMinutes = 60,
        )
        val json = JSONObject(alarm.toJson(null).toString())
        assertTrue(json.has("nextAt") && json.isNull("nextAt"))
        assertEquals(alarm, json.toNewAlarm())
    }

    @Test fun aFinishedAlarmHasItsMissions() {
        val row = AlarmOccurrenceEntity(id = 3, alarmId = null, scheduledAt = 5, startedAt = 6, stoppedAt = 9, outcome = "stopped", createdAt = 5, label = "Work")
        val mission = MissionAttemptEntity(occurrenceId = 3, missionId = null, missionType = "math", status = "started", startedAt = 7)
        val json = JSONObject(row.toJson(listOf(mission)).toString())
        assertEquals(listOf(6, 9), listOf(json.getInt("startedAt"), json.getInt("stoppedAt")))
        val saved = json.getJSONArray("missions").getJSONObject(0)
        assertEquals("math", saved.getString("missionType"))
        assertTrue(saved.isNull("completedAt"))
    }

    @Test fun missionsAreChecked() {
        val good = JSONArray("""[{"missionType":"math","config":{"count":5}},{"missionType":"shake","enabled":false}]""").toMissions()
        assertEquals(listOf("math", "shake"), good.map { it.missionType })
        assertEquals(5, JSONObject(good[0].configJson).getInt("count"))
        assertEquals(false, good[1].enabled)
        for (bad in listOf("[1]", """[{"missionType":"hack"}]""", "[{}]", """[{"missionType":"math","config":"x"}]""")) {
            assertThrows(bad, InvalidInputException::class.java) { JSONArray(bad).toMissions() }
        }
        assertEquals("{}", good[0].copy(configJson = "damaged").toJson().getJSONObject("config").toString())
        val tooMany = JSONArray(List(21) { JSONObject("""{"missionType":"math"}""") })
        assertThrows(InvalidInputException::class.java) { tooMany.toMissions() }
    }
}
