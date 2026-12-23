@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)

package app.yammit.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.AddCircleOutline
import androidx.compose.material.icons.outlined.ArrowDropDown
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Cloud
import androidx.compose.material.icons.outlined.LocalCafe
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.SwapVert
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material.icons.outlined.WaterDrop
import androidx.compose.material.icons.outlined.WbSunny
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.Categorize
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.EventLinks
import app.yammit.data.Places
import app.yammit.data.SortKey
import app.yammit.data.TimeRange
import app.yammit.data.UiStrings
import app.yammit.data.WeatherApi
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

@Composable
fun EventsScreen(vm: PublicViewModel, onEnableNotifications: () -> Unit) {
    var showFilters by remember { mutableStateOf(false) }
    var showCoffee by remember { mutableStateOf(false) }
    val lang = vm.lang
    val context = LocalContext.current
    val listState = rememberLazyListState()

    val isSearching = vm.query.isNotBlank()
    val isFiltering = vm.activeFilterCount > 0 || isSearching
    val hotEvents = vm.hotEvents

    LaunchedEffect(vm.currentPage) {
        listState.scrollToItem(0)
    }

    PullToRefreshBox(
        isRefreshing = vm.refreshing,
        onRefresh = {
            vm.refresh()
            vm.loadWeather(force = true)
        },
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            contentPadding = PaddingValues(bottom = 28.dp),
        ) {
            item(key = "hero") {
                HeroHeader(vm = vm, totalCount = vm.visibleEvents.size, compact = isSearching)
            }

            if (!vm.notificationsAllowed && !isSearching) {
                item(key = "notif_banner") {
                    NoticeBanner(
                        text = UiStrings.t(lang, "notifications_off_banner"),
                        actionLabel = UiStrings.t(lang, "enable"),
                        onAction = onEnableNotifications,
                        modifier = Modifier.padding(horizontal = 14.dp),
                    )
                }
            }

            // 4 riquadri rapidi + tasti brunch delle vigilie + fascia zone: nascosti mentre si cerca testo così
            // i risultati compaiono subito sotto la barra di ricerca anche con la tastiera aperta.
            if (!vm.loading && vm.events.isNotEmpty() && !isSearching) {
                item(key = "quick_windows") {
                    QuickWindowsGrid(
                        lang = lang,
                        selected = vm.range,
                        todayCount = vm.todayCount,
                        tonightCount = vm.tonightCount,
                        tomorrowCount = vm.tomorrowCount,
                        weekendCount = vm.weekendCount,
                        onSelect = { target ->
                            vm.updateRange(if (vm.range == target) TimeRange.UPCOMING else target)
                        },
                        modifier = Modifier.padding(horizontal = 14.dp),
                    )
                }

                if (vm.brunchVigilie.isNotEmpty()) {
                    item(key = "brunch_vigilie") {
                        BrunchVigilieGrid(vm = vm, modifier = Modifier.padding(horizontal = 14.dp))
                    }
                }

                // Fascia rapida Zona / paese: Penisola Sorrentina, Costiera Amalfitana e comuni principali
                item(key = "quick_places") {
                    QuickPlaceRail(vm = vm)
                }
            }

            // Striscia Meteo live & Satellite + Swipe Night solo sulla vista non filtrata
            if (!isFiltering && !vm.loading) {
                item(key = "bento") {
                    BentoRow(
                        vm = vm,
                        onDiscover = { vm.openDiscover() },
                        onWeather = { vm.openWeather() },
                    )
                }
            }

            if (vm.refreshing) {
                item(key = "refreshing") {
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth().height(5.dp),
                        color = Vermiglio,
                        trackColor = Paper2,
                    )
                }
            }

            if (vm.loadError && vm.events.isNotEmpty()) {
                item(key = "load_error_banner") {
                    ErrorCard(
                        message = UiStrings.t(lang, "network_error"),
                        retryLabel = UiStrings.t(lang, "retry"),
                        onRetry = { vm.refresh() },
                        modifier = Modifier.padding(horizontal = 14.dp),
                    )
                }
            }

            if (!vm.loading && vm.events.isNotEmpty()) {
                if (isFiltering) {
                    item(key = "active_filter_banner") {
                        ActiveFilterBanner(
                            vm = vm,
                            shownCount = vm.filteredCount,
                            modifier = Modifier.padding(horizontal = 14.dp),
                        )
                    }
                } else if (hotEvents.isNotEmpty()) {
                    item(key = "hot") {
                        HotRail(vm = vm, events = hotEvents)
                    }
                }
                if (!isSearching) {
                    item(key = "vibes") {
                        VibesRail(vm)
                    }
                }
                item(key = "toolbar") {
                    ResultsToolbar(
                        vm = vm,
                        onOpenFilters = { showFilters = true },
                        onCycleSort = {
                            vm.updateSort(
                                when (vm.sort) {
                                    SortKey.NEXT -> SortKey.RECENT
                                    SortKey.RECENT -> SortKey.ALPHA
                                    SortKey.ALPHA -> SortKey.NEXT
                                },
                            )
                        },
                    )
                }
            }

            when {
                vm.loading && vm.events.isEmpty() -> {
                    item(key = "loading") {
                        LoadingCard(
                            UiStrings.t(lang, "loading"),
                            modifier = Modifier.padding(horizontal = 14.dp),
                        )
                    }
                }
                vm.loadError && vm.events.isEmpty() -> {
                    item(key = "error") {
                        ErrorCard(
                            message = UiStrings.t(lang, "network_error"),
                            retryLabel = UiStrings.t(lang, "retry"),
                            onRetry = { vm.refresh() },
                            modifier = Modifier.padding(horizontal = 14.dp),
                        )
                    }
                }
                else -> {
                    val list = vm.pagedEvents
                    if (list.isEmpty()) {
                        val otherMatches = if (isSearching) vm.queryOnlyMatchCount else 0
                        item(key = "empty") {
                            if (otherMatches > 0) {
                                EmptyState(
                                    title = UiStrings.t(
                                        lang,
                                        "search_other_filters",
                                        "n" to otherMatches.toString(),
                                        "q" to vm.query.trim(),
                                    ),
                                    modifier = Modifier.padding(horizontal = 14.dp),
                                    actionLabel = UiStrings.t(
                                        lang,
                                        "search_show_all_matches",
                                        "n" to otherMatches.toString(),
                                    ),
                                    onAction = { vm.clearNonQueryFilters() },
                                )
                            } else {
                                EmptyState(
                                    title = UiStrings.t(lang, "no_events"),
                                    modifier = Modifier.padding(horizontal = 14.dp),
                                    actionLabel = if (isFiltering) UiStrings.t(lang, "clear_filters") else null,
                                    onAction = if (isFiltering) ({ vm.clearFilters() }) else null,
                                )
                            }
                        }
                    } else {
                        val featured = vm.currentPage == 0 && list.isNotEmpty()
                        if (featured) {
                            item(key = "featured_${list[0].key}") {
                                EventListRow(
                                    vm = vm,
                                    events = listOf(list[0]),
                                    modifier = Modifier.padding(horizontal = 14.dp),
                                )
                            }
                        }
                        val rest = if (featured) list.drop(1) else list
                        val rows = rest.chunked(2)
                        items(rows, key = { row -> row.joinToString("|") { it.key } }) { row ->
                            EventListRow(
                                vm = vm,
                                events = row,
                                modifier = Modifier.padding(horizontal = 14.dp),
                            )
                        }
                        if (vm.pageCount > 1) {
                            item(key = "pager") {
                                PageControls(
                                    page = vm.currentPage,
                                    pageCount = vm.pageCount,
                                    lang = lang,
                                    onPrev = { vm.goToPage(vm.currentPage - 1) },
                                    onNext = { vm.goToPage(vm.currentPage + 1) },
                                    modifier = Modifier.padding(horizontal = 14.dp),
                                )
                            }
                        }
                        item(key = "report_footer") {
                            ReportEventBanner(
                                lang = lang,
                                onClick = { openExternalUrl(context, "${EventLinks.SITE_ORIGIN}/#/cosa-e") },
                                modifier = Modifier.padding(horizontal = 14.dp),
                            )
                        }
                        item(key = "coffee_footer") {
                            CoffeeFooterBanner(
                                lang = lang,
                                onClick = { showCoffee = true },
                                modifier = Modifier.padding(horizontal = 14.dp),
                            )
                        }
                    }
                }
            }
        }
    }

    if (showCoffee) {
        val coffeeSheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showCoffee = false },
            sheetState = coffeeSheet,
            containerColor = Paper,
            shape = RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 24.dp)
                    .navigationBarsPadding(),
            ) {
                CoffeeSupportCard(vm = vm)
            }
        }
    }

    if (showFilters) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showFilters = false },
            sheetState = sheetState,
            containerColor = Paper,
            shape = RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp),
        ) {
            FilterSheetContent(vm, onClose = { showFilters = false })
        }
    }
}

