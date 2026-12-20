package app.yammit.admin.data

import java.text.Normalizer
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Categorie del sito, stesse regole del muro locandine pubblico. */
data class AdminCategory(val key: String, val label: String, val color: Long)

object AdminCategories {
    val ALL: List<AdminCategory> = listOf(
        AdminCategory("tombolata", "Tombolata scostumata", 0xFF6E1A52),
        AdminCategory("presepe-vivente", "Presepe vivente", 0xFF5A3719),
        AdminCategory("concerti", "Concerti", 0xFF322E7A),
        AdminCategory("brunch-natalizi", "Brunch natalizi", 0xFF73480B),
        AdminCategory("cenoni-capodanno", "Cenoni di Capodanno", 0xFF6B3D0B),
        AdminCategory("sagra", "Sagre ed eventi culinari", 0xFFA82F16),
        AdminCategory("musica", "Musica", 0xFF5C2439),
        AdminCategory("mercato", "Mercato", 0xFF8A5300),
        AdminCategory("natale", "Natale", 0xFF164E5E),
        AdminCategory("sport", "Sport", 0xFF466023),
        AdminCategory("spettacolo", "Spettacolo", 0xFF852C44),
        AdminCategory("evento", "Evento", 0xFF244B75),
    )

    private val BY_KEY = ALL.associateBy { it.key }
    private val DEFAULT = BY_KEY.getValue("evento")

    private data class Rule(val regex: Regex, val key: String, val titleOnly: Boolean = false)

    private val RULES = listOf(
        Rule(Regex("\\bbrunch\\b|\\bbranch\\b|christmas breakfast|babbo natale a colazione", RegexOption.IGNORE_CASE), "brunch-natalizi", true),
        Rule(Regex("tombol(?:a|ata|ate|e)\\s+scostumat", RegexOption.IGNORE_CASE), "tombolata"),
        Rule(Regex("presep(?:e|i)\\s+viventi?|['’]o\\s+presepio", RegexOption.IGNORE_CASE), "presepe-vivente"),
        Rule(
            Regex(
                "concert[oi]|live music|musica dal vivo|\\bcoro\\b|corale|gospel|orchestra|\\bjazz\\b|christmas carols|recital",
                RegexOption.IGNORE_CASE,
            ),
            "concerti",
            true,
        ),
        Rule(
            Regex(
                "sagra|zeppolata|street[ -]?food|degustazion|sapori|\\bgusto\\b|gastronom|culinar|cenone|pranzo di natale|pizza a vico|festa (?:del|della|dell['’])\\s*(?:olio|torrone|castagna|pesce|vino|birra|formaggio|provolone|limone|arancia|fico|noce|castagne|funghi|tartufo|salsiccia|porchetta|pane|pizza)",
                RegexOption.IGNORE_CASE,
            ),
            "sagra",
            true,
        ),
        Rule(Regex("sagra gastronomica|festa gastronomica|evento culinario", RegexOption.IGNORE_CASE), "sagra"),
        Rule(Regex("musica|live|dj set|band", RegexOption.IGNORE_CASE), "musica"),
        Rule(Regex("mercat|fiera|expo|artigian", RegexOption.IGNORE_CASE), "mercato"),
        Rule(Regex("natale|presepe|babbo natale|avvento", RegexOption.IGNORE_CASE), "natale"),
        Rule(Regex("sport|torneo|corsa|maratona|gara", RegexOption.IGNORE_CASE), "sport"),
        Rule(Regex("teatro|spettacolo|danza|cinema", RegexOption.IGNORE_CASE), "spettacolo"),
    )

    fun of(title: String, description: String): AdminCategory {
        if (!Regex("\\bbrunch\\b|babbo natale a colazione", RegexOption.IGNORE_CASE).containsMatchIn(title)) {
            val isCenone = Regex("cenone|gran veglione|veglione di (?:capodanno|san silvestro)", RegexOption.IGNORE_CASE)
                .containsMatchIn(title) ||
                (Regex("(?:capodanno|san silvestro)", RegexOption.IGNORE_CASE).containsMatchIn(title) &&
                    Regex("cenone|\\bcena\\b", RegexOption.IGNORE_CASE).containsMatchIn(description))
            if (isCenone) return BY_KEY.getValue("cenoni-capodanno")
        }
        val haystack = "$title $description"
        for (rule in RULES) {
            val target = if (rule.titleOnly) title else haystack
            if (rule.regex.containsMatchIn(target)) return BY_KEY[rule.key] ?: DEFAULT
        }
        return DEFAULT
    }

