package com.wakeup.app.data.entity

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/** One night or nap. All sleep values are estimates from movement, never measurements. */
@Entity(tableName = "sleep_sessions", indices = [Index("startedAt")])
data class SleepSessionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val startedAt: Long,
    /** Null while the user sleeps. */
    val endedAt: Long? = null,
    /** The four estimates are null if there was not enough movement data for them. */
    val estimatedSleepMs: Long? = null,
    val sleepLatencyMs: Long? = null,
    val awakeDurationMs: Long? = null,
    val sleepScore: Int? = null,
    val trackingMode: String,
    /** True if the user turned on snore detection. */
    val audioEnabled: Boolean = false,
    /** Written every minute. After a crash it shows how long the phone really tracked. */
    val lastSeenAt: Long,
) {
    companion object {
        const val MOVEMENT = "movement"
        /** The phone has no accelerometer: only the time in bed is known. */
        const val TIME = "time"
    }
}
