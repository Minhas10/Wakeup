package com.wakeup.app.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import com.wakeup.app.data.entity.MediaAssetEntity

@Dao
interface MediaAssetDao {
    @Query("SELECT * FROM media_assets WHERE assetType = :type ORDER BY displayName, id")
    suspend fun getAll(type: String): List<MediaAssetEntity>

    @Query("SELECT * FROM media_assets WHERE id = :id")
    suspend fun get(id: Long): MediaAssetEntity?

    @Query("SELECT * FROM media_assets WHERE assetType = :type AND checksum = :checksum LIMIT 1")
    suspend fun find(type: String, checksum: String): MediaAssetEntity?

    @Insert
    suspend fun insert(asset: MediaAssetEntity): Long

    @Query("DELETE FROM media_assets WHERE id = :id")
    suspend fun delete(id: Long)
}
