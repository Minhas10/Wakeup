package com.wakeup.app.alarm

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.PendingIntentCompat
import androidx.core.content.ContextCompat
import androidx.core.os.UserManagerCompat
import com.wakeup.app.R
import com.wakeup.app.data.entity.AlarmOccurrenceEntity
import java.text.DateFormat
import java.util.Date

/** The way out of an alarm with open missions. The pause stops a half-asleep tap from skipping them. */
enum class EmergencyStep { OFFERED, WAITING, READY }

/** All alarm notifications. Their buttons work natively, with no WebView running. */
// Without the notification permission Android drops these silently. The app warns the user about that.
@SuppressLint("MissingPermission")
class AlarmNotificationManager(private val context: Context) {
    private val manager = NotificationManagerCompat.from(context)

    /** False if the user turned off notifications or the alarm channel. Then nothing can open on the lock screen. */
    fun canShowAlarm(): Boolean {
        createChannels()
        val channel = manager.getNotificationChannelCompat(RINGING)
        return manager.areNotificationsEnabled() &&
            (channel == null || channel.importance >= NotificationManagerCompat.IMPORTANCE_HIGH)
    }

    fun canUseFullScreen(): Boolean = manager.canUseFullScreenIntent()

    /**
     * [alarm] is null only if it ended before the service had time to start.
     * [pageOpen]: the ringing page is visible. A banner would only cover it, so the notification stays in the list.
     */
    fun ringing(
        alarm: ActiveAlarm?,
        step: EmergencyStep = EmergencyStep.OFFERED,
        pageOpen: Boolean = false,
        fullScreen: Boolean = true,
    ): Notification = build(if (pageOpen) QUIET else RINGING, alarm, step, fullScreen && !pageOpen).build()

    /** Used when Android refuses the sound service. The notification itself then plays the alarm sound. */
    fun showFallback(alarm: ActiveAlarm) = manager.notify(
        RINGING_ID,
        // No service runs that could count the waiting time.
        build(FALLBACK, alarm, EmergencyStep.READY, fullScreen = true).build().apply { flags = flags or Notification.FLAG_INSISTENT },
    )

    fun cancelRinging() = manager.cancel(RINGING_ID)

    /** Shows exactly these snoozed alarms and removes the others. */
    fun showSnoozed(snoozed: List<ActiveAlarm>) {
        val texts = texts()
        val tags = snoozed.map { "snooze-${it.occurrence.id}" }
        cancelOthers(SNOOZED_ID, tags)
        for ((alarm, tag) in snoozed.zip(tags)) {
            val row = alarm.occurrence
            val title = if (row.test) R.string.test_waiting else R.string.snoozed_until
            val builder = base(QUIET, texts)
                .setContentTitle(texts.getString(title, clockText(row.ringAt ?: row.scheduledAt)))
                .setContentText(row.label.ifEmpty { null })
                .setOngoing(true)
                .setOnlyAlertOnce(true)
            if (alarm.stoppable) builder.addAction(0, texts.getString(R.string.stop), button(AlarmReceiver.STOP, row.id))
            manager.notify(tag, SNOOZED_ID, builder.build())
        }
    }

