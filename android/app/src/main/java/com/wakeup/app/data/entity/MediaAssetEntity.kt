package com.wakeup.app.data.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

/** A file in private app storage. */
@Entity(tableName = "media_assets")
data class MediaAssetEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val assetType: String,
    val displayName: String,
    val relativePath: String,
    /** SHA-256 of the content. */
    val checksum: String,
    val createdAt: Long,
) {
    companion object {
        const val SOUND = "sound"
        const val PHOTO = "photo"
    }
}
