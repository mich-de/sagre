package app.yammit.admin.data

import java.text.Normalizer

const val INSTAGRAM_CAPTION_MAX = 2200
const val SITE_ORIGIN = "https://yammit.app"

/** Slug leggibile e stabile: titolo (+ luogo se aiuta), poi `--id`. */
fun eventSlug(id: String, title: String, location: String): String {
    val cleaned = Normalizer.normalize("$title $location", Normalizer.Form.NFD)
        .replace(Regex("""[\u0300-\u036f]"""), "")
        .lowercase()
        .replace(Regex("""['’]"""), "")
        .replace(Regex("""[^a-z0-9]+"""), "-")
        .trim('-')
    val words = cleaned.split('-').filter { it.isNotEmpty() }
    var slug = ""
    for (w in words) {
        if (slug.isNotEmpty() && slug.length + 1 + w.length > 72) break
        slug = if (slug.isEmpty()) w else "$slug-$w"
    }
    return "${slug.ifEmpty { "evento" }}--$id"
}

fun eventCanonicalUrl(id: String, title: String, location: String): String {
    return "$SITE_ORIGIN/evento/${eventSlug(id, title, location)}/"
}

/** Primo @handle Instagram della descrizione, come sul sito. */
fun instagramHandle(description: String): String? {
    if (description.isEmpty()) return null
    val fonteLines = description.lines().filter { Regex("""(?i)\bFonte\s*:""").containsMatchIn(it) }
    val fonte = fonteLines.joinToString(" ")
    if (Regex("""(?i)instagram""").containsMatchIn(fonte)) {
        val fromFonte = Regex("""@([A-Za-z0-9._]{2,30})""").find(fonte)?.groupValues?.get(1)?.trimEnd('.')
        if (!fromFonte.isNullOrEmpty()) return fromFonte
        val profile = Regex("""(?i)instagram\.com/([A-Za-z0-9._]{2,30})/?(?:[\s,;)]|$)""")
            .find(fonte)?.groupValues?.get(1)?.trimEnd('.')
        if (!profile.isNullOrEmpty() && !Regex("""(?i)^(?:p|reel|reels|tv|explore|stories)$""").matches(profile)) {
            return profile
        }
    }
    val named = Regex("""(?i)instagram[^@\n]{0,24}@([A-Za-z0-9._]{2,30})""")
        .find(description)?.groupValues?.get(1)?.trimEnd('.')
    return named?.takeIf { it.isNotEmpty() }
}

/** Didascalia di partenza per un post Instagram di @yammit.app. */
fun buildInstagramCaption(event: CsvEvent): String {
    val title = event.titolo.trim().ifEmpty { "Evento" }
    val allDay = event.tuttoGiorno == "si" || (event.inizio.isNotEmpty() && !event.inizio.contains('T'))
    val whenLabel = RomeTime.formatEventWhenIt(event.inizio, event.fine, allDay)
    val place = event.luogo.replace(Regex("""\s+"""), " ").trim()
    val handle = instagramHandle(event.descrizione)
    val meta = listOf(whenLabel, place).filter { it.isNotEmpty() }.joinToString(" · ")
    val footer = listOfNotNull(
        handle?.let { "Fonte: @$it" },
        "Scheda completa su @yammit.app — link in bio.",
    ).joinToString("\n")
    val head = if (meta.isNotEmpty()) "$title\n\n$meta" else title

    var desc = event.descrizione.replace("\r\n", "\n").trim()
    if (handle != null) {
        desc = desc.lines()
            .filter { !Regex("""(?i)^\s*(Fonte|Post Instagram)\s*:""").containsMatchIn(it) }
            .joinToString("\n")
            .replace(Regex("""\n{3,}"""), "\n\n")
            .trim()
    }
    val sepTotal = 4
    if (footer.length + sepTotal >= INSTAGRAM_CAPTION_MAX) return footer.take(INSTAGRAM_CAPTION_MAX)
    val maxHead = INSTAGRAM_CAPTION_MAX - footer.length - sepTotal
    var safeHead = head
    if (safeHead.length > maxHead) {
        safeHead = if (maxHead > 1) {
            safeHead.take(maxHead - 1).trimEnd() + "…"
        } else {
            safeHead.take(maxHead)
        }
    }
    if (desc.isEmpty()) return "$safeHead\n\n$footer"
    val room = INSTAGRAM_CAPTION_MAX - safeHead.length - footer.length - sepTotal
    if (room < 40) return "$safeHead\n\n$footer"
    val text = if (desc.length > room) desc.take(maxOf(0, room - 1)).trimEnd() + "…" else desc
    return "$safeHead\n\n$text\n\n$footer"
}

