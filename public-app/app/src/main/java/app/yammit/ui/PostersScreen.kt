@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package app.yammit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import app.yammit.IndexedEvent
import app.yammit.data.TimeRange
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.Categorize
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.EventLinks
import app.yammit.data.PAGE_SIZE
import app.yammit.data.Places
import app.yammit.data.UiStrings
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

private val POSTER_TOMBOLA_QUERY_RE = Regex("^tombol(?:a|ata|ate|e)$")
private val POSTER_TOMBOLA_BLOB_RE = Regex("\\btombol(?:a|ata|ate|e|on[ei]|in[aeio])\\b")

private data class PosterWallItem(
    val event: Event,
    val posterUrl: String?,
    val categoryKey: String,
    val dates: List<Event>,
    val indexedDates: List<IndexedEvent>,
    val searchBlob: String,
)

private fun buildPosterWall(indexed: List<IndexedEvent>, now: Instant): List<PosterWallItem> {
    val eligible = indexed
        .map { item -> item to EventLinks.posterUrl(item.event.photoUrl) }
        .sortedBy { it.first.startInstant }

    val grouped = LinkedHashMap<String, MutableList<Pair<IndexedEvent, String?>>>()
    for (pair in eligible) {
        val (item, url) = pair
        val key = if (url != null) {
            "${url.substringBefore('?')}|${item.categoryKey}"
        } else {
            "standard|${item.event.id}|${item.categoryKey}"
        }
        grouped.getOrPut(key) { mutableListOf() }.add(pair)
    }

    return grouped.values.map { list ->
        val sortedItems = list.map { it.first }.sortedBy { it.startInstant }
        val first = list.first()
        PosterWallItem(
            event = sortedItems.first().event,
            posterUrl = first.second,
            categoryKey = sortedItems.first().categoryKey,
            dates = sortedItems.map { it.event },
            indexedDates = sortedItems,
            searchBlob = sortedItems.joinToString(" ") { it.searchBlob },
        )
    }.sortedWith { a, b ->
        val aFirst = a.indexedDates.first()
        val bFirst = b.indexedDates.first()
        val aOngoing = !aFirst.startInstant.isAfter(now) && aFirst.endExclusiveInstant.isAfter(now)
        val bOngoing = !bFirst.startInstant.isAfter(now) && bFirst.endExclusiveInstant.isAfter(now)
        when {
            aOngoing != bOngoing -> if (aOngoing) -1 else 1
            aOngoing -> aFirst.endInclusiveDate.compareTo(bFirst.endInclusiveDate)
            else -> aFirst.startInstant.compareTo(bFirst.startInstant)
        }
    }
}

