package app.yammit.admin.data

import kotlin.math.max

/** Un evento comparso o modificato di recente, per la timeline «Novità». */
data class EventUpdate(
    val event: CsvEvent,
    val file: String,
    val dateMillis: Long,
    val isNew: Boolean,
)

private const val NEW_EVENT_WINDOW_MS = 3_600_000L
private const val DAY_MS = 86_400_000L

/**
 * Ricostruisce gli aggiornamenti degli eventi dai CSV, come fa il sito:
 * data dell'ultima modifica (auto_ai oppure aggiornato), solo eventi non
 * ancora finiti, «nuovo» se creato e aggiornato quasi insieme.
 */
fun collectEventUpdates(
    files: List<AdminFile>,
    nowMillis: Long = System.currentTimeMillis(),
): List<EventUpdate> {
    val out = mutableListOf<EventUpdate>()
    for (f in files) {
        if (!CSV_FILE_RE.matches(f.name)) continue
        val parsed = parseEventsCsv(f.content)
        for (raw in parsed.rows) {
            val event = normalizeEvent(raw)
            if (event.id.isEmpty() && event.titolo.isEmpty() && event.inizio.isEmpty()) continue
            val created = RomeTime.parseCsvDateMillis(event.creato)
            val updated = RomeTime.parseCsvDateMillis(event.aggiornato)
            val auto = RomeTime.parseCsvDateMillis(event.autoAi)
            val date = if (auto != null && updated != null) max(auto, updated) else updated ?: created ?: continue
            val end = eventEndMillis(event) ?: continue
            if (end <= nowMillis) continue
            val isNew = created == null || updated == null || updated - created < NEW_EVENT_WINDOW_MS
            out.add(EventUpdate(event = event, file = f.name, dateMillis = date, isNew = isNew))
        }
    }
    return out.sortedWith(compareByDescending<EventUpdate> { it.dateMillis }.thenBy { it.event.titolo })
}

private fun eventEndMillis(event: CsvEvent): Long? {
    RomeTime.parseCsvDateMillis(event.fine)?.let { return it }
    val start = RomeTime.parseCsvDateMillis(event.inizio) ?: return null
    return if (event.inizio.contains('T')) start else start + DAY_MS
}
