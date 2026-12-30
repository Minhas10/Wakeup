package com.wakeup.app.sleep

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Process
import android.util.Log
import kotlin.concurrent.thread

/**
 * Listens for snoring until [stop]. Every second of sound is looked at in memory and then overwritten: nothing is
 * saved or sent. [pause] is true while an alarm rings. [found] and [lost] run on the listening thread.
 */
class SnoreListener(
    private val context: Context,
    private val pause: () -> Boolean,
    private val found: (SnoreEpisodes.Episode) -> Unit,
    private val lost: () -> Unit,
) {
    @Volatile private var running = true
    private val thread = thread(name = "snoring") {
        Process.setThreadPriority(Process.THREAD_PRIORITY_BACKGROUND)
        try {
            listen()
        } catch (error: Exception) {
            Log.e("SnoreListener", "Listening stopped", error)
        }
        if (running) lost()
    }

    /** Waits until the last episode is saved and the microphone is off. */
    fun stop() {
        running = false
        thread.join(3_000)
    }

    // The service checks the permission before it starts this.
    @SuppressLint("MissingPermission")
    private fun listen() {
        val sound = ShortArray(SnoreDetector.SAMPLES)
        val smallest = AudioRecord.getMinBufferSize(SnoreDetector.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val microphone = AudioRecord(
            MediaRecorder.AudioSource.MIC, SnoreDetector.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT,
            maxOf(smallest, SnoreDetector.RATE * 4),
        )
        val episodes = SnoreEpisodes()
        try {
            check(microphone.state == AudioRecord.STATE_INITIALIZED) { "The microphone is not free" }
            SnoreDetector(context).use { detector ->
                microphone.startRecording()
                while (running && microphone.fill(sound)) {
                    val score = if (pause()) 0f else detector.score(sound)
                    episodes.add(score, System.currentTimeMillis() - 975)?.let(found)
                }
            }
        } finally {
            microphone.release()
            episodes.end()?.let(found)
        }
    }

    private fun AudioRecord.fill(sound: ShortArray): Boolean {
        var size = 0
        while (size < sound.size && running) {
            val read = read(sound, size, minOf(sound.size - size, SnoreDetector.RATE / 5))
            if (read <= 0) return false
            size += read
        }
        return size == sound.size
    }
}
