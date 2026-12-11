package com.saisanith.workbench

import android.content.ContentUris
import android.os.Build
import android.provider.MediaStore
import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.UiDevice
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Runs on phone, tablet and foldable emulators in CI (.github/workflows/android.yml).
 * Screenshots go to the app's external files folder (screens/), which CI collects.
 */
@RunWith(AndroidJUnit4::class)
class AppTest {

    private lateinit var scenario: ActivityScenario<MainActivity>
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val device = UiDevice.getInstance(instrumentation)

    @Before
    fun start() {
        scenario = ActivityScenario.launch(MainActivity::class.java)
        waitFor("document.readyState === 'complete' && document.title.includes('Workbench')")
    }

    @After
    fun stop() {
        device.executeShellCommand("wm size reset")
        scenario.close()
    }

    private fun js(script: String, timeoutSeconds: Long = 20): String {
        val latch = CountDownLatch(1)
        var out = "null"
        scenario.onActivity { a ->
            a.findViewById<WebView>(R.id.web).evaluateJavascript(script) {
                out = it ?: "null"
                latch.countDown()
            }
        }
        assertTrue("script timed out: $script", latch.await(timeoutSeconds, TimeUnit.SECONDS))
        return out
    }

    private fun waitFor(condition: String, timeoutMs: Long = 30_000) {
        val end = System.currentTimeMillis() + timeoutMs
        while (System.currentTimeMillis() < end) {
            if (js("Boolean($condition)") == "true") return
            Thread.sleep(150)
        }
        throw AssertionError("Timed out waiting for: $condition (at ${js("location.href")})")
    }

    private fun open(path: String) {
        scenario.onActivity { it.findViewById<WebView>(R.id.web).loadUrl("${SiteServer.ORIGIN}$path") }
        waitFor("location.pathname === ${JSONObject.quote(path)} && document.readyState === 'complete'")
        Thread.sleep(600) // let client components (the tool UI) render
    }

    /** Returns a description of what sticks out sideways, or "" if the page fits. */
    private fun overflow(): String = js(
        """
        (function(){
          var W = document.documentElement.clientWidth;
          if (document.documentElement.scrollWidth <= W + 1) return "";
          var bad = [];
          document.querySelectorAll("body *").forEach(function(el){
            var r = el.getBoundingClientRect();
            if (r.width > 0 && r.right > W + 1 && bad.length < 3) bad.push(el.tagName + "." + String(el.className).slice(0, 60));
          });
          return "scrollWidth " + document.documentElement.scrollWidth + " > " + W + ": " + bad.join(", ");
        })()
        """.trimIndent(),
    ).trim('"')

    private fun screenshot(name: String) {
        val dir = File(context.getExternalFilesDir(null), "screens").apply { mkdirs() }
        device.takeScreenshot(File(dir, "$name.png"))
    }

    @Test
    fun homeLoadsFromTheApp() {
        assertEquals("\"${SiteServer.HOST}\"", js("location.host"))
        val links = js("document.querySelectorAll('a[href^=\"/tools/\"]').length").toInt()
        assertTrue("home page lists tools ($links)", links > 10)
        screenshot("01-home")
    }

    @Test
    fun everyPageFitsTheScreen() {
        val tools = context.assets.list("site/tools")!!.filter { context.assets.list("site/tools/$it")?.contains("index.html") == true }
        val categories = context.assets.list("site/categories")!!.filter { context.assets.list("site/categories/$it")?.contains("index.html") == true }
        assertTrue("found ${tools.size} tools", tools.size > 300)
        val pages = listOf("/", "/tools/", "/categories/", "/about/", "/privacy/", "/status/", "/favourites/", "/recent/") +
            categories.map { "/categories/$it/" } + tools.map { "/tools/$it/" }
        val failures = mutableListOf<String>()
        for (p in pages) {
            open(p)
            val o = overflow()
            if (o.isNotEmpty()) failures += "$p: $o"
        }
        assertTrue("Pages wider than the screen:\n" + failures.joinToString("\n"), failures.isEmpty())
    }

    @Test
    fun screenshotsOfKeyPages() {
        listOf("/tools/" to "02-all-tools", "/tools/merge-pdf/" to "03-merge-pdf", "/tools/json-formatter/" to "04-json-formatter", "/categories/image/" to "05-image-tools")
            .forEach { (path, name) ->
                open(path)
                screenshot(name)
            }
    }

