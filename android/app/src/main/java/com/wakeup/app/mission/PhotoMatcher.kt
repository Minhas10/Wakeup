package com.wakeup.app.mission

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import androidx.core.graphics.scale
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import kotlin.math.sqrt
import org.tensorflow.lite.Interpreter

private const val MODEL = "models/photo_embedder.tflite"
private const val SIZE = 224

/**
 * Compares two photos on the phone. A small neural network (MobileNet V3, made by Google) turns each photo into
 * a list of numbers that describes what is in it. Photos of the same thing give similar lists.
 */
class PhotoMatcher(context: Context) {
    private val model = context.assets.openFd(MODEL).use { file ->
        FileInputStream(file.fileDescriptor).channel.use {
            it.map(FileChannel.MapMode.READ_ONLY, file.startOffset, file.declaredLength)
        }
    }
    private val network = Interpreter(model, Interpreter.Options().setNumThreads(2))

    /** From 0 (nothing in common) to 1 (equal). The new photo may be turned, so all four directions are tried. */
    fun similarity(reference: Bitmap, photo: Bitmap): Float {
        val wanted = describe(reference)
        return describeTurned(photo).maxOf { cosine(wanted, it) }.coerceIn(0f, 1f)
    }

    internal fun describeTurned(photo: Bitmap) =
        listOf(0f, 90f, 180f, 270f).map { describe(if (it == 0f) photo else turned(photo, it)) }

    private fun turned(photo: Bitmap, degrees: Float) =
        Bitmap.createBitmap(photo, 0, 0, photo.width, photo.height, Matrix().apply { postRotate(degrees) }, true)

    private fun describe(photo: Bitmap): FloatArray {
        val pixels = IntArray(SIZE * SIZE)
        photo.scale(SIZE, SIZE).getPixels(pixels, 0, SIZE, 0, 0, SIZE, SIZE)
        val input = ByteBuffer.allocateDirect(pixels.size * 3 * Float.SIZE_BYTES).order(ByteOrder.nativeOrder())
        for (pixel in pixels) for (shift in listOf(16, 8, 0)) input.putFloat(((pixel shr shift) and 0xFF) / 255f)
        val output = Array(1) { FloatArray(network.getOutputTensor(0).shape()[1]) }
        network.run(input.rewind(), output)
        return output[0]
    }

    companion object {
        fun cosine(a: FloatArray, b: FloatArray): Float {
            var dot = 0f
            var lengthA = 0f
            var lengthB = 0f
            for (i in a.indices) {
                dot += a[i] * b[i]
                lengthA += a[i] * a[i]
                lengthB += b[i] * b[i]
            }
            val length = sqrt(lengthA) * sqrt(lengthB)
            return if (length == 0f) 0f else dot / length
        }
    }
}
