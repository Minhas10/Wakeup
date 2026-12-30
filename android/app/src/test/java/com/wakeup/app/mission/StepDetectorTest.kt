package com.wakeup.app.mission

import kotlin.math.PI
import kotlin.math.max
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

private const val G = 9.81f

class StepDetectorTest {
    private val detector = StepDetector()
    private val walk = WalkCounter()
    private var time = 1L

    /** Feeds the push along gravity like a phone does, every 20 ms. The function gets the time in seconds. */
    private fun move(seconds: Float, push: (Float) -> Float) = repeat((seconds * 50).toInt()) {
        detector.add(0f, 0.6f * (G + push(it / 50f)), 0.8f * (G + push(it / 50f)), time).forEach(walk::add)
        time += 20_000_000
    }

    private fun wave(force: Float, perSecond: Float) = { t: Float -> force * sin(2 * PI.toFloat() * perSecond * t) }

    @Test fun aStillPhoneCountsNothing() {
        move(10f) { 0f }
        assertEquals(0, walk.steps)
    }

    @Test fun everyStepCounts() {
        for (speed in listOf(1.4f, 1.8f, 2.4f)) {
            val before = walk.steps
            move(20f, wave(force = 2.5f, perSecond = speed))
            assertTrue("$speed: ${walk.steps - before}", walk.steps - before in (20 * speed).toInt() - 2..(20 * speed).toInt() + 1)
            move(3f) { 0f }
        }
    }

    @Test fun hardStepsWithASecondSmallBounceCountOnce() {
        move(20f) { t -> wave(4f, 1.8f)(t) + wave(1.5f, 3.6f)(t) }
        assertTrue("${walk.steps}", walk.steps in 34..37)
    }

    @Test fun theAlarmVibrationIsNotAStep() {
        move(20f, wave(force = 6f, perSecond = 21f))
        move(20f) { t -> if (t % 1f < 0.5f) wave(6f, 21f)(t) else 0f }
        assertEquals(0, walk.steps)
    }

    @Test fun oneOrTwoPushesAreNotWalking() {
        repeat(5) {
            move(1.2f, wave(force = 4f, perSecond = 1.7f))
            move(3f) { 0f }
        }
        assertEquals(0, walk.steps)
    }

    @Test fun walkingTimeStopsWhenTheUserStops() {
        move(20f, wave(force = 2.5f, perSecond = 2f))
        val first = walk.walkedMillis
        assertTrue("$first", first in 18_500L..20_500L)
        move(30f) { 0f }
        assertEquals(first, walk.walkedMillis)
        move(10f, wave(force = 2.5f, perSecond = 2f))
        assertTrue("${walk.walkedMillis}", walk.walkedMillis - first in 8_500L..10_500L)
    }

    @Test fun aLatePackOfStepsKeepsItsRealTimes() {
        val counter = WalkCounter()
        for (i in 0..9) counter.add(5_000_000_000L + i * 500_000_000L)
        assertEquals(10, counter.steps)
        assertEquals(4_500L, max(0L, counter.walkedMillis))
    }
}
