package app.yammit.admin.data

import org.json.JSONObject
import java.time.Instant
import java.time.temporal.ChronoUnit
import kotlin.random.Random

const val CSV_EVENT_HEADERS = "id;titolo;inizio;fine;tutto_giorno;luogo;descrizione;locandina;creato;aggiornato;visibile;auto_ai;locandine_extra"

val CSV_FILE_RE = Regex("""^eventi-(\d{4})-(\d{2})\.csv$""")
val EVENT_ID_RE = Regex("""^[A-Za-z0-9][A-Za-z0-9._-]*$""")
val EVENT_DATE_RE = Regex("""^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)?$""")
private val DATE_ONLY_RE = Regex("""^\d{4}-\d{2}-\d{2}$""")

data class CsvEvent(
    val id: String = "",
    val titolo: String = "",
    val inizio: String = "",
    val fine: String = "",
    val tuttoGiorno: String = "",
    val luogo: String = "",
    val descrizione: String = "",
    val locandina: String = "",
    val creato: String = "",
    val aggiornato: String = "",
    val visibile: String = "si",
    val autoAi: String = "",
    val locandineExtra: String = "",
) {
    val extraPosters: List<String>
        get() = locandineExtra.split('|').map { it.trim() }.filter { it.isNotEmpty() }
    val posterCount: Int get() = (if (locandina.isBlank()) 0 else 1) + extraPosters.size

    fun toJson(): JSONObject = JSONObject()
        .put("id", id)
        .put("titolo", titolo)
        .put("inizio", inizio)
        .put("fine", fine)
        .put("tutto_giorno", tuttoGiorno)
        .put("luogo", luogo)
        .put("descrizione", descrizione)
        .put("locandina", locandina)
        .put("creato", creato)
        .put("aggiornato", aggiornato)
        .put("visibile", visibile)
        .put("auto_ai", autoAi)
        .put("locandine_extra", locandineExtra)

    companion object {
        fun empty() = CsvEvent(
            id = "",
            titolo = "",
            inizio = "",
            fine = "",
            tuttoGiorno = "",
            luogo = "",
            descrizione = "",
            locandina = "",
            creato = "",
            aggiornato = "",
            visibile = "si",
            autoAi = "",
            locandineExtra = "",
        )

        fun fromJson(o: JSONObject) = CsvEvent(
            id = o.stringOrEmpty("id"),
            titolo = o.stringOrEmpty("titolo"),
            inizio = o.stringOrEmpty("inizio"),
            fine = o.stringOrEmpty("fine"),
            tuttoGiorno = o.stringOrEmpty("tutto_giorno"),
            luogo = o.stringOrEmpty("luogo"),
            descrizione = o.stringOrEmpty("descrizione"),
            locandina = o.stringOrEmpty("locandina"),
            creato = o.stringOrEmpty("creato"),
            aggiornato = o.stringOrEmpty("aggiornato"),
            visibile = o.stringOrEmpty("visibile"),
            autoAi = o.stringOrEmpty("auto_ai"),
            locandineExtra = o.stringOrEmpty("locandine_extra"),
        )
    }
}

data class ParsedEvents(
    val headers: List<String>,
    val rows: List<CsvEvent>,
    val headerOk: Boolean,
)

fun parseCsv(text: String): List<List<String>> {
    val rows = mutableListOf<List<String>>()
    var row = mutableListOf<String>()
    val field = StringBuilder()
    var quoted = false
    val clean = text.removePrefix("\uFEFF")
    var i = 0
    while (i < clean.length) {
        val c = clean[i]
        if (quoted) {
            if (c == '"') {
                if (i + 1 < clean.length && clean[i + 1] == '"') {
                    field.append('"')
                    i++
                } else {
                    quoted = false
                }
            } else {
                field.append(c)
            }
        } else if (c == '"') {
            quoted = true
        } else if (c == ';') {
            row.add(field.toString())
            field.setLength(0)
        } else if (c == '\n' || c == '\r') {
            if (c == '\r' && i + 1 < clean.length && clean[i + 1] == '\n') i++
            row.add(field.toString())
            field.setLength(0)
            if (row.any { it.isNotEmpty() }) rows.add(row)
            row = mutableListOf()
        } else {
            field.append(c)
        }
        i++
    }
    row.add(field.toString())
    if (row.any { it.isNotEmpty() }) rows.add(row)
    return rows
}

