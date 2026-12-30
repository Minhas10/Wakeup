package com.wakeup.app.sleep

import kotlin.math.abs
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Movement of the bed, single snores and the calm sounds. */
class SleepSignalsTest {
    /** One minute with five values per second. [push] is the extra force at a second. */
    private fun movingSeconds(noise: Float, push: (Int) -> Float): Int {
        val meter = MovementMeter()
        val random = Random(3)
        for (i in 0 until 300) {
            val z = 9.81f + (random.nextFloat() - 0.5f) * noise + push(i / 5) * if (i % 2 == 0) 1 else -1
            meter.add(0.2f, -0.1f, z, 5_000_000_000 + i * 200_000_000L)
        }
        return meter.take()
    }

    @Test fun aStillPhoneDoesNotMove() = assertEquals(0, movingSeconds(0.08f) { 0f })

    @Test fun turningInBedIsCountedInSeconds() {
        val seconds = movingSeconds(0.04f) { if (it in 20..27) 0.6f else 0f }
        assertTrue("$seconds", seconds in 8..10)
    }

    @Test fun calmBreathingIsNotMovement() {
        val meter = MovementMeter()
        for (i in 0 until 300) meter.add(0f, 0f, 9.81f + 0.05f * sin(i / 5f * 1.5f), 1 + i * 200_000_000L)
        assertEquals(0, meter.take())
    }

    @Test fun takingStartsFromZero() {
        val meter = MovementMeter()
        meter.add(0f, 0f, 9.8f, 1_000_000_000)
        meter.add(0f, 0f, 12f, 1_200_000_000)
        assertEquals(1, meter.take())
        assertEquals(0, meter.take())
    }

    @Test fun snoresWithShortPausesAreOneEpisode() {
        val episodes = SnoreEpisodes()
        for (time in listOf(0L, 5_000, 10_000, 40_000)) assertNull(episodes.add(0.8f, time))
        assertNull(episodes.add(0f, 60_000))
        val ended = episodes.add(0f, 120_000)!!
        assertEquals(0L to 40_975L, ended.from to ended.to)
        assertEquals(0.8f, ended.confidence, 0.001f)
        assertNull(episodes.end())
    }

    @Test fun oneSoundIsNotSnoring() {
        val episodes = SnoreEpisodes()
        episodes.add(0.9f, 0)
        episodes.add(0.9f, 2_000)
        assertNull(episodes.add(0f, 100_000))
        episodes.add(0.1f, 101_000)
        assertNull(episodes.end())
    }

    @Test fun everySoundIsALoopOfTheSameLoudness() {
        for (name in NoiseMaker.NAMES) {
            val sound = NoiseMaker(rate = 16_000).make(name)
            val loud = sqrt(sound.sumOf { it.toDouble() * it } / sound.size)
            assertTrue("$name $loud", loud in 3_800.0..5_600.0)
            assertTrue("$name is not cut", sound.count { abs(it.toInt()) > 31_500 } < sound.size / 1_000)
            // The step from the end to the start must be a normal step of this sound.
            val steps = (1 until sound.size).map { abs(sound[it] - sound[it - 1]) }.sorted()
            assertTrue("$name", abs(sound.first() - sound.last()) <= steps[(steps.size * 0.999).toInt()])
        }
    }

    @Test fun wavesComeAndGoButWhiteNoiseDoesNot() {
        fun change(name: String): Double {
            val seconds = NoiseMaker(rate = 16_000).make(name).toList().chunked(16_000).map { part -> sqrt(part.sumOf { it.toDouble() * it } / part.size) }
            return seconds.max() / seconds.min()
        }
        assertTrue(change("white") < 1.1)
        assertTrue(change("ocean") > 2)
        assertTrue(change("wind") > 1.5)
    }
}
