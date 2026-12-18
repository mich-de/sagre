package app.yammit.notifications

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import app.yammit.data.AppPrefs
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.StoredReminder
import java.time.Instant

enum class ReminderOption(val bit: Int) {
    DAY_BEFORE(1),
    SAME_DAY(2),
    THIRTY_MIN(4);

    companion object {
        val ALL = listOf(DAY_BEFORE, SAME_DAY, THIRTY_MIN)
    }
}

/** Promemoria scelti dall'utente: giorno prima (09:00), giorno stesso (09:00)
 *  e 30 minuti prima per gli eventi con orario. */
object ReminderScheduler {
    private const val ACTION = "app.yammit.action.EVENT_REMINDER"
    private const val EXTRA_EVENT_KEY = "eventKey"
    private const val EXTRA_OPTION = "option"

    fun triggerInstant(event: Event, option: ReminderOption): Instant? {
        val day = EventDates.startDate(event)
        return when (option) {
            ReminderOption.DAY_BEFORE ->
                day.minusDays(1).atTime(9, 0).atZone(EventDates.ROME).toInstant()
            ReminderOption.SAME_DAY ->
                day.atTime(9, 0).atZone(EventDates.ROME).toInstant()
            ReminderOption.THIRTY_MIN ->
                if (event.timed) EventDates.startInstant(event).minusSeconds(30 * 60) else null
        }
    }

    fun isAvailable(event: Event, option: ReminderOption, now: Instant = Instant.now()): Boolean =
        triggerInstant(event, option)?.isAfter(now) == true

    private fun futureMask(event: Event, now: Instant): Int =
        ReminderOption.ALL.filter { isAvailable(event, it, now) }.fold(0) { acc, option -> acc or option.bit }

    private fun requestCode(eventKey: String, option: ReminderOption): Int =
        1000 + (((eventKey + "#" + option.name).hashCode() and 0x3fffffff) % 1_000_000)

    private fun pendingIntent(
        context: Context,
        eventKey: String,
        option: ReminderOption,
        flags: Int,
    ): PendingIntent? {
        val intent = Intent(context, ReminderReceiver::class.java).apply {
            action = ACTION
            putExtra(EXTRA_EVENT_KEY, eventKey)
            putExtra(EXTRA_OPTION, option.name)
        }
        return PendingIntent.getBroadcast(
            context,
            requestCode(eventKey, option),
            intent,
            flags or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    fun hasExactAlarmAccess(context: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
            (context.getSystemService(AlarmManager::class.java)?.canScheduleExactAlarms() == true)

    fun openExactAlarmSettings(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false
        return try {
            val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                data = Uri.parse("package:${context.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    /** Attiva o disattiva una delle tre opzioni per un evento. */
    fun setOption(context: Context, event: Event, option: ReminderOption, enabled: Boolean): Boolean {
        val app = context.applicationContext
        val prefs = AppPrefs(app)
        val reminders = prefs.getReminders().toMutableMap()
        val existing = reminders[event.key]
        var flags = existing?.flags ?: 0
        flags = if (enabled) flags or option.bit else flags and option.bit.inv()
        val now = Instant.now()
        flags = flags and futureMask(event, now)
        if (flags == 0) {
            reminders.remove(event.key)
        } else {
            reminders[event.key] = StoredReminder(event, flags)
        }
        prefs.saveReminders(reminders)
        cancelEvent(app, event.key)
        scheduleFlags(app, event, flags, now)
        return flags and option.bit != 0
    }

    /** Rimuove opzioni scadute e rimette gli allarmi future (boot, aggiornamento, ripresa app). */
    fun rescheduleAll(context: Context) {
        val app = context.applicationContext
        val prefs = AppPrefs(app)
        val reminders = prefs.getReminders()
        val now = Instant.now()
        val updated = LinkedHashMap<String, StoredReminder>()
        for ((key, reminder) in reminders) {
            val flags = reminder.flags and futureMask(reminder.event, now)
            cancelEvent(app, key)
            if (flags != 0) {
                updated[reminder.event.key] = StoredReminder(reminder.event, flags)
                scheduleFlags(app, reminder.event, flags, now)
            }
        }
        if (updated != reminders) prefs.saveReminders(updated)
    }

    internal fun findActive(context: Context, eventKey: String, option: ReminderOption): StoredReminder? {
        val reminder = AppPrefs(context).getReminders()[eventKey] ?: return null
        return reminder.takeIf { it.flags and option.bit != 0 }
    }

    internal fun clearOption(context: Context, eventKey: String, option: ReminderOption) {
        val prefs = AppPrefs(context)
        val reminders = prefs.getReminders().toMutableMap()
        val reminder = reminders[eventKey] ?: return
        val flags = reminder.flags and option.bit.inv()
        if (flags == 0) reminders.remove(eventKey) else reminders[eventKey] = reminder.copy(flags = flags)
        prefs.saveReminders(reminders)
    }

    private fun cancelEvent(context: Context, eventKey: String) {
        val alarms = context.getSystemService(AlarmManager::class.java) ?: return
        for (option in ReminderOption.ALL) {
            val pi = pendingIntent(context, eventKey, option, PendingIntent.FLAG_NO_CREATE) ?: continue
            alarms.cancel(pi)
            pi.cancel()
        }
    }

    private fun scheduleFlags(context: Context, event: Event, flags: Int, now: Instant) {
        val alarms = context.getSystemService(AlarmManager::class.java) ?: return
        for (option in ReminderOption.ALL) {
            if (flags and option.bit == 0) continue
            val trigger = triggerInstant(event, option) ?: continue
            val millis = trigger.toEpochMilli()
            if (millis <= now.toEpochMilli()) continue
            val pi = pendingIntent(context, event.key, option, PendingIntent.FLAG_UPDATE_CURRENT) ?: continue
            val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
            try {
                if (exact) {
                    alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, millis, pi)
                } else {
                    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, millis, pi)
                }
            } catch (_: SecurityException) {
                try {
                    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, millis, pi)
                } catch (_: Exception) {
                }
            }
        }
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val eventKey = intent.getStringExtra("eventKey") ?: return
        val optionName = intent.getStringExtra("option") ?: return
        val option = ReminderOption.entries.firstOrNull { it.name == optionName } ?: return
        val reminder = ReminderScheduler.findActive(context, eventKey, option) ?: return
        EventNotifier.showReminder(context, reminder.event, option)
        ReminderScheduler.clearOption(context, eventKey, option)
    }
}
