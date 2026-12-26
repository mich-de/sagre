package app.yammit.admin

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.yammit.admin.data.AdminApi
import app.yammit.admin.data.AdminApiException
import app.yammit.admin.data.AdminData
import app.yammit.admin.data.AdminSession
import app.yammit.admin.data.AppUpdateInfo
import app.yammit.admin.data.ChangelogEntry
import app.yammit.admin.data.CommitInfo
import app.yammit.admin.data.CsvEvent
import app.yammit.admin.data.DeleteEventResponse
import app.yammit.admin.data.InstagramPreviewResponse
import app.yammit.admin.data.InstagramPublishResponse
import app.yammit.admin.data.InstagramStatus
import app.yammit.admin.data.SaveChangelogResponse
import app.yammit.admin.data.SaveCsvResponse
import app.yammit.admin.data.SaveEventResponse
import app.yammit.admin.data.SaveFontiResponse
import app.yammit.admin.data.SecurityInfo
import app.yammit.admin.data.TotpGenerated
import app.yammit.admin.data.UpdateChecker
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.File

data class NoticeData(
    val kind: String,
    val text: String,
    val commit: CommitInfo? = null,
)

class AdminViewModel : ViewModel() {
    var session by mutableStateOf<AdminSession?>(null)
        private set
    var checking by mutableStateOf(true)
        private set
    var sessionError by mutableStateOf<String?>(null)
        private set

    var data by mutableStateOf<AdminData?>(null)
        private set
    var loadingData by mutableStateOf(false)
        private set
    var loadError by mutableStateOf<String?>(null)
        private set

    var notice by mutableStateOf<NoticeData?>(null)
        private set

    var changelog by mutableStateOf<List<ChangelogEntry>?>(null)
        private set
    var changelogLoading by mutableStateOf(false)
        private set
    var changelogError by mutableStateOf<String?>(null)
        private set

    var updateInfo by mutableStateOf<AppUpdateInfo?>(null)
        private set
    var updateDownloading by mutableStateOf(false)
        private set
    var updateProgress by mutableStateOf(0)
        private set
    var updateError by mutableStateOf<String?>(null)
        private set
    private var updateApk: File? = null
    private var updateCheckedAt = 0L

    fun checkUpdate(context: Context) {
        val now = System.currentTimeMillis()
        if (updateDownloading) return
        if (updateInfo != null && now - updateCheckedAt < 60_000) return
        updateCheckedAt = now
        viewModelScope.launch {
            try {
                val found = UpdateChecker.check(context.applicationContext)
                if (found != null) updateInfo = found
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
            }
        }
    }

    fun dismissUpdate() {
        if (updateDownloading) return
        updateInfo = null
        updateError = null
    }

    fun downloadUpdate(context: Context) {
        val info = updateInfo ?: return
        if (updateDownloading) return
        if (updateApk?.exists() == true) {
            launchInstaller(context)
            return
        }
        updateDownloading = true
        updateProgress = 0
        updateError = null
        viewModelScope.launch {
            try {
                val file = UpdateChecker.download(context.applicationContext, info) { pct ->
                    updateProgress = pct
                }
                updateApk = file
                launchInstaller(context)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                updateError = e.message ?: "Aggiornamento non riuscito."
            } finally {
                updateDownloading = false
            }
        }
    }

    private fun launchInstaller(context: Context) {
        val file = updateApk ?: return
        try {
            if (UpdateChecker.install(context.applicationContext, file)) {
                updateApk = null
                updateError = null
            } else {
                updateError = "Consenti l'installazione da questa fonte, poi torna nell'app."
            }
        } catch (e: Exception) {
            updateError = e.message ?: "Impossibile aprire l'installazione."
        }
    }

    fun resumeUpdateInstall(context: Context) {
        val file = updateApk ?: return
        if (!file.exists() || updateDownloading) return
        if (UpdateChecker.canInstall(context.applicationContext)) {
            launchInstaller(context)
        }
    }

