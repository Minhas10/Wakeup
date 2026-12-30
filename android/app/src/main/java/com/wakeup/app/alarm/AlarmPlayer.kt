package com.wakeup.app.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.util.Log
import androidx.core.content.ContextCompat
import com.wakeup.app.R
import com.wakeup.app.data.entity.AlarmEntity
import java.io.File
import java.util.Locale

/**
 * Plays alarm sound, vibration and speech. Use it on the main thread only.
 * It plays on the alarm volume of the phone and never changes that volume.
 */
class AlarmPlayer(private val context: Context) {
    private val audio = context.getSystemService(AudioManager::class.java)

    @Suppress("DEPRECATION")
    private val vibrator = context.getSystemService(Vibrator::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private val focusListener = AudioManager.OnAudioFocusChangeListener { }
    private val focusRequest by lazy {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@lazy null
        AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(ATTRIBUTES)
            .setOnAudioFocusChangeListener(focusListener)
            .build()
    }
    private var player: MediaPlayer? = null
    private var speech: AlarmSpeech? = null
    private var vibrating = false
    private var settings: AlarmEntity? = null
    private var startedAt = 0L

    /** Android ends every vibration when the screen goes off. The next [tick] starts it again. */
    private val screenOff = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            // Android handles the same event, maybe a moment later. Starting too early would be useless.
            handler.postDelayed({ vibrate(false) }, 500)
        }
    }
    private var watchingScreen = false

    /** [file] is the user's own sound, or null. If a sound cannot play, the next safe one is used. */
    fun start(alarm: AlarmEntity, file: File?) {
        stop()
        settings = alarm
        startedAt = SystemClock.elapsedRealtime()
        pauseOtherApps(true)
        play(alarm.soundRef, file)
        if (alarm.voiceLabel) speech = AlarmSpeech(context, alarm.label)
        watchScreen(true)
        tick()
    }

    fun stop() {
        handler.removeCallbacksAndMessages(null)
        settings = null
        player?.release()
        player = null
        speech?.shutdown()
        speech = null
        watchScreen(false)
        vibrate(false)
        pauseOtherApps(false)
    }

    private fun watchScreen(on: Boolean) {
        if (on == watchingScreen) return
        watchingScreen = on
        if (on) {
            ContextCompat.registerReceiver(context, screenOff, IntentFilter(Intent.ACTION_SCREEN_OFF), ContextCompat.RECEIVER_NOT_EXPORTED)
        } else {
            context.unregisterReceiver(screenOff)
        }
    }

    /** The alarm itself never gives way: it only gets quieter during a call, see [tick]. */
    @Suppress("DEPRECATION")
    private fun pauseOtherApps(pause: Boolean) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            focusRequest?.let { if (pause) audio.requestAudioFocus(it) else audio.abandonAudioFocusRequest(it) }
        } else if (pause) {
            audio.requestAudioFocus(focusListener, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        } else {
            audio.abandonAudioFocus(focusListener)
        }
    }

    /** Four times a second: volume, vibration, speech, and a check that the sound still plays. */
    private fun tick() {
        val alarm = settings ?: return
        val inCall = audio.mode == AudioManager.MODE_IN_CALL || audio.mode == AudioManager.MODE_IN_COMMUNICATION
        if (!inCall) speech?.speakIfTime()
        val gain = gain(alarm, SystemClock.elapsedRealtime() - startedAt) * share(inCall, speech?.isSpeaking == true)
        try {
            player?.setVolume(gain, gain)
            if (player?.isPlaying == false) player?.start()
        } catch (error: IllegalStateException) {
            Log.w("AlarmPlayer", "The sound stopped, starting the built-in tone", error)
            play(AlarmEntity.BUILT_IN_SOUND, null)
        }
        vibrate(alarm.vibration && !inCall)
        handler.postDelayed(::tick, 250)
    }

    private fun play(soundRef: String, file: File?) {
        player?.release()
        player = null
        val sources = buildList<Pair<String, (MediaPlayer) -> Unit>> {
            if (file != null) add("own file" to { it.setDataSource(file.path) })
            // This address also works before the first unlock.
            if (soundRef != AlarmEntity.BUILT_IN_SOUND) {
                add("phone alarm" to { it.setDataSource(context, Settings.System.DEFAULT_ALARM_ALERT_URI) })
            }
            add("built-in tone" to { target ->
                context.resources.openRawResourceFd(R.raw.wakeup_tone).use { target.setDataSource(it) }
            })
        }
        for ((name, open) in sources) {
            val candidate = MediaPlayer()
            try {
                candidate.setAudioAttributes(ATTRIBUTES)
                open(candidate)
                candidate.isLooping = true
                candidate.setOnErrorListener { _, what, extra ->
                    Log.w("AlarmPlayer", "Playing failed ($what, $extra), starting the built-in tone")
                    // A broken built-in tone must not cause an endless loop.
                    if (settings != null && name != "built-in tone") play(AlarmEntity.BUILT_IN_SOUND, null)
                    true
                }
                candidate.prepare()
                val gain = settings?.let { gain(it, SystemClock.elapsedRealtime() - startedAt) } ?: 1f
                candidate.setVolume(gain, gain)
                candidate.start()
                player = candidate
                Log.i("AlarmPlayer", "Playing: $name")
                return
            } catch (error: Exception) {
                Log.w("AlarmPlayer", "Cannot play: $name", error)
                candidate.release()
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun vibrate(on: Boolean) {
        if (on == vibrating) return
        vibrating = on
        when {
            !on -> vibrator?.cancel()
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ->
                vibrator?.vibrate(VibrationEffect.createWaveform(PATTERN, 0), ATTRIBUTES)
            else -> vibrator?.vibrate(PATTERN, 0, ATTRIBUTES)
        }
    }

    companion object {
        private const val DURING_CALL = 0.15f
        /** Almost silent, so that the words are easy to understand. */
        private const val DURING_SPEECH = 0.04f
        private const val FADE_FROM = 0.05f
        private val PATTERN = longArrayOf(0, 600, 500)
        private val ATTRIBUTES: AudioAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        /** The part of the normal loudness that is left during a call or while the phone speaks. */
        fun share(inCall: Boolean, speaking: Boolean) = when {
            speaking -> DURING_SPEECH
            inCall -> DURING_CALL
            else -> 1f
        }

        /** Loudness from 0 to 1 after [elapsedMs] of ringing. */
        fun gain(alarm: AlarmEntity, elapsedMs: Long): Float {
            val full = alarm.volume / 100f
            val progress = if (alarm.fadeDuration == 0) 1f else (elapsedMs / (alarm.fadeDuration * 1000f)).coerceIn(0f, 1f)
            return full * (FADE_FROM + (1 - FADE_FROM) * progress)
        }
    }
}

/** Says the time and the alarm name with the phone's own voice. Silent if the phone has no usable voice. */
private class AlarmSpeech(private val context: Context, private val label: String) {
    private var ready = false
    private var texts = context
    private var nextAt = SystemClock.elapsedRealtime() + 5_000
    private var quietUntil = 0L
    private val engine: TextToSpeech = TextToSpeech(context) { status -> if (status == TextToSpeech.SUCCESS) prepare() }

    /** Has a time limit, so that a voice that hangs can never keep the alarm quiet. */
    val isSpeaking get() = ready && SystemClock.elapsedRealtime() < quietUntil && engine.isSpeaking

    private fun prepare() {
        val locale = listOf(AppLanguage.locale(context), Locale.US)
            .firstOrNull { engine.setLanguage(it) >= TextToSpeech.LANG_AVAILABLE } ?: return
        texts = AppLanguage.localized(context, locale)
        engine.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build(),
        )
        // The phone's own speed can be set so fast that nobody understands it after waking up.
        engine.setSpeechRate(SPEED)
        ready = true
    }

    fun speakIfTime() {
        val now = SystemClock.elapsedRealtime()
        if (!ready || now < nextAt) return
        nextAt = now + 20_000
        if (engine.isSpeaking) {
            Log.w("AlarmPlayer", "The voice hangs, the alarm goes on without it")
            ready = false
            return
        }
        quietUntil = now + 12_000
        val time = java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT, texts.resources.configuration.locales[0])
            .format(java.util.Date())
        // The short silence gives the alarm sound time to get quieter before the first word.
        engine.playSilentUtterance(400, TextToSpeech.QUEUE_FLUSH, "pause")
        engine.speak(texts.getString(R.string.speech, time, label), TextToSpeech.QUEUE_ADD, null, "alarm")
    }

    fun shutdown() {
        ready = false
        engine.shutdown()
    }

    private companion object {
        /** 1 is the normal speed of the voice. */
        const val SPEED = 0.9f
    }
}
