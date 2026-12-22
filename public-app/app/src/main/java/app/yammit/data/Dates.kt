package app.yammit.data

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.time.temporal.ChronoUnit
import java.util.Locale

/** Date e orari degli eventi: date pure per tutto-il-giorno, ISO con fuso per gli orari. */
object EventDates {
    val ROME: ZoneId = ZoneId.of("Europe/Rome")
    private val DATE_ONLY = Regex("""^\d{4}-\d{2}-\d{2}$""")

    fun localeOf(lang: String): Locale = when (lang) {
        "en" -> Locale.UK
        "es" -> Locale("es", "ES")
        "pt" -> Locale("pt", "PT")
        else -> Locale.ITALIAN
    }

    fun parseLocalDate(value: String): LocalDate = LocalDate.parse(value.take(10))

    fun startInstant(event: Event): Instant {
        if (event.allDay || DATE_ONLY.matches(event.start)) {
            return parseLocalDate(event.start).atStartOfDay(ROME).toInstant()
        }
        return parseInstant(event.start)
    }

    fun endExclusiveInstant(event: Event): Instant {
        val start = startInstant(event)
        val raw = event.end.ifBlank { event.start }
        // Gli eventi tutto il giorno hanno fine esclusiva. Se il dato arriva
        // con start == end (o fine incompleta), vale un solo giorno.
        val end = if (event.allDay || DATE_ONLY.matches(raw)) {
            val startDay = parseLocalDate(event.start)
            val rawEnd = try {
                parseLocalDate(raw)
            } catch (_: Exception) {
                startDay
            }
            val exclusive = if (rawEnd.isAfter(startDay)) rawEnd else startDay.plusDays(1)
            exclusive.atStartOfDay(ROME).toInstant()
        } else {
            try {
                val parsed = parseInstant(raw)
                // Se un evento con orario ha fine mancante o uguale all'inizio (es. pranzo ore 12:30),
                // lascia una finestra minima di 3 ore così non scompare un secondo dopo l'apertura.
                if (!parsed.isAfter(start)) start.plusSeconds(3L * 3600L) else parsed
            } catch (_: Exception) {
                start.plusSeconds(3L * 3600L)
            }
        }
        return if (end.isBefore(start)) start else end
    }

    fun parseInstant(value: String): Instant {
        return try {
            OffsetDateTime.parse(value).toInstant()
        } catch (_: Exception) {
            try {
                Instant.parse(value)
            } catch (_: Exception) {
                try {
                    LocalDateTime.parse(value).atZone(ROME).toInstant()
                } catch (_: Exception) {
                    parseLocalDate(value).atStartOfDay(ROME).toInstant()
                }
            }
        }
    }

    fun startDate(event: Event): LocalDate = startInstant(event).atZone(ROME).toLocalDate()

    fun endInclusiveDate(event: Event): LocalDate {
        if (event.allDay || !event.start.contains('T')) {
            val exclusive = parseLocalDate(event.end.ifBlank { event.start })
            val inclusive = exclusive.minusDays(1)
            return if (inclusive.isBefore(startDate(event))) startDate(event) else inclusive
        }
        val end = endExclusiveInstant(event).atZone(ROME)
        val start = startDate(event)
        val candidate = if (end.hour < 6) end.toLocalDate().minusDays(1) else end.toLocalDate()
        return if (candidate.isBefore(start)) start else candidate
    }

    fun isOver(event: Event, now: Instant = Instant.now()): Boolean =
        !endExclusiveInstant(event).isAfter(now)

    fun isOngoing(event: Event, now: Instant = Instant.now()): Boolean =
        !startInstant(event).isAfter(now) && endExclusiveInstant(event).isAfter(now)

    fun isMultiDay(event: Event): Boolean = endInclusiveDate(event).isAfter(startDate(event))

    fun startOfDay(date: LocalDate): Instant = date.atStartOfDay(ROME).toInstant()

    fun todayInRome(): LocalDate = LocalDate.now(ROME)