@Composable
private fun BrunchVigilieGrid(vm: PublicViewModel, modifier: Modifier = Modifier) {
    val lang = vm.lang
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (shortcut in vm.brunchVigilie) {
            WindowCounterCard(
                label = UiStrings.t(lang, shortcut.labelKey),
                count = shortcut.count,
                active = vm.isBrunchVigiliaActive(shortcut.date),
                accentBg = Color(0xFF73480B),
                accentFg = PaperHi,
                onClick = { vm.toggleBrunchVigilia(shortcut.date) },
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun QuickWindowsGrid(
    lang: String,
    selected: TimeRange,
    todayCount: Int,
    tonightCount: Int,
    tomorrowCount: Int,
    weekendCount: Int,
    onSelect: (TimeRange) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            WindowCounterCard(
                label = UiStrings.t(lang, "range_today"),
                count = todayCount,
                active = selected == TimeRange.TODAY,
                accentBg = Vermiglio,
                accentFg = PaperHi,
                onClick = { onSelect(TimeRange.TODAY) },
                modifier = Modifier.weight(1f),
            )
            WindowCounterCard(
                label = UiStrings.t(lang, "range_tonight"),
                count = tonightCount,
                active = selected == TimeRange.TONIGHT,
                accentBg = Ink,
                accentFg = Limone,
                onClick = { onSelect(TimeRange.TONIGHT) },
                modifier = Modifier.weight(1f),
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            WindowCounterCard(
                label = UiStrings.t(lang, "range_tomorrow"),
                count = tomorrowCount,
                active = selected == TimeRange.TOMORROW,
                accentBg = Foglia,
                accentFg = PaperHi,
                onClick = { onSelect(TimeRange.TOMORROW) },
                modifier = Modifier.weight(1f),
            )
            WindowCounterCard(
                label = UiStrings.t(lang, "weekend_short"),
                count = weekendCount,
                active = selected == TimeRange.WEEKEND,
                accentBg = Limone,
                accentFg = Ink,
                onClick = { onSelect(TimeRange.WEEKEND) },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun WindowCounterCard(
    label: String,
    count: Int,
    active: Boolean,
    accentBg: Color,
    accentFg: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(14.dp)
    Row(
        modifier = modifier
            .hardShadow(radius = 14.dp, offset = if (active) 3.dp else 2.dp)
            .clip(shape)
            .background(if (active) accentBg else PaperHi)
            .border(1.5.dp, Ink, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 11.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            text = label,
            fontFamily = YammDisplay,
            fontSize = 15.sp,
            fontWeight = FontWeight.Black,
            color = if (active) accentFg else Ink,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.width(6.dp))
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = if (active) PaperHi else accentBg,
            border = BorderStroke(1.2.dp, Ink),
        ) {
            Text(
                text = count.toString(),
                fontFamily = YammDisplay,
                fontSize = 14.sp,
                fontWeight = FontWeight.Black,
                color = if (active) Ink else accentFg,
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            )
        }
    }
}

@Composable
private fun QuickPlaceRail(vm: PublicViewModel) {
    val lang = vm.lang
    val areaCounts = vm.quickAreaCounts
    val townCounts = vm.quickTownCounts

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(7.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // Tutti
            val allActive = vm.place.isBlank()
            YammChip(
                text = "${UiStrings.t(lang, "range_all")} · ${vm.placeBaseCount}",
                selected = allActive,
                onClick = { vm.updatePlace("") },
                selectedColor = Limone,
            )
            // Macro-zone in evidenza (Penisola Sorrentina, Costiera Amalfitana)
            for ((areaName, count) in areaCounts) {
                val active = vm.place.isNotBlank() && Places.normalize(vm.place) == Places.normalize(areaName)
                val shape = RoundedCornerShape(50)
                Surface(
                    modifier = Modifier.clickable { vm.updatePlace(if (active) "" else areaName) },
                    shape = shape,
                    color = if (active) Vermiglio else Limone,
                    border = BorderStroke(1.5.dp, Ink),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Icon(
                            Icons.Outlined.Place,
                            contentDescription = null,
                            tint = if (active) Limone else Vermiglio,
                            modifier = Modifier.size(14.dp),
                        )
                        Text(
                            text = "$areaName · $count",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Black,
                            color = if (active) PaperHi else Ink,
                            maxLines = 1,
                        )
                    }
                }
            }
            // Singoli paesi principali
            for ((town, count) in townCounts) {
                val active = vm.place.isNotBlank() && Places.normalize(vm.place) == Places.normalize(town)
                YammChip(
                    text = "$town $count",
                    selected = active,
                    onClick = { vm.updatePlace(if (active) "" else town) },
                    selectedColor = Limone,
                )
            }
        }
    }
}

@Composable
private fun ActiveFilterBanner(
    vm: PublicViewModel,
    shownCount: Int,
    modifier: Modifier = Modifier,
) {
    val lang = vm.lang
    val customDay = vm.fromDate?.takeIf { vm.range == TimeRange.CUSTOM && it == vm.toDate }
    val activeRangeText = customDay?.let { EventDates.formatDay(it, lang) } ?: rangeLabel(lang, vm.range)
    val parts = buildList {
        vm.categoryKey?.let { add(Categorize.label(lang, it)) }
        if (vm.place.isNotBlank()) add(vm.place)
        if (vm.range != TimeRange.UPCOMING) add(activeRangeText)
        if (vm.query.isNotBlank()) add("“${vm.query.trim()}”")
    }
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow(radius = 18.dp, offset = 3.dp, color = Vermiglio)
            .clip(shape)
            .background(Ink)
            .border(1.5.dp, Ink, shape)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = parts.joinToString(" · ").ifBlank { UiStrings.t(lang, "filters") },
                fontFamily = YammDisplay,
                fontSize = 16.sp,
                lineHeight = 19.sp,
                fontWeight = FontWeight.Black,
                color = Limone,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(8.dp))
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = PaperHi.copy(alpha = 0.14f),
                border = BorderStroke(1.dp, PaperHi.copy(alpha = 0.35f)),
            ) {
                Text(
                    text = UiStrings.t(lang, "results_count", "n" to shownCount.toString()),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = PaperHi,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                )
            }
        }
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (vm.place.isNotBlank()) {
                RemovableDarkPill(text = vm.place, onRemove = { vm.updatePlace("") })
            }
            vm.categoryKey?.let { key ->
                RemovableDarkPill(text = Categorize.label(lang, key), onRemove = { vm.setCategory(null) })
            }
            if (vm.range != TimeRange.UPCOMING) {
                RemovableDarkPill(text = activeRangeText, onRemove = { vm.updateRange(TimeRange.UPCOMING) })
            }
            if (vm.query.isNotBlank()) {
                RemovableDarkPill(text = "“${vm.query.trim()}”", onRemove = { vm.updateQuery("") })
            }
            Surface(
                modifier = Modifier.clickable { vm.clearFilters() },
                shape = RoundedCornerShape(50),
                color = Limone,
            ) {
                Text(
                    text = UiStrings.t(lang, "show_all"),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                )
            }
        }
    }
}

