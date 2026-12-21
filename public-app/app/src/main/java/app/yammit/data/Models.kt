package app.yammit.data

import org.json.JSONArray
import org.json.JSONObject

data class EventTranslation(
    val title: String,
    val description: String,
    val location: String,
)

data class SourceTranslation(
    val sourceHash: String,
    val translation: EventTranslation,
)

data class Event(
    val id: String,
    val title: String,
    val description: String,
    val location: String,
    val start: String,
    val end: String,
    val allDay: Boolean,
    val photoUrl: String?,
    val photoUrls: List<String> = emptyList(),
    val created: String = "",
    val updated: String = "",
    val autoAi: String = "",
) {
    val key: String get() = "$id|$start"
    val timed: Boolean get() = !allDay && start.contains('T')

    companion object {
        fun fromJson(o: JSONObject): Event {
            val single = o.optString("photoUrl").takeIf { it.isNotBlank() && !o.isNull("photoUrl") }
            val multiArr = o.optJSONArray("photoUrls")
            val multi = if (multiArr != null && multiArr.length() > 0) {
                buildList {
                    for (i in 0 until multiArr.length()) {
                        val s = multiArr.optString(i).trim()
                        if (s.isNotBlank()) add(s)
                    }
                }
            } else {
                listOfNotNull(single)
            }
            return Event(
                id = o.optString("id"),
                title = o.optString("title"),
                description = o.optString("description"),
                location = o.optString("location"),
                start = o.optString("start"),
                end = o.optString("end").ifBlank { o.optString("start") },
                allDay = o.optBoolean("allDay", false),
                photoUrl = single,
                photoUrls = multi,
                created = o.optString("created"),
                updated = o.optString("updated"),
                autoAi = o.optString("autoAi"),
            )
        }
    }
}

fun Event.toJson(): JSONObject = JSONObject().apply {
    put("id", id)
    put("title", title)
    put("description", description)
    put("location", location)
    put("start", start)
    put("end", end)
    put("allDay", allDay)
    put("photoUrl", photoUrl ?: JSONObject.NULL)
    if (photoUrls.isNotEmpty()) put("photoUrls", JSONArray(photoUrls))
    put("created", created)
    put("updated", updated)
    put("autoAi", autoAi)
}

data class ChangelogEntry(
    val date: String,
    val title: Map<String, String>,
    val text: Map<String, String>,
) {
    fun titleFor(lang: String): String = title[lang]?.takeIf { it.isNotBlank() } ?: title["it"].orEmpty()
    fun textFor(lang: String): String = text[lang]?.takeIf { it.isNotBlank() } ?: text["it"].orEmpty()

    companion object {
        fun fromJson(o: JSONObject): ChangelogEntry {
            fun langMap(obj: JSONObject?): Map<String, String> {
                if (obj == null) return emptyMap()
                val out = linkedMapOf<String, String>()
                for (lang in listOf("it", "en", "es", "pt")) {
                    val value = obj.optString(lang)
                    if (value.isNotBlank()) out[lang] = value
                }
                return out
            }
            return ChangelogEntry(
                date = o.optString("date"),
                title = langMap(o.optJSONObject("title")),
                text = langMap(o.optJSONObject("text")),
            )
        }
    }
}

data class AppUpdateInfo(
    val versionCode: Long,
    val versionName: String,
    val apkUrl: String,
    val sha256: String,
    val notes: String,
)

data class DonateLinks(
    val revolut: String = "https://revolut.me/micdeangelis",
    val paypal: String = "https://www.paypal.me/ziomicdeangelis",
    val buyMeACoffee: String = "",
) {
    companion object {
        private const val DEFAULT_REVOLUT = "https://revolut.me/micdeangelis"
        private const val DEFAULT_PAYPAL = "https://www.paypal.me/ziomicdeangelis"

        private fun cleanHttps(raw: String): String {
            val trimmed = raw.trim()
            return if (trimmed.startsWith("https://", ignoreCase = true) && trimmed.length > 10) trimmed else ""
        }

        fun fromJson(o: JSONObject): DonateLinks = DonateLinks(
            revolut = cleanHttps(o.optString("revolut", "")).ifBlank { DEFAULT_REVOLUT },
            paypal = cleanHttps(o.optString("paypal", "")).ifBlank { DEFAULT_PAYPAL },
            buyMeACoffee = cleanHttps(o.optString("buymeacoffee", "")),
        )
    }
}

fun JSONArray.toEventList(): List<Event> {
    val out = ArrayList<Event>(length())
    for (i in 0 until length()) {
        val o = optJSONObject(i) ?: continue
        val e = Event.fromJson(o)
        if (e.id.isNotBlank() && e.title.isNotBlank() && e.start.isNotBlank()) out += e
    }
    return out
}
