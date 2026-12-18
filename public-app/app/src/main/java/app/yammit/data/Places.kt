package app.yammit.data

import java.text.Normalizer

/** Il paese ricavato dal campo luogo, stessa logica del sito. */
object Places {
    private val COUNTRY = Regex("^(italia|italy|it)$", RegexOption.IGNORE_CASE)
    private val CAP_TOWN = Regex("^(\\d{5})\\s+(.+?)(?:\\s+[A-Z]{2})?$")
    private val SIGLA = Regex("^[a-z]{2}$", RegexOption.IGNORE_CASE)
    private val HAS_LETTERS = Regex("[A-Za-zÀ-ÿ]")

    fun placeSegments(location: String): List<String> {
        val parts = location.replace('(', ',').replace(')', ',')
            .split(',').map { it.trim() }
            .filter { it.isNotEmpty() && !COUNTRY.matches(it) && !SIGLA.matches(it) }
        val found = ArrayList<String>()
        for (i in parts.indices.reversed()) {
            val m = CAP_TOWN.matchEntire(parts[i])
            val candidate = (m?.groupValues?.get(2) ?: parts[i]).trim()
            if (HAS_LETTERS.containsMatchIn(candidate)) found += candidate
        }
        return found
    }

    fun placeOf(location: String): String? = placeSegments(location).firstOrNull()

    fun normalize(value: String): String {
        val nfd = Normalizer.normalize(value, Normalizer.Form.NFD)
        return nfd.replace(Regex("\\p{M}+"), "").lowercase().replace(Regex("\\s+"), " ").trim()
    }

    fun collectPlaces(events: List<Event>): List<String> {
        val map = LinkedHashMap<String, String>()
        for (e in events) {
            val p = placeOf(e.location) ?: continue
            val key = normalize(p)
            if (key !in map) map[key] = p
        }
        return map.values.sortedWith { a, b -> a.lowercase().compareTo(b.lowercase()) }
    }

    fun inPlace(event: Event, place: String): Boolean {
        if (place.isBlank()) return true
        val key = normalize(place)
        val own = placeOf(event.location)
        if (own != null && normalize(own) == key) return true
        return normalize(event.location).contains(key)
    }
}
