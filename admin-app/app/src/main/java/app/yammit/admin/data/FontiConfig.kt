package app.yammit.admin.data

import org.json.JSONArray
import org.json.JSONObject

val FONTI_CATEGORIES = listOf(
    "comuni",
    "comunita",
    "hotel-locali",
    "organizzatori",
    "portali",
    "siti",
    "profili",
)

val FONTI_PLATFORMS = listOf("instagram", "facebook", "tiktok", "youtube", "web")

val FONTI_CATEGORY_LABELS = linkedMapOf(
    "comuni" to "Comuni ed enti",
    "comunita" to "Pro loco, forum e parrocchie",
    "hotel-locali" to "Hotel, ristoranti e locali",
    "organizzatori" to "Organizzatori, artisti e feste",
    "portali" to "Portali e giornali locali",
    "siti" to "Siti ufficiali",
    "profili" to "Altri profili social",
)

fun categoryLabel(key: String): String = FONTI_CATEGORY_LABELS[key] ?: key

fun platformProfileUrl(platform: String, handle: String): String {
    val clean = handle.trimStart('@')
    return when (platform) {
        "facebook" -> "https://www.facebook.com/$clean/"
        "tiktok" -> "https://www.tiktok.com/@$clean"
        "youtube" -> "https://www.youtube.com/@$clean"
        "instagram" -> "https://www.instagram.com/$clean/"
        else -> clean
    }
}

data class FonteSource(
    val id: String = "",
    val name: String = "",
    val detail: String = "",
    val category: String = "hotel-locali",
    val platform: String = "instagram",
    val handle: String = "",
    val url: String = "",
    val town: String = "",
    val keywords: String = "",
    val label: String = "",
    val linkByName: Boolean = false,
    val group: String = "",
) {
    fun toJson(): JSONObject {
        val o = JSONObject()
            .put("id", id)
            .put("name", name.trim())
            .put("category", category)
            .put("platform", platform)
        if (platform == "web") {
            o.put("url", url.trim())
        } else {
            o.put("handle", handle.trim().trimStart('@'))
            if (linkByName) o.put("linkByName", true)
        }
        if (detail.isNotBlank()) o.put("detail", detail.trim())
        o.put("town", town.trim())
        o.put("keywords", keywords.trim())
        o.put("label", label.trim())
        if (group.isNotBlank()) o.put("group", group.trim())
        return o
    }

    companion object {
        fun fromJson(o: JSONObject): FonteSource {
            val platform = o.stringOrEmpty("platform").ifBlank { "instagram" }
            return FonteSource(
                id = o.stringOrEmpty("id"),
                name = o.stringOrEmpty("name"),
                detail = o.stringOrEmpty("detail"),
                category = o.stringOrEmpty("category").ifBlank { "profili" },
                platform = platform,
                handle = o.stringOrEmpty("handle"),
                url = o.stringOrEmpty("url"),
                town = o.stringOrEmpty("town"),
                keywords = o.stringOrEmpty("keywords"),
                label = o.stringOrEmpty("label"),
                linkByName = o.optBoolean("linkByName", false),
                group = o.stringOrEmpty("group"),
            )
        }
    }
}

data class FonteAlias(
    val tokens: List<String> = emptyList(),
    val name: String = "",
    val category: String = "",
    val town: String = "",
    val query: String = "",
) {
    fun toJson(): JSONObject {
        val arr = JSONArray()
        for (t in tokens) arr.put(t)
        val o = JSONObject()
            .put("tokens", arr)
            .put("name", name.trim())
        if (category.isNotBlank()) o.put("category", category)
        o.put("town", town.trim())
        o.put("query", query.trim())
        return o
    }

    companion object {
        fun fromJson(o: JSONObject): FonteAlias {
            val tokens = mutableListOf<String>()
            o.optJSONArray("tokens")?.let { arr ->
                for (i in 0 until arr.length()) {
                    val t = arr.optString(i).trim().lowercase().trimStart('@')
                    if (t.isNotEmpty()) tokens += t
                }
            }
            return FonteAlias(
                tokens = tokens,
                name = o.stringOrEmpty("name"),
                category = o.stringOrEmpty("category"),
                town = o.stringOrEmpty("town"),
                query = o.stringOrEmpty("query"),
            )
        }
    }
}

data class FontiConfigData(
    val sources: List<FonteSource> = emptyList(),
    val aliases: List<FonteAlias> = emptyList(),
) {
    fun toJson(): JSONObject {
        val src = JSONArray()
        for (s in sources) src.put(s.toJson())
        val ali = JSONArray()
        for (a in aliases) ali.put(a.toJson())
        return JSONObject()
            .put("version", 1)
            .put("sources", src)
            .put("aliases", ali)
    }

    companion object {
        fun fromJson(o: JSONObject): FontiConfigData {
            val sources = mutableListOf<FonteSource>()
            o.optJSONArray("sources")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { sources += FonteSource.fromJson(it) }
                }
            }
            val aliases = mutableListOf<FonteAlias>()
            o.optJSONArray("aliases")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { aliases += FonteAlias.fromJson(it) }
                }
            }
            return FontiConfigData(sources, aliases)
        }
    }
}
