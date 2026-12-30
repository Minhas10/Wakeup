package com.wakeup.app.mission

import android.os.SystemClock
import android.util.Log
import androidx.annotation.OptIn
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.common.InputImage
import java.io.Closeable

private const val REPEAT_AFTER = 1_500L

/** Reads QR codes and barcodes from the camera with the reader inside the app. It works without internet. */
class BarcodeAnalyzer(private val found: (String) -> Unit) : ImageAnalysis.Analyzer, Closeable {
    private val scanner = BarcodeScanning.getClient()
    private var last: String? = null
    private var lastAt = 0L

    @OptIn(ExperimentalGetImage::class)
    override fun analyze(image: ImageProxy) {
        val picture = image.image ?: return image.close()
        scanner.process(InputImage.fromMediaImage(picture, image.imageInfo.rotationDegrees))
            .addOnSuccessListener { codes -> codes.firstNotNullOfOrNull { it.rawValue?.ifEmpty { null } }?.let(::report) }
            .addOnFailureListener { Log.e("BarcodeAnalyzer", "Reading a code failed", it) }
            .addOnCompleteListener { image.close() }
    }

    /** The camera sees the same code many times per second. */
    private fun report(value: String) {
        val now = SystemClock.elapsedRealtime()
        if (value == last && now - lastAt < REPEAT_AFTER) return
        last = value
        lastAt = now
        found(value)
    }

    override fun close() = scanner.close()
}
