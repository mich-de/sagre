package app.yammit.data

import java.text.Normalizer

data class PlaceArea(val name: String, val towns: List<String>)

/** Il paese e le macro-zone ricavati dal campo luogo, stessa logica del sito. */
object Places {
    private val COUNTRY = Regex("^(italia|italy|it)$", RegexOption.IGNORE_CASE)
    private val CAP_TOWN = Regex("^(\\d{5})\\s+(.+?)(?:\\s+[A-Z]{2})?$")
    private val SIGLA = Regex("^[a-z]{2}$", RegexOption.IGNORE_CASE)
    private val HAS_LETTERS = Regex("[A-Za-zÀ-ÿ]")
    private val COMBINING_MARKS = Regex("\\p{M}+")
    private val MULTI_SPACE = Regex("\\s+")

    val AREAS: List<PlaceArea> = listOf(
        PlaceArea(
            name = "Penisola Sorrentina",
            towns = listOf(
                "Sorrento",
                "Sant'Agnello",
                "Piano di Sorrento",
                "Meta",
                "Vico Equense",
                "Massa Lubrense",
            ),
        ),
        PlaceArea(
            name = "Costiera Amalfitana",
            towns = listOf(
                "Positano",
                "Praiano",
                "Furore",
                "Conca dei Marini",
                "Amalfi",
                "Atrani",
                "Ravello",
                "Scala",
                "Minori",
                "Maiori",
                "Tramonti",
                "Cetara",
                "Vietri sul Mare",
            ),
        ),
    )

    val QUICK_TOWNS: List<String> = listOf(
        "Sorrento",
        "Piano di Sorrento",
        "Vico Equense",
        "Sant'Agnello",
        "Meta",
        "Massa Lubrense",
        "Positano",
        "Amalfi",
        "Castellammare di Stabia",
        "Pompei",
        "Salerno",
    )

    private val AREA_BY_KEY: Map<String, Set<String>> = AREAS.associate { area ->
        normalize(area.name) to area.towns.map { normalize(it) }.toSet()
    }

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
        if (value.isEmpty()) return ""
        var asciiOnly = true
        for (i in value.indices) {
            val c = value[i]
            if (c.code >= 128) {
                asciiOnly = false
                break
            }
        }
        val lowered = if (asciiOnly) {
            value.lowercase()
        } else {
            val nfd = Normalizer.normalize(value.replace('’', '\''), Normalizer.Form.NFD)
            COMBINING_MARKS.replace(nfd, "").lowercase()
        }
        return MULTI_SPACE.replace(lowered, " ").trim()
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

    fun isArea(place: String): Boolean = normalize(place) in AREA_BY_KEY

    fun inPlaceNormalized(ownNorm: String?, fullNorm: String, placeKey: String): Boolean {
        if (placeKey.isEmpty()) return true
        val areaTowns = AREA_BY_KEY[placeKey]
        if (areaTowns != null) {
            if (ownNorm != null && ownNorm in areaTowns) return true
            return areaTowns.any { town -> fullNorm.contains(town) }
        }
        if (ownNorm != null && ownNorm == placeKey) return true
        return fullNorm.contains(placeKey)
    }

    fun inPlace(event: Event, place: String): Boolean {
        if (place.isBlank()) return true
        val key = normalize(place)
        val own = placeOf(event.location)?.let { normalize(it) }
        val full = normalize(event.location)
        return inPlaceNormalized(own, full, key)
    }
}
