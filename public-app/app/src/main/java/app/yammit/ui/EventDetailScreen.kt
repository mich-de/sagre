package app.yammit.ui

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.Categorize
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.EventLinks
import app.yammit.data.Ics
import app.yammit.data.UiStrings
import app.yammit.notifications.ReminderOption
import app.yammit.notifications.ReminderScheduler
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant

@Composable
fun EventDetailScreen(
    vm: PublicViewModel,
    event: Event,
    onBack: () -> Unit,
    onEnableNotifications: () -> Unit,
    onOpenExactAlarms: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val lang = vm.lang
    val display = vm.displayEvent(event)
    val category = Categorize.of(event.title, event.description)
    val isFavorite = event.key in vm.favorites
    val now = Instant.now()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper),
    ) {
        Surface(color = PaperHi, shadowElevation = 2.dp) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 4.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        Icons.AutoMirrored.Outlined.ArrowBack,
                        contentDescription = UiStrings.t(lang, "back"),
                        tint = Ink,
                    )
                }
                Text(
                    text = "YammIT!",
                    style = MaterialTheme.typography.titleLarge,
                    color = Ink,
                    modifier = Modifier.weight(1f),
                )
                IconButton(onClick = { vm.toggleFavorite(event) }) {
                    Icon(
                        imageVector = if (isFavorite) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                        contentDescription = UiStrings.t(lang, if (isFavorite) "favorite_remove" else "favorite_add"),
                        tint = if (isFavorite) Vermiglio else Ink,
                    )
                }
                IconButton(onClick = { scope.launch { shareEvent(context, event, display, lang) } }) {
                    Icon(
                        Icons.Outlined.Share,
                        contentDescription = UiStrings.t(lang, "share"),
                        tint = Ink,
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 14.dp, bottom = 28.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            if (!vm.notificationsAllowed) {
                NoticeBanner(
                    text = UiStrings.t(lang, "notifications_off_banner"),
                    actionLabel = UiStrings.t(lang, "enable"),
                    onAction = onEnableNotifications,
                )
            }

            val poster = EventLinks.posterUrl(event.photoUrl)
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(4f / 5f)
                    .clip(RoundedCornerShape(12.dp)),
                shape = RoundedCornerShape(12.dp),
                color = Paper2,
                border = BorderStroke(1.2.dp, Ink.copy(alpha = 0.16f)),
            ) {
                if (poster != null) {
                    PosterImage(
                        url = poster,
                        modifier = Modifier.fillMaxSize(),
                        contentDescription = display.title,
                        contentScale = ContentScale.Fit,
                        maxSize = 1080,
                    )
                } else {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text(
                            "YammIT!",
                            style = MaterialTheme.typography.headlineMedium,
                            color = InkFaint,
                        )
                    }
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Pill(
                    text = Categorize.label(lang, category.key),
                    background = Color(category.color),
                    foreground = Color.White,
                )
                if (EventDates.isToday(event)) {
                    Pill(
                        text = UiStrings.t(lang, "today"),
                        background = Limone,
                        foreground = Ink,
                    )
                } else if (EventDates.isTomorrow(event)) {
                    Pill(
                        text = UiStrings.t(lang, "tomorrow"),
                        background = Paper3,
                        foreground = Ink,
                    )
                }
                if (!event.timed) {
                    Pill(
                        text = UiStrings.t(lang, "all_day"),
                        background = Paper2,
                        foreground = InkSoft,
                    )
                }
            }

            Text(
                text = display.title,
                style = MaterialTheme.typography.headlineMedium,
                color = Ink,
            )

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DetailInfoRow(
                    icon = Icons.Outlined.CalendarMonth,
                    text = EventDates.fullRange(event, lang),
                )
                if (display.location.isNotBlank()) {
                    DetailInfoRow(
                        icon = Icons.Outlined.Place,
                        text = display.location,
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ActionTile(
                    icon = Icons.Outlined.CalendarMonth,
                    label = UiStrings.t(lang, "add_calendar"),
                    onClick = {
                        val ics = Ics.buildIcs(
                            events = listOf(event),
                            name = display.title,
                            titleOf = { display.title },
                            locationOf = { display.location },
                            descriptionOf = { display.description },
                        )
                        val ok = Ics.openInCalendar(
                            context = context,
                            ics = ics,
                            name = UiStrings.t(lang, "share_chooser"),
                            fileName = Ics.fileName(display.title),
                        )
                        if (!ok) toast(context, UiStrings.t(lang, "calendar_error"))
                    },
                    modifier = Modifier.weight(1f),
                )
                ActionTile(
                    icon = Icons.Outlined.Place,
                    label = UiStrings.t(lang, "open_maps"),
                    onClick = { openMaps(context, display.location) },
                    modifier = Modifier.weight(1f),
                    enabled = display.location.isNotBlank(),
                )
                ActionTile(
                    icon = Icons.Outlined.Language,
                    label = UiStrings.t(lang, "open_site"),
                    onClick = { openUrl(context, EventLinks.eventUrl(event)) },
                    modifier = Modifier.weight(1f),
                )
            }

            ActionCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Outlined.NotificationsActive,
                        contentDescription = null,
                        tint = Vermiglio,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(Modifier.width(8.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "remind_me"),
                            style = MaterialTheme.typography.titleMedium,
                            color = Ink,
                        )
                        Text(
                            text = UiStrings.t(lang, "reminders_desc"),
                            fontSize = 12.sp,
                            color = InkSoft,
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                for (option in ReminderOption.ALL) {
                    val available = ReminderScheduler.isAvailable(event, option, now)
                    val supported = option != ReminderOption.THIRTY_MIN || event.timed
                    val enabled = vm.reminderEnabled(event.key, option)
                    val subtitle = when {
                        !supported -> UiStrings.t(lang, "reminder_30min_allday")
                        !available -> UiStrings.t(lang, "reminder_past")
                        else -> null
                    }
                    ReminderRow(
                        label = when (option) {
                            ReminderOption.DAY_BEFORE -> UiStrings.t(lang, "reminder_day_before")
                            ReminderOption.SAME_DAY -> UiStrings.t(lang, "reminder_day_same")
                            ReminderOption.THIRTY_MIN -> UiStrings.t(lang, "reminder_30min")
                        },
                        subtitle = subtitle,
                        checked = enabled,
                        enabled = supported && available,
                        onCheckedChange = { checked ->
                            val effective = vm.setReminder(event, option, checked)
                            toast(
                                context,
                                UiStrings.t(
                                    lang,
                                    if (effective) "reminders_saved" else "reminders_removed",
                                ),
                            )
                        },
                    )
                }
                if (!vm.exactAlarmAllowed) {
                    Spacer(Modifier.height(6.dp))
                    Surface(
                        color = Limone.copy(alpha = 0.28f),
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(1.dp, Ink.copy(alpha = 0.14f)),
                    ) {
                        Column(Modifier.padding(10.dp)) {
                            Text(
                                text = UiStrings.t(lang, "exact_alarm_title"),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = Ink,
                            )
                            Text(
                                text = UiStrings.t(lang, "exact_alarm_hint"),
                                fontSize = 12.sp,
                                color = InkSoft,
                            )
                            TextButton(
                                onClick = onOpenExactAlarms,
                                contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 0.dp, vertical = 2.dp),
                            ) {
                                Text(
                                    UiStrings.t(lang, "exact_alarm_enable"),
                                    color = Vermiglio,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                )
                            }
                        }
                    }
                }
            }

            if (display.description.isNotBlank()) {
                ActionCard {
                    FieldLabel(UiStrings.t(lang, "description"))
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = display.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = InkSoft,
                        lineHeight = 21.sp,
                    )
                    if (event.autoAi.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = UiStrings.t(lang, "source_ai"),
                            fontSize = 11.sp,
                            color = InkFaint,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DetailInfoRow(icon: ImageVector, text: String) {
    Row(verticalAlignment = Alignment.Top) {
        Icon(
            icon,
            contentDescription = null,
            tint = Vermiglio,
            modifier = Modifier.padding(top = 1.dp).size(18.dp),
        )
        Spacer(Modifier.width(8.dp))
        Text(
            text = text,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            color = InkSoft,
            lineHeight = 20.sp,
        )
    }
}

@Composable
private fun ActionTile(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .clickable(enabled = enabled, onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = PaperHi,
        border = BorderStroke(1.2.dp, Ink.copy(alpha = if (enabled) 0.18f else 0.08f)),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 11.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Icon(
                icon,
                contentDescription = null,
                tint = if (enabled) Vermiglio else InkFaint.copy(alpha = 0.45f),
                modifier = Modifier.size(22.dp),
            )
            Text(
                text = label,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = if (enabled) Ink else InkFaint.copy(alpha = 0.6f),
                textAlign = TextAlign.Center,
                lineHeight = 14.sp,
                maxLines = 2,
            )
        }
    }
}

@Composable
private fun ReminderRow(
    label: String,
    subtitle: String?,
    checked: Boolean,
    enabled: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                text = label,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                color = if (enabled) Ink else InkFaint,
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    fontSize = 11.sp,
                    color = InkFaint,
                )
            }
        }
        Switch(
            checked = checked && enabled,
            onCheckedChange = onCheckedChange,
            enabled = enabled,
        )
    }
}

