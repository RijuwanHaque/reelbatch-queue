package com.reelbatch.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.*
import android.widget.Toast
import java.util.concurrent.Executors

/** Offline version of the ReelBatch WebView shell. No Internet or storage permission. */
class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var exportText: String? = null
    private val writer = Executors.newSingleThreadExecutor()
    private val pick = 7412
    private val save = 7413

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        webView.settings.apply {
            javaScriptEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            blockNetworkLoads = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically = false
        }
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView, filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = filePathCallback
                val videos = fileChooserParams.mode == FileChooserParams.MODE_OPEN_MULTIPLE
                val choose = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (videos) "video/*" else "application/json"
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, videos)
                }
                try {
                    startActivityForResult(choose, pick)
                } catch (_: android.content.ActivityNotFoundException) {
                    fileCallback?.onReceiveValue(null)
                    fileCallback = null
                    notice("File picker unavailable")
                }
                return true
            }
        }
        webView.addJavascriptInterface(PlaylistExport(), "QueueExport")
        setContentView(webView)
        webView.loadUrl("file:///android_asset/index.html")
    }

    private fun notice(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
    }

    inner class PlaylistExport {
        @JavascriptInterface
        fun saveJson(json: String) {
            runOnUiThread {
                if (isFinishing || isDestroyed || exportText != null) return@runOnUiThread
                if (json.toByteArray().size > 1000000) {
                    notice("Reduce the number of clips or caption length")
                    return@runOnUiThread
                }
                exportText = json
                try {
                    startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        type = "application/json"
                        addCategory(Intent.CATEGORY_OPENABLE)
                        putExtra(Intent.EXTRA_TITLE, "playlist.json")
                    }, save)
                } catch (_: android.content.ActivityNotFoundException) {
                    exportText = null
                    notice("Save dialog unavailable")
                }
            }
        }
    }

    @Deprecated("Activity result API for the platform WebView picker")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == pick) {
            val selected = mutableListOf<Uri>()
            if (resultCode == RESULT_OK) {
                val clip = data?.clipData
                if (clip != null) {
                    for (i in 0 until clip.itemCount) clip.getItemAt(i).uri?.let { selected.add(it) }
                } else data?.data?.let { selected.add(it) }
            }
            val files = selected.filter { it.scheme == "content" }
            fileCallback?.onReceiveValue(if (files.isEmpty()) null else files.toTypedArray())
            fileCallback = null
        }
        if (requestCode == save) {
            val text = exportText
            exportText = null
            val uri = data?.data
            if (resultCode != RESULT_OK || text == null || uri == null || uri.scheme != "content") return
            writer.execute {
                val ok = runCatching {
                    requireNotNull(contentResolver.openOutputStream(uri, "wt")).use { it.write(text.toByteArray()) }
                }.isSuccess
                runOnUiThread { if (!isDestroyed) notice(if (ok) "Playlist saved" else "Save failed") }
            }
        }
    }

    override fun onDestroy() {
        fileCallback?.onReceiveValue(null)
        fileCallback = null
        writer.shutdown()
        webView.removeJavascriptInterface("QueueExport")
        webView.webChromeClient = null
        (webView.parent as? android.view.ViewGroup)?.removeView(webView)
        webView.destroy()
        super.onDestroy()
    }
}