@Composable
private fun RemovableDarkPill(text: String, onRemove: () -> Unit) {
    Surface(
        modifier = Modifier.clickable(onClick = onRemove),
        shape = RoundedCornerShape(50),
        color = Vermiglio,
        border = BorderStroke(1.dp, PaperHi.copy(alpha = 0.45f)),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(text = text, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperHi, maxLines = 1)
            Icon(Icons.Outlined.Close, contentDescription = null, tint = PaperHi, modifier = Modifier.size(13.dp))
        }
    }
}

@Composable
private fun ReportEventBanner(
    lang: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(18.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow(radius = 18.dp, offset = 3.dp)
            .clip(shape)
            .background(Limone)
            .border(1.5.dp, Ink, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 13.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(Ink)
                .border(1.3.dp, Ink, RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Outlined.AddCircleOutline,
                contentDescription = null,
                tint = Limone,
                modifier = Modifier.size(20.dp),
            )
        }
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = UiStrings.t(lang, "report_event_title"),
                fontFamily = YammDisplay,
                fontSize = 15.sp,
                fontWeight = FontWeight.Black,
                color = Ink,
                maxLines = 1,
            )
            Text(
                text = UiStrings.t(lang, "report_event_sub"),
                fontSize = 11.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = Ink.copy(alpha = 0.82f),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.width(8.dp))
        Icon(
            imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
            contentDescription = null,
            tint = Ink,
            modifier = Modifier.size(18.dp),
        )
    }
}