private fun needsQuote(value: String): Boolean {
    return value.any { it == ';' || it == '"' || it == '\r' || it == '\n' } ||
        value.startsWith(" ") || value.endsWith(" ") ||
        value.startsWith("\t") || value.endsWith("\t")
}

fun serializeCsvField(value: String): String {
    return if (needsQuote(value)) "\"${value.replace("\"", "\"\"")}\"" else value
}

fun serializeCsv(rows: List<List<String>>): String {
    return rows.joinToString("\r\n") { row ->
        CSV_EVENT_HEADERS.split(';').indices.joinToString(";") { i ->
            serializeCsvField(row.getOrElse(i) { "" })
        }
    } + "\r\n"
}

fun serializeEventRows(rows: List<CsvEvent>): String {
    val matrix = mutableListOf<List<String>>()
    matrix.add(CSV_EVENT_HEADERS.split(';'))
    for (r in rows) {
        matrix.add(listOf(
            r.id, r.titolo, r.inizio, r.fine, r.tuttoGiorno, r.luogo,
            r.descrizione, r.locandina, r.creato, r.aggiornato, r.visibile, r.autoAi, r.locandineExtra,
        ))
    }
    return serializeCsv(matrix)
}

fun parseEventsCsv(text: String): ParsedEvents {
    val matrix = parseCsv(text)
    if (matrix.isEmpty()) return ParsedEvents(emptyList(), emptyList(), false)
    val headers = matrix[0].map { it.trim() }
    val expected = CSV_EVENT_HEADERS.split(';')
    // Compatibilità: i CSV vecchi senza locandine_extra restano validi.
    val headerOk = (headers.size == expected.size || headers.size == expected.size - 1) &&
        headers.indices.all { headers[it] == expected[it] }
    val rows = matrix.drop(1).map { r ->
        CsvEvent(
            id = r.getOrElse(0) { "" },
            titolo = r.getOrElse(1) { "" },
            inizio = r.getOrElse(2) { "" },
            fine = r.getOrElse(3) { "" },
            tuttoGiorno = r.getOrElse(4) { "" },
            luogo = r.getOrElse(5) { "" },
            descrizione = r.getOrElse(6) { "" },
            locandina = r.getOrElse(7) { "" },
            creato = r.getOrElse(8) { "" },
            aggiornato = r.getOrElse(9) { "" },
            visibile = r.getOrElse(10) { "" },
            autoAi = r.getOrElse(11) { "" },
            locandineExtra = r.getOrElse(12) { "" },
        )
    }
    return ParsedEvents(headers, rows, headerOk)
}

fun rowKey(row: CsvEvent): String = "${row.id}|${row.inizio}"

fun monthFileOf(inizio: String): String? {
    val m = Regex("""^(\d{4})-(\d{2})""").find(inizio) ?: return null
    return "eventi-${m.groupValues[1]}-${m.groupValues[2]}.csv"
}

fun nowIso(): String = Instant.now().truncatedTo(ChronoUnit.SECONDS).toString()

fun generateEventId(): String {
    val stamp = java.lang.Long.toString(System.currentTimeMillis(), 36)
    val alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
    val rand = (1..5).map { alphabet[Random.nextInt(alphabet.length)] }.joinToString("")
    return "csv-$stamp-$rand"
}

fun normalizeEvent(input: CsvEvent): CsvEvent {
    var tutto = input.tuttoGiorno.trim().lowercase()
    if (tutto == "no" || tutto == "false") tutto = ""
    if (tutto == "true") tutto = "si"
    var visibile = input.visibile.trim().lowercase()
    if (visibile == "true") visibile = "si"
    if (visibile == "false" || visibile.isEmpty()) visibile = "no"
    return CsvEvent(
        id = input.id.trim(),
        titolo = input.titolo.trim(),
        inizio = input.inizio.trim(),
        fine = input.fine.trim(),
        tuttoGiorno = tutto,
        luogo = input.luogo.trim(),
        descrizione = input.descrizione.replace("\r\n", "\n").trim(),
        locandina = input.locandina.trim(),
        creato = input.creato.trim(),
        aggiornato = input.aggiornato.trim(),
        visibile = visibile,
        autoAi = input.autoAi.trim(),
        locandineExtra = input.extraPosters.joinToString("|"),
    )
}

