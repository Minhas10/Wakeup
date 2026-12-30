package com.wakeup.app.sleep

import kotlin.math.sqrt

private const val GRAVITY_TIME = 1f
/** Above the noise of the sensor and above calm breathing, in m/s². Turning over in bed is stronger. */
private const val LIMIT = 0.15f

/** Counts the seconds in which the bed moved the phone. */
class MovementMeter {
    private val gravity = FloatArray(3)
    private var last = 0L
    private var second = 0L
    private var strongest = 0f
    private var moving = 0

    /** [time] is in nanoseconds. */
    fun add(x: Float, y: Float, z: Float, time: Long) {
        val now = floatArrayOf(x, y, z)
        if (last == 0L) now.copyInto(gravity)
        val share = ((time - last).coerceAtLeast(0) / 1e9f).let { it / (GRAVITY_TIME + it) }
        last = time
        val change = FloatArray(3) { now[it] - gravity[it] }
        for (i in 0..2) gravity[i] += change[i] * share
        if (time / 1_000_000_000 != second) {
            endSecond()
            second = time / 1_000_000_000
        }
        strongest = maxOf(strongest, sqrt(change[0] * change[0] + change[1] * change[1] + change[2] * change[2]))
    }

    /** The moving seconds since the last call. */
    fun take(): Int {
        endSecond()
        return moving.coerceAtMost(60).also { moving = 0 }
    }

    private fun endSecond() {
        if (strongest > LIMIT) moving++
        strongest = 0f
    }
}
