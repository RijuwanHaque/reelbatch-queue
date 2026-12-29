package com.reelbatch.app
import java.io.*
import java.net.*
import javax.net.ssl.HttpsURLConnection
import java.security.cert.Certificate

private var created=0
private val captions=mutableListOf<String>()
private val published=mutableListOf<String>()
private var lost=""
private var verify=false
private class Endpoint(url:URL):HttpsURLConnection(url){
    val bytes=ByteArrayOutputStream()
    override fun getOutputStream()=bytes
    override fun getResponseCode()=200
    override fun getInputStream():InputStream {
        val form=bytes.toString("UTF-8")
        val response=when{
            url.path.endsWith("/media")->{
                check(form.startsWith("media_type=REELS&caption=") && form.endsWith("&upload_type=resumable"))
                captions.add(URLDecoder.decode(form.substringAfter("caption=").substringBefore("&"),"UTF-8"))
                created++
                """{"id":"$created","uri":"https://rupload.facebook.com/ig-api-upload/v24.0/$created"}"""
            }
            url.host=="rupload.facebook.com"->{
                check(url.path.endsWith("/$created") && form=="clip$created")
                check(getRequestProperty("file_size")==bytes.size().toString())
                """{"success":true}"""
            }
            url.path.endsWith("/media_publish")->{
                check(form=="creation_id=$created" && !published.contains(form))
                published.add(form)
                if(lost.isNotEmpty()){verify=true;throw IOException("lost response")}
                """{"id":"900$created"}"""
            }
            else->{
                check(url.path.endsWith("/$created") && url.query=="fields=status_code")
                val state=if(verify)lost else "FINISHED"
                verify=false
                """{"status_code":"$state"}"""
            }
        }
        return response.byteInputStream()
    }
    override fun usingProxy()=false
    override fun connect(){}
    override fun disconnect(){}
    override fun getCipherSuite()="test"
    override fun getLocalCertificates():Array<Certificate>?=null
    override fun getServerCertificates():Array<Certificate>?=null
}
fun main(){
    URL.setURLStreamHandlerFactory { protocol ->
        if(protocol!="https") null else object:URLStreamHandler(){override fun openConnection(u:URL)=Endpoint(u)}
    }
    val client=Graph("12345","dummy")
    val values=listOf("One + &", "नया 🎥\n#travel", "Three","Common","Common")
    fun post(i:Int):String {
        val file="clip"+(i+1)
        return client.publish(file.byteInputStream(),file.length.toLong(),values[i]){}
    }
    for(i in 0..2)check(post(i)=="900"+(i+1))
    lost="PUBLISHED"
    check(post(3).contains("confirmed"))
    lost="FINISHED"
    check(runCatching{post(4)}.exceptionOrNull()?.message?.startsWith("Result uncertain")==true)
    check(values==captions && published.size==5 && created==5)
    println("Separate containers, UTF-8 descriptions, shared captions and lost responses passed")
}