    private suspend fun <T> safe(action: String, block: suspend () -> T): Result<T> {
        return try {
            Result.success(block())
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (e is AdminApiException && e.status == 401 && action !in setOf("login", "session")) {
                session = session?.copy(authenticated = false)
                sessionError = "Sessione scaduta: accedi di nuovo."
            }
            Result.failure(e)
        }
    }

    fun showNotice(kind: String, text: String, commit: CommitInfo? = null) {
        notice = NoticeData(kind, text, commit)
    }

    fun clearNotice() {
        notice = null
    }

    fun refreshSession() {
        viewModelScope.launch {
            refreshSessionNow()
        }
    }

    private suspend fun refreshSessionNow() {
        checking = true
        sessionError = null
        safe("session") { AdminSession.fromJson(AdminApi.call("session")) }
            .onSuccess { next ->
                session = next
                if (next.authenticated) loadDataNow() else data = null
            }
            .onFailure { err ->
                session = null
                sessionError = err.message ?: "Server dell'ufficio non raggiungibile."
            }
        checking = false
    }

    private suspend fun loadDataNow() {
        loadingData = true
        loadError = null
        try {
            var attempt = 0
            while (attempt < 2) {
                attempt++
                val result = safe("data") { AdminData.fromJson(AdminApi.call("data")) }
                if (result.isSuccess) {
                    data = result.getOrNull()
                    loadError = null
                    break
                }
                val err = result.exceptionOrNull()
                val retryable = err is AdminApiException && (err.status == 0 || err.status >= 500)
                if (!retryable || attempt >= 2) {
                    loadError = err?.message ?: "Impossibile leggere i dati."
                    break
                }
                kotlinx.coroutines.delay(900)
            }
        } finally {
            loadingData = false
        }
    }

    fun loadData() {
        viewModelScope.launch { loadDataNow() }
    }

    suspend fun login(password: String, code: String): Result<Unit> {
        val result = safe("login") {
            val payload = JSONObject().put("password", password)
            if (code.isNotBlank()) payload.put("code", code.trim())
            AdminApi.call("login", payload)
            Unit
        }
        if (result.isSuccess) refreshSessionNow()
        return result
    }

    fun logout() {
        viewModelScope.launch {
            safe("logout") { AdminApi.call("logout") }
            AdminApi.clearSession()
            data = null
            notice = null
            changelog = null
            changelogError = null
            refreshSessionNow()
        }
    }

    suspend fun saveEvent(
        event: CsvEvent,
        original: CsvEvent?,
        posterBase64: String?,
        posterExtraBase64: String? = null,
    ): Result<SaveEventResponse> = safe("save-event") {
        val payload = JSONObject().put("event", event.toJson())
        if (original != null) {
            payload.put("original", JSONObject().put("id", original.id).put("inizio", original.inizio))
        } else {
            payload.put("original", JSONObject.NULL)
        }
        if (!posterBase64.isNullOrBlank()) payload.put("poster", posterBase64)
        if (!posterExtraBase64.isNullOrBlank()) payload.put("posterExtra", posterExtraBase64)
        val res = SaveEventResponse.fromJson(AdminApi.call("save-event", payload))
        if (res.files.isNotEmpty()) data = data?.copy(files = res.files)
        res
    }

    suspend fun deleteEvent(id: String, inizio: String): Result<DeleteEventResponse> = safe("delete-event") {
        val payload = JSONObject().put("id", id).put("inizio", inizio)
        val res = DeleteEventResponse.fromJson(AdminApi.call("delete-event", payload))
        if (res.files.isNotEmpty()) data = data?.copy(files = res.files)
        res
    }

    suspend fun saveCsv(name: String, content: String): Result<SaveCsvResponse> = safe("save-csv") {
        val res = SaveCsvResponse.fromJson(
            AdminApi.call("save-csv", JSONObject().put("name", name).put("content", content)),
        )
        if (res.files.isNotEmpty()) data = data?.copy(files = res.files)
        res
    }

