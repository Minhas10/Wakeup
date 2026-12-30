package com.wakeup.app.mission

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.MediaAssetEntity
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import kotlin.math.max

class PhotoGoneException : Exception("The reference photo does not exist")

/** Reference photos for photo missions. They stay in private storage that opens only after the first unlock. */
class PhotoStore(private val context: Context, private val db: AppDatabase) {
    private val root get() = context.filesDir

    /** Only a small copy is kept. It is enough for the comparison and for showing it. */
    suspend fun save(photo: Bitmap): MediaAssetEntity {
        val folder = File(root, FOLDER).apply { mkdirs() }
        val file = File.createTempFile("photo", ".jpg", folder)
        try {
            file.outputStream().use {
                if (!shrink(photo).compress(Bitmap.CompressFormat.JPEG, 90, it)) throw IOException("Cannot save the photo")
            }
            val row = MediaAssetEntity(
                assetType = MediaAssetEntity.PHOTO,
                displayName = "",
                relativePath = "$FOLDER/${file.name}",
                checksum = MessageDigest.getInstance("SHA-256").digest(file.readBytes()).joinToString("") { "%02x".format(it) },
                createdAt = System.currentTimeMillis(),
            )
            return row.copy(id = db.media().insert(row))
        } catch (error: Exception) {
            file.delete()
            throw error
        }
    }

    suspend fun file(id: Long): File = db.media().get(id)
        ?.takeIf { it.assetType == MediaAssetEntity.PHOTO }
        ?.let { File(root, it.relativePath) }
        ?.takeIf(File::isFile)
        ?: throw PhotoGoneException()

    suspend fun load(id: Long): Bitmap = BitmapFactory.decodeFile(file(id).path) ?: throw PhotoGoneException()

    /** Deletes photos that no saved mission uses, for example after the user took a better one or removed the mission. */
    suspend fun deleteUnused() {
        val used = db.missions().getOfType("photo").map { it.settings().optLong("photoId") }.toSet()
        for (photo in db.media().getAll(MediaAssetEntity.PHOTO)) {
            if (photo.id in used) continue
            db.media().delete(photo.id)
            File(root, photo.relativePath).delete()
        }
    }

    companion object {
        private const val FOLDER = "photos"
        private const val LONG_SIDE = 640

        fun shrink(photo: Bitmap): Bitmap {
            val factor = LONG_SIDE.toFloat() / max(photo.width, photo.height)
            if (factor >= 1) return photo
            return Bitmap.createScaledBitmap(photo, (photo.width * factor).toInt(), (photo.height * factor).toInt(), true)
        }
    }
}
