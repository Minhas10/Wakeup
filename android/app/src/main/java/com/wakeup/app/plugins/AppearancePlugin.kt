package com.wakeup.app.plugins

import androidx.appcompat.app.AppCompatDelegate
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.wakeup.app.MainActivity
import com.wakeup.app.alarm.AppLanguage

/** Gives Android the theme and language chosen in the app, so native parts match the screens. */
@CapacitorPlugin(name = "WakeUpAppearance")
class AppearancePlugin : Plugin() {
    /** Ends the start picture. */
    @PluginMethod
    fun pageReady(call: PluginCall) {
        (activity as? MainActivity)?.pageReady = true
        call.resolve()
    }

    @PluginMethod
    fun setTheme(call: PluginCall) {
        val mode = when (call.getString("theme")) {
            "light" -> AppCompatDelegate.MODE_NIGHT_NO
            "dark" -> AppCompatDelegate.MODE_NIGHT_YES
            "system" -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
            else -> return call.reject("Invalid value: theme", "INVALID_INPUT")
        }
        activity.runOnUiThread {
            AppCompatDelegate.setDefaultNightMode(mode)
            call.resolve()
        }
    }

    @PluginMethod
    fun setLanguage(call: PluginCall) {
        val language = call.getString("language")
        if (language !in AppLanguage.SUPPORTED) return call.reject("Invalid value: language", "INVALID_INPUT")
        AppLanguage.set(context, language!!)
        call.resolve()
    }
}
