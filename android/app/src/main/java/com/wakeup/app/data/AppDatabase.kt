package com.wakeup.app.data

import android.content.Context
import androidx.room.AutoMigration
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.wakeup.app.data.dao.AlarmDao
import com.wakeup.app.data.dao.AlarmMissionDao
import com.wakeup.app.data.dao.AlarmOccurrenceDao
import com.wakeup.app.data.dao.MediaAssetDao
import com.wakeup.app.data.dao.MissionAttemptDao
import com.wakeup.app.data.dao.SleepDao
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.entity.AlarmOccurrenceEntity
import com.wakeup.app.data.entity.MediaAssetEntity
import com.wakeup.app.data.entity.MissionAttemptEntity
import com.wakeup.app.data.entity.SleepEventEntity
import com.wakeup.app.data.entity.SleepSessionEntity

/** The only alarm database. Every version change needs a migration; never allow a destructive one. */
@Database(
    entities = [
        AlarmEntity::class, AlarmMissionEntity::class, AlarmOccurrenceEntity::class, MediaAssetEntity::class,
        MissionAttemptEntity::class, SleepSessionEntity::class, SleepEventEntity::class,
    ],
    version = 6,
    exportSchema = true,
    // These versions only add tables and columns.
    autoMigrations = [
        AutoMigration(from = 1, to = 2), AutoMigration(from = 2, to = 3), AutoMigration(from = 3, to = 4), AutoMigration(from = 4, to = 5),
        AutoMigration(from = 5, to = 6),
    ],
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun alarms(): AlarmDao
    abstract fun missions(): AlarmMissionDao
    abstract fun occurrences(): AlarmOccurrenceDao
    abstract fun attempts(): MissionAttemptDao
    abstract fun media(): MediaAssetDao
    abstract fun sleep(): SleepDao

    companion object {
        const val FILE_NAME = "wakeup.db"

        @Volatile private var instance: AppDatabase? = null

        fun get(context: Context): AppDatabase = instance ?: synchronized(this) {
            instance ?: open(context).also { instance = it }
        }

        /**
         * Device-protected storage can be read after a restart, before the user unlocks the phone.
         * Without it, an alarm could be missed after a night-time system update.
         */
        internal fun open(context: Context): AppDatabase = Room.databaseBuilder(
            context.applicationContext.createDeviceProtectedStorageContext(),
            AppDatabase::class.java,
            FILE_NAME,
        ).build()
    }
}
