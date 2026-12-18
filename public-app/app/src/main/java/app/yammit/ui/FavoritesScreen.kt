package app.yammit.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.Categorize
import app.yammit.data.UiStrings

@Composable
fun FavoritesScreen(vm: PublicViewModel) {
    val lang = vm.lang
    val favorites = vm.favoriteEvents

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(top = 12.dp, bottom = 24.dp),
    ) {
        item(key = "header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Bottom,
            ) {
                Text(
                    text = UiStrings.t(lang, "tab_favorites"),
                    style = MaterialTheme.typography.headlineSmall,
                    color = Ink,
                    modifier = Modifier.weight(1f),
                )
                if (favorites.isNotEmpty()) {
                    Text(
                        text = UiStrings.t(lang, "results_count", "n" to favorites.size.toString()),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = InkSoft,
                    )
                }
            }
        }
        if (favorites.isEmpty()) {
            item(key = "empty") {
                EmptyState(
                    title = UiStrings.t(lang, "no_favorites"),
                    hint = UiStrings.t(lang, "favorites_tab_empty_hint"),
                )
            }
        } else {
            items(favorites, key = { it.key }) { event ->
                val display = vm.displayEvent(event)
                EventCard(
                    event = event,
                    display = display,
                    category = Categorize.of(event.title, event.description),
                    lang = lang,
                    isFavorite = true,
                    hasReminders = (vm.reminderFlags[event.key] ?: 0) != 0,
                    onClick = { vm.openEvent(event) },
                    onToggleFavorite = { vm.toggleFavorite(event) },
                )
            }
            item(key = "bottom") { Spacer(Modifier.fillMaxWidth()) }
        }
    }
}
