package app.yammit.data

import android.content.Context
import org.json.JSONObject
import java.util.Locale

data class StoredReminder(val event: Event, val flags: Int)

/** Preferenze locali: lingua, preferiti, promemoria, eventi già visti. */
class AppPrefs(context: Context) {
    private val sp = context.applicationContext.getSharedPreferences("yammit_public", Context.MODE_PRIVATE)

    var language: String
        get() = sp.getString("lang", defaultLanguage())?.takeIf { it in UiStrings.LANGS } ?: defaultLanguage()
        set(value) { sp.edit().putString("lang", value).apply() }

    var newEventsEnabled: Boolean
        get() = sp.getBoolean("new_events_enabled", true)
        set(value) { sp.edit().putBoolean("new_events_enabled", value).apply() }

    var askedNotifications: Boolean
        get() = sp.getBoolean("asked_notifications", false)
        set(value) { sp.edit().putBoolean("asked_notifications", value).apply() }

    var favorites: Set<String>
        get() = sp.getStringSet("favorites", emptySet())?.toSet() ?: emptySet()
        set(value) { sp.edit().putStringSet("favorites", HashSet(value)).apply() }

    fun toggleFavorite(key: String): Boolean {
        val current = favorites.toMutableSet()
        val added = if (key in current) {
            current.remove(key)
            false
        } else {
            current.add(key)
            true
        }
        favorites = current
        return added
    }

    /** null = base di partenza mai inizializzata. */
    var knownEventIds: Set<String>?
        get() = if (!sp.getBoolean("known_ids_seeded", false)) null else {
            sp.getStringSet("known_event_ids", emptySet())?.toSet() ?: emptySet()
        }
        set(value) {
            if (value == null) {
                sp.edit().remove("known_event_ids").putBoolean("known_ids_seeded", false).apply()
            } else {
                sp.edit()
                    .putStringSet("known_event_ids", HashSet(value))
                    .putBoolean("known_ids_seeded", true)
                    .apply()
            }
        }

    fun getReminders(): Map<String, StoredReminder> {
        val raw = sp.getString("reminders", "{}") ?: "{}"
        val root = try {
            JSONObject(raw)
        } catch (_: Exception) {
            return emptyMap()
        }
        val out = LinkedHashMap<String, StoredReminder>()
        val keys = root.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            val obj = root.optJSONObject(key) ?: continue
            val flags = obj.optInt("flags", 0)
            if (flags == 0) continue
            val eventObj = obj.optJSONObject("event") ?: continue
            val event = Event.fromJson(eventObj)
            if (event.id.isBlank() || event.title.isBlank() || event.start.isBlank()) continue
            out[event.key] = StoredReminder(event, flags)
        }
        return out
    }

    fun saveReminders(reminders: Map<String, StoredReminder>) {
        val root = JSONObject()
        for ((_, reminder) in reminders) {
            root.put(
                reminder.event.key,
                JSONObject()
                    .put("flags", reminder.flags)
                    .put("event", reminder.event.toJson()),
            )
        }
        sp.edit().putString("reminders", root.toString()).apply()
    }

    fun reminderFlags(): Map<String, Int> = getReminders().mapValues { it.value.flags }

    companion object {
        fun defaultLanguage(): String {
            val code = Locale.getDefault().language.lowercase()
            return if (code in UiStrings.LANGS) code else "en"
        }
    }
}
