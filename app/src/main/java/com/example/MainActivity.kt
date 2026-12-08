package com.example

import android.annotation.SuppressLint
import android.content.Context
import android.content.DialogInterface
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.OpenableColumns
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.example.ui.theme.MyApplicationTheme
import org.json.JSONObject
import java.io.ByteArrayInputStream

/**
 * Hybrid WebView wrapper for আয়-ব্যয় খাতা | Smart Khata Pro.
 * Serves all HTML/CSS/JS modules from local assets over a secure origin
 * (https://appassets.androidplatform.net) so IndexedDB and Web Crypto PBKDF2 work offline.
 */
class MainActivity : ComponentActivity() {

    private var webView: WebView? = null
    private var pendingExportContent: String? = null
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSafeTopDp: Int = 0
    private var pendingSafeBottomDp: Int = 0

    companion object {
        private const val ASSET_HOST = "appassets.androidplatform.net"
        private const val ENTRY_URL = "https://$ASSET_HOST/assets/khata/index.html"
    }

    private val createDocLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/octet-stream")
    ) { uri ->
        val content = pendingExportContent
        pendingExportContent = null
        if (uri != null && content != null) {
            try {
                contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(content.toByteArray(Charsets.UTF_8))
                }
            } catch (_: Exception) {
            }
        }
    }

    private val openDocLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            val name = queryDisplayName(uri) ?: "backup.json"
            val text = try {
                contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
            } catch (_: Exception) {
                null
            }
            if (text != null) {
                val safeName = JSONObject.quote(name)
                val safeText = JSONObject.quote(text)
                webView?.post {
                    webView?.evaluateJavascript(
                        "window.khataImportFileContent && window.khataImportFileContent($safeName, $safeText)",
                        null
                    )
                }
            }
        }
    }

    private val webFileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        val cb = fileChooserCallback
        fileChooserCallback = null
        if (cb != null) {
            cb.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val wv = webView
                if (wv == null) {
                    finish()
                    return
                }
                wv.evaluateJavascript("window.khataAndroidBack ? window.khataAndroidBack() : false") { result ->
                    if (result != "true") {
                        finish()
                    }
                }
            }
        })

        setContent {
            MyApplicationTheme {
                SmartKhataWebViewScreen(
                    modifier = Modifier.fillMaxSize(),
                    onCreateWebView = { ctx -> createConfiguredWebView(ctx) }
                )
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createConfiguredWebView(context: Context): WebView {
        val wv = WebView(context).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                useWideViewPort = true
                loadWithOverviewMode = true
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                cacheMode = WebSettings.LOAD_DEFAULT
            }

            addJavascriptInterface(KhataJsBridge(), "KhataBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    val uri = request?.url ?: return null
                    if (uri.host == ASSET_HOST && uri.path?.startsWith("/assets/") == true) {
                        val assetPath = uri.path!!.removePrefix("/assets/")
                        return serveLocalAsset(assetPath)
                    }
                    // Block unintended external requests to keep app 100% offline
                    return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    pushSafeAreaToWeb(view)
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = filePathCallback
                    webFileChooserLauncher.launch(arrayOf("application/json", "text/csv", "text/plain", "*/*"))
                    return true
                }
            }

            ViewCompat.setOnApplyWindowInsetsListener(this) { view, insets ->
                val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
                val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
                val density = view.resources.displayMetrics.density
                pendingSafeTopDp = (bars.top / density).toInt()
                pendingSafeBottomDp = (maxOf(bars.bottom, ime.bottom) / density).toInt()
                pushSafeAreaToWeb(this)
                insets
            }

            loadUrl(ENTRY_URL)
        }
        webView = wv
        return wv
    }

    private fun pushSafeAreaToWeb(view: WebView?) {
        view?.evaluateJavascript(
            "window.khataSetSafeArea && window.khataSetSafeArea($pendingSafeTopDp, $pendingSafeBottomDp)",
            null
        )
    }

    private fun serveLocalAsset(assetPath: String): WebResourceResponse? {
        return try {
            val stream = assets.open(assetPath)
            val mime = when {
                assetPath.endsWith(".html") -> "text/html"
                assetPath.endsWith(".css") -> "text/css"
                assetPath.endsWith(".js") -> "application/javascript"
                assetPath.endsWith(".json") -> "application/json"
                assetPath.endsWith(".svg") -> "image/svg+xml"
                assetPath.endsWith(".png") -> "image/png"
                else -> "application/octet-stream"
            }
            WebResourceResponse(mime, "UTF-8", stream)
        } catch (_: Exception) {
            null
        }
    }

    private fun queryDisplayName(uri: Uri): String? {
        return try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            }
        } catch (_: Exception) {
            null
        }
    }

    override fun onPause() {
        super.onPause()
        webView?.evaluateJavascript("window.khataAppPaused && window.khataAppPaused()", null)
        webView?.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        webView?.evaluateJavascript("window.khataAppResumed && window.khataAppResumed()", null)
    }

    override fun onDestroy() {
        webView?.destroy()
        webView = null
        super.onDestroy()
    }

    inner class KhataJsBridge {

        @JavascriptInterface
        fun exportFile(filename: String, mimeType: String, content: String) {
            runOnUiThread {
                pendingExportContent = content
                createDocLauncher.launch(filename)
            }
        }

        @JavascriptInterface
        fun openFilePicker() {
            runOnUiThread {
                openDocLauncher.launch(arrayOf("application/json", "text/csv", "text/plain", "*/*"))
            }
        }

        @JavascriptInterface
        fun printDocument(title: String) {
            runOnUiThread {
                val wv = webView ?: return@runOnUiThread
                val printManager = getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return@runOnUiThread
                val adapter = wv.createPrintDocumentAdapter(title.ifBlank { "Smart Khata Pro Report" })
                printManager.print(title.ifBlank { "Smart Khata Pro" }, adapter, PrintAttributes.Builder().build())
            }
        }

        @JavascriptInterface
        fun isBiometricAvailable(): Boolean {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val bm = getSystemService(BiometricManager::class.java)
                val status = bm?.canAuthenticate()
                return status == BiometricManager.BIOMETRIC_SUCCESS
            }
            return false
        }

        @JavascriptInterface
        fun authenticateBiometric(title: String, subtitle: String) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
                notifyBiometricResult(false)
                return
            }
            runOnUiThread {
                try {
                    val prompt = BiometricPrompt.Builder(this@MainActivity)
                        .setTitle(title.ifBlank { "আয়-ব্যয় খাতা" })
                        .setSubtitle(subtitle.ifBlank { "বায়োমেট্রিক যাচাই করুন" })
                        .setNegativeButton("পিন ব্যবহার করুন", mainExecutor) { _: DialogInterface, _: Int ->
                            notifyBiometricResult(false)
                        }
                        .build()

                    prompt.authenticate(
                        CancellationSignal(),
                        mainExecutor,
                        object : BiometricPrompt.AuthenticationCallback() {
                            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
                                notifyBiometricResult(true)
                            }

                            override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                                notifyBiometricResult(false)
                            }

                            override fun onAuthenticationFailed() {
                                // Keep prompt open until user cancels or succeeds
                            }
                        }
                    )
                } catch (_: Exception) {
                    notifyBiometricResult(false)
                }
            }
        }

        private fun notifyBiometricResult(success: Boolean) {
            webView?.post {
                webView?.evaluateJavascript(
                    "window.__khataBiometricCallback && window.__khataBiometricCallback($success)",
                    null
                )
            }
        }
    }
}

@Composable
fun SmartKhataWebViewScreen(
    modifier: Modifier = Modifier,
    onCreateWebView: (Context) -> WebView
) {
    AndroidView(
        modifier = modifier,
        factory = { ctx -> onCreateWebView(ctx) }
    )
}
