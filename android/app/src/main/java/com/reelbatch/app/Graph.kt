package com.reelbatch.app

import org.json.JSONObject
import java.io.InputStream
import java.net.URL
import java.net.URLEncoder
import javax.net.ssl.HttpsURLConnection

internal class Graph(val id:String, private val token:String) {
    private val host="https://graph.facebook.com/v24.0/"
    private fun request(url:String, form:Map<String,String>?=null, size:Long=0,
                        stream:InputStream?=null, progress:(String)->Unit={}):JSONObject {
        val c=URL(url).openConnection() as HttpsURLConnection
        try {
            c.instanceFollowRedirects=false
            c.connectTimeout=20000
            c.readTimeout=90000
            c.useCaches=false
            c.setRequestProperty("Authorization", (if(stream==null) "Bearer " else "OAuth ")+token)
            if(stream!=null){
                c.requestMethod="POST"
                c.doOutput=true
                c.setFixedLengthStreamingMode(size)
                c.setRequestProperty("offset","0")
                c.setRequestProperty("file_size",size.toString())
                c.setRequestProperty("Content-Type","application/octet-stream")
                c.outputStream.use { out ->
                    val buf=ByteArray(131072)
                    var sent=0L
                    var last=-1L
                    while(true){
                        if(Thread.interrupted()) throw InterruptedException()
                        val n=stream.read(buf)
                        if(n<0) break
                        out.write(buf,0,n)
                        sent+=n
                        val pct=sent*100/size
                        if(pct!=last){last=pct; progress("Uploading $pct%")}
                    }
                }
            } else if(form!=null){
                c.requestMethod="POST"
                c.doOutput=true
                c.setRequestProperty("Content-Type","application/x-www-form-urlencoded")
                c.setRequestProperty("Accept","application/json")
                val bytes=form.entries.joinToString("&"){it.key+"="+URLEncoder.encode(it.value,"UTF-8")}.toByteArray()
                c.setFixedLengthStreamingMode(bytes.size)
                c.outputStream.use {it.write(bytes)}
            }
            val code=c.responseCode
            if(code !in 200..299){
                val err=runCatching{JSONObject(c.errorStream.bufferedReader().use{it.readText()}).getJSONObject("error").getInt("code")}.getOrNull()
                throw Failure("Meta error "+(err?:code)+". Check token, permissions and clip format.")
            }
            return JSONObject(c.inputStream.bufferedReader().use{it.readText()})
        } finally { c.disconnect() }
    }
    class Failure(message:String):Exception(message)
    fun profiles():List<Pair<Graph,String>> {
        if(id.isNotEmpty())return listOf(this to account())
        val pages=request(host+"me/accounts?fields=instagram_business_account%7Bid%2Cusername%7D&limit=100").getJSONArray("data")
        val profiles=linkedMapOf<String,String>()
        for(i in 0 until pages.length()){
            val ig=pages.getJSONObject(i).optJSONObject("instagram_business_account")?:continue
            val code=ig.optString("id")
            val name=ig.optString("username")
            if(code.matches(Regex("[0-9]{4,30}")) && name.isNotBlank())profiles[code]=name
        }
        if(profiles.isEmpty())throw Failure("No linked Instagram profile found. Check Page access or provide its Instagram numeric ID.")
        return profiles.map{Graph(it.key,token) to it.value}
    }
    fun account():String {
        val data=request(host+id+"?fields=id,username,media_count")
        require(data.getString("id")==id && data.has("media_count"))
        return data.getString("username")
    }
    fun publish(stream:InputStream,size:Long,caption:String,progress:(String)->Unit):String {
        require(size>0 && caption.length<=2200)
        val payload=request(host+id+"/media",mapOf("media_type" to "REELS","caption" to caption,"upload_type" to "resumable"))
        val container=payload.getString("id")
        require(container.matches(Regex("[0-9]+")))
        val target=payload.optString("uri","https://rupload.facebook.com/ig-api-upload/v24.0/$container")
        require(target.matches(Regex("https://rupload[.]facebook[.]com/ig-api-upload/v[0-9]+[.]0/$container")))
        if(!request(target,null,size,stream,progress).optBoolean("success")) throw Failure("Transfer failed. Retry this clip.")
        for(i in 1..10){
            progress("Processing · check $i/10")
            Thread.sleep(if(i==1) 10000L else 30000L)
            when(request(host+container+"?fields=status_code").getString("status_code")){
                "FINISHED" -> {
                    if(Thread.interrupted()) throw InterruptedException()
                    progress("Publishing…")
                    return try {
                        request(host+id+"/media_publish", mapOf("creation_id" to container))
                            .getString("id").also { require(it.matches(Regex("[0-9]+"))) }
                    }
                    catch(e:Exception){
                        // A lost response may mean Instagram already published. Only read status.
                        progress("Verifying publication…")
                        val state=runCatching {
                            request(host+container+"?fields=status_code").getString("status_code")
                        }.getOrNull()
                        when(state){
                            "PUBLISHED" -> return "confirmed via container $container"
                            "ERROR","EXPIRED" -> throw Failure("Publication failed. Review the clip before retrying.")
                            else -> throw Failure("Result uncertain. Check Instagram before retrying.")
                        }
                    }
                }
                "ERROR","EXPIRED" -> throw Failure("Processing failed. Check video format.")
                "PUBLISHED" -> return container
            }
        }
        throw Failure("Processing timed out. No publish request sent.")
    }
}