@Composable
private fun CoffeeFooterBanner(
    lang: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(18.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow(radius = 18.dp, offset = 3.dp)
            .clip(shape)
            .background(PaperHi)
            .border(1.5.dp, Ink, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 13.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(Limone)
                .border(1.3.dp, Ink, RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Outlined.LocalCafe,
                contentDescription = null,
                tint = Ink,
                modifier = Modifier.size(20.dp),
            )
        }
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = UiStrings.t(lang, "coffee_title"),
                fontFamily = YammDisplay,
                fontSize = 15.sp,
                fontWeight = FontWeight.Black,
                color = Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = UiStrings.t(lang, "coffee_banner_sub"),
                fontSize = 11.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = InkSoft,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.width(8.dp))
        Icon(
            imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
            contentDescription = null,
            tint = Vermiglio,
            modifier = Modifier.size(18.dp),
        )
    }
}

@Composable
private fun HeroHeader(vm: PublicViewModel, totalCount: Int, compact: Boolean = false) {
    val lang = vm.lang
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clipToBounds()
            .background(Ink),
    ) {
        Canvas(Modifier.matchParentSize()) {
            drawCircle(
                color = Limone.copy(alpha = 0.14f),
                radius = size.width * 0.34f,
                center = Offset(size.width * 0.96f, 0f),
            )
            drawCircle(
                color = Terracotta.copy(alpha = 0.42f),
                radius = size.width * 0.2f,
                center = Offset(size.width * 0.04f, size.height * 0.92f),
            )
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 16.dp, end = 16.dp, top = if (compact) 10.dp else 14.dp, bottom = if (compact) 12.dp else 15.dp),
            verticalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            if (!compact) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = Limone,
                        border = BorderStroke(1.2.dp, Ink),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Box(
                                Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(Vermiglio),
                            )
                            Text(
                                text = UiStrings.t(lang, "hero_kicker"),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Black,
                                letterSpacing = 0.7.sp,
                                color = Ink,
                            )
                        }
                    }
                    Spacer(Modifier.weight(1f))
                    Text(
                        text = UiStrings.t(lang, "results_count", "n" to totalCount.toString()),
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = PaperHi.copy(alpha = 0.88f),
                    )
                }
                Text(
                    text = UiStrings.t(lang, "hero_title").replace('\n', ' '),
                    fontFamily = YammDisplay,
                    fontSize = 26.sp,
                    lineHeight = 28.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = (-0.5).sp,
                    color = PaperHi,
                )
            }
            HeroSearch(vm)
        }
    }
}

