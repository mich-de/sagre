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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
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

private data class PosterWallItem(
    val event: Event,
    val posterUrl: String?,
    val categoryKey: String,
    val dates: List<Event>,
)

private fun buildPosterWall(events: List<Event>, now: Instant): List<PosterWallItem> {
    val eligible = events
        .filter { !EventDates.isOver(it, now) }
        .map { event ->
            val url = EventLinks.posterUrl(event.photoUrl)
            Triple(event, url, Categorize.of(event.title, event.description).key)
        }
        .sortedBy { EventDates.startInstant(it.first) }

    val grouped = LinkedHashMap<String, MutableList<Triple<Event, String?, String>>>()
    for (item in eligible) {
        val (event, url, category) = item
        val key = if (url != null) {
            "${url.substringBefore('?')}|$category"
        } else {
            "standard|${event.id}|$category"
        }
        grouped.getOrPut(key) { mutableListOf() }.add(item)
    }

    return grouped.values.map { list ->
        val dates = list.map { it.first }.sortedBy { EventDates.startInstant(it) }
        val first = list.first()
        PosterWallItem(
            event = dates.first(),
            posterUrl = first.second,
            categoryKey = first.third,
            dates = dates,
        )
    }.sortedWith { a, b ->
        val aOngoing = EventDates.isOngoing(a.event, now)
        val bOngoing = EventDates.isOngoing(b.event, now)
        when {
            aOngoing != bOngoing -> if (aOngoing) -1 else 1
            aOngoing -> EventDates.endInclusiveDate(a.event).compareTo(EventDates.endInclusiveDate(b.event))
            else -> EventDates.startInstant(a.event).compareTo(EventDates.startInstant(b.event))
        }
    }
}

@Composable
fun PostersScreen(vm: PublicViewModel) {
    val lang = vm.lang
    val listState = rememberLazyListState()
    var day by remember { mutableStateOf<LocalDate?>(null) }
    var place by remember { mutableStateOf("") }
    var category by remember { mutableStateOf<String?>(null) }
    var page by remember { mutableStateOf(0) }
    var pickingDay by remember { mutableStateOf(false) }
    var placeMenu by remember { mutableStateOf(false) }

    val items = remember(vm.events) { buildPosterWall(vm.events, Instant.now()) }
    val places = remember(items) { Places.collectPlaces(items.flatMap { it.dates }) }

    val dayPlaceFiltered = remember(items, day, place) {
        items.filter { item ->
            val dayOk = day == null || item.dates.any { EventDates.occursOn(it, day!!) }
            val placeOk = place.isBlank() || item.dates.any { Places.inPlace(it, place) }
            dayOk && placeOk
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

    LaunchedEffect(day, place, category) {
        page = 0
    }
    LaunchedEffect(page) {
        if (page > 0) listState.scrollToItem(0)
    }

    val totalPages = maxOf(1, (shown.size + PAGE_SIZE - 1) / PAGE_SIZE)
    val safePage = page.coerceIn(0, totalPages - 1)
    val paged = shown.drop(safePage * PAGE_SIZE).take(PAGE_SIZE)
    val rows = paged.chunked(2)
    val filtersActive = day != null || place.isNotBlank() || category != null

    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(bottom = 28.dp),
    ) {
        item(key = "posters_hero") {
            PostersHero(lang, items.size)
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
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 14.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            YammChip(
                                text = day?.let { "${UiStrings.t(lang, "posters_day")}: ${EventDates.formatDay(it, lang)}" }
                                    ?: UiStrings.t(lang, "posters_day"),
                                selected = day != null,
                                onClick = { pickingDay = true },
                                dotColor = if (day != null) Vermiglio else null,
                            )
                            Box {
                                YammChip(
                                    text = place.ifBlank { UiStrings.t(lang, "place") },
                                    selected = place.isNotBlank(),
                                    onClick = { placeMenu = true },
                                    dotColor = if (place.isNotBlank()) Foglia else null,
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
                            if (day != null || place.isNotBlank()) {
                                YammChip(
                                    text = UiStrings.t(lang, "posters_clear_day_place"),
                                    selected = false,
                                    onClick = {
                                        day = null
                                        place = ""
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
                                place = ""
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

    if (pickingDay) {
        val initial = day?.atStartOfDay(ZoneOffset.UTC)?.toInstant()?.toEpochMilli()
        val state = rememberDatePickerState(initialSelectedDateMillis = initial)
        DatePickerDialog(
            onDismissRequest = { pickingDay = false },
            confirmButton = {
                TextButton(onClick = {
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
private fun PostersHero(lang: String, total: Int) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Ink)
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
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
                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                )
            }
            Spacer(Modifier.weight(1f))
            Text(
                text = UiStrings.t(lang, "posters_count", "n" to total.toString()),
                color = PaperHi.copy(alpha = 0.8f),
                fontSize = 11.sp,
                fontWeight = FontWeight.ExtraBold,
            )
        }
        Text(
            text = UiStrings.t(lang, "posters_title"),
            fontFamily = YammDisplay,
            fontSize = 32.sp,
            lineHeight = 32.sp,
            fontWeight = FontWeight.Black,
            color = PaperHi,
        )
        Text(
            text = UiStrings.t(lang, "posters_sub"),
            fontSize = 12.5.sp,
            lineHeight = 17.sp,
            fontWeight = FontWeight.SemiBold,
            color = PaperHi.copy(alpha = 0.82f),
        )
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
