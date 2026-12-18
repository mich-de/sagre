@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)

package app.yammit.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.ArrowDropDown
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Search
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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.Categorize
import app.yammit.data.Event
import app.yammit.data.EventCategory
import app.yammit.data.EventDates
import app.yammit.data.EventLinks
import app.yammit.data.SortKey
import app.yammit.data.TimeRange
import app.yammit.data.UiStrings
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

@Composable
fun EventCard(
    event: Event,
    display: Event,
    category: EventCategory,
    lang: String,
    isFavorite: Boolean,
    hasReminders: Boolean,
    onClick: () -> Unit,
    onToggleFavorite: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.fillMaxWidth().clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = PaperHi,
        border = BorderStroke(1.2.dp, Ink.copy(alpha = 0.15f)),
    ) {
        Row(Modifier.padding(10.dp), verticalAlignment = Alignment.Top) {
            PosterImage(
                url = EventLinks.posterUrl(event.photoUrl),
                modifier = Modifier.width(86.dp).height(112.dp).clip(RoundedCornerShape(6.dp)),
                contentDescription = display.title,
                maxSize = 360,
            )
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Pill(
                        text = Categorize.label(lang, category.key),
                        background = Color(category.color),
                        foreground = Color.White,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    Spacer(Modifier.width(4.dp))
                    IconButton(onClick = onToggleFavorite, modifier = Modifier.size(34.dp)) {
                        Icon(
                            imageVector = if (isFavorite) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                            contentDescription = UiStrings.t(lang, if (isFavorite) "favorite_remove" else "favorite_add"),
                            tint = if (isFavorite) Vermiglio else InkFaint,
                            modifier = Modifier.size(22.dp),
                        )
                    }
                }
                Spacer(Modifier.height(2.dp))
                Text(
                    text = display.title,
                    style = androidx.compose.material3.MaterialTheme.typography.titleMedium,
                    color = Ink,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(5.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Schedule, contentDescription = null, tint = InkFaint, modifier = Modifier.size(14.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(
                        text = EventDates.shortRange(event, lang),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkSoft,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (display.location.isNotBlank()) {
                    Spacer(Modifier.height(3.dp))
                    Row(verticalAlignment = Alignment.Top) {
                        Icon(
                            Icons.Outlined.Place,
                            contentDescription = null,
                            tint = InkFaint,
                            modifier = Modifier.padding(top = 1.dp).size(14.dp),
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = display.location,
                            fontSize = 12.sp,
                            color = InkSoft,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                if (hasReminders) {
                    Spacer(Modifier.height(4.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            Icons.Outlined.NotificationsActive,
                            contentDescription = null,
                            tint = Vermiglio,
                            modifier = Modifier.size(13.dp),
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = UiStrings.t(lang, "reminders_title"),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = Vermiglio,
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun EventsScreen(vm: PublicViewModel, onEnableNotifications: () -> Unit) {
    var showFilters by remember { mutableStateOf(false) }
    val lang = vm.lang

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 24.dp),
    ) {
        if (!vm.notificationsAllowed) {
            item(key = "notif_banner") {
                NoticeBanner(
                    text = UiStrings.t(lang, "notifications_off_banner"),
                    actionLabel = UiStrings.t(lang, "enable"),
                    onAction = onEnableNotifications,
                )
            }
        }

        item(key = "search") {
            OutlinedTextField(
                value = vm.query,
                onValueChange = { vm.updateQuery(it) },
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text(UiStrings.t(lang, "search_hint"), fontSize = 14.sp) },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null, tint = InkFaint) },
                trailingIcon = {
                    if (vm.query.isNotBlank()) {
                        IconButton(onClick = { vm.updateQuery("") }) {
                            Icon(Icons.Outlined.Close, contentDescription = UiStrings.t(lang, "clear_filters"), tint = InkFaint)
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = PaperHi,
                    unfocusedContainerColor = PaperHi,
                    focusedBorderColor = Vermiglio,
                    unfocusedBorderColor = Ink.copy(alpha = 0.25f),
                    cursorColor = Vermiglio,
                ),
            )
        }

        item(key = "filters_row") {
            val chips = ArrayList<String>()
            if (vm.range != TimeRange.UPCOMING) chips += rangeLabel(lang, vm.range)
            vm.categoryKey?.let { chips += Categorize.label(lang, it) }
            if (vm.place.isNotBlank()) chips += vm.place
            if (vm.sort != SortKey.NEXT) chips += sortLabel(lang, vm.sort)
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                val filtersText = UiStrings.t(lang, "filters") +
                    if (vm.activeFilterCount > 0) " (${vm.activeFilterCount})" else ""
                YammChip(
                    text = filtersText,
                    selected = vm.activeFilterCount > 0,
                    onClick = { showFilters = true },
                )
                for (label in chips) {
                    YammChip(text = label, selected = false, onClick = { showFilters = true })
                }
                if (vm.activeFilterCount > 0) {
                    TextButton(onClick = { vm.clearFilters() }, contentPadding = PaddingValues(horizontal = 6.dp)) {
                        Text(
                            UiStrings.t(lang, "clear_filters"),
                            fontSize = 12.sp,
                            color = Vermiglio,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }

        if (vm.refreshing) {
            item(key = "refreshing") {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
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
                )
            }
        }

        when {
            vm.loading && vm.events.isEmpty() -> {
                item(key = "loading") { LoadingCard(UiStrings.t(lang, "loading")) }
            }
            vm.loadError && vm.events.isEmpty() -> {
                item(key = "error") {
                    ErrorCard(
                        message = UiStrings.t(lang, "network_error"),
                        retryLabel = UiStrings.t(lang, "retry"),
                        onRetry = { vm.refresh() },
                    )
                }
            }
            else -> {
                val list = vm.pagedEvents
                if (list.isEmpty()) {
                    item(key = "empty") {
                        Column {
                            EmptyState(title = UiStrings.t(lang, "no_events"))
                            if (vm.activeFilterCount > 0 || vm.query.isNotBlank()) {
                                TextButton(
                                    onClick = { vm.clearFilters() },
                                    modifier = Modifier.align(Alignment.End),
                                ) {
                                    Text(
                                        UiStrings.t(lang, "clear_filters"),
                                        color = Vermiglio,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                        }
                    }
                } else {
                    item(key = "count") {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = UiStrings.t(lang, "results_count", "n" to vm.filteredCount.toString()),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = InkSoft,
                            )
                            Spacer(Modifier.weight(1f))
                            if (vm.activeFilterCount > 0 || vm.query.isNotBlank()) {
                                TextButton(onClick = { vm.clearFilters() }) {
                                    Text(
                                        UiStrings.t(lang, "clear_filters"),
                                        fontSize = 12.sp,
                                        color = Vermiglio,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                        }
                    }
                    items(list, key = { it.key }) { event ->
                        val display = vm.displayEvent(event)
                        EventCard(
                            event = event,
                            display = display,
                            category = Categorize.of(event.title, event.description),
                            lang = lang,
                            isFavorite = event.key in vm.favorites,
                            hasReminders = (vm.reminderFlags[event.key] ?: 0) != 0,
                            onClick = { vm.openEvent(event) },
                            onToggleFavorite = { vm.toggleFavorite(event) },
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
                            )
                        }
                    }
                }
            }
        }
    }

    if (showFilters) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showFilters = false },
            sheetState = sheetState,
            containerColor = PaperHi,
        ) {
            FilterSheetContent(vm, onClose = { showFilters = false })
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
            .padding(bottom = 24.dp)
            .navigationBarsPadding(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                UiStrings.t(lang, "filters"),
                style = androidx.compose.material3.MaterialTheme.typography.titleLarge,
                color = Ink,
                modifier = Modifier.weight(1f),
            )
            IconButton(onClick = onClose) {
                Icon(Icons.Outlined.Close, contentDescription = UiStrings.t(lang, "done"), tint = InkSoft)
            }
        }

        FieldLabel(UiStrings.t(lang, "when"))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            for (r in TimeRange.entries) {
                YammChip(
                    text = rangeLabel(lang, r),
                    selected = vm.range == r,
                    onClick = { vm.updateRange(r) },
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

        FieldLabel(UiStrings.t(lang, "category"))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            YammChip(
                text = UiStrings.t(lang, "all_categories"),
                selected = vm.categoryKey == null,
                onClick = { vm.setCategory(null) },
            )
            for (cat in Categorize.CATEGORIES) {
                YammChip(
                    text = Categorize.label(lang, cat.key),
                    selected = vm.categoryKey == cat.key,
                    onClick = { vm.setCategory(if (vm.categoryKey == cat.key) null else cat.key) },
                )
            }
        }

        FieldLabel(UiStrings.t(lang, "place"))
        Box(Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { placeMenu = true },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(6.dp),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
            ) {
                Text(
                    text = vm.place.ifBlank { UiStrings.t(lang, "all_places") },
                    color = Ink,
                    fontSize = 14.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Icon(Icons.Outlined.ArrowDropDown, contentDescription = null, tint = InkSoft)
            }
            DropdownMenu(
                expanded = placeMenu,
                onDismissRequest = { placeMenu = false },
                modifier = Modifier.heightIn(max = 340.dp),
            ) {
                DropdownMenuItem(
                    text = { Text(UiStrings.t(lang, "all_places"), fontWeight = FontWeight.SemiBold) },
                    onClick = {
                        vm.updatePlace("")
                        placeMenu = false
                    },
                )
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
                )
            }
        }

        Spacer(Modifier.height(4.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { vm.clearFilters() },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(6.dp),
            ) {
                Text(UiStrings.t(lang, "clear_filters"), fontWeight = FontWeight.Bold)
            }
            Button(
                onClick = onClose,
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(6.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Vermiglio, contentColor = PaperHi),
            ) {
                Text(UiStrings.t(lang, "done"), fontWeight = FontWeight.Bold)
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
                        Text(UiStrings.t(lang, "save"), color = Vermiglio, fontWeight = FontWeight.Bold)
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
            shape = RoundedCornerShape(6.dp),
        ) {
            Icon(Icons.Outlined.CalendarMonth, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(8.dp))
            Text(
                text = if (date == null) label else "$label: ${EventDates.formatDay(date, lang)}",
                fontWeight = FontWeight.SemiBold,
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
    TimeRange.WEEKEND -> UiStrings.t(lang, "range_weekend")
    TimeRange.NEXT_WEEK -> UiStrings.t(lang, "range_week")
    TimeRange.CUSTOM -> UiStrings.t(lang, "range_custom")
}

private fun sortLabel(lang: String, sort: SortKey): String = when (sort) {
    SortKey.NEXT -> UiStrings.t(lang, "sort_next")
    SortKey.RECENT -> UiStrings.t(lang, "sort_recent")
    SortKey.ALPHA -> UiStrings.t(lang, "sort_alpha")
}
