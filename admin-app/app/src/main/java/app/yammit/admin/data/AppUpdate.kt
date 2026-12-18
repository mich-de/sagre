package app.yammit.admin.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.util.Log
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.security.MessageDigest

data class AppUpdateInfo(
    val versionCode: Long,
    val versionName: String,
    val apkUrl: String,
    val sha256: String,
    val notes: String,
)

/** Controlla il manifest pubblico, scarica l'APK e lancia l'installer di sistema.
 *  Il download viene verificato con SHA-256 prima di installare. */
object UpdateChecker {
    private const val TAG = "YammitUpdate"
    private const val MANIFEST_API =
        "https://api.github.com/repos/mich-de/sagre/contents/web/public/app/admin/latest.json?ref=main"
    private const val MANIFEST_SITE = "https://yammit.app/app/admin/latest.json"
    private val ALLOWED_HOSTS = setOf(
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "raw.githubusercontent.com",
        "yammit.app",
    )
    private val SHA256_RE = Regex("^[a-fA-F0-9]{64}$")

    fun currentVersionCode(context: Context): Long {
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        return PackageInfoCompat.getLongVersionCode(info)
    }

    fun canInstall(context: Context): Boolean =
        context.packageManager.canRequestPackageInstalls()

    suspend fun check(context: Context): AppUpdateInfo? = withContext(Dispatchers.IO) {
        val current = currentVersionCode(context)
        val currentName = try {
            context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: ""
        } catch (_: Exception) {
            ""
        }
        var lastError: Exception? = null
        for (url in listOf(MANIFEST_API, MANIFEST_SITE)) {
            try {
                val text = getText(url)
                val json = JSONObject(text)
                val versionCode = json.optLong("versionCode", 0L)
                val versionName = json.optString("versionName", "").trim()
                val apkUrl = json.optString("apkUrl", "").trim()
                val sha = json.optString("sha256", "").trim()
                val notes = json.optString("notes", "").trim()
                if (versionCode <= current) return@withContext null
                if (versionName.isEmpty() || apkUrl.isEmpty() || !SHA256_RE.matches(sha)) {
                    throw IllegalArgumentException("Manifest aggiornamento non valido")
                }
                if (!isAllowedHttpsUrl(apkUrl)) {
                    throw IllegalArgumentException("URL aggiornamento non consentito")
                }
                Log.i(TAG, "update available current=$current ($currentName) remote=$versionCode ($versionName)")
                return@withContext AppUpdateInfo(versionCode, versionName, apkUrl, sha.lowercase(), notes)
            } catch (e: Exception) {
                lastError = e
            }
        }
        Log.i(TAG, "update check failed: ${lastError?.javaClass?.simpleName ?: "nessuna risposta"}")
        null
    }

    suspend fun download(
        context: Context,
        info: AppUpdateInfo,
        onProgress: (Int) -> Unit,
    ): File = withContext(Dispatchers.IO) {
        val dir = File(context.cacheDir, "updates").apply { mkdirs() }
        val target = File(dir, "yammit-admin-${info.versionName}.apk")
        val partial = File(dir, "yammit-admin-${info.versionName}.apk.part")
        if (partial.exists()) partial.delete()
        val conn = (URL(info.apkUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 60_000
            instanceFollowRedirects = true
            setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream, */*")
            setRequestProperty("User-Agent", "YammIT-Admin-Android/1.0")
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw Exception("Download non riuscito (HTTP $code).")
            if (!isAllowedHttpsUrl(conn.url.toString())) {
                throw Exception("Download da indirizzo non consentito.")
            }
            val total = conn.contentLengthLong
            val digest = MessageDigest.getInstance("SHA-256")
            var read = 0L
            var lastPct = -1
            conn.inputStream.use { input ->
                partial.outputStream().use { output ->
                    val buf = ByteArray(16 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        output.write(buf, 0, n)
                        digest.update(buf, 0, n)
                        read += n
                        if (total > 0) {
                            val pct = ((read * 100) / total).toInt().coerceIn(0, 100)
                            if (pct != lastPct) {
                                lastPct = pct
                                onProgress(pct)
                            }
                        }
                    }
                }
            }
            if (read <= 0L) throw Exception("Download vuoto.")
            val hash = digest.digest().joinToString("") { "%02x".format(it) }
            if (!hash.equals(info.sha256, ignoreCase = true)) {
                partial.delete()
                throw Exception("APK non valido: controllo di integrità fallito.")
            }
            if (target.exists()) target.delete()
            if (!partial.renameTo(target)) {
                partial.copyTo(target, overwrite = true)
                partial.delete()
            }
            onProgress(100)
            target
        } catch (e: Exception) {
            partial.delete()
            throw e
        } finally {
            conn.disconnect()
        }
    }

    /** Apre l'installer; false se manca il permesso (apre la schermata nelle impostazioni). */
    fun install(context: Context, apk: File): Boolean {
        if (!apk.exists()) return false
        if (!canInstall(context)) {
            openInstallSettings(context)
            return false
        }
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.updates", apk)
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true)
        }
        context.startActivity(intent)
        return true
    }

    fun openInstallSettings(context: Context) {
        val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            val fallback = Intent(Settings.ACTION_SECURITY_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                context.startActivity(fallback)
            } catch (_: Exception) {
            }
        }
    }

    private fun isAllowedHttpsUrl(value: String): Boolean {
        return try {
            val uri = URI(value)
            uri.scheme.equals("https", ignoreCase = true) && uri.host?.lowercase() in ALLOWED_HOSTS
        } catch (_: Exception) {
            false
        }
    }

    private fun getText(url: String): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 10_000
            readTimeout = 15_000
            setRequestProperty("Accept", "application/vnd.github.raw, application/json")
            setRequestProperty("Cache-Control", "no-cache")
            setRequestProperty("User-Agent", "YammIT-Admin-Android/1.0")
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw Exception("HTTP $code")
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }
}
