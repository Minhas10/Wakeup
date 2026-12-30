package com.wakeup.app.mission

import kotlin.math.sqrt

private const val GRAVITY_TIME = 0.25f
private const val GAP = 250_000_000L

/**
 * Counts strong movements of the phone. [strength] is the needed acceleration in m/s², without gravity.
 * One movement counts once: the force must drop before the next one, and at most four count per second.
 */
class ShakeDetector(private val strength: Float) {
    var count = 0
        private set
    private val gravity = FloatArray(3)
    private var lastSample = 0L
    private var lastShake = 0L
    private var calm = true

    /** Returns true if this accelerometer value finished a new shake. [time] is in nanoseconds. */
    fun add(x: Float, y: Float, z: Float, time: Long): Boolean {
        val values = floatArrayOf(x, y, z)
        if (lastSample == 0L) values.copyInto(gravity)
        // Gravity changes slowly, a shake changes fast. A slow average keeps only gravity.
        val seconds = (time - lastSample).coerceAtLeast(0) / 1e9f
        val keep = GRAVITY_TIME / (GRAVITY_TIME + seconds)
        lastSample = time
        var sum = 0f
        for (i in 0..2) {
            gravity[i] = keep * gravity[i] + (1 - keep) * values[i]
            sum += (values[i] - gravity[i]) * (values[i] - gravity[i])
        }
        val force = sqrt(sum)
        if (force < strength * 0.6f) calm = true
        if (force < strength || !calm || (lastShake != 0L && time - lastShake < GAP)) return false
        calm = false
        lastShake = time
        count++
        return true
    }

    companion object {
        val STRENGTHS = mapOf("easy" to 8f, "normal" to 12f, "hard" to 18f)
    }
}
