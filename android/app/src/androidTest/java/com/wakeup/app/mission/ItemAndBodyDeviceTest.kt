package com.wakeup.app.mission

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.pose.PoseDetection
import com.google.mlkit.vision.pose.defaults.PoseDetectorOptions
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The neural networks run only on a real or virtual phone. The two "measure" tests use own pictures in the app
 * folders "item-measure" and "body-measure", write what was found to "result.txt" there, and are skipped without pictures.
 */
@RunWith(AndroidJUnit4::class)
class ItemAndBodyDeviceTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private fun pictures(folder: String) = File(context.filesDir, folder).listFiles().orEmpty().filter { it.name.endsWith(".jpg") }.sortedBy { it.name }

    @Test fun anEmptyPictureHasNoItems() {
        val grey = Bitmap.createBitmap(640, 480, Bitmap.Config.ARGB_8888).apply { eraseColor(Color.GRAY) }
        val found = ItemFinder(context).find(grey)
        assertTrue("$found", found.values.all { it < 0.3f })
    }

    @Test fun measureItems() {
        val files = pictures("item-measure")
        assumeTrue(files.isNotEmpty())
        // Another model can be compared by putting it into the folder as "other.tflite".
        val other = File(context.filesDir, "item-measure/other.tflite").takeIf { it.exists() }?.readBytes()
        val finder = if (other == null) {
            ItemFinder(context)
        } else {
            ItemFinder(ByteBuffer.allocateDirect(other.size).order(ByteOrder.nativeOrder()).put(other).apply { rewind() })
        }
        File(context.filesDir, "item-measure/result.txt").printWriter().use { out ->
            for (file in files) out.println("${file.name} ${finder.find(BitmapFactory.decodeFile(file.path))}")
        }
    }

    @Test fun measureBodies() {
        val files = pictures("body-measure")
        assumeTrue(files.isNotEmpty())
        val options = PoseDetectorOptions.Builder().setDetectorMode(PoseDetectorOptions.SINGLE_IMAGE_MODE).build()
        PoseDetection.getClient(options).use { detector ->
            File(context.filesDir, "body-measure/result.txt").printWriter().use { out ->
                for (file in files) {
                    val pose = Tasks.await(detector.process(InputImage.fromBitmap(BitmapFactory.decodeFile(file.path), 0)))
                    out.println("${file.name} ${PoseAnalyzer.bodyOf(pose)?.run { (knee - hip) / (ankle - knee) }}")
                }
            }
        }
    }
}
