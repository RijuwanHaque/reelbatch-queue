package com.reelbatch.app

import android.app.Activity
import android.content.ContentValues
import android.provider.MediaStore
import android.os.Build
import android.webkit.MimeTypeMap
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.widget.EditText
import android.widget.LinearLayout
import android.text.InputType
import android.view.WindowManager
import org.json.JSONObject
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.*
import android.widget.Toast
import java.util.concurrent.Executors


class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var exportText: String? = null
    private val writer = Executors.newSingleThreadExecutor()
    private val clips=mutableMapOf<Int,Uri>()
    private val savedClips=mutableMapOf<Int,Uri>()
    private var seq=0
    private var pickingVideos=false
    private var graph:Graph?=null
    private var account=""
    private var busy=false
    private val api=Executors.newSingleThreadExecutor()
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
                pickingVideos=videos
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
        if(android.os.Build.VERSION.SDK_INT>=35){
            webView.setOnApplyWindowInsetsListener { v,ins ->
                val bars=ins.getInsets(android.view.WindowInsets.Type.systemBars() or android.view.WindowInsets.Type.displayCutout() or android.view.WindowInsets.Type.ime())
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom)
                ins
            }
        }
        setContentView(webView)
        webView.loadUrl("file:///android_asset/index.html")
    }

    private fun notice(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
    }

    private fun event(key:Int,state:String,msg:String){
        runOnUiThread {
            if(!isDestroyed && !isFinishing)
                webView.evaluateJavascript("studioEvent($key,"+JSONObject.quote(state)+","+JSONObject.quote(msg)+")",null)
        }
    }
    private fun connectDialog(){
        val box=LinearLayout(this)
        box.orientation=LinearLayout.VERTICAL
        box.setPadding(40,16,40,16)
        val user=EditText(this)
        user.hint="Instagram numeric ID (optional)"
        user.inputType=InputType.TYPE_CLASS_NUMBER
        val secret=EditText(this)
        secret.hint="Facebook Graph access token"
        secret.inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        secret.importantForAutofill=android.view.View.IMPORTANT_FOR_AUTOFILL_NO
        box.addView(user)
        box.addView(secret)
        val dialog=AlertDialog.Builder(this).setTitle("Connect via Meta API")
            .setMessage("Advanced setup for a linked Facebook Page. Use a publishing token from your own Meta app. Never enter your password. Session only.")
            .setView(box).setNegativeButton("Cancel",null).setPositiveButton("Verify"){_,_->
                val id=user.text.toString().trim()
                val token=secret.text.toString().trim()
                secret.text.clear()
                if((id.isNotEmpty() && !id.matches(Regex("[0-9]{4,30}"))) || token.length<15) notice("Check ID and token")
                else {
                    busy=true
                    event(0,"checking","Checking account…")
                    api.execute {
                        val client=Graph(id,token)
                        val result=runCatching{client.profiles()}
                        runOnUiThread {
                            busy=false
                            if(isDestroyed||isFinishing)return@runOnUiThread
                            val profiles=result.getOrNull()
                            if(profiles.isNullOrEmpty()){
                                val e=result.exceptionOrNull()
                                event(0,"error",if(e is Graph.Failure)e.message?:"Check permissions" else "Could not connect. Check token, linked Page and internet.")
                            }else{
                                fun select(n:Int){
                                    graph=profiles[n].first
                                    account=profiles[n].second
                                    event(0,"connected","@"+account)
                                }
                                if(profiles.size==1)select(0)
                                else AlertDialog.Builder(this).setTitle("Select posting profile")
                                    .setItems(profiles.map{"@"+it.second}.toTypedArray()){_,n->select(n)}
                                    .setOnCancelListener{event(0,"off","No profile selected")}.show()
                            }
                        }
                    }
                }
            }.create()
        dialog.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        dialog.show()
    }
    inner class PlaylistExport {
        @JavascriptInterface fun awake(on:Boolean){runOnUiThread { webView.keepScreenOn=on }}
        @JavascriptInterface fun forget(key:Int){runOnUiThread { clips.remove(key);savedClips.remove(key) }}
        @JavascriptInterface fun connect(){runOnUiThread {
            if(busy) notice("Wait for the current request")
            else if(graph==null) connectDialog()
            else {graph=null;account="";event(0,"off","Disconnected")}
        }}
        @JavascriptInterface fun share(key:Int,caption:String){runOnUiThread { prepare(key,caption,false) }}
        @JavascriptInterface fun gallery(key:Int,caption:String){runOnUiThread { prepare(key,caption,true) }}

        @JavascriptInterface fun prepareOnly(key:Int,order:Int){
            runOnUiThread { prepare(key,"",true,order.coerceIn(1,500)) }
        }
        @JavascriptInterface fun readLog():String=getSharedPreferences("rb",MODE_PRIVATE).getString("events","[]")?:"[]"
        @JavascriptInterface fun writeLog(json:String){
            if(json.length<=160000)getSharedPreferences("rb",MODE_PRIVATE).edit().putString("events",json).apply()
        }
        @JavascriptInterface fun copyDescription(text:String){
            runOnUiThread {
                if(text.isNotBlank()) {
                    getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Instagram description",text.take(2200)))
                    notice("Description copied")
                }
            }
        }
        private fun prepare(key:Int,caption:String,gallery:Boolean,order:Int=0){
            val source=clips[key]
            if(source==null || busy){event(key,"error","Select the video again or wait for the current upload.");return}
            if(gallery && Build.VERSION.SDK_INT<29){
                event(key,"error","Gallery copy requires Android 10+. Select your original in Instagram.")
                return
            }
            val cached=savedClips[key]
            val prefix=if(order>0)"ReelBatch-"+order.toString().padStart(3,'0')+"-" else "ReelBatch-"
            busy=true
            val resolver=contentResolver
            writer.execute {
                try {
                    val mime=resolver.getType(source)?.takeIf{it.startsWith("video/")}?:error("format")
                    fun readable(uri:Uri):Boolean=runCatching {
                        resolver.openInputStream(uri)?.use{it.read()>=0}==true
                    }.getOrDefault(false)
                    val uri=when{
                        cached!=null && readable(cached)->cached
                        gallery && Build.VERSION.SDK_INT>=29->{
                            val ext=MimeTypeMap.getSingleton().getExtensionFromMimeType(mime)?:"video"
                            val metadata=ContentValues().apply {
                                put(MediaStore.Video.Media.DISPLAY_NAME,prefix+System.currentTimeMillis()+"."+ext)
                                put(MediaStore.Video.Media.MIME_TYPE,mime)
                                put(MediaStore.Video.Media.RELATIVE_PATH,"Movies/ReelBatch")
                                put(MediaStore.Video.Media.IS_PENDING,1)
                            }
                            val dest=requireNotNull(resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI,metadata))
                            try{
                                val length=resolver.openAssetFileDescriptor(source,"r")?.use{it.length}?:-1L
                                val count=requireNotNull(resolver.openInputStream(source)).use{input->
                                    requireNotNull(resolver.openOutputStream(dest,"w")).use{output->input.copyTo(output,131072)}
                                }
                                check(count>0 && (length<0 || count==length))
                                check(resolver.update(dest,ContentValues().apply{put(MediaStore.Video.Media.IS_PENDING,0)},null,null)==1)
                                check(readable(dest))
                                dest
                            }catch(e:Exception){
                                runCatching{resolver.delete(dest,null,null)}
                                throw e
                            }
                        }
                        else->{
                            val media=if(Build.VERSION.SDK_INT>=29)runCatching{MediaStore.getMediaUri(this@MainActivity,source)}.getOrNull() else null
                            if(media!=null && readable(media))media else source.also{check(readable(it))}
                        }
                    }
                    runOnUiThread {
                        busy=false
                        if(isDestroyed||isFinishing)return@runOnUiThread
                        val saved=gallery||uri==cached
                        if(saved)savedClips[key]=uri
                        if(order>0){
                            event(key,"ready","Saved in Movies/ReelBatch. Choose this video in Instagram.")
                            return@runOnUiThread
                        }
                        val note=if(saved)"If blank, choose Reel → Gallery → ReelBatch." else "If blank, try Save & share."
                        val send=Intent(Intent.ACTION_SEND).apply{
                            type=mime
                            putExtra(Intent.EXTRA_STREAM,uri)
                            clipData=ClipData("Reel",arrayOf(mime),ClipData.Item(uri))
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            setPackage("com.instagram.android")
                        }
                        if(caption.isNotBlank())runCatching{
                            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Reel description",caption))
                            notice("Description copied. Paste in Instagram.")
                        }
                        try{
                            
                            try{startActivity(send)}catch(e:android.content.ActivityNotFoundException){
                                send.setPackage(null)
                                startActivity(Intent.createChooser(send,"Choose Instagram"))
                            }
                            event(key,"sent","Confirm Share in Instagram. "+note)
                        }catch(e:Exception){event(key,"error","Could not open Instagram. "+note)}
                    }
                }catch(e:Exception){
                    runOnUiThread{busy=false;event(key,"error",if(gallery)"Copy failed. Check free space and choose a local video." else "Could not read video. Select it again or try Save & share.")}
                }
            }
        }
        @JavascriptInterface fun publish(key:Int,caption:String){runOnUiThread {
            val uri=clips[key]
            val client=graph
            if(uri==null || client==null || busy){
                event(key,"error","Reconnect and try again when idle.")
                return@runOnUiThread
            }
            busy=true
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            api.execute {
                try{
                    val size=contentResolver.openAssetFileDescriptor(uri,"r")?.use{it.length}?:-1L
                    if(size<=0) throw Graph.Failure("Save the video locally first.")
                    val media=requireNotNull(contentResolver.openInputStream(uri)).use{ stream ->
                        client.publish(stream,size,caption){event(key,"active",it)}
                    }
                    event(key,"done","Published · "+media)
                }catch(e:Exception){
                    val state=when{
                        e is Graph.Failure && e.message?.startsWith("Result uncertain")==true->"uncertain"
                        e is java.io.IOException->"transient"
                        else->"error"
                    }
                    event(key,state,if(e is Graph.Failure) e.message?:"Failed" else "Transfer failed. Check connection and video.")
                }finally{
                    runOnUiThread {busy=false;window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)}
                }
            }
        }}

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
            val cb=fileCallback
            fileCallback=null
            if(files.isEmpty() || !pickingVideos) cb?.onReceiveValue(if(files.isEmpty()) null else files.toTypedArray())
            else {
                val valid=files.take(500).filter { runCatching{ contentResolver.getType(it)?.startsWith("video/")==true }.getOrDefault(false) }
                val keys=valid.map { clips[++seq]=it; seq }
                webView.evaluateJavascript("window.clipKeys=$keys") {
                    cb?.onReceiveValue(if(valid.isEmpty()) null else valid.toTypedArray())
                }
            }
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
        api.shutdownNow()
        graph=null
        writer.shutdown()
        webView.removeJavascriptInterface("QueueExport")
        webView.webChromeClient = null
        (webView.parent as? android.view.ViewGroup)?.removeView(webView)
        webView.destroy()
        super.onDestroy()
    }
}
