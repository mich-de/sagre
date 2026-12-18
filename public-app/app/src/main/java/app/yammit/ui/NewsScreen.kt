package app.yammit.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.NewReleases
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.ChangelogEntry
import app.yammit.data.EventDates
import app.yammit.data.UiStrings
import java.time.format.TextStyle

@Composable
fun NewsScreen(vm: PublicViewModel) {
    val lang = vm.lang
    LaunchedEffect(Unit) { vm.ensureChangelog() }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(bottom = 28.dp),
    ) {
        item(key = "header") {
            val shape = RoundedCornerShape(24.dp)
            Row(
                modifier = Modifier
                    .padding(horizontal = 14.dp)
                    .fillMaxWidth()
                    .hardShadow(radius = 24.dp, offset = 4.dp)
                    .clip(shape)
                    .background(Limone)
                    .border(1.5.dp, Ink, shape)
                    .padding(18.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(52.dp)
                        .clip(CircleShape)
                        .background(Ink),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        Icons.Filled.NewReleases,
                        contentDescription = null,
                        tint = Limone,
                        modifier = Modifier.size(28.dp),
                    )
                }
                Column(Modifier.weight(1f)) {
                    Pill(text = "CHANGELOG", background = Ink, foreground = Limone)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = UiStrings.t(lang, "news_title"),
                        fontFamily = YammDisplay,
                        fontSize = 24.sp,
                        lineHeight = 26.sp,
                        fontWeight = FontWeight.Black,
                        color = Ink,
                    )
                }
            }
        }

        when {
            vm.changelogLoading && vm.changelog == null -> {
                item(key = "loading") {
                    LoadingCard(
                        UiStrings.t(lang, "loading_changelog"),
                        modifier = Modifier.padding(horizontal = 14.dp),
                    )
                }
            }
            vm.changelogError && vm.changelog == null -> {
                item(key = "error") {
                    ErrorCard(
                        message = UiStrings.t(lang, "changelog_error"),
                        retryLabel = UiStrings.t(lang, "retry"),
                        onRetry = { vm.reloadChangelog() },
                        modifier = Modifier.padding(horizontal = 14.dp),
                    )
                }
            }
            else -> {
                val entries = vm.changelog.orEmpty()
                if (vm.changelogError) {
                    item(key = "error_banner") {
                        ErrorCard(
                            message = UiStrings.t(lang, "changelog_error"),
                            retryLabel = UiStrings.t(lang, "retry"),
                            onRetry = { vm.reloadChangelog() },
                            modifier = Modifier.padding(horizontal = 14.dp),
                        )
                    }
                }
                if (entries.isEmpty()) {
                    item(key = "empty") {
                        EmptyState(
                            title = UiStrings.t(lang, "news_empty"),
                            modifier = Modifier.padding(horizontal = 14.dp),
                        )
                    }
                } else {
                    val accents = listOf(Vermiglio, Terracotta, Foglia, Senape)
                    itemsIndexed(
                        entries,
                        key = { _, entry -> entry.date + "|" + entry.titleFor("it") },
                    ) { index, entry ->
                        ChangelogRow(
                            entry = entry,
                            lang = lang,
                            accent = accents[index % accents.size],
                            modifier = Modifier.padding(horizontal = 14.dp),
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
                .width(64.dp)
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
                fontSize = 24.sp,
                lineHeight = 25.sp,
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
                fontSize = 17.sp,
                lineHeight = 20.sp,
                fontWeight = FontWeight.Black,
                color = Ink,
            )
            val body = entry.textFor(lang)
            if (body.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = body,
                    fontSize = 14.sp,
                    color = InkSoft,
                    fontWeight = FontWeight.Medium,
                    lineHeight = 21.sp,
                )
            }
        }
    }
}
