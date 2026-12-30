package com.wakeup.app.sleep

import androidx.room.withTransaction
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.SleepEventEntity
import com.wakeup.app.data.entity.SleepSessionEntity

class SleepNotFoundException(id: Long) : Exception("Sleep session $id does not exist")

/** All changes of sleep records. There is never more than one open session. */
class SleepRepository(private val db: AppDatabase) {
    private val sleep = db.sleep()

    suspend fun getOpen() = sleep.getOpen()
    suspend fun getFinished(limit: Int) = sleep.getFinished(limit)
    suspend fun getEvents(id: Long) = sleep.getEvents(id)
    suspend fun get(id: Long) = sleep.get(id) ?: throw SleepNotFoundException(id)

    suspend fun delete(id: Long) {
        if (sleep.delete(id) == 0) throw SleepNotFoundException(id)
    }

    suspend fun start(mode: String, snoring: Boolean, now: Long): SleepSessionEntity = db.withTransaction {
        sleep.getOpen() ?: SleepSessionEntity(startedAt = now, trackingMode = mode, audioEnabled = snoring, lastSeenAt = now)
            .let { it.copy(id = sleep.insert(it)) }
    }

    /** Saves the last minute. A longer time since the last one was not tracked. */
    suspend fun minute(id: Long, movingSeconds: Int, now: Long) = db.withTransaction {
        val session = sleep.get(id)?.takeIf { it.endedAt == null } ?: return@withTransaction
        if (saveGap(session, now)) return@withTransaction
        if (movingSeconds > 0) {
            sleep.insertEvents(listOf(SleepEventEntity(sessionId = id, eventType = SleepEventEntity.MOVEMENT, occurredAt = session.lastSeenAt, durationMs = movingSeconds * 1000L)))
        }
        sleep.seen(id, now)
    }

    suspend fun snored(id: Long, episode: SnoreEpisodes.Episode) = sleep.insertEvents(
        listOf(SleepEventEntity(sessionId = id, eventType = SleepEventEntity.SNORE, occurredAt = episode.from, durationMs = episode.to - episode.from, confidence = episode.confidence)),
    )

    /** Ends the session and writes the estimate. Returns null if it was too short, then nothing is kept. */
    suspend fun finish(id: Long, now: Long): SleepSessionEntity? = db.withTransaction {
        val open = get(id)
        if (open.endedAt != null) return@withTransaction open
        // Only after the clock was set back could the end be before the start.
        val end = maxOf(now, open.startedAt)
        if (end - open.startedAt < SHORTEST) {
            sleep.delete(id)
            return@withTransaction null
        }
        saveGap(open, end)
        val events = sleep.getEvents(id)
        fun parts(type: String) = events.filter { it.eventType == type }.map { Part(it.occurredAt, it.occurredAt + it.durationMs) }
        val estimate = if (open.trackingMode == SleepSessionEntity.TIME) {
            SleepEstimate()
        } else {
            val moving = events.filter { it.eventType == SleepEventEntity.MOVEMENT }.map { it.occurredAt to (it.durationMs / 1000).toInt() }
            SleepEstimator.estimate(open.startedAt, end, moving, parts(SleepEventEntity.GAP))
        }
        sleep.insertEvents(estimate.awake.map { SleepEventEntity(sessionId = id, eventType = SleepEventEntity.AWAKE, occurredAt = it.from, durationMs = it.to - it.from) })
        open.copy(
            endedAt = end,
            lastSeenAt = end,
            estimatedSleepMs = estimate.sleepMs,
            sleepLatencyMs = estimate.latencyMs,
            awakeDurationMs = estimate.awakeMs,
            sleepScore = estimate.score,
        ).also { sleep.update(it) }
    }

    private suspend fun saveGap(session: SleepSessionEntity, now: Long): Boolean {
        val length = now - session.lastSeenAt
        if (length <= LONGEST_PAUSE) return false
        sleep.insertEvents(listOf(SleepEventEntity(sessionId = session.id, eventType = SleepEventEntity.GAP, occurredAt = session.lastSeenAt, durationMs = length)))
        sleep.seen(session.id, now)
        return true
    }

    companion object {
        const val SHORTEST = 10 * 60_000L
        private const val LONGEST_PAUSE = 3 * 60_000L
    }
}
