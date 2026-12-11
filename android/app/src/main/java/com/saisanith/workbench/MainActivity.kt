package com.saisanith.workbench

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.android.material.snackbar.Snackbar
import org.json.JSONObject
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * The whole app: one WebView showing the bundled site, plus the native pieces a
 * WebView lacks (saving files, picking files, printing, microphone, speech).
 *
 * Layout adapts to phones, tablets, foldables, split screen and desktop windows
 * through the site's responsive layout. The activity handles every configuration
 * change itself, so folding, unfolding, rotating or resizing never reloads the page
 * or loses work in progress.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var root: FrameLayout
    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    private lateinit var saver: FileSaver
    private lateinit var printer: Printer
    private lateinit var speech: SpeechBridge

    private val io: ExecutorService = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private var reply: JavaScriptReplyProxy? = null
    private var firstPageShown = false

    // File chooser (<input type="file">)
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val cb = fileCallback ?: return@registerForActivityResult
        fileCallback = null
        val data = result.data
        val uris = if (result.resultCode == RESULT_OK && data != null) {
            val clip = data.clipData
            if (clip != null) Array(clip.itemCount) { clip.getItemAt(it).uri } else data.data?.let { arrayOf(it) }
        } else {
            null
        }
        cb.onReceiveValue(uris)
    }

    // Microphone permission, asked only when a tool starts listening.
    private val micWaiters = mutableListOf<(Boolean) -> Unit>()
    private val askMic = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted) Toast.makeText(this, R.string.mic_denied, Toast.LENGTH_LONG).show()
        val waiters = micWaiters.toList()
        micWaiters.clear()
        waiters.forEach { it(granted) }
    }

    // Saving on Android 8–9: the user picks where the file goes.
    private var legacySave: Pair<FileSaver.Pending, String>? = null
    private val createDocument = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val (pending, id) = legacySave ?: return@registerForActivityResult
        legacySave = null
        val uri = result.data?.data
        if (result.resultCode != RESULT_OK || uri == null) {
            pending.temp.delete()
            replyTo("saved", id, ok = false, error = "Saving was cancelled.")
            return@registerForActivityResult
        }
        io.execute {
            val r = runCatching { saver.copyTo(pending, uri) }
            main.post {
                replyTo("saved", id, r.isSuccess, r.exceptionOrNull()?.message)
                if (r.isSuccess) showSaved(getString(R.string.saved, pending.name), uri, pending.mime)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        splash.setKeepOnScreenCondition { !firstPageShown }
        main.postDelayed({ firstPageShown = true }, 3000)

        root = findViewById(R.id.root)
        webView = findViewById(R.id.web)
        saver = FileSaver(this)
        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(SiteServer.HOST)
            .addPathHandler("/", SiteServer(assets))
            .build()
        printer = Printer(this, assetLoader)
        speech = SpeechBridge(this, ::postToPage, ::withMicPermission)

        applyInsets()
        configureWebView()
        warnIfWebViewTooOld()

        // Back goes back through the page history; at the first page it leaves the app.
        val back = object : OnBackPressedCallback(false) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) webView.goBack()
            }
        }
        onBackPressedDispatcher.addCallback(this, back)
        webView.webViewClient = Client { back.isEnabled = webView.canGoBack() }

        val restored = savedInstanceState?.let { webView.restoreState(it) } != null
        if (!restored) webView.loadUrl(startUrl(intent))
        back.isEnabled = webView.canGoBack()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action == Intent.ACTION_VIEW && intent.data != null) webView.loadUrl(startUrl(intent))
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        speech.release()
        saver.cancelAll()
        io.shutdown()
        root.removeView(webView)
        webView.destroy()
        super.onDestroy()
    }

    /** The site needs a modern WebView (Chrome 111+); old devices may have an outdated one. */
    private fun warnIfWebViewTooOld() {
        val pkg = WebViewCompat.getCurrentWebViewPackage(this) ?: return
        val major = pkg.versionName?.substringBefore('.')?.toIntOrNull() ?: return
        if (major >= MIN_WEBVIEW_VERSION) return
        AlertDialog.Builder(this)
            .setTitle(R.string.webview_old_title)
            .setMessage(getString(R.string.webview_old_message, pkg.versionName, MIN_WEBVIEW_VERSION))
            .setPositiveButton(R.string.webview_update) { _, _ ->
                openExternal(Uri.parse("https://play.google.com/store/apps/details?id=${pkg.packageName}"))
            }
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }

    private fun startUrl(intent: Intent?): String {
        val data = intent?.data
        if (intent?.action == Intent.ACTION_VIEW && data != null && data.scheme == "https" && data.host == SiteServer.WEBSITE_HOST) {
            return SiteServer.localUrlFor(data)
        }
        return "${SiteServer.ORIGIN}/"
    }

    /** Keeps the page clear of the status bar, navigation bar, camera cutout and keyboard. */
    private fun applyInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
            WindowInsetsCompat.CONSUMED
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            builtInZoomControls = true
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = true
            setGeolocationEnabled(false)
        }
        // The site has its own dark theme that follows the system setting.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(webView.settings, false)
        }
        webView.isVerticalScrollBarEnabled = true
        webView.overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
        webView.setBackgroundColor(ContextCompat.getColor(this, R.color.page_background))

        installBridge()
        webView.webChromeClient = Chrome()
        webView.setDownloadListener { url, _, contentDisposition, mimeType, _ ->
            if (url.startsWith("blob:") || url.startsWith("data:")) {
                val name = URLUtil.guessFileName(url, contentDisposition, mimeType)
                webView.evaluateJavascript(
                    "window.__workbenchSaveUrl && window.__workbenchSaveUrl(${JSONObject.quote(url)}, ${JSONObject.quote(name)})",
                    null,
                )
            } else {
                openExternal(Uri.parse(url))
            }
        }
    }

    /** The WorkbenchNative message port, visible only to the app's own pages. */
    private fun installBridge() {
        val origins = setOf(SiteServer.ORIGIN)
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Log.w(TAG, "WebView too old for the app bridge; saving falls back to the page")
            return
        }
        WebViewCompat.addWebMessageListener(webView, "WorkbenchNative", origins) { _, message, _, isMainFrame, replyProxy ->
            if (isMainFrame) {
                reply = replyProxy
                onPageMessage(message)
            }
        }
        val caps = JSONObject().put("recognition", speech.recognitionAvailable)
        val script = "window.__WB_CAPS=$caps;\n" + assets.open("shell/polyfills.js").bufferedReader().use { it.readText() }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(webView, script, origins)
        } else {
            pendingPolyfill = script
        }
    }

    private var pendingPolyfill: String? = null

    private fun onPageMessage(message: WebMessageCompat) {
        val m = runCatching { JSONObject(message.data ?: return) }.getOrNull() ?: return
        val id = m.optString("id")
        when (m.optString("t")) {
            "theme" -> applyTheme(m.optBoolean("dark"), m.optString("bg"))
            "toast" -> Snackbar.make(root, m.optString("text").take(300), Snackbar.LENGTH_LONG).show()
            "save-begin" -> io.execute {
                val r = runCatching { saver.begin(id, m.optString("name"), m.optString("mime")) }
                main.post { replyTo("ack", id, r.isSuccess, r.exceptionOrNull()?.message) }
            }
            "save-chunk" -> {
                val data = m.optString("data")
                io.execute {
                    val r = runCatching { saver.chunk(id, data) }
                    main.post { replyTo("ack", id, r.isSuccess, r.exceptionOrNull()?.message) }
                }
            }
            "save-end" -> io.execute { finishSave(id) }
            "print-page" -> printer.printPage(webView, m.optString("title"))
            "print-html" -> printer.printHtml(m.optString("html"), m.optString("title"))
            "sr-start" -> speech.startRecognition(id, m.optString("lang", "en-US"), m.optBoolean("interim"), m.optBoolean("continuous"), m.optBoolean("local"))
            "sr-stop" -> speech.stopRecognition(id)
            "sr-abort" -> speech.abortRecognition(id)
            "sr-available" -> speech.recognitionStatus(id, m.optString("lang", "en-US"))
            "tts-voices" -> speech.requestVoices()
            "tts-speak" -> speech.speak(
                id, m.optString("text"), m.optString("voice"), m.optString("lang"),
                m.optDouble("rate", 1.0), m.optDouble("pitch", 1.0), m.optDouble("volume", 1.0),
            )
            "tts-stop" -> speech.stopSpeaking()
        }
    }

    /** Runs on the IO thread. */
    private fun finishSave(id: String) {
        val pending = runCatching { saver.finish(id) }.getOrElse { e ->
            main.post { replyTo("saved", id, false, e.message) }
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val r = runCatching { saver.publishToDownloads(pending) }
            main.post {
                replyTo("saved", id, r.isSuccess, r.exceptionOrNull()?.message)
                r.onSuccess { showSaved(getString(R.string.saved_to_downloads, pending.name), it, pending.mime) }
                r.onFailure { Snackbar.make(root, getString(R.string.save_failed, pending.name), Snackbar.LENGTH_LONG).show() }
            }
        } else {
            main.post {
                legacySave = pending to id
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(pending.mime)
                    .putExtra(Intent.EXTRA_TITLE, pending.name)
                createDocument.launch(intent)
            }
        }
    }

    private fun showSaved(text: String, uri: Uri, mime: String) {
        Snackbar.make(root, text, Snackbar.LENGTH_LONG)
            .setAction(R.string.open) {
                val view = Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                try {
                    startActivity(view)
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(this, R.string.no_app_to_open, Toast.LENGTH_LONG).show()
                }
            }
            .show()
    }

    private fun replyTo(type: String, id: String, ok: Boolean, error: String? = null) {
        val o = JSONObject().put("t", type).put("id", id).put("ok", ok)
        if (!ok && error != null) o.put("error", error)
        postToPage(o)
    }

    private fun postToPage(o: JSONObject) {
        reply?.postMessage(o.toString())
    }

    /** Matches the system bars to the page's light or dark theme. */
    private fun applyTheme(dark: Boolean, css: String) {
        val color = parseCssColor(css) ?: ContextCompat.getColor(this, R.color.page_background)
        root.setBackgroundColor(color)
        window.decorView.setBackgroundColor(color)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
    }

    private fun withMicPermission(done: (Boolean) -> Unit) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            done(true)
            return
        }
        micWaiters += done
        if (micWaiters.size == 1) askMic.launch(Manifest.permission.RECORD_AUDIO)
    }

    private fun openExternal(uri: Uri) {
        val intent = Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
        try {
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show()
        }
    }

    private inner class Client(private val onHistory: () -> Unit) : WebViewClientCompat() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            assetLoader.shouldInterceptRequest(request.url)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url
            if (!request.isForMainFrame) return false
            return when {
                url.scheme == "https" && url.host == SiteServer.HOST -> false
                url.scheme == "https" && url.host == SiteServer.WEBSITE_HOST -> {
                    view.loadUrl(SiteServer.localUrlFor(url))
                    true
                }
                url.scheme == "blob" || url.scheme == "data" || url.scheme == "about" -> false
                else -> {
                    openExternal(url)
                    true
                }
            }
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
            pendingPolyfill?.let { view.evaluateJavascript(it, null) }
        }

        override fun onPageFinished(view: WebView, url: String?) {
            firstPageShown = true
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
            onHistory()
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // The page's renderer crashed or was killed to free memory (very large files).
            // Rebuild the activity instead of letting the whole app crash.
            Toast.makeText(this@MainActivity, R.string.page_crashed, Toast.LENGTH_LONG).show()
            recreate()
            return true
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            val mimes = params.acceptTypes
                .flatMap { it.split(',') }
                .map { it.trim().lowercase() }
                .filter { it.isNotEmpty() }
                .map { if (it.startsWith('.')) MimeTypeMap.getSingleton().getMimeTypeFromExtension(it.drop(1)) ?: "*/*" else it }
                .distinct()
            val intent = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
            when {
                mimes.isEmpty() || "*/*" in mimes -> intent.type = "*/*"
                mimes.size == 1 -> intent.type = mimes[0]
                else -> {
                    intent.type = "*/*"
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toTypedArray())
                }
            }
            if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            return try {
                pickFiles.launch(intent)
                true
            } catch (_: ActivityNotFoundException) {
                fileCallback = null
                false
            }
        }

        override fun onPermissionRequest(request: PermissionRequest) {
            val fromApp = request.origin.scheme == "https" && request.origin.host == SiteServer.HOST
            val wantsMic = PermissionRequest.RESOURCE_AUDIO_CAPTURE in request.resources
            if (!fromApp || !wantsMic) {
                request.deny()
                return
            }
            withMicPermission { granted ->
                if (granted) request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) else request.deny()
            }
        }

        override fun onConsoleMessage(consoleMessage: android.webkit.ConsoleMessage): Boolean {
            if (BuildConfig.DEBUG) Log.d(TAG, "${consoleMessage.messageLevel()}: ${consoleMessage.message()} (${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})")
            return true
        }
    }

    companion object {
        private const val TAG = "Workbench"
        private const val MIN_WEBVIEW_VERSION = 111

        /** Parses "rgb(r, g, b)" / "rgba(r, g, b, a)" from getComputedStyle. */
        fun parseCssColor(css: String): Int? {
            val m = Regex("""rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)""").find(css) ?: return null
            val (r, g, b) = m.destructured
            return Color.rgb(r.toInt().coerceIn(0, 255), g.toInt().coerceIn(0, 255), b.toInt().coerceIn(0, 255))
        }
    }
}
