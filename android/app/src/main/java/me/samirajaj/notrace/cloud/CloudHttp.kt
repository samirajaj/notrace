package me.samirajaj.notrace.cloud

import me.samirajaj.notrace.BuildConfig
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI

internal class AccessRevoked : IOException()

internal object CloudHttp {
    fun origin(input: String): String {
        val value = input.trim().trimEnd('/')
        val uri = URI(value)
        val preview = BuildConfig.BUILD_TYPE != "release" && value == "http://127.0.0.1:8787"
        require(uri.scheme == "https" || preview)
        require(!uri.host.isNullOrBlank() && uri.rawPath.isEmpty() && uri.userInfo == null)
        require(uri.fragment == null && uri.query == null && uri.port in -1..65535)
        return value
    }

    fun post(server: String, path: String, payload: JSONObject, token: String? = null): JSONObject {
        val url = URI(origin(server) + "/api/" + path).toURL()
        val connection = url.openConnection() as HttpURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.useCaches = false
            connection.connectTimeout = 10000
            connection.readTimeout = 15000
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            token?.let { connection.setRequestProperty("Authorization", "Bearer $it") }
            val bytes = payload.toString().toByteArray()
            connection.setFixedLengthStreamingMode(bytes.size)
            connection.outputStream.use { it.write(bytes) }
            if (connection.responseCode == 401) throw AccessRevoked()
            if (connection.responseCode != 200) throw IOException()
            val data = connection.inputStream.bufferedReader().use { reader ->
                val buffer = CharArray(16385)
                var size = 0
                while (size < buffer.size) {
                    val read = reader.read(buffer, size, buffer.size - size)
                    if (read < 0) break
                    size += read
                }
                require(size < buffer.size)
                String(buffer, 0, size)
            }
            return JSONObject(data)
        } finally {
            connection.disconnect()
        }
    }
}
