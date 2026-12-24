package app.yammit.ui

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.widget.Toast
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.outlined.Call
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Cloud
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.WaterDrop
import androidx.compose.material.icons.outlined.WbSunny
import androidx.compose.material.icons.outlined.ZoomIn
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.yammit.data.EventContacts
import app.yammit.data.WeatherApi
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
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

/** Risale i wrapper di contesto fino all'Activity che possiede la finestra. */
private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is android.content.ContextWrapper -> baseContext.findActivity()
    else -> null
}

@OptIn(ExperimentalLayoutApi::class)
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
    val scroll = remember(event.key) { ScrollState(0) }
    val posterUrls = remember(event) { EventLinks.posterUrls(event) }
    val parsedDesc = remember(display.description) { EventContacts.parse(display.description) }
    val townWeather = remember(event.location, vm.weatherSpots) {
        WeatherApi.spotForLocation(event.location, vm.weatherSpots)
    }
    var zoomIndex by remember(event.key) { mutableStateOf<Int?>(null) }
    // Swipe laterale = festa prima/dopo nell'elenco filtrato. Con più locandine
    // lo swipe sulla foto resta tra locandine: lì il gesto vale solo sul corpo.
    val swipeModifier = Modifier.pointerInput(event.key, vm.detailIndex, vm.detailTotal) {
        var totalDrag = 0f
        detectHorizontalDragGestures(
            onDragStart = { totalDrag = 0f },
            onHorizontalDrag = { _, dragAmount -> totalDrag += dragAmount },
            onDragEnd = {
                if (totalDrag <= -90f) vm.moveDetail(1)
                else if (totalDrag >= 90f) vm.moveDetail(-1)
            },
        )
    }

    // Icone di stato chiare sul velo scuro della locandina; scure quando la carta
    // scorre sotto la status bar. Al ritorno alla schermata principale tornano chiare.
    val view = LocalView.current
    val keepLightIcons = remember { derivedStateOf { scroll.value == 0 } }
    DisposableEffect(keepLightIcons.value) {
        val window = view.context.findActivity()?.window
        if (window != null) {
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = !keepLightIcons.value
        }
        onDispose {
            if (window != null) {
                WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = false
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize().background(Paper)) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scroll)
            .navigationBarsPadding()
            .padding(bottom = 72.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.9f)
                .background(Paper2)
                .then(if (posterUrls.size <= 1) swipeModifier else Modifier),
        ) {
            if (posterUrls.isNotEmpty()) {
                val pagerState = rememberPagerState(pageCount = { posterUrls.size })
                HorizontalPager(
                    state = pagerState,
                    modifier = Modifier.fillMaxSize(),
                ) { pageIdx ->
                    val url = posterUrls[pageIdx]
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clickable { zoomIndex = pageIdx },
                    ) {
                        PosterImage(
                            url = url,
                            modifier = Modifier.fillMaxSize(),
                            contentDescription = display.title,
                            contentScale = ContentScale.Fit,
                            maxSize = 1080,
                            fallback = { StandardPoster(event, display, lang, Modifier.fillMaxSize()) },
                        )
                    }
                }
                // Indicatore zoom + contatore multi-locandina in basso sulla foto
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Surface(
                        modifier = Modifier.clickable { zoomIndex = pagerState.currentPage },
                        shape = RoundedCornerShape(50),
                        color = Ink.copy(alpha = 0.82f),
                        border = BorderStroke(1.dp, PaperHi.copy(alpha = 0.5f)),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(Icons.Outlined.ZoomIn, contentDescription = null, tint = Limone, modifier = Modifier.size(14.dp))
                            Text(
                                text = UiStrings.t(lang, "posters_zoom_hint"),
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = PaperHi,
                            )
                        }
                    }
                    if (posterUrls.size > 1) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = Limone,
                            border = BorderStroke(1.2.dp, Ink),
                        ) {
                            Text(
                                text = "${pagerState.currentPage + 1} / ${posterUrls.size}",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Black,
                                color = Ink,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                            )
                        }
                    }
                }
            } else {
                StandardPoster(event, display, lang, Modifier.fillMaxSize())
            }
            // Velo scuro in cima: icone di sistema chiare leggibili sulla locandina.
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(132.dp)
                    .align(Alignment.TopCenter)
                    .background(
                        Brush.verticalGradient(
                            0f to Ink.copy(alpha = 0.86f),
                            0.55f to Ink.copy(alpha = 0.45f),
                            1f to Color.Transparent,
                        ),
                    ),
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                PosterIconButton(
                    icon = Icons.AutoMirrored.Outlined.ArrowBack,
                    contentDescription = UiStrings.t(lang, "back"),
                    onClick = onBack,
                )
                Spacer(Modifier.weight(1f))
                PosterIconButton(
                    icon = if (isFavorite) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                    contentDescription = UiStrings.t(lang, if (isFavorite) "favorite_remove" else "favorite_add"),
                    tint = if (isFavorite) Vermiglio else Ink,
                    onClick = { vm.toggleFavorite(event) },
                )
                PosterIconButton(
                    icon = Icons.Outlined.Share,
                    contentDescription = UiStrings.t(lang, "share"),
                    onClick = { scope.launch { shareEvent(context, event, display, lang) } },
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .then(swipeModifier)
                .padding(horizontal = 16.dp)
                .padding(top = 14.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (!vm.notificationsAllowed) {
                NoticeBanner(
                    text = UiStrings.t(lang, "notifications_off_banner"),
                    actionLabel = UiStrings.t(lang, "enable"),
                    onAction = onEnableNotifications,
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CategoryPill(category, lang)
                EventStatusPill(event, lang)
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
                fontFamily = YammDisplay,
                fontSize = 26.sp,
                lineHeight = 29.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = (-0.4).sp,
                color = Ink,
            )

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DetailInfoCard(
                    icon = Icons.Outlined.CalendarMonth,
                    text = EventDates.fullRange(event, lang),
                    background = Limone,
                )
                if (display.location.isNotBlank()) {
                    DetailInfoCard(
                        icon = Icons.Outlined.Place,
                        text = display.location,
                        background = PaperHi,
                    )
                }
                if (townWeather != null) {
                    val raining = townWeather.rain > 0 || WeatherApi.isRainCode(townWeather.code)
                    val wShape = RoundedCornerShape(16.dp)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(wShape)
                            .background(if (raining) Vermiglio.copy(alpha = 0.12f) else PaperHi)
                            .border(1.3.dp, if (raining) Vermiglio else Ink, wShape)
                            .clickable { vm.openWeather() }
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            imageVector = when {
                                raining -> Icons.Outlined.WaterDrop
                                townWeather.code == 0 -> Icons.Outlined.WbSunny
                                else -> Icons.Outlined.Cloud
                            },
                            contentDescription = null,
                            tint = if (raining) Vermiglio else Foglia,
                            modifier = Modifier.size(19.dp),
                        )
                        Text(
                            text = "${townWeather.place}: ${townWeather.temp}° · ${WeatherApi.skyLabel(townWeather.code, lang)} · ${townWeather.wind} km/h",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Ink,
                            modifier = Modifier.weight(1f),
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                        )
                        Text(
                            text = UiStrings.t(lang, "weather_strip_cta"),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Black,
                            color = Vermiglio,
                        )
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ActionTile(
                    icon = Icons.Outlined.CalendarMonth,
                    label = UiStrings.t(lang, "add_calendar"),
                    background = Limone,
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
                    background = if (display.location.isNotBlank()) PaperHi else Paper2,
                    onClick = { openMaps(context, display.location) },
                    modifier = Modifier.weight(1f),
                    enabled = display.location.isNotBlank(),
                )
                ActionTile(
                    icon = Icons.Outlined.Language,
                    label = UiStrings.t(lang, "open_site"),
                    background = Paper2,
                    onClick = { openUrl(context, EventLinks.eventUrl(event)) },
                    modifier = Modifier.weight(1f),
                )
            }

            val shareShape = RoundedCornerShape(20.dp)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .hardShadow(radius = 20.dp, offset = 3.dp)
                    .clip(shareShape)
                    .background(Terracotta)
                    .border(1.5.dp, Ink, shareShape)
                    .clickable { scope.launch { shareEvent(context, event, display, lang) } }
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(Limone)
                        .border(1.5.dp, Ink, CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        Icons.Outlined.Share,
                        contentDescription = null,
                        tint = Ink,
                        modifier = Modifier.size(21.dp),
                    )
                }
                Column(Modifier.weight(1f)) {
                    Text(
                        text = UiStrings.t(lang, "share_cta_title"),
                        fontFamily = YammDisplay,
                        color = PaperHi,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Black,
                    )
                    Text(
                        text = "YammIT!",
                        fontFamily = YammHand,
                        color = Limone,
                        fontSize = 17.sp,
                        lineHeight = 17.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = UiStrings.t(lang, "share_cta_hint"),
                        color = PaperHi.copy(alpha = 0.86f),
                        fontSize = 12.sp,
                        lineHeight = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 2,
                    )
                }
                Icon(
                    Icons.AutoMirrored.Outlined.ArrowForward,
                    contentDescription = null,
                    tint = Limone,
                    modifier = Modifier.size(22.dp),
                )
            }

            ActionCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Limone)
                            .border(1.2.dp, Ink, RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Outlined.NotificationsActive,
                            contentDescription = null,
                            tint = Ink,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "remind_me"),
                            style = MaterialTheme.typography.titleMedium,
                            color = Ink,
                            fontSize = 17.sp,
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
                        color = Paper2,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.2.dp, Ink),
                    ) {
                        Column(Modifier.padding(10.dp)) {
                            Text(
                                text = UiStrings.t(lang, "exact_alarm_title"),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Black,
                                color = Ink,
                            )
                            Text(
                                text = UiStrings.t(lang, "exact_alarm_hint"),
                                fontSize = 12.sp,
                                color = InkSoft,
                            )
                            TextButton(
                                onClick = onOpenExactAlarms,
                                contentPadding = PaddingValues(horizontal = 0.dp, vertical = 2.dp),
                            ) {
                                Text(
                                    UiStrings.t(lang, "exact_alarm_enable"),
                                    color = Vermiglio,
                                    fontWeight = FontWeight.Black,
                                    fontSize = 12.sp,
                                )
                            }
                        }
                    }
                }
            }

            if (parsedDesc.contacts.isNotEmpty()) {
                ActionCard {
                    FieldLabel(UiStrings.t(lang, "contacts_title"))
                    Spacer(Modifier.height(8.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        for (c in parsedDesc.contacts) {
                            val chipBg = when (c.kind) {
                                "instagram" -> Vermiglio
                                "whatsapp" -> Foglia
                                "phone" -> Limone
                                else -> Paper
                            }
                            val chipFg = if (c.kind == "instagram" || c.kind == "whatsapp") PaperHi else Ink
                            Surface(
                                modifier = Modifier.clickable { openUrl(context, c.url) },
                                shape = RoundedCornerShape(50),
                                color = chipBg,
                                border = BorderStroke(1.3.dp, Ink),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                                ) {
                                    Icon(
                                        imageVector = when (c.kind) {
                                            "phone" -> Icons.Outlined.Call
                                            else -> Icons.Outlined.Language
                                        },
                                        contentDescription = null,
                                        tint = chipFg,
                                        modifier = Modifier.size(14.dp),
                                    )
                                    Text(
                                        text = c.label,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Black,
                                        color = chipFg,
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (parsedDesc.cleanText.isNotBlank()) {
                ActionCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        FieldLabel(UiStrings.t(lang, "description"))
                        Spacer(Modifier.weight(1f))
                        if (event.autoAi.isNotBlank()) {
                            Pill(text = "AUTO", background = Paper2, foreground = InkSoft)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = parsedDesc.cleanText,
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = InkSoft,
                        lineHeight = 22.sp,
                    )
                    if (event.autoAi.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = UiStrings.t(lang, "source_ai"),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkFaint,
                        )
                    }
                }
            }
        }
    }

    if (vm.detailTotal > 1 && vm.detailIndex >= 0) {
        Surface(
            modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth(),
            color = PaperHi,
            border = BorderStroke(1.5.dp, Ink),
        ) {
            Row(
                modifier = Modifier.navigationBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                TextButton(onClick = { vm.moveDetail(-1) }, enabled = vm.detailIndex > 0) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(UiStrings.t(lang, "detail_prev"), fontWeight = FontWeight.Black)
                }
                Text(
                    text = "${vm.detailIndex + 1} / ${vm.detailTotal} · ${UiStrings.t(lang, "detail_swipe")}",
                    fontSize = 12.sp, fontWeight = FontWeight.Black, color = InkSoft,
                )
                TextButton(onClick = { vm.moveDetail(1) }, enabled = vm.detailIndex < vm.detailTotal - 1) {
                    Text(UiStrings.t(lang, "detail_next"), fontWeight = FontWeight.Black)
                    Spacer(Modifier.width(4.dp))
                    Icon(Icons.AutoMirrored.Outlined.ArrowForward, contentDescription = null, modifier = Modifier.size(18.dp))
                }
            }
        }
    }
    }

    val activeZoom = zoomIndex
    if (activeZoom != null && posterUrls.isNotEmpty()) {
        PosterZoomDialog(
            urls = posterUrls,
            initialIndex = activeZoom.coerceIn(0, posterUrls.lastIndex),
            title = display.title,
            closeLabel = UiStrings.t(lang, "close"),
            onDismiss = { zoomIndex = null },
        )
    }
}

