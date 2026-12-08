package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {

    @Test
    fun `verify app name matches Bengali Smart Khata Pro branding`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val appName = context.getString(R.string.app_name)
        assertEquals("আয়-ব্যয় খাতা", appName)
    }

    @Test
    fun `verify all modular offline web assets are bundled in APK`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val requiredAssets = listOf(
            "khata/index.html",
            "khata/css/styles.css",
            "khata/js/i18n.js",
            "khata/js/engine.js",
            "khata/js/db.js",
            "khata/js/security.js",
            "khata/js/charts.js",
            "khata/js/backup.js",
            "khata/js/more.js",
            "khata/js/app.js"
        )
        requiredAssets.forEach { path ->
            val content = context.assets.open(path).bufferedReader().use { it.readText() }
            assertTrue("Asset $path should be non-empty", content.isNotBlank())
        }
    }

    @Test
    fun `verify MainActivity launches cleanly without crash`() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()
        assertTrue(!activity.isFinishing)
    }
}
