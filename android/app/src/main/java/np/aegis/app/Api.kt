package np.aegis.app

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class Reply(val status: Int, val body: JSONObject)

object Api {
    /** Throws IOException when the site can't be reached. */
    fun post(path: String, body: JSONObject, headers: Map<String, String?>, wait: Int = 8000): Reply {
        val c = URL(BuildConfig.SITE + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"
            c.connectTimeout = 8000
            c.readTimeout = wait
            c.instanceFollowRedirects = false
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            headers.forEach { (k, v) -> if (v != null) c.setRequestProperty(k, v) }
            c.outputStream.use { it.write(body.toString().toByteArray()) }
            val status = c.responseCode
            val text = (if (status < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            return Reply(status, runCatching { JSONObject(text) }.getOrDefault(JSONObject()))
        } finally {
            c.disconnect()
        }
    }
}
