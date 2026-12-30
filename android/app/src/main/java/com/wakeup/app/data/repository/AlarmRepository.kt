package com.wakeup.app.data.repository

import androidx.room.withTransaction
import com.wakeup.app.alarm.AlarmCalculator
import com.wakeup.app.alarm.AlarmOccurrenceManager
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import java.time.Clock

class AlarmNotFoundException(id: Long) : Exception("Alarm $id does not exist")

/** All alarm changes go through here. The clock is read on each call, so a new time zone is used at once. */
class AlarmRepository(
    private val db: AppDatabase,
    private val clock: () -> Clock = Clock::systemDefaultZone,
) {
    suspend fun getAll(): List<AlarmEntity> = db.alarms().getAll()

    suspend fun get(id: Long): AlarmEntity = db.alarms().get(id) ?: throw AlarmNotFoundException(id)

    fun nextTriggerAt(alarm: AlarmEntity): Long? = AlarmCalculator.nextTrigger(alarm, clock())?.toEpochMilli()

    suspend fun create(alarm: AlarmEntity, missions: List<AlarmMissionEntity> = emptyList()): AlarmEntity =
        db.withTransaction {
            val row = prepare(alarm.copy(id = 0, createdAt = clock().millis()))
            val saved = row.copy(id = db.alarms().insert(row))
            setMissions(saved.id, missions)
            saved
        }

    /** The missions change only if [missions] is given. Both are saved together or not at all. */
    suspend fun update(
        id: Long,
        missions: List<AlarmMissionEntity>? = null,
        change: (AlarmEntity) -> AlarmEntity,
    ): AlarmEntity = db.withTransaction {
        val old = get(id)
        val row = prepare(change(old).copy(id = id, createdAt = old.createdAt))
        // A snooze belongs to the old settings. The new ones start fresh.
        AlarmOccurrenceManager(db, clock).endFor(id)
        db.alarms().update(row)
        if (missions != null) setMissions(id, missions)
        row
    }

    /** The history stays. Only the link to the alarm is removed. */
    suspend fun delete(id: Long) = db.withTransaction {
        AlarmOccurrenceManager(db, clock).endFor(id)
        if (db.alarms().delete(id) == 0) throw AlarmNotFoundException(id)
    }

    /** The copy starts turned off, so two equal alarms never ring together by surprise. */
    suspend fun duplicate(id: Long): AlarmEntity = db.withTransaction {
        create(get(id).copy(enabled = false), db.missions().getForAlarm(id))
    }

    suspend fun getMissions(alarmId: Long): List<AlarmMissionEntity> = db.withTransaction {
        get(alarmId)
        db.missions().getForAlarm(alarmId)
    }

    /** Replaces the whole sequence. The list order becomes the running order. */
    private suspend fun setMissions(alarmId: Long, missions: List<AlarmMissionEntity>) {
        db.missions().deleteForAlarm(alarmId)
        db.missions().insertAll(
            missions.mapIndexed { index, mission -> mission.copy(id = 0, alarmId = alarmId, sortOrder = index) },
        )
    }

    private fun prepare(alarm: AlarmEntity): AlarmEntity {
        val clock = clock()
        val oneShot = alarm.enabled && alarm.repeatMask == 0
        return alarm.copy(
            oneShotDate = if (oneShot) AlarmCalculator.oneShotDate(alarm.hour, alarm.minute, clock).toString() else null,
            timeZoneId = clock.zone.id,
            updatedAt = clock.millis(),
            // The alarm engine sets this when it gives the new time to Android.
            armedFor = null,
        )
    }
}
