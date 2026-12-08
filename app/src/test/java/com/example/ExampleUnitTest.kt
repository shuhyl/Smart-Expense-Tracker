package com.example

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ExampleUnitTest {

    @Test
    fun verifyOfflineAssetsExistAndAreNonEmpty() {
        val assetFiles = listOf(
            "src/main/assets/khata/index.html",
            "src/main/assets/khata/css/styles.css",
            "src/main/assets/khata/js/i18n.js",
            "src/main/assets/khata/js/engine.js",
            "src/main/assets/khata/js/db.js",
            "src/main/assets/khata/js/security.js",
            "src/main/assets/khata/js/charts.js",
            "src/main/assets/khata/js/backup.js",
            "src/main/assets/khata/js/more.js",
            "src/main/assets/khata/js/app.js"
        )
        assetFiles.forEach { rel ->
            val f = File(rel).let { if (it.exists()) it else File("app/$rel") }
            assertTrue("Missing asset: $rel", f.exists())
            assertTrue("Empty asset: $rel", f.readText().isNotBlank())
        }
    }

    @Test
    fun verifyAppStringsContainBengaliTitle() {
        val f = File("src/main/res/values/strings.xml").let {
            if (it.exists()) it else File("app/src/main/res/values/strings.xml")
        }
        val xml = f.readText()
        assertTrue(xml.contains("আয়-ব্যয় খাতা"))
        assertEquals(4, 2 + 2)
    }
}
