package com.wakeup.app.sleep

import android.Manifest
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.PowerManager
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.wakeup.app.alarm.AlarmEngine
import com.wakeup.app.data.entity.SleepSessionEntity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext

/**
 * Feels the movement of the bed all night, and listens for snoring if the user asked for it. It is never started
 * after a restart of the phone.
 */
class SleepTrackingService : Service(), SensorEventListener {
    private val scope = MainScope()
    private val engine by lazy { SleepEngine.get(this) }
    private val meter = MovementMeter()
    private var listener: SnoreListener? = null
    private var session: Long? = null
    private val wakeLock by lazy {
        getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "wakeup:sleep")
    }

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) {
            scope.launch { engine.stop() }
            return START_NOT_STICKY
        }
        val snoring = intent?.getBooleanExtra(SNORING, false) == true &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        // If Android starts the service again by itself, it may refuse the microphone.
        val listening = snoring && foreground(listening = true)
        if (!listening && !foreground(listening = false)) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (instance == null) {
            instance = this
            wakeLock.acquire(SleepEngine.LONGEST + 60 * 60_000L)
            scope.launch { track(listening) }
        }
        return START_REDELIVER_INTENT
    }

    private fun foreground(listening: Boolean): Boolean {
        var type = 0
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) type = ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH
        if (listening && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        return try {
            ServiceCompat.startForeground(this, SleepNotifications.TRACKING_ID, SleepNotifications(this).tracking(listening), type)
            true
        } catch (error: RuntimeException) {
            // SecurityException or ForegroundServiceStartNotAllowedException, depending on the Android version.
            Log.w("SleepTrackingService", "Android refused to track (microphone: $listening)", error)
            false
        }
    }

    private suspend fun track(listening: Boolean) {
        val open = engine.load()
        if (open == null) {
            stopSelf()
            return
        }
        session = open.id
        // After a crash this notes the time without tracking.
        withContext(Dispatchers.IO) { engine.records.minute(open.id, 0, System.currentTimeMillis()) }
        val sensors = getSystemService(SensorManager::class.java)
        sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)?.let { sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL) }
        if (listening) listen(open.id)
        scope.launch {
            while (true) {
                delay(60_000)
                saveMinute()
                if (System.currentTimeMillis() - open.startedAt > SleepEngine.LONGEST) engine.stop()
            }
        }
        engine.state.first { it.session == null }
        stopSelf()
    }

    private fun listen(id: Long) {
        listener = SnoreListener(
            this,
            pause = { AlarmEngine.get(this).state.value.ringing != null },
            found = { runBlocking { engine.records.snored(id, it) } },
            lost = {
                engine.setListening(false)
                scope.launch { foreground(listening = false) }
            },
        )
        engine.setListening(true)
    }

    private suspend fun saveMinute() {
        val id = session ?: return
        val moving = meter.take()
        withContext(Dispatchers.IO) { engine.records.minute(id, moving, System.currentTimeMillis()) }
    }

    override fun onSensorChanged(event: SensorEvent) = event.values.let { (x, y, z) -> meter.add(x, y, z, event.timestamp) }

    override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) = Unit

    override fun onDestroy() {
        if (instance === this) instance = null
        getSystemService(SensorManager::class.java).unregisterListener(this)
        listener?.stop()
        engine.setListening(false)
        scope.cancel()
        if (wakeLock.isHeld) wakeLock.release()
    }

    companion object {
        const val STOP = "com.wakeup.app.SLEEP_STOP"
        private const val SNORING = "snoring"
        @Volatile private var instance: SleepTrackingService? = null
        val running get() = instance != null

        fun start(context: Context, session: SleepSessionEntity) = ContextCompat.startForegroundService(
            context,
            Intent(context, SleepTrackingService::class.java).putExtra(SNORING, session.audioEnabled),
        )

        /** Turns the microphone off and saves the last part of the night. */
        internal suspend fun saveLast() {
            val service = instance ?: return
            withContext(Dispatchers.IO) { service.listener?.stop() }
            withContext(Dispatchers.Main) { service.saveMinute() }
        }
    }
}
