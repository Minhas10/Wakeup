package com.wakeup.app.mission

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.View
import com.google.mlkit.vision.pose.Pose
import com.google.mlkit.vision.pose.PoseLandmark

/** Draws the body lines over the camera picture, so the user sees that the phone follows the movement. */
class BodyLines(context: Context, private val mirrored: Boolean) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeCap = Paint.Cap.ROUND
    }
    private var color = Color.WHITE
    private var pose: Pose? = null
    private var pictureWidth = 1
    private var pictureHeight = 1

    init {
        // Lines drawn straight into the window made the page around the camera disappear on the virtual phone.
        setLayerType(LAYER_TYPE_HARDWARE, null)
    }

    fun show(pose: Pose, width: Int, height: Int, state: SquatState) {
        this.pose = pose
        pictureWidth = width
        pictureHeight = height
        color = if (state == SquatState.DOWN) DOWN else Color.WHITE
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        val pose = pose ?: return
        // The camera picture fills this place and is cut at two sides, in the middle.
        val scale = maxOf(width / pictureWidth.toFloat(), height / pictureHeight.toFloat())
        fun x(point: PoseLandmark): Float {
            val x = (point.position.x - pictureWidth / 2f) * scale
            return width / 2f + if (mirrored) -x else x
        }
        fun y(point: PoseLandmark) = height / 2f + (point.position.y - pictureHeight / 2f) * scale
        // A dark edge first, so the lines can be seen on light clothes too.
        for ((dp, ink) in listOf(9 to Color.BLACK, 5 to color)) {
            paint.strokeWidth = dp * resources.displayMetrics.density
            paint.color = ink
            for ((from, to) in LINES) {
                val a = pose.getPoseLandmark(from)
                val b = pose.getPoseLandmark(to)
                if (a != null && b != null && PoseAnalyzer.isSure(a) && PoseAnalyzer.isSure(b)) canvas.drawLine(x(a), y(a), x(b), y(b), paint)
            }
        }
    }

    private companion object {
        val DOWN = Color.rgb(255, 214, 10)
        val LINES = listOf(
            PoseLandmark.LEFT_SHOULDER to PoseLandmark.RIGHT_SHOULDER, PoseLandmark.LEFT_HIP to PoseLandmark.RIGHT_HIP,
            PoseLandmark.LEFT_SHOULDER to PoseLandmark.LEFT_HIP, PoseLandmark.RIGHT_SHOULDER to PoseLandmark.RIGHT_HIP,
            PoseLandmark.LEFT_HIP to PoseLandmark.LEFT_KNEE, PoseLandmark.RIGHT_HIP to PoseLandmark.RIGHT_KNEE,
            PoseLandmark.LEFT_KNEE to PoseLandmark.LEFT_ANKLE, PoseLandmark.RIGHT_KNEE to PoseLandmark.RIGHT_ANKLE,
        )
    }
}
