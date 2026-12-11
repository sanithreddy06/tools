package com.saisanith.workbench

import android.app.Application
import android.webkit.WebView

class WorkbenchApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // Lets Chrome DevTools inspect the page in debug builds only.
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
    }
}
