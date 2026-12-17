package app.yammit.admin.data

import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import java.util.Locale

/** Conversioni tra orari italiani scritti a mano e ISO UTC salvati nei CSV. */
object RomeTime {
    val ROME: ZoneId = ZoneId.of("Europe/Rome")

    private val INPUT_RE = Regex("""^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})?)?$""")
    private val DATE_RE = Regex("""^\d{4}-\d{2}-\d{2}$""")
    private val TIME_RE = Regex("""^\d{2}:\d{2}$""")

    private val dayFmt = DateTimeFormatter.ofPattern("EEE d MMM yyyy", Locale.ITALIAN)
    private val timeFmt = DateTimeFormatter.ofPattern("HH:mm", Locale.ITALIAN)

    fun isValidDateInput(value: String): Boolean {
        if (!DATE_RE.matches(value)) return false
        return try {
            LocalDate.parse(value, DateTimeFormatter.ISO_LOCAL_DATE)
            true
        } catch (_: DateTimeParseException) {
            false
        }
    }

    fun isValidTimeInput(value: String): Boolean {
        if (!TIME_RE.matches(value)) return false
        val h = value.substring(0, 2).toIntOrNull() ?: return false
        val m = value.substring(3, 5).toIntOrNull() ?: return false
        return h in 0..23 && m in 0..59
    }

    fun addDaysIso(date: String, days: Int): String {
        return LocalDate.parse(date, DateTimeFormatter.ISO_LOCAL_DATE).plusDays(days.toLong()).toString()
    }

    /** Valore CSV (UTC o data secca) -> data e ora italiane per gli input. */
    fun isoToRomeInput(iso: String): Pair<String, String> {
        val raw = iso.trim()
        if (raw.isEmpty()) return "" to ""
        val m = INPUT_RE.matchEntire(raw) ?: return raw.take(10) to ""
        val date = m.groupValues[1]
        if (m.groupValues[2].isEmpty()) return date to ""
        val localTime = "${m.groupValues[2]}:${m.groupValues[3]}"
        val zone = m.groupValues[5]
        if (zone.isEmpty()) return date to localTime
        return try {
            val instant = OffsetDateTime.parse(raw, DateTimeFormatter.ISO_OFFSET_DATE_TIME).toInstant()
            val z = instant.atZone(ROME)
            z.toLocalDate().toString() to z.toLocalTime().format(timeFmt)
        } catch (_: Exception) {
            date to localTime
        }
    }

    /** Data e ora italiane -> ISO UTC con Z, oppure solo data se manca l'ora. */
    fun romeInputToIso(date: String, time: String): String {
        if (!isValidDateInput(date)) return ""
        if (time.isEmpty()) return date
        if (!isValidTimeInput(time)) return date
        val local = LocalDateTime.of(
            LocalDate.parse(date, DateTimeFormatter.ISO_LOCAL_DATE),
            LocalTime.parse(time, DateTimeFormatter.ofPattern("HH:mm")),
        )
        return ZonedDateTime.of(local, ROME).toInstant().truncatedTo(java.time.temporal.ChronoUnit.SECONDS).toString()
    }