@Composable
private fun HeroSearch(vm: PublicViewModel) {
    val lang = vm.lang
    val focusManager = LocalFocusManager.current
    val shape = RoundedCornerShape(14.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(PaperHi)
            .border(1.5.dp, Ink, shape)
            .padding(start = 12.dp, end = 4.dp, top = 2.dp, bottom = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            Icons.Outlined.Search,
            contentDescription = null,
            tint = Ink,
            modifier = Modifier.size(19.dp),
        )
        Spacer(Modifier.width(8.dp))
        Box(
            modifier = Modifier
                .weight(1f)
                .padding(vertical = 10.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            if (vm.query.isEmpty()) {
                Text(
                    text = UiStrings.t(lang, "search_hint"),
                    color = InkFaint,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            BasicTextField(
                value = vm.query,
                onValueChange = { vm.updateQuery(it) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { focusManager.clearFocus() }),
                textStyle = TextStyle(
                    color = Ink,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                ),
                cursorBrush = SolidColor(Vermiglio),
                modifier = Modifier.fillMaxWidth(),
            )
        }
        if (vm.query.isNotBlank()) {
            IconButton(
                onClick = { vm.updateQuery("") },
                modifier = Modifier.size(38.dp),
            ) {
                Icon(
                    Icons.Outlined.Close,
                    contentDescription = UiStrings.t(lang, "clear_filters"),
                    tint = Ink,
                    modifier = Modifier.size(18.dp),
                )
            }
        }
    }
}

@Composable
private fun BentoRow(
    vm: PublicViewModel,
    onDiscover: () -> Unit,
    onWeather: () -> Unit,
) {
    val lang = vm.lang
    val spot = vm.weatherSpots.firstOrNull()
    val rainSpots = vm.weatherSpots.count { it.rain > 0 }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp)
            .height(IntrinsicSize.Max),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        val shape = RoundedCornerShape(18.dp)
        // Swipe night
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .hardShadow(radius = 18.dp, offset = 3.dp)
                .clip(shape)
                .background(Terracotta)
                .border(1.5.dp, Ink, shape)
                .clickable(onClick = onDiscover)
                .padding(13.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Icon(
                    Icons.Outlined.AutoAwesome,
                    contentDescription = null,
                    tint = Limone,
                    modifier = Modifier.size(22.dp),
                )
                Surface(shape = RoundedCornerShape(50), color = Ink) {
                    Text(
                        text = "SWIPE",
                        color = Limone,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Black,
                        letterSpacing = 0.6.sp,
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                    )
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(
                text = UiStrings.t(lang, "discover_cta_title"),
                fontFamily = YammDisplay,
                color = PaperHi,
                fontSize = 18.sp,
                lineHeight = 20.sp,
                fontWeight = FontWeight.Black,
            )
            Spacer(Modifier.height(3.dp))
            Text(
                text = UiStrings.t(lang, "discover_cta_hint"),
                color = PaperHi.copy(alpha = 0.9f),
                fontSize = 11.sp,
                lineHeight = 14.5.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }

        // Meteo & Satellite live
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .hardShadow(radius = 18.dp, offset = 3.dp)
                .clip(shape)
                .background(PaperHi)
                .border(1.5.dp, Ink, shape)
                .clickable(onClick = onWeather)
                .padding(13.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Icon(
                    imageVector = when {
                        spot == null -> Icons.Outlined.Cloud
                        spot.rain > 0 || WeatherApi.isRainCode(spot.code) -> Icons.Outlined.WaterDrop
                        spot.code == 0 -> Icons.Outlined.WbSunny
                        else -> Icons.Outlined.Cloud
                    },
                    contentDescription = null,
                    tint = if (spot != null && spot.rain > 0) Vermiglio else Foglia,
                    modifier = Modifier.size(22.dp),
                )
                Surface(
                    shape = RoundedCornerShape(50),
                    color = Limone,
                    border = BorderStroke(1.dp, Ink),
                ) {
                    Text(
                        text = UiStrings.t(lang, "weather_strip_cta").uppercase(),
                        color = Ink,
                        fontSize = 8.5.sp,
                        fontWeight = FontWeight.Black,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
                    )
                }
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = spot?.let { "${it.temp}° ${it.place}" } ?: UiStrings.t(lang, "weather_title"),
                fontFamily = YammDisplay,
                color = Ink,
                fontSize = 17.sp,
                lineHeight = 19.sp,
                fontWeight = FontWeight.Black,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(3.dp))
            Text(
                text = when {
                    spot == null -> UiStrings.t(lang, "weather_sub")
                    rainSpots > 0 -> "${WeatherApi.skyLabel(spot.code, lang)} · $rainSpots ${UiStrings.t(lang, "weather_rain").lowercase()}"
                    else -> "${WeatherApi.skyLabel(spot.code, lang)} · ${spot.wind} km/h"
                },
                color = if (rainSpots > 0) Vermiglio else InkSoft,
                fontSize = 11.sp,
                lineHeight = 14.5.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun HotRail(vm: PublicViewModel, events: List<Event>) {
    val lang = vm.lang
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SectionTitle(
            title = UiStrings.t(lang, "hot_title"),
            badge = events.size.toString(),
            accent = Vermiglio,
            modifier = Modifier.padding(horizontal = 14.dp),
        )
        LazyRow(
            contentPadding = PaddingValues(horizontal = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            items(events, key = { it.key }) { event ->
                HotPosterCard(vm, event)
            }
        }
    }
}

@Composable
private fun HotPosterCard(vm: PublicViewModel, event: Event) {
    val lang = vm.lang
    val display = vm.displayEvent(event)
    val category = Categorize.of(event.title, event.description)
    val shape = RoundedCornerShape(20.dp)
    Box(
        modifier = Modifier
            .width(204.dp)
            .height(262.dp)
            .hardShadow(radius = 20.dp, offset = 3.dp)
            .clip(shape)
            .background(Paper2)
            .border(1.5.dp, Ink, shape)
            .clickable { vm.openEvent(event) },
    ) {
        val poster = EventLinks.posterUrl(event.photoUrl)
        if (poster != null) {
            PosterImage(
                url = poster,
                modifier = Modifier.fillMaxSize(),
                contentDescription = display.title,
                contentScale = ContentScale.Crop,
                maxSize = 540,
                fallback = { StandardPoster(event, display, lang, Modifier.fillMaxSize()) },
            )
        } else {
            StandardPoster(event, display, lang, Modifier.fillMaxSize())
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0f to Ink.copy(alpha = 0.28f),
                        0.4f to Color.Transparent,
                        0.62f to Ink.copy(alpha = 0.8f),
                        1f to Ink,
                    ),
                ),
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter)
                .padding(8.dp),
            verticalAlignment = Alignment.Top,
        ) {
            EventStatusPill(event, lang)
            Spacer(Modifier.weight(1f))
            FavoriteBubble(
                isFavorite = event.key in vm.favorites,
                lang = lang,
                onClick = { vm.toggleFavorite(event) },
                size = 34.dp,
                background = PaperHi.copy(alpha = 0.94f),
            )
        }
        Column(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth()
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            CategoryPill(category, lang)
            Text(
                text = display.title,
                fontFamily = YammDisplay,
                color = PaperHi,
                fontSize = 16.sp,
                lineHeight = 17.5.sp,
                fontWeight = FontWeight.Black,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Outlined.Schedule,
                    contentDescription = null,
                    tint = Limone,
                    modifier = Modifier.size(13.dp),
                )
                Spacer(Modifier.width(4.dp))
                Text(
                    text = EventDates.shortRange(event, lang),
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = PaperHi,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            if (display.location.isNotBlank()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Outlined.Place,
                        contentDescription = null,
                        tint = PaperHi.copy(alpha = 0.8f),
                        modifier = Modifier.size(13.dp),
                    )
                    Spacer(Modifier.width(4.dp))
                    Text(
                        text = display.location,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = PaperHi.copy(alpha = 0.9f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@Composable
private fun VibesRail(vm: PublicViewModel) {
    val lang = vm.lang
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SectionTitle(
            title = UiStrings.t(lang, "vibes_title"),
            accent = Terracotta,
            modifier = Modifier.padding(horizontal = 14.dp),
        )
        LazyRow(
            contentPadding = PaddingValues(horizontal = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item(key = "vibe_all") {
                YammChip(
                    text = UiStrings.t(lang, "range_all"),
                    selected = vm.categoryKey == null,
                    onClick = { vm.setCategory(null) },
                )
            }
            items(Categorize.CATEGORIES, key = { it.key }) { cat ->
                val selected = vm.categoryKey == cat.key
                YammChip(
                    text = Categorize.label(lang, cat.key),
                    selected = selected,
                    onClick = { vm.setCategory(if (selected) null else cat.key) },
                    dotColor = Color(cat.color),
                    selectedColor = Limone,
                )
            }
        }
    }
}

@Composable
private fun ResultsToolbar(
    vm: PublicViewModel,
    onOpenFilters: () -> Unit,
    onCycleSort: () -> Unit,
) {
    val lang = vm.lang
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                text = UiStrings.t(lang, "results_count", "n" to vm.filteredCount.toString()),
                style = androidx.compose.material3.MaterialTheme.typography.titleLarge,
                color = Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = sortLabel(lang, vm.sort),
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                color = InkFaint,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        ToolbarButton(
            icon = Icons.Outlined.SwapVert,
            label = UiStrings.t(lang, "sort"),
            emphasized = false,
            onClick = onCycleSort,
        )
        ToolbarButton(
            icon = Icons.Outlined.Tune,
            label = UiStrings.t(lang, "filters"),
            badge = vm.activeFilterCount.takeIf { it > 0 },
            emphasized = vm.activeFilterCount > 0,
            onClick = onOpenFilters,
        )
    }
}

@Composable
private fun ToolbarButton(
    icon: ImageVector,
    label: String,
    badge: Int? = null,
    emphasized: Boolean,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(50)
    Surface(
        modifier = Modifier
            .clip(shape)
            .clickable(onClick = onClick),
        shape = shape,
        color = if (emphasized) Ink else PaperHi,
        border = BorderStroke(1.5.dp, Ink),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(
                icon,
                contentDescription = null,
                tint = if (emphasized) Limone else Ink,
                modifier = Modifier.size(16.dp),
            )
            Text(
                text = label,
                color = if (emphasized) Limone else Ink,
                fontSize = 12.sp,
                fontWeight = FontWeight.Black,
                maxLines = 1,
            )
            if (badge != null && badge > 0) {
                Surface(
                    shape = CircleShape,
                    color = Vermiglio,
                    border = BorderStroke(1.dp, Ink),
                ) {
                    Text(
                        text = badge.toString(),
                        color = PaperHi,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Black,
                        modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun FilterSheetContent(vm: PublicViewModel, onClose: () -> Unit) {
    val lang = vm.lang
    var placeMenu by remember { mutableStateOf(false) }
    var picking by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp)
            .padding(bottom = 22.dp)
            .navigationBarsPadding(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = UiStrings.t(lang, "filters"),
                    style = androidx.compose.material3.MaterialTheme.typography.headlineMedium,
                    color = Ink,
                    fontSize = 26.sp,
                )
                Text(
                    text = UiStrings.t(lang, "results_count", "n" to vm.filteredCount.toString()),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = InkSoft,
                )
            }
            Surface(
                modifier = Modifier
                    .size(40.dp)
                    .clip(CircleShape)
                    .clickable(onClick = onClose),
                shape = CircleShape,
                color = PaperHi,
                border = BorderStroke(1.5.dp, Ink),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        Icons.Outlined.Close,
                        contentDescription = UiStrings.t(lang, "done"),
                        tint = Ink,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }
        }

        FieldLabel(UiStrings.t(lang, "when"))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            for (r in TimeRange.entries) {
                YammChip(
                    text = rangeLabel(lang, r),
                    selected = vm.range == r,
                    onClick = { vm.updateRange(r) },
                    selectedColor = Limone,
                )
            }
        }
        if (vm.range == TimeRange.CUSTOM) {
            DateField(
                label = UiStrings.t(lang, "from_date"),
                date = vm.fromDate,
                lang = lang,
                onPick = { picking = "from" },
                onClear = { vm.updateFromDate(null) },
            )
            DateField(
                label = UiStrings.t(lang, "to_date"),
                date = vm.toDate,
                lang = lang,
                onPick = { picking = "to" },
                onClear = { vm.updateToDate(null) },
            )
        }
        val brunchVigilie = vm.brunchVigilie
        if (brunchVigilie.isNotEmpty()) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                for (shortcut in brunchVigilie) {
                    YammChip(
                        text = UiStrings.t(lang, shortcut.labelKey),
                        selected = vm.isBrunchVigiliaActive(shortcut.date),
                        onClick = { vm.toggleBrunchVigilia(shortcut.date) },
                        dotColor = Color(0xFF73480B),
                        selectedColor = Limone,
                    )
                }
            }
        }

        FieldLabel(UiStrings.t(lang, "category"))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            YammChip(
                text = UiStrings.t(lang, "all_categories"),
                selected = vm.categoryKey == null,
                onClick = { vm.setCategory(null) },
                selectedColor = Limone,
            )
            for (cat in Categorize.CATEGORIES) {
                val selected = vm.categoryKey == cat.key
                YammChip(
                    text = Categorize.label(lang, cat.key),
                    selected = selected,
                    onClick = { vm.setCategory(if (selected) null else cat.key) },
                    dotColor = Color(cat.color),
                    selectedColor = Limone,
                )
            }
        }

        FieldLabel(UiStrings.t(lang, "zone_place_label"))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            for (area in Places.AREAS) {
                val on = vm.place.isNotBlank() && Places.normalize(vm.place) == Places.normalize(area.name)
                YammChip(
                    text = area.name,
                    selected = on,
                    onClick = { vm.updatePlace(if (on) "" else area.name) },
                    selectedColor = Limone,
                    dotColor = Vermiglio,
                )
            }
        }
        Box(Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { placeMenu = true },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.5.dp, Ink),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 12.dp),
            ) {
                Text(
                    text = vm.place.ifBlank { UiStrings.t(lang, "all_places") },
                    color = Ink,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Icon(Icons.Outlined.ArrowDropDown, contentDescription = null, tint = Ink)
            }
            DropdownMenu(
                expanded = placeMenu,
                onDismissRequest = { placeMenu = false },
                modifier = Modifier.heightIn(max = 340.dp),
            ) {
                DropdownMenuItem(
                    text = { Text(UiStrings.t(lang, "all_places"), fontWeight = FontWeight.Bold) },
                    onClick = {
                        vm.updatePlace("")
                        placeMenu = false
                    },
                )
                for (area in Places.AREAS) {
                    DropdownMenuItem(
                        text = { Text(area.name, fontWeight = FontWeight.Black, color = Vermiglio) },
                        onClick = {
                            vm.updatePlace(area.name)
                            placeMenu = false
                        },
                    )
                }
                for (p in vm.activePlaces) {
                    DropdownMenuItem(
                        text = { Text(p) },
                        onClick = {
                            vm.updatePlace(p)
                            placeMenu = false
                        },
                    )
                }
            }
        }

        FieldLabel(UiStrings.t(lang, "sort"))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            for (s in SortKey.entries) {
                YammChip(
                    text = sortLabel(lang, s),
                    selected = vm.sort == s,
                    onClick = { vm.updateSort(s) },
                    selectedColor = Limone,
                )
            }
        }

        Spacer(Modifier.height(4.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { vm.clearFilters() },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(50),
                border = BorderStroke(1.5.dp, Ink),
                contentPadding = PaddingValues(vertical = 12.dp),
            ) {
                Text(
                    UiStrings.t(lang, "clear_filters"),
                    fontWeight = FontWeight.Black,
                    color = Ink,
                    maxLines = 1,
                )
            }
            Button(
                onClick = onClose,
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(50),
                colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Limone),
                contentPadding = PaddingValues(vertical = 12.dp),
            ) {
                Text(UiStrings.t(lang, "done"), fontWeight = FontWeight.Black, maxLines = 1)
            }
        }
    }

    val activePick = picking
    if (activePick != null) {
        key(activePick) {
            val initial = (if (activePick == "from") vm.fromDate else vm.toDate)
                ?.atStartOfDay(ZoneOffset.UTC)?.toInstant()?.toEpochMilli()
            val dateState = rememberDatePickerState(initialSelectedDateMillis = initial)
            DatePickerDialog(
                onDismissRequest = { picking = null },
                confirmButton = {
                    TextButton(onClick = {
                        val picked = dateState.selectedDateMillis?.let {
                            Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate()
                        }
                        if (activePick == "from") vm.updateFromDate(picked) else vm.updateToDate(picked)
                        picking = null
                    }) {
                        Text(UiStrings.t(lang, "save"), color = Vermiglio, fontWeight = FontWeight.Black)
                    }
                },
                dismissButton = {
                    TextButton(onClick = { picking = null }) {
                        Text(UiStrings.t(lang, "cancel"), color = InkSoft)
                    }
                },
            ) {
                DatePicker(state = dateState)
            }
        }
    }
}