    /** The wake-up check: first a quiet note with the time, then the question with a sound. */
    fun showChecks(checking: List<ActiveAlarm>) {
        val texts = texts()
        // Each step has its own tag, because only a new notification makes a sound.
        val tags = checking.map {
            val step = if (it.reminding) "again" else if (it.asking) "ask" else "wait"
            "$step-${it.occurrence.id}"
        }
        cancelOthers(CHECK_ID, tags)
        for ((alarm, tag) in checking.zip(tags)) {
            val time = clockText(alarm.nextAt ?: continue)
            val builder = base(if (alarm.asking) CHECK else QUIET, texts).setOngoing(true).setOnlyAlertOnce(true)
            if (alarm.asking) {
                val body = texts.getString(R.string.check_body, time)
                builder.setContentTitle(texts.getString(R.string.check_title))
                    .setContentText(body)
                    .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_ALARM)
                    .addAction(0, texts.getString(R.string.sleep_awake), button(AlarmReceiver.AWAKE, alarm.occurrence.id))
            } else {
                builder.setContentTitle(texts.getString(R.string.check_waiting, time)).setContentText(alarm.occurrence.label.ifEmpty { null })
            }
            manager.notify(tag, CHECK_ID, builder.build())
        }
    }

    private fun cancelOthers(id: Int, tags: List<String>) {
        for (old in manager.activeNotifications) if (old.id == id && old.tag !in tags) manager.cancel(old.tag, id)
    }

    fun showUnanswered(row: AlarmOccurrenceEntity) {
        val texts = texts()
        val missed = row.outcome == AlarmOccurrenceEntity.MISSED
        val notification = base(QUIET, texts)
            .setContentTitle(texts.getString(if (missed) R.string.missed_title else R.string.timed_out_title, clockText(row.scheduledAt)))
            .setContentText(texts.getString(if (missed) R.string.missed_body else R.string.timed_out_body))
            .setAutoCancel(true)
            .build()
        manager.notify("ended-${row.id}", ENDED_ID, notification)
    }

    fun clockText(time: Long): String =
        DateFormat.getTimeInstance(DateFormat.SHORT, AppLanguage.locale(context)).format(Date(time))

    private fun build(channel: String, alarm: ActiveAlarm?, step: EmergencyStep, fullScreen: Boolean): NotificationCompat.Builder {
        val texts = texts()
        val row = alarm?.occurrence
        val builder = base(channel, texts)
            .setContentTitle(row?.label?.ifEmpty { null } ?: texts.getString(R.string.alarm))
            .setContentText(clockText(row?.scheduledAt ?: System.currentTimeMillis()))
            .setPriority(if (channel == QUIET) NotificationCompat.PRIORITY_LOW else NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setOngoing(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        if (row == null) return builder
        builder.setDeleteIntent(button(AlarmReceiver.SHOW, row.id))
        // The app screens cannot open before the first unlock after a restart. The buttons below still work.
        val unlocked = UserManagerCompat.isUserUnlocked(context)
        if (!unlocked) {
            builder.setContentText(texts.getString(R.string.open_arrow, clockText(row.scheduledAt)))
        } else if (fullScreen) {
            builder.setFullScreenIntent(AlarmScheduler.openApp(context), true)
        }
        if (alarm.snoozesLeft > 0 && (alarm.snoozable || !unlocked)) {
            builder.addAction(0, texts.getString(R.string.snooze), button(AlarmReceiver.SNOOZE, row.id))
        }
        if (alarm.stoppable || !unlocked) {
            return builder.addAction(0, texts.getString(R.string.stop), button(AlarmReceiver.STOP, row.id))
        }
        return when (step) {
            EmergencyStep.OFFERED -> builder.setContentText(texts.getString(R.string.missions_open))
                .addAction(0, texts.getString(R.string.emergency), button(AlarmReceiver.ASK_EMERGENCY, row.id))
            EmergencyStep.WAITING -> builder.setContentText(texts.getString(R.string.emergency_wait))
            EmergencyStep.READY -> builder.setContentText(texts.getString(R.string.emergency_ready))
                .addAction(0, texts.getString(R.string.emergency_confirm), button(AlarmReceiver.EMERGENCY, row.id))
        }
    }

    private fun base(channel: String, texts: Context): NotificationCompat.Builder {
        createChannels(texts)
        return NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_alarm)
            .setColor(ContextCompat.getColor(context, R.color.colorPrimary))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(AlarmScheduler.openApp(context))
    }

    private fun texts() = AppLanguage.localized(context)

    private fun button(action: String, occurrenceId: Long): PendingIntent = PendingIntentCompat.getBroadcast(
        context,
        0,
        Intent(context, AlarmReceiver::class.java)
            .setAction(action)
            .setData(Uri.parse("wakeup://occurrence/$occurrenceId")),
        PendingIntent.FLAG_UPDATE_CURRENT,
        false,
    )!!

    /** Creating a channel again only updates its name, so user choices are kept. */
    private fun createChannels(texts: Context = texts()) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        // The service plays the sound and vibrates, so this channel stays silent.
        val ringing = NotificationChannel(RINGING, texts.getString(R.string.channel_ringing), NotificationManager.IMPORTANCE_HIGH)
        ringing.setSound(null, null)
        ringing.enableVibration(false)
        val fallback = NotificationChannel(FALLBACK, texts.getString(R.string.channel_fallback), NotificationManager.IMPORTANCE_HIGH)
        fallback.setSound(
            Settings.System.DEFAULT_ALARM_ALERT_URI,
            AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build(),
        )
        val quiet = NotificationChannel(QUIET, texts.getString(R.string.channel_status), NotificationManager.IMPORTANCE_LOW)
        // The notification sound of a phone is short and easy to miss. This one is longer and uses the alarm volume.
        // Android stops it as soon as the notification goes away.
        val check = NotificationChannel(CHECK, texts.getString(R.string.channel_check), NotificationManager.IMPORTANCE_HIGH)
        val sound = context.resources.getResourceEntryName(R.raw.wake_check)
        check.setSound(
            Uri.parse("android.resource://${context.packageName}/raw/$sound"),
            AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build(),
        )
        check.enableVibration(true)
        // Android never changes the sound of an existing channel, so the new sound needed a new one.
        manager.deleteNotificationChannel(OLD_CHECK)
        for (channel in listOf(ringing, fallback, quiet, check)) {
            channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            manager.createNotificationChannel(channel)
        }
    }

    companion object {
        const val RINGING = "alarm_ringing"
        const val FALLBACK = "alarm_fallback"
        const val QUIET = "alarm_status"
        const val CHECK = "alarm_question"
        /** Used by version 0.7.0. */
        private const val OLD_CHECK = "alarm_check"
        const val RINGING_ID = 1
        private const val SNOOZED_ID = 2
        private const val ENDED_ID = 3
        const val CHECK_ID = 4
    }
}
