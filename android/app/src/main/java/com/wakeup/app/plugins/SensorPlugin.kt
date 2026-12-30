package com.wakeup.app.plugins

import android.Manifest
import android.content.Context
import android.content.pm.ActivityInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.wakeup.app.mission.ShakeDetector
import com.wakeup.app.mission.StepDetector
import com.wakeup.app.mission.WalkCounter

/** Movement of the phone for missions. Counting happens here, React only shows the number. */
@CapacitorPlugin(name = "WakeUpSensor", permissions = [Permission(alias = "steps", strings = [Manifest.permission.ACTIVITY_RECOGNITION])])
class SensorPlugin : Plugin() {
    private val sensors by lazy { context.getSystemService(Context.SENSOR_SERVICE) as SensorManager }
    private val accelerometer get() = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val stepSensor get() = sensors.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR)
    private var listener: SensorEventListener? = null

    /** A page that starts again after a crash must not keep the lock of the page before. */
    override fun load() = keepScreenDirection(false)

    /** Starts to count from zero. Every new shake sends the event "shake" with the count. */
    @PluginMethod
    fun startShakeDetection(call: PluginCall) = activity.runOnUiThread {
        val strength = ShakeDetector.STRENGTHS[call.getString("strength")]
            ?: return@runOnUiThread call.reject("Invalid value: strength", "INVALID_INPUT")
        val shakes = ShakeDetector(strength)
        val works = listen(accelerometer) { event ->
            val (x, y, z) = event.values
            if (shakes.add(x, y, z, event.timestamp)) notifyListeners("shake", JSObject().put("count", shakes.count))
        }
        if (!works) return@runOnUiThread call.reject("This phone has no accelerometer", "NO_SENSOR")
        keepScreenDirection(true)
        call.resolve()
    }

    @PluginMethod
    fun stopShakeDetection(call: PluginCall) = stop(call)

    /**
     * Starts to count from zero. Every step sends the event "step" with the count and the time of real walking.
     * Without a step sensor, or without the permission for it, the accelerometer finds the steps.
     */
    @PluginMethod
    fun startStepCounting(call: PluginCall) = activity.runOnUiThread {
        val walk = WalkCounter()
        fun step(time: Long) {
            walk.add(time)
            notifyListeners("step", JSObject().put("count", walk.steps).put("walkedMillis", walk.walkedMillis))
        }
        val own = StepDetector()
        val works = (stepsAllowed() && listen(stepSensor) { step(it.timestamp) }) || listen(accelerometer) { event ->
            val (x, y, z) = event.values
            own.add(x, y, z, event.timestamp).forEach(::step)
        }
        if (works) call.resolve() else call.reject("This phone cannot feel steps", "NO_STEPS")
    }

    @PluginMethod
    fun stopStepCounting(call: PluginCall) = stop(call)

    /** Says whether the exact step sensor exists and may be used. */
    @PluginMethod
    fun checkSteps(call: PluginCall) = call.resolve(stepState())

    @PluginMethod
    fun askForSteps(call: PluginCall) {
        if (stepsAllowed()) call.resolve(stepState()) else requestPermissionForAlias("steps", call, "stepsAnswered")
    }

    @PermissionCallback
    private fun stepsAnswered(call: PluginCall) = call.resolve(stepState())

    private fun stepState() = JSObject()
        .put("sensor", stepSensor != null)
        .put("motion", accelerometer != null)
        .put("allowed", stepsAllowed())

    /** Before Android 10 no permission is needed. */
    private fun stepsAllowed() = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || getPermissionState("steps") == PermissionState.GRANTED

    private fun listen(sensor: Sensor?, onEvent: (SensorEvent) -> Unit): Boolean {
        endListening()
        if (sensor == null) return false
        val new = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) = onEvent(event)
            override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) = Unit
        }
        if (!sensors.registerListener(new, sensor, SensorManager.SENSOR_DELAY_GAME)) return false
        listener = new
        // Nobody touches the screen while walking or shaking.
        bridge.webView.keepScreenOn = true
        return true
    }

    private fun endListening() {
        listener?.let(sensors::unregisterListener)
        listener = null
        bridge.webView.keepScreenOn = false
    }

    private fun stop(call: PluginCall) = activity.runOnUiThread {
        endListening()
        keepScreenDirection(false)
        call.resolve()
    }

    /** Shaking would turn the page to the side again and again. */
    private fun keepScreenDirection(keep: Boolean) {
        activity.requestedOrientation = if (keep) ActivityInfo.SCREEN_ORIENTATION_LOCKED else ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }

    override fun handleOnDestroy() {
        listener?.let(sensors::unregisterListener)
        listener = null
    }
}
