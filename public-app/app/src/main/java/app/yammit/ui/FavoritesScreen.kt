package app.yammit.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.EmojiEvents
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.MainTab
import app.yammit.PublicViewModel
import app.yammit.data.Event
import app.yammit.data.UiStrings

private val LEVEL_THRESHOLDS = listOf(3, 6, 11)

private fun levelKey(level: Int): String = when (level) {
    0 -> "level_rookie"
    1 -> "level_party"
    2 -> "level_lover"
    else -> "level_legend"
}

@Composable
fun FavoritesScreen(vm: PublicViewModel) {
    val lang = vm.lang
    val favorites: List<Event> = vm.favoriteEvents
    val remindersCount = vm.reminderFlags.count { it.value != 0 }
    val points = favorites.size + remindersCount
    val level = when {
        points >= LEVEL_THRESHOLDS[2] -> 3
        points >= LEVEL_THRESHOLDS[1] -> 2
        points >= LEVEL_THRESHOLDS[0] -> 1
        else -> 0
    }
    val levelName = UiStrings.t(lang, levelKey(level))
    val prev = if (level == 0) 0 else LEVEL_THRESHOLDS[level - 1]
    val next = if (level >= 3) null else LEVEL_THRESHOLDS[level]
    val progress = if (next == null) 1f else ((points - prev).toFloat() / (next - prev)).coerceIn(0f, 1f)
    val progressHint = if (next == null) {
        UiStrings.t(lang, "level_max")
    } else {
        UiStrings.t(
            lang,
            "next_level_hint",
            "n" to (next - points).toString(),
            "l" to UiStrings.t(lang, levelKey(level + 1)),
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(bottom = 28.dp),
    ) {
        item(key = "kit_hero") {
            val shape = RoundedCornerShape(24.dp)
            Box(
                modifier = Modifier
                    .padding(horizontal = 14.dp)
                    .fillMaxWidth()
                    .hardShadow(radius = 24.dp, offset = 4.dp)
                    .clip(shape)
                    .background(Ink)
                    .border(1.5.dp, Ink, shape)
                    .clipToBounds(),
            ) {
                Canvas(Modifier.matchParentSize()) {
                    drawCircle(
                        color = Vermiglio.copy(alpha = 0.5f),
                        radius = size.width * 0.33f,
                        center = Offset(size.width * 0.98f, size.height * 0.08f),
                    )
                    drawCircle(
                        color = Limone.copy(alpha = 0.16f),
                        radius = size.width * 0.22f,
                        center = Offset(size.width * 0.05f, size.height * 0.96f),
                    )
                }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        SurfacePill(text = UiStrings.t(lang, "for_you_kicker"), background = Limone, foreground = Ink)
                        Spacer(Modifier.weight(1f))
                        SurfacePill(
                            text = "LV. ${level + 1}",
                            background = Terracotta,
                            foreground = PaperHi,
                        )
                    }
                    Text(
                        text = UiStrings.t(lang, "favorites_hero_title"),
                        fontFamily = YammDisplay,
                        fontSize = 29.sp,
                        lineHeight = 29.sp,
                        fontWeight = FontWeight.Black,
                        letterSpacing = (-0.5).sp,
                        color = PaperHi,
                    )
                    Spacer(Modifier.height(2.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = levelName,
                            color = Limone,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Black,
                        )
                        Spacer(Modifier.weight(1f))
                        Text(
                            text = "$points PT",
                            color = PaperHi.copy(alpha = 0.85f),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                    }
                    val barShape = RoundedCornerShape(50)
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(11.dp)
                            .clip(barShape)
                            .background(InkSoft)
                            .border(1.2.dp, Ink, barShape),
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(progress)
                                .fillMaxHeight()
                                .clip(barShape)
                                .background(Limone),
                        )
                    }
                    Text(
                        text = progressHint,
                        color = PaperHi.copy(alpha = 0.82f),
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }

        item(key = "stats") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp)
                    .height(IntrinsicSize.Max),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                StatTile(
                    icon = Icons.Filled.Favorite,
                    value = favorites.size.toString(),
                    label = UiStrings.t(lang, "tab_favorites"),
                    background = Limone,
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                )
                StatTile(
                    icon = Icons.Outlined.NotificationsActive,
                    value = remindersCount.toString(),
                    label = UiStrings.t(lang, "reminders_title"),
                    background = PaperHi,
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                )
                StatTile(
                    icon = Icons.Outlined.EmojiEvents,
                    value = (level + 1).toString(),
                    label = UiStrings.t(lang, "stat_level"),
                    background = Terracotta,
                    foreground = PaperHi,
                    labelColor = Limone,
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                )
            }
        }

        if (favorites.isNotEmpty()) {
            item(key = "favorites_header") {
                SectionTitle(
                    title = UiStrings.t(lang, "tab_favorites"),
                    badge = favorites.size.toString(),
                    accent = Limone,
                    modifier = Modifier.padding(horizontal = 14.dp),
                )
            }
            val rows = favorites.chunked(2)
            items(rows, key = { row -> row.joinToString("|") { it.key } }) { row ->
                EventListRow(
                    vm = vm,
                    events = row,
                    modifier = Modifier.padding(horizontal = 14.dp),
                )
            }
        } else {
            item(key = "empty") {
                EmptyState(
                    title = UiStrings.t(lang, "no_favorites"),
                    hint = UiStrings.t(lang, "favorites_tab_empty_hint"),
                    actionLabel = UiStrings.t(lang, "empty_favorites_cta"),
                    onAction = { vm.selectTab(MainTab.EVENTS) },
                    modifier = Modifier.padding(horizontal = 14.dp),
                )
            }
        }
    }
}

@Composable
private fun SurfacePill(text: String, background: Color, foreground: Color) {
    androidx.compose.material3.Surface(
        shape = RoundedCornerShape(3.dp),
        color = background,
        border = BorderStroke(1.dp, Ink.copy(alpha = 0.35f)),
    ) {
        Text(
            text = text,
            color = foreground,
            fontSize = 10.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 0.7.sp,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
        )
    }
}

@Composable
private fun StatTile(
    icon: ImageVector,
    value: String,
    label: String,
    background: Color,
    modifier: Modifier = Modifier,
    foreground: Color = Ink,
    labelColor: Color = InkSoft,
) {
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = modifier
            .hardShadow(radius = 18.dp, offset = 2.dp)
            .clip(shape)
            .background(background)
            .border(1.5.dp, Ink, shape)
            .padding(horizontal = 10.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Icon(
                icon,
                contentDescription = null,
                tint = foreground,
                modifier = Modifier.size(18.dp),
            )
            Text(
                text = value,
                fontFamily = YammDisplay,
                fontSize = 23.sp,
                lineHeight = 24.sp,
                fontWeight = FontWeight.Black,
                color = foreground,
            )
        }
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = labelColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
