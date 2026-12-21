package app.yammit

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Cloud
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.WbSunny
import androidx.compose.material.icons.outlined.WaterDrop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.app.ActivityCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import app.yammit.data.AppUpdateInfo
import app.yammit.data.UiStrings
import app.yammit.data.WeatherApi
import app.yammit.notifications.EventNotifier
import app.yammit.notifications.EXTRA_OPEN_EVENT_KEY
import app.yammit.notifications.ReminderScheduler
import app.yammit.ui.BanditoreMark
import app.yammit.ui.DiscoverScreen
import app.yammit.ui.EventDetailScreen
import app.yammit.ui.EventsScreen
import app.yammit.ui.FavoritesScreen
import app.yammit.ui.Ink
import app.yammit.ui.InkFaint
import app.yammit.ui.InkSoft
import app.yammit.ui.Limone
import app.yammit.ui.NewsScreen
import app.yammit.ui.Paper
import app.yammit.ui.Paper2
import app.yammit.ui.PaperHi
import app.yammit.ui.PostersScreen
import app.yammit.ui.SantaHatBadge
import app.yammit.ui.SettingsScreen
import app.yammit.ui.TileStrip
import app.yammit.ui.Vermiglio
import app.yammit.ui.WeatherScreen
import app.yammit.ui.YammTheme
import app.yammit.ui.YammWordmark
import app.yammit.ui.hardShadow
import app.yammit.ui.mastScene

