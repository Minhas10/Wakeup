package com.wakeup.app.sleep

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val MINUTE = 60_000L
private const val START = 1_800_000_000_000L

class SleepEstimatorTest {
    /** Moving seconds for some minutes of the night, and one turn in bed every half hour. */
    private fun night(minutes: Int, vararg restless: IntRange, turns: Boolean = true): List<Pair<Long, Int>> =
        (0 until minutes).mapNotNull { minute ->
            val seconds = if (restless.any { minute in it }) 20 else if (turns && minute % 30 == 15) 8 else 0
            if (seconds == 0) null else START + minute * MINUTE to seconds
        }

    private fun estimate(minutes: Int, moving: List<Pair<Long, Int>>, gaps: List<Part> = emptyList()) =
        SleepEstimator.estimate(START, START + minutes * MINUTE, moving, gaps)

    @Test fun aNormalNight() {
        val result = estimate(480, night(480, 0..14, 200..209, 470..479))
        // The minutes next to a restless time count as restless too, at most two on each side.
        assertTrue("${result.latencyMs}", result.latencyMs!! / MINUTE in 15..17)
        assertEquals(2, result.awake.size)
        assertTrue("${result.awakeMs}", result.awakeMs!! / MINUTE in 20..26)
        assertEquals(480L, (result.sleepMs!! + result.latencyMs!! + result.awakeMs!!) / MINUTE)
        assertTrue("${result.score}", result.score!! >= 95)
        assertTrue(result.awake.first().from >= START + 198 * MINUTE && result.awake.first().to <= START + 212 * MINUTE)
    }

    @Test fun singleTurnsInBedAreNotAwake() {
        val result = estimate(420, night(420))
        assertEquals(emptyList<Part>(), result.awake)
        assertEquals(0L, result.awakeMs)
    }

    @Test fun aPhoneThatNeverMovesSaysNothing() {
        assertNull(estimate(480, night(480, turns = false)).sleepMs)
        assertNull("one bump of the table", estimate(480, listOf(START + 5 * MINUTE to 3)).sleepMs)
    }

    @Test fun movingAllNightIsNoSleep() {
        val result = estimate(120, night(120, 0..119))
        assertEquals(0L, result.sleepMs)
        assertEquals(120L, result.latencyMs!! / MINUTE)
        assertNull(result.score)
    }

    @Test fun timeWithoutTrackingIsNotCalledSleep() {
        val gap = Part(START + 240 * MINUTE, START + 300 * MINUTE)
        val result = estimate(480, night(480), listOf(gap))
        assertEquals(420L, (result.sleepMs!! + result.latencyMs!! + result.awakeMs!!) / MINUTE)
        assertTrue(result.score != null)
        val half = estimate(480, night(480), listOf(Part(START + 200 * MINUTE, START + 350 * MINUTE)))
        assertNull("too little for a score", half.score)
        assertTrue(half.sleepMs != null)
        assertNull("too little for anything", estimate(480, night(480), listOf(Part(START + 100 * MINUTE, START + 400 * MINUTE))).sleepMs)
    }

    @Test fun aVeryShortTimeHasNoEstimate() = assertEquals(SleepEstimate(), estimate(9, night(9, 0..3)))

    @Test fun theScoreFollowsItsRules() {
        assertEquals(100, SleepEstimator.score(sleep = 480, latency = 10, awake = 10))
        assertEquals("half the sleep", 75, SleepEstimator.score(sleep = 210, latency = 20, awake = 0))
        assertEquals("an hour to fall asleep", 80, SleepEstimator.score(sleep = 420, latency = 60, awake = 0))
        assertEquals(0, SleepEstimator.score(sleep = 0, latency = 300, awake = 0))
    }
}
