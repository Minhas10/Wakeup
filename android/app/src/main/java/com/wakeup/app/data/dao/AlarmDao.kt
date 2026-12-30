package com.wakeup.app.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Update
import com.wakeup.app.data.entity.AlarmEntity

@Dao
interface AlarmDao {
    @Query("SELECT * FROM alarms ORDER BY hour, minute, id")
    suspend fun getAll(): List<AlarmEntity>

    @Query("SELECT * FROM alarms WHERE id = :id")
    suspend fun get(id: Long): AlarmEntity?

    @Insert
    suspend fun insert(alarm: AlarmEntity): Long

    @Update
    suspend fun update(alarm: AlarmEntity)

    @Query("UPDATE alarms SET soundRef = :new WHERE soundRef = :old")
    suspend fun replaceSound(old: String, new: String)

    /** Returns the number of deleted rows. */
    @Query("DELETE FROM alarms WHERE id = :id")
    suspend fun delete(id: Long): Int
}