@Composable
fun PostersScreen(vm: PublicViewModel) {
    val lang = vm.lang
    val listState = rememberLazyListState()
    var day by remember { mutableStateOf<LocalDate?>(null) }
    var weekendOnly by remember { mutableStateOf(false) }
    var place by remember { mutableStateOf("") }
    var query by remember { mutableStateOf("") }
    var onlyReal by remember { mutableStateOf(false) }
    var category by remember { mutableStateOf<String?>(null) }
    var page by remember { mutableStateOf(0) }
    var pickingDay by remember { mutableStateOf(false) }
    var placeMenu by remember { mutableStateOf(false) }

    val items = remember(vm.indexedVisible) { buildPosterWall(vm.indexedVisible, Instant.now()) }
    val realCount = remember(items) { items.count { it.posterUrl != null } }
    val places = remember(items) { Places.collectPlaces(items.flatMap { it.dates }) }
    val today = EventDates.todayInRome()
    val focusManager = LocalFocusManager.current

    val dayPlaceFiltered = remember(items, day, weekendOnly, place, query, onlyReal) {
        val tokens = Places.normalize(query).split(' ').filter { it.isNotBlank() }
        val placeKey = Places.normalize(place)
        val (sat, sun) = EventDates.weekendWindow(today)
        items.filter { item ->
            if (onlyReal && item.posterUrl == null) return@filter false
            val dayOk = day == null || item.indexedDates.any { !it.startDate.isAfter(day!!) && !it.endInclusiveDate.isBefore(day!!) }
            val wkOk = !weekendOnly || item.indexedDates.any { !it.endInclusiveDate.isBefore(sat) && !it.startDate.isAfter(sun) }
            val placeOk = placeKey.isEmpty() || item.indexedDates.any { Places.inPlaceNormalized(it.ownPlaceNorm, it.fullLocationNorm, placeKey) }
            val queryOk = tokens.isEmpty() || tokens.all { tok ->
                item.searchBlob.contains(tok) ||
                    (POSTER_TOMBOLA_QUERY_RE.matches(tok) && POSTER_TOMBOLA_BLOB_RE.containsMatchIn(item.searchBlob))
            }
            dayOk && wkOk && placeOk && queryOk
        }
    }
    val counts = remember(dayPlaceFiltered) {
        dayPlaceFiltered.groupingBy { it.categoryKey }.eachCount()
    }
    val presentCategories = remember(counts, category) {
        Categorize.CATEGORIES.filter { counts.containsKey(it.key) || it.key == category }
    }
    val shown = remember(dayPlaceFiltered, category) {
        if (category == null) dayPlaceFiltered else dayPlaceFiltered.filter { it.categoryKey == category }
    }

    LaunchedEffect(day, weekendOnly, place, query, onlyReal, category) {
        page = 0
    }
    LaunchedEffect(page) {
        if (page > 0) listState.scrollToItem(0)
    }

    val totalPages = maxOf(1, (shown.size + PAGE_SIZE - 1) / PAGE_SIZE)
    val safePage = page.coerceIn(0, totalPages - 1)
    val paged = shown.drop(safePage * PAGE_SIZE).take(PAGE_SIZE)
    val rows = paged.chunked(2)
    val filtersActive = day != null || weekendOnly || place.isNotBlank() || query.isNotBlank() || onlyReal || category != null

    PullToRefreshBox(
        isRefreshing = vm.refreshing,
        onRefresh = { vm.refresh() },
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            contentPadding = PaddingValues(bottom = 28.dp),
        ) {
            item(key = "posters_hero") {
                PostersHero(lang, items.size, realCount, onlyReal) { onlyReal = !onlyReal }
            }

        if (vm.refreshing) {
            item(key = "posters_refreshing") {
                androidx.compose.material3.LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth().height(4.dp),
                    color = Vermiglio,
                    trackColor = Paper2,
                )
            }
        }

        if (vm.loadError && vm.events.isNotEmpty()) {
            item(key = "posters_error_banner") {
                ErrorCard(
                    message = UiStrings.t(lang, "network_error"),
                    retryLabel = UiStrings.t(lang, "retry"),
                    onRetry = { vm.refresh() },
                    modifier = Modifier.padding(horizontal = 14.dp),
                )
            }
        }

        when {
            vm.loading && vm.events.isEmpty() -> {
                item(key = "posters_loading") {
                    LoadingCard(
                        UiStrings.t(lang, "loading"),
                        modifier = Modifier.padding(horizontal = 14.dp),
                    )
                }
            }
            vm.loadError && vm.events.isEmpty() -> {
                item(key = "posters_error") {
                    ErrorCard(
                        message = UiStrings.t(lang, "network_error"),
                        retryLabel = UiStrings.t(lang, "retry"),
                        onRetry = { vm.refresh() },
                        modifier = Modifier.padding(horizontal = 14.dp),
                    )
                }
            }
            else -> {
                item(key = "posters_filters") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        // Barra ricerca rapida locandine
                        val searchShape = RoundedCornerShape(14.dp)
                        Row(
                            modifier = Modifier
                                .padding(horizontal = 14.dp)
                                .fillMaxWidth()
                                .clip(searchShape)
                                .background(PaperHi)
                                .border(1.5.dp, Ink, searchShape)
                                .padding(start = 11.dp, end = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(Icons.Outlined.Search, contentDescription = null, tint = Ink, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Box(Modifier.weight(1f).padding(vertical = 9.dp), contentAlignment = Alignment.CenterStart) {
                                if (query.isEmpty()) {
                                    Text(
                                        text = UiStrings.t(lang, "search_hint"),
                                        color = InkFaint,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                BasicTextField(
                                    value = query,
                                    onValueChange = { query = it },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                                    keyboardActions = KeyboardActions(onSearch = { focusManager.clearFocus() }),
                                    textStyle = TextStyle(color = Ink, fontSize = 13.5.sp, fontWeight = FontWeight.Bold),
                                    cursorBrush = SolidColor(Vermiglio),
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                            if (query.isNotBlank()) {
                                IconButton(onClick = { query = "" }, modifier = Modifier.size(34.dp)) {
                                    Icon(Icons.Outlined.Close, contentDescription = null, tint = Ink, modifier = Modifier.size(16.dp))
                                }
                            }
                        }

                        // Filtri rapidi data + zone (Penisola Sorrentina, Costiera Amalfitana) + paese
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 14.dp),
                            horizontalArrangement = Arrangement.spacedBy(7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            YammChip(
                                text = UiStrings.t(lang, "range_today"),
                                selected = day == today,
                                onClick = {
                                    weekendOnly = false
                                    day = if (day == today) null else today
                                },
                                dotColor = if (day == today) Vermiglio else null,
                            )
                            YammChip(
                                text = UiStrings.t(lang, "weekend_short"),
                                selected = weekendOnly,
                                onClick = {
                                    day = null
                                    weekendOnly = !weekendOnly
                                },
                            )
                            YammChip(
                                text = day?.takeIf { it != today }?.let { "${UiStrings.t(lang, "posters_day")}: ${EventDates.formatDay(it, lang)}" }
                                    ?: UiStrings.t(lang, "posters_day"),
                                selected = day != null && day != today,
                                onClick = { pickingDay = true },
                                dotColor = if (day != null && day != today) Vermiglio else null,
                            )
                            for (area in Places.AREAS) {
                                val on = place.isNotBlank() && Places.normalize(place) == Places.normalize(area.name)
                                Surface(
                                    modifier = Modifier.clickable { place = if (on) "" else area.name },
                                    shape = RoundedCornerShape(50),
                                    color = if (on) Vermiglio else Limone,
                                    border = androidx.compose.foundation.BorderStroke(1.4.dp, Ink),
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        Icon(
                                            Icons.Outlined.Place,
                                            contentDescription = null,
                                            tint = if (on) Limone else Vermiglio,
                                            modifier = Modifier.size(13.dp),
                                        )
                                        Text(
                                            text = area.name,
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Black,
                                            color = if (on) PaperHi else Ink,
                                        )
                                    }
                                }
                            }
                            Box {
                                YammChip(
                                    text = place.takeIf { it.isNotBlank() && !Places.isArea(it) } ?: UiStrings.t(lang, "place"),
                                    selected = place.isNotBlank() && !Places.isArea(place),
                                    onClick = { placeMenu = true },
                                    dotColor = if (place.isNotBlank() && !Places.isArea(place)) Foglia else null,
                                )
                                DropdownMenu(
                                    expanded = placeMenu,
                                    onDismissRequest = { placeMenu = false },
                                    modifier = Modifier.heightIn(max = 340.dp),
                                ) {
                                    DropdownMenuItem(
                                        text = { Text(UiStrings.t(lang, "all_places"), fontWeight = FontWeight.Bold) },
                                        onClick = {
                                            place = ""
                                            placeMenu = false
                                        },
                                    )
                                    for (area in Places.AREAS) {
                                        DropdownMenuItem(
                                            text = { Text(area.name, fontWeight = FontWeight.Black, color = Vermiglio) },
                                            onClick = {
                                                place = area.name
                                                placeMenu = false
                                            },
                                        )
                                    }
                                    for (p in places) {
                                        DropdownMenuItem(
                                            text = { Text(p) },
                                            onClick = {
                                                place = p
                                                placeMenu = false
                                            },
                                        )
                                    }
                                }
                            }
                            if (filtersActive) {
                                YammChip(
                                    text = UiStrings.t(lang, "clear_filters"),
                                    selected = false,
                                    onClick = {
                                        day = null
                                        weekendOnly = false
                                        place = ""
                                        query = ""
                                        onlyReal = false
                                        category = null
                                    },
                                )
                            }
                        }

                        if (presentCategories.size > 1 || category != null) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalScroll(rememberScrollState())
                                    .padding(horizontal = 14.dp),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                YammChip(
                                    text = "${UiStrings.t(lang, "posters_all")} ${dayPlaceFiltered.size}",
                                    selected = category == null,
                                    onClick = { category = null },
                                )
                                for (cat in presentCategories) {
                                    val selected = category == cat.key
                                    YammChip(
                                        text = "${Categorize.label(lang, cat.key)} ${counts[cat.key] ?: 0}",
                                        selected = selected,
                                        onClick = { category = if (selected) null else cat.key },
                                        dotColor = Color(cat.color),
                                    )
                                }
                            }
                        }
                    }
                }

                item(key = "posters_section") {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp),
                        verticalAlignment = Alignment.Bottom,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = UiStrings.t(lang, "posters_upcoming"),
                                fontFamily = YammDisplay,
                                fontSize = 22.sp,
                                lineHeight = 24.sp,
                                fontWeight = FontWeight.Black,
                                color = Ink,
                            )
                        }
                        Text(
                            text = UiStrings.t(lang, "posters_count", "n" to shown.size.toString()),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = InkFaint,
                        )
                    }
                }

                if (shown.isEmpty()) {
                    item(key = "posters_empty") {
                        EmptyState(
                            title = if (filtersActive) UiStrings.t(lang, "posters_empty_filters")
                            else UiStrings.t(lang, "posters_empty"),
                            modifier = Modifier.padding(horizontal = 14.dp),
                            actionLabel = if (filtersActive) UiStrings.t(lang, "clear_filters") else null,
                            onAction = if (filtersActive) ({
                                day = null
                                weekendOnly = false
                                place = ""
                                query = ""
                                onlyReal = false
                                category = null
                            }) else null,
                        )
                    }
                } else {
                    itemsIndexed(
                        rows,
                        key = { _, row -> row.joinToString("|") { "${it.event.key}|${it.categoryKey}" } },
                    ) { _, row ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.Top,
                        ) {
                            for (item in row) {
                                PosterWallCard(
                                    vm = vm,
                                    item = item,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                            if (row.size == 1) Spacer(Modifier.weight(1f))
                        }
                    }

                    if (totalPages > 1) {
                        item(key = "posters_pager") {
                            PageControls(
                                page = safePage,
                                pageCount = totalPages,
                                lang = lang,
                                onPrev = { page = (safePage - 1).coerceAtLeast(0) },
                                onNext = { page = (safePage + 1).coerceAtMost(totalPages - 1) },
                                modifier = Modifier.padding(horizontal = 14.dp),
                            )
                        }
                    }
                }
            }
        }
    }
    }

    if (pickingDay) {
        val initial = day?.atStartOfDay(ZoneOffset.UTC)?.toInstant()?.toEpochMilli()
        val state = rememberDatePickerState(initialSelectedDateMillis = initial)
        DatePickerDialog(
            onDismissRequest = { pickingDay = false },
            confirmButton = {
                TextButton(onClick = {
                    weekendOnly = false
                    day = state.selectedDateMillis?.let {
                        Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate()
                    }
                    pickingDay = false
                }) {
                    Text(UiStrings.t(lang, "save"), color = Vermiglio, fontWeight = FontWeight.Black)
                }
            },
            dismissButton = {
                TextButton(onClick = { pickingDay = false }) {
                    Text(UiStrings.t(lang, "cancel"), color = InkSoft)
                }
            },
        ) {
            DatePicker(state = state)
        }
    }
}

