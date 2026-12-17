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
            .filter { !Regex("""(?i)^\s*Fonte\s*:""").containsMatchIn(it) }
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
