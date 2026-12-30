package com.wakeup.app.data.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.PrimaryKey

/** One alarm. A repeating alarm is a single row; only its next occurrence is ever scheduled. */
@Entity(tableName = "alarms")
data class AlarmEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    /** Local wall-clock time. It follows the phone when the time zone changes. */
    val hour: Int,
    val minute: Int,
    val label: String = "",
    val enabled: Boolean = true,
    /** Bit 0 is Monday, bit 6 is Sunday. 0 means a one-time alarm. */
    val repeatMask: Int = 0,
    /** ISO local date of an enabled one-time alarm, otherwise null. */
    val oneShotDate: String? = null,
    /** Zone in use when the alarm was last saved or turned on. */
    val timeZoneId: String = "",
    val soundRef: String = DEFAULT_SOUND,
    /** Percent. */
    val volume: Int = 80,
    /** Seconds from quiet to full volume. 0 starts at full volume. */
    val fadeDuration: Int = 30,
    val vibration: Boolean = true,
    val snoozeMinutes: Int = 5,
    /** 0 turns snooze off. */
    val snoozeLimit: Int = 3,
    val voiceLabel: Boolean = false,
    val autoDismissMinutes: Int = 30,
    val createdAt: Long = 0,
    val updatedAt: Long = 0,
    /** The ringing time given to Android. If it has passed, the alarm is due or was missed. */
    val armedFor: Long? = null,
    /** Minutes after the stop until the phone asks "Are you awake?". 0 turns the question off. */
    @ColumnInfo(defaultValue = "0") val wakeCheckMinutes: Int = 0,
) {
    companion object {
        /** The alarm sound chosen in the phone settings. */
        const val DEFAULT_SOUND = "default"
        /** The tone inside the app. */
        const val BUILT_IN_SOUND = "builtin"
        /** Followed by the id of a media asset. */
        const val MEDIA_PREFIX = "media:"
    }
}
