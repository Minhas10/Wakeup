package com.wakeup.app.plugins

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.graphics.Outline
import android.util.Base64
import android.util.Size
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.lifecycle.awaitInstance
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.mission.BarcodeAnalyzer
import com.wakeup.app.mission.BodyLines
import com.wakeup.app.mission.ItemFinder
import com.wakeup.app.mission.PhotoMatcher
import com.wakeup.app.mission.PhotoStore
import com.wakeup.app.mission.PoseAnalyzer
import com.wakeup.app.mission.SquatState
import java.io.Closeable
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext

/**
 * Camera for the photo, barcode, squat and item missions. The picture lies over a place that React keeps free on the page.
 * Pictures are looked at on the phone only. A picture is kept only if the user saves it as a reference.
 */
@CapacitorPlugin(name = "WakeUpCamera", permissions = [Permission(alias = "camera", strings = [Manifest.permission.CAMERA])])
class CameraPlugin : WakeUpPlugin() {
    private val photos by lazy { PhotoStore(context, AppDatabase.get(context)) }
    private val matcher by lazy { PhotoMatcher(context) }
    private val finder by lazy { ItemFinder(context) }

    /** Everything that belongs to one open camera. Null means closed. */
    private class Session(val view: FrameLayout, val picture: PreviewView, val mode: String, val front: Boolean) {
        var opening: Job? = null
        var camera: Camera? = null
        var provider: ProcessCameraProvider? = null
        var analyzer: Closeable? = null
        val capture = ImageCapture.Builder().setResolutionSelector(MEDIUM_SIZE).build()
    }

    private var session: Session? = null

    override fun load() {
        scope.launch { photos.deleteUnused() }
    }

