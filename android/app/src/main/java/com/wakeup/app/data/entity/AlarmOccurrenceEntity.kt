package com.wakeup.app.data.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

/** One ringing session, from the first ring to the end, including its snoozes. Finished rows are the history. */
@Entity(
    tableName = "alarm_occurrences",
    foreignKeys = [
        ForeignKey(
            entity = AlarmEntity::class,
            parentColumns = ["id"],
            childColumns = ["alarmId"],
            onDelete = ForeignKey.SET_NULL,
        ),
    ],
    // The unique index stops one alarm time from starting two sessions.
    indices = [Index(value = ["alarmId", "scheduledAt"], unique = true), Index("outcome")],
)
data class AlarmOccurrenceEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    /** Null after the alarm was deleted. */
    val alarmId: Long?,
    val scheduledAt: Long,
    val startedAt: Long? = null,
    val stoppedAt: Long? = null,
    val outcome: String,
    val snoozeCount: Int = 0,
    val ringingDurationMs: Long = 0,
    val createdAt: Long,
    /** Copied from the alarm, so the history can still name an alarm that was deleted. */
    val label: String,
    /** Ringing: start of this ring. Snoozed: when it rings again. Checking: when the phone asks. Otherwise null. */
    val ringAt: Long? = null,
    /** A test asked for by the user. It is removed when it ends and never counts as history. */
    @ColumnInfo(name = "isTest") val test: Boolean = false,
    /** How many wake-up checks were started. */
    @ColumnInfo(defaultValue = "0") val checkCount: Int = 0,
) {
    companion object {
        const val RINGING = "ringing"
        const val SNOOZED = "snoozed"
        /** The user stopped it, and the phone will ask or is asking if they are awake. */
        const val CHECKING = "checking"
        /** The user stopped it. */
        const val STOPPED = "stopped"
        /** The user stopped it without finishing the missions. */
        const val EMERGENCY = "emergency"
        /** It rang, but nobody stopped it. */
        const val TIMED_OUT = "timedOut"
        /** It could not ring, for example because the phone was off. */
        const val MISSED = "missed"
    }
}