@Composable
private fun PostersHero(
    lang: String,
    total: Int,
    realCount: Int,
    onlyReal: Boolean,
    onToggleOnlyReal: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Ink)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(50),
                color = Limone,
                border = androidx.compose.foundation.BorderStroke(1.2.dp, Ink),
            ) {
                Text(
                    text = UiStrings.t(lang, "posters_kicker").uppercase(),
                    color = Ink,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.6.sp,
                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                )
            }
            Spacer(Modifier.weight(1f))
            Surface(
                modifier = Modifier.clickable(onClick = onToggleOnlyReal),
                shape = RoundedCornerShape(50),
                color = if (onlyReal) Vermiglio else PaperHi.copy(alpha = 0.14f),
                border = androidx.compose.foundation.BorderStroke(1.dp, if (onlyReal) Limone else PaperHi.copy(alpha = 0.35f)),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(Icons.Outlined.Image, contentDescription = null, tint = PaperHi, modifier = Modifier.size(13.dp))
                    Text(
                        text = "${UiStrings.t(lang, "posters_only_real")} · $realCount",
                        color = PaperHi,
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                    )
                }
            }
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.Bottom,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = UiStrings.t(lang, "posters_title"),
                fontFamily = YammDisplay,
                fontSize = 26.sp,
                lineHeight = 28.sp,
                fontWeight = FontWeight.Black,
                color = PaperHi,
            )
            Text(
                text = UiStrings.t(lang, "posters_count", "n" to total.toString()),
                color = Limone,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Black,
            )
        }
    }
}

