package com.wakeup.app.data.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

/** Progress of one mission in one round. After a crash, finished missions stay finished. After a snooze or a wake-up check a new round begins. */
@Entity(
    tableName = "mission_attempts",
    foreignKeys = [
        ForeignKey(
            entity = AlarmOccurrenceEntity::class,
            parentColumns = ["id"],
            childColumns = ["occurrenceId"],
            onDelete = ForeignKey.CASCADE,
        ),
        ForeignKey(
            entity = AlarmMissionEntity::class,
            parentColumns = ["id"],
            childColumns = ["missionId"],
            onDelete = ForeignKey.SET_NULL,
        ),
    ],
    indices = [Index(value = ["occurrenceId", "missionId", "round"], unique = true), Index("missionId")],
)
data class MissionAttemptEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val occurrenceId: Long,
    /** Null after the mission was changed or removed. */
    val missionId: Long?,
    /** Copied from the mission, so the history still knows what it was. */
    val missionType: String,
    val status: String,
    /** Number of answers given, right and wrong. */
    val attempts: Int = 0,
    /** Share of right answers in percent. Null until the mission is finished. */
    val score: Int? = null,
    val startedAt: Long,
    val completedAt: Long? = null,
    /** The number of snoozes and wake-up checks before it. */
    @ColumnInfo(defaultValue = "0") val round: Int = 0,
) {
    companion object {
        const val STARTED = "started"
        const val COMPLETED = "completed"
        /** Another mission was done instead, for example because the camera could not be used. */
        const val REPLACED = "replaced"
    }
}
