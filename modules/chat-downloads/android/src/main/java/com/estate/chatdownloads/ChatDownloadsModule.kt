package com.estate.chatdownloads

import android.app.DownloadManager
import android.content.ContentValues
import android.content.Context
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream

class ChatDownloadsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("App context is unavailable")

  override fun definition() = ModuleDefinition {
    Name("EstateChatDownloads")

    AsyncFunction("enqueueDownload") {
        url: String,
        headers: Map<String, String>,
        fileName: String,
        mimeType: String ->
      val uri = Uri.parse(url)
      if (uri.scheme !in setOf("https", "http") || uri.host.isNullOrBlank()) {
        throw IllegalArgumentException("Invalid download URL.")
      }

      val safeName = sanitizeFileName(fileName)
      val request = DownloadManager.Request(uri)
        .setTitle(safeName)
        .setDescription("Downloading chat attachment")
        .setMimeType(sanitizeMimeType(mimeType))
        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeName)

      headers.forEach { (name, value) ->
        if (name.isBlank() || name.contains('\r') || name.contains('\n') ||
          value.contains('\r') || value.contains('\n')
        ) {
          throw IllegalArgumentException("Invalid download request header.")
        }
        request.addRequestHeader(name, value)
      }

      val manager = context.getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager
        ?: throw IllegalStateException("Android DownloadManager is unavailable.")
      manager.enqueue(request)
    }

    AsyncFunction("getDownloadStatus") { downloadId: Long ->
      queryDownload(downloadId)
    }

    AsyncFunction("saveLocalFile") {
        localUri: String,
        fileName: String,
        mimeType: String ->
      saveLocalFile(localUri, sanitizeFileName(fileName), sanitizeMimeType(mimeType))
    }
  }

  private fun queryDownload(downloadId: Long): Map<String, Any> {
    val manager = context.getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager
      ?: throw IllegalStateException("Android DownloadManager is unavailable.")
    val cursor = manager.query(DownloadManager.Query().setFilterById(downloadId))
      ?: throw IOException("Unable to query the download status.")

    cursor.use {
      if (!it.moveToFirst()) {
        return statusResult("missing", 0L, -1L, "The download record is unavailable.")
      }

      val state = when (it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))) {
        DownloadManager.STATUS_PENDING -> "pending"
        DownloadManager.STATUS_RUNNING -> "running"
        DownloadManager.STATUS_PAUSED -> "paused"
        DownloadManager.STATUS_SUCCESSFUL -> "successful"
        DownloadManager.STATUS_FAILED -> "failed"
        else -> "missing"
      }
      val downloaded = it.getLong(
        it.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)
      )
      val total = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
      val reason = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON))
      if (state == "successful" && downloaded <= 0L) {
        manager.remove(downloadId)
        return statusResult(
          "failed",
          downloaded,
          total,
          "The server returned an empty file. Please try again."
        )
      }
      return statusResult(state, downloaded, total, describeFailure(reason, state))
    }
  }

  private fun statusResult(
    state: String,
    bytesDownloaded: Long,
    totalBytes: Long,
    errorMessage: String
  ) = mapOf(
    "state" to state,
    "bytesDownloaded" to bytesDownloaded,
    "totalBytes" to totalBytes,
    "errorMessage" to errorMessage
  )

  private fun describeFailure(reason: Int, state: String): String {
    if (state != "failed") return ""
    return when (reason) {
      DownloadManager.ERROR_FILE_ALREADY_EXISTS -> "A file with this name already exists in Downloads."
      DownloadManager.ERROR_INSUFFICIENT_SPACE -> "There is not enough storage space to save this file."
      DownloadManager.ERROR_DEVICE_NOT_FOUND -> "The Downloads location is unavailable."
      DownloadManager.ERROR_UNHANDLED_HTTP_CODE ->
        "The server rejected the download. Sign in again if your session expired."
      else -> "Android could not complete the download (error $reason)."
    }
  }

  private fun saveLocalFile(localUri: String, fileName: String, mimeType: String): String {
    val sourceUri = Uri.parse(localUri)
    val input = openInputStream(sourceUri)
      ?: throw IOException("The local image is no longer available.")

    return input.use {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        saveToMediaStore(it, fileName, mimeType)
      } else {
        saveToLegacyDownloads(it, fileName)
      }
    }
  }

  private fun saveToMediaStore(input: InputStream, fileName: String, mimeType: String): String {
    val resolver = context.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
      put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
      put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }
    val destination = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
      ?: throw IOException("Unable to create the downloaded image.")

    try {
      val output = resolver.openOutputStream(destination, "w")
        ?: throw IOException("Unable to open the downloaded image.")
      val bytesWritten = output.use { input.copyTo(it) }
      if (bytesWritten <= 0L) {
        throw IOException("The local image is empty.")
      }
      val publishValues = ContentValues().apply {
        put(MediaStore.MediaColumns.IS_PENDING, 0)
      }
      if (resolver.update(destination, publishValues, null, null) != 1) {
        throw IOException("Unable to publish the downloaded image.")
      }
      return destination.toString()
    } catch (error: Exception) {
      resolver.delete(destination, null, null)
      throw error
    }
  }

  @Suppress("DEPRECATION")
  private fun saveToLegacyDownloads(input: InputStream, fileName: String): String {
    val downloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
    if (!downloads.isDirectory) {
      throw IOException("The Downloads directory is unavailable.")
    }
    val destination = File(downloads, fileName)
    if (destination.exists()) {
      throw IOException("A file with this name already exists in Downloads.")
    }

    try {
      val bytesWritten = FileOutputStream(destination).use { input.copyTo(it) }
      if (bytesWritten <= 0L) {
        throw IOException("The local image is empty.")
      }
      MediaScannerConnection.scanFile(context, arrayOf(destination.absolutePath), null, null)
      return Uri.fromFile(destination).toString()
    } catch (error: Exception) {
      destination.delete()
      throw error
    }
  }

  private fun openInputStream(uri: Uri): InputStream? = when (uri.scheme) {
    "content" -> context.contentResolver.openInputStream(uri)
    "file" -> uri.path?.let { File(it).inputStream() }
    else -> null
  }

  private fun sanitizeFileName(fileName: String): String {
    val name = fileName.substringAfterLast('/').substringAfterLast('\\')
    val safeName = name.filter { it.isLetterOrDigit() || it in " ._-()" }.trim().take(180)
    if (safeName.isBlank() || safeName == "." || safeName == "..") {
      throw IllegalArgumentException("Invalid download file name.")
    }
    return safeName
  }

  private fun sanitizeMimeType(mimeType: String): String =
    if (Regex("^[A-Za-z0-9.+-]+/[A-Za-z0-9.+-]+$").matches(mimeType)) {
      mimeType
    } else {
      "application/octet-stream"
    }
}
