package app.yammit.data

import java.text.Normalizer

/** Indirizzi pubblici di eventi, locandine, contatti estratti e sito. */
object EventLinks {
    const val GITHUB_SITE = "https://mich-de.github.io/sagre"
    const val SITE_ORIGIN = "https://yammit.app"
    private val POSTER_PATH = Regex("""^(?:https://mich-de\.github\.io/sagre/|/sagre/|/)?(posters/[^?#]+)(\?[^#]*)?$""")
    private val MARKS = Regex("""\p{M}+""")
    private val APOSTROPHES = Regex("""['’]""")
    private val NON_ALNUM = Regex("""[^a-z0-9]+""")

    /** Valida e normalizza la locandina: accetta solo percorsi `posters/…` del repo
     *  o URL assoluti `https://`/`http://`, scartando percorsi relativi rotti
     *  (es. `wp-content/uploads/…`) così scatta subito la locandina standard YammIT!. */
    fun posterUrl(photoUrl: String?): String? {
        val raw = photoUrl?.trim().orEmpty()
        if (raw.isEmpty()) return null
        val match = POSTER_PATH.matchEntire(raw)
        if (match != null) {
            val path = match.groupValues[1].replace(Regex("""\.svg$"""), ".webp")
            val query = match.groupValues[2]
            return "$GITHUB_SITE/$path$query"
        }
        if (raw.startsWith("https://", ignoreCase = true) || raw.startsWith("http://", ignoreCase = true)) {
            return raw.takeIf { it.length > 10 }
        }
        return null
    }

    /** Tutte le locandine valide di un evento (principale + extra), deduplicate. */
    fun posterUrls(event: Event): List<String> {
        val raw = if (event.photoUrls.isNotEmpty()) event.photoUrls else listOfNotNull(event.photoUrl)
        val out = ArrayList<String>(raw.size)
        val seen = HashSet<String>()
        for (item in raw) {
            val url = posterUrl(item) ?: continue
            val key = url.substringBefore('?')
            if (seen.add(key)) out += url
        }
        return out
    }

    fun slugOf(event: Event): String {
        val plain = Normalizer.normalize("${event.title} ${event.location}", Normalizer.Form.NFD)
            .replace(MARKS, "")
            .lowercase()
            .replace(APOSTROPHES, "")
            .replace(NON_ALNUM, "-")
            .trim('-')
        val words = plain.split('-').filter { it.isNotBlank() }
        var slug = ""
        for (word in words) {
            if (slug.isNotEmpty() && slug.length + 1 + word.length > 72) break
            slug = if (slug.isEmpty()) word else "$slug-$word"
        }
        return "${slug.ifEmpty { "evento" }}--${event.id}"
    }

    fun eventUrl(event: Event): String = "$SITE_ORIGIN/evento/${slugOf(event)}/"
}

data class EventContact(
    val kind: String, // "instagram", "phone", "whatsapp", "web"
    val label: String,
    val url: String,
)

data class ParsedDescription(
    val cleanText: String,
    val contacts: List<EventContact>,
)

/** Estrae contatti cliccabili (Instagram, telefono/WhatsApp, sito web) e pulisce
 *  le righe grezze `Fonte:` / `Post Instagram:` dalla descrizione. */
object EventContacts {
    private val IG_HANDLE = Regex("""@([A-Za-z0-9._]{2,30})""")
    private val URL_RE = Regex("""https?://[^\s<>)\]]+""", RegexOption.IGNORE_CASE)
    private val PHONE_RE = Regex("""(?:\+39[\s.-]?)?(?:0\d{1,3}|3\d{2})[\s.-]?\d{2,4}[\s.-]?\d{3,4}""")

    fun parse(description: String): ParsedDescription {
        if (description.isBlank()) return ParsedDescription("", emptyList())
        val contacts = ArrayList<EventContact>()
        val seenUrls = HashSet<String>()

        fun addContact(kind: String, label: String, url: String) {
            val key = "$kind|${url.lowercase()}"
            if (seenUrls.add(key)) contacts += EventContact(kind, label, url)
        }

        val cleanLines = ArrayList<String>()
        for (line in description.lines()) {
            val trimmed = line.trim()
            val isMetaLine = trimmed.startsWith("Fonte:", ignoreCase = true) ||
                trimmed.startsWith("Post Instagram:", ignoreCase = true)
            if (!isMetaLine) {
                cleanLines += line
            }
            if (trimmed.startsWith("Post Instagram:", ignoreCase = true)) continue

            for (m in IG_HANDLE.findAll(line)) {
                val handle = m.groupValues[1].trimEnd('.')
                if (handle.equals("yammit.app", ignoreCase = true)) continue
                addContact("instagram", "@$handle", "https://www.instagram.com/$handle/")
            }
            for (m in URL_RE.findAll(line)) {
                val rawUrl = m.value.trimEnd('.', ',', ';', ')', ']')
                val low = rawUrl.lowercase()
                if (low.contains("instagram.com/p/") || low.contains("instagram.com/reel/")) {
                    if (contacts.none { it.kind == "instagram" }) {
                        addContact("instagram", "Instagram", rawUrl)
                    }
                } else if (low.contains("instagram.com/")) {
                    val seg = rawUrl.substringAfter("instagram.com/").substringBefore('/').substringBefore('?')
                    if (seg.isNotBlank() && !seg.equals("yammit.app", ignoreCase = true)) {
                        addContact("instagram", "@$seg", "https://www.instagram.com/$seg/")
                    }
                } else if (low.contains("wa.me/") || low.contains("whatsapp.com")) {
                    addContact("whatsapp", "WhatsApp", rawUrl)
                } else if (!low.contains("yammit.app")) {
                    val host = rawUrl.substringAfter("://").substringBefore('/').removePrefix("www.")
                    addContact("web", host.take(26), rawUrl)
                }
            }
            for (m in PHONE_RE.findAll(line)) {
                val digits = m.value.filter { it.isDigit() || it == '+' }
                if (digits.count { it.isDigit() } in 9..13) {
                    val pretty = m.value.trim()
                    val isWa = line.contains("whatsapp", ignoreCase = true) && digits.removePrefix("+39").startsWith("3")
                    if (isWa) {
                        val waNum = if (digits.startsWith("+")) digits.drop(1) else "39$digits"
                        addContact("whatsapp", "WhatsApp $pretty", "https://wa.me/$waNum")
                    }
                    addContact("phone", pretty, "tel:$digits")
                }
            }
        }

        val cleaned = cleanLines.joinToString("\n").replace(Regex("\n{3,}"), "\n\n").trim()
        return ParsedDescription(cleaned, contacts.take(6))
    }
}
