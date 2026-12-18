@file:OptIn(ExperimentalLayoutApi::class)

package app.yammit.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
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
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(bottom = 28.dp),
    ) {
        item(key = "header") {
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
                        color = Vermiglio.copy(alpha = 0.55f),
                        radius = size.width * 0.3f,
                        center = Offset(size.width * 0.97f, size.height * 0.1f),
                    )
                    drawCircle(
                        color = Limone.copy(alpha = 0.15f),
                        radius = size.width * 0.2f,
                        center = Offset(size.width * 0.04f, size.height * 0.95f),
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth().padding(18.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .background(Limone)
                            .border(1.5.dp, Ink, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Filled.Settings,
                            contentDescription = null,
                            tint = Ink,
                            modifier = Modifier.size(27.dp),
                        )
                    }
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "tab_settings"),
                            fontFamily = YammDisplay,
                            fontSize = 26.sp,
                            lineHeight = 27.sp,
                            fontWeight = FontWeight.Black,
                            color = PaperHi,
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            YammWordmark(light = true, fontSize = 12.sp)
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = "v$versionName",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = PaperHi.copy(alpha = 0.78f),
                            )
                        }
                    }
                }
            }
        }

        item(key = "language") {
            ActionCard(modifier = Modifier.padding(horizontal = 14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconBubble(icon = Icons.Outlined.Language, background = Limone)
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = UiStrings.t(lang, "language"),
                        style = MaterialTheme.typography.titleMedium,
                        fontSize = 17.sp,
                        color = Ink,
                    )
                }
                Spacer(Modifier.height(12.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for ((code, name) in LANGUAGE_NAMES) {
                        YammChip(
                            text = name,
                            selected = lang == code,
                            onClick = { vm.setLanguage(code) },
                            selectedColor = Limone,
                        )
                    }
                }
            }
        }

        item(key = "notifications") {
            ActionCard(modifier = Modifier.padding(horizontal = 14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconBubble(icon = Icons.Outlined.Notifications, background = Limone)
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = UiStrings.t(lang, "notifications"),
                        style = MaterialTheme.typography.titleMedium,
                        fontSize = 17.sp,
                        color = Ink,
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "notif_new_events"),
                            fontSize = 14.sp,
                            fontWeight = FontWeight.ExtraBold,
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
                        colors = yammSwitchColors(),
                    )
                }
                Spacer(Modifier.height(10.dp))
                val allowed = vm.notificationsAllowed
                val permShape = RoundedCornerShape(14.dp)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(permShape)
                        .background(if (allowed) Foglia.copy(alpha = 0.16f) else Limone)
                        .border(1.2.dp, Ink, permShape)
                        .clickable(onClick = onNotificationAction)
                        .padding(horizontal = 10.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = if (allowed) Icons.Outlined.CheckCircle else Icons.Outlined.ErrorOutline,
                        contentDescription = null,
                        tint = if (allowed) Foglia else Vermiglio,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(Modifier.width(8.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "notif_permission"),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Black,
                            color = Ink,
                        )
                        Text(
                            text = UiStrings.t(
                                lang,
                                if (allowed) "notif_granted" else "notif_denied",
                            ),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkSoft,
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                Text(
                    text = UiStrings.t(lang, "notif_reminders_hint"),
                    fontSize = 12.sp,
                    color = InkSoft,
                    lineHeight = 17.sp,
                )
                Text(
                    text = UiStrings.t(lang, "notif_open_settings"),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Black,
                    color = Vermiglio,
                    modifier = Modifier
                        .padding(top = 6.dp)
                        .clip(RoundedCornerShape(50))
                        .clickable { EventNotifier.openNotificationSettings(context) }
                        .padding(horizontal = 4.dp, vertical = 5.dp),
                )
            }
        }

        if (!vm.exactAlarmAllowed && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            item(key = "exact_alarm") {
                ActionCard(
                    modifier = Modifier.padding(horizontal = 14.dp),
                    background = Limone,
                ) {
                    Text(
                        text = UiStrings.t(lang, "exact_alarm_title"),
                        style = MaterialTheme.typography.titleMedium,
                        fontSize = 17.sp,
                        color = Ink,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = UiStrings.t(lang, "exact_alarm_hint"),
                        fontSize = 12.sp,
                        color = InkSoft,
                        lineHeight = 17.sp,
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = onOpenExactAlarms,
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Limone),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
                    ) {
                        Text(
                            text = UiStrings.t(lang, "exact_alarm_enable"),
                            fontWeight = FontWeight.Black,
                            fontSize = 13.sp,
                        )
                    }
                }
            }
        }

        item(key = "about") {
            ActionCard(
                modifier = Modifier.padding(horizontal = 14.dp),
                background = PaperHi,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconBubble(icon = Icons.Filled.Settings, background = Limone)
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = UiStrings.t(lang, "about_section"),
                        style = MaterialTheme.typography.titleMedium,
                        fontSize = 17.sp,
                        color = Ink,
                    )
                }
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = UiStrings.t(lang, "app_version"),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkSoft,
                        modifier = Modifier.weight(1f),
                    )
                    Pill(text = versionName, background = Ink, foreground = Limone)
                }
                Spacer(Modifier.height(10.dp))
                val linkShape = RoundedCornerShape(14.dp)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(linkShape)
                        .background(Paper)
                        .border(1.2.dp, Ink, linkShape)
                        .clickable { openWebsite(context) }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        Icons.Outlined.Language,
                        contentDescription = null,
                        tint = Ink,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = EventLinks.SITE_ORIGIN.removePrefix("https://"),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Black,
                        color = Ink,
                        modifier = Modifier.weight(1f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = UiStrings.t(lang, "open_link"),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Black,
                        color = Vermiglio,
                    )
                }
                Spacer(Modifier.height(10.dp))
                Text(
                    text = "YammIT! · ${UiStrings.t(lang, "app_tagline")}",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkFaint,
                )
            }
        }
    }
}

@Composable
private fun IconBubble(icon: ImageVector, background: Color) {
    Box(
        modifier = Modifier
            .size(38.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(background)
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
}

@Composable
private fun yammSwitchColors() = SwitchDefaults.colors(
    checkedThumbColor = Limone,
    checkedTrackColor = Ink,
    uncheckedThumbColor = InkFaint,
    uncheckedTrackColor = Paper2,
    uncheckedBorderColor = Ink.copy(alpha = 0.5f),
)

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
