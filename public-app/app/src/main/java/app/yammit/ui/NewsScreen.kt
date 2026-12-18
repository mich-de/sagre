package app.yammit.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.ChangelogEntry
import app.yammit.data.EventDates
import app.yammit.data.UiStrings

@Composable
fun NewsScreen(vm: PublicViewModel) {
    val lang = vm.lang
    LaunchedEffect(Unit) { vm.ensureChangelog() }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(top = 12.dp, bottom = 24.dp),
    ) {
        item(key = "header") {
            Text(
                text = UiStrings.t(lang, "news_title"),
                style = MaterialTheme.typography.headlineSmall,
                color = Ink,
            )
        }

        when {
            vm.changelogLoading && vm.changelog == null -> {
                item(key = "loading") {
                    LoadingCard(UiStrings.t(lang, "loading_changelog"))
                }
            }
            vm.changelogError && vm.changelog == null -> {
                item(key = "error") {
                    ErrorCard(
                        message = UiStrings.t(lang, "changelog_error"),
                        retryLabel = UiStrings.t(lang, "retry"),
                        onRetry = { vm.reloadChangelog() },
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
                        )
                    }
                }
                if (entries.isEmpty()) {
                    item(key = "empty") {
                        EmptyState(title = UiStrings.t(lang, "news_empty"))
                    }
                } else {
                    items(entries, key = { it.date + "|" + it.titleFor("it") }) { entry ->
                        ChangelogCard(entry, lang)
                    }
                }
            }
        }
    }
}

@Composable
private fun ChangelogCard(entry: ChangelogEntry, lang: String) {
    val dateLabel = try {
        EventDates.formatDay(EventDates.parseLocalDate(entry.date), lang)
    } catch (_: Exception) {
        entry.date
    }
    ActionCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Pill(
                text = dateLabel,
                background = Paper2,
                foreground = InkSoft,
            )
            Spacer(Modifier.weight(1f))
            Text(
                text = "YammIT!",
                fontSize = 11.sp,
                fontWeight = FontWeight.ExtraBold,
                color = InkFaint,
            )
        }
        Spacer(Modifier.height(8.dp))
        Text(
            text = entry.titleFor(lang),
            style = MaterialTheme.typography.titleMedium,
            color = Ink,
        )
        val body = entry.textFor(lang)
        if (body.isNotBlank()) {
            Spacer(Modifier.height(6.dp))
            Text(
                text = body,
                style = MaterialTheme.typography.bodyMedium,
                color = InkSoft,
                lineHeight = 21.sp,
            )
        }
    }
}
