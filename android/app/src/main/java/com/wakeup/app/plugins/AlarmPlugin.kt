package com.wakeup.app.plugins

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.wakeup.app.alarm.AlarmEngine
import com.wakeup.app.alarm.AlarmNotificationManager
import com.wakeup.app.alarm.AlarmState
import com.wakeup.app.alarm.Autostart
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/** Ringing alarms, and the phone settings they depend on. Saving an alarm already schedules it. */
@CapacitorPlugin(
    name = "WakeUpAlarm",
    permissions = [Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])],
)
class AlarmPlugin : WakeUpPlugin() {
    private val engine by lazy { AlarmEngine.get(context) }
    private val notifications by lazy { AlarmNotificationManager(context) }

    /** Tells React about every change, also one that happened before the page was ready. */
    override fun load() {
        scope.launch { engine.state.collect { notifyListeners("activeAlarmChanged", json(it), true) } }
    }

    @PluginMethod
    fun getActiveAlarm(call: PluginCall) = call.resolve(json(engine.state.value))

    @PluginMethod
    fun snoozeAlarm(call: PluginCall) = answer(call) {
        engine.snooze(call.id("occurrenceId"))
        json(engine.state.value)
    }

    @PluginMethod
    fun stopAlarm(call: PluginCall) = answer(call) {
        engine.stop(call.id("occurrenceId"))
        json(engine.state.value)
    }

    /** The answer to the wake-up check. */
    @PluginMethod
    fun confirmAwake(call: PluginCall) = answer(call) {
        engine.confirmAwake(call.id("occurrenceId"))
        json(engine.state.value)
    }

    /** Remembers when a mission was opened. */
    @PluginMethod
    fun startMission(call: PluginCall) = answer(call) {
        engine.startMission(call.id("occurrenceId"), call.id("missionId"))
        json(engine.state.value)
    }

    /** React reports a finished mission. The engine keeps the count and stops the alarm after the last one, or snoozes it if asked. */
    @PluginMethod
    fun completeMission(call: PluginCall) = answer(call) {
        engine.completeMission(
            call.id("occurrenceId"),
            call.id("missionId"),
            attempts = call.data.requireLong("attempts", 0L..100_000L).toInt(),
            score = call.data.requireLong("score", 0L..100L).toInt(),
            replaced = call.data.requireBoolean("replaced"),
            snooze = call.data.has("snooze") && call.data.requireBoolean("snooze"),
        )
        json(engine.state.value)
    }

    @PluginMethod
    fun emergencyStop(call: PluginCall) = answer(call) {
        engine.emergencyStop(call.id("occurrenceId"))
        json(engine.state.value)
    }

    @PluginMethod
    fun testAlarm(call: PluginCall) = answer(call) {
        engine.startTest(call.id("alarmId"))
        json(engine.state.value)
    }

    /** Everything on the phone that can stop an alarm from being seen or heard. */
    @PluginMethod
    fun checkAlarmPermission(call: PluginCall) = call.resolve(
        JSObject()
            .put("exactAlarm", engine.scheduler.canBeExact())
            .put("notifications", notifications.canShowAlarm())
            .put("fullScreen", notifications.canUseFullScreen())
            .put("volume", context.getSystemService(AudioManager::class.java).getStreamVolume(AudioManager.STREAM_ALARM) > 0)
            .put("battery", context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName))
            // Missing on phones without this setting.
            .put("autostart", Autostart.state(context)),
    )

    /** Shows the Android question for notifications. Android shows it at most twice. */
    @PluginMethod
    fun requestAlarmPermission(call: PluginCall) {
        val mustAsk = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") != PermissionState.GRANTED
        if (mustAsk) requestPermissionForAlias("notifications", call, "permissionAnswered") else checkAlarmPermission(call)
    }

    @PermissionCallback
    private fun permissionAnswered(call: PluginCall) = checkAlarmPermission(call)

    @PluginMethod
    fun openAlarmSettings(call: PluginCall) {
        val app = Uri.parse("package:${context.packageName}")
        val intent = when (call.getString("name")) {
            "exactAlarm" -> Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app)
            "notifications" ->
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            "fullScreen" -> Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app)
            "volume" -> Intent(Settings.ACTION_SOUND_SETTINGS)
            "battery" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            "autostart" -> Autostart.settingsPage()
            "camera", "microphone" -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app)
            else -> return call.reject("Invalid value: name", "INVALID_INPUT")
        }
        try {
            activity.startActivity(intent)
        } catch (error: RuntimeException) {
            if (error !is ActivityNotFoundException && error !is SecurityException) throw error
            // Some phones do not have every screen, or do not let apps open it. The app's own page exists everywhere.
            activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app))
        }
        call.resolve()
    }

    private fun json(state: AlarmState) = JSObject()
        .put("ringing", state.ringing?.toJson() ?: JSONObject.NULL)
        .put("snoozed", JSONArray(state.snoozed.map { it.toJson() }))
        .put("checking", JSONArray(state.checking.map { it.toJson() }))
}
