package com.reelbatch.app
import java.io.*
import java.net.*
import javax.net.ssl.HttpsURLConnection
import java.security.cert.Certificate

private val hits=mutableListOf<String>()
private var fail=false
private class Fake(url:URL):HttpsURLConnection(url) {
    val bytes=ByteArrayOutputStream()
    override fun getOutputStream()=bytes
    override fun getResponseCode()=200
    override fun getInputStream():InputStream{
        hits.add(url.path)
        val data=when{
            url.path.endsWith("/me/accounts")->"""{"data":[{"instagram_business_account":{"id":"12345","username":"demo"}},{"id":"456"}]}"""
            url.path.endsWith("/media")->{
                check(bytes.toString().contains("caption=Test+%23x"))
                """{"id":"435"}"""
            }
            url.host=="rupload.facebook.com"->{
                check(getRequestProperty("file_size")=="4" && bytes.toString()=="test")
                if(fail) """{"success":false}""" else """{"success":true}"""
            }
            url.path.endsWith("/435")->"""{"status_code":"FINISHED"}"""
            url.path.endsWith("/media_publish")->{
                check(bytes.toString()=="creation_id=435")
                """{"id":"98765"}"""
            }
            else->"""{"id":"12345","username":"demo","media_count":2}"""
        }
        return data.byteInputStream()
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
        if(protocol!="https") null else
        object:URLStreamHandler(){override fun openConnection(u:URL)=Fake(u)}
    }
    val client=Graph("12345","dummy")
    check(client.account()=="demo")
    check(Graph("","dummy").profiles().single().second=="demo")
    check(client.publish("test".byteInputStream(),4,"Test #x"){}=="98765")
    fail=true
    val err=runCatching{client.publish("test".byteInputStream(),4,"Test #x"){}}
    check(err.exceptionOrNull() is Graph.Failure)
    check(hits.count{it.endsWith("/media_publish")}==1)
    println("Mock publish and failed transfer passed")
}
