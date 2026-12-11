package com.saisanith.workbench

import org.junit.Assert.assertEquals
import org.junit.Test

class PureTest {
    @Test
    fun mimeTypes() {
        assertEquals("text/html", SiteServer.mimeFor("tools/merge-pdf/index.html"))
        assertEquals("application/wasm", SiteServer.mimeFor("vendor/sql-wasm-browser.wasm"))
        assertEquals("text/javascript", SiteServer.mimeFor("vendor/pdf.worker.min.mjs"))
        assertEquals("font/woff2", SiteServer.mimeFor("_next/static/media/x.WOFF2"))
        assertEquals("application/octet-stream", SiteServer.mimeFor("vendor/pdfjs/cmaps/Adobe-GB1-UCS2.bcmap"))
    }

    @Test
    fun fileNamesAreMadeSafe() {
        assertEquals("report.pdf", FileSaver.cleanName("../../report.pdf"))
        assertEquals("a_b_.txt", FileSaver.cleanName("a:b?.txt"))
        assertEquals("download", FileSaver.cleanName("..."))
        assertEquals("notes.md", FileSaver.cleanName("C:\\Users\\me\\notes.md"))
    }
}