@Composable
private fun PosterWallCard(
    vm: PublicViewModel,
    item: PosterWallItem,
    modifier: Modifier = Modifier,
) {
    val lang = vm.lang
    val event = item.event
    val display = vm.displayEvent(event)
    val place = Places.placeOf(display.location)
    val shape = RoundedCornerShape(8.dp)
    val datesText = if (item.dates.size == 1) {
        EventDates.shortRange(event, lang)
    } else {
        item.dates.joinToString(" · ") { EventDates.shortRange(it, lang) }
    }

    Column(
        modifier = modifier.clickable { vm.openEvent(event) },
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.8f)
                .hardShadow(radius = 8.dp, offset = 2.dp)
                .clip(shape)
                .background(PaperHi)
                .border(1.3.dp, Ink, shape),
        ) {
            if (item.posterUrl != null) {
                PosterImage(
                    url = item.posterUrl,
                    modifier = Modifier.matchParentSize().padding(4.dp),
                    contentDescription = display.title,
                    contentScale = ContentScale.Fit,
                    maxSize = 520,
                    fallback = {
                        StandardPoster(
                            event = event,
                            display = display,
                            lang = lang,
                            modifier = Modifier.matchParentSize(),
                        )
                    },
                )
            } else {
                StandardPoster(
                    event = event,
                    display = display,
                    lang = lang,
                    modifier = Modifier.matchParentSize(),
                )
            }
            val badge = eventBadge(event, lang)
            if (badge != null) {
                Box(Modifier.align(Alignment.TopStart).padding(6.dp)) {
                    Pill(
                        text = badge.label,
                        background = badge.background,
                        foreground = badge.foreground,
                    )
                }
            }
            if (item.dates.size > 1) {
                Box(Modifier.align(Alignment.BottomEnd).padding(6.dp)) {
                    Pill(
                        text = UiStrings.t(lang, "posters_dates_badge", "n" to item.dates.size.toString()),
                        background = Ink,
                        foreground = Limone,
                    )
                }
            }
        }
        Spacer(Modifier.height(6.dp))
        Text(
            text = datesText,
            fontFamily = YammHand,
            fontSize = 16.sp,
            lineHeight = 17.sp,
            fontWeight = FontWeight.Bold,
            color = Vermiglio,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        if (!place.isNullOrBlank()) {
            Text(
                text = place,
                fontSize = 10.5.sp,
                fontWeight = FontWeight.ExtraBold,
                color = InkSoft,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.height(2.dp))
        Text(
            text = display.title,
            fontFamily = YammDisplay,
            fontSize = 13.5.sp,
            lineHeight = 16.sp,
            fontWeight = FontWeight.Black,
            color = Ink,
            maxLines = 3,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

/** Locandina standard YammIT! per gli eventi senza immagine: marchio, titolo, data e luogo. */
@Composable
fun StandardPoster(
    event: Event,
    display: Event,
    lang: String,
    modifier: Modifier = Modifier,
) {
    val place = Places.placeOf(display.location)
    BoxWithConstraints(
        modifier = modifier.background(Paper),
    ) {
        val compact = maxWidth < 120.dp || maxHeight < 150.dp
        if (compact) {
            Column(
                modifier = Modifier.fillMaxSize(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                TileStrip(Modifier.fillMaxWidth(), height = 3.dp)
                Spacer(Modifier.height(4.dp))
                BanditoreMark(
                    modifier = Modifier.height(22.dp).aspectRatio(132f / 112f),
                    contentDescription = null,
                )
                Text(
                    text = "yammit.app",
                    fontSize = 7.sp,
                    fontWeight = FontWeight.Black,
                    color = Vermiglio,
                    maxLines = 1,
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = display.title,
                    fontFamily = YammDisplay,
                    fontSize = 9.sp,
                    lineHeight = 10.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                    textAlign = TextAlign.Center,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(horizontal = 4.dp),
                )
                Spacer(Modifier.weight(1f))
                TileStrip(Modifier.fillMaxWidth(), height = 3.dp)
            }
        } else {
            Column(
                modifier = Modifier.fillMaxSize().padding(7.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                TileStrip(Modifier.fillMaxWidth(), height = 4.dp)
                Spacer(Modifier.height(5.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    BanditoreMark(
                        modifier = Modifier.height(24.dp).aspectRatio(132f / 112f),
                        contentDescription = null,
                    )
                    YammWordmark(fontSize = 15.sp)
                }
                Text(
                    text = "yammit.app",
                    fontSize = 8.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.3.sp,
                    color = Vermiglio,
                )
                Spacer(Modifier.height(5.dp))
                Box(Modifier.fillMaxWidth().height(1.dp).background(Ink.copy(alpha = 0.28f)))
                Spacer(Modifier.height(5.dp))
                Text(
                    text = display.title,
                    fontFamily = YammDisplay,
                    fontSize = 13.5.sp,
                    lineHeight = 15.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                    textAlign = TextAlign.Center,
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = EventDates.shortRange(event, lang),
                    fontFamily = YammHand,
                    fontSize = 15.sp,
                    lineHeight = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = Vermiglio,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                if (!place.isNullOrBlank()) {
                    Text(
                        text = place,
                        fontSize = 8.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = InkSoft,
                        textAlign = TextAlign.Center,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Spacer(Modifier.height(4.dp))
                TileStrip(Modifier.fillMaxWidth(), height = 4.dp)
            }
        }
    }
}
