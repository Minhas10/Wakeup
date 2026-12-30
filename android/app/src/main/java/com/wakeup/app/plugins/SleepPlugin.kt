package com.wakeup.app.plugins

import android.Manifest
import android.content.Intent
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.wakeup.app.data.entity.SleepEventEntity
import com.wakeup.app.data.entity.SleepSessionEntity
import com.wakeup.app.sleep.Bedtime
import com.wakeup.app.sleep.BedtimeReminder
import com.wakeup.app.sleep.NoiseMaker
import com.wakeup.app.sleep.SleepAudioService
import com.wakeup.app.sleep.SleepEngine
import com.wakeup.app.sleep.SleepNotifications
import com.wakeup.app.sleep.SleepState
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Sleep tracking, calm sounds and the bedtime reminder. Finished nights are read through StoragePlugin. */
@CapacitorPlugin(name = "WakeUpSleep", permissions = [Permission(alias = "microphone", strings = [Manifest.permission.RECORD_AUDIO])])
class SleepPlugin : WakeUpPlugin() {
    private val engine by lazy { SleepEngine.get(context) }
    private val reminder by lazy { BedtimeReminder(context) }

    override fun load() {
        scope.launch { engine.state.collect { notifyListeners("sleepChanged", json(it), true) } }
        openPage(activity.intent)
    }

    override fun handleOnNewIntent(intent: Intent) = openPage(intent)

    /** The user tapped a sleep notification. */
    private fun openPage(intent: Intent?) {
        if (intent?.data != SleepNotifications.OPEN_SLEEP) return
        // A page that starts again must not jump there a second time.
        intent.data = null
        notifyListeners("openSleep", JSObject(), true)
    }

    override fun handleOnStart() {
        scope.launch { engine.resume() }
    }

    @PluginMethod
    fun getSleepState(call: PluginCall) = answer(call) {
        engine.load()
        json(engine.state.value)
    }

    @PluginMethod
    fun startSleep(call: PluginCall) = answer(call) {
        val snoring = call.data.requireBoolean("snoring")
        if (snoring && !microphoneAllowed()) throw InvalidInputException("snoring")
        engine.start(snoring)
        json(engine.state.value)
    }

    /** Answers with the finished session, or null if it was too short to keep. */
    @PluginMethod
    fun stopSleep(call: PluginCall) = answer(call) { JSObject().put("session", engine.stop()?.toJson() ?: JSONObject.NULL) }

    @PluginMethod
    fun askForMicrophone(call: PluginCall) =
        if (microphoneAllowed()) microphoneAnswered(call) else requestPermissionForAlias("microphone", call, "microphoneAnswered")

    @PermissionCallback
    private fun microphoneAnswered(call: PluginCall) = call.resolve(JSObject().put("allowed", microphoneAllowed()))

    private fun microphoneAllowed() = getPermissionState("microphone") == PermissionState.GRANTED

    @PluginMethod
    fun playSound(call: PluginCall) = answer(call) {
        val name = call.getString("name")?.takeIf { it in NoiseMaker.NAMES } ?: throw InvalidInputException("name")
        val volume = call.data.requireLong("volume", 5L..100L).toInt()
        SleepAudioService.play(context, name, volume, call.data.requireLong("minutes", 0L..600L).toInt())
        JSObject()
    }

    @PluginMethod
    fun stopSound(call: PluginCall) = answer(call) {
        SleepAudioService.stop()
        JSObject()
    }

    @PluginMethod
    fun getBedtime(call: PluginCall) = call.resolve(json(reminder.get()))

    @PluginMethod
    fun setBedtime(call: PluginCall) = answer(call) {
        val bedtime = Bedtime(
            enabled = call.data.requireBoolean("enabled"),
            hour = call.data.requireLong("hour", 0L..23L).toInt(),
            minute = call.data.requireLong("minute", 0L..59L).toInt(),
            repeatMask = call.data.requireLong("repeatMask", 0L..127L).toInt(),
        )
        reminder.set(bedtime)
        json(bedtime)
    }

    private fun json(bedtime: Bedtime) = JSObject()
        .put("enabled", bedtime.enabled)
        .put("hour", bedtime.hour)
        .put("minute", bedtime.minute)
        .put("repeatMask", bedtime.repeatMask)

    private fun json(state: SleepState) = JSObject()
        .put("session", state.session?.toJson() ?: JSONObject.NULL)
        .put("listening", state.listening)
        .put("sound", state.sound?.let { JSONObject().put("name", it.name).put("volume", it.volume).put("endsAt", it.endsAt ?: JSONObject.NULL) } ?: JSONObject.NULL)
        .put("microphoneAllowed", microphoneAllowed())
        .put("feelsMovement", engine.feelsMovement)
}

fun SleepSessionEntity.toJson(): JSONObject = JSONObject()
    .put("id", id)
    .put("startedAt", startedAt)
    .put("endedAt", endedAt ?: JSONObject.NULL)
    .put("estimatedSleepMs", estimatedSleepMs ?: JSONObject.NULL)
    .put("sleepLatencyMs", sleepLatencyMs ?: JSONObject.NULL)
    .put("awakeDurationMs", awakeDurationMs ?: JSONObject.NULL)
    .put("sleepScore", sleepScore ?: JSONObject.NULL)
    .put("trackingMode", trackingMode)
    .put("audioEnabled", audioEnabled)

fun SleepEventEntity.toJson(): JSONObject = JSONObject()
    .put("eventType", eventType)
    .put("occurredAt", occurredAt)
    .put("durationMs", durationMs)
