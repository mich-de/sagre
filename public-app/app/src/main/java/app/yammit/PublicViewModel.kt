package app.yammit

import android.app.Application
import android.content.Context
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.yammit.data.AppPrefs
import app.yammit.data.AppUpdateInfo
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

enum class MainTab { EVENTS, POSTERS, FAVORITES, NEWS, SETTINGS }

class PublicViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext: Context = application.applicationContext
    private val prefs = AppPrefs(appContext)

    var lang by mutableStateOf(prefs.language)
        private set
    var tab by mutableStateOf(MainTab.EVENTS)
        private set
    var selectedKey by mutableStateOf<String?>(null)
        private set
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

    fun loadEvents(isRefresh: Boolean = false) {
        if (eventsJob?.isActive == true) return
        loadError = false
        if (events.isEmpty()) loading = true else if (isRefresh) refreshing = true
        eventsJob = viewModelScope.launch {
            try {
                val fetched = PublicApi.fetchEvents()
                events = fetched
                loadError = false
                if (lang != "it") loadTranslations() else translations = emptyMap()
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
                loadError = true
            } finally {
                loading = false
                refreshing = false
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
                if (lang == targetLang) translations = validated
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
        if (next != "it" && events.isNotEmpty()) loadTranslations()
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

    fun goToPage(value: Int) {
        page = value.coerceIn(0, pageCount - 1)
    }

    val activePlaces: List<String>
        get() = Places.collectPlaces(events.filter { !EventDates.isOver(it) })

    val visibleEvents: List<Event>
        get() = events.filter { !EventDates.isOver(it) }

    fun contentFilteredEvents(): List<Event> {
        val tokens = Places.normalize(query).split(' ').filter { it.isNotBlank() }
        return visibleEvents.filter { event ->
            val cat = Categorize.of(event.title, event.description)
            if (categoryKey != null && cat.key != categoryKey) return@filter false
            val textOk = tokens.isEmpty() || run {
                val display = displayEvent(event)
                val catLabel = Categorize.label(lang, cat.key)
                val haystack = Places.normalize(
                    "${display.title} ${display.description} ${display.location} $catLabel " +
                        "${event.title} ${event.description} ${event.location}",
                )
                tokens.all { tok ->
                    haystack.contains(tok) ||
                        (Regex("^tombol(?:a|ata|ate|e)$").matches(tok) &&
                            Regex("\\btombol(?:a|ata|ate|e|on[ei]|in[aeio])\\b").containsMatchIn(haystack))
                }
            }
            textOk
        }
    }

    fun timeBaseEvents(): List<Event> {
        val content = contentFilteredEvents()
        return if (place.isNotBlank()) content.filter { Places.inPlace(it, place) } else content
    }

    fun placeBaseEvents(now: Instant = Instant.now()): List<Event> =
        contentFilteredEvents().filter { EventDates.inTimeRange(it, range, fromDate, toDate, now) }

    fun filteredEvents(now: Instant = Instant.now()): List<Event> {
        val filtered = timeBaseEvents().filter { event ->
            EventDates.inTimeRange(event, range, fromDate, toDate, now)
        }
        return sortEvents(filtered, sort, now)
    }

    private fun sortEvents(list: List<Event>, key: SortKey, now: Instant): List<Event> {
        return when (key) {
            SortKey.ALPHA -> {
                val collator = Collator.getInstance(EventDates.localeOf(lang)).apply { strength = Collator.PRIMARY }
                list.sortedWith { a, b -> collator.compare(titleOf(a), titleOf(b)) }
            }
            SortKey.RECENT -> list.sortedWith(
                compareByDescending<Event> { it.created }.thenBy { EventDates.startInstant(it) },
            )
            SortKey.NEXT -> list.sortedWith { a, b ->
                val aOngoing = EventDates.isOngoing(a, now)
                val bOngoing = EventDates.isOngoing(b, now)
                when {
                    aOngoing != bOngoing -> if (aOngoing) -1 else 1
                    aOngoing -> {
                        val byEnd = EventDates.endInclusiveDate(a).compareTo(EventDates.endInclusiveDate(b))
                        if (byEnd != 0) byEnd else titleOf(a).compareTo(titleOf(b), ignoreCase = true)
                    }
                    else -> {
                        val byStart = EventDates.startInstant(a).compareTo(EventDates.startInstant(b))
                        if (byStart != 0) byStart else titleOf(a).compareTo(titleOf(b), ignoreCase = true)
                    }
                }
            }
        }
    }

    val filteredCount: Int
        get() = filteredEvents().size

    val pageCount: Int
        get() = maxOf(1, (filteredCount + PAGE_SIZE - 1) / PAGE_SIZE)

    val currentPage: Int
        get() = page.coerceIn(0, pageCount - 1)

    val pagedEvents: List<Event>
        get() {
            val all = filteredEvents()
            val p = page.coerceIn(0, maxOf(1, (all.size + PAGE_SIZE - 1) / PAGE_SIZE) - 1)
            return all.drop(p * PAGE_SIZE).take(PAGE_SIZE)
        }

    // -------------------------------------------------------------- preferiti --

    fun toggleFavorite(event: Event) {
        prefs.toggleFavorite(event.key)
        favorites = prefs.favorites
    }

    val favoriteEvents: List<Event>
        get() = sortEvents(visibleEvents.filter { it.key in favorites }, SortKey.NEXT, Instant.now())

    // -------------------------------------------------------------- dettaglio --

    val selectedEvent: Event?
        get() = selectedKey?.let { key -> events.firstOrNull { it.key == key } }

    fun openEvent(event: Event) {
        selectedKey = event.key
    }

    fun openEventByKey(key: String): Boolean {
        val event = events.firstOrNull { it.key == key } ?: return false
        discoverOpen = false
        tab = MainTab.EVENTS
        selectedKey = event.key
        return true
    }

    fun closeEvent() {
        selectedKey = null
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
