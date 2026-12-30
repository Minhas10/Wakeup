package com.wakeup.app.mission

import android.os.SystemClock
import android.util.Log
import androidx.annotation.OptIn
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.pose.Pose
import com.google.mlkit.vision.pose.PoseDetection
import com.google.mlkit.vision.pose.PoseLandmark
import com.google.mlkit.vision.pose.defaults.PoseDetectorOptions
import java.io.Closeable

private const val SURE = 0.6f

/** Looks for a body in the camera picture with the model inside the app, and counts squats. No picture is kept. */
class PoseAnalyzer(
    private val seen: (pose: Pose, width: Int, height: Int) -> Unit,
    private val changed: (SquatState, Int) -> Unit,
) : ImageAnalysis.Analyzer, Closeable {
    private val detector = PoseDetection.getClient(
        PoseDetectorOptions.Builder().setDetectorMode(PoseDetectorOptions.STREAM_MODE).build(),
    )
    private val squats = SquatCounter()

    @OptIn(ExperimentalGetImage::class)
    override fun analyze(image: ImageProxy) {
        val picture = image.image ?: return image.close()
        val degrees = image.imageInfo.rotationDegrees
        val turned = degrees % 180 != 0
        val width = if (turned) image.height else image.width
        val height = if (turned) image.width else image.height
        detector.process(InputImage.fromMediaImage(picture, degrees))
            .addOnSuccessListener { pose ->
                seen(pose, width, height)
                if (squats.add(bodyOf(pose), SystemClock.elapsedRealtime())) changed(squats.state, squats.count)
            }
            .addOnFailureListener { Log.e("PoseAnalyzer", "Looking for the body failed", it) }
            .addOnCompleteListener { image.close() }
    }

    override fun close() = detector.close()

    companion object {
        private val LEFT = listOf(PoseLandmark.LEFT_SHOULDER, PoseLandmark.LEFT_HIP, PoseLandmark.LEFT_KNEE, PoseLandmark.LEFT_ANKLE)
        private val RIGHT = listOf(PoseLandmark.RIGHT_SHOULDER, PoseLandmark.RIGHT_HIP, PoseLandmark.RIGHT_KNEE, PoseLandmark.RIGHT_ANKLE)

        fun isSure(point: PoseLandmark?) = point != null && point.inFrameLikelihood >= SURE

        /** The side of the body that the camera sees better, or null if no side is seen from shoulder to foot. */
        fun bodyOf(pose: Pose): Body? = listOf(LEFT, RIGHT)
            .map { side -> side.map(pose::getPoseLandmark) }
            .filter { side -> side.all(::isSure) }
            .maxByOrNull { side -> side.minOf { it!!.inFrameLikelihood } }
            ?.map { it!!.position.y }
            ?.let { (shoulder, hip, knee, ankle) -> Body(shoulder, hip, knee, ankle) }
    }
}