@Composable
private fun PosterZoomDialog(
    urls: List<String>,
    initialIndex: Int,
    title: String,
    closeLabel: String,
    onDismiss: () -> Unit,
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        val pagerState = rememberPagerState(initialPage = initialIndex, pageCount = { urls.size })
        var scale by remember(pagerState.currentPage) { mutableFloatStateOf(1f) }
        var offset by remember(pagerState.currentPage) { mutableStateOf(Offset.Zero) }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xF5120D0A)),
        ) {
            HorizontalPager(
                state = pagerState,
                userScrollEnabled = scale <= 1.05f,
                modifier = Modifier.fillMaxSize(),
            ) { idx ->
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .pointerInput(idx) {
                            detectTapGestures(
                                onDoubleTap = {
                                    if (scale > 1.1f) {
                                        scale = 1f
                                        offset = Offset.Zero
                                    } else {
                                        scale = 2.3f
                                    }
                                },
                            )
                        }
                        .pointerInput(idx) {
                            detectTransformGestures { _, pan, zoom, _ ->
                                val nextScale = (scale * zoom).coerceIn(1f, 4f)
                                scale = nextScale
                                offset = if (nextScale > 1.05f) offset + pan else Offset.Zero
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    PosterImage(
                        url = urls[idx],
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(12.dp)
                            .graphicsLayer(
                                scaleX = scale,
                                scaleY = scale,
                                translationX = offset.x,
                                translationY = offset.y,
                            ),
                        contentDescription = title,
                        contentScale = ContentScale.Fit,
                        maxSize = 1440,
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                if (urls.size > 1) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = Limone,
                        border = BorderStroke(1.2.dp, Ink),
                    ) {
                        Text(
                            text = "${pagerState.currentPage + 1} / ${urls.size}",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Black,
                            color = Ink,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        )
                    }
                } else {
                    Spacer(Modifier.width(1.dp))
                }
                Surface(
                    modifier = Modifier.clickable(onClick = onDismiss),
                    shape = RoundedCornerShape(50),
                    color = Vermiglio,
                    border = BorderStroke(1.5.dp, PaperHi),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(Icons.Outlined.Close, contentDescription = null, tint = PaperHi, modifier = Modifier.size(16.dp))
                        Text(text = closeLabel, fontSize = 12.sp, fontWeight = FontWeight.Black, color = PaperHi)
                    }
                }
            }
        }
    }
}

