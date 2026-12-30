package com.wakeup.app.plugins

import android.util.Log
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.wakeup.app.alarm.UnusableSoundException
import com.wakeup.app.data.repository.AlarmNotFoundException
import com.wakeup.app.mission.PhotoGoneException
import com.wakeup.app.sleep.SleepNotFoundException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/** Shared by plugins that use the database. */
abstract class WakeUpPlugin : Plugin() {
    protected val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun handleOnDestroy() = scope.cancel()

    protected fun PluginCall.id(name: String = "id") = data.requireLong(name)

    /** Runs the work off the main thread. Every failure reaches JavaScript with a code. */
    protected fun answer(call: PluginCall, work: suspend () -> JSObject) {
        scope.launch {
            try {
                call.resolve(work())
            } catch (error: CancellationException) {
                throw error
            } catch (error: InvalidInputException) {
                call.reject(error.message, "INVALID_INPUT")
            } catch (error: AlarmNotFoundException) {
                call.reject(error.message, "NOT_FOUND")
            } catch (error: SleepNotFoundException) {
                call.reject(error.message, "NOT_FOUND")
            } catch (error: PhotoGoneException) {
                call.reject(error.message, "PHOTO_GONE")
            } catch (error: UnusableSoundException) {
                call.reject(error.message, if (error.tooBig) "SOUND_TOO_BIG" else "SOUND_UNUSABLE")
            } catch (error: Exception) {
                Log.e("WakeUpPlugin", "${call.pluginId}.${call.methodName} failed", error)
                call.reject("The phone could not do this", "STORAGE_FAILED")
            }
        }
    }
}
