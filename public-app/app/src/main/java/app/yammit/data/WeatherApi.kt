package app.yammit.data

import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToInt

data class SpotCoord(val name: String, val lat: Double, val lon: Double, val zone: String)

data class NowWeatherSpot(
    val place: String,
    val also: List<String>,
    val zone: String,
    val time: String,
    val temp: Int,
    val feels: Int,
    val humidity: Int,
    val rain: Double,
    val code: Int,
    val wind: Int,
    val gust: Int,
    val windFrom: Int,
)

enum class SatelliteLayer { GEOCOLOUR, INFRARED }
enum class SatelliteScope { CAMPANIA, ITALY }

data class SatelliteFrame(
    val isoUtc: String,
    val timeLabel: String,
    val imageUrl: String,
)

/** Meteo live paese per paese (Open-Meteo, stesso modello ad alta risoluzione del sito)
 *  + immagini satellitari ufficiali EUMETSAT Meteosat MTG/MSG con coste e confini. */
object WeatherApi {
    private const val TAG = "YammitWeather"
    private const val USER_AGENT = "YammIT-Android/1.4"
    private const val CACHE_TTL_MS = 10 * 60 * 1000L
    const val GUSTY_KMH = 50

    private val ROME: ZoneId = ZoneId.of("Europe/Rome")
    private val ISO_UTC_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:00.000'Z'").withZone(ZoneOffset.UTC)
    private val ROME_TIME_FMT = DateTimeFormatter.ofPattern("HH:mm", Locale.ITALIAN).withZone(ROME)

    val SPOTS: List<SpotCoord> = listOf(
        SpotCoord("Sorrento", 40.6263, 14.3757, "penisola"),
        SpotCoord("Sant’Agnello", 40.6294, 14.3956, "penisola"),
        SpotCoord("Piano di Sorrento", 40.6394, 14.4064, "penisola"),
        SpotCoord("Meta", 40.6425, 14.4181, "penisola"),
        SpotCoord("Vico Equense", 40.6614, 14.4247, "penisola"),
        SpotCoord("Castellammare di Stabia", 40.6947, 14.4811, "dintorni"),
        SpotCoord("Gragnano", 40.6889, 14.5183, "dintorni"),
        SpotCoord("Sant’Agata sui Due Golfi", 40.6153, 14.3706, "penisola"),
        SpotCoord("Massa Lubrense", 40.6094, 14.3428, "penisola"),
        SpotCoord("Positano", 40.6281, 14.485, "costiera"),
        SpotCoord("Praiano", 40.611, 14.5289, "costiera"),
        SpotCoord("Amalfi", 40.634, 14.6027, "costiera"),
        SpotCoord("Tramonti", 40.6961, 14.6322, "costiera"),
        SpotCoord("Ischia", 40.7439, 13.947, "dintorni"),
    )

    private val WINDS_IT = listOf(
        "Tramontana", "Grecale", "Levante", "Scirocco",
        "Ostro", "Libeccio", "Ponente", "Maestrale",
    )

    fun windName(deg: Int): String {
        val norm = (((deg % 360) + 360) % 360) / 45.0
        return WINDS_IT[norm.roundToInt() % 8]
    }

