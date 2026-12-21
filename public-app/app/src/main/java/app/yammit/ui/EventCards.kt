package app.yammit.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.Categorize
import app.yammit.data.Event
import app.yammit.data.EventCategory
import app.yammit.data.EventDates
import app.yammit.data.EventLinks
import app.yammit.data.UiStrings

data class EventBadge(val label: String, val background: Color, val foreground: Color)

fun eventBadge(event: Event, lang: String): EventBadge? {
    if (event.timed && EventDates.isOngoing(event)) {
        return EventBadge(UiStrings.t(lang, "live_now"), Ink, Limone)
    }
    if (EventDates.isToday(event)) {
        return EventBadge(UiStrings.t(lang, "today").uppercase(), Limone, Ink)
    }
    if (EventDates.isTomorrow(event)) {
        return EventBadge(UiStrings.t(lang, "tomorrow").uppercase(), Limone, Ink)
    }
    val days = EventDates.daysUntil(event)
    if (days in 2..7) {
        return EventBadge(
            UiStrings.t(lang, "in_days", "n" to days.toString()),
            PaperHi,
            Ink,
        )
    }
    return null
}

@Composable
fun EventStatusPill(event: Event, lang: String, modifier: Modifier = Modifier) {
    val badge = eventBadge(event, lang) ?: return
    Pill(
        text = badge.label,
        background = badge.background,
        foreground = badge.foreground,
        modifier = modifier,
    )
}

@Composable
fun CategoryPill(category: EventCategory, lang: String, modifier: Modifier = Modifier) {
    Pill(
        text = Categorize.label(lang, category.key),
        background = Color(category.color),
        foreground = PaperHi,
        modifier = modifier,
    )
}

@Composable
fun FavoriteBubble(
    isFavorite: Boolean,
    lang: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 36.dp,
    background: Color = PaperHi,
) {
    Surface(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .clickable(onClick = onClick),
        shape = CircleShape,
        color = background,
        border = BorderStroke(1.5.dp, Ink),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = if (isFavorite) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                contentDescription = UiStrings.t(lang, if (isFavorite) "favorite_remove" else "favorite_add"),
                tint = if (isFavorite) Vermiglio else Ink,
                modifier = Modifier.size(size * 0.56f),
            )
        }
    }
}

