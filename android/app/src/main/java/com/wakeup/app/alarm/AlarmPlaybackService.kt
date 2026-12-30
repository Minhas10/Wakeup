package com.wakeup.app.alarm

import android.app.KeyguardManager
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.PowerManager
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.os.UserManagerCompat
import com.wakeup.app.data.AppDatabase
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

/** Rings while the engine says an alarm is ringing. It decides nothing itself. */
class AlarmPlaybackService : Service() {
    private val scope = MainScope()
    private val engine by lazy { AlarmEngine.get(this) }
    private val notifications by lazy { AlarmNotificationManager(this) }
    private val player by lazy { AlarmPlayer(this) }
    private val wakeLock by lazy {
        getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "wakeup:alarm")
    }
    private var watching: Job? = null
    private var playing: Pair<Long, Long?>? = null
    private var emergency: Job? = null
    private var step = EmergencyStep.OFFERED

    /** The user has seen the ringing page of this alarm and left it. */
    private var pageLeft = false

    /** Set only if the alarm began before the first unlock after a restart, when the app screens cannot open. */
    private var unlockReceiver: BroadcastReceiver? = null

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android demands this within seconds, even if the alarm was stopped in the meantime.
        show(engine.state.value.ringing)
        if (watching == null) {
            instance = this
            // The longest alarm rings two hours. The limit protects the battery if something goes wrong.
            wakeLock.acquire(3 * 60 * 60 * 1000L)
            if (!UserManagerCompat.isUserUnlocked(this)) showAgainAfterUnlock()
            watching = scope.launch { engine.state.collectLatest { update(it.ringing) } }
        }
        // The engine starts the service again by itself if the app is stopped by Android.
        return START_NOT_STICKY
    }

    private suspend fun update(alarm: ActiveAlarm?) {
        if (alarm == null) {
            player.stop()
            playing = null
            instance = null
            // A new alarm may have started in this moment. The engine then saw a running service.
            if (engine.state.value.ringing != null) {
                instance = this
                return
            }
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
            stopSelf()
            return
        }
        val session = alarm.occurrence.id to alarm.occurrence.ringAt
        if (session == playing) return
        playing = session
        emergency?.cancel()
        step = EmergencyStep.OFFERED
        pageLeft = false
        show(alarm)
        player.start(alarm.alarm, SoundStore(this, AppDatabase.get(this)).file(alarm.alarm.soundRef))
    }

    private fun show(alarm: ActiveAlarm?) {
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
        // On a locked phone Android opens the page for every full-screen request. If the phone does not let
        // the page stay open, asking again would open and close it without end.
        val fullScreen = !pageLeft || !getSystemService(KeyguardManager::class.java).isKeyguardLocked
        val notification = notifications.ringing(alarm, step, pageOpen, fullScreen)
        ServiceCompat.startForeground(this, AlarmNotificationManager.RINGING_ID, notification, type)
    }

    private fun pageChanged(open: Boolean) {
        if (!open) {
            pageLeft = true
            // The power button only turned the screen off. The page is still there when it is turned on again.
            if (!getSystemService(PowerManager::class.java).isInteractive) return
        }
        showAgain()
    }

    /** The button that skips the missions comes after a pause, and goes away again if it is not used. */
    private fun countDownEmergency() {
        if (emergency?.isActive == true) return
        emergency = scope.launch {
            for ((next, time) in listOf(EmergencyStep.WAITING to 10_000L, EmergencyStep.READY to 30_000L, EmergencyStep.OFFERED to 0L)) {
                step = next
                engine.state.value.ringing?.let(::show)
                delay(time)
            }
        }
    }

    /** Without this the alarm would ring on, but the unlocked phone would show nothing about it. */
    private fun showAgainAfterUnlock() {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) = showAgain()
        }
        // The storage opens and the lock screen goes away at slightly different times.
        val events = IntentFilter(Intent.ACTION_USER_UNLOCKED).apply { addAction(Intent.ACTION_USER_PRESENT) }
        ContextCompat.registerReceiver(this, receiver, events, ContextCompat.RECEIVER_NOT_EXPORTED)
        unlockReceiver = receiver
    }

    override fun onDestroy() {
        unlockReceiver?.let(::unregisterReceiver)
        if (instance === this) instance = null
        scope.cancel()
        player.stop()
        if (wakeLock.isHeld) wakeLock.release()
    }

    companion object {
        @Volatile private var instance: AlarmPlaybackService? = null
        val running get() = instance != null

        /** True while the app is visible. It then shows the ringing page itself. */
        @Volatile var pageOpen = false
            set(open) {
                if (field == open) return
                field = open
                instance?.pageChanged(open)
            }

        fun askEmergency() {
            instance?.countDownEmergency()
        }

        fun showAgain() {
            instance?.let { service -> service.engine.state.value.ringing?.let(service::show) }
        }
    }
}
