package com.wakeup.app.data.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import org.json.JSONException
import org.json.JSONObject

/** One step in the mission sequence of an alarm. */
@Entity(
    tableName = "alarm_missions",
    foreignKeys = [
        ForeignKey(
            entity = AlarmEntity::class,
            parentColumns = ["id"],
            childColumns = ["alarmId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index(value = ["alarmId", "sortOrder"], unique = true)],
)
data class AlarmMissionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val alarmId: Long,
    val missionType: String,
    val sortOrder: Int,
    val configJson: String,
    val enabled: Boolean = true,
) {
    /** Damaged settings must never stop an alarm from being shown. The app then uses another mission. */
    fun settings(): JSONObject = try {
        JSONObject(configJson)
    } catch (_: JSONException) {
        JSONObject()
    }
}