@Composable
fun EventGridCard(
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
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow(radius = 18.dp, offset = 3.dp)
            .clip(shape)
            .background(PaperHi)
            .border(1.5.dp, Ink, shape)
            .clickable(onClick = onClick),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.82f)
                .padding(6.dp)
                .clip(RoundedCornerShape(13.dp))
                .border(1.2.dp, Ink.copy(alpha = 0.18f), RoundedCornerShape(13.dp)),
        ) {
            val poster = EventLinks.posterUrl(event.photoUrl)
            if (poster != null) {
                PosterImage(
                    url = poster,
                    modifier = Modifier.matchParentSize(),
                    contentDescription = display.title,
                    maxSize = 420,
                    fallback = { StandardPoster(event, display, lang, Modifier.matchParentSize()) },
                )
            } else {
                StandardPoster(event, display, lang, Modifier.matchParentSize())
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.TopCenter)
                    .padding(6.dp),
                verticalAlignment = Alignment.Top,
            ) {
                EventStatusPill(event, lang)
                Spacer(Modifier.weight(1f))
                FavoriteBubble(
                    isFavorite = isFavorite,
                    lang = lang,
                    onClick = onToggleFavorite,
                    size = 34.dp,
                    background = PaperHi.copy(alpha = 0.94f),
                )
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.BottomCenter)
                    .padding(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CategoryPill(category, lang, Modifier.weight(1f, fill = false))
                if (hasReminders) {
                    Spacer(Modifier.width(4.dp))
                    Surface(
                        shape = CircleShape,
                        color = Limone,
                        border = BorderStroke(1.dp, Ink),
                    ) {
                        Icon(
                            Icons.Outlined.NotificationsActive,
                            contentDescription = UiStrings.t(lang, "reminders_title"),
                            tint = Ink,
                            modifier = Modifier.padding(4.dp).size(13.dp),
                        )
                    }
                }
            }
        }
        Column(Modifier.fillMaxWidth().padding(start = 10.dp, end = 10.dp, top = 6.dp, bottom = 10.dp)) {
            Text(
                text = display.title,
                style = MaterialTheme.typography.titleMedium,
                color = Ink,
                fontSize = 14.5.sp,
                lineHeight = 17.sp,
                fontWeight = FontWeight.Black,
                minLines = 2,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(6.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Outlined.Schedule,
                    contentDescription = null,
                    tint = Vermiglio,
                    modifier = Modifier.size(13.dp),
                )
                Spacer(Modifier.width(4.dp))
                Text(
                    text = EventDates.shortRange(event, lang),
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = InkSoft,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Spacer(Modifier.height(3.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Outlined.Place,
                    contentDescription = null,
                    tint = InkFaint,
                    modifier = Modifier.size(13.dp),
                )
                Spacer(Modifier.width(4.dp))
                Text(
                    text = display.location.ifBlank { " " },
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkFaint,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun EventWideCard(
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
    val shape = RoundedCornerShape(20.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow(radius = 20.dp, offset = 3.dp)
            .clip(shape)
            .background(PaperHi)
            .border(1.5.dp, Ink, shape)
            .clickable(onClick = onClick)
            .padding(10.dp),
    ) {
        Box(
            modifier = Modifier
                .width(128.dp)
                .height(164.dp)
                .clip(RoundedCornerShape(14.dp))
                .border(1.5.dp, Ink, RoundedCornerShape(14.dp)),
        ) {
            val poster = EventLinks.posterUrl(event.photoUrl)
            if (poster != null) {
                PosterImage(
                    url = poster,
                    modifier = Modifier.fillMaxWidth().fillMaxHeight(),
                    contentDescription = display.title,
                    maxSize = 480,
                    fallback = { StandardPoster(event, display, lang, Modifier.fillMaxWidth().fillMaxHeight()) },
                )
            } else {
                StandardPoster(event, display, lang, Modifier.fillMaxWidth().fillMaxHeight())
            }
            FavoriteBubble(
                isFavorite = isFavorite,
                lang = lang,
                onClick = onToggleFavorite,
                size = 34.dp,
                modifier = Modifier.align(Alignment.TopEnd).padding(6.dp),
                background = PaperHi.copy(alpha = 0.94f),
            )
            Box(Modifier.align(Alignment.BottomStart).padding(6.dp)) {
                CategoryPill(category, lang)
            }
        }
        Spacer(Modifier.width(12.dp))
        Column(
            modifier = Modifier
                .weight(1f)
                .height(164.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    EventStatusPill(event, lang)
                    if (hasReminders) {
                        Icon(
                            Icons.Outlined.NotificationsActive,
                            contentDescription = UiStrings.t(lang, "reminders_title"),
                            tint = Vermiglio,
                            modifier = Modifier.size(15.dp),
                        )
                    }
                }
                Text(
                    text = display.title,
                    style = MaterialTheme.typography.titleLarge,
                    color = Ink,
                    fontSize = 19.sp,
                    lineHeight = 21.sp,
                    fontWeight = FontWeight.Black,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Outlined.Schedule,
                        contentDescription = null,
                        tint = Vermiglio,
                        modifier = Modifier.size(14.dp),
                    )
                    Spacer(Modifier.width(5.dp))
                    Text(
                        text = EventDates.shortRange(event, lang),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = InkSoft,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (display.location.isNotBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            Icons.Outlined.Place,
                            contentDescription = null,
                            tint = InkFaint,
                            modifier = Modifier.size(14.dp),
                        )
                        Spacer(Modifier.width(5.dp))
                        Text(
                            text = display.location,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkFaint,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

/** Riga di eventi: due card affiancate oppure una card larga se resta un evento spaiato. */
@Composable
fun EventListRow(
    vm: PublicViewModel,
    events: List<Event>,
    modifier: Modifier = Modifier,
) {
    if (events.isEmpty()) return
    val lang = vm.lang
    if (events.size == 1) {
        val event = events[0]
        val display = vm.displayEvent(event)
        EventWideCard(
            event = event,
            display = display,
            category = Categorize.of(event.title, event.description),
            lang = lang,
            isFavorite = event.key in vm.favorites,
            hasReminders = (vm.reminderFlags[event.key] ?: 0) != 0,
            onClick = { vm.openEvent(event) },
            onToggleFavorite = { vm.toggleFavorite(event) },
            modifier = modifier,
        )
    } else {
        Row(
            modifier = modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            for (event in events.take(2)) {
                val display = vm.displayEvent(event)
                EventGridCard(
                    event = event,
                    display = display,
                    category = Categorize.of(event.title, event.description),
                    lang = lang,
                    isFavorite = event.key in vm.favorites,
                    hasReminders = (vm.reminderFlags[event.key] ?: 0) != 0,
                    onClick = { vm.openEvent(event) },
                    onToggleFavorite = { vm.toggleFavorite(event) },
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}
