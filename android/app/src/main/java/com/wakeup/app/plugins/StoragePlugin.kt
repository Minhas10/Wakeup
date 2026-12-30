package com.wakeup.app.plugins

import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.wakeup.app.alarm.AlarmEngine
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.repository.AlarmRepository
import com.wakeup.app.mission.PhotoStore
import com.wakeup.app.sleep.SleepRepository
import org.json.JSONArray
import org.json.JSONObject

/**
 * Bridge between React and the Room database. It checks input and passes it on; rules live in the repository.
 * Alarm changes run inside the engine, so a saved alarm is always given to Android too.
 */
@CapacitorPlugin(name = "WakeUpStorage")
class StoragePlugin : WakeUpPlugin() {
    private val db by lazy { AppDatabase.get(context) }
    private val alarms by lazy { AlarmRepository(db) }
    private val engine by lazy { AlarmEngine.get(context) }
    private val photos by lazy { PhotoStore(context, db) }
    private val sleep by lazy { SleepRepository(db) }

    @PluginMethod
    fun getAlarms(call: PluginCall) = answer(call) {
        JSObject().put("alarms", JSONArray(alarms.getAll().map(::json)))
    }

    @PluginMethod
    fun getAlarmById(call: PluginCall) = answer(call) { alarm(alarms.get(call.id())) }

    @PluginMethod
    fun saveAlarm(call: PluginCall) = answer(call) {
        val alarm = call.alarmData().toNewAlarm()
        val missions = call.missions().orEmpty()
        alarm(engine.change { alarms.create(alarm, missions) }).also { photos.deleteUnused() }
    }

    @PluginMethod
    fun updateAlarm(call: PluginCall) = answer(call) {
        val data = call.alarmData()
        val id = data.requireLong("id")
        val missions = call.missions()
        alarm(engine.change { alarms.update(id, missions) { data.applyTo(it) } }).also { photos.deleteUnused() }
    }

    @PluginMethod
    fun setAlarmEnabled(call: PluginCall) = answer(call) {
        val enabled = call.data.requireBoolean("enabled")
        val id = call.id()
        alarm(engine.change { alarms.update(id) { it.copy(enabled = enabled) } })
    }

    @PluginMethod
    fun duplicateAlarm(call: PluginCall) = answer(call) {
        val id = call.id()
        alarm(engine.change { alarms.duplicate(id) })
    }

    @PluginMethod
    fun deleteAlarm(call: PluginCall) = answer(call) {
        val id = call.id()
        engine.change {
            alarms.delete(id)
            engine.scheduler.cancelAlarm(id)
        }
        photos.deleteUnused()
        JSObject()
    }

    /** Finished alarms with their missions, newest first. */
    @PluginMethod
    fun getAlarmHistory(call: PluginCall) = answer(call) {
        val limit = if (call.data.has("limit")) call.data.requireLong("limit", 1L..1000L).toInt() else 100
        val missions = db.attempts().getForHistory(limit).groupBy { it.occurrenceId }
        JSObject().put("history", JSONArray(db.occurrences().getHistory(limit).map { it.toJson(missions[it.id].orEmpty()) }))
    }

    @PluginMethod
    fun getMissions(call: PluginCall) = answer(call) {
        val missions = alarms.getMissions(call.id("alarmId"))
        JSObject().put("missions", JSONArray(missions.map { it.toJson() }))
    }

    /** Finished nights, newest first. */
    @PluginMethod
    fun getSleepSessions(call: PluginCall) = answer(call) {
        val limit = if (call.data.has("limit")) call.data.requireLong("limit", 1L..1000L).toInt() else 100
        JSObject().put("sessions", JSONArray(sleep.getFinished(limit).map { it.toJson() }))
    }

    /** One night with everything that happened in it. */
    @PluginMethod
    fun getSleepSession(call: PluginCall) = answer(call) {
        val session = sleep.get(call.id())
        JSObject().put("session", session.toJson()).put("events", JSONArray(sleep.getEvents(session.id).map { it.toJson() }))
    }

    @PluginMethod
    fun deleteSleepSession(call: PluginCall) = answer(call) {
        sleep.delete(call.id())
        JSObject()
    }

    private fun PluginCall.alarmData(): JSONObject =
        data.optJSONObject("alarm") ?: throw InvalidInputException("alarm")

    /** Null if the call has no missions. They are saved together with the alarm, so a half-saved alarm cannot exist. */
    private fun PluginCall.missions(): List<AlarmMissionEntity>? {
        if (!data.has("missions")) return null
        return (data.optJSONArray("missions") ?: throw InvalidInputException("missions")).toMissions()
    }

    private fun json(alarm: AlarmEntity) = alarm.toJson(alarms.nextTriggerAt(alarm))

    private fun alarm(alarm: AlarmEntity) = JSObject().put("alarm", json(alarm))
}