@Composable
private fun DateField(
    label: String,
    date: LocalDate?,
    lang: String,
    onPick: () -> Unit,
    onClear: () -> Unit,
) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        OutlinedButton(
            onClick = onPick,
            modifier = Modifier.weight(1f),
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.5.dp, Ink),
        ) {
            Icon(Icons.Outlined.CalendarMonth, contentDescription = null, modifier = Modifier.size(16.dp), tint = Ink)
            Spacer(Modifier.width(8.dp))
            Text(
                text = if (date == null) label else "$label: ${EventDates.formatDay(date, lang)}",
                fontWeight = FontWeight.Bold,
                color = Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (date != null) {
            IconButton(onClick = onClear) {
                Icon(Icons.Outlined.Close, contentDescription = UiStrings.t(lang, "clear_filters"), tint = InkSoft)
            }
        }
    }
}

private fun rangeLabel(lang: String, range: TimeRange): String = when (range) {
    TimeRange.UPCOMING -> UiStrings.t(lang, "range_upcoming")
    TimeRange.TODAY -> UiStrings.t(lang, "range_today")
    TimeRange.TONIGHT -> UiStrings.t(lang, "range_tonight")
    TimeRange.TOMORROW -> UiStrings.t(lang, "range_tomorrow")
    TimeRange.WEEKEND -> UiStrings.t(lang, "range_weekend")
    TimeRange.NEXT_WEEK -> UiStrings.t(lang, "range_week")
    TimeRange.CUSTOM -> UiStrings.t(lang, "range_custom")
}

private fun sortLabel(lang: String, sort: SortKey): String = when (sort) {
    SortKey.NEXT -> UiStrings.t(lang, "sort_next")
    SortKey.RECENT -> UiStrings.t(lang, "sort_recent")
    SortKey.ALPHA -> UiStrings.t(lang, "sort_alpha")
}
