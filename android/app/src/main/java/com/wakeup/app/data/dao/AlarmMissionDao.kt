package com.wakeup.app.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import com.wakeup.app.data.entity.AlarmMissionEntity

@Dao
interface AlarmMissionDao {
    @Query("SELECT * FROM alarm_missions WHERE alarmId = :alarmId ORDER BY sortOrder")
    suspend fun getForAlarm(alarmId: Long): List<AlarmMissionEntity>

    @Query("SELECT * FROM alarm_missions WHERE missionType = :type")
    suspend fun getOfType(type: String): List<AlarmMissionEntity>

    @Insert
    suspend fun insertAll(missions: List<AlarmMissionEntity>)

    @Query("DELETE FROM alarm_missions WHERE alarmId = :alarmId")
    suspend fun deleteForAlarm(alarmId: Long)
}