    @Test
    fun bundledEnginesLoad() {
        js(
            """
            window.__engines = null;
            Promise.all([
              WebAssembly.compileStreaming(fetch('/vendor/sql-wasm-browser.wasm')).then(function(){ return 'wasm'; }),
              new Promise(function(res, rej){ var w = new Worker('/vendor/pdf.worker.min.mjs', { type: 'module' }); w.onerror = function(e){ rej(new Error('worker ' + e.message)); }; setTimeout(function(){ w.terminate(); res('worker'); }, 1500); })
            ]).then(function(r){ window.__engines = r.join(','); }, function(e){ window.__engines = 'error: ' + e.message; });
            """.trimIndent(),
        )
        waitFor("window.__engines !== null")
        assertEquals("\"wasm,worker\"", js("window.__engines"))
    }

    @Test
    fun nativeBridgeAndSpeechAreAvailable() {
        assertEquals("\"object\"", js("typeof window.WorkbenchNative"))
        assertEquals("\"function\"", js("typeof window.speechSynthesis.speak"))
        assertEquals("\"function\"", js("typeof window.SpeechSynthesisUtterance"))
    }

    @Test
    fun savesFilesToDownloads() {
        assumeTrue(Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val name = "workbench-test-${System.currentTimeMillis()}.txt"
        js(
            """
            (function(){
              var id = 'test' + Date.now(), step = 0, p = window.WorkbenchNative;
              window.__saved = null;
              p.addEventListener('message', function(e){
                var m = JSON.parse(e.data);
                if (m.id !== id) return;
                if (m.ok === false) { window.__saved = 'error: ' + m.error; return; }
                if (m.t === 'ack' && step === 0) { step = 1; p.postMessage(JSON.stringify({ t: 'save-chunk', id: id, data: btoa('hello from workbench') })); }
                else if (m.t === 'ack' && step === 1) { step = 2; p.postMessage(JSON.stringify({ t: 'save-end', id: id })); }
                else if (m.t === 'saved') { window.__saved = 'ok'; }
              });
              p.postMessage(JSON.stringify({ t: 'save-begin', id: id, name: '$name', mime: 'text/plain', size: 20 }));
            })()
            """.trimIndent(),
        )
        waitFor("window.__saved !== null")
        assertEquals("\"ok\"", js("window.__saved"))

        val resolver = context.contentResolver
        resolver.query(
            MediaStore.Downloads.EXTERNAL_CONTENT_URI,
            arrayOf(MediaStore.Downloads._ID),
            "${MediaStore.Downloads.DISPLAY_NAME} = ?",
            arrayOf(name),
            null,
        )!!.use { c ->
            assertTrue("saved file is in Downloads", c.moveToFirst())
            val uri = ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c.getLong(0))
            val text = resolver.openInputStream(uri)!!.bufferedReader().use { it.readText() }
            assertEquals("hello from workbench", text)
            resolver.delete(uri, null, null)
        }
    }

    @Test
    fun resizingKeepsThePageAndItsWork() {
        open("/tools/word-counter/")
        js("window.__marker = 42")
        val (w, h) = device.displayWidth to device.displayHeight
        // 280dp is the narrowest real Android screen (the cover screen of early foldables).
        val narrow = minOf(minOf(w, h), (280 * context.resources.displayMetrics.density).toInt())
        // Narrow, then wide: like folding and unfolding, or resizing a window.
        for ((nw, nh) in listOf(narrow to maxOf(w, h), maxOf(w, h) to minOf(w, h))) {
            device.executeShellCommand("wm size ${nw}x$nh")
            Thread.sleep(2500)
            assertEquals("page was not reloaded", "42", js("window.__marker"))
            assertEquals("fits after resize to ${nw}x$nh", "", overflow())
        }
        screenshot("06-after-resize")
    }

    @Test
    fun linksToTheWebsiteOpenInsideTheApp() {
        js("location.href = 'https://${SiteServer.WEBSITE_HOST}/tools/json-formatter/'")
        waitFor("location.host === '${SiteServer.HOST}' && location.pathname === '/tools/json-formatter/'")
    }
}
