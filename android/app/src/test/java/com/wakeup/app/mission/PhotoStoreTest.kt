package com.wakeup.app.mission

import android.content.Context
import android.graphics.Bitmap
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.AlarmMissionEntity
import com.wakeup.app.data.entity.MediaAssetEntity
import com.wakeup.app.data.repository.AlarmRepository
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PhotoStoreTest {
    private val context: Context = ApplicationProvider.getApplicationContext()
    private val db = AppDatabase.open(context)
    private val photos = PhotoStore(context, db)
    private val picture = Bitmap.createBitmap(1280, 960, Bitmap.Config.ARGB_8888)

    @After fun close() = db.close()

    private fun files() = File(context.filesDir, "photos").list().orEmpty().size

    private fun photoMission(id: Long) =
        AlarmMissionEntity(alarmId = 0, missionType = "photo", sortOrder = 0, configJson = """{"photoId":$id,"strictness":"normal"}""")

    @Test fun onlyPhotosOfSavedMissionsStay() = runBlocking {
        val first = photos.save(picture)
        val better = photos.save(picture)
        assertEquals(2, files())
        val alarms = AlarmRepository(db)
        val alarm = alarms.create(AlarmEntity(hour = 7, minute = 0), listOf(photoMission(better.id)))
        val copy = alarms.duplicate(alarm.id)
        photos.deleteUnused()
        assertEquals(1, files())
        assertThrows(PhotoGoneException::class.java) { runBlocking { photos.file(first.id) } }

        alarms.delete(alarm.id)
        photos.deleteUnused()
        assertTrue("the copy still needs it", photos.file(better.id).isFile)
        alarms.delete(copy.id)
        photos.deleteUnused()
        assertEquals(0, files())
        assertTrue(db.media().getAll(MediaAssetEntity.PHOTO).isEmpty())
    }

    @Test fun aSoundIsNotAPhotoAndIsNeverDeleted() = runBlocking {
        val sound = db.media().insert(MediaAssetEntity(assetType = "sound", displayName = "x", relativePath = "sounds/x", checksum = "x", createdAt = 1))
        photos.deleteUnused()
        assertEquals(1, db.media().getAll("sound").size)
        assertThrows(PhotoGoneException::class.java) { runBlocking { photos.file(sound) } }
        Unit
    }

    @Test fun photosAreMadeSmaller() {
        val small = PhotoStore.shrink(picture)
        assertEquals(640 to 480, small.width to small.height)
        assertEquals(small, PhotoStore.shrink(small))
    }

    @Test fun equalDescriptionsAreOneAndDifferentOnesAreZero() {
        val a = floatArrayOf(1f, 2f, 0f)
        assertEquals(1f, PhotoMatcher.cosine(a, floatArrayOf(2f, 4f, 0f)), 0.0001f)
        assertEquals(0f, PhotoMatcher.cosine(a, floatArrayOf(0f, 0f, 3f)), 0.0001f)
        assertEquals(0f, PhotoMatcher.cosine(a, FloatArray(3)), 0f)
    }
}
