package com.wakeup.app.mission

import android.content.Context
import android.graphics.Bitmap
import androidx.core.graphics.scale
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import org.tensorflow.lite.Interpreter

private const val MODEL = "models/item_finder.tflite"

/**
 * Finds things of a home in a photo, on the phone and without internet. The neural network (EfficientDet Lite 2 by
 * Google) knows 80 kinds of things. Only the ones in [ITEMS] are used.
 */
class ItemFinder internal constructor(model: ByteBuffer) {
    constructor(context: Context) : this(
        context.assets.openFd(MODEL).use { file ->
            FileInputStream(file.fileDescriptor).channel.use { it.map(FileChannel.MapMode.READ_ONLY, file.startOffset, file.declaredLength) }
        },
    )

    private val network = Interpreter(model, Interpreter.Options().setNumThreads(4))
    private val size = network.getInputTensor(0).shape()[1]
    private val most = network.getOutputTensor(1).shape()[1]

    /** The best score from 0 to 1 for every thing in the photo. */
    fun find(photo: Bitmap): Map<String, Float> {
        val pixels = IntArray(size * size)
        photo.scale(size, size).getPixels(pixels, 0, size, 0, 0, size, size)
        val input = ByteBuffer.allocateDirect(pixels.size * 3).order(ByteOrder.nativeOrder())
        for (pixel in pixels) {
            input.put((pixel shr 16).toByte())
            input.put((pixel shr 8).toByte())
            input.put(pixel.toByte())
        }
        val places = Array(1) { Array(most) { FloatArray(4) } }
        val kinds = Array(1) { FloatArray(most) }
        val scores = Array(1) { FloatArray(most) }
        val count = FloatArray(1)
        network.runForMultipleInputsOutputs(arrayOf(input.rewind()), mapOf(0 to places, 1 to kinds, 2 to scores, 3 to count))
        val found = HashMap<String, Float>()
        for (i in 0 until count[0].toInt().coerceAtMost(most)) {
            val name = ITEMS[kinds[0][i].toInt()] ?: continue
            found[name] = maxOf(found[name] ?: 0f, scores[0][i])
        }
        return found
    }

    internal companion object {
        /** Numbers from the label list inside the model file. The names are also in src/services/mission/items.js. */
        val ITEMS = mapOf(
            26 to "backpack", 27 to "umbrella", 43 to "bottle", 46 to "cup", 50 to "bowl", 61 to "chair", 66 to "table",
            69 to "toilet", 80 to "sink", 81 to "refrigerator", 83 to "book", 84 to "clock", 86 to "scissors", 89 to "toothbrush",
        )
    }
}
