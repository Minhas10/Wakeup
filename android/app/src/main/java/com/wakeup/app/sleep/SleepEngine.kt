package com.wakeup.app.sleep

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorManager
import android.util.Log
import com.wakeup.app.alarm.AlarmState
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmOccurrenceEntity
import com.wakeup.app.data.entity.SleepSessionEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/** [endsAt] is null if the sound plays until the user stops it. */
data class SleepSound(val name: String, val volume: Int, val endsAt: Long?)

/** [listening]: the microphone is really on now. */
data class SleepState(val session: SleepSessionEntity? = null, val listening: Boolean = false, val sound: SleepSound? = null)

/** Knows whether the user sleeps and which sound plays. The services do the work, the pages show it. */
class SleepEngine(private val context: Context, private val db: AppDatabase) {
    val records = SleepRepository(db)
    private val lock = Mutex()
    private val _state = MutableStateFlow(SleepState())
    val state: StateFlow<SleepState> = _state.asStateFlow()

    val feelsMovement get() = context.getSystemService(SensorManager::class.java).getDefaultSensor(Sensor.TYPE_ACCELEROMETER) != null

    /** Only for a visible app: Android does not let a hidden app turn on the microphone. */
    suspend fun start(snoring: Boolean): SleepSessionEntity = lock.withLock {
        val mode = if (feelsMovement) SleepSessionEntity.MOVEMENT else SleepSessionEntity.TIME
        val session = records.start(mode, snoring, System.currentTimeMillis())
        _state.update { it.copy(session = session) }
        SleepTrackingService.start(context, session)
        session
    }

    /** Null if nothing was open or if it was too short to keep. */
    suspend fun stop(): SleepSessionEntity? = lock.withLock {
        val open = records.getOpen()
        SleepTrackingService.saveLast()
        val result = open?.let { records.finish(it.id, System.currentTimeMillis()) }
        _state.update { it.copy(session = null, listening = false) }
        result
    }

    suspend fun load(): SleepSessionEntity? = lock.withLock {
        records.getOpen().also { open -> _state.update { it.copy(session = open) } }
    }

    /** Runs whenever the app becomes visible. Some phones stop the tracking at night; it goes on from here. */
    suspend fun resume() {
        val open = load() ?: return
        if (System.currentTimeMillis() - open.startedAt > LONGEST) {
            // The user forgot it. The time without tracking at the end does not belong to the night.
            lock.withLock {
                SleepTrackingService.saveLast()
                records.finish(open.id, open.lastSeenAt)
                _state.update { it.copy(session = null, listening = false) }
            }
        } else if (!SleepTrackingService.running) {
            SleepTrackingService.start(context, open)
        }
    }

    internal fun setListening(on: Boolean) = _state.update { it.copy(listening = on && it.session != null) }

    internal fun setSound(sound: SleepSound?) = _state.update { it.copy(sound = sound) }

    /** A ringing alarm ends the sleep sound. An alarm that the user stopped ends the night. */
    private suspend fun alarmChanged(before: AlarmState, now: AlarmState) {
        if (now.ringing != null) SleepAudioService.stop()
        fun ids(state: AlarmState) = (listOfNotNull(state.ringing) + state.snoozed).map { it.occurrence.id }.toSet()
        for (id in ids(before) - ids(now)) {
            // Tests leave no row. An alarm that nobody answered did not wake anybody.
            val outcome = db.occurrences().get(id)?.outcome
            // The night ends at the stop, not at the wake-up check that follows it.
            if (outcome != AlarmOccurrenceEntity.STOPPED && outcome != AlarmOccurrenceEntity.EMERGENCY && outcome != AlarmOccurrenceEntity.CHECKING) continue
            val open = records.getOpen() ?: continue
            // An alarm soon after going to bed is not the end of the night.
            if (System.currentTimeMillis() - open.startedAt >= 60 * 60_000L) stop()
        }
    }

    companion object {
        const val LONGEST = 16 * 60 * 60_000L
        private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

        // Holds only the application context.
        @SuppressLint("StaticFieldLeak")
        @Volatile private var instance: SleepEngine? = null

        fun get(context: Context): SleepEngine = instance ?: synchronized(this) {
            instance ?: context.applicationContext.let { SleepEngine(it, AppDatabase.get(it)) }.also { instance = it }
        }

        /** Never lets a problem with the sleep records reach the alarm. */
        fun onAlarmChange(context: Context, before: AlarmState, now: AlarmState) {
            if (before == now) return
            scope.launch {
                try {
                    get(context).alarmChanged(before, now)
                } catch (error: Exception) {
                    Log.e("SleepEngine", "Handling an alarm failed", error)
                }
            }
        }
    }
}