    fun weekendWindow(today: LocalDate = todayInRome()): Pair<LocalDate, LocalDate> {
        val dow = today.dayOfWeek
        val toSat = when (dow) {
            DayOfWeek.SUNDAY -> -1L
            DayOfWeek.SATURDAY -> 0L
            else -> 6L - dow.value
        }
        val sat = today.plusDays(toSat)
        return sat to sat.plusDays(1)
    }

    /** Versione veloce su istanti e date già calcolati (zero parsing ISO). */
    fun inTimeRangeFast(
        startInstant: Instant,
        endExclusiveInstant: Instant,
        startDay: LocalDate,
        endDay: LocalDate,
        range: TimeRange,
        from: LocalDate?,
        to: LocalDate?,
        now: Instant,
        today: LocalDate,
        eveningStart: Instant,
        nightEnd: Instant,
        tomorrow: LocalDate,
        weekendSat: LocalDate,
        weekendSun: LocalDate,
        nextWeekLimit: LocalDate,
    ): Boolean {
        if (!endExclusiveInstant.isAfter(now)) return false
        return when (range) {
            TimeRange.UPCOMING -> true
            TimeRange.TODAY -> !startDay.isAfter(today) && !endDay.isBefore(today)
            TimeRange.TONIGHT -> startInstant.isBefore(nightEnd) && endExclusiveInstant.isAfter(eveningStart)
            TimeRange.TOMORROW -> !startDay.isAfter(tomorrow) && !endDay.isBefore(tomorrow)
            TimeRange.WEEKEND -> !endDay.isBefore(weekendSat) && !startDay.isAfter(weekendSun)
            TimeRange.NEXT_WEEK -> !startDay.isAfter(nextWeekLimit)
            TimeRange.CUSTOM -> {
                if (from != null && endDay.isBefore(from)) return false
                if (to != null && startDay.isAfter(to)) return false
                true
            }
        }
    }

    /** Finestra del filtro data, stessa semantica del sito: sovrapposizione. */
    fun inTimeRange(event: Event, range: TimeRange, from: LocalDate?, to: LocalDate?, now: Instant = Instant.now()): Boolean {
        if (isOver(event, now)) return false
        val startDay = startDate(event)
        val endDay = endInclusiveDate(event)
        return when (range) {
            TimeRange.UPCOMING -> true
            TimeRange.TODAY -> isToday(event, now.atZone(ROME).toLocalDate())
            TimeRange.TONIGHT -> {
                val today = now.atZone(ROME).toLocalDate()
                val eveningStart = today.atTime(LocalTime.of(18, 0)).atZone(ROME).toInstant()
                val nightEnd = today.plusDays(1).atTime(LocalTime.of(6, 0)).atZone(ROME).toInstant()
                startInstant(event).isBefore(nightEnd) && endExclusiveInstant(event).isAfter(eveningStart)
            }
            TimeRange.TOMORROW -> isTomorrow(event, now.atZone(ROME).toLocalDate())
            TimeRange.WEEKEND -> {
                val (sat, sun) = weekendWindow(now.atZone(ROME).toLocalDate())
                !endDay.isBefore(sat) && !startDay.isAfter(sun)
            }
            TimeRange.NEXT_WEEK -> {
                val limit = now.atZone(ROME).toLocalDate().plusDays(7)
                !startDay.isAfter(limit)
            }
            TimeRange.CUSTOM -> {
                if (from != null && endDay.isBefore(from)) return false
                if (to != null && startDay.isAfter(to)) return false
                true
            }
        }
    }

    fun occursOn(event: Event, day: LocalDate): Boolean =
        !startDate(event).isAfter(day) && !endInclusiveDate(event).isBefore(day)

    fun isToday(event: Event, today: LocalDate = todayInRome()): Boolean =
        occursOn(event, today)

    fun isTomorrow(event: Event, today: LocalDate = todayInRome()): Boolean {
        val t = today.plusDays(1)
        return !startDate(event).isAfter(t) && !endInclusiveDate(event).isBefore(t)
    }

