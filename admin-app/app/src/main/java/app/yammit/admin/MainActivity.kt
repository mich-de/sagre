package app.yammit.admin

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Event
import androidx.compose.material.icons.outlined.Hub
import androidx.compose.material.icons.outlined.Logout
import androidx.compose.material.icons.outlined.NewReleases
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import app.yammit.admin.data.AdminSession
import app.yammit.admin.ui.ChangelogScreen
import app.yammit.admin.ui.EventsScreen
import app.yammit.admin.ui.FontiScreen
import app.yammit.admin.ui.Ink
import app.yammit.admin.ui.InkFaint
import app.yammit.admin.ui.InkSoft
import app.yammit.admin.ui.LoadingBox
import app.yammit.admin.ui.LoginScreen
import app.yammit.admin.ui.NoticeBox
import app.yammit.admin.ui.Paper
import app.yammit.admin.ui.Paper2
import app.yammit.admin.ui.PaperHi
import app.yammit.admin.ui.RawCsvScreen
import app.yammit.admin.ui.SecurityScreen
import app.yammit.admin.ui.Vermiglio
import app.yammit.admin.ui.YammAdminTheme
import app.yammit.admin.ui.HelperText
import app.yammit.admin.ui.SmallButton

private enum class AdminTab(val label: String, val icon: ImageVector) {
    Eventi("Eventi", Icons.Outlined.Event),
    Changelog("Novità", Icons.Outlined.NewReleases),
    Csv("CSV", Icons.Outlined.Description),
    Fonti("Fonti", Icons.Outlined.Hub),
    Sicurezza("Sicurezza", Icons.Outlined.Security),
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            YammAdminTheme {
                AdminApp()
            }
        }
    }
}

@Composable
private fun AdminApp(vm: AdminViewModel = viewModel()) {
    LaunchedEffect(Unit) {
        if (vm.session == null) vm.refreshSession()
    }

    Box(Modifier.fillMaxSize().background(Paper)) {
        val session = vm.session
        when {
            session == null && vm.checking -> {
                Box(
                    modifier = Modifier.statusBarsPadding().fillMaxSize().padding(20.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    LoadingBox("Connessione all'ufficio YammIT…")
                }
            }
            session != null && session.authenticated -> {
                AdminShell(vm, session)
            }
            else -> LoginScreen(vm)
        }
    }
}

@Composable
private fun AdminShell(vm: AdminViewModel, session: AdminSession) {
    var tab by remember { mutableStateOf(AdminTab.Eventi) }
    val writable = session.writable && (vm.data?.writable ?: true)
    val notice = vm.notice
    val data = vm.data

    Scaffold(
        containerColor = Paper,
        topBar = {
            Surface(color = PaperHi, shadowElevation = 2.dp) {
                Column(Modifier.fillMaxWidth().statusBarsPadding()) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(start = 14.dp, end = 2.dp, top = 6.dp, bottom = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                "YammIT Admin",
                                style = MaterialTheme.typography.titleLarge,
                                color = Ink,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                when {
                                    session.mode == "local" -> "Ufficio locale · ${data?.files?.size ?: 0} file"
                                    session.repo != null -> "${session.repo} · ${session.branch ?: "main"}"
                                    else -> "yammit.app · ufficio CSV"
                                },
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = InkFaint,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        if (!writable && session.readOnlyReason != null) {
                            Text(
                                "Sola lettura",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = Vermiglio,
                                modifier = Modifier.padding(end = 4.dp),
                            )
                        }
                        IconButton(onClick = { vm.loadData() }, enabled = !vm.loadingData) {
                            Icon(Icons.Outlined.Refresh, contentDescription = "Ricarica dati", tint = Ink, modifier = Modifier.size(21.dp))
                        }
                        IconButton(onClick = { vm.logout() }) {
                            Icon(Icons.Outlined.Logout, contentDescription = "Esci", tint = Ink, modifier = Modifier.size(21.dp))
                        }
                    }
                }
            }
        },
        bottomBar = {
            NavigationBar(containerColor = PaperHi, tonalElevation = 0.dp) {
                for (t in AdminTab.entries) {
                    NavigationBarItem(
                        selected = tab == t,
                        onClick = { tab = t },
                        icon = { Icon(t.icon, contentDescription = null, modifier = Modifier.size(21.dp)) },
                        label = { Text(t.label, fontSize = 11.sp, fontWeight = FontWeight.Bold) },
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
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            if (!writable) {
                val reason = session.readOnlyReason ?: "Accesso in sola lettura: puoi consultare i dati ma non salvarli."
                Box(Modifier.padding(horizontal = 12.dp, vertical = 6.dp)) {
                    NoticeBox(NoticeData("warn", reason))
                }
            }
            notice?.let { n ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                        .background(Paper)
                        .padding(0.dp),
                    verticalAlignment = Alignment.Top,
                ) {
                    Box(Modifier.weight(1f)) {
                        NoticeBox(n)
                    }
                    IconButton(onClick = { vm.clearNotice() }, modifier = Modifier.size(36.dp)) {
                        Icon(Icons.Outlined.Close, contentDescription = "Chiudi avviso", tint = InkSoft, modifier = Modifier.size(18.dp))
                    }
                }
            }

            Box(Modifier.weight(1f).fillMaxWidth()) {
                when {
                    data == null && vm.loadingData -> {
                        Box(Modifier.padding(12.dp)) {
                            LoadingBox("Carico eventi, fonti e CSV…")
                        }
                    }
                    data == null && vm.loadError != null -> {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            NoticeBox(NoticeData("error", vm.loadError ?: "Impossibile leggere i dati."))
                            SmallButton("Riprova", Icons.Outlined.Refresh, onClick = { vm.loadData() })
                        }
                    }
                    else -> {
                        val contentPadding = PaddingValues(top = 6.dp, bottom = 4.dp)
                        when (tab) {
                            AdminTab.Eventi -> EventsScreen(vm, writable, contentPadding)
                            AdminTab.Changelog -> ChangelogScreen(vm, writable, contentPadding)
                            AdminTab.Csv -> RawCsvScreen(vm, writable, contentPadding)
                            AdminTab.Fonti -> FontiScreen(vm, writable, contentPadding)
                            AdminTab.Sicurezza -> SecurityScreen(vm, contentPadding)
                        }
                    }
                }
            }
        }
    }
}
