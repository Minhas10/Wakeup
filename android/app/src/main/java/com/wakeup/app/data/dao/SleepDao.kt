package com.wakeup.app.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Update
import com.wakeup.app.data.entity.SleepEventEntity
import com.wakeup.app.data.entity.SleepSessionEntity

@Dao
interface SleepDao {
    @Query("SELECT * FROM sleep_sessions WHERE endedAt IS NULL ORDER BY id DESC LIMIT 1")
    suspend fun getOpen(): SleepSessionEntity?

    @Query("SELECT * FROM sleep_sessions WHERE id = :id")
    suspend fun get(id: Long): SleepSessionEntity?

    /** Finished sessions, newest first. */
    @Query("SELECT * FROM sleep_sessions WHERE endedAt IS NOT NULL ORDER BY startedAt DESC, id DESC LIMIT :limit")
    suspend fun getFinished(limit: Int): List<SleepSessionEntity>

    @Insert
    suspend fun insert(session: SleepSessionEntity): Long

    @Update
    suspend fun update(session: SleepSessionEntity)

    @Query("UPDATE sleep_sessions SET lastSeenAt = :time WHERE id = :id AND endedAt IS NULL")
    suspend fun seen(id: Long, time: Long)

    /** Returns the number of deleted rows. The events go with their session. */
    @Query("DELETE FROM sleep_sessions WHERE id = :id")
    suspend fun delete(id: Long): Int

    @Query("SELECT * FROM sleep_events WHERE sessionId = :sessionId ORDER BY occurredAt, id")
    suspend fun getEvents(sessionId: Long): List<SleepEventEntity>

    @Insert
    suspend fun insertEvents(events: List<SleepEventEntity>)
}
