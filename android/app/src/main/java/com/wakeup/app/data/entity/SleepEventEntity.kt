package com.wakeup.app.data.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "sleep_events",
    foreignKeys = [
        ForeignKey(
            entity = SleepSessionEntity::class,
            parentColumns = ["id"],
            childColumns = ["sessionId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index("sessionId")],
)
data class SleepEventEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sessionId: Long,
    val eventType: String,
    val occurredAt: Long,
    val durationMs: Long,
    /** From 0 to 1, only for snoring. */
    val confidence: Float? = null,
    /** Always null: the app never saves sound. */
    val localFileRef: String? = null,
) {
    companion object {
        /** One minute with movement. The duration is the moving part of it. */
        const val MOVEMENT = "movement"
        /** The phone did not track in this time, for example because it stopped the app. */
        const val GAP = "gap"
        const val SNORE = "snore"
        /** Written at the end of the session by the estimate. */
        const val AWAKE = "awake"
    }
}
