package app.yammit

import android.app.Application
import android.content.Context
import android.util.Log
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.yammit.data.AppPrefs
import app.yammit.data.AppUpdateInfo
import app.yammit.data.BrunchVigiliaShortcut
import app.yammit.data.BrunchVigilie
import app.yammit.data.Categorize
import app.yammit.data.ChangelogEntry
import app.yammit.data.DonateLinks
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.EventTranslation
import app.yammit.data.PAGE_SIZE
import app.yammit.data.Places
import app.yammit.data.PublicApi
import app.yammit.data.PublicUpdateChecker
import app.yammit.data.SortKey
import app.yammit.data.SourceTranslation
import app.yammit.data.TimeRange
import app.yammit.data.UiStrings
import app.yammit.data.WeatherApi
import app.yammit.data.NowWeatherSpot
import app.yammit.notifications.EventCheckWorker
import app.yammit.notifications.EventNotifier
import app.yammit.notifications.NewEventsChecker
import app.yammit.notifications.ReminderOption
import app.yammit.notifications.ReminderScheduler
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.Collator
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime

enum class MainTab { EVENTS, POSTERS, FAVORITES, NEWS, SETTINGS }

/** Evento pre-indicizzato una sola volta fuori dal thread UI:
 *  date già parsate, categoria già calcolata e testo già normalizzato per
 *  rendere la ricerca istantanea (< 1 ms per tasto digitato). */
data class IndexedEvent(
    val event: Event,
    val display: Event,
    val categoryKey: String,
    val startInstant: Instant,
    val endExclusiveInstant: Instant,
    val startDate: LocalDate,
    val endInclusiveDate: LocalDate,
    val ownPlaceNorm: String?,
    val fullLocationNorm: String,
    val searchBlob: String,
)

private val TOMBOLA_QUERY_RE = Regex("^tombol(?:a|ata|ate|e)$")
private val TOMBOLA_BLOB_RE = Regex("\\btombol(?:a|ata|ate|e|on[ei]|in[aeio])\\b")

private fun buildSearchIndex(
    rawEvents: List<Event>,
    lang: String,
    translations: Map<String, EventTranslation>,
    now: Instant,
): List<IndexedEvent> {
    val out = ArrayList<IndexedEvent>(rawEvents.size)
    for (event in rawEvents) {
        val startInst = EventDates.startInstant(event)
        val endExcl = EventDates.endExclusiveInstant(event)
        if (!endExcl.isAfter(now)) continue
        val startDay = startInst.atZone(EventDates.ROME).toLocalDate()
        val endDay = EventDates.endInclusiveDate(event)
        val cat = Categorize.of(event.title, event.description)
        val tr = if (lang == "it") null else translations[event.key]
        val display = if (tr == null) {
            event
        } else {
            event.copy(
                title = tr.title.takeIf { it.isNotBlank() } ?: event.title,
                description = tr.description.takeIf { it.isNotBlank() } ?: event.description,
                location = tr.location.takeIf { it.isNotBlank() } ?: event.location,
            )
        }
        val catLabel = Categorize.label(lang, cat.key)
        val ownNorm = Places.placeOf(event.location)?.let { Places.normalize(it) }
        val fullNorm = Places.normalize(event.location)
        val blobSource = if (display === event) {
            "${event.title} ${event.location} ${event.description} $catLabel ${event.id}"
        } else {
            "${display.title} ${display.location} ${display.description} $catLabel " +
                "${event.title} ${event.location} ${event.description} ${event.id}"
        }
        out += IndexedEvent(
            event = event,
            display = display,
            categoryKey = cat.key,
            startInstant = startInst,
            endExclusiveInstant = endExcl,
            startDate = startDay,
            endInclusiveDate = endDay,
            ownPlaceNorm = ownNorm,
            fullLocationNorm = fullNorm,
            searchBlob = Places.normalize(blobSource),
        )
    }
    return out
}

private fun matchesTokens(blob: String, tokens: List<String>): Boolean {
    if (tokens.isEmpty()) return true
    for (tok in tokens) {
        if (blob.contains(tok)) continue
        if (TOMBOLA_QUERY_RE.matches(tok) && TOMBOLA_BLOB_RE.containsMatchIn(blob)) continue
        return false
    }
    return true
}

class PublicViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext: Context = application.applicationContext
    private val prefs = AppPrefs(appContext)

    var lang by mutableStateOf(prefs.language)
        private set
    var tab by mutableStateOf(MainTab.EVENTS)
        private set
    var selectedKey by mutableStateOf<String?>(null)
        private set
    /** Elenco da cui è stata aperta la scheda: swipe/Prima/Dopo scorrono questo. */
    private var detailNavigationKeys by mutableStateOf<List<String>>(emptyList())
    var discoverOpen by mutableStateOf(false)
        private set
    var discoverSeed by mutableStateOf(0)
        private set
    var weatherOpen by mutableStateOf(false)
        private set
    var weatherSpots by mutableStateOf<List<NowWeatherSpot>>(emptyList())
        private set
    var weatherLoading by mutableStateOf(false)
        private set
    var weatherError by mutableStateOf(false)
        private set
    private var weatherJob: Job? = null

    var events by mutableStateOf<List<Event>>(emptyList())
        private set
    var indexedVisible by mutableStateOf<List<IndexedEvent>>(emptyList())
        private set
    var loading by mutableStateOf(true)
        private set
    var refreshing by mutableStateOf(false)
        private set
    var loadError by mutableStateOf(false)
        private set
    var translations by mutableStateOf<Map<String, EventTranslation>>(emptyMap())
        private set
    private var translationsJob: Job? = null
    private var eventsJob: Job? = null
    private var indexJob: Job? = null
    private var lastEventsFetchedAt = 0L

    var query by mutableStateOf("")
        private set
    var range by mutableStateOf(TimeRange.UPCOMING)
        private set
    var fromDate by mutableStateOf<LocalDate?>(null)
        private set
    var toDate by mutableStateOf<LocalDate?>(null)
        private set
    var categoryKey by mutableStateOf<String?>(null)
        private set
    var place by mutableStateOf("")
        private set
    var sort by mutableStateOf(SortKey.NEXT)
        private set
    var page by mutableStateOf(0)
        private set

    var favorites by mutableStateOf(prefs.favorites)
        private set
    var reminderFlags by mutableStateOf(prefs.reminderFlags())
        private set
    var newEventsEnabled by mutableStateOf(prefs.newEventsEnabled)
        private set
    var notificationsAllowed by mutableStateOf(EventNotifier.canNotify(appContext))
        private set
    var notificationsPermissionGranted by mutableStateOf(EventNotifier.permissionGranted(appContext))
        private set
    var exactAlarmAllowed by mutableStateOf(ReminderScheduler.hasExactAlarmAccess(appContext))
        private set

    var changelog by mutableStateOf<List<ChangelogEntry>?>(null)
        private set
    var changelogLoading by mutableStateOf(false)
        private set
    var changelogError by mutableStateOf(false)
        private set
    private var changelogJob: Job? = null

    var updateInfo by mutableStateOf<AppUpdateInfo?>(null)
        private set
    var updateDownloading by mutableStateOf(false)
        private set
    var updateProgress by mutableStateOf(0)
        private set
    var updateError by mutableStateOf<String?>(null)
        private set
    private var updateApk: File? = null
    private var updateCheckedAt = 0L

    var donateLinks by mutableStateOf(DonateLinks())
        private set
    private var donateJob: Job? = null

    init {
        loadEvents()
        loadDonateLinks()
        loadWeather()
    }

    fun loadWeather(force: Boolean = false) {
        if (weatherJob?.isActive == true && !force) return
        weatherJob?.cancel()
        weatherLoading = true
        weatherError = false
        weatherJob = viewModelScope.launch {
            try {
                val spots = WeatherApi.fetchNow(force)
                if (spots.isNotEmpty()) {
                    weatherSpots = spots
                    weatherError = false
                } else if (weatherSpots.isEmpty()) {
                    weatherError = true
                }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                if (weatherSpots.isEmpty()) weatherError = true
            } finally {
                weatherLoading = false
            }
        }
    }

    fun openWeather() {
        weatherOpen = true
        if (weatherSpots.isEmpty()) loadWeather(force = true)
    }

    fun closeWeather() {
        weatherOpen = false
    }

    fun openPlaceFromWeather(targetPlace: String) {
        weatherOpen = false
        selectedKey = null
        tab = MainTab.EVENTS
        place = targetPlace
        page = 0
    }

    fun loadDonateLinks() {
        if (donateJob?.isActive == true) return
        donateJob = viewModelScope.launch {
            donateLinks = PublicApi.fetchDonateLinks()
        }
    }

    // ------------------------------------------------------------- ciclo app --

    fun onAppStart() {
        refreshPermissions()
        ReminderScheduler.rescheduleAll(appContext)
        refreshLocalState()
        if (newEventsEnabled) EventCheckWorker.schedule(appContext) else EventCheckWorker.cancel(appContext)
        checkUpdate()
        loadDonateLinks()
    }

    fun onResume() {
        refreshPermissions()
        ReminderScheduler.rescheduleAll(appContext)
        refreshLocalState()
        checkUpdate()
        // Se l'app resta aperta in background per più di 5 minuti, aggiorna in silenzio
        // gli eventi così quelli nuovi (es. aggiunti in giornata) compaiono subito in ricerca.
        val elapsed = System.currentTimeMillis() - lastEventsFetchedAt
        if (events.isNotEmpty() && elapsed > 300_000L) {
            loadEvents(isRefresh = false, silent = true)
        }
    }

    fun refreshLocalState() {
        favorites = prefs.favorites
        reminderFlags = prefs.reminderFlags()
        newEventsEnabled = prefs.newEventsEnabled
    }

    fun refreshPermissions() {
        val wasAllowed = notificationsAllowed
        notificationsAllowed = EventNotifier.canNotify(appContext)
        notificationsPermissionGranted = EventNotifier.permissionGranted(appContext)
        exactAlarmAllowed = ReminderScheduler.hasExactAlarmAccess(appContext)
        if (!wasAllowed && notificationsAllowed && newEventsEnabled) {
            EventCheckWorker.enqueueNow(appContext)
        }
    }

    fun shouldAskNotificationPermission(): Boolean =
        android.os.Build.VERSION.SDK_INT >= 33 &&
            !prefs.askedNotifications &&
            !EventNotifier.permissionGranted(appContext)

    fun markNotificationPromptShown() {
        prefs.askedNotifications = true
    }

    fun onNotificationPermissionResult(granted: Boolean) {
        refreshPermissions()
        if (granted && newEventsEnabled) EventCheckWorker.enqueueNow(appContext)
    }

    // --------------------------------------------------------------- eventi --

    fun loadEvents(isRefresh: Boolean = false, silent: Boolean = false) {
        if (eventsJob?.isActive == true) return
        if (!silent) loadError = false
        if (events.isEmpty() && !silent) loading = true else if (isRefresh && !silent) refreshing = true
        eventsJob = viewModelScope.launch {
            try {
                val fetched = PublicApi.fetchEvents()
                val activeLang = lang
                val currentTr = if (activeLang == "it") emptyMap() else translations
                val builtIndex = withContext(Dispatchers.Default) {
                    buildSearchIndex(fetched, activeLang, currentTr, Instant.now())
                }
                events = fetched
                indexedVisible = builtIndex
                lastEventsFetchedAt = System.currentTimeMillis()
                loadError = false
                if (activeLang != "it") loadTranslations() else translations = emptyMap()
                viewModelScope.launch(Dispatchers.IO) {
                    try {
                        NewEventsChecker.check(appContext, fetched)
                    } catch (e: CancellationException) {
                        throw e
                    } catch (e: Exception) {
                        Log.w("YammitPublic", "controllo nuovi eventi fallito: ${e.javaClass.simpleName}")
                    }
                }
                refreshLocalState()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (!silent) loadError = true
            } finally {
                loading = false
                refreshing = false
            }
        }
    }

    private fun rebuildIndexAsync() {
        val snapshot = events
        val activeLang = lang
        val tr = translations
        indexJob?.cancel()
        indexJob = viewModelScope.launch {
            val built = withContext(Dispatchers.Default) {
                buildSearchIndex(snapshot, activeLang, tr, Instant.now())
            }
            if (events === snapshot && lang == activeLang && translations === tr) {
                indexedVisible = built
            }
        }
    }

    fun refresh() {
        loadEvents(isRefresh = true)
    }

    private fun loadTranslations() {
        val targetLang = lang
        if (targetLang == "it") {
            translations = emptyMap()
            return
        }
        val snapshot = events
        translationsJob?.cancel()
        translationsJob = viewModelScope.launch {
            try {
                val months = PublicApi.monthsFor(snapshot)
                val files = coroutineScope {
                    months.map { month ->
                        async { month to PublicApi.fetchTranslationMonth(targetLang, month) }
                    }.awaitAll()
                }
                if (lang != targetLang) return@launch
                val byKey = HashMap<String, SourceTranslation>()
                for ((_, file) in files) {
                    val entries = file?.optJSONObject("events") ?: continue
                    val keys = entries.keys()
                    while (keys.hasNext()) {
                        val key = keys.next()
                        val obj = entries.optJSONObject(key) ?: continue
                        val tr = obj.optJSONObject("translation") ?: continue
                        byKey[key] = SourceTranslation(
                            sourceHash = obj.optString("sourceHash", ""),
                            translation = EventTranslation(
                                title = tr.optString("title", ""),
                                description = tr.optString("description", ""),
                                location = tr.optString("location", ""),
                            ),
                        )
                    }
                }
                val validated = HashMap<String, EventTranslation>()
                for (event in snapshot) {
                    val entry = byKey[event.key] ?: continue
                    if (entry.sourceHash != PublicApi.sourceHash(event)) continue
                    validated[event.key] = EventTranslation(
                        title = entry.translation.title.takeIf { it.isNotBlank() } ?: event.title,
                        description = entry.translation.description.takeIf { it.isNotBlank() } ?: event.description,
                        location = entry.translation.location.takeIf { it.isNotBlank() } ?: event.location,
                    )
                }
                if (lang == targetLang) {
                    translations = validated
                    indexedVisible = withContext(Dispatchers.Default) {
                        buildSearchIndex(snapshot, targetLang, validated, Instant.now())
                    }
                }
                Log.i("YammitPublic", "traduzioni $targetLang: ${validated.size}/${snapshot.size} eventi")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w("YammitPublic", "traduzioni $targetLang fallite: ${e.javaClass.simpleName}")
            }
        }
    }

    fun setLanguage(next: String) {
        if (next !in UiStrings.LANGS || next == lang) return
        lang = next
        prefs.language = next
        page = 0
        translations = emptyMap()
        EventNotifier.ensureChannels(appContext, next)
        if (next != "it" && events.isNotEmpty()) loadTranslations() else if (events.isNotEmpty()) rebuildIndexAsync()
    }

    fun titleOf(event: Event): String =
        if (lang == "it") event.title else translations[event.key]?.title?.takeIf { it.isNotBlank() } ?: event.title

    fun descriptionOf(event: Event): String =
        if (lang == "it") event.description else translations[event.key]?.description?.takeIf { it.isNotBlank() } ?: event.description

    fun locationOf(event: Event): String =
        if (lang == "it") event.location else translations[event.key]?.location?.takeIf { it.isNotBlank() } ?: event.location

    fun displayEvent(event: Event): Event {
        if (lang == "it") return event
        val tr = translations[event.key] ?: return event
        return event.copy(
            title = tr.title.takeIf { it.isNotBlank() } ?: event.title,
            description = tr.description.takeIf { it.isNotBlank() } ?: event.description,
            location = tr.location.takeIf { it.isNotBlank() } ?: event.location,
        )
    }

    // --------------------------------------------------------------- filtri --

    val activeFilterCount: Int
        get() {
            var n = 0
            if (range != TimeRange.UPCOMING) n++
            if (range == TimeRange.CUSTOM) {
                if (fromDate != null) n++
                if (toDate != null) n++
            }
            if (categoryKey != null) n++
            if (place.isNotBlank()) n++
            if (sort != SortKey.NEXT) n++
            return n
        }

    fun updateQuery(value: String) {
        query = value
        page = 0
    }

    fun updateRange(value: TimeRange) {
        range = value
        if (value != TimeRange.CUSTOM) {
            fromDate = null
            toDate = null
        }
        page = 0
    }

    fun updateFromDate(value: LocalDate?) {
        fromDate = value
        page = 0
    }

    fun updateToDate(value: LocalDate?) {
        toDate = value
        page = 0
    }

    fun setCategory(key: String?) {
        categoryKey = key
        page = 0
    }

    fun isBrunchVigiliaActive(date: LocalDate): Boolean =
        categoryKey == BrunchVigilie.CATEGORY_KEY &&
            range == TimeRange.CUSTOM &&
            fromDate == date &&
            toDate == date

    fun toggleBrunchVigilia(date: LocalDate) {
        if (isBrunchVigiliaActive(date)) {
            categoryKey = null
            range = TimeRange.UPCOMING
            fromDate = null
            toDate = null
        } else {
            categoryKey = BrunchVigilie.CATEGORY_KEY
            range = TimeRange.CUSTOM
            fromDate = date
            toDate = date
        }
        page = 0
    }

    fun updatePlace(value: String) {
        place = value
        page = 0
    }

    fun updateSort(value: SortKey) {
        sort = value
        page = 0
    }

    fun clearFilters() {
        query = ""
        range = TimeRange.UPCOMING
        fromDate = null
        toDate = null
        categoryKey = null
        place = ""
        sort = SortKey.NEXT
        page = 0
    }

    /** Mantiene la parola cercata ma toglie data, zona e categoria (es. "Mostra tutti i risultati per zeppolotto"). */
    fun clearNonQueryFilters() {
        range = TimeRange.UPCOMING
        fromDate = null
        toDate = null
        categoryKey = null
        place = ""
        page = 0
    }

    fun goToPage(value: Int) {
        page = value.coerceIn(0, pageCount - 1)
    }

    val visibleEvents: List<Event> by derivedStateOf {
        indexedVisible.map { it.event }
    }

    /** Tasti brunch delle vigilie: compaiono solo nel periodo natalizio (1 dicembre - 6 gennaio)
     *  e solo se quel giorno ha davvero eventi. */
    val brunchVigilie: List<BrunchVigiliaShortcut> by derivedStateOf {
        val today = EventDates.todayInRome()
        if (!BrunchVigilie.isPeriod(today)) return@derivedStateOf emptyList()
        BrunchVigilie.RECURRENCES.mapNotNull { recurrence ->
            val date = BrunchVigilie.nextDate(today, recurrence.month, recurrence.day)
            val count = indexedVisible.count { item ->
                item.categoryKey == BrunchVigilie.CATEGORY_KEY &&
                    !item.startDate.isAfter(date) &&
                    !item.endInclusiveDate.isBefore(date)
            }
            if (count > 0) {
                BrunchVigiliaShortcut(recurrence.key, recurrence.labelKey, date, count)
            } else {
                null
            }
        }
    }

    val activePlaces: List<String> by derivedStateOf {
        Places.collectPlaces(visibleEvents)
    }

    private val queryTokens: List<String> by derivedStateOf {
        Places.normalize(query).split(' ').filter { it.isNotBlank() }
    }

    /** Quanti eventi futuri corrispondono alla sola ricerca testuale, ignorando data/zona/categoria. */
    val queryOnlyMatchCount: Int by derivedStateOf {
        val tokens = queryTokens
        if (tokens.isEmpty()) return@derivedStateOf indexedVisible.size
        var n = 0
        for (item in indexedVisible) {
            if (matchesTokens(item.searchBlob, tokens)) n++
        }
        n
    }

    private val contentFilteredIndexed: List<IndexedEvent> by derivedStateOf {
        val tokens = queryTokens
        val catFilter = categoryKey
        if (tokens.isEmpty() && catFilter == null) return@derivedStateOf indexedVisible
        val out = ArrayList<IndexedEvent>(indexedVisible.size)
        for (item in indexedVisible) {
            if (catFilter != null && item.categoryKey != catFilter) continue
            if (!matchesTokens(item.searchBlob, tokens)) continue
            out += item
        }
        out
    }

    private val timeBaseIndexed: List<IndexedEvent> by derivedStateOf {
        val base = contentFilteredIndexed
        val placeKey = Places.normalize(place)
        if (placeKey.isEmpty()) return@derivedStateOf base
        base.filter { Places.inPlaceNormalized(it.ownPlaceNorm, it.fullLocationNorm, placeKey) }
    }

    private val placeBaseIndexed: List<IndexedEvent> by derivedStateOf {
        val base = contentFilteredIndexed
        if (range == TimeRange.UPCOMING) return@derivedStateOf base
        val now = Instant.now()
        val today = now.atZone(EventDates.ROME).toLocalDate()
        val eveningStart = today.atTime(LocalTime.of(18, 0)).atZone(EventDates.ROME).toInstant()
        val nightEnd = today.plusDays(1).atTime(LocalTime.of(6, 0)).atZone(EventDates.ROME).toInstant()
        val tomorrow = today.plusDays(1)
        val (sat, sun) = EventDates.weekendWindow(today)
        val nextWeekLimit = today.plusDays(7)
        base.filter { item ->
            EventDates.inTimeRangeFast(
                startInstant = item.startInstant,
                endExclusiveInstant = item.endExclusiveInstant,
                startDay = item.startDate,
                endDay = item.endInclusiveDate,
                range = range,
                from = fromDate,
                to = toDate,
                now = now,
                today = today,
                eveningStart = eveningStart,
                nightEnd = nightEnd,
                tomorrow = tomorrow,
                weekendSat = sat,
                weekendSun = sun,
                nextWeekLimit = nextWeekLimit,
            )
        }
    }

    val todayCount: Int by derivedStateOf {
        val now = Instant.now()
        val today = now.atZone(EventDates.ROME).toLocalDate()
        timeBaseIndexed.count { it.endExclusiveInstant.isAfter(now) && !it.startDate.isAfter(today) && !it.endInclusiveDate.isBefore(today) }
    }

    val tonightCount: Int by derivedStateOf {
        val now = Instant.now()
        val today = now.atZone(EventDates.ROME).toLocalDate()
        val eveningStart = today.atTime(LocalTime.of(18, 0)).atZone(EventDates.ROME).toInstant()
        val nightEnd = today.plusDays(1).atTime(LocalTime.of(6, 0)).atZone(EventDates.ROME).toInstant()
        timeBaseIndexed.count { it.endExclusiveInstant.isAfter(now) && it.startInstant.isBefore(nightEnd) && it.endExclusiveInstant.isAfter(eveningStart) }
    }

    val tomorrowCount: Int by derivedStateOf {
        val now = Instant.now()
        val tomorrow = now.atZone(EventDates.ROME).toLocalDate().plusDays(1)
        timeBaseIndexed.count { it.endExclusiveInstant.isAfter(now) && !it.startDate.isAfter(tomorrow) && !it.endInclusiveDate.isBefore(tomorrow) }
    }

    val weekendCount: Int by derivedStateOf {
        val now = Instant.now()
        val (sat, sun) = EventDates.weekendWindow(now.atZone(EventDates.ROME).toLocalDate())
        timeBaseIndexed.count { it.endExclusiveInstant.isAfter(now) && !it.endInclusiveDate.isBefore(sat) && !it.startDate.isAfter(sun) }
    }

    val placeBaseCount: Int by derivedStateOf { placeBaseIndexed.size }

    val quickAreaCounts: List<Pair<String, Int>> by derivedStateOf {
        val base = placeBaseIndexed
        Places.AREAS.map { area ->
            val key = Places.normalize(area.name)
            area.name to base.count { Places.inPlaceNormalized(it.ownPlaceNorm, it.fullLocationNorm, key) }
        }
    }

    val quickTownCounts: List<Pair<String, Int>> by derivedStateOf {
        val base = placeBaseIndexed
        val activeKey = Places.normalize(place)
        val seen = Places.AREAS.map { Places.normalize(it.name) }.toMutableSet()
        val out = ArrayList<Pair<String, Int>>()
        for (town in Places.QUICK_TOWNS) {
            val key = Places.normalize(town)
            val count = base.count { Places.inPlaceNormalized(it.ownPlaceNorm, it.fullLocationNorm, key) }
            if (count > 0 || (activeKey.isNotEmpty() && activeKey == key)) {
                out += town to count
                seen += key
            }
        }
        if (activeKey.isNotEmpty() && activeKey !in seen) {
            out.add(0, place to base.count { Places.inPlaceNormalized(it.ownPlaceNorm, it.fullLocationNorm, activeKey) })
        }
        out
    }

    val hotEvents: List<Event> by derivedStateOf {
        val now = Instant.now()
        val today = now.atZone(EventDates.ROME).toLocalDate()
        val eveningStart = today.atTime(LocalTime.of(18, 0)).atZone(EventDates.ROME).toInstant()
        val nightEnd = today.plusDays(1).atTime(LocalTime.of(6, 0)).atZone(EventDates.ROME).toInstant()
        indexedVisible
            .filter { item ->
                val ongoing = !item.startInstant.isAfter(now) && item.endExclusiveInstant.isAfter(now)
                val isToday = !item.startDate.isAfter(today) && !item.endInclusiveDate.isBefore(today)
                val isTonight = item.startInstant.isBefore(nightEnd) && item.endExclusiveInstant.isAfter(eveningStart)
                ongoing || isToday || isTonight
            }
            .sortedWith(
                compareByDescending<IndexedEvent> {
                    !it.startDate.isAfter(today) && !it.endInclusiveDate.isBefore(today) &&
                        !it.endInclusiveDate.isAfter(it.startDate)
                }.thenBy { it.startInstant },
            )
            .take(8)
            .map { it.event }
    }

    private val filteredIndexedList: List<IndexedEvent> by derivedStateOf {
        val base = timeBaseIndexed
        val now = Instant.now()
        val matched = if (range == TimeRange.UPCOMING) {
            base
        } else {
            val today = now.atZone(EventDates.ROME).toLocalDate()
            val eveningStart = today.atTime(LocalTime.of(18, 0)).atZone(EventDates.ROME).toInstant()
            val nightEnd = today.plusDays(1).atTime(LocalTime.of(6, 0)).atZone(EventDates.ROME).toInstant()
            val tomorrow = today.plusDays(1)
            val (sat, sun) = EventDates.weekendWindow(today)
            val nextWeekLimit = today.plusDays(7)
            base.filter { item ->
                EventDates.inTimeRangeFast(
                    startInstant = item.startInstant,
                    endExclusiveInstant = item.endExclusiveInstant,
                    startDay = item.startDate,
                    endDay = item.endInclusiveDate,
                    range = range,
                    from = fromDate,
                    to = toDate,
                    now = now,
                    today = today,
                    eveningStart = eveningStart,
                    nightEnd = nightEnd,
                    tomorrow = tomorrow,
                    weekendSat = sat,
                    weekendSun = sun,
                    nextWeekLimit = nextWeekLimit,
                )
            }
        }
        sortIndexed(matched, sort, now)
    }

    val filteredEventsList: List<Event> by derivedStateOf {
        filteredIndexedList.map { it.event }
    }

    fun filteredEvents(now: Instant = Instant.now()): List<Event> = filteredEventsList

    private fun sortIndexed(list: List<IndexedEvent>, key: SortKey, now: Instant): List<IndexedEvent> {
        return when (key) {
            SortKey.ALPHA -> {
                val collator = Collator.getInstance(EventDates.localeOf(lang)).apply { strength = Collator.PRIMARY }
                list.sortedWith { a, b -> collator.compare(a.display.title, b.display.title) }
            }
            SortKey.RECENT -> list.sortedWith(
                compareByDescending<IndexedEvent> { it.event.created }.thenBy { it.startInstant },
            )
            SortKey.NEXT -> list.sortedWith { a, b ->
                val aOngoing = !a.startInstant.isAfter(now) && a.endExclusiveInstant.isAfter(now)
                val bOngoing = !b.startInstant.isAfter(now) && b.endExclusiveInstant.isAfter(now)
                when {
                    aOngoing != bOngoing -> if (aOngoing) -1 else 1
                    aOngoing -> {
                        val byEnd = a.endInclusiveDate.compareTo(b.endInclusiveDate)
                        if (byEnd != 0) byEnd else a.display.title.compareTo(b.display.title, ignoreCase = true)
                    }
                    else -> {
                        val byStart = a.startInstant.compareTo(b.startInstant)
                        if (byStart != 0) byStart else a.display.title.compareTo(b.display.title, ignoreCase = true)
                    }
                }
            }
        }
    }

    val filteredCount: Int by derivedStateOf { filteredIndexedList.size }

    val pageCount: Int by derivedStateOf { maxOf(1, (filteredCount + PAGE_SIZE - 1) / PAGE_SIZE) }

    val currentPage: Int by derivedStateOf { page.coerceIn(0, pageCount - 1) }

    val pagedEvents: List<Event> by derivedStateOf {
        val all = filteredEventsList
        val p = page.coerceIn(0, maxOf(1, (all.size + PAGE_SIZE - 1) / PAGE_SIZE) - 1)
        all.drop(p * PAGE_SIZE).take(PAGE_SIZE)
    }

    // -------------------------------------------------------------- preferiti --

    fun toggleFavorite(event: Event) {
        prefs.toggleFavorite(event.key)
        favorites = prefs.favorites
    }

    val favoriteEvents: List<Event> by derivedStateOf {
        val favs = favorites
        sortIndexed(indexedVisible.filter { it.event.key in favs }, SortKey.NEXT, Instant.now()).map { it.event }
    }

    // -------------------------------------------------------------- dettaglio --

    val selectedEvent: Event?
        get() = selectedKey?.let { key -> events.firstOrNull { it.key == key } }

    fun openEvent(event: Event) {
        // Scorri l'elenco filtrato corrente (es. solo brunch); fuori da lì,
        // preferiti o tutti gli eventi visibili in ordine cronologico.
        val filtered = filteredEventsList
        val navigation = when {
            filtered.any { it.key == event.key } -> filtered
            favoriteEvents.any { it.key == event.key } -> favoriteEvents
            else -> indexedVisible.map { it.event }
        }
        detailNavigationKeys = navigation.map { it.key }.distinct()
        selectedKey = event.key
    }

    val detailIndex: Int
        get() = detailNavigationKeys.indexOf(selectedKey)

    val detailTotal: Int
        get() = detailNavigationKeys.size

    fun moveDetail(delta: Int) {
        val next = detailNavigationKeys.getOrNull(detailIndex + delta) ?: return
        if (events.any { it.key == next }) selectedKey = next
    }

    fun openEventByKey(key: String): Boolean {
        val event = events.firstOrNull { it.key == key } ?: return false
        discoverOpen = false
        tab = MainTab.EVENTS
        openEvent(event)
        return true
    }

    fun closeEvent() {
        selectedKey = null
        detailNavigationKeys = emptyList()
    }

    fun openDiscover() {
        discoverSeed += 1
        discoverOpen = true
    }

    fun closeDiscover() {
        discoverOpen = false
    }

    fun selectTab(next: MainTab) {
        tab = next
        selectedKey = null
        when (next) {
            MainTab.NEWS -> ensureChangelog()
            MainTab.FAVORITES -> refreshLocalState()
            MainTab.SETTINGS, MainTab.EVENTS, MainTab.POSTERS -> Unit
        }
    }

    // ------------------------------------------------------------- promemoria --

    fun reminderEnabled(eventKey: String, option: ReminderOption): Boolean =
        ((reminderFlags[eventKey] ?: 0) and option.bit) != 0

    fun reminderAvailable(event: Event, option: ReminderOption): Boolean =
        ReminderScheduler.isAvailable(event, option)

    fun setReminder(event: Event, option: ReminderOption, enabled: Boolean): Boolean {
        val effective = ReminderScheduler.setOption(appContext, event, option, enabled)
        reminderFlags = prefs.reminderFlags()
        return effective
    }

    // ------------------------------------------------------------- notifiche --

    fun updateNewEventsEnabled(enabled: Boolean) {
        if (newEventsEnabled == enabled) return
        newEventsEnabled = enabled
        prefs.newEventsEnabled = enabled
        viewModelScope.launch {
            if (enabled) {
                val snapshot = events
                withContext(Dispatchers.IO) { NewEventsChecker.seed(appContext, snapshot.takeIf { it.isNotEmpty() }) }
                EventCheckWorker.schedule(appContext)
            } else {
                EventCheckWorker.cancel(appContext)
            }
            refreshPermissions()
        }
    }

    // -------------------------------------------------------------- changelog --

    fun ensureChangelog() {
        if (changelog != null || changelogLoading) return
        loadChangelog()
    }

    fun reloadChangelog() {
        if (changelogLoading) return
        loadChangelog()
    }

    private fun loadChangelog() {
        changelogLoading = true
        changelogError = false
        changelogJob = viewModelScope.launch {
            try {
                val list = PublicApi.fetchChangelog()
                changelog = list.sortedByDescending { it.date }
                changelogError = false
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                changelogError = true
            } finally {
                changelogLoading = false
            }
        }
    }

    // ------------------------------------------------------------ aggiornamenti --

    fun checkUpdate() {
        val now = System.currentTimeMillis()
        if (updateDownloading) return
        if (updateInfo != null && now - updateCheckedAt < 60_000) return
        updateCheckedAt = now
        viewModelScope.launch {
            try {
                val found = PublicUpdateChecker.check(appContext)
                if (found != null) updateInfo = found
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
            }
        }
    }

    fun dismissUpdate() {
        if (updateDownloading) return
        updateInfo = null
        updateError = null
    }

    fun downloadUpdate() {
        val info = updateInfo ?: return
        if (updateDownloading) return
        if (updateApk?.exists() == true) {
            launchInstaller()
            return
        }
        updateDownloading = true
        updateProgress = 0
        updateError = null
        viewModelScope.launch {
            try {
                val file = PublicUpdateChecker.download(appContext, info) { pct -> updateProgress = pct }
                updateApk = file
                launchInstaller()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                updateError = e.message ?: "Aggiornamento non riuscito."
            } finally {
                updateDownloading = false
            }
        }
    }

    private fun launchInstaller() {
        val file = updateApk ?: return
        try {
            if (PublicUpdateChecker.install(appContext, file)) {
                updateApk = null
                updateError = null
            } else {
                updateError = "Consenti l'installazione da questa fonte, poi torna nell'app."
            }
        } catch (e: Exception) {
            updateError = e.message ?: "Impossibile aprire l'installazione."
        }
    }

    fun resumeUpdateInstall() {
        val file = updateApk ?: return
        if (!file.exists() || updateDownloading) return
        if (PublicUpdateChecker.canInstall(appContext)) launchInstaller()
    }
}
