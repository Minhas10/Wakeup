package com.wakeup.app.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import com.wakeup.app.data.entity.MissionAttemptEntity

@Dao
interface MissionAttemptDao {
    @Query("SELECT * FROM mission_attempts WHERE occurrenceId = :occurrenceId ORDER BY id")
    suspend fun getAll(occurrenceId: Long): List<MissionAttemptEntity>

    /** The missions of the sessions that [AlarmOccurrenceDao.getHistory] returns for the same limit. */
    @Query(
        "SELECT * FROM mission_attempts WHERE occurrenceId IN (SELECT id FROM alarm_occurrences " +
            "WHERE outcome NOT IN ('ringing', 'snoozed', 'checking') ORDER BY scheduledAt DESC, id DESC LIMIT :limit) ORDER BY id",
    )
    suspend fun getForHistory(limit: Int): List<MissionAttemptEntity>

    /** Opening a mission a second time keeps the first start time. */
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(attempt: MissionAttemptEntity): Long

    @Update
    suspend fun update(attempt: MissionAttemptEntity)
}
