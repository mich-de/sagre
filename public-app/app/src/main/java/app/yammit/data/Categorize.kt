package app.yammit.data

data class EventCategory(val key: String, val color: Long)

/** Stesse categorie e regole del sito (titolo esplicito vince). */
object Categorize {
    val CATEGORIES: List<EventCategory> = listOf(
        EventCategory("tombolata", 0xFF6E1A52),
        EventCategory("presepe-vivente", 0xFF5A3719),
        EventCategory("concerti", 0xFF322E7A),
        EventCategory("brunch-natalizi", 0xFF73480B),
        EventCategory("cenoni-capodanno", 0xFF6B3D0B),
        EventCategory("sagra", 0xFFA82F16),
        EventCategory("musica", 0xFF5C2439),
        EventCategory("mercato", 0xFF8A5300),
        EventCategory("natale", 0xFF164E5E),
        EventCategory("sport", 0xFF466023),
        EventCategory("spettacolo", 0xFF852C44),
        EventCategory("evento", 0xFF244B75),
    )

    private val BY_KEY = CATEGORIES.associateBy { it.key }
    private val DEFAULT = BY_KEY.getValue("evento")

    private data class Rule(val regex: Regex, val key: String, val titleOnly: Boolean = false)

    private val RULES = listOf(
        Rule(Regex("\\bbrunch\\b|\\bbranch\\b|christmas breakfast|babbo natale a colazione", RegexOption.IGNORE_CASE), "brunch-natalizi", true),
        Rule(Regex("\\btombol(?:a|ata|ate|e|on[ei]|in[aeio]|acci[ae])\\b|\\bscostumat[aeio]\\b", RegexOption.IGNORE_CASE), "tombolata", true),
        Rule(Regex("tombol(?:a|ata|ate|e|on[ei]|in[aeio])(?:\\s+\\S+){0,4}\\s+scostumat", RegexOption.IGNORE_CASE), "tombolata"),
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

    private val RE_BRUNCH_TITLE = Regex("\\bbrunch\\b|babbo natale a colazione", RegexOption.IGNORE_CASE)
    private val RE_CENONE_TITLE = Regex("cenone|gran veglione|veglione di (?:capodanno|san silvestro)", RegexOption.IGNORE_CASE)
    private val RE_CAPODANNO_TITLE = Regex("(?:capodanno|san silvestro)", RegexOption.IGNORE_CASE)
    private val RE_CENONE_DESC = Regex("cenone|\\bcena\\b", RegexOption.IGNORE_CASE)

    fun of(title: String, description: String): EventCategory {
        if (!RE_BRUNCH_TITLE.containsMatchIn(title)) {
            val isCenone = RE_CENONE_TITLE.containsMatchIn(title) ||
                (RE_CAPODANNO_TITLE.containsMatchIn(title) && RE_CENONE_DESC.containsMatchIn(description))
            if (isCenone) return BY_KEY.getValue("cenoni-capodanno")
        }
        val haystack = "$title $description"
        for (rule in RULES) {
            val target = if (rule.titleOnly) title else haystack
            if (rule.regex.containsMatchIn(target)) return BY_KEY[rule.key] ?: DEFAULT
        }
        return DEFAULT
    }

    fun label(lang: String, key: String): String = UiStrings.t(lang, "cat_$key")
}
