package com.wakeup.app.data

import android.content.Context
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.alarm.SoundStore
import com.wakeup.app.alarm.UnusableSoundException
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.MediaAssetEntity
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf

@RunWith(AndroidJUnit4::class)
class SoundStoreTest {
    private val context: Context = ApplicationProvider.getApplicationContext()
    private val db = AppDatabase.open(context)
    private val sounds = SoundStore(context, db)
    private val folder = File(context.createDeviceProtectedStorageContext().filesDir, "sounds")

    @After fun close() = db.close()

    @Test fun aFileThatIsNotAudioLeavesNothingBehind() {
        val uri = Uri.parse("content://test/notes.txt")
        shadowOf(context.contentResolver).registerInputStream(uri, "hello".byteInputStream())
        val error = assertThrows(UnusableSoundException::class.java) { runBlocking { sounds.import(uri) } }
        assertFalse(error.tooBig)
        assertEquals(0, folder.list()!!.size)
        assertTrue(runBlocking { sounds.getAll() }.isEmpty())
    }

    @Test fun deletingASoundMovesItsAlarmsToTheDefault() = runBlocking {
        val file = File(folder.apply { mkdirs() }, "abc").apply { writeText("x") }
        val id = db.media().insert(
            MediaAssetEntity(assetType = "sound", displayName = "Song", relativePath = "sounds/abc", checksum = "abc", createdAt = 0),
        )
        val alarm = db.alarms().insert(AlarmEntity(hour = 7, minute = 0, soundRef = "media:$id"))
        assertNotNull(sounds.file("media:$id"))
        sounds.delete(id)
        assertEquals("default", db.alarms().get(alarm)!!.soundRef)
        assertFalse(file.exists())
        assertNull(sounds.file("media:$id"))
        assertNull(sounds.file("builtin"))
    }
}