    fun skyLabel(code: Int, lang: String): String {
        val it = when (code) {
            0 -> "Sereno"
            1, 2 -> "Poco nuvoloso"
            3 -> "Coperto"
            45, 48 -> "Nebbia"
            51, 53, 55, 56, 57 -> "Pioviggine"
            61, 63, 66, 80, 81 -> "Pioggia"
            65, 67, 82 -> "Pioggia forte"
            71, 73, 75, 77, 85, 86 -> "Neve"
            95 -> "Temporale"
            96, 99 -> "Temporale con grandine"
            else -> "Variabile"
        }
        if (lang == "it") return it
        return when (code) {
            0 -> when (lang) { "en" -> "Clear"; "es" -> "Despejado"; else -> "Céu limpo" }
            1, 2 -> when (lang) { "en" -> "Partly cloudy"; "es" -> "Poco nuboso"; else -> "Pouco nublado" }
            3 -> when (lang) { "en" -> "Overcast"; "es" -> "Cubierto"; else -> "Nublado" }
            45, 48 -> when (lang) { "en" -> "Fog"; "es" -> "Niebla"; else -> "Nevoeiro" }
            51, 53, 55, 56, 57 -> when (lang) { "en" -> "Drizzle"; "es" -> "Llovizna"; else -> "Chuvisco" }
            61, 63, 66, 80, 81 -> when (lang) { "en" -> "Rain"; "es" -> "Lluvia"; else -> "Chuva" }
            65, 67, 82 -> when (lang) { "en" -> "Heavy rain"; "es" -> "Lluvia fuerte"; else -> "Chuva forte" }
            71, 73, 75, 77, 85, 86 -> when (lang) { "en" -> "Snow"; "es" -> "Nieve"; else -> "Neve" }
            95, 96, 99 -> when (lang) { "en" -> "Thunderstorm"; "es" -> "Tormenta"; else -> "Trovoada" }
            else -> when (lang) { "en" -> "Variable"; "es" -> "Variable"; else -> "Variável" }
        }
    }

    fun isRainCode(code: Int): Boolean = code in setOf(51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99)

    @Volatile
    private var cachedAt: Long = 0L
    @Volatile
    private var cachedSpots: List<NowWeatherSpot> = emptyList()

    /** Finestra tema natalizio testata: attiva fino al 6 gennaio 2027 compreso (Europe/Rome). */
    fun isChristmasHeaderActive(now: LocalDate = LocalDate.now(ROME)): Boolean {
        val start = LocalDate.of(2026, 12, 1)
        val end = LocalDate.of(2027, 1, 6)
        return !now.isBefore(start) && !now.isAfter(end)
    }

    suspend fun fetchNow(force: Boolean = false): List<NowWeatherSpot> = withContext(Dispatchers.IO) {
        if (!force && cachedSpots.isNotEmpty() && System.currentTimeMillis() - cachedAt < CACHE_TTL_MS) {
            return@withContext cachedSpots
        }
        val fields = "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m"
        val lats = SPOTS.joinToString(",") { it.lat.toString() }
        val lons = SPOTS.joinToString(",") { it.lon.toString() }
        val models = listOf("dmi_seamless", null)

        for (model in models) {
            val query = "latitude=$lats&longitude=$lons&current=$fields&timezone=Europe%2FRome" +
                (if (model != null) "&models=$model" else "")
            val urls = listOf(
                "${EventLinks.SITE_ORIGIN}/api/weather?$query",
                "https://api.open-meteo.com/v1/forecast?$query",
            )
            for (url in urls) {
                try {
                    val text = getText(url)
                    val parsed = parseWeatherResponse(text)
                    if (parsed.isNotEmpty()) {
                        cachedSpots = parsed
                        cachedAt = System.currentTimeMillis()
                        return@withContext parsed
                    }
                } catch (e: Exception) {
                    Log.d(TAG, "weather ${url.take(36)} fallito: ${e.javaClass.simpleName}")
                }
            }
        }
        cachedSpots
    }

