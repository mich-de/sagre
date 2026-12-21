@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package app.yammit.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.NewReleases
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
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
import app.yammit.data.ChangelogEntry
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.EventLinks
import app.yammit.data.Places
import app.yammit.data.UiStrings
import java.time.Instant
import java.time.format.TextStyle

private sealed class UpdateFeedItem(val stamp: Instant) {
    class AppNews(stamp: Instant, val entry: ChangelogEntry) : UpdateFeedItem(stamp)
    class EventUpdate(stamp: Instant, val isNew: Boolean, val event: Event) : UpdateFeedItem(stamp)
}

private enum class FeedTab { ALL, NEW_EVENTS, UPDATED, APP_NEWS }

@Composable
fun NewsScreen(vm: PublicViewModel) {
    val lang = vm.lang
    var activeTab by remember { mutableStateOf(FeedTab.ALL) }
    var areaFilter by remember { mutableStateOf("") }

    LaunchedEffect(Unit) { vm.ensureChangelog() }

    val allItems = remember(vm.events, vm.changelog) {
        val now = Instant.now()
        val fromEvents = vm.events
            .filter { !EventDates.isOver(it, now) }
            .mapNotNull { event ->
                val created = event.created.takeIf { it.isNotBlank() }?.let { runCatching { EventDates.parseInstant(it) }.getOrNull() }
                val updated = event.updated.takeIf { it.isNotBlank() }?.let { runCatching { EventDates.parseInstant(it) }.getOrNull() }
                val auto = event.autoAi.takeIf { it.isNotBlank() }?.let { runCatching { EventDates.parseInstant(it) }.getOrNull() }
                val stamp = when {
                    auto != null && updated != null -> if (auto.isAfter(updated)) auto else updated
                    updated != null -> updated
                    created != null -> created
                    else -> null
                } ?: return@mapNotNull null
                val isNew = created == null || updated == null || (updated.toEpochMilli() - created.toEpochMilli()) < 3_600_000L
                UpdateFeedItem.EventUpdate(stamp, isNew, event)
            }
        val fromChangelog = vm.changelog.orEmpty().mapNotNull { entry ->
            val stamp = runCatching { EventDates.parseInstant(entry.date) }.getOrNull() ?: return@mapNotNull null
            UpdateFeedItem.AppNews(stamp, entry)
        }
        (fromEvents + fromChangelog).sortedByDescending { it.stamp }.take(100)
    }

    val newCount = remember(allItems) { allItems.count { it is UpdateFeedItem.EventUpdate && it.isNew } }
    val updCount = remember(allItems) { allItems.count { it is UpdateFeedItem.EventUpdate && !it.isNew } }
    val appCount = remember(allItems) { allItems.count { it is UpdateFeedItem.AppNews } }

    val filtered = remember(allItems, activeTab, areaFilter) {
        allItems.filter { item ->
            val tabOk = when (activeTab) {
                FeedTab.ALL -> true
                FeedTab.NEW_EVENTS -> item is UpdateFeedItem.EventUpdate && item.isNew
                FeedTab.UPDATED -> item is UpdateFeedItem.EventUpdate && !item.isNew
                FeedTab.APP_NEWS -> item is UpdateFeedItem.AppNews
            }
            if (!tabOk) return@filter false
            if (areaFilter.isNotBlank()) {
                item is UpdateFeedItem.EventUpdate && Places.inPlace(item.event, areaFilter)
            } else {
                true
            }
        }
    }

    PullToRefreshBox(
        isRefreshing = vm.refreshing || vm.changelogLoading,
        onRefresh = {
            vm.refresh()
            vm.reloadChangelog()
        },
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            contentPadding = PaddingValues(top = 10.dp, bottom = 28.dp),
        ) {
            item(key = "header") {
                val shape = RoundedCornerShape(20.dp)
                Row(
                    modifier = Modifier
                        .padding(horizontal = 14.dp)
                        .fillMaxWidth()
                        .hardShadow(radius = 20.dp, offset = 3.dp)
                        .clip(shape)
                        .background(Limone)
                        .border(1.5.dp, Ink, shape)
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(CircleShape)
                            .background(Ink),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Filled.NewReleases,
                            contentDescription = null,
                            tint = Limone,
                            modifier = Modifier.size(24.dp),
                        )
                    }
                    Column(Modifier.weight(1f)) {
                        Pill(text = UiStrings.t(lang, "news_kicker"), background = Ink, foreground = Limone)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = UiStrings.t(lang, "news_title"),
                            fontFamily = YammDisplay,
                            fontSize = 22.sp,
                            lineHeight = 24.sp,
                            fontWeight = FontWeight.Black,
                            color = Ink,
                        )
                    }
                }
            }

            // 4 tab rapidi per separare nuovi eventi, aggiornati e novità app/sito
            item(key = "tabs") {
                Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                            .padding(horizontal = 14.dp),
                        horizontalArrangement = Arrangement.spacedBy(7.dp),
                    ) {
                        YammChip(
                            text = "${UiStrings.t(lang, "news_tab_all")} ${allItems.size}",
                            selected = activeTab == FeedTab.ALL,
                            onClick = { activeTab = FeedTab.ALL },
                        )
                        YammChip(
                            text = "${UiStrings.t(lang, "news_tab_new")} $newCount",
                            selected = activeTab == FeedTab.NEW_EVENTS,
                            onClick = { activeTab = if (activeTab == FeedTab.NEW_EVENTS) FeedTab.ALL else FeedTab.NEW_EVENTS },
                            dotColor = Foglia,
                        )
                        YammChip(
                            text = "${UiStrings.t(lang, "news_tab_updated")} $updCount",
                            selected = activeTab == FeedTab.UPDATED,
                            onClick = { activeTab = if (activeTab == FeedTab.UPDATED) FeedTab.ALL else FeedTab.UPDATED },
                            dotColor = Vermiglio,
                        )
                        YammChip(
                            text = "${UiStrings.t(lang, "news_tab_app")} $appCount",
                            selected = activeTab == FeedTab.APP_NEWS,
                            onClick = {
                                activeTab = if (activeTab == FeedTab.APP_NEWS) FeedTab.ALL else FeedTab.APP_NEWS
                                if (activeTab == FeedTab.APP_NEWS) areaFilter = ""
                            },
                            dotColor = Ink,
                        )
                    }

                    if (activeTab != FeedTab.APP_NEWS) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 14.dp),
                            horizontalArrangement = Arrangement.spacedBy(7.dp),
                        ) {
                            for (area in Places.AREAS) {
                                val on = areaFilter == area.name
                                Surface(
                                    modifier = Modifier.clickable { areaFilter = if (on) "" else area.name },
                                    shape = RoundedCornerShape(50),
                                    color = if (on) Vermiglio else Limone.copy(alpha = 0.7f),
                                    border = BorderStroke(1.3.dp, Ink),
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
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
                        }
                    }
                }
            }

            when {
                vm.loading && allItems.isEmpty() -> {
                    item(key = "loading") {
                        LoadingCard(
                            UiStrings.t(lang, "loading_changelog"),
                            modifier = Modifier.padding(horizontal = 14.dp),
                        )
                    }
                }
                filtered.isEmpty() -> {
                    item(key = "empty") {
                        EmptyState(
                            title = UiStrings.t(lang, "news_empty"),
                            modifier = Modifier.padding(horizontal = 14.dp),
                            actionLabel = if (activeTab != FeedTab.ALL || areaFilter.isNotBlank()) UiStrings.t(lang, "show_all") else null,
                            onAction = if (activeTab != FeedTab.ALL || areaFilter.isNotBlank()) {
                                {
                                    activeTab = FeedTab.ALL
                                    areaFilter = ""
                                }
                            } else {
                                null
                            },
                        )
                    }
                }
                else -> {
                    val accents = listOf(Vermiglio, Terracotta, Foglia, Senape)
                    itemsIndexed(
                        filtered,
                        key = { idx, item ->
                            when (item) {
                                is UpdateFeedItem.AppNews -> "app|${item.entry.date}|$idx"
                                is UpdateFeedItem.EventUpdate -> "ev|${item.event.key}|$idx"
                            }
                        },
                    ) { index, item ->
                        when (item) {
                            is UpdateFeedItem.AppNews -> ChangelogRow(
                                entry = item.entry,
                                lang = lang,
                                accent = accents[index % accents.size],
                                modifier = Modifier.padding(horizontal = 14.dp),
                            )
                            is UpdateFeedItem.EventUpdate -> EventUpdateCard(
                                vm = vm,
                                event = item.event,
                                isNew = item.isNew,
                                stamp = item.stamp,
                                modifier = Modifier.padding(horizontal = 14.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EventUpdateCard(
    vm: PublicViewModel,
    event: Event,
    isNew: Boolean,
    stamp: Instant,
    modifier: Modifier = Modifier,
) {
    val lang = vm.lang
    val display = vm.displayEvent(event)
    val category = Categorize.of(event.title, event.description)
    val poster = EventLinks.posterUrl(event.photoUrl)
    val town = Places.placeOf(display.location) ?: display.location
    val zoned = stamp.atZone(EventDates.ROME)
    val stampLabel = "${zoned.dayOfMonth} ${zoned.month.getDisplayName(TextStyle.SHORT, EventDates.localeOf(lang))} · %02d:%02d".format(zoned.hour, zoned.minute)
    val shape = RoundedCornerShape(16.dp)

    Row(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow(radius = 16.dp, offset = 2.dp)
            .clip(shape)
            .background(PaperHi)
            .border(1.5.dp, Ink, shape)
            .clickable { vm.openEvent(event) }
            .padding(10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Box(
            modifier = Modifier
                .width(68.dp)
                .aspectRatio(0.75f)
                .clip(RoundedCornerShape(10.dp))
                .border(1.2.dp, Ink.copy(alpha = 0.35f), RoundedCornerShape(10.dp)),
        ) {
            if (poster != null) {
                PosterImage(
                    url = poster,
                    modifier = Modifier.fillMaxSize(),
                    contentDescription = display.title,
                    contentScale = ContentScale.Crop,
                    maxSize = 300,
                    fallback = { StandardPoster(event, display, lang, Modifier.fillMaxSize()) },
                )
            } else {
                StandardPoster(event, display, lang, Modifier.fillMaxSize())
            }
        }

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(4.dp),
                    color = if (isNew) Foglia else Vermiglio,
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        Icon(
                            imageVector = if (isNew) Icons.Outlined.AutoAwesome else Icons.Outlined.Refresh,
                            contentDescription = null,
                            tint = PaperHi,
                            modifier = Modifier.size(10.dp),
                        )
                        Text(
                            text = UiStrings.t(lang, if (isNew) "news_badge_new" else "news_badge_updated"),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Black,
                            color = PaperHi,
                        )
                    }
                }
                CategoryPill(category, lang)
                Spacer(Modifier.weight(1f))
                Text(
                    text = stampLabel,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    color = InkFaint,
                    maxLines = 1,
                )
            }

            Text(
                text = display.title,
                fontFamily = YammDisplay,
                fontSize = 15.5.sp,
                lineHeight = 18.sp,
                fontWeight = FontWeight.Black,
                color = Ink,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = Paper,
                    border = BorderStroke(1.dp, Ink.copy(alpha = 0.28f)),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(Icons.Outlined.CalendarMonth, contentDescription = null, tint = Vermiglio, modifier = Modifier.size(12.dp))
                        Text(
                            text = EventDates.shortRange(event, lang),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Ink,
                            maxLines = 1,
                        )
                    }
                }
                if (town.isNotBlank()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        Icon(Icons.Outlined.Place, contentDescription = null, tint = Vermiglio, modifier = Modifier.size(12.dp))
                        Text(
                            text = town,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkSoft,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ChangelogRow(
    entry: ChangelogEntry,
    lang: String,
    accent: Color,
    modifier: Modifier = Modifier,
) {
    val parsed = try {
        EventDates.parseLocalDate(entry.date)
    } catch (_: Exception) {
        null
    }
    val day = parsed?.dayOfMonth?.toString() ?: entry.date.takeLast(2)
    val month = try {
        parsed?.month?.getDisplayName(TextStyle.SHORT, EventDates.localeOf(lang))
            ?.uppercase(EventDates.localeOf(lang))
            ?: ""
    } catch (_: Exception) {
        ""
    }
    val year = parsed?.year?.toString() ?: ""

    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.Top,
    ) {
        val dateShape = RoundedCornerShape(16.dp)
        Column(
            modifier = Modifier
                .width(62.dp)
                .hardShadow(radius = 16.dp, offset = 2.dp)
                .clip(dateShape)
                .background(Ink)
                .border(1.5.dp, Ink, dateShape)
                .padding(vertical = 10.dp, horizontal = 4.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = day,
                fontFamily = YammDisplay,
                color = Limone,
                fontSize = 23.sp,
                lineHeight = 24.sp,
                fontWeight = FontWeight.Black,
            )
            Text(
                text = month,
                color = PaperHi,
                fontSize = 10.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.4.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (year.isNotBlank()) {
                Text(
                    text = year,
                    color = PaperHi.copy(alpha = 0.6f),
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                )
            }
        }

        val cardShape = RoundedCornerShape(18.dp)
        Column(
            modifier = Modifier
                .weight(1f)
                .hardShadow(radius = 18.dp, offset = 2.dp)
                .clip(cardShape)
                .background(PaperHi)
                .border(1.5.dp, Ink, cardShape)
                .padding(14.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(accent)
                        .border(1.dp, Ink, CircleShape),
                )
                Spacer(Modifier.width(6.dp))
                YammWordmark(fontSize = 11.sp)
            }
            Spacer(Modifier.height(6.dp))
            Text(
                text = entry.titleFor(lang),
                style = MaterialTheme.typography.titleMedium,
                fontSize = 16.5.sp,
                lineHeight = 20.sp,
                fontWeight = FontWeight.Black,
                color = Ink,
            )
            val body = entry.textFor(lang)
            if (body.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = body,
                    fontSize = 13.5.sp,
                    color = InkSoft,
                    fontWeight = FontWeight.Medium,
                    lineHeight = 20.sp,
                )
            }
        }
    }
}
