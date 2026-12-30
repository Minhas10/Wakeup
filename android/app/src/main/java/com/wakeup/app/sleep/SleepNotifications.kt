package com.wakeup.app.sleep

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.PendingIntentCompat
import androidx.core.content.ContextCompat
import com.wakeup.app.MainActivity
import com.wakeup.app.R
import com.wakeup.app.alarm.AppLanguage

/** Without the notification permission Android drops these silently. */
@SuppressLint("MissingPermission")
class SleepNotifications(private val context: Context) {
    private val manager = NotificationManagerCompat.from(context)
    private val texts get() = AppLanguage.localized(context)

    /** Stays as long as the phone tracks. It always says if the microphone is on. */
    fun tracking(listening: Boolean): Notification = base(STATUS)
        .setContentTitle(texts.getString(R.string.sleep_on))
        .setContentText(texts.getString(if (listening) R.string.sleep_listening else R.string.sleep_movement))
        .setSilent(true)
        .setOngoing(true)
        .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        .addAction(0, texts.getString(R.string.sleep_awake), button(SleepTrackingService::class.java, SleepTrackingService.STOP))
        .build()

    fun sound(): Notification = base(STATUS)
        .setContentTitle(texts.getString(R.string.sleep_sound))
        .setSilent(true)
        .setOngoing(true)
        .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        .addAction(0, texts.getString(R.string.sleep_sound_stop), button(SleepAudioService::class.java, SleepAudioService.STOP))
        .build()

    fun showBedtime(nextAlarm: String?) = manager.notify(
        BEDTIME_ID,
        base(BEDTIME)
            .setContentTitle(texts.getString(R.string.bedtime_title))
            .setContentText(if (nextAlarm == null) texts.getString(R.string.bedtime_no_alarm) else texts.getString(R.string.bedtime_alarm, nextAlarm))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .build(),
    )

    private fun base(channel: String): NotificationCompat.Builder {
        createChannels()
        return NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_sleep)
            .setColor(ContextCompat.getColor(context, R.color.colorPrimary))
            .setContentIntent(openSleep())
    }

    private fun openSleep(): PendingIntent = PendingIntentCompat.getActivity(
        context,
        0,
        Intent(context, MainActivity::class.java).setData(OPEN_SLEEP).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        PendingIntent.FLAG_UPDATE_CURRENT,
        false,
    )!!

    /** The service of the button runs already, so Android allows this from the lock screen too. */
    private fun button(service: Class<out Service>, action: String): PendingIntent =
        PendingIntentCompat.getService(context, 0, Intent(context, service).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT, false)!!

    private fun createChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        manager.createNotificationChannel(NotificationChannel(STATUS, texts.getString(R.string.channel_sleep), NotificationManager.IMPORTANCE_LOW))
        manager.createNotificationChannel(NotificationChannel(BEDTIME, texts.getString(R.string.channel_bedtime), NotificationManager.IMPORTANCE_DEFAULT))
    }

    companion object {
        val OPEN_SLEEP: Uri = Uri.parse("wakeup://open/sleep")
        const val TRACKING_ID = 10
        const val SOUND_ID = 11
        const val BEDTIME_ID = 12
        private const val STATUS = "sleep_status"
        private const val BEDTIME = "bedtime"
    }
}