    suspend fun saveFonti(config: JSONObject): Result<SaveFontiResponse> = safe("save-fonti") {
        val res = SaveFontiResponse.fromJson(
            AdminApi.call("save-fonti", JSONObject().put("config", config)),
        )
        data = data?.copy(fonti = res.fonti)
        res
    }

    fun ensureChangelogLoaded() {
        if (changelog != null || changelogLoading) return
        reloadChangelog()
    }

    fun reloadChangelog() {
        viewModelScope.launch {
            changelogLoading = true
            changelogError = null
            safe("changelog") { AdminApi.fetchChangelog() }
                .onSuccess { changelog = it }
                .onFailure { changelogError = it.message ?: "Impossibile leggere il changelog." }
            changelogLoading = false
        }
    }

    suspend fun saveChangelogEntry(
        entry: ChangelogEntry,
        originalDate: String,
        originalTitleIt: String,
    ): Result<SaveChangelogResponse> = safe("save-changelog-entry") {
        val payload = JSONObject()
            .put(
                "original",
                JSONObject().put("date", originalDate).put("titleIt", originalTitleIt),
            )
            .put("entry", entry.toJson())
        val res = SaveChangelogResponse.fromJson(AdminApi.call("save-changelog-entry", payload))
        if (res.entries.isNotEmpty()) changelog = res.entries
        res
    }

    suspend fun instagramStatus(): Result<InstagramStatus> = safe("instagram-status") {
        InstagramStatus.fromJson(AdminApi.call("instagram-status"))
    }

    suspend fun instagramPreview(
        event: CsvEvent,
        mode: String = if (event.posterCount > 1) "carousel" else "card",
        posterOrder: List<Int> = (0 until maxOf(1, event.posterCount)).toList(),
    ): Result<InstagramPreviewResponse> = safe("instagram-preview") {
        InstagramPreviewResponse.fromJson(
            AdminApi.call(
                "instagram-preview",
                JSONObject()
                    .put("id", event.id)
                    .put("inizio", event.inizio)
                    .put("mode", mode)
                    .put("posterOrder", org.json.JSONArray(posterOrder)),
            ),
        )
    }

    suspend fun instagramPublish(
        event: CsvEvent,
        caption: String,
        mode: String = if (event.posterCount > 1) "carousel" else "card",
        posterOrder: List<Int> = (0 until maxOf(1, event.posterCount)).toList(),
        forceRepublish: Boolean = false,
    ): Result<InstagramPublishResponse> =
        safe("instagram-publish") {
            InstagramPublishResponse.fromJson(
                AdminApi.call(
                    "instagram-publish",
                    JSONObject()
                        .put("id", event.id)
                        .put("inizio", event.inizio)
                        .put("caption", caption)
                        .put("mode", mode)
                        .put("posterOrder", org.json.JSONArray(posterOrder))
                        .put("confirmed", true)
                        .put("forceRepublish", forceRepublish),
                ),
            )
        }

    suspend fun loadSecurity(): Result<SecurityInfo> = safe("security") {
        SecurityInfo.fromJson(AdminApi.call("security"))
    }

    suspend fun totpGenerate(): Result<TotpGenerated> = safe("totp-generate") {
        TotpGenerated.fromJson(AdminApi.call("totp-generate"))
    }

    suspend fun totpEnable(setupToken: String, code: String): Result<Unit> = safe("totp-enable") {
        AdminApi.call(
            "totp-enable",
            JSONObject().put("setupToken", setupToken).put("code", code.trim()),
        )
        session = session?.copy(totpRequired = true, totpConfigured = true)
        Unit
    }

    suspend fun totpDisable(code: String): Result<Unit> = safe("totp-disable") {
        AdminApi.call("totp-disable", JSONObject().put("code", code.trim()))
        session = session?.copy(totpRequired = false, totpConfigured = false)
        Unit
    }
}