@Composable
private fun PosterIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    tint: Color = Ink,
) {
    Surface(
        modifier = Modifier
            .size(44.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick),
        shape = CircleShape,
        color = PaperHi.copy(alpha = 0.95f),
        border = BorderStroke(1.5.dp, Ink),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                icon,
                contentDescription = contentDescription,
                tint = tint,
                modifier = Modifier.size(22.dp),
            )
        }
    }
}

@Composable
private fun DetailInfoCard(
    icon: ImageVector,
    text: String,
    background: Color,
) {
    val shape = RoundedCornerShape(18.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(background)
            .border(1.5.dp, Ink, shape)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(PaperHi)
                .border(1.2.dp, Ink, RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                icon,
                contentDescription = null,
                tint = Ink,
                modifier = Modifier.size(20.dp),
            )
        }
        Spacer(Modifier.width(10.dp))
        Text(
            text = text,
            fontSize = 14.5.sp,
            lineHeight = 19.sp,
            fontWeight = FontWeight.ExtraBold,
            color = Ink,
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
private fun ActionTile(
    icon: ImageVector,
    label: String,
    background: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val shape = RoundedCornerShape(16.dp)
    Column(
        modifier = modifier
            .hardShadow(radius = 16.dp, offset = 2.dp)
            .clip(shape)
            .background(background)
            .border(1.5.dp, Ink, shape)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 5.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Icon(
            icon,
            contentDescription = null,
            tint = if (enabled) Ink else InkFaint.copy(alpha = 0.5f),
            modifier = Modifier.size(22.dp),
        )
        Text(
            text = label,
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Black,
            color = if (enabled) Ink else InkFaint.copy(alpha = 0.6f),
            textAlign = TextAlign.Center,
            lineHeight = 13.sp,
            minLines = 2,
            maxLines = 2,
            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
        )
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
            .padding(vertical = 3.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                text = label,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                color = if (enabled) Ink else InkFaint,
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkFaint,
                )
            }
        }
        Switch(
            checked = checked && enabled,
            onCheckedChange = onCheckedChange,
            enabled = enabled,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Limone,
                checkedTrackColor = Ink,
                uncheckedThumbColor = InkFaint,
                uncheckedTrackColor = Paper2,
                uncheckedBorderColor = Ink.copy(alpha = 0.5f),
                disabledUncheckedThumbColor = InkFaint.copy(alpha = 0.4f),
                disabledUncheckedTrackColor = Paper2,
                disabledUncheckedBorderColor = Ink.copy(alpha = 0.2f),
            ),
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

internal suspend fun shareEvent(context: Context, event: Event, display: Event, lang: String) {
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
