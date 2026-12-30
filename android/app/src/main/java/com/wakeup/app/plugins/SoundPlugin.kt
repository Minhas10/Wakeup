package com.wakeup.app.plugins

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.wakeup.app.alarm.AlarmEngine
import com.wakeup.app.alarm.AlarmPlayer
import com.wakeup.app.alarm.SoundStore
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.MediaAssetEntity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/** The user's own alarm sounds, and a short listen before choosing one. */
@CapacitorPlugin(name = "WakeUpSound")
class SoundPlugin : WakeUpPlugin() {
    private val sounds by lazy { SoundStore(context, AppDatabase.get(context)) }
    private val player by lazy { AlarmPlayer(context) }

    @PluginMethod
    fun getSounds(call: PluginCall) = answer(call) {
        JSObject().put("sounds", JSONArray(sounds.getAll().map(::json)))
    }

    /** Opens the Android file picker. No storage permission is needed. Answers null if the user goes back. */
    @PluginMethod
    fun importSound(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*")
        try {
            startActivityForResult(call, intent, "soundChosen")
        } catch (_: ActivityNotFoundException) {
            call.reject("This phone has no file picker", "NO_FILE_PICKER")
        }
    }

    @ActivityCallback
    private fun soundChosen(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val uri = result.data?.data?.takeIf { result.resultCode == Activity.RESULT_OK }
        answer(call) { JSObject().put("sound", uri?.let { json(sounds.import(it)) } ?: JSONObject.NULL) }
    }

    @PluginMethod
    fun deleteSound(call: PluginCall) = answer(call) {
        val id = call.id()
        withContext(Dispatchers.Main) { player.stop() }
        AlarmEngine.get(context).change { sounds.delete(id) }
        JSObject()
    }

    /** Plays like the alarm would, but without the slow start, vibration and speech. */
    @PluginMethod
    fun playPreview(call: PluginCall) = answer(call) {
        val alarm = call.data.applyTo(AlarmEntity(hour = 0, minute = 0))
            .copy(fadeDuration = 0, vibration = false, voiceLabel = false)
        val file = sounds.file(alarm.soundRef)
        withContext(Dispatchers.Main) { player.start(alarm, file) }
        JSObject()
    }

    @PluginMethod
    fun stopPreview(call: PluginCall) = activity.runOnUiThread {
        player.stop()
        call.resolve()
    }

    override fun handleOnPause() = player.stop()

    override fun handleOnDestroy() {
        player.stop()
        super.handleOnDestroy()
    }

    private fun json(sound: MediaAssetEntity) = JSONObject()
        .put("id", sound.id)
        .put("name", sound.displayName)
        .put("ref", "${AlarmEntity.MEDIA_PREFIX}${sound.id}")
}
