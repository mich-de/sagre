package app.yammit.notifications

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import app.yammit.MainActivity
import app.yammit.R
import app.yammit.data.AppPrefs
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.Places
import app.yammit.data.UiStrings

const val EXTRA_OPEN_EVENT_KEY = "app.yammit.OPEN_EVENT_KEY"
const val CHANNEL_NEW_EVENTS = "yammit_new_events"
const val CHANNEL_REMINDERS = "yammit_reminders"

/** Canali, permessi e notifiche di sistema per nuovi eventi e promemoria. */
object EventNotifier {
    private const val TAG = "YammitNotify"
    private const val NOTIF_NEW_ID = 1001

    fun ensureChannels(context: Context, lang: String = AppPrefs(context).language) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        val newChannel = NotificationChannel(
            CHANNEL_NEW_EVENTS,
            UiStrings.t(lang, "channel_events"),
            NotificationManager.IMPORTANCE_DEFAULT,
        ).apply {
            description = UiStrings.t(lang, "notif_new_events_hint")
            enableVibration(true)
        }
        val reminderChannel = NotificationChannel(
            CHANNEL_REMINDERS,
            UiStrings.t(lang, "channel_reminders"),
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = UiStrings.t(lang, "notif_reminders_hint")
            enableVibration(true)
        }
        manager.createNotificationChannel(newChannel)
        manager.createNotificationChannel(reminderChannel)
    }

    fun canNotify(context: Context): Boolean {
        val granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        return granted && NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    fun permissionGranted(context: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    private fun post(context: Context, id: Int, notification: android.app.Notification) {
        if (!canNotify(context)) return
        try {
            NotificationManagerCompat.from(context).notify(id, notification)
        } catch (e: SecurityException) {
            Log.w(TAG, "notifica non consentita: ${e.javaClass.simpleName}")
        }
    }

    private fun openIntent(context: Context, eventKey: String?): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            action = "app.yammit.action.OPEN"
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (!eventKey.isNullOrBlank()) putExtra(EXTRA_OPEN_EVENT_KEY, eventKey)
        }
        val requestCode = eventKey?.hashCode() ?: 0
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    fun showNewEvents(context: Context, events: List<Event>) {
        if (events.isEmpty()) return
        ensureChannels(context)
        val lang = AppPrefs(context).language
        val title = UiStrings.t(lang, "notif_new_title")
        val first = events.first().title
        val text = if (events.size == 1) {
            UiStrings.t(lang, "notif_new_one", "title" to first)
        } else {
            UiStrings.t(lang, "notif_new_many", "n" to events.size.toString(), "title" to first)
        }
        val shown = events.take(8)
        val lines = shown.joinToString("\n") { "• ${it.title}" }
        val bigText = if (events.size > shown.size) "$lines\n+${events.size - shown.size}" else lines
        val notification = NotificationCompat.Builder(context, CHANNEL_NEW_EVENTS)
            .setSmallIcon(R.drawable.ic_stat_yammit)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bigText.ifBlank { text }))
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setColor(0xFFD93A2B.toInt())
            .setContentIntent(openIntent(context, null))
            .build()
        post(context, NOTIF_NEW_ID, notification)
    }

    fun showReminder(context: Context, event: Event, option: ReminderOption) {
        ensureChannels(context)
        val lang = AppPrefs(context).language
        val titleKey = when (option) {
            ReminderOption.DAY_BEFORE -> "notif_reminder_title_before"
            ReminderOption.SAME_DAY -> "notif_reminder_title_same"
            ReminderOption.THIRTY_MIN -> "notif_reminder_title_30"
        }
        val title = UiStrings.t(lang, titleKey, "title" to event.title)
        val whenText = EventDates.fullRange(event, lang)
        val place = Places.placeOf(event.location) ?: event.location
        val where = if (place.isBlank()) "" else UiStrings.t(lang, "notif_reminder_where", "place" to place)
        val body = UiStrings.t(lang, "notif_reminder_body", "when" to whenText, "where" to where)
        val notification = NotificationCompat.Builder(context, CHANNEL_REMINDERS)
            .setSmallIcon(R.drawable.ic_stat_yammit)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setColor(0xFFD93A2B.toInt())
            .setContentIntent(openIntent(context, event.key))
            .build()
        val id = 2000 + ((event.key + "#" + option.name).hashCode() and 0x7fffffff) % 100000
        post(context, id, notification)
    }

    fun openNotificationSettings(context: Context) {
        try {
            val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
            openAppDetails(context)
        }
    }

    fun openAppDetails(context: Context) {
        try {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:${context.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }
}
