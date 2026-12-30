package com.wakeup.app.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import com.wakeup.app.data.entity.AlarmOccurrenceEntity

@Dao
interface AlarmOccurrenceDao {
    @Query("SELECT * FROM alarm_occurrences WHERE id = :id")
    suspend fun get(id: Long): AlarmOccurrenceEntity?

    @Query("SELECT * FROM alarm_occurrences WHERE outcome IN ('ringing', 'snoozed', 'checking') ORDER BY ringAt, id")
    suspend fun getActive(): List<AlarmOccurrenceEntity>

    /** Finished sessions, newest first. */
    @Query("SELECT * FROM alarm_occurrences WHERE outcome NOT IN ('ringing', 'snoozed', 'checking') ORDER BY scheduledAt DESC, id DESC LIMIT :limit")
    suspend fun getHistory(limit: Int): List<AlarmOccurrenceEntity>

    /** Returns -1 if this alarm time already has a session. */
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(occurrence: AlarmOccurrenceEntity): Long

    @Update
    suspend fun update(occurrence: AlarmOccurrenceEntity)

    @Query("DELETE FROM alarm_occurrences WHERE id = :id")
    suspend fun delete(id: Long)

    /** Finished sessions "from the future" exist only after the clock was set back. They would block a real alarm. */
    @Query("DELETE FROM alarm_occurrences WHERE scheduledAt > :time AND outcome NOT IN ('ringing', 'snoozed', 'checking')")
    suspend fun deleteFinishedAfter(time: Long)
}
