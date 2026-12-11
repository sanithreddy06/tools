package com.saisanith.workbench

import android.content.res.AssetManager
import android.net.Uri
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.FileNotFoundException
import java.io.InputStream

/**
 * Serves the bundled static export of the site (assets/site) at
 * https://appassets.androidplatform.net/, resolving paths the way a static host does:
 * `/tools/merge-pdf/` → `tools/merge-pdf/index.html`. Every response carries the
 * same security headers as the website (assets/site/_headers.json).
 */
class SiteServer(private val assets: AssetManager) : WebViewAssetLoader.PathHandler {

    private val headers: Map<String, String> by lazy {
        val json = assets.open("$ROOT/_headers.json").bufferedReader().use { it.readText() }
        val o = JSONObject(json)
        o.keys().asSequence().associateWith { o.getString(it) }
    }

    override fun handle(path: String): WebResourceResponse {
        val file = resolve(path)
        return if (file != null) {
            response(file.first, file.second, 200, "OK")
        } else {
            val notFound = open("404.html") ?: "Not found".byteInputStream()
            response("404.html", notFound, 404, "Not Found")
        }
    }

    /** Finds the asset for a request path, or null. Visible for tests. */
    fun resolve(path: String): Pair<String, InputStream>? {
        val rel = path.trimStart('/')
        if (rel.split('/').any { it == ".." || it == "." }) return null
        val candidates = if (rel.isEmpty() || rel.endsWith("/")) {
            listOf("${rel}index.html")
        } else {
            listOf(rel, "$rel/index.html", "$rel.html")
        }
        for (c in candidates) {
            open(c)?.let { return c to it }
        }
        return null
    }

    private fun open(rel: String): InputStream? = try {
        assets.open("$ROOT/$rel")
    } catch (_: FileNotFoundException) {
        null
    } catch (_: java.io.IOException) {
        null // a directory, or an unreadable entry
    }

    private fun response(name: String, body: InputStream, status: Int, reason: String): WebResourceResponse {
        val mime = mimeFor(name)
        val encoding = if (mime.startsWith("text/") || mime == "application/json" || mime == "image/svg+xml") "utf-8" else null
        val h = HashMap(headers)
        h["Cache-Control"] = "no-cache"
        return WebResourceResponse(mime, encoding, status, reason, h, body)
    }

    companion object {
        const val ROOT = "site"
        const val HOST = "appassets.androidplatform.net"
        const val ORIGIN = "https://$HOST"
        const val WEBSITE_HOST = "tools.saisanith.in"

        private val MIME = mapOf(
            "html" to "text/html",
            "js" to "text/javascript",
            "mjs" to "text/javascript",
            "css" to "text/css",
            "json" to "application/json",
            "webmanifest" to "application/manifest+json",
            "txt" to "text/plain",
            "xml" to "application/xml",
            "wasm" to "application/wasm",
            "svg" to "image/svg+xml",
            "png" to "image/png",
            "jpg" to "image/jpeg",
            "jpeg" to "image/jpeg",
            "gif" to "image/gif",
            "webp" to "image/webp",
            "avif" to "image/avif",
            "ico" to "image/x-icon",
            "woff" to "font/woff",
            "woff2" to "font/woff2",
            "ttf" to "font/ttf",
            "otf" to "font/otf",
            "icc" to "application/vnd.iccprofile",
        )

        fun mimeFor(name: String): String =
            MIME[name.substringAfterLast('.', "").lowercase()] ?: "application/octet-stream"

        /** Maps a link to the website onto the same page inside the app. */
        fun localUrlFor(website: Uri): String {
            val path = website.encodedPath?.takeIf { it.isNotEmpty() } ?: "/"
            val query = website.encodedQuery?.let { "?$it" } ?: ""
            val fragment = website.encodedFragment?.let { "#$it" } ?: ""
            return "$ORIGIN$path$query$fragment"
        }
    }
}
