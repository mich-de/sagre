package app.yammit.data

import java.time.LocalDate

enum class TimeRange { UPCOMING, TODAY, TONIGHT, TOMORROW, WEEKEND, NEXT_WEEK, CUSTOM }

enum class SortKey { NEXT, RECENT, ALPHA }

const val PAGE_SIZE = 24

/** Tasti rapidi per i brunch delle due vigilie: categoria brunch più il
 *  giorno esatto, senza cambiare le categorie del cartellone. */
data class BrunchVigiliaShortcut(
    val key: String,
    val labelKey: String,
    val date: LocalDate,
    val count: Int,
)

object BrunchVigilie {
    const val CATEGORY_KEY = "brunch-natalizi"

    data class Recurrence(val key: String, val labelKey: String, val month: Int, val day: Int)

    val RECURRENCES: List<Recurrence> = listOf(
        Recurrence("vigilia-natale", "brunch_vigilia_natale", 12, 24),
        Recurrence("vigilia-capodanno", "brunch_vigilia_capodanno", 12, 31),
    )

    /** Prossima ricorrenza (oggi compreso), così il tasto non scade. */
    fun nextDate(today: LocalDate, month: Int, day: Int): LocalDate {
        val current = LocalDate.of(today.year, month, day)
        return if (current.isBefore(today)) current.plusYears(1) else current
    }

    /** Periodo natalizio (1 dicembre - 6 gennaio): fuori da qui i tasti non compaiono. */
    fun isPeriod(today: LocalDate): Boolean =
        today.monthValue == 12 || (today.monthValue == 1 && today.dayOfMonth <= 6)
}
