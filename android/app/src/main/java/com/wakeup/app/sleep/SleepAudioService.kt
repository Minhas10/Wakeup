package com.wakeup.app.sleep

import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import kotlin.concurrent.thread
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Plays one calm sound until the timer ends, the user stops it or an alarm rings. It uses the media volume. */
class SleepAudioService : Service() {
    private val scope = MainScope()
    private val engine by lazy { SleepEngine.get(this) }
    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private var player: LoopPlayer? = null
    private var name = ""
    private var volume = 0f
    /** Zero while another app needs silence, for example for a call. */
    private var allowed = 1f
    private var timer: Job? = null
    private val wakeLock by lazy {
        getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "wakeup:sound")
    }

    private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
        when (change) {
            AudioManager.AUDIOFOCUS_LOSS -> end()
            AudioManager.AUDIOFOCUS_GAIN -> allowed = 1f
            else -> allowed = 0f
        }
        show(1f)
    }
    private val focusRequest by lazy {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@lazy null
        AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(ATTRIBUTES).setOnAudioFocusChangeListener(focusListener).build()
    }

    /** Somebody pulled out the headphones. The sound must not go on loudly. */
    private val headphones = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = end()
    }

    override fun onBind(intent: Intent?) = null

    override fun onCreate() {
        instance = this
        ContextCompat.registerReceiver(this, headphones, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
        ServiceCompat.startForeground(this, SleepNotifications.SOUND_ID, SleepNotifications(this).sound(), type)
        val wanted = intent?.getStringExtra(NAME)
        if (intent?.action == STOP || wanted == null || !takeFocus()) {
            end()
            return START_NOT_STICKY
        }
        val minutes = intent.getIntExtra(MINUTES, 0)
        val percent = intent.getIntExtra(VOLUME, 50)
        // The ear hears loudness like this, so the middle of the slider sounds like the middle.
        volume = (percent / 100f).let { it * it }
        engine.setSound(SleepSound(wanted, percent, if (minutes == 0) null else System.currentTimeMillis() + minutes * 60_000L))
        if (!wakeLock.isHeld) wakeLock.acquire(24 * 60 * 60_000L)
        timer?.cancel()
        timer = scope.launch {
            try {
                if (wanted != name) change(wanted)
                show(1f)
                if (minutes > 0) countDown(minutes * 60_000L)
            } catch (error: IllegalStateException) {
                Log.e("SleepAudioService", "The sound cannot play", error)
                end()
            }
        }
        return START_NOT_STICKY
    }

    private suspend fun change(wanted: String) {
        name = wanted
        val sound = withContext(Dispatchers.Default) { NoiseMaker().make(wanted) }
        player?.stop()
        player = LoopPlayer(sound)
    }

    private suspend fun countDown(time: Long) {
        val end = SystemClock.elapsedRealtime() + time
        while (true) {
            val left = end - SystemClock.elapsedRealtime()
            if (left <= 0) return end()
            show((left / FADE_OUT).coerceAtMost(1f))
            delay(if (left > FADE_OUT + 5_000) 5_000 else 250)
        }
    }

    private fun show(fade: Float) = player?.volume(volume * allowed * fade) ?: Unit

    @Suppress("DEPRECATION")
    private fun takeFocus(): Boolean {
        val answer = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            audio.requestAudioFocus(focusRequest!!)
        } else {
            audio.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
        }
        if (answer == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) allowed = 1f
        return answer == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }

    @Suppress("DEPRECATION")
    private fun end() {
        timer?.cancel()
        player?.stop()
        player = null
        name = ""
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) audio.abandonAudioFocusRequest(focusRequest!!) else audio.abandonAudioFocus(focusListener)
        engine.setSound(null)
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        unregisterReceiver(headphones)
        scope.cancel()
        player?.stop()
        engine.setSound(null)
        if (wakeLock.isHeld) wakeLock.release()
    }

    companion object {
        const val STOP = "com.wakeup.app.SOUND_STOP"
        private const val NAME = "name"
        private const val VOLUME = "volume"
        private const val MINUTES = "minutes"
        private const val FADE_OUT = 30_000f
        @Volatile private var instance: SleepAudioService? = null
        internal val ATTRIBUTES: AudioAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()

        /** [minutes] is zero for "until I stop it". A second call changes the playing sound. */
        fun play(context: Context, name: String, volume: Int, minutes: Int) = ContextCompat.startForegroundService(
            context,
            Intent(context, SleepAudioService::class.java).putExtra(NAME, name).putExtra(VOLUME, volume).putExtra(MINUTES, minutes),
        )

        suspend fun stop() = withContext(Dispatchers.Main) { instance?.end() }
    }
}

/** Plays a sound again and again without a pause between. */
private class LoopPlayer(private val sound: ShortArray) {
    private val track = AudioTrack.Builder()
        .setAudioAttributes(SleepAudioService.ATTRIBUTES)
        .setAudioFormat(
            AudioFormat.Builder().setSampleRate(NoiseMaker.RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(),
        )
        .setBufferSizeInBytes(NoiseMaker.RATE * 2)
        .build()
    @Volatile private var running = true

    init {
        track.setVolume(0f)
        track.play()
        thread(name = "sleep-sound") {
            var at = 0
            while (running) {
                val written = track.write(sound, at, minOf(NoiseMaker.RATE / 4, sound.size - at))
                if (written <= 0) break
                at = (at + written) % sound.size
            }
            track.release()
        }
    }

    fun volume(value: Float) {
        if (running) track.setVolume(value)
    }

    fun stop() {
        if (!running) return
        running = false
        // Makes a waiting write return at once. The thread then frees the track.
        track.pause()
        track.flush()
    }
}
