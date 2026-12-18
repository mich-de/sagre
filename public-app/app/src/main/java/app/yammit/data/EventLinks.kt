package app.yammit.data

import java.text.Normalizer

/** Indirizzi pubblici di eventi, locandine e sito. */
object EventLinks {
    const val GITHUB_SITE = "https://mich-de.github.io/sagre"
    const val SITE_ORIGIN = "https://yammit.app"
    private val POSTER_PATH = Regex("""^(?:https://mich-de\.github\.io/sagre/|/sagre/|/)?(posters/[^?#]+)(\?[^#]*)?$""")
    private val MARKS = Regex("""\p{M}+""")
    private val APOSTROPHES = Regex("""['’]""")
    private val NON_ALNUM = Regex("""[^a-z0-9]+""")

    /** Le locandine del repo vivono sul mirror GitHub Pages, sempre in WebP. */
    fun posterUrl(photoUrl: String?): String? {
        val raw = photoUrl?.trim().orEmpty()
        if (raw.isEmpty()) return null
        val match = POSTER_PATH.matchEntire(raw) ?: return raw
        val path = match.groupValues[1].replace(Regex("""\.svg$"""), ".webp")
        val query = match.groupValues[2]
        return "$GITHUB_SITE/$path$query"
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
