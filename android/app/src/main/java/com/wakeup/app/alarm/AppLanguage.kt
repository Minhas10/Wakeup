package com.wakeup.app.alarm

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

/**
 * The language chosen in the app, for notifications and speech. It is kept in device-protected storage,
 * because an alarm can ring before the first unlock.
 */
object AppLanguage {
    private const val KEY = "language"
    val SUPPORTED = setOf("en", "bn")

    private fun store(context: Context) =
        context.createDeviceProtectedStorageContext().getSharedPreferences("appearance", Context.MODE_PRIVATE)

    fun set(context: Context, language: String) = store(context).edit().putString(KEY, language).apply()

    fun locale(context: Context): Locale =
        if (store(context).getString(KEY, "en") == "bn") Locale("bn", "BD") else Locale.US

    fun localized(context: Context, locale: Locale = locale(context)): Context =
        context.createConfigurationContext(Configuration(context.resources.configuration).apply { setLocale(locale) })
}