    private fun parseWeatherResponse(text: String): List<NowWeatherSpot> {
        val trimmed = text.trim()
        val arr = if (trimmed.startsWith("[")) {
            JSONArray(trimmed)
        } else {
            val obj = JSONObject(trimmed)
            if (obj.optBoolean("unavailable", false)) return emptyList()
            JSONArray().put(obj)
        }

        val byCell = LinkedHashMap<String, NowWeatherSpot>()
        val alsoMap = LinkedHashMap<String, MutableList<String>>()
        for (i in 0 until minOf(arr.length(), SPOTS.size)) {
            val entry = arr.optJSONObject(i) ?: continue
            val current = entry.optJSONObject("current") ?: continue
            if (current.isNull("temperature_2m")) continue
            val spot = SPOTS[i]
            val cell = "${entry.optDouble("latitude")},${entry.optDouble("longitude")}"
            if (byCell.containsKey(cell)) {
                alsoMap.getOrPut(cell) { mutableListOf() }.add(spot.name)
                continue
            }
            byCell[cell] = NowWeatherSpot(
                place = spot.name,
                also = emptyList(),
                zone = spot.zone,
                time = current.optString("time", ""),
                temp = current.optDouble("temperature_2m").roundToInt(),
                feels = current.optDouble("apparent_temperature", current.optDouble("temperature_2m")).roundToInt(),
                humidity = current.optDouble("relative_humidity_2m", 0.0).roundToInt(),
                rain = current.optDouble("precipitation", 0.0),
                code = current.optInt("weather_code", 0),
                wind = current.optDouble("wind_speed_10m", 0.0).roundToInt(),
                gust = current.optDouble("wind_gusts_10m", 0.0).roundToInt(),
                windFrom = current.optDouble("wind_direction_10m", 0.0).roundToInt(),
            )
        }
        return byCell.entries.map { (cell, spot) ->
            val extra = alsoMap[cell].orEmpty()
            if (extra.isEmpty()) spot else spot.copy(also = extra)
        }
    }

    /** Costruisce gli ultimi 7 scatti satellitari EUMETSAT (ultime 3 ore, ogni 30 min)
     *  con coste e confini ufficiali integrati lato GeoServer. */
    fun buildSatelliteFrames(
        layer: SatelliteLayer,
        scope: SatelliteScope,
        now: Instant = Instant.now(),
    ): List<SatelliteFrame> {
        val cadenceMin = if (layer == SatelliteLayer.GEOCOLOUR) 10L else 15L
        val safeMs = now.toEpochMilli() - 25L * 60_000L
        val cadenceMs = cadenceMin * 60_000L
        val latestMs = (safeMs / cadenceMs) * cadenceMs
        val stepMs = 30L * 60_000L

        val layerParam = when (layer) {
            SatelliteLayer.GEOCOLOUR -> "mtg_fd:rgb_geocolour,backgrounds:ne_10m_coastline,osmgray:all_boundaries_light"
            SatelliteLayer.INFRARED -> "msg_fes:ir108,backgrounds:ne_10m_coastline,osmgray:all_boundaries_light"
        }
        // CRS=EPSG:4326 in WMS 1.3.0 usa BBOX=latMin,lonMin,latMax,lonMax
        val bbox = when (scope) {
            SatelliteScope.CAMPANIA -> "38.5,11.4,42.7,17.4"
            SatelliteScope.ITALY -> "36.0,6.5,47.5,19.5"
        }

        val frames = ArrayList<SatelliteFrame>(7)
        for (i in 6 downTo 0) {
            val instant = Instant.ofEpochMilli(latestMs - i * stepMs)
            val iso = ISO_UTC_FMT.format(instant)
            val encTime = URLEncoder.encode(iso, "UTF-8")
            val url = "https://view.eumetsat.int/geoserver/wms" +
                "?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap" +
                "&LAYERS=$layerParam&STYLES=&CRS=EPSG:4326" +
                "&BBOX=$bbox&WIDTH=860&HEIGHT=600&FORMAT=image/jpeg&TIME=$encTime"
            frames += SatelliteFrame(
                isoUtc = iso,
                timeLabel = ROME_TIME_FMT.format(instant),
                imageUrl = url,
            )
        }
        return frames
    }

    /** Trova la rilevazione meteo per il paese di un evento, se monitorato. */
    fun spotForLocation(location: String, spots: List<NowWeatherSpot>): NowWeatherSpot? {
        if (location.isBlank() || spots.isEmpty()) return null
        val town = Places.placeOf(location)?.let { Places.normalize(it) }
        val full = Places.normalize(location)
        for (s in spots) {
            val names = (listOf(s.place) + s.also).map { Places.normalize(it) }
            if (town != null && names.any { it == town }) return s
        }
        for (s in spots) {
            val names = (listOf(s.place) + s.also).map { Places.normalize(it) }
            if (names.any { full.contains(it) }) return s
        }
        return null
    }

    private fun getText(url: String): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 10_000
            readTimeout = 18_000
            setRequestProperty("Accept", "application/json, */*")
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
