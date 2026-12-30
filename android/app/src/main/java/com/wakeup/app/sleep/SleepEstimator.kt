package com.wakeup.app.sleep

import kotlin.math.roundToInt

private const val MINUTE = 60_000L
/** How much the minutes around a minute count. One turn in bed is normal and does not mean awake. */
private val WEIGHTS = floatArrayOf(0.1f, 0.2f, 0.4f, 0.2f, 0.1f)
/** Moving seconds in an average minute. */
private const val RESTLESS = 5f
private const val CALM_TO_SLEEP = 10
private const val SHORTEST_AWAKE = 3
private const val CALM_BETWEEN = 2

/** A part of the night, in milliseconds since 1970. */
data class Part(val from: Long, val to: Long)

/** Everything is null if the phone did not feel enough to say something. */
data class SleepEstimate(
    val sleepMs: Long? = null,
    val latencyMs: Long? = null,
    val awakeMs: Long? = null,
    val score: Int? = null,
    val awake: List<Part> = emptyList(),
)

/**
 * A simple guess from movement: long calm means asleep, movement for several minutes means awake. Somebody who lies
 * awake without moving looks asleep. It is no medical measurement, and it knows nothing about sleep stages.
 */
object SleepEstimator {
    /** [moving]: start of a minute and its moving seconds. [gaps]: times without tracking. */
    fun estimate(start: Long, end: Long, moving: List<Pair<Long, Int>>, gaps: List<Part>): SleepEstimate {
        val size = ((end - start) / MINUTE).toInt()
        if (size < CALM_TO_SLEEP) return SleepEstimate()
        val seconds = FloatArray(size)
        for ((time, value) in moving) ((time - start) / MINUTE).toInt().takeIf { it in 0 until size }?.let { seconds[it] += value }
        val known = BooleanArray(size) { i ->
            val middle = start + i * MINUTE + MINUTE / 2
            gaps.none { middle >= it.from && middle < it.to }
        }
        val tracked = known.count { it }
        // Everybody moves some times in a night. No movement at all means that the phone was not on the bed.
        val moved = seconds.count { it > 0 }
        if (tracked * 2 < size || moved * 120 < tracked) return SleepEstimate()

        val restless = BooleanArray(size) { i ->
            var sum = 0f
            for (j in WEIGHTS.indices) seconds.getOrNull(i + j - 2)?.let { sum += it * WEIGHTS[j] }
            sum >= RESTLESS
        }
        val asleepAt = (0..size - CALM_TO_SLEEP).firstOrNull { from -> (from until from + CALM_TO_SLEEP).all { known[it] && !restless[it] } }
        if (asleepAt == null) return SleepEstimate(sleepMs = 0, latencyMs = tracked * MINUTE, awakeMs = 0)

        val awake = awakeParts(restless, known, asleepAt)
        val awakeMinutes = awake.sumOf { it.count { minute -> known[minute] } }
        val after = (asleepAt until size).count { known[it] }
        val latency = (0 until asleepAt).count { known[it] }
        val sleep = after - awakeMinutes
        return SleepEstimate(
            sleepMs = sleep * MINUTE,
            latencyMs = latency * MINUTE,
            awakeMs = awakeMinutes * MINUTE,
            score = if (tracked * 10 >= size * 8) score(sleep, latency, awakeMinutes) else null,
            awake = awake.map { Part(start + it.first * MINUTE, start + (it.last + 1) * MINUTE) },
        )
    }

    private fun awakeParts(restless: BooleanArray, known: BooleanArray, from: Int): List<IntRange> {
        val parts = ArrayList<IntRange>()
        for (minute in from until restless.size) {
            if (!restless[minute] || !known[minute]) continue
            val last = parts.lastOrNull()
            if (last != null && minute - last.last <= CALM_BETWEEN + 1) parts[parts.size - 1] = last.first..minute else parts += minute..minute
        }
        return parts.filter { it.count() >= SHORTEST_AWAKE }
    }

    /**
     * From 0 to 100: up to 50 points for seven hours of sleep, 20 for falling asleep within 20 minutes (none after an
     * hour), and 30 for being awake less than 5% of the night (none from 30%).
     */
    internal fun score(sleep: Int, latency: Int, awake: Int): Int {
        fun part(value: Float, best: Float, worst: Float) = ((worst - value) / (worst - best)).coerceIn(0f, 1f)
        val awakeShare = if (sleep + awake == 0) 1f else awake.toFloat() / (sleep + awake)
        return (50 * (sleep / 420f).coerceAtMost(1f) + 20 * part(latency.toFloat(), 20f, 60f) + 30 * part(awakeShare, 0.05f, 0.3f)).roundToInt()
    }
}