class MainActivity : ComponentActivity() {
    private val pendingOpenKey = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Status bar chiara (icone bianche) sulla mast rossa; navigation bar chiara in basso.
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(
                android.graphics.Color.TRANSPARENT,
                android.graphics.Color.TRANSPARENT,
            ),
        )
        handleIntent(intent)
        setContent {
            YammTheme {
                PublicApp(
                    openKey = pendingOpenKey.value,
                    onOpenKeyConsumed = { pendingOpenKey.value = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        val key = intent?.getStringExtra(EXTRA_OPEN_EVENT_KEY)
        if (!key.isNullOrBlank()) pendingOpenKey.value = key
    }
}

@Composable
private fun PublicApp(
    openKey: String?,
    onOpenKeyConsumed: () -> Unit,
) {
    val vm: PublicViewModel = viewModel()
    val context = LocalContext.current
    val activity = context as? MainActivity
    val lifecycleOwner = LocalLifecycleOwner.current
    val lang = vm.lang

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        vm.onNotificationPermissionResult(granted)
    }

    LaunchedEffect(Unit) {
        vm.onAppStart()
        if (vm.shouldAskNotificationPermission()) {
            vm.markNotificationPromptShown()
            permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                vm.onResume()
                vm.resumeUpdateInstall()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(openKey, vm.loading, vm.events) {
        if (!openKey.isNullOrBlank() && !vm.loading && vm.events.isNotEmpty()) {
            vm.openEventByKey(openKey)
            onOpenKeyConsumed()
        }
    }

    val onNotificationAction: () -> Unit = {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !vm.notificationsPermissionGranted) {
            val canAsk = vm.shouldAskNotificationPermission() ||
                (activity != null &&
                    ActivityCompat.shouldShowRequestPermissionRationale(activity, Manifest.permission.POST_NOTIFICATIONS))
            if (canAsk) {
                vm.markNotificationPromptShown()
                permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                EventNotifier.openNotificationSettings(context)
            }
        } else {
            EventNotifier.openNotificationSettings(context)
        }
    }

    val onOpenExactAlarms: () -> Unit = {
        if (!ReminderScheduler.openExactAlarmSettings(context)) {
            EventNotifier.openAppDetails(context)
        }
    }

    if (vm.updateInfo != null) {
        UpdateDialog(vm)
    }

    if (vm.discoverOpen) {
        BackHandler { vm.closeDiscover() }
        DiscoverScreen(vm = vm, onClose = { vm.closeDiscover() })
        return
    }

    if (vm.weatherOpen) {
        BackHandler { vm.closeWeather() }
        WeatherScreen(vm = vm, onBack = { vm.closeWeather() })
        return
    }

    val selected = vm.selectedEvent
    if (selected != null) {
        BackHandler { vm.closeEvent() }
        EventDetailScreen(
            vm = vm,
            event = selected,
            onBack = { vm.closeEvent() },
            onEnableNotifications = onNotificationAction,
            onOpenExactAlarms = onOpenExactAlarms,
        )
        return
    }

    Scaffold(
        containerColor = Paper,
        topBar = {
            // Mast del sito: striscia da manifesto, fondo vermiglio, skyline e luminarie,
            // riquadro del Banditore con ombra piena, wordmark Yamm/IT! e payoff limone.
            Surface(color = Vermiglio, shadowElevation = 0.dp) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding(),
                ) {
                    TileStrip(modifier = Modifier.fillMaxWidth(), height = 7.dp)
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .mastScene(),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(start = 12.dp, end = 10.dp, top = 7.dp, bottom = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            val logoShape = RoundedCornerShape(4.dp)
                            val christmas = WeatherApi.isChristmasHeaderActive()
                            Box(modifier = Modifier.size(width = 52.dp, height = 46.dp)) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomStart)
                                        .width(48.dp)
                                        .height(42.dp)
                                        .hardShadow(radius = 4.dp, offset = 2.5.dp)
                                        .clip(logoShape)
                                        .background(PaperHi)
                                        .border(1.5.dp, Ink, logoShape),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    BanditoreMark(
                                        modifier = Modifier
                                            .height(31.dp)
                                            .aspectRatio(132f / 112f),
                                        contentDescription = "YammIT! — il Banditore",
                                    )
                                }
                                if (christmas) {
                                    SantaHatBadge(
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .size(width = 24.dp, height = 20.dp),
                                    )
                                }
                            }
                            Spacer(Modifier.width(9.dp))
                            Column(Modifier.weight(1f)) {
                                YammWordmark(light = true, fontSize = 24.sp)
                                Text(
                                    text = UiStrings.t(lang, "app_tagline").uppercase(),
                                    fontSize = 8.5.sp,
                                    lineHeight = 11.sp,
                                    fontWeight = FontWeight.Black,
                                    letterSpacing = 0.7.sp,
                                    color = Limone,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Spacer(Modifier.width(6.dp))
                            // Pillola Meteo & Satellite sempre accessibile dalla testata
                            val sorrentoSpot = vm.weatherSpots.firstOrNull()
                            val meteoShape = RoundedCornerShape(8.dp)
                            Row(
                                modifier = Modifier
                                    .height(42.dp)
                                    .hardShadow(radius = 8.dp, offset = 2.dp)
                                    .clip(meteoShape)
                                    .background(Limone)
                                    .border(1.5.dp, Ink, meteoShape)
                                    .clickable { vm.openWeather() }
                                    .padding(horizontal = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Icon(
                                    imageVector = when {
                                        sorrentoSpot == null -> Icons.Outlined.Cloud
                                        sorrentoSpot.rain > 0 || WeatherApi.isRainCode(sorrentoSpot.code) -> Icons.Outlined.WaterDrop
                                        sorrentoSpot.code == 0 -> Icons.Outlined.WbSunny
                                        else -> Icons.Outlined.Cloud
                                    },
                                    contentDescription = UiStrings.t(lang, "weather_title"),
                                    tint = if (sorrentoSpot != null && sorrentoSpot.rain > 0) Vermiglio else Ink,
                                    modifier = Modifier.size(17.dp),
                                )
                                Text(
                                    text = sorrentoSpot?.let { "${it.temp}°" } ?: "Meteo",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Black,
                                    color = Ink,
                                    maxLines = 1,
                                )
                            }
                            Spacer(Modifier.width(6.dp))
                            val busy = vm.refreshing || (vm.tab == MainTab.NEWS && vm.changelogLoading)
                            val refreshShape = RoundedCornerShape(8.dp)
                            Box(
                                modifier = Modifier
                                    .size(42.dp)
                                    .hardShadow(radius = 8.dp, offset = 2.dp)
                                    .clip(refreshShape)
                                    .background(if (busy) Limone else PaperHi)
                                    .border(1.5.dp, Ink, refreshShape)
                                    .clickable(enabled = !busy) {
                                        if (vm.tab == MainTab.NEWS) vm.reloadChangelog() else vm.refresh()
                                        vm.loadWeather(force = true)
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    Icons.Outlined.Refresh,
                                    contentDescription = UiStrings.t(lang, "refresh"),
                                    tint = if (busy) InkSoft else Vermiglio,
                                    modifier = Modifier.size(21.dp),
                                )
                            }
                        }
                    }
                }
            }
        },
        bottomBar = {
            // Bottom nav del sito: barra carta, filo inchiostro, pillola vermiglia
            // sull'icona attiva, etichette maiuscole e badge preferiti.
            NavigationBar(
                containerColor = PaperHi,
                tonalElevation = 0.dp,
                modifier = Modifier.drawBehind {
                    val stroke = 2.dp.toPx()
                    drawLine(
                        color = Ink,
                        start = Offset(0f, stroke / 2),
                        end = Offset(size.width, stroke / 2),
                        strokeWidth = stroke,
                    )
                },
            ) {
                for (tab in MainTab.entries) {
                    val favCount = if (tab == MainTab.FAVORITES) vm.favorites.size else 0
                    NavigationBarItem(
                        selected = vm.tab == tab,
                        onClick = { vm.selectTab(tab) },
                        icon = {
                            if (favCount > 0) {
                                BadgedBox(
                                    badge = {
                                        Badge(
                                            containerColor = Ink,
                                            contentColor = Limone,
                                        ) {
                                            Text(
                                                text = favCount.toString(),
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.Black,
                                            )
                                        }
                                    },
                                ) {
                                    Icon(
                                        tabIcon(tab),
                                        contentDescription = null,
                                        modifier = Modifier.size(21.dp),
                                    )
                                }
                            } else {
                                Icon(
                                    tabIcon(tab),
                                    contentDescription = null,
                                    modifier = Modifier.size(21.dp),
                                )
                            }
                        },
                        label = {
                            Text(
                                tabLabel(lang, tab).uppercase(),
                                fontFamily = app.yammit.ui.YammBody,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                letterSpacing = 0.3.sp,
                                maxLines = 1,
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = PaperHi,
                            selectedTextColor = Vermiglio,
                            indicatorColor = Vermiglio,
                            unselectedIconColor = InkSoft,
                            unselectedTextColor = InkSoft,
                        ),
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            when (vm.tab) {
                MainTab.EVENTS -> EventsScreen(vm, onEnableNotifications = onNotificationAction)
                MainTab.POSTERS -> PostersScreen(vm)
                MainTab.FAVORITES -> FavoritesScreen(vm)
                MainTab.NEWS -> NewsScreen(vm)
                MainTab.SETTINGS -> SettingsScreen(
                    vm = vm,
                    onNotificationAction = onNotificationAction,
                    onOpenExactAlarms = onOpenExactAlarms,
                )
            }
        }
    }
}

private fun tabIcon(tab: MainTab): ImageVector = when (tab) {
    MainTab.EVENTS -> Icons.Outlined.CalendarMonth
    MainTab.POSTERS -> Icons.Outlined.Image
    MainTab.FAVORITES -> Icons.Filled.Favorite
    MainTab.NEWS -> Icons.Outlined.History
    MainTab.SETTINGS -> Icons.Filled.Settings
}

private fun tabLabel(lang: String, tab: MainTab): String = when (tab) {
    MainTab.EVENTS -> UiStrings.t(lang, "tab_events")
    MainTab.POSTERS -> UiStrings.t(lang, "tab_posters")
    MainTab.FAVORITES -> UiStrings.t(lang, "tab_favorites")
    MainTab.NEWS -> UiStrings.t(lang, "tab_news")
    MainTab.SETTINGS -> UiStrings.t(lang, "tab_settings")
}

@Composable
private fun UpdateDialog(vm: PublicViewModel) {
    val info: AppUpdateInfo = vm.updateInfo ?: return
    val lang = vm.lang
    val downloading = vm.updateDownloading
    AlertDialog(
        onDismissRequest = { if (!downloading) vm.dismissUpdate() },
        containerColor = PaperHi,
        title = {
            Text(
                text = UiStrings.t(lang, "update_title", "v" to info.versionName),
                style = MaterialTheme.typography.titleLarge,
                color = Ink,
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = UiStrings.t(lang, "update_text"),
                    color = InkSoft,
                    style = MaterialTheme.typography.bodyMedium,
                )
                if (info.notes.isNotBlank()) {
                    Text(info.notes, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = InkSoft)
                }
                if (downloading) {
                    LinearProgressIndicator(
                        progress = { vm.updateProgress / 100f },
                        modifier = Modifier.fillMaxWidth().height(8.dp),
                        color = Vermiglio,
                        trackColor = Paper2,
                    )
                    Text(
                        text = UiStrings.t(lang, "downloading", "p" to vm.updateProgress.toString()),
                        fontSize = 12.sp,
                        color = InkFaint,
                    )
                }
                vm.updateError?.let { err ->
                    Text(err, color = MaterialTheme.colorScheme.error, fontSize = 13.sp)
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = { vm.downloadUpdate() },
                enabled = !downloading,
            ) {
                Text(
                    text = when {
                        downloading -> UiStrings.t(lang, "downloading", "p" to vm.updateProgress.toString())
                        vm.updateError != null -> UiStrings.t(lang, "retry")
                        else -> UiStrings.t(lang, "update_now")
                    },
                    color = if (downloading) InkFaint else Vermiglio,
                    fontWeight = FontWeight.Black,
                )
            }
        },
        dismissButton = {
            TextButton(
                onClick = { vm.dismissUpdate() },
                enabled = !downloading,
            ) {
                Text(UiStrings.t(lang, "later"), color = InkSoft, fontWeight = FontWeight.Bold)
            }
        },
    )
}
