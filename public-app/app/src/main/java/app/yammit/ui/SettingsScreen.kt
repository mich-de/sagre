@file:OptIn(ExperimentalLayoutApi::class)

package app.yammit.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.EventLinks
import app.yammit.data.UiStrings
import app.yammit.notifications.EventNotifier
import app.yammit.notifications.ReminderScheduler

private val LANGUAGE_NAMES = linkedMapOf(
    "it" to "Italiano",
    "en" to "English",
    "es" to "Español",
    "pt" to "Português",
)

@Composable
fun SettingsScreen(
    vm: PublicViewModel,
    onNotificationAction: () -> Unit,
    onOpenExactAlarms: () -> Unit,
) {
    val context = LocalContext.current
    val lang = vm.lang
    val versionName = rememberVersionName(context)

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(top = 12.dp, bottom = 24.dp),
    ) {
        item(key = "header") {
            Text(
                text = UiStrings.t(lang, "tab_settings"),
                style = MaterialTheme.typography.headlineSmall,
                color = Ink,
            )
        }

        item(key = "language") {
            ActionCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Outlined.Language,
                        contentDescription = null,
                        tint = Vermiglio,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = UiStrings.t(lang, "language"),
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink,
                    )
                }
                Spacer(Modifier.height(10.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for ((code, name) in LANGUAGE_NAMES) {
                        YammChip(
                            text = name,
                            selected = lang == code,
                            onClick = { vm.setLanguage(code) },
                        )
                    }
                }
            }
        }

        item(key = "notifications") {
            ActionCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Outlined.Notifications,
                        contentDescription = null,
                        tint = Vermiglio,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = UiStrings.t(lang, "notifications"),
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink,
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "notif_new_events"),
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Ink,
                        )
                        Text(
                            text = UiStrings.t(lang, "notif_new_events_hint"),
                            fontSize = 12.sp,
                            color = InkSoft,
                            lineHeight = 16.sp,
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    Switch(
                        checked = vm.newEventsEnabled,
                        onCheckedChange = { vm.updateNewEventsEnabled(it) },
                    )
                }
                Spacer(Modifier.height(10.dp))
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(onClick = onNotificationAction),
                    shape = RoundedCornerShape(8.dp),
                    color = Paper,
                    border = BorderStroke(1.dp, Ink.copy(alpha = 0.14f)),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val allowed = vm.notificationsAllowed
                        Icon(
                            imageVector = if (allowed) Icons.Outlined.CheckCircle else Icons.Outlined.ErrorOutline,
                            contentDescription = null,
                            tint = if (allowed) Color(0xFF2F6B32) else Vermiglio,
                            modifier = Modifier.size(19.dp),
                        )
                        Spacer(Modifier.width(8.dp))
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = UiStrings.t(lang, "notif_permission"),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = Ink,
                            )
                            Text(
                                text = UiStrings.t(
                                    lang,
                                    if (allowed) "notif_granted" else "notif_denied",
                                ),
                                fontSize = 12.sp,
                                color = if (allowed) InkSoft else Vermiglio,
                            )
                        }
                    }
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    text = UiStrings.t(lang, "notif_reminders_hint"),
                    fontSize = 12.sp,
                    color = InkSoft,
                    lineHeight = 17.sp,
                )
                TextButton(
                    onClick = { EventNotifier.openNotificationSettings(context) },
                    contentPadding = PaddingValues(horizontal = 0.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = UiStrings.t(lang, "notif_open_settings"),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = Vermiglio,
                    )
                }
            }
        }

        if (!vm.exactAlarmAllowed && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            item(key = "exact_alarm") {
                ActionCard {
                    Text(
                        text = UiStrings.t(lang, "exact_alarm_title"),
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = UiStrings.t(lang, "exact_alarm_hint"),
                        fontSize = 12.sp,
                        color = InkSoft,
                        lineHeight = 17.sp,
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = onOpenExactAlarms,
                        shape = RoundedCornerShape(6.dp),
                    ) {
                        Text(
                            text = UiStrings.t(lang, "exact_alarm_enable"),
                            fontWeight = FontWeight.Bold,
                            color = Vermiglio,
                        )
                    }
                }
            }
        }

        item(key = "about") {
            ActionCard {
                Text(
                    text = UiStrings.t(lang, "about_section"),
                    style = MaterialTheme.typography.titleMedium,
                    color = Ink,
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = UiStrings.t(lang, "app_version"),
                        fontSize = 13.sp,
                        color = InkSoft,
                        modifier = Modifier.weight(1f),
                    )
                    Text(
                        text = versionName,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Ink,
                    )
                }
                Spacer(Modifier.height(4.dp))
                TextButton(
                    onClick = { openWebsite(context) },
                    contentPadding = PaddingValues(horizontal = 0.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = EventLinks.SITE_ORIGIN.removePrefix("https://"),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Vermiglio,
                    )
                }
                Text(
                    text = "YammIT! · ${UiStrings.t(lang, "app_tagline")}",
                    fontSize = 11.sp,
                    color = InkFaint,
                )
            }
        }
    }
}

@Composable
private fun rememberVersionName(context: Context): String {
    return androidx.compose.runtime.remember(context) {
        try {
            context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: "1.0.0"
        } catch (_: Exception) {
            "1.0.0"
        }
    }
}

private fun openWebsite(context: Context) {
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(EventLinks.SITE_ORIGIN)))
    } catch (_: Exception) {
    }
}
