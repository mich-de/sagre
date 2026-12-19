package app.yammit.data

import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** Dati statici pubblici: GitHub Pages prima, yammit.app come riserva. */
object PublicApi {
    private const val TAG = "YammitPublic"
    private const val USER_AGENT = "YammIT-Android/1.0"
    private val BASES = listOf(EventLinks.GITHUB_SITE, EventLinks.SITE_ORIGIN)
    private val MONTH_RE = Regex("""^\d{4}-\d{2}$""")

    suspend fun fetchEvents(): List<Event> = withContext(Dispatchers.IO) {
        val bust = System.currentTimeMillis()
        var lastError: Exception? = null
        for (base in BASES) {
            try {
                val text = getText("$base/data/events.json?t=$bust")
                val arr = JSONArray(text)
                if (arr.length() == 0) throw IOException("Lista eventi vuota")
                val out = ArrayList<Event>(arr.length())
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: throw IOException("Evento non valido")
                    if (o.isNull("id") || o.isNull("title") || o.isNull("start")) {
                        throw IOException("Evento senza id/titolo/inizio")
                    }
                    val event = Event.fromJson(o)
                    if (event.id.isBlank() || event.title.isBlank() || event.start.isBlank()) {
                        throw IOException("Evento senza id/titolo/inizio")
                    }
                    out += event
                }
                return@withContext out
            } catch (e: Exception) {
                lastError = e
                Log.w(TAG, "events ${base.take(28)} fallito: ${e.javaClass.simpleName}")
            }
        }
        throw IOException("Impossibile leggere gli eventi", lastError)
    }

    suspend fun fetchChangelog(): List<ChangelogEntry> = withContext(Dispatchers.IO) {
        val bust = System.currentTimeMillis()
        var lastError: Exception? = null
        for (base in BASES) {
            try {
                val text = getText("$base/data/changelog.json?t=$bust")
                val arr = JSONArray(text)
                val out = ArrayList<ChangelogEntry>(arr.length())
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    out += ChangelogEntry.fromJson(o)
                }
                return@withContext out
            } catch (e: Exception) {
                lastError = e
                Log.w(TAG, "changelog ${base.take(28)} fallito: ${e.javaClass.simpleName}")
            }
        }
        throw IOException("Impossibile leggere il changelog", lastError)
    }

    /** Scarica i link "Offrimi un caffè" (Revolut, PayPal, Buy Me a Coffee). */
    suspend fun fetchDonateLinks(): DonateLinks = withContext(Dispatchers.IO) {
        val bust = System.currentTimeMillis()
        val urls = listOf(
            "https://raw.githubusercontent.com/mich-de/sagre/main/web/data/donate.json?t=$bust",
            "${EventLinks.GITHUB_SITE}/data/donate.json?t=$bust",
            "${EventLinks.SITE_ORIGIN}/data/donate.json?t=$bust",
        )
        for (url in urls) {
            try {
                val text = getText(url)
                return@withContext DonateLinks.fromJson(JSONObject(text))
            } catch (e: Exception) {
                Log.d(TAG, "donate ${url.take(32)} assente: ${e.javaClass.simpleName}")
            }
        }
        DonateLinks()
    }

    /** Scarica i file traduzione dei mesi richiesti; null se il mese manca. */
    suspend fun fetchTranslationMonth(lang: String, month: String): JSONObject? = withContext(Dispatchers.IO) {
        val bust = System.currentTimeMillis()
        for (base in BASES) {
            try {
                val text = getText("$base/data/i18n/$lang/$month.json?t=$bust")
                val json = JSONObject(text)
                if (json.optJSONObject("events") != null) return@withContext json
            } catch (e: Exception) {
                Log.d(TAG, "i18n $lang/$month su ${base.take(28)} assente: ${e.javaClass.simpleName}")
            }
        }
        null
    }

    /** Mesi (AAAA-MM) che servono per gli eventi in corso o futuri. */
    fun monthsFor(events: List<Event>): List<String> =
        events.asSequence()
            .filter { !EventDates.isOver(it) }
            .map { it.start.take(7) }
            .filter { MONTH_RE.matches(it) }
            .distinct()
            .sorted()
            .toList()

    fun sha16(text: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(text.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }.take(16)
    }

    fun sourceHash(event: Event): String = sha16("${event.title}\n${event.description}\n${event.location}")

    suspend fun fetchBytes(url: String): ByteArray = withContext(Dispatchers.IO) {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 30_000
            instanceFollowRedirects = true
            setRequestProperty("Accept", "image/webp,image/*,*/*")
            setRequestProperty("User-Agent", USER_AGENT)
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw IOException("HTTP $code")
            val limit = 12 * 1024 * 1024
            val out = java.io.ByteArrayOutputStream()
            conn.inputStream.use { input ->
                val buf = ByteArray(16 * 1024)
                var total = 0
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    total += n
                    if (total > limit) throw IOException("Immagine troppo grande")
                    out.write(buf, 0, n)
                }
            }
            out.toByteArray()
        } finally {
            conn.disconnect()
        }
    }

    private fun getText(url: String): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 25_000
            setRequestProperty("Accept", "application/json, text/plain, */*")
            setRequestProperty("Cache-Control", "no-cache")
            setRequestProperty("User-Agent", USER_AGENT)
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw IOException("HTTP $code")
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }
}