    /** Opens the camera at a place on the screen. With "ask" the user may see the Android permission question. */
    @PluginMethod
    fun startCamera(call: PluginCall) = activity.runOnUiThread {
        val granted = getPermissionState("camera") == PermissionState.GRANTED
        when {
            call.getString("mode") !in MODES -> call.reject("Invalid value: mode", "INVALID_INPUT")
            !context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY) ->
                call.reject("This phone has no camera", "CAMERA_MISSING")
            granted -> open(call)
            call.getBoolean("ask") == true -> requestPermissionForAlias("camera", call, "permissionAnswered")
            else -> call.reject("The camera is not allowed", "CAMERA_DENIED")
        }
    }

    @PermissionCallback
    private fun permissionAnswered(call: PluginCall) = activity.runOnUiThread {
        if (getPermissionState("camera") == PermissionState.GRANTED) open(call) else call.reject("The camera is not allowed", "CAMERA_DENIED")
    }

    private fun open(call: PluginCall) {
        close()
        val new = Session(FrameLayout(activity), PreviewView(activity), call.getString("mode")!!, call.getBoolean("front") == true)
        session = new
        // TextureView: only this mode can lie over the page and have round corners.
        new.picture.implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        new.view.addView(new.picture)
        // Some missions need no touch for a long time.
        new.view.keepScreenOn = true
        new.view.clipToOutline = true
        new.view.outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) =
                outline.setRoundRect(0, 0, view.width, view.height, 24 * view.resources.displayMetrics.density)
        }
        (bridge.webView.parent as ViewGroup).addView(new.view, FrameLayout.LayoutParams(1, 1))
        place(new.view, call)
        new.opening = scope.launch(Dispatchers.Main) {
            try {
                bind(new)
                call.resolve()
            } catch (error: Exception) {
                if (session === new) close()
                call.reject("The camera did not open", "CAMERA_FAILED", error)
            }
        }
    }

    private suspend fun bind(new: Session) {
        val provider = ProcessCameraProvider.awaitInstance(context)
        new.provider = provider
        val preview = Preview.Builder().build().apply { surfaceProvider = new.picture.surfaceProvider }
        val eyes = listOf(CameraSelector.DEFAULT_BACK_CAMERA, CameraSelector.DEFAULT_FRONT_CAMERA)
        val eye = (if (new.front) eyes.reversed() else eyes).first(provider::hasCamera)
        val second = when (new.mode) {
            "barcode" -> {
                val analyzer = BarcodeAnalyzer { notifyListeners("barcodeFound", JSObject().put("value", it)) }
                new.analyzer = analyzer
                analysis(MEDIUM_SIZE, analyzer)
            }
            "squat" -> {
                val analyzer = squats(new, mirrored = eye == CameraSelector.DEFAULT_FRONT_CAMERA)
                new.analyzer = analyzer
                analysis(SMALL_SIZE, analyzer)
            }
            else -> new.capture
        }
        provider.unbindAll()
        new.camera = provider.bindToLifecycle(activity, eye, preview, second)
    }

    private fun analysis(size: ResolutionSelector, analyzer: ImageAnalysis.Analyzer) = ImageAnalysis.Builder()
        .setResolutionSelector(size).build().apply { setAnalyzer(ContextCompat.getMainExecutor(context), analyzer) }

    /** Sends the event "squat" with the count and with what the camera sees now. */
    private fun squats(new: Session, mirrored: Boolean): PoseAnalyzer {
        val lines = BodyLines(activity, mirrored)
        new.view.addView(lines)
        var state = SquatState.HIDDEN
        return PoseAnalyzer(
            seen = { pose, width, height -> lines.show(pose, width, height, state) },
            changed = { now, count ->
                state = now
                notifyListeners("squat", JSObject().put("state", now.name.lowercase()).put("count", count))
            },
        )
    }

    /** Follows the page after a rotation or when the content moves. */
    @PluginMethod
    fun moveCamera(call: PluginCall) = activity.runOnUiThread {
        session?.let { place(it.view, call) }
        call.resolve()
    }

    private fun place(view: View, call: PluginCall) {
        val page = bridge.webView
        fun value(name: String) = (call.getDouble(name) ?: 0.0).toInt()
        val size = view.layoutParams as ViewGroup.MarginLayoutParams
        size.width = value("width").coerceAtLeast(1)
        size.height = value("height").coerceAtLeast(1)
        view.layoutParams = size
        view.x = page.x + value("x")
        view.y = page.y + value("y")
    }

    @PluginMethod
    fun stopCamera(call: PluginCall) = activity.runOnUiThread {
        close()
        call.resolve()
    }

    private fun close() {
        val old = session ?: return
        session = null
        old.opening?.cancel()
        old.provider?.unbindAll()
        old.analyzer?.close()
        (old.view.parent as? ViewGroup)?.removeView(old.view)
    }

    /** Answers false if this camera has no light. */
    @PluginMethod
    fun setTorch(call: PluginCall) = activity.runOnUiThread {
        val camera = session?.camera
        val works = camera?.cameraInfo?.hasFlashUnit() == true
        if (works) camera?.cameraControl?.enableTorch(call.getBoolean("on") == true)
        call.resolve(JSObject().put("works", works))
    }

    @PluginMethod
    fun savePhoto(call: PluginCall) = answer(call) {
        val photo = photos.save(takePhoto())
        JSObject().put("photoId", photo.id).put("image", image(photo.id))
    }

    @PluginMethod
    fun getPhoto(call: PluginCall) = answer(call) { JSObject().put("image", image(call.id("photoId"))) }

    @PluginMethod
    fun comparePhoto(call: PluginCall) = answer(call) {
        val reference = photos.load(call.id("photoId"))
        val photo = PhotoStore.shrink(takePhoto())
        JSObject().put("similarity", matcher.similarity(reference, photo).toDouble())
    }

    /** Takes a photo and answers which things of a home are in it: { items: [{ name, score }] }, the surest first. */
    @PluginMethod
    fun findItems(call: PluginCall) = answer(call) {
        val found = finder.find(takePhoto()).entries.sortedByDescending { it.value }
        JSObject().put("items", JSArray(found.map { JSObject().put("name", it.key).put("score", it.value.toDouble()) }))
    }

    private suspend fun image(id: Long) =
        "data:image/jpeg;base64," + Base64.encodeToString(photos.file(id).readBytes(), Base64.NO_WRAP)

    private suspend fun takePhoto(): Bitmap = withContext(Dispatchers.Main) {
        val capture = session?.capture ?: throw IllegalStateException("The camera is closed")
        val picture = suspendCancellableCoroutine { next ->
            capture.takePicture(ContextCompat.getMainExecutor(context), object : ImageCapture.OnImageCapturedCallback() {
                override fun onCaptureSuccess(image: ImageProxy) = next.resume(image)
                override fun onError(exception: ImageCaptureException) = next.resumeWithException(exception)
            })
        }
        withContext(Dispatchers.Default) { picture.use(::upright) }
    }

    private fun upright(picture: ImageProxy): Bitmap {
        val bitmap = picture.toBitmap()
        val degrees = picture.imageInfo.rotationDegrees.toFloat()
        return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, Matrix().apply { postRotate(degrees) }, true)
    }

    override fun handleOnDestroy() {
        close()
        super.handleOnDestroy()
    }

    private companion object {
        val MODES = setOf("photo", "barcode", "squat")

        /** Sharp enough for small barcodes. Full camera pictures would be slow and need much memory. */
        val MEDIUM_SIZE = size(1280, 960)

        /** Enough to see a body, and fast. */
        val SMALL_SIZE = size(640, 480)

        private fun size(width: Int, height: Int) = ResolutionSelector.Builder()
            .setResolutionStrategy(ResolutionStrategy(Size(width, height), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
            .build()
    }
}