    /** Millisecondi epoch da valore CSV (data secca o ISO), null se non valido. */
    fun parseCsvDateMillis(value: String): Long? {
        val raw = value.trim()
        if (raw.isEmpty()) return null
        if (DATE_RE.matches(raw)) {
            if (!isValidDateInput(raw)) return null
            return LocalDate.parse(raw, DateTimeFormatter.ISO_LOCAL_DATE)
                .atStartOfDay(ZoneId.of("UTC"))
                .toInstant()
                .toEpochMilli()
        }
        return try {
            if (raw.endsWith("Z") || Regex("""[+-]\d{2}:\d{2}$""").containsMatchIn(raw)) {
                OffsetDateTime.parse(raw, DateTimeFormatter.ISO_OFFSET_DATE_TIME).toInstant().toEpochMilli()
            } else {
                val local = LocalDateTime.parse(raw, DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                ZonedDateTime.of(local, ROME).toInstant().toEpochMilli()
            }
        } catch (_: Exception) {
            null
        }
    }

    /** Riga leggibile: "ven 24 dic 2026 · 12:30–17:00". */
    fun formatEventWhenIt(inizio: String, fine: String, allDay: Boolean): String {
        if (inizio.isEmpty()) return ""
        if (!isValidDateInput(inizio.take(10))) return inizio
        val startIsDateOnly = !inizio.contains('T')
        val startTs = if (startIsDateOnly) {
            parseCsvDateMillis("${inizio.take(10)}T12:00:00Z")
        } else {
            parseCsvDateMillis(inizio)
        }
        if (startTs == null) return inizio

        fun fmtDay(iso: String): String {
            val ts = if (iso.contains('T')) parseCsvDateMillis(iso) else parseCsvDateMillis("${iso.take(10)}T12:00:00Z")
            if (ts == null) return iso
            return Instant.ofEpochMilli(ts).atZone(ROME).toLocalDate().format(dayFmt)
        }

        if (allDay || startIsDateOnly) {
            val startDay = fmtDay(inizio.take(10))
            if (fine.isNotEmpty() && isValidDateInput(fine.take(10))) {
                val last = addDaysIso(fine.take(10), -1)
                if (last > inizio.take(10)) return "$startDay → ${fmtDay(last)}"
            }
            return "$startDay · tutto il giorno"
        }

        val startZ = Instant.ofEpochMilli(startTs).atZone(ROME)
        val base = "${startZ.toLocalDate().format(dayFmt)} · ${startZ.toLocalTime().format(timeFmt)}"
        if (fine.isEmpty()) return base

        val endTs = if (fine.contains('T')) parseCsvDateMillis(fine) else parseCsvDateMillis("${fine.take(10)}T23:59:00Z")
        if (endTs == null || endTs <= startTs) return base
        val endZ = Instant.ofEpochMilli(endTs).atZone(ROME)
        val startDate = startZ.toLocalDate()
        val endDate = endZ.toLocalDate()
        return if (fine.contains('T') && endDate == startDate) {
            "$base–${endZ.toLocalTime().format(timeFmt)}"
        } else {
            "$base → ${endDate.format(dayFmt)} ${endZ.toLocalTime().format(timeFmt)}"
        }
    }

    /** ISO del changelog -> valore per input datetime locale italiano (AAAA-MM-GGTHH:MM). */
    fun changelogDateInput(iso: String): String {
        val raw = iso.trim()
        if (raw.isEmpty()) return ""
        return try {
            val instant = if (raw.endsWith("Z") || Regex("""[+-]\d{2}:\d{2}$""").containsMatchIn(raw)) {
                OffsetDateTime.parse(raw, DateTimeFormatter.ISO_OFFSET_DATE_TIME).toInstant()
            } else {
                LocalDateTime.parse(raw, DateTimeFormatter.ISO_LOCAL_DATE_TIME).atZone(ROME).toInstant()
            }
            val z = instant.atZone(ROME)
            "${z.toLocalDate()}T${z.toLocalTime().format(DateTimeFormatter.ofPattern("HH:mm"))}"
        } catch (_: Exception) {
            raw.take(16)
        }
    }

    /** Valore input italiano -> ISO UTC del changelog. */
    fun changelogDateFromInput(value: String): String {
        val m = Regex("""^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})""").find(value.trim()) ?: return ""
        val date = m.groupValues[1]
        val time = m.groupValues[2]
        if (!isValidDateInput(date) || !isValidTimeInput(time)) return ""
        return romeInputToIso(date, time).takeIf { it.contains('T') }.orEmpty()
    }

    fun formatChangelogDate(iso: String): String {
        val raw = iso.trim()
        if (raw.isEmpty()) return ""
        return try {
            val instant = OffsetDateTime.parse(raw, DateTimeFormatter.ISO_OFFSET_DATE_TIME).toInstant()
            instant.atZone(ROME).format(DateTimeFormatter.ofPattern("d MMMM yyyy · HH:mm", Locale.ITALIAN))
        } catch (_: Exception) {
            raw
        }
    }
}
