package app.yammit.admin.data

import android.content.Context
import android.os.SystemClock
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class AdminApiException(
    val status: Int,
    message: String,
    val totpRequired: Boolean = false,
) : Exception(message)

/**
 * Client dell'ufficio YammIT: parla con POST /api/admin-events. Il cookie di
 * sessione è salvato cifrato (Keystore, vedi SessionStore) così Michele non
 * deve rifare login a ogni apertura; password e codice 2FA mai salvati/loggati.
 */
object AdminApi {
    const val BASE_URL = "https://yammit.app"
    private const val ENDPOINT = "$BASE_URL/api/admin-events"
    private const val CHANGELOG_GITHUB = "https://mich-de.github.io/sagre/data/changelog.json"
    private const val CHANGELOG_LOCAL = "$BASE_URL/data/changelog.json"
    private const val TAG = "YammitAdminApi"

    @Volatile
    private var sessionCookie: String? = null

    @Volatile
    private var appContext: Context? = null

    /** Da chiamare all'avvio: ricarica la sessione cifrata salvata. */
    fun init(context: Context) {
        appContext = context.applicationContext
        if (sessionCookie == null) sessionCookie = SessionStore.load(context.applicationContext)
    }

    fun clearSession() {
        sessionCookie = null
        appContext?.let { SessionStore.clear(it) }
    }

    private fun persistSession() {
        appContext?.let { SessionStore.save(it, sessionCookie) }
    }

    suspend fun call(action: String, payload: JSONObject = JSONObject()): JSONObject = withContext(Dispatchers.IO) {
        val started = SystemClock.elapsedRealtime()
        val body = JSONObject(payload.toString()).put("action", action)
        val conn = (URL(ENDPOINT).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 120_000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "YammIT-Admin-Android/1.0")
            sessionCookie?.let { setRequestProperty("Cookie", it) }
        }
        try {
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            captureCookie(conn)
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            val elapsed = SystemClock.elapsedRealtime() - started
            Log.i(TAG, "$action http=$code chars=${text.length} ms=$elapsed")
            val json = try {
                if (text.isBlank()) JSONObject() else JSONObject(text)
            } catch (_: Exception) {
                JSONObject()
            }
            if (code == 401 && action != "login") clearSession()
            if (code !in 200..299) {
                val message = json.stringOrEmpty("error").ifBlank {
                    if (code == 404) {
                        "Ufficio CSV non disponibile su questo indirizzo: aprilo su yammit.app."
                    } else {
                        "Errore del server ($code)."
                    }
                }
                throw AdminApiException(
                    status = code,
                    message = message,
                    totpRequired = json.optBoolean("totpRequired", false),
                )
            }
            if (text.isBlank() || json.length() == 0) {
                Log.w(TAG, "$action risposta non valida")
                throw AdminApiException(502, "Risposta non valida dal server dell'ufficio.")
            }
            json
        } catch (e: AdminApiException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "$action errore di rete ${e.javaClass.simpleName} ms=${SystemClock.elapsedRealtime() - started}")
            throw AdminApiException(0, "Server dell'ufficio non raggiungibile o troppo lento. Controlla la connessione e riprova.")
        } finally {
            conn.disconnect()
        }
    }

    suspend fun fetchChangelog(): List<ChangelogEntry> = withContext(Dispatchers.IO) {
        val bust = System.currentTimeMillis()
        val urls = listOf(
            "$CHANGELOG_GITHUB?t=$bust",
            "$CHANGELOG_LOCAL?t=$bust",
        )
        var lastError: Exception? = null
        for (url in urls) {
            try {
                val text = getText(url)
                val arr = if (text.isBlank()) JSONArray() else JSONArray(text)
                val entries = mutableListOf<ChangelogEntry>()
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { entries += ChangelogEntry.fromJson(it) }
                }
                return@withContext entries
            } catch (e: Exception) {
                lastError = e
            }
        }
        throw AdminApiException(
            0,
            lastError?.message?.takeIf { it.isNotBlank() } ?: "Impossibile leggere il changelog.",
        )
    }

    suspend fun fetchBytes(url: String): ByteArray = withContext(Dispatchers.IO) {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 30_000
            setRequestProperty("User-Agent", "YammIT-Admin-Android/1.0")
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw AdminApiException(code, "Immagine non disponibile ($code).")
            conn.inputStream.use { it.readBytes() }
        } finally {
            conn.disconnect()
        }
    }

    private fun getText(url: String): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 30_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Cache-Control", "no-cache")
            setRequestProperty("User-Agent", "YammIT-Admin-Android/1.0")
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw AdminApiException(code, "Risposta HTTP $code.")
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun captureCookie(conn: HttpURLConnection) {
        var i = 0
        while (true) {
            val value = conn.getHeaderField(i) ?: break
            val key = conn.getHeaderFieldKey(i)
            if (key != null && key.equals("Set-Cookie", ignoreCase = true)) {
                val pair = value.substringBefore(';').trim()
                if (pair.startsWith("yammit_admin=")) {
                    val cookieValue = pair.substringAfter("yammit_admin=")
                    val expired = value.contains("Max-Age=0", ignoreCase = true)
                    sessionCookie = if (cookieValue.isEmpty() || expired) null else pair
                    persistSession()
                }
            }
            i++
        }
    }
}
