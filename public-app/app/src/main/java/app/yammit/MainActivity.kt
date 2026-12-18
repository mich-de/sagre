package app.yammit

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.NewReleases
import androidx.compose.material.icons.filled.Event
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import app.yammit.notifications.EventNotifier
import app.yammit.notifications.EXTRA_OPEN_EVENT_KEY
import app.yammit.notifications.ReminderScheduler
import app.yammit.ui.EventDetailScreen
import app.yammit.ui.EventsScreen
import app.yammit.ui.FavoritesScreen
import app.yammit.ui.Ink
import app.yammit.ui.InkFaint
import app.yammit.ui.InkSoft
import app.yammit.ui.NewsScreen
import app.yammit.ui.Paper
import app.yammit.ui.Paper2
import app.yammit.ui.PaperHi
import app.yammit.ui.SettingsScreen
import app.yammit.ui.Vermiglio
import app.yammit.ui.YammTheme

class MainActivity : ComponentActivity() {
    private val pendingOpenKey = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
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
            Surface(color = PaperHi, shadowElevation = 2.dp) {
                Column(Modifier.fillMaxWidth().statusBarsPadding()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 16.dp, end = 6.dp, top = 7.dp, bottom = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = "YammIT!",
                                style = MaterialTheme.typography.titleLarge,
                                color = Ink,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = UiStrings.t(lang, "app_tagline"),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = InkFaint,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        val busy = vm.refreshing || (vm.tab == MainTab.NEWS && vm.changelogLoading)
                        IconButton(
                            onClick = {
                                if (vm.tab == MainTab.NEWS) vm.reloadChangelog() else vm.refresh()
                            },
                            enabled = !busy,
                        ) {
                            Icon(
                                Icons.Outlined.Refresh,
                                contentDescription = UiStrings.t(lang, "refresh"),
                                tint = if (busy) InkFaint.copy(alpha = 0.45f) else Ink,
                                modifier = Modifier.size(22.dp),
                            )
                        }
                    }
                }
            }
        },
        bottomBar = {
            NavigationBar(containerColor = PaperHi, tonalElevation = 0.dp) {
                for (tab in MainTab.entries) {
                    NavigationBarItem(
                        selected = vm.tab == tab,
                        onClick = { vm.selectTab(tab) },
                        icon = {
                            Icon(
                                tabIcon(tab),
                                contentDescription = null,
                                modifier = Modifier.size(21.dp),
                            )
                        },
                        label = {
                            Text(
                                tabLabel(lang, tab),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Vermiglio,
                            selectedTextColor = Vermiglio,
                            indicatorColor = Paper2,
                            unselectedIconColor = InkFaint,
                            unselectedTextColor = InkFaint,
                        ),
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            when (vm.tab) {
                MainTab.EVENTS -> EventsScreen(vm, onEnableNotifications = onNotificationAction)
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
    MainTab.EVENTS -> Icons.Filled.Event
    MainTab.FAVORITES -> Icons.Filled.Favorite
    MainTab.NEWS -> Icons.Filled.NewReleases
    MainTab.SETTINGS -> Icons.Filled.Settings
}

private fun tabLabel(lang: String, tab: MainTab): String = when (tab) {
    MainTab.EVENTS -> UiStrings.t(lang, "tab_events")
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
                    Text(info.notes, fontSize = 13.sp, color = InkSoft)
                }
                if (downloading) {
                    LinearProgressIndicator(
                        progress = { vm.updateProgress / 100f },
                        modifier = Modifier.fillMaxWidth(),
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
                    fontWeight = FontWeight.Bold,
                )
            }
        },
        dismissButton = {
            TextButton(
                onClick = { vm.dismissUpdate() },
                enabled = !downloading,
            ) {
                Text(UiStrings.t(lang, "later"), color = InkSoft)
            }
        },
    )
}
