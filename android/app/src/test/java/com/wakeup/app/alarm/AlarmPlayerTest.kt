package com.wakeup.app.alarm

import android.app.Application
import android.content.Intent
import android.os.Bundle
import android.os.Looper
import android.os.Vibrator
import android.speech.tts.TextToSpeech
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.entity.AlarmEntity
import java.time.Duration
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf
import org.robolectric.shadows.ShadowTextToSpeech
import org.robolectric.util.ReflectionHelpers

@RunWith(AndroidJUnit4::class)
class AlarmPlayerTest {
    private val app: Application = ApplicationProvider.getApplicationContext()
    private val vibrator = app.getSystemService(Vibrator::class.java)
    private val player = AlarmPlayer(app)

    /** What Android does when the user presses the side button. */
    private fun turnScreenOff() {
        vibrator.cancel()
        app.sendBroadcast(Intent(Intent.ACTION_SCREEN_OFF))
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(1))
    }

    @Test fun vibrationComesBackAfterTheScreenGoesOff() {
        player.start(AlarmEntity(hour = 7, minute = 0, vibration = true), null)
        assertTrue(shadowOf(vibrator).isVibrating)
        turnScreenOff()
        assertTrue(shadowOf(vibrator).isVibrating)
        player.stop()
        turnScreenOff()
        assertFalse(shadowOf(vibrator).isVibrating)
    }

    @Test fun noVibrationIfTheUserTurnedItOff() {
        player.start(AlarmEntity(hour = 7, minute = 0, vibration = false), null)
        turnScreenOff()
        assertFalse(shadowOf(vibrator).isVibrating)
        player.stop()
    }

    /** The speed in the phone settings can be far too fast, so the app must set its own. */
    @Test fun speaksWithItsOwnSpeed() {
        ShadowTextToSpeech.addLanguageAvailability(Locale.US)
        ShadowTextToSpeech.addLanguageAvailability(AppLanguage.locale(app))
        player.start(AlarmEntity(hour = 7, minute = 0, label = "Work", voiceLabel = true), null)
        val voice = ShadowTextToSpeech.getLastTextToSpeechInstance()
        shadowOf(voice).onInitListener.onInit(TextToSpeech.SUCCESS)
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(6))
        assertTrue(shadowOf(voice).lastSpokenText, shadowOf(voice).lastSpokenText.endsWith("Work"))
        assertEquals("percent of the normal speed", 90, ReflectionHelpers.getField<Bundle>(voice, "mParams").getInt("rate"))
        player.stop()
        assertTrue(shadowOf(voice).isShutdown)
    }

    @Test fun theAlarmIsQuietestWhileThePhoneSpeaks() {
        assertEquals(1f, AlarmPlayer.share(inCall = false, speaking = false))
        assertTrue(AlarmPlayer.share(inCall = false, speaking = true) < AlarmPlayer.share(inCall = true, speaking = false))
        assertTrue("never silent", AlarmPlayer.share(inCall = false, speaking = true) > 0f)
    }
}