    fun label(key: String): String = BY_KEY[key]?.label ?: key

    fun color(key: String): Long = BY_KEY[key]?.color ?: DEFAULT.color
}

/** Paesi ricavati dal campo luogo, stessa logica del sito. */
object AdminPlaces {
    private val COUNTRY = Regex("^(italia|italy|it)$", RegexOption.IGNORE_CASE)
    private val CAP_TOWN = Regex("^(\\d{5})\\s+(.+?)(?:\\s+[A-Z]{2})?$")
    private val SIGLA = Regex("^[a-z]{2}$", RegexOption.IGNORE_CASE)
    private val HAS_LETTERS = Regex("[A-Za-zÀ-Ǩ]")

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

    fun collectPlaces(events: List<CsvEvent>): List<String> {
        val map = LinkedHashMap<String, String>()
        for (e in events) {
            val p = placeOf(e.luogo) ?: continue
            val key = normalize(p)
            if (key !in map) map[key] = p
        }
        return map.values.sortedWith { a, b -> a.lowercase().compareTo(b.lowercase()) }
    }

    fun inPlace(event: CsvEvent, place: String): Boolean {
        if (place.isBlank()) return true
        val key = normalize(place)
        val own = placeOf(event.luogo)
        if (own != null && normalize(own) == key) return true
        return normalize(event.luogo).contains(key)
    }
}

/** Date degli eventi del CSV, stesse regole del muro pubblico. */
object WallDates {
    private val ROME: ZoneId = ZoneId.of("Europe/Rome")
    private val DATE_ONLY = Regex("""^\d{4}-\d{2}-\d{2}$""")
    private val dayFmt = DateTimeFormatter.ofPattern("d MMM", Locale.ITALIAN)
    private val dayFullFmt = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ITALIAN)
    private val timeFmt = DateTimeFormatter.ofPattern("HH:mm", Locale.ITALIAN)

    fun isAllDay(event: CsvEvent): Boolean =
        event.tuttoGiorno == "si" || (event.inizio.isNotEmpty() && !event.inizio.contains('T'))

    fun parseInstant(raw: String): Instant {
        val value = raw.trim()
        return try {
            OffsetDateTime.parse(value).toInstant()
        } catch (_: Exception) {
            try {
                Instant.parse(value)
            } catch (_: Exception) {
                try {
                    LocalDateTime.parse(value).atZone(ROME).toInstant()
                } catch (_: Exception) {
                    LocalDate.parse(value.take(10)).atStartOfDay(ROME).toInstant()
                }
            }
        }
    }

    fun startInstant(event: CsvEvent): Instant {
        if (isAllDay(event) || DATE_ONLY.matches(event.inizio)) {
            return LocalDate.parse(event.inizio.take(10)).atStartOfDay(ROME).toInstant()
        }
        return parseInstant(event.inizio)
    }

    fun endExclusiveInstant(event: CsvEvent): Instant {
        val start = startInstant(event)
        val raw = event.fine.ifBlank { event.inizio }
        val end = if (isAllDay(event) || DATE_ONLY.matches(raw)) {
            val startDay = LocalDate.parse(event.inizio.take(10))
            val rawEnd = try {
                LocalDate.parse(raw.take(10))
            } catch (_: Exception) {
                startDay
            }
            val exclusive = if (rawEnd.isAfter(startDay)) rawEnd else startDay.plusDays(1)
            exclusive.atStartOfDay(ROME).toInstant()
        } else {
            try {
                parseInstant(raw)
            } catch (_: Exception) {
                start
            }
        }
        return if (end.isBefore(start)) start else end
    }

    fun startDate(event: CsvEvent): LocalDate = startInstant(event).atZone(ROME).toLocalDate()

    fun endInclusiveDate(event: CsvEvent): LocalDate {
        if (isAllDay(event)) {
            val exclusive = LocalDate.parse(event.fine.ifBlank { event.inizio }.take(10))
            val inclusive = exclusive.minusDays(1)
            return if (inclusive.isBefore(startDate(event))) startDate(event) else inclusive
        }
        val end = endExclusiveInstant(event).atZone(ROME)
        val start = startDate(event)
        val candidate = if (end.hour < 6) end.toLocalDate().minusDays(1) else end.toLocalDate()
        return if (candidate.isBefore(start)) start else candidate
    }

    fun isOver(event: CsvEvent, now: Instant = Instant.now()): Boolean =
        !endExclusiveInstant(event).isAfter(now)

    fun isOngoing(event: CsvEvent, now: Instant = Instant.now()): Boolean =
        !startInstant(event).isAfter(now) && endExclusiveInstant(event).isAfter(now)

    fun occursOn(event: CsvEvent, day: LocalDate): Boolean =
        !startDate(event).isAfter(day) && !endInclusiveDate(event).isBefore(day)

    fun daysUntil(event: CsvEvent, today: LocalDate = LocalDate.now(ROME)): Long =
        java.time.temporal.ChronoUnit.DAYS.between(today, startDate(event))

    fun shortRange(event: CsvEvent): String {
        val from = startDate(event)
        val to = endInclusiveDate(event)
        val timePart = if (!isAllDay(event) && event.inizio.contains('T')) {
            " · " + timeFmt.format(startInstant(event).atZone(ROME))
        } else ""
        return when {
            from == to -> dayFmt.format(from) + timePart
            from.month == to.month && from.year == to.year -> "${from.dayOfMonth}–${dayFmt.format(to)}$timePart"
            else -> "${dayFmt.format(from)} – ${dayFmt.format(to)}$timePart"
        }
    }

    fun formatDay(date: LocalDate): String {
        val text = dayFullFmt.format(date)
        return text.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ITALIAN) else it.toString() }
    }
}

