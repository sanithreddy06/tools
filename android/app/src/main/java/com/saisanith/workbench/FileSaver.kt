package com.saisanith.workbench

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import android.webkit.MimeTypeMap
import androidx.annotation.RequiresApi
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap

/**
 * Receives a file from the page in base64 chunks, then saves it to the device.
 * On Android 10+ it goes to Downloads/Workbench through MediaStore, with no storage
 * permission. Older versions ask where to save with the system file picker
 * (see MainActivity), so no storage permission is needed there either.
 */
class FileSaver(private val context: Context) {

    class Pending(val name: String, val mime: String, val temp: File) {
        val out = FileOutputStream(temp)
    }

    private val pending = ConcurrentHashMap<String, Pending>()
    private val dir: File get() = File(context.cacheDir, "saving").apply { mkdirs() }

    fun begin(id: String, name: String, mime: String) {
        val safeId = id.filter { it.isLetterOrDigit() }.take(64).ifEmpty { "file" }
        pending.remove(id)?.discard()
        pending[id] = Pending(cleanName(name), cleanMime(name, mime), File(dir, safeId))
    }

    fun chunk(id: String, base64: String) {
        val p = pending[id] ?: throw IllegalStateException("Unknown save")
        p.out.write(Base64.decode(base64, Base64.DEFAULT))
    }

    /** Closes the temporary file and hands it back for publishing. */
    fun finish(id: String): Pending {
        val p = pending.remove(id) ?: throw IllegalStateException("Unknown save")
        p.out.close()
        return p
    }

    fun cancelAll() {
        pending.values.forEach { it.discard() }
        pending.clear()
    }

    /** Android 10+: copies the file into Downloads/Workbench. Returns its content URI. */
    @RequiresApi(Build.VERSION_CODES.Q)
    fun publishToDownloads(p: Pending): Uri {
        val resolver = context.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, p.name)
            put(MediaStore.Downloads.MIME_TYPE, p.mime)
            put(MediaStore.Downloads.RELATIVE_PATH, "Download/Workbench")
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            ?: throw IllegalStateException("Downloads isn't available")
        try {
            resolver.openOutputStream(uri)!!.use { out -> p.temp.inputStream().use { it.copyTo(out) } }
            resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            resolver.delete(uri, null, null)
            throw e
        } finally {
            p.temp.delete()
        }
        return uri
    }

    /** Older Android: copies the file to a location the user picked. */
    fun copyTo(p: Pending, uri: Uri) {
        try {
            context.contentResolver.openOutputStream(uri)!!.use { out -> p.temp.inputStream().use { it.copyTo(out) } }
        } finally {
            p.temp.delete()
        }
    }

    private fun Pending.discard() {
        runCatching { out.close() }
        temp.delete()
    }

    companion object {
        fun cleanName(name: String): String {
            val base = name.substringAfterLast('/').substringAfterLast('\\')
                .replace(Regex("[\\u0000-\\u001f<>:\"|?*]"), "_")
                .trim().trimStart('.')
            return base.take(150).ifEmpty { "download" }
        }

        /** Prefers the MIME type of the file's extension, so Android keeps the name as given. */
        fun cleanMime(name: String, mime: String): String {
            val ext = name.substringAfterLast('.', "").lowercase()
            val byExt = if (ext.isNotEmpty()) MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) else null
            val given = mime.substringBefore(';').trim().lowercase()
            return byExt ?: given.ifEmpty { "application/octet-stream" }
        }
    }
}
