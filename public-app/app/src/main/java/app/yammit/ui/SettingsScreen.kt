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
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.AddCircleOutline
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Cloud
import androidx.compose.material.icons.outlined.CreditCard
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.LocalCafe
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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

        item(key = "quick_tools") {
            ActionCard(modifier = Modifier.padding(horizontal = 14.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Limone.copy(alpha = 0.55f))
                        .border(1.3.dp, Ink, RoundedCornerShape(14.dp))
                        .clickable { vm.openWeather() }
                        .padding(horizontal = 12.dp, vertical = 11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconBubble(icon = Icons.Outlined.Cloud, background = PaperHi)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "weather_title"),
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.Black,
                            color = Ink,
                        )
                        Text(
                            text = UiStrings.t(lang, "weather_sub"),
                            fontSize = 11.5.sp,
                            color = InkSoft,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Paper)
                        .border(1.3.dp, Ink, RoundedCornerShape(14.dp))
                        .clickable { openExternalUrl(context, "${EventLinks.SITE_ORIGIN}/#/segnala") }
                        .padding(horizontal = 12.dp, vertical = 11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconBubble(icon = Icons.Outlined.AddCircleOutline, background = Limone)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "report_event_title"),
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.Black,
                            color = Ink,
                        )
                        Text(
                            text = UiStrings.t(lang, "report_event_sub"),
                            fontSize = 11.5.sp,
                            color = InkSoft,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        item(key = "coffee") {
            CoffeeSupportCard(
                vm = vm,
                modifier = Modifier.padding(horizontal = 14.dp),
            )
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
    openExternalUrl(context, EventLinks.SITE_ORIGIN)
}

fun openExternalUrl(context: Context, url: String) {
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    } catch (_: Exception) {
    }
}

private data class CoffeeMethod(
    val label: String,
    val subtitleKey: String,
    val url: String,
    val icon: ImageVector,
    val iconBg: Color,
    val iconFg: Color,
)

@Composable
fun CoffeeSupportCard(
    vm: PublicViewModel,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val lang = vm.lang
    val links = vm.donateLinks
    var pendingMethod by remember { mutableStateOf<String?>(null) }

    val methods = listOf(
        CoffeeMethod(
            label = "Revolut",
            subtitleKey = "coffee_revolut_sub",
            url = links.revolut,
            icon = Icons.Outlined.CreditCard,
            iconBg = Ink,
            iconFg = Limone,
        ),
        CoffeeMethod(
            label = "PayPal",
            subtitleKey = "coffee_paypal_sub",
            url = links.paypal,
            icon = Icons.Outlined.AccountBalanceWallet,
            iconBg = Vermiglio,
            iconFg = PaperHi,
        ),
        CoffeeMethod(
            label = "Buy Me a Coffee",
            subtitleKey = "coffee_bmc_sub",
            url = links.buyMeACoffee,
            icon = Icons.Outlined.LocalCafe,
            iconBg = Limone,
            iconFg = Ink,
        ),
    )

    ActionCard(
        modifier = modifier,
        background = PaperHi,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconBubble(icon = Icons.Outlined.LocalCafe, background = Limone)
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    text = UiStrings.t(lang, "coffee_kicker").uppercase(),
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.7.sp,
                    color = Vermiglio,
                )
                Text(
                    text = UiStrings.t(lang, "coffee_title"),
                    style = MaterialTheme.typography.titleMedium,
                    fontSize = 18.sp,
                    color = Ink,
                )
            }
            Surface(
                shape = RoundedCornerShape(50),
                color = Paper,
                border = BorderStroke(1.dp, Ink.copy(alpha = 0.35f)),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        Icons.Filled.Favorite,
                        contentDescription = null,
                        tint = Vermiglio,
                        modifier = Modifier.size(11.dp),
                    )
                    Text(
                        text = UiStrings.t(lang, "coffee_badge"),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = InkSoft,
                    )
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        Text(
            text = UiStrings.t(lang, "coffee_body"),
            fontSize = 12.5.sp,
            lineHeight = 17.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = InkSoft,
        )

        Spacer(Modifier.height(12.dp))
        val rowShape = RoundedCornerShape(14.dp)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            for (method in methods) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(rowShape)
                        .background(Paper)
                        .border(1.4.dp, Ink, rowShape)
                        .clickable {
                            if (method.url.isNotBlank()) {
                                pendingMethod = null
                                openExternalUrl(context, method.url)
                            } else {
                                pendingMethod = method.label
                                vm.loadDonateLinks()
                            }
                        }
                        .padding(horizontal = 11.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(method.iconBg)
                            .border(1.2.dp, Ink, RoundedCornerShape(10.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = method.icon,
                            contentDescription = null,
                            tint = method.iconFg,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = method.label,
                            fontFamily = YammDisplay,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Black,
                            color = Ink,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = UiStrings.t(lang, method.subtitleKey),
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkSoft,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Icon(
                        imageVector = Icons.AutoMirrored.Outlined.OpenInNew,
                        contentDescription = null,
                        tint = Vermiglio,
                        modifier = Modifier.size(17.dp),
                    )
                }
            }
        }

        pendingMethod?.let { name ->
            Spacer(Modifier.height(10.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Limone.copy(alpha = 0.4f))
                    .border(1.2.dp, Ink.copy(alpha = 0.35f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 11.dp, vertical = 9.dp),
            ) {
                Text(
                    text = UiStrings.t(lang, "coffee_pending", "name" to name),
                    fontSize = 12.sp,
                    lineHeight = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = Ink,
                )
            }
        }
    }
}
