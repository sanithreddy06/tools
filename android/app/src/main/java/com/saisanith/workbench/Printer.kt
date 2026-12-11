package com.saisanith.workbench

import android.app.Activity
import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader

/**
 * Printing through Android's print service, which also offers "Save as PDF".
 * WebView ignores window.print(), so the page asks the app instead.
 */
class Printer(private val activity: Activity, private val assetLoader: WebViewAssetLoader) {

    // Keeps the off-screen WebView alive until printing has started.
    private var printView: WebView? = null

    fun printPage(webView: WebView, title: String) {
        val jobName = title.ifBlank { activity.getString(R.string.app_name) }
        start(jobName) { webView.createPrintDocumentAdapter(jobName) }
    }

    /** Prints a complete, already-sanitised HTML document (scripts are disabled). */
    fun printHtml(html: String, title: String) {
        val jobName = title.ifBlank { activity.getString(R.string.app_name) }
        val view = WebView(activity)
        view.settings.javaScriptEnabled = false
        view.settings.allowFileAccess = false
        view.settings.allowContentAccess = false
        view.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

            override fun onPageFinished(view: WebView, url: String?) {
                if (printView !== view) return
                start(jobName) { view.createPrintDocumentAdapter(jobName) }
                printView = null
            }
        }
        printView = view
        view.loadDataWithBaseURL("${SiteServer.ORIGIN}/", html, "text/html", "utf-8", null)
    }

    private fun start(jobName: String, adapter: () -> android.print.PrintDocumentAdapter) {
        val pm = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
        if (pm == null) {
            Toast.makeText(activity, R.string.print_unavailable, Toast.LENGTH_LONG).show()
            return
        }
        pm.print(jobName, adapter(), PrintAttributes.Builder().build())
    }
}
