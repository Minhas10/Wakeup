package com.wakeup.app.alarm

import androidx.room.withTransaction
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.entity.AlarmOccurrenceEntity
import com.wakeup.app.data.entity.AlarmOccurrenceEntity.Companion.CHECKING
import com.wakeup.app.data.entity.AlarmOccurrenceEntity.Companion.EMERGENCY
import com.wakeup.app.data.entity.AlarmOccurrenceEntity.Companion.MISSED
import com.wakeup.app.data.entity.AlarmOccurrenceEntity.Companion.RINGING
import com.wakeup.app.data.entity.AlarmOccurrenceEntity.Companion.SNOOZED
import com.wakeup.app.data.entity.AlarmOccurrenceEntity.Companion.STOPPED
import com.wakeup.app.data.entity.AlarmOccurrenceEntity.Companion.TIMED_OUT
import com.wakeup.app.data.entity.MissionAttemptEntity
import com.wakeup.app.data.entity.MissionAttemptEntity.Companion.COMPLETED
import com.wakeup.app.data.entity.MissionAttemptEntity.Companion.REPLACED
import com.wakeup.app.data.entity.MissionAttemptEntity.Companion.STARTED
import java.time.Clock

private const val MINUTE = 60_000L

/** An active session together with the settings of its alarm. */
data class ActiveAlarm(
    val occurrence: AlarmOccurrenceEntity,
    val alarm: AlarmEntity,
    /** The mission sequence in its running order. */
    val missions: List<AlarmMissionEntity> = emptyList(),
    /** Ids of the missions finished since the last snooze or wake-up check. */
    val done: Set<Long?> = emptySet(),
    /** The phone asks "Are you awake?" right now. */
    val asking: Boolean = false,
    /** Nobody answered for [AlarmOccurrenceManager.REMIND_TIME], so the question makes its sound again. */
    val reminding: Boolean = false,
) {
    /** When something happens next with a snoozed or checked session. */
    val nextAt get() = occurrence.ringAt?.let { if (asking) it + AlarmOccurrenceManager.ANSWER_TIME else it }

    /** When the phone must look at this session again. */
    val wakeAt get() = if (asking && !reminding) occurrence.ringAt?.plus(AlarmOccurrenceManager.REMIND_TIME) else nextAt

    val snoozesLeft get() = (alarm.snoozeLimit - occurrence.snoozeCount).coerceAtLeast(0)
    val openMissions get() = missions.filter { it.id !in done }

    /** Snooze costs one mission. */
    val snoozable get() = missions.isEmpty() || openMissions.size < missions.size

    /** The normal Stop button works only without open missions. A test that has not rung yet can always be cancelled. */
    val stoppable get() = openMissions.isEmpty() || (occurrence.test && occurrence.startedAt == null)
}

/** What should be true on the phone right now. */
data class AlarmPlan(
    val alarms: List<AlarmEntity>,
    /** Oldest first. Only the first one plays; the next one follows when it ends. */
    val ringing: List<ActiveAlarm>,
    val snoozed: List<ActiveAlarm>,
    /** Stopped by the user, but the wake-up check is not answered yet. */
    val checking: List<ActiveAlarm>,
    /** Sessions that ended just now without the user. */
    val unanswered: List<AlarmOccurrenceEntity>,
)

/** Database rules for ringing sessions. It never touches sound, notifications or AlarmManager. */
class AlarmOccurrenceManager(private val db: AppDatabase, private val clock: () -> Clock) {
    private val occurrences get() = db.occurrences()

    /**
     * Compares the database with the clock and moves everything to its correct state. It may run at any
     * time and any number of times: a second run changes nothing.
     */
    suspend fun settle(): AlarmPlan = db.withTransaction {
        val clock = clock()
        val now = clock.millis()
        val unanswered = mutableListOf<AlarmOccurrenceEntity>()
        occurrences.deleteFinishedAfter(now + MINUTE)
        val alarms = db.alarms().getAll().map { settle(it, clock, unanswered) }
        val byId = alarms.associateBy { it.id }
        val active = occurrences.getActive().mapNotNull { row ->
            val alarm = byId[row.alarmId]
            if (alarm == null) {
                finish(row, STOPPED, now)
                null
            } else {
                settle(row, alarm, now, unanswered)?.let {
                    val asked = if (it.outcome == CHECKING) now - (it.ringAt ?: now) else -1
                    withMissions(it, alarm).copy(asking = asked >= 0, reminding = asked >= REMIND_TIME)
                }
            }
        }
        fun having(outcome: String) = active.filter { it.occurrence.outcome == outcome }
        AlarmPlan(alarms, having(RINGING), having(SNOOZED), having(CHECKING), unanswered)
    }