private fun toast(context: Context, text: String) {
    Toast.makeText(context, text, Toast.LENGTH_SHORT).show()
}

private fun openUrl(context: Context, url: String) {
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    } catch (_: ActivityNotFoundException) {
        toast(context, Uri.parse(url).toString())
    } catch (_: Exception) {
    }
}

private fun openMaps(context: Context, location: String) {
    if (location.isBlank()) return
    val geo = Uri.parse("geo:0,0?q=" + Uri.encode(location))
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, geo))
    } catch (_: ActivityNotFoundException) {
        openUrl(context, "https://www.google.com/maps/search/?api=1&query=" + Uri.encode(location))
    } catch (_: Exception) {
    }
}

private suspend fun shareEvent(context: Context, event: Event, display: Event, lang: String) {
    val url = EventLinks.eventUrl(event)
    val text = buildString {
        append(display.title)
        append("\n")
        append(EventDates.fullRange(display, lang))
        if (display.location.isNotBlank()) {
            append("\n")
            append(display.location)
        }
        append("\n")
        append(url)
    }
    val poster = withContext(Dispatchers.IO) { downloadSharePoster(context, event) }
    val send = Intent(Intent.ACTION_SEND).apply {
        if (poster != null) {
            type = poster.second
            putExtra(Intent.EXTRA_STREAM, poster.first)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            clipData = ClipData.newUri(context.contentResolver, "event", poster.first).apply {
                addItem(ClipData.Item(text))
            }
        } else {
            type = "text/plain"
            clipData = ClipData.newPlainText("event", text)
        }
        putExtra(Intent.EXTRA_SUBJECT, display.title)
        putExtra(Intent.EXTRA_TEXT, text)
    }
    try {
        val chooser = Intent.createChooser(send, UiStrings.t(lang, "share_chooser")).apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(chooser)
    } catch (_: Exception) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        if (clipboard != null) {
            clipboard.setPrimaryClip(ClipData.newPlainText("event", text))
            toast(context, UiStrings.t(lang, "link_copied"))
        } else {
            toast(context, url)
        }
    }
}