private fun cleanInstagramDescription(description: String): String =
    description.replace("\r\n", "\n").lines()
        .filter { !Regex("""(?i)^\s*(Fonte|Post Instagram)\s*:""").containsMatchIn(it) }
        .joinToString("\n")
        .replace(Regex("""\n{3,}"""), "\n\n")
        .trim()

private fun instagramSentences(text: String): List<String> =
    cleanInstagramDescription(text)
        .replace(Regex("""\s+"""), " ")
        .split(Regex("""(?<=[.!?])\s+"""))
        .map { it.trim() }
        .filter { it.length >= 24 }

/** Testo unico per una serie con le stesse locandine: tutte le date, dettagli condivisi una volta. */
fun buildInstagramSeriesCaption(events: List<CsvEvent>): String {
    if (events.size < 2) return events.firstOrNull()?.let { buildInstagramCaption(it) }.orEmpty()
    val sorted = events.sortedBy { it.inizio }
    fun splitTitle(title: String): Pair<String, String> {
        val m = Regex("""^(.{3,80}?)\s*[:\-–—]\s+(.+)$""").find(title)
        return if (m != null) m.groupValues[1].trim() to m.groupValues[2].trim() else title.trim() to ""
    }
    val parts = sorted.map { splitTitle(it.titolo.trim().ifEmpty { "Evento" }) }
    val commonHead = if (parts.all { it.first.equals(parts[0].first, ignoreCase = true) && it.second.isNotEmpty() }) {
        parts[0].first
    } else {
        ""
    }
    val title = commonHead.ifEmpty { parts[0].first }
    val place = sorted[0].luogo.replace(Regex("""\s+"""), " ").trim()
    val lines = sorted.mapIndexed { i, event ->
        val allDay = event.tuttoGiorno == "si" || (event.inizio.isNotEmpty() && !event.inizio.contains('T'))
        val whenLabel = RomeTime.formatEventWhenIt(event.inizio, event.fine, allDay)
        val label = if (commonHead.isNotEmpty()) parts[i].second else event.titolo.trim()
        "📅 $whenLabel — $label"
    }
    val handle = sorted.firstNotNullOfOrNull { instagramHandle(it.descrizione) }
    val footer = listOfNotNull(
        handle?.let { "Fonte: @$it" },
        "Schede complete su @yammit.app — link in bio.",
    ).joinToString("\n")
    val head = listOf(title, if (place.isNotEmpty()) "📍 $place" else "", lines.joinToString("\n"))
        .filter { it.isNotEmpty() }
        .joinToString("\n\n")
    val firstSentences = instagramSentences(sorted[0].descrizione)
    val otherSets = sorted.drop(1).map { e -> instagramSentences(e.descrizione).map { it.lowercase() }.toSet() }
    val shared = firstSentences.filter { x -> otherSets.all { it.contains(x.lowercase()) } }.distinct()
    val sharedText = shared.joinToString(" ")
    if (sharedText.isEmpty()) return "$head\n\n$footer".take(INSTAGRAM_CAPTION_MAX)
    val room = INSTAGRAM_CAPTION_MAX - head.length - footer.length - 4
    if (room < 40) return "$head\n\n$footer".take(INSTAGRAM_CAPTION_MAX)
    val text = if (sharedText.length > room) sharedText.take(maxOf(0, room - 1)).trimEnd() + "…" else sharedText
    return "$head\n\n$text\n\n$footer"
}