fun validateEvent(row: CsvEvent, allowEmptyId: Boolean = false): List<String> {
    val errors = mutableListOf<String>()
    if (row.id.isEmpty()) {
        if (!allowEmptyId) errors += "ID mancante."
    } else if (!EVENT_ID_RE.matches(row.id)) {
        errors += "ID non valido: usa solo lettere, numeri, punto, trattino o underscore."
    }
    if (row.titolo.isEmpty()) errors += "Titolo mancante."
    if (row.inizio.isEmpty()) {
        errors += "Data di inizio mancante."
    } else if (!EVENT_DATE_RE.matches(row.inizio)) {
        errors += "Data di inizio non valida (usa AAAA-MM-GG oppure AAAA-MM-GGTHH:MM:SSZ)."
    } else if (RomeTime.parseCsvDateMillis(row.inizio) == null) {
        errors += "Data di inizio non interpretabile."
    }
    if (row.fine.isNotEmpty()) {
        val fineMillis = if (EVENT_DATE_RE.matches(row.fine)) RomeTime.parseCsvDateMillis(row.fine) else null
        val inizioMillis = if (row.inizio.isNotEmpty() && EVENT_DATE_RE.matches(row.inizio)) RomeTime.parseCsvDateMillis(row.inizio) else null
        if (fineMillis == null) {
            errors += "Data di fine non valida."
        } else if (inizioMillis != null && fineMillis < inizioMillis) {
            errors += "La data di fine e' precedente alla data di inizio."
        }
    }
    if (row.tuttoGiorno.isNotEmpty() && row.tuttoGiorno != "si") {
        errors += "Tutto il giorno accetta solo \"si\" o vuoto."
    }
    if (row.visibile.isNotEmpty() && row.visibile != "si" && row.visibile != "no") {
        errors += "Visibile accetta solo \"si\" o \"no\"."
    }
    if (row.autoAi.isNotEmpty() && RomeTime.parseCsvDateMillis(row.autoAi) == null) {
        errors += "auto_ai non e' una data ISO valida."
    }
    if (row.extraPosters.size > 3) errors += "Massimo 3 locandine extra (4 in totale)."
    return errors
}

fun displayWhen(inizio: String): String {
    val raw = inizio.trim()
    if (raw.isEmpty()) return "—"
    val parts = raw.split("T", limit = 2)
    if (parts.size < 2) return parts[0]
    val timePart = parts[1]
    val utc = Regex("""Z$|[+-]\d{2}:\d{2}$""").containsMatchIn(timePart)
    return "${parts[0]} · ${timePart.take(5)}${if (utc && raw.endsWith("Z")) " UTC" else ""}"
}

/** Ultimo giorno incluso (fine tutto-giorno esclusiva nei CSV). */
fun initialEventEnd(inizio: String, fine: String, allDay: Boolean): Pair<String, String> {
    if (fine.isEmpty()) return "" to ""
    if (allDay) {
        val last = RomeTime.addDaysIso(fine.take(10), -1)
        return (if (last > inizio.take(10)) last else "") to ""
    }
    return RomeTime.isoToRomeInput(fine)
}

/** Compone inizio/fine nel formato CSV da input data/ora italiani. */
fun composeEventDates(
    startDate: String,
    startTime: String,
    endDate: String,
    endTime: String,
    allDay: Boolean,
): Pair<String, String> {
    var inizio = ""
    if (DATE_ONLY_RE.matches(startDate)) {
        inizio = if (allDay || startTime.isEmpty()) startDate else RomeTime.romeInputToIso(startDate, startTime)
    }
    var fine = ""
    if (DATE_ONLY_RE.matches(startDate)) {
        if (allDay) {
            if (DATE_ONLY_RE.matches(endDate) && endDate > startDate) {
                fine = RomeTime.addDaysIso(endDate, 1)
            }
        } else if (endTime.isNotEmpty()) {
            var d = if (DATE_ONLY_RE.matches(endDate)) endDate else startDate
            if (!DATE_ONLY_RE.matches(endDate) && startTime.isNotEmpty() && endTime < startTime) {
                d = RomeTime.addDaysIso(startDate, 1)
            }
            fine = RomeTime.romeInputToIso(d, endTime)
        } else if (DATE_ONLY_RE.matches(endDate) && endDate > startDate) {
            fine = endDate
        }
    }
    return inizio to fine
}
