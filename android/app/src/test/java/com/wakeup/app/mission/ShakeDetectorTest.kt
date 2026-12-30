package com.wakeup.app.mission

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

private const val G = 9.81f

class ShakeDetectorTest {
    private val shakes = ShakeDetector(ShakeDetector.STRENGTHS.getValue("normal"))
    private var time = 1L

    /** Feeds values like a phone does, every 20 ms. The function gets the time in seconds. */
    private fun move(seconds: Float, value: (Float) -> Triple<Float, Float, Float>) {
        repeat((seconds * 50).toInt()) {
            val (x, y, z) = value(it / 50f)
            shakes.add(x, y, z, time)
            time += 20_000_000
        }
    }

    private fun wave(force: Float, perSecond: Float) = { t: Float -> Triple(force * sin(2 * PI.toFloat() * perSecond * t), 0f, G) }

    @Test fun aPhoneThatLiesStillCountsNothing() {
        move(5f) { Triple(0f, 0f, G) }
        assertEquals(0, shakes.count)
    }

    @Test fun smallMovementsAndTheAlarmVibrationCountNothing() {
        move(5f, wave(force = 5f, perSecond = 2f)) // walking
        move(5f, wave(force = 3f, perSecond = 20f)) // vibration motor
        assertEquals(0, shakes.count)
    }

    @Test fun turningThePhoneSlowlyCountsNothing() {
        move(4f) { t -> Triple(G * sin(PI.toFloat() * t / 4), 0f, G * cos(PI.toFloat() * t / 4)) }
        assertEquals(0, shakes.count)
    }

    @Test fun everyMovementCountsOnce() {
        move(5f, wave(force = 25f, perSecond = 1.5f)) // 1.5 times there and back per second: 15 movements
        assertTrue("${shakes.count}", shakes.count in 14..15)
    }

    @Test fun fastShakingCountsAtMostFourPerSecond() {
        move(5f, wave(force = 30f, perSecond = 6f))
        assertTrue("${shakes.count}", shakes.count in 12..20)
    }

    @Test fun oneLongPushCountsOnce() {
        move(0.2f) { Triple(0f, 0f, G) }
        move(0.4f) { Triple(30f, 0f, G) }
        assertEquals(1, shakes.count)
    }

    @Test fun aStrongerSettingNeedsMoreForce() {
        move(3f, wave(force = 15f, perSecond = 1.5f))
        val normal = shakes.count
        val hard = ShakeDetector(ShakeDetector.STRENGTHS.getValue("hard"))
        repeat(150) { hard.add(15f * sin(2 * PI.toFloat() * 1.5f * it / 50f), 0f, G, 1L + it * 20_000_000L) }
        assertTrue("$normal", normal > 5)
        assertEquals(0, hard.count)
    }
}
