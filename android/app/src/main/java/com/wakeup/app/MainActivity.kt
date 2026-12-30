package com.wakeup.app

import android.app.KeyguardManager
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import com.getcapacitor.BridgeActivity
import com.getcapacitor.WebViewListener
import com.wakeup.app.alarm.AlarmEngine
import com.wakeup.app.alarm.AlarmPlaybackService
import com.wakeup.app.plugins.AlarmPlugin
import com.wakeup.app.plugins.AppearancePlugin
import com.wakeup.app.plugins.CameraPlugin
import com.wakeup.app.plugins.SensorPlugin
import com.wakeup.app.plugins.SleepPlugin
import com.wakeup.app.plugins.SoundPlugin
import com.wakeup.app.plugins.StoragePlugin
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

class MainActivity : BridgeActivity() {
    /** The page has read the settings and alarms, and can be shown. */
    @Volatile var pageReady = false

    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        // Plugins must be registered before the bridge starts in super.onCreate().
        registerPlugin(StoragePlugin::class.java)
        registerPlugin(AlarmPlugin::class.java)
        registerPlugin(SoundPlugin::class.java)
        registerPlugin(AppearancePlugin::class.java)
        registerPlugin(SensorPlugin::class.java)
        registerPlugin(CameraPlugin::class.java)
        registerPlugin(SleepPlugin::class.java)
        bridgeBuilder.addWebViewListener(object : WebViewListener() {
            // Without this, a crash of the page would end the whole app and the ringing alarm with it.
            override fun onRenderProcessGone(webView: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }
        })
        val state = AlarmEngine.get(this).state
        var wasRinging = state.value.ringing != null
        showOverLockScreen(wasRinging)
        // The start picture stays until the page is ready, so no empty page is seen. It never hides a ringing
        // alarm, and it goes away by itself if the page has a problem.
        val latest = SystemClock.elapsedRealtime() + LONGEST_START
        splash.setKeepOnScreenCondition {
            !pageReady && state.value.ringing == null && SystemClock.elapsedRealtime() < latest
        }
        super.onCreate(savedInstanceState)
        // The page needs a moment to draw. Until then this colour is seen.
        bridge?.webView?.setBackgroundColor(ContextCompat.getColor(this, R.color.canvas))
        lifecycleScope.launch {
            state.map { it.ringing != null }.collect { ringing ->
                if (ringing == wasRinging) return@collect
                wasRinging = ringing
                if (!ringing && getSystemService(KeyguardManager::class.java).isKeyguardLocked) hideBehindLockScreen()
                showOverLockScreen(ringing)
            }
        }
    }

    /** Android needs a moment to bring the lock screen back. Nobody may read the other screens in that time. */
    private fun hideBehindLockScreen() {
        bridge?.webView?.visibility = View.INVISIBLE
        moveTaskToBack(true)
    }

    private fun showPage() {
        bridge?.webView?.visibility = View.VISIBLE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) showPage()
    }

    /** Every visit repairs missing alarms, for example after a force-stop or a changed permission. */
    override fun onStart() {
        super.onStart()
        AlarmPlaybackService.pageOpen = true
        showPage()
        lifecycleScope.launch(Dispatchers.IO) { AlarmEngine.get(this@MainActivity).sync() }
    }

    override fun onStop() {
        super.onStop()
        AlarmPlaybackService.pageOpen = false
    }

    /** Only a ringing alarm may cover the lock screen. Everything else in the app stays behind it. */
    private fun showOverLockScreen(ringing: Boolean) {
        if (ringing) showPage()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(ringing)
            setTurnScreenOn(ringing)
        } else {
            setFlag(@Suppress("DEPRECATION") WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED, ringing)
            setFlag(@Suppress("DEPRECATION") WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON, ringing)
        }
        setFlag(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON, ringing)
    }

    private fun setFlag(flag: Int, on: Boolean) = window.setFlags(if (on) flag else 0, flag)

    private companion object {
        const val LONGEST_START = 5_000L
    }
}