    fun daysUntil(event: Event, today: LocalDate = todayInRome()): Long =
        ChronoUnit.DAYS.between(today, startDate(event))

    private fun fmtDayMonth(date: LocalDate, locale: Locale, withYear: Boolean = false): String {
        val pattern = if (withYear) "d MMMM yyyy" else "d MMM"
        return DateTimeFormatter.ofPattern(pattern, locale).format(date)
    }

    fun shortRange(event: Event, lang: String): String {
        val locale = localeOf(lang)
        val from = startDate(event)
        val to = endInclusiveDate(event)
        val timed = event.timed
        val timePart = if (timed) {
            " · " + DateTimeFormatter.ofPattern("HH:mm", locale).format(startInstant(event).atZone(ROME))
        } else ""
        if (from == to) return fmtDayMonth(from, locale) + timePart
        val sameMonth = from.month == to.month && from.year == to.year
        return if (sameMonth) {
            "${from.dayOfMonth}–${fmtDayMonth(to, locale)}$timePart"
        } else {
            "${fmtDayMonth(from, locale)} – ${fmtDayMonth(to, locale)}$timePart"
        }
    }

    fun fullRange(event: Event, lang: String): String {
        val locale = localeOf(lang)
        val from = startDate(event)
        val to = endInclusiveDate(event)
        val dowFmt = DateTimeFormatter.ofPattern("EEEE d MMMM", locale)
        val fullFmt = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", locale)
        fun cap(s: String) = s.replaceFirstChar { if (it.isLowerCase()) it.titlecase(locale) else it.toString() }
        if (from == to) {
            val day = cap(fullFmt.format(from))
            if (!event.timed) return day
            val time = DateTimeFormatter.ofPattern("HH:mm", locale).format(startInstant(event).atZone(ROME))
            val end = endExclusiveInstant(event).atZone(ROME)
            val showEnd = end.toLocalDate() == from && end.toLocalTime() != LocalTime.MIDNIGHT &&
                event.end.contains('T') && end.toInstant().isAfter(startInstant(event))
            val endText = if (showEnd && end.hour >= 6) "–" + DateTimeFormatter.ofPattern("HH:mm", locale).format(end) else ""
            return "$day · $time$endText"
        }
        if (event.timed) {
            val start = cap(dowFmt.format(from)) + " " +
                DateTimeFormatter.ofPattern("HH:mm", locale).format(startInstant(event).atZone(ROME))
            val end = cap(dowFmt.format(to))
            return "$start → $end"
        }
        return if (from.month == to.month && from.year == to.year) {
            cap(dowFmt.format(from)) + " – " + cap(fullFmt.format(to))
        } else {
            cap(dowFmt.format(from)) + " – " + cap(fullFmt.format(to))
        }
    }

    fun dateLabel(event: Event, lang: String): String = fullRange(event, lang)

    fun timeLabel(event: Event): String? {
        if (!event.timed) return null
        return DateTimeFormatter.ofPattern("HH:mm").format(startInstant(event).atZone(ROME))
    }

    fun monthKey(event: Event): String = startDate(event).let { "%04d-%02d".format(it.year, it.monthValue) }

    fun formatDay(date: LocalDate, lang: String): String {
        val locale = localeOf(lang)
        val fmt = DateTimeFormatter.ofPattern("d MMMM yyyy", locale)
        return fmt.format(date).replaceFirstChar { if (it.isLowerCase()) it.titlecase(locale) else it.toString() }
    }

    fun formatDateTime(iso: String, lang: String): String {
        return try {
            val zdt = parseInstant(iso).atZone(ROME)
            val locale = localeOf(lang)
            DateTimeFormatter.ofPattern("d MMMM yyyy · HH:mm", locale).format(zdt)
        } catch (_: Exception) {
            iso
        }
    }

    /** Giorno della settimana breve, per eventuali raggruppamenti. */
    fun weekdayShort(date: LocalDate): String =
        date.dayOfWeek.getDisplayName(TextStyle.SHORT, Locale.ITALIAN)
}
