package com.wakeup.app.sleep

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tanh
import kotlin.random.Random

private const val CROSSFADE = 2f

/**
 * Makes calm sounds from random numbers, so no audio files and no licences are needed. A sound is a loop: its end
 * goes over into its start without a click.
 */
class NoiseMaker(private val rate: Int = RATE, private val seconds: Int = 40, seed: Int = 7) {
    private val random = Random(seed)
    private val size = rate * seconds
    private val fade = (rate * CROSSFADE).toInt()

    fun make(name: String): ShortArray {
        val sound = when (name) {
            "white" -> filtered { low(it, 9_000f) }
            "deep" -> filtered { low(low(it, 120f, 0), 400f, 1) }
            "rain" -> rain()
            "ocean" -> ocean()
            "wind" -> wind()
            "tones" -> tones()
            else -> throw IllegalArgumentException(name)
        }
        val loop = FloatArray(size) { sound[it] }
        // Noise at the end and at the start is different, so its power is mixed. Tones are equal there.
        for (i in 0 until fade) {
            val share = i / fade.toFloat()
            loop[i] = if (name == "tones") sound[i] else sound[size + i] * sqrt(1 - share) + sound[i] * sqrt(share)
        }
        val gain = LOUDNESS / sqrt(loop.sumOf { (it * it).toDouble() } / size).toFloat()
        // tanh rounds single high peaks instead of cutting them.
        return ShortArray(size) { (tanh(loop[it] * gain) * 32_000).toInt().toShort() }
    }

    private val memory = FloatArray(8)

    private fun low(value: Float, limit: Float, slot: Int = 0): Float {
        memory[slot] += (value - memory[slot]) * (1 - exp(-2 * PI.toFloat() * limit / rate))
        return memory[slot]
    }

    private fun noise() = random.nextFloat() * 2 - 1

    private inline fun filtered(change: (Float) -> Float): FloatArray {
        memory.fill(0f)
        val sound = FloatArray(size + fade)
        for (i in sound.indices) sound[i] = change(noise())
        return sound
    }

    /** Goes up and down without a jump at the end of the loop. [times] is a whole number of waves in the loop. */
    private fun swing(i: Int, times: Int, shift: Float = 0f): Float {
        // Whole numbers first: a Float has too few digits for thousands of waves, and that is heard as hiss.
        val place = times.toLong() * (i % size) % size
        return sin(2 * PI.toFloat() * (place / size.toFloat() + shift))
    }

    private fun rain(): FloatArray {
        var step = 0
        val sound = filtered { noise ->
            val hiss = low(noise, 6_000f, 0)
            val i = step++
            (hiss - low(hiss, 500f, 1)) * (1 + 0.15f * swing(i, 3) + 0.1f * swing(i, 7, 0.3f))
        }
        // Single drops: short falling tones, about 25 in a second.
        repeat(25 * sound.size / rate) {
            val at = random.nextInt(sound.size)
            val high = 1_200 + random.nextFloat() * 3_000
            val loud = 0.15f + 0.45f * random.nextFloat().pow(3)
            for (i in 0 until minOf(rate / 60, sound.size - at)) {
                val time = i / rate.toFloat()
                sound[at + i] += loud * exp(-time * 350) * sin(2 * PI.toFloat() * high * time * (1 - 6 * time))
            }
        }
        return sound
    }

    /** Waves come in quickly and run out slowly. No wave is like the one before. */
    private fun ocean(): FloatArray {
        val starts = floatArrayOf(0f, 0.27f, 0.49f, 0.76f)
        val heights = floatArrayOf(1f, 0.7f, 0.9f, 0.6f)
        var step = 0
        return filtered { noise ->
            val now = (step++ % size) / size.toFloat()
            var wave = 0f
            for (k in starts.indices) {
                val since = ((now - starts[k] + 1) % 1) * seconds
                wave += heights[k] * if (since < 2.5f) (1 - cos(PI.toFloat() * since / 2.5f)) / 2 else exp(-(since - 2.5f) / 2.6f)
            }
            low(low(noise, 300 + 2_200 * wave, 0), 5_000f, 1) * (0.12f + wave) + low(noise, 90f, 2) * 0.8f
        }
    }

    private fun wind(): FloatArray {
        var step = 0
        return filtered { noise ->
            val i = step++
            val gust = 0.5f + 0.25f * swing(i, 3) + 0.15f * swing(i, 5, 0.4f) + 0.1f * swing(i, 11, 0.7f)
            val high = low(low(noise, 250 + 650 * gust, 0), 250 + 650 * gust, 1)
            (high - low(high, 120 + 200 * gust, 2)) * (0.25f + gust * gust * 2.2f)
        }
    }

    /** A soft chord. Every tone swells at its own speed. */
    private fun tones(): FloatArray {
        val chord = floatArrayOf(110f, 165f, 220f, 277.2f, 330f)
        return FloatArray(size + fade) { i ->
            var sum = 0f
            for ((k, tone) in chord.withIndex()) {
                // A whole number of waves in the loop, so end and start fit.
                val times = (tone * seconds).toInt()
                sum += (0.55f + 0.45f * swing(i, k + 2, k * 0.23f)) * swing(i, times, k * 0.37f) / (1 + k * 0.6f)
            }
            sum
        }
    }

    companion object {
        const val RATE = 32_000
        private const val LOUDNESS = 0.16f
        val NAMES = setOf("rain", "ocean", "wind", "white", "deep", "tones")
    }
}
