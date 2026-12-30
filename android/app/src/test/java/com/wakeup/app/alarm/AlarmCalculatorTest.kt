package com.wakeup.app.alarm

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.entity.AlarmEntity
import java.io.File
import java.time.Clock
import java.time.Instant
import java.time.ZoneId
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Runs the cases that the JavaScript tests also run. */
@RunWith(AndroidJUnit4::class)
class AlarmCalculatorTest {
    private val cases = JSONObject(File("../../tests/fixtures/next-alarm-cases.json").readText())

    private fun JSONArray.each(check: (JSONObject) -> Unit) {
        assertTrue(length() > 0)
        for (i in 0 until length()) check(getJSONObject(i))
    }

    private fun JSONObject.clock() = Clock.fixed(Instant.parse(getString("now")), ZoneId.of(getString("zone")))

    @Test fun nextTrigger() = cases.getJSONArray("nextTrigger").each { case ->
        val alarm = AlarmEntity(
            hour = case.getInt("hour"),
            minute = case.getInt("minute"),
            repeatMask = case.getInt("repeatMask"),
            enabled = case.optBoolean("enabled", true),
            oneShotDate = if (case.has("oneShotDate")) case.getString("oneShotDate") else null,
        )
        val expected = if (case.isNull("expected")) null else Instant.parse(case.getString("expected"))
        assertEquals(case.getString("name"), expected, AlarmCalculator.nextTrigger(alarm, case.clock()))
    }

    @Test fun oneShotDate() = cases.getJSONArray("oneShotDate").each { case ->
        val date = AlarmCalculator.oneShotDate(case.getInt("hour"), case.getInt("minute"), case.clock())
        assertEquals(case.getString("name"), case.getString("expected"), date.toString())
    }
}
