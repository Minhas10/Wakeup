package com.wakeup.app.sleep

import android.content.Context
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import kotlin.math.sqrt
import org.tensorflow.lite.Interpreter

private const val MODEL = "models/sound_names.tflite"
private const val SNORING = 38
/** A silent room. The network is not asked then, which saves battery. */
private const val SILENCE = 40.0

/** Says how much one second of sound is like snoring. The neural network (YAMNet by Google) runs on the phone. */
class SnoreDetector(context: Context) : AutoCloseable {
    private val network = context.assets.openFd(MODEL).use { file ->
        FileInputStream(file.fileDescriptor).channel.use { it.map(FileChannel.MapMode.READ_ONLY, file.startOffset, file.declaredLength) }
    }.let { Interpreter(it, Interpreter.Options().setNumThreads(1)) }
    private val input: ByteBuffer = ByteBuffer.allocateDirect(SAMPLES * 4).order(ByteOrder.nativeOrder())
    private val output = Array(1) { FloatArray(network.getOutputTensor(0).shape()[1]) }

    /** [sound] has [SAMPLES] values with [RATE] values per second. The result is from 0 to 1. */
    fun score(sound: ShortArray): Float {
        if (loudness(sound) < SILENCE) return 0f
        input.rewind()
        for (value in sound) input.putFloat(value / 32768f)
        network.run(input.rewind(), output)
        return output[0][SNORING]
    }

    override fun close() = network.close()

    companion object {
        const val RATE = 16_000
        /** 0.975 seconds. */
        const val SAMPLES = 15_600

        fun loudness(sound: ShortArray) = sqrt(sound.sumOf { it.toDouble() * it } / sound.size)
    }
}

/** Puts single snores together. A few snores with short pauses are one event. */
class SnoreEpisodes {
    data class Episode(val from: Long, val to: Long, val confidence: Float)

    private var from = 0L
    private var to = 0L
    private var hits = 0
    private var sum = 0f

    /** Returns an episode that has just ended. [time] is the start of this second in milliseconds. */
    fun add(score: Float, time: Long): Episode? {
        val ended = if (hits > 0 && time - to > PAUSE) end() else null
        if (score >= LIMIT) {
            if (hits == 0) from = time
            hits++
            sum += score
            to = time + 975
        }
        return ended
    }

    /** One or two similar sounds in a minute are not called snoring. */
    fun end(): Episode? = (if (hits >= FEWEST) Episode(from, to, sum / hits) else null).also {
        hits = 0
        sum = 0f
    }

    companion object {
        /** Chosen from a measurement, see docs/SLEEP_ASSISTANT.md. */
        const val LIMIT = 0.3f
        private const val FEWEST = 3
        private const val PAUSE = 60_000L
    }
}
