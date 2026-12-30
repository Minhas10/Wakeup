package com.wakeup.app.sleep

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The neural network runs only on a real or virtual phone. "measure" uses own sounds in the app folder
 * "snore-measure" (16 kHz, mono, 16 bit, no header, *.pcm), and is skipped without them.
 */
@RunWith(AndroidJUnit4::class)
class SnoreDeviceTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext

    @Test fun silenceAndTheAppsOwnSoundsAreNotSnoring() = SnoreDetector(context).use { detector ->
        assertEquals(0f, detector.score(ShortArray(SnoreDetector.SAMPLES)))
        val beep = ShortArray(SnoreDetector.SAMPLES) { (8_000 * sin(it * 0.3)).toInt().toShort() }
        assertTrue(detector.score(beep) < SnoreEpisodes.LIMIT)
        for (name in NoiseMaker.NAMES) {
            val scores = NoiseMaker(rate = SnoreDetector.RATE).make(name).toList().chunked(SnoreDetector.SAMPLES)
                .filter { it.size == SnoreDetector.SAMPLES }.map { detector.score(it.toShortArray()) }
            assertTrue("$name ${scores.max()}", scores.all { it < SnoreEpisodes.LIMIT })
        }
    }

    @Test fun measure() {
        val files = File(context.filesDir, "snore-measure").listFiles().orEmpty().filter { it.name.endsWith(".pcm") }.sortedBy { it.name }
        assumeTrue(files.isNotEmpty())
        SnoreDetector(context).use { detector ->
            File(context.filesDir, "snore-measure/result.txt").printWriter().use { out ->
                for (file in files) {
                    val all = ByteBuffer.wrap(file.readBytes()).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().let { ShortArray(it.remaining()).also(it::get) }
                    val parts = all.toList().chunked(SnoreDetector.SAMPLES).filter { it.size == SnoreDetector.SAMPLES }.map { it.toShortArray() }
                    out.println("${file.name} ${parts.joinToString(" ") { "%.2f/%.0f".format(detector.score(it), SnoreDetector.loudness(it)) }}")
                }
            }
        }
    }
}