    /** Starts a session for an alarm that is due, and finds the next ringing time. */
    private suspend fun settle(old: AlarmEntity, clock: Clock, unanswered: MutableList<AlarmOccurrenceEntity>): AlarmEntity {
        val now = clock.millis()
        val armed = old.armedFor?.takeIf { old.enabled }
        // A time-zone change can move a one-time alarm into the past.
        val skipped = old.repeatMask == 0 && AlarmCalculator.nextTrigger(old, clock) == null
        var alarm = old
        if (armed != null && (armed <= now || skipped)) {
            val rings = armed in (now - LATE_LIMIT)..now
            val row = AlarmOccurrenceEntity(
                alarmId = old.id,
                scheduledAt = minOf(armed, now),
                startedAt = if (rings) now else null,
                outcome = if (rings) RINGING else MISSED,
                createdAt = now,
                label = old.label,
                ringAt = if (rings) now else null,
            )
            val id = occurrences.insert(row)
            if (id != -1L && !rings) unanswered += row.copy(id = id)
            if (old.repeatMask == 0) alarm = old.copy(enabled = false, oneShotDate = null)
        }
        alarm = alarm.copy(armedFor = AlarmCalculator.nextTrigger(alarm, clock)?.toEpochMilli())
        if (alarm != old) db.alarms().update(alarm)
        return alarm
    }

    /** Returns the row if the session goes on, or null if it ended. */
    private suspend fun settle(
        row: AlarmOccurrenceEntity,
        alarm: AlarmEntity,
        now: Long,
        unanswered: MutableList<AlarmOccurrenceEntity>,
    ): AlarmOccurrenceEntity? {
        if (row.outcome == CHECKING) return settleCheck(row, alarm, now)
        val ringAt = row.ringAt ?: now
        val snoozed = row.outcome == SNOOZED
        // The clock was set back: do not wait longer than one snooze, and count the ring from now.
        val latest = if (snoozed) now + maxOf(alarm.snoozeMinutes * MINUTE, TEST_DELAY) else now
        val late = now - ringAt
        return when {
            ringAt > latest -> row.copy(ringAt = latest).also { occurrences.update(it) }
            snoozed && late < 0 -> row
            snoozed && late <= LATE_LIMIT ->
                row.copy(outcome = RINGING, ringAt = now, startedAt = row.startedAt ?: now).also { occurrences.update(it) }
            !snoozed && late < alarm.autoDismissMinutes * MINUTE -> row
            else -> {
                val ended = finish(row, TIMED_OUT, now)
                if (!row.test) unanswered += ended
                null
            }
        }
    }

    /** Waits, asks, and rings again if nobody answered. A phone that was off for long does not ring at a wrong time. */
    private suspend fun settleCheck(row: AlarmOccurrenceEntity, alarm: AlarmEntity, now: Long): AlarmOccurrenceEntity? {
        val askAt = row.ringAt ?: now
        // The clock was set back.
        val latest = now + alarm.wakeCheckMinutes * MINUTE
        val late = now - askAt
        return when {
            askAt > latest -> row.copy(ringAt = latest).also { occurrences.update(it) }
            late < ANSWER_TIME -> row
            late <= ANSWER_TIME + LATE_LIMIT ->
                row.copy(outcome = RINGING, ringAt = now, stoppedAt = null).also { occurrences.update(it) }
            else -> {
                finish(row, STOPPED, now)
                null
            }
        }
    }

    /**
     * Does nothing if no mission is done yet, if it is not ringing, or if no snooze is left, for example after a
     * double tap. [missionsPossible]: see [stop].
     */
    suspend fun snooze(id: Long, missionsPossible: Boolean = true): Unit = db.withTransaction {
        val active = active(id) ?: return@withTransaction
        if (active.canSnooze && (active.snoozable || !missionsPossible)) snooze(active)
    }

    private val ActiveAlarm.canSnooze get() = occurrence.outcome == RINGING && snoozesLeft > 0

    private suspend fun snooze(active: ActiveAlarm) {
        val row = active.occurrence
        val now = clock().millis()
        occurrences.update(
            row.copy(
                outcome = SNOOZED,
                snoozeCount = row.snoozeCount + 1,
                ringingDurationMs = row.ringingDurationMs + ringTime(row, now),
                ringAt = now + active.alarm.snoozeMinutes * MINUTE,
            ),
        )
    }

    /**
     * Ends a ringing or snoozed session. Does nothing if it has already ended or if missions are still open.
     * [missionsPossible] is false before the first unlock after a restart, when the app screens cannot open.
     */
    suspend fun stop(id: Long, missionsPossible: Boolean = true): Unit = db.withTransaction {
        val active = active(id) ?: return@withTransaction
        if (active.stoppable || !missionsPossible) stopped(active, clock().millis())
    }

    /** The user stopped it. With a wake-up check the session goes on quietly, at most [MAX_CHECKS] times. */
    private suspend fun stopped(active: ActiveAlarm, now: Long) {
        val row = active.occurrence
        val minutes = active.alarm.wakeCheckMinutes
        if (minutes == 0 || row.test || row.checkCount >= MAX_CHECKS) {
            finish(row, STOPPED, now)
            return
        }
        occurrences.update(
            row.copy(
                outcome = CHECKING,
                checkCount = row.checkCount + 1,
                stoppedAt = now,
                ringingDurationMs = row.ringingDurationMs + ringTime(row, now),
                ringAt = now + minutes * MINUTE,
            ),
        )
    }

