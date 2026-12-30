package com.wakeup.app.mission

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

/** The neural network runs only on a real or virtual phone, not in the fast tests. */
@RunWith(AndroidJUnit4::class)
class PhotoMatcherDeviceTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val matcher = PhotoMatcher(context)

    private fun picture(draw: Canvas.() -> Unit) = Bitmap.createBitmap(480, 640, Bitmap.Config.ARGB_8888).also { Canvas(it).draw() }

    @Test fun theSamePhotoIsEqualAlsoWhenItIsTurned() {
        val paint = Paint().apply { color = Color.RED }
        val photo = picture { drawColor(Color.WHITE); drawCircle(150f, 200f, 120f, paint); drawRect(250f, 400f, 460f, 620f, paint) }
        assertEquals(1f, matcher.similarity(photo, photo), 0.001f)
        val turned = Bitmap.createBitmap(photo, 0, 0, 480, 640, android.graphics.Matrix().apply { postRotate(90f) }, true)
        assertEquals(1f, matcher.similarity(photo, turned), 0.02f)
        val dark = picture { drawColor(Color.BLACK) }
        // 0.45 is the lowest limit in src/services/mission/photo.js. A covered camera must stay below it.
        assertTrue(matcher.similarity(photo, dark) < 0.45f)
    }

    /**
     * Measures the limits in src/services/mission/photo.js with own pictures in the app folder "photo-measure".
     * Names are "thing-number.jpg"; pictures with the same thing belong together. Skipped without pictures.
     */
    @Test fun measure() {
        val files = File(context.filesDir, "photo-measure").listFiles().orEmpty().sortedBy { it.name }
        assumeTrue(files.isNotEmpty())
        val photos = files.associate { it.nameWithoutExtension to matcher.describeTurned(BitmapFactory.decodeFile(it.path)) }
        // Every picture is the saved photo once and is compared with all others.
        for ((saved, wanted) in photos) {
            val line = photos.filterKeys { it != saved }.map { (name, turns) -> "$name=${turns.maxOf { PhotoMatcher.cosine(wanted[0], it) }}" }
            Log.i("PhotoMeasure", "$saved ${line.joinToString(" ")}")
        }
    }
}