data class PosterWallItem(
    val event: CsvEvent,
    val poster: String?,
    val categoryKey: String,
    val events: List<CsvEvent>,
)

/**
 * Muro locandine: eventi in corso o futuri, raggruppati per locandina e
 * categoria; chi non ha locandina usa quella standard YammIT (una per evento).
 */
fun buildPosterWall(events: List<CsvEvent>, now: Instant = Instant.now()): List<PosterWallItem> {
    data class Row(val event: CsvEvent, val poster: String?, val category: String)

    val rows = events
        .filter { it.id.isNotEmpty() || it.titolo.isNotEmpty() || it.inizio.isNotEmpty() }
        .filter { it.inizio.isNotBlank() && !WallDates.isOver(it, now) }
        .map { event ->
            val poster = event.locandina.trim().takeIf { it.isNotEmpty() }
            Row(event, poster, AdminCategories.of(event.titolo, event.descrizione).key)
        }
        .sortedBy { WallDates.startInstant(it.event) }

    val grouped = LinkedHashMap<String, MutableList<Row>>()
    for (row in rows) {
        val extraKey = row.event.extraPosters.joinToString("|") { it.substringBefore('?') }
        val key = if (row.poster != null) {
            "${row.poster.substringBefore('?')}|$extraKey|${row.category}"
        } else {
            val identity = row.event.id.ifBlank { "${row.event.titolo}|${row.event.inizio}" }
            "standard|$identity|${row.category}"
        }
        grouped.getOrPut(key) { mutableListOf() }.add(row)
    }

    return grouped.values.map { list ->
        val dates = list.map { it.event }.sortedBy { WallDates.startInstant(it) }
        val first = list.first()
        PosterWallItem(
            event = dates.first(),
            poster = first.poster,
            categoryKey = first.category,
            events = dates,
        )
    }.sortedWith { a, b ->
        val aOngoing = WallDates.isOngoing(a.event, now)
        val bOngoing = WallDates.isOngoing(b.event, now)
        when {
            aOngoing != bOngoing -> if (aOngoing) -1 else 1
            aOngoing -> WallDates.endInclusiveDate(a.event).compareTo(WallDates.endInclusiveDate(b.event))
            else -> WallDates.startInstant(a.event).compareTo(WallDates.startInstant(b.event))
        }
    }
}