    /** The answer to "Are you awake?". It counts only after the question, so nobody can answer it half asleep in advance. */
    suspend fun confirmAwake(id: Long): Unit = db.withTransaction {
        val row = occurrences.get(id)?.takeIf { it.outcome == CHECKING } ?: return@withTransaction
        val now = clock().millis()
        if ((row.ringAt ?: now) <= now) finish(row, STOPPED, now)
    }

    /** Always works. The history shows that the missions were not finished. */
    suspend fun emergencyStop(id: Long): Unit = db.withTransaction {
        active(id)?.let { finish(it.occurrence, EMERGENCY, clock().millis()) }
    }

    suspend fun startMission(id: Long, missionId: Long): Unit = db.withTransaction {
        val active = active(id) ?: return@withTransaction
        val mission = active.openMissions.firstOrNull()?.takeIf { it.id == missionId } ?: return@withTransaction
        db.attempts().insert(newAttempt(active, mission))
    }

    /** Only the next open mission can be finished. The last one ends the session, or any one snoozes it if [snooze] is set. */
    suspend fun completeMission(
        id: Long,
        missionId: Long,
        attempts: Int,
        score: Int,
        replaced: Boolean,
        snooze: Boolean = false,
    ): Unit = db.withTransaction {
        val active = active(id) ?: return@withTransaction
        val mission = active.openMissions.firstOrNull()?.takeIf { it.id == missionId } ?: return@withTransaction
        db.attempts().insert(newAttempt(active, mission))
        val row = db.attempts().getAll(id).first { it.missionId == missionId && it.round == active.occurrence.round }
        val now = clock().millis()
        val status = if (replaced) REPLACED else COMPLETED
        db.attempts().update(row.copy(status = status, attempts = attempts, score = score, completedAt = now))
        when {
            snooze && active.canSnooze -> snooze(active)
            active.openMissions.size == 1 -> stopped(active, now)
        }
    }

    private fun newAttempt(active: ActiveAlarm, mission: AlarmMissionEntity) = MissionAttemptEntity(
        occurrenceId = active.occurrence.id,
        missionId = mission.id,
        missionType = mission.missionType,
        status = STARTED,
        startedAt = clock().millis(),
        round = active.occurrence.round,
    )

    /** Missions are needed again after each snooze and each unanswered wake-up check. */
    private val AlarmOccurrenceEntity.round get() = snoozeCount + checkCount

    private suspend fun active(id: Long): ActiveAlarm? {
        val row = occurrences.get(id)?.takeIf { it.outcome in ACTIVE } ?: return null
        return row.alarmId?.let { db.alarms().get(it) }?.let { withMissions(row, it) }
    }

    private suspend fun withMissions(row: AlarmOccurrenceEntity, alarm: AlarmEntity) = ActiveAlarm(
        row,
        alarm,
        db.missions().getForAlarm(alarm.id).filter { it.enabled },
        db.attempts().getAll(row.id).filter { it.status != STARTED && it.round == row.round }.map { it.missionId }.toSet(),
    )

    suspend fun endFor(alarmId: Long) {
        for (row in occurrences.getActive()) if (row.alarmId == alarmId) finish(row, STOPPED, clock().millis())
    }

    /** Rings the saved alarm shortly, so the user can lock the phone and see that it works. */
    suspend fun startTest(alarmId: Long): Unit = db.withTransaction {
        val alarm = db.alarms().get(alarmId) ?: return@withTransaction
        // Replaces an older test, but never a real snooze.
        for (row in occurrences.getActive()) if (row.test) occurrences.delete(row.id)
        val now = clock().millis()
        occurrences.insert(
            AlarmOccurrenceEntity(
                alarmId = alarmId,
                scheduledAt = now + TEST_DELAY,
                outcome = SNOOZED,
                createdAt = now,
                label = alarm.label,
                ringAt = now + TEST_DELAY,
                test = true,
            ),
        )
    }

    private suspend fun finish(row: AlarmOccurrenceEntity, outcome: String, now: Long): AlarmOccurrenceEntity {
        val ended = row.copy(
            outcome = outcome,
            // A wake-up check comes after the real end.
            stoppedAt = if (row.outcome == CHECKING) row.stoppedAt else now,
            ringingDurationMs = row.ringingDurationMs + ringTime(row, now),
            ringAt = null,
        )
        if (row.test) occurrences.delete(row.id) else occurrences.update(ended)
        return ended
    }

    private fun ringTime(row: AlarmOccurrenceEntity, now: Long) =
        if (row.outcome == RINGING) (now - (row.ringAt ?: now)).coerceAtLeast(0) else 0

    companion object {
        /** An alarm that comes later than this is reported as missed instead of ringing at a wrong time. */
        const val LATE_LIMIT = 10 * MINUTE
        const val TEST_DELAY = 10_000L
        /** Time to answer "Are you awake?" before the alarm rings again. */
        const val ANSWER_TIME = 2 * MINUTE
        /** The question makes its sound a second time after this. */
        const val REMIND_TIME = MINUTE
        const val MAX_CHECKS = 3
        private val ACTIVE = setOf(RINGING, SNOOZED)
    }
}
