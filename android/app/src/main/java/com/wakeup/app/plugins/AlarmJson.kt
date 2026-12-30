package com.wakeup.app.plugins

import com.wakeup.app.alarm.ActiveAlarm
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.entity.AlarmOccurrenceEntity
import com.wakeup.app.data.entity.MissionAttemptEntity
import org.json.JSONArray
import org.json.JSONObject

class InvalidInputException(field: String) : Exception("Invalid value: $field")

private const val MAX_LABEL = 60
private const val MAX_MISSIONS = 20
private const val MAX_CONFIG = 10_000
private val SOUND_REF = Regex("default|builtin|media:\\d{1,18}")
private val MISSION_TYPES = setOf(
    "math", "memory", "typing", "photo", "barcode", "shake", "step", "walking", "squat", "aiItemHunt",
)

/** Reads a whole number. JavaScript numbers arrive as Int, Long or Double, so all are accepted. */
fun JSONObject.requireLong(name: String, range: LongRange = 1..Long.MAX_VALUE): Long {
    val value = opt(name) as? Number ?: throw InvalidInputException(name)
    val whole = value.toLong()
    if (whole.toDouble() != value.toDouble() || whole !in range) throw InvalidInputException(name)
    return whole
}

fun JSONObject.requireBoolean(name: String): Boolean =
    opt(name) as? Boolean ?: throw InvalidInputException(name)

private fun JSONObject.requireInt(name: String, range: IntRange): Int =
    requireLong(name, range.first.toLong()..range.last.toLong()).toInt()

/** New alarm: the time is required, everything else has a default. */
fun JSONObject.toNewAlarm(): AlarmEntity {
    for (name in listOf("hour", "minute")) if (!has(name)) throw InvalidInputException(name)
    return applyTo(AlarmEntity(hour = 0, minute = 0))
}

/** Changes only the fields that were sent, so a field this screen does not know is never lost. */
fun JSONObject.applyTo(alarm: AlarmEntity): AlarmEntity {
    fun int(name: String, old: Int, range: IntRange) = if (has(name)) requireInt(name, range) else old
    fun bool(name: String, old: Boolean) = if (has(name)) requireBoolean(name) else old
    fun text(name: String, old: String, valid: (String) -> Boolean): String {
        if (!has(name)) return old
        val value = (opt(name) as? String)?.trim()
        return value?.takeIf(valid) ?: throw InvalidInputException(name)
    }
    return alarm.copy(
        hour = int("hour", alarm.hour, 0..23),
        minute = int("minute", alarm.minute, 0..59),
        label = text("label", alarm.label) { it.length <= MAX_LABEL },
        enabled = bool("enabled", alarm.enabled),
        repeatMask = int("repeatMask", alarm.repeatMask, 0..127),
        soundRef = text("soundRef", alarm.soundRef) { SOUND_REF.matches(it) },
        volume = int("volume", alarm.volume, 10..100),
        fadeDuration = int("fadeDuration", alarm.fadeDuration, 0..600),
        vibration = bool("vibration", alarm.vibration),
        snoozeMinutes = int("snoozeMinutes", alarm.snoozeMinutes, 1..60),
        snoozeLimit = int("snoozeLimit", alarm.snoozeLimit, 0..20),
        voiceLabel = bool("voiceLabel", alarm.voiceLabel),
        autoDismissMinutes = int("autoDismissMinutes", alarm.autoDismissMinutes, 1..120),
        wakeCheckMinutes = int("wakeCheckMinutes", alarm.wakeCheckMinutes, 0..60),
    )
}

fun AlarmEntity.toJson(nextAt: Long?): JSONObject = JSONObject()
    .put("id", id)
    .put("hour", hour)
    .put("minute", minute)
    .put("label", label)
    .put("enabled", enabled)
    .put("repeatMask", repeatMask)
    .put("oneShotDate", oneShotDate ?: JSONObject.NULL)
    .put("timeZoneId", timeZoneId)
    .put("soundRef", soundRef)
    .put("volume", volume)
    .put("fadeDuration", fadeDuration)
    .put("vibration", vibration)
    .put("snoozeMinutes", snoozeMinutes)
    .put("snoozeLimit", snoozeLimit)
    .put("voiceLabel", voiceLabel)
    .put("autoDismissMinutes", autoDismissMinutes)
    .put("wakeCheckMinutes", wakeCheckMinutes)
    .put("createdAt", createdAt)
    .put("updatedAt", updatedAt)
    .put("nextAt", nextAt ?: JSONObject.NULL)

fun ActiveAlarm.toJson(): JSONObject = JSONObject()
    .put("id", occurrence.id)
    .put("label", occurrence.label)
    .put("scheduledAt", occurrence.scheduledAt)
    .put("ringAt", occurrence.ringAt ?: JSONObject.NULL)
    .put("snoozesLeft", snoozesLeft)
    .put("snoozeMinutes", alarm.snoozeMinutes)
    .put("test", occurrence.test)
    .put("stoppable", stoppable)
    .put("snoozable", snoozable)
    .put("asking", asking)
    .put("nextAt", nextAt ?: JSONObject.NULL)
    .put("missions", JSONArray(missions.map { it.toJson().put("done", it.id in done) }))

/** One finished session with its missions, for the statistics. */
fun AlarmOccurrenceEntity.toJson(missions: List<MissionAttemptEntity>): JSONObject = JSONObject()
    .put("id", id)
    .put("alarmId", alarmId ?: JSONObject.NULL)
    .put("label", label)
    .put("scheduledAt", scheduledAt)
    .put("startedAt", startedAt ?: JSONObject.NULL)
    .put("stoppedAt", stoppedAt ?: JSONObject.NULL)
    .put("outcome", outcome)
    .put("snoozeCount", snoozeCount)
    .put("ringingDurationMs", ringingDurationMs)
    .put("missions", JSONArray(missions.map { it.toJson() }))

private fun MissionAttemptEntity.toJson() = JSONObject()
    .put("missionType", missionType)
    .put("status", status)
    .put("startedAt", startedAt)
    .put("completedAt", completedAt ?: JSONObject.NULL)

/** [alarmId] and the order are set by the repository. */
fun JSONArray.toMissions(): List<AlarmMissionEntity> {
    if (length() > MAX_MISSIONS) throw InvalidInputException("missions")
    return List(length()) { index ->
        val item = optJSONObject(index) ?: throw InvalidInputException("missions")
        val type = item.opt("missionType") as? String
        if (type !in MISSION_TYPES) throw InvalidInputException("missionType")
        val config = if (item.has("config")) item.optJSONObject("config") else JSONObject()
        val text = config?.toString()?.takeIf { it.length <= MAX_CONFIG } ?: throw InvalidInputException("config")
        AlarmMissionEntity(
            alarmId = 0,
            missionType = type!!,
            sortOrder = index,
            configJson = text,
            enabled = if (item.has("enabled")) item.requireBoolean("enabled") else true,
        )
    }
}

fun AlarmMissionEntity.toJson(): JSONObject = JSONObject()
    .put("id", id)
    .put("missionType", missionType)
    .put("sortOrder", sortOrder)
    .put("config", settings())
    .put("enabled", enabled)
