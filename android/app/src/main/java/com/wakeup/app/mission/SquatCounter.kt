package com.wakeup.app.mission

/** Heights in the camera picture. Zero is the top, so a lower part of the body has a larger number. */
data class Body(val shoulder: Float, val hip: Float, val knee: Float, val ankle: Float)

/** HIDDEN: the camera does not see the whole body. */
enum class SquatState { HIDDEN, STANDING, DOWN }

private const val DOWN_BELOW = 0.6f
private const val UP_ABOVE = 0.82f
private const val HOLD_UP = 250L
private const val HOLD_DOWN = 150L
private const val SHORTEST_DOWN = 300L
private const val LOST = 1_000L

/**
 * Counts squats. In a squat the hips come down to the knees, but the lower legs look as long as before. This is
 * true from the front and from the side. A squat counts after standing, going down and standing again.
 */
class SquatCounter {
    var count = 0
        private set
    var state = SquatState.HIDDEN
        private set
    private var bend = 1f
    private var seenAt = 0L
    private var next: SquatState? = null
    private var nextSince = 0L
    private var downSince = 0L
    private var stoodBefore = false

    /** Returns true if something changed. [body] is null if the camera is not sure. [time] is in milliseconds. */
    fun add(body: Body?, time: Long): Boolean {
        val now = body?.let(::bendOf) ?: return lost(time)
        bend = if (state == SquatState.HIDDEN && next == null) now else (bend + now) / 2
        seenAt = time
        val wanted = when {
            bend < DOWN_BELOW -> SquatState.DOWN
            bend > UP_ABOVE -> SquatState.STANDING
            // Between the limits nothing changes, so a small movement never counts.
            else -> state
        }
        if (wanted == state) {
            next = null
            return false
        }
        if (wanted != next) {
            next = wanted
            nextSince = time
        }
        if (time - nextSince < if (wanted == SquatState.DOWN) HOLD_DOWN else HOLD_UP) return false
        if (wanted == SquatState.DOWN) {
            // Sitting in front of the camera from the start is not a squat.
            stoodBefore = state == SquatState.STANDING
            downSince = nextSince
        } else if (state == SquatState.DOWN && stoodBefore && nextSince - downSince >= SHORTEST_DOWN) {
            count++
        }
        state = wanted
        next = null
        return true
    }

    /** One bad picture is normal. After a longer time the squat must start again. */
    private fun lost(time: Long): Boolean {
        if (state == SquatState.HIDDEN || time - seenAt <= LOST) return false
        state = SquatState.HIDDEN
        next = null
        return true
    }

    /** About 1 when standing, near 0 in a deep squat. Null if this is not an upright body. */
    private fun bendOf(body: Body): Float? {
        val lowerLeg = body.ankle - body.knee
        if (lowerLeg <= 0f || body.hip - body.shoulder < lowerLeg / 2) return null
        return (body.knee - body.hip) / lowerLeg
    }
}
