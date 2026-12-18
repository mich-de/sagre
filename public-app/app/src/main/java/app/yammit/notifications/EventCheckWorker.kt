package app.yammit.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import app.yammit.data.AppPrefs
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.PublicApi
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.concurrent.TimeUnit

/** Confronta gli eventi in corso/futuri con quelli già visti e notifica i nuovi. */
object NewEventsChecker {
    private const val TAG = "YammitEvents"
    private val mutex = Mutex()

    suspend fun check(context: Context, provided: List<Event>? = null) {
        val app = context.applicationContext
        val prefs = AppPrefs(app)
        if (!prefs.newEventsEnabled) return
        val all = provided ?: PublicApi.fetchEvents()
        mutex.withLock {
            val current = AppPrefs(app)
            if (!current.newEventsEnabled) return
            val relevant = all.filter { !EventDates.isOver(it) }
            val ids = relevant.map { it.id }.toSet()
            val known = current.knownEventIds
            if (known == null) {
                current.knownEventIds = ids
                return
            }
            val fresh = relevant
                .filter { it.id !in known }
                .sortedWith(compareBy { EventDates.startInstant(it) })
            if (fresh.isEmpty()) {
                current.knownEventIds = ids
                return
            }
            if (EventNotifier.canNotify(app)) {
                EventNotifier.ensureChannels(app)
                EventNotifier.showNewEvents(app, fresh)
                current.knownEventIds = ids
                Log.i(TAG, "notificati ${fresh.size} nuovi eventi")
            } else {
                Log.i(TAG, "${fresh.size} nuovi eventi in attesa del permesso notifiche")
            }
        }
    }

    /** Base di partenza senza notificare (prima accensione o riattivazione avvisi). */
    suspend fun seed(context: Context, provided: List<Event>? = null) {
        val app = context.applicationContext
        val all = try {
            provided ?: PublicApi.fetchEvents()
        } catch (_: Exception) {
            return
        }
        mutex.withLock {
            AppPrefs(app).knownEventIds = all.filter { !EventDates.isOver(it) }.map { it.id }.toSet()
        }
    }
}

class EventCheckWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        return try {
            NewEventsChecker.check(applicationContext)
            Result.success()
        } catch (e: Exception) {
            Log.w("YammitEvents", "controllo periodico fallito: ${e.javaClass.simpleName}")
            Result.retry()
        }
    }

    companion object {
        private const val PERIODIC_WORK = "yammit_event_check_periodic"
        private const val NOW_WORK = "yammit_event_check_now"

        fun schedule(context: Context) {
            val request = PeriodicWorkRequestBuilder<EventCheckWorker>(3, TimeUnit.HOURS, 30, TimeUnit.MINUTES)
                .setConstraints(
                    Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED)
                        .build(),
                )
                .build()
            WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
                PERIODIC_WORK,
                ExistingPeriodicWorkPolicy.UPDATE,
                request,
            )
        }

        fun enqueueNow(context: Context) {
            val request = OneTimeWorkRequestBuilder<EventCheckWorker>()
                .setConstraints(
                    Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED)
                        .build(),
                )
                .build()
            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                NOW_WORK,
                ExistingWorkPolicy.KEEP,
                request,
            )
        }

        fun cancel(context: Context) {
            val wm = WorkManager.getInstance(context.applicationContext)
            wm.cancelUniqueWork(PERIODIC_WORK)
            wm.cancelUniqueWork(NOW_WORK)
        }
    }
}

/** Dopo riavvio, aggiornamento app o cambio ora/fuso: rimette allarmi e controlli. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        ReminderScheduler.rescheduleAll(context)
        val prefs = AppPrefs(context)
        if (prefs.newEventsEnabled) {
            EventCheckWorker.schedule(context)
        }
    }
}
