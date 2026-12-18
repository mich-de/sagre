package app.yammit.data

data class EventCategory(val key: String, val color: Long)

/** Stesse categorie e regole del sito (titolo esplicito vince). */
object Categorize {
    val CATEGORIES: List<EventCategory> = listOf(
        EventCategory("tombolata", 0xFF7A1F5C),
        EventCategory("presepe-vivente", 0xFF6B4423),
        EventCategory("concerti", 0xFF3E3A8C),
        EventCategory("brunch-natalizi", 0xFF8A5A12),
        EventCategory("cenoni-capodanno", 0xFF7A4A12),
        EventCategory("sagra", 0xFFB83A1E),
        EventCategory("musica", 0xFF6D2E46),
        EventCategory("mercato", 0xFFA96A08),
        EventCategory("natale", 0xFF1D5C6E),
        EventCategory("sport", 0xFF55702C),
        EventCategory("spettacolo", 0xFF9C3D54),
        EventCategory("evento", 0xFF2E5A88),
    )

    private val BY_KEY = CATEGORIES.associateBy { it.key }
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

    fun of(title: String, description: String): EventCategory {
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

    fun label(lang: String, key: String): String = UiStrings.t(lang, "cat_$key")
}