/** Scarica la locandina e la prepara in JPEG per la condivisione. Null se non esiste o non è raggiungibile. */
private fun downloadSharePoster(context: Context, event: Event): Pair<Uri, String>? {
    val posterUrl = EventLinks.posterUrl(event.photoUrl) ?: return null
    return try {
        val conn = (URL(posterUrl).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8_000
            readTimeout = 15_000
            instanceFollowRedirects = true
            setRequestProperty("User-Agent", "YammIT-Android/1.0")
        }
        try {
            if (conn.responseCode !in 200..299) return null
            val bytes = conn.inputStream.use { it.readBytes() }
            if (bytes.isEmpty()) return null
            val dir = File(context.cacheDir, "share").apply { mkdirs() }
            val slug = EventLinks.slugOf(event)
            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            val file: File
            val mime: String
            if (bitmap != null) {
                file = File(dir, "$slug.jpg")
                file.outputStream().use { out -> bitmap.compress(Bitmap.CompressFormat.JPEG, 90, out) }
                bitmap.recycle()
                mime = "image/jpeg"
            } else {
                file = File(dir, "$slug.webp")
                file.writeBytes(bytes)
                mime = "image/webp"
            }
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
            uri to mime
        } finally {
            conn.disconnect()
        }
    } catch (_: Exception) {
        null
    }
}
