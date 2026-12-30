package com.wakeup.app.mission

import kotlin.math.sqrt

private const val GRAVITY_TIME = 1f
private const val SMOOTH_TIME = 0.05f
private const val PUSH = 0.7f
private const val SHORTEST = 280_000_000L
private const val LONGEST = 1_500_000_000L
private const val RHYTHM = 4

/**
 * Finds steps in accelerometer values, for phones without a step sensor or without its permission.
 * A step is a soft push up and down. Only a rhythm counts: the first steps wait until four follow each other.
 */
class StepDetector {
    private var gravity = 0f
    private val smooth = FloatArray(2)
    private var lastSample = 0L
    private var lastPush = 0L
    private var low = true
    private val waiting = ArrayList<Long>()

    /** Returns the times of the new steps, often none. [time] is in nanoseconds. */
    fun add(x: Float, y: Float, z: Float, time: Long): List<Long> {
        val force = sqrt(x * x + y * y + z * z)
        if (lastSample == 0L) {
            gravity = force
            smooth.fill(force)
        }
        val seconds = (time - lastSample).coerceAtLeast(0) / 1e9f
        lastSample = time
        fun average(old: Float, new: Float, over: Float) = old + (new - old) * (seconds / (over + seconds))
        gravity = average(gravity, force, GRAVITY_TIME)
        // Two times smooth, so the vibration of the alarm does not look like steps.
        smooth[0] = average(smooth[0], force, SMOOTH_TIME)
        smooth[1] = average(smooth[1], smooth[0], SMOOTH_TIME)
        val push = smooth[1] - gravity
        if (push < 0) low = true
        if (push < PUSH || !low) return emptyList()
        low = false
        val gap = time - lastPush
        if (gap < SHORTEST) return emptyList()
        if (gap > LONGEST) waiting.clear()
        lastPush = time
        waiting += time
        if (waiting.size < RHYTHM) return emptyList()
        // From now on the rhythm is known, and every step counts at once.
        val steps = if (waiting.size == RHYTHM) waiting.toList() else listOf(time)
        return steps
    }
}

/** Number of steps, and how long the user really walked. Standing still does not count as walking. */
class WalkCounter {
    var steps = 0
        private set
    var walkedMillis = 0L
        private set
    private var last = 0L

    fun add(time: Long) {
        steps++
        val gap = (time - last) / 1_000_000
        if (last != 0L && gap in 0..PAUSE) walkedMillis += gap
        last = time
    }

    private companion object {
        const val PAUSE = 2_500L
    }
}
