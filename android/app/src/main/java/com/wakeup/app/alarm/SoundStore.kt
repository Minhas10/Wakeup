package com.wakeup.app.alarm

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import androidx.room.withTransaction
import com.wakeup.app.data.AppDatabase
import com.wakeup.app.data.entity.AlarmEntity
import com.wakeup.app.data.entity.MediaAssetEntity
import java.io.File
import java.io.IOException
import java.security.DigestInputStream
import java.security.MessageDigest

class UnusableSoundException(val tooBig: Boolean) : Exception(if (tooBig) "The file is too big" else "The file is not playable audio")

/** The user's own alarm sounds. They are copied, so they still work if the original file is deleted or locked. */
class SoundStore(context: Context, private val db: AppDatabase) {
    private val resolver = context.contentResolver
    private val root = context.createDeviceProtectedStorageContext().filesDir

    suspend fun getAll(): List<MediaAssetEntity> = db.media().getAll(MediaAssetEntity.SOUND)

    /** The file for a sound reference, or null for the other sounds and for a file that is gone. */
    suspend fun file(soundRef: String): File? {
        val id = soundRef.removePrefix(AlarmEntity.MEDIA_PREFIX).toLongOrNull() ?: return null
        return db.media().get(id)?.let { File(root, it.relativePath) }?.takeIf(File::isFile)
    }

    suspend fun import(uri: Uri): MediaAssetEntity {
        val folder = File(root, FOLDER).apply { mkdirs() }
        val copy = File.createTempFile("import", null, folder)
        try {
            val checksum = copy(uri, copy)
            if (!isAudio(copy)) throw UnusableSoundException(tooBig = false)
            db.media().find(MediaAssetEntity.SOUND, checksum)?.let { return it }
            val path = "$FOLDER/$checksum"
            if (!copy.renameTo(File(root, path))) throw IOException("Cannot keep the sound file")
            val row = MediaAssetEntity(
                assetType = MediaAssetEntity.SOUND,
                displayName = displayName(uri),
                relativePath = path,
                checksum = checksum,
                createdAt = System.currentTimeMillis(),
            )
            return row.copy(id = db.media().insert(row))
        } finally {
            copy.delete()
        }
    }

    /** Alarms that use this sound go back to the phone's alarm sound. */
    suspend fun delete(id: Long) {
        val row = db.media().get(id) ?: return
        db.withTransaction {
            db.alarms().replaceSound("${AlarmEntity.MEDIA_PREFIX}$id", AlarmEntity.DEFAULT_SOUND)
            db.media().delete(id)
        }
        File(root, row.relativePath).delete()
    }

    private fun copy(uri: Uri, target: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val source = resolver.openInputStream(uri) ?: throw IOException("Cannot open the chosen file")
        DigestInputStream(source, digest).use { input ->
            target.outputStream().use { output ->
                val buffer = ByteArray(64 * 1024)
                var total = 0L
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    total += count
                    if (total > MAX_BYTES) throw UnusableSoundException(tooBig = true)
                    output.write(buffer, 0, count)
                }
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun isAudio(file: File): Boolean {
        val reader = MediaMetadataRetriever()
        return try {
            reader.setDataSource(file.path)
            reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == "yes"
        } catch (_: RuntimeException) {
            false
        } finally {
            reader.release()
        }
    }

    private fun displayName(uri: Uri): String {
        val name = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) else null }
        return name?.substringBeforeLast('.')?.trim()?.take(80)?.ifEmpty { null } ?: "Audio"
    }

    private companion object {
        const val FOLDER = "sounds"
        const val MAX_BYTES = 30L * 1024 * 1024
    }
}
