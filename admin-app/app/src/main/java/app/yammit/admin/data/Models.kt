package app.yammit.admin.data

import org.json.JSONArray
import org.json.JSONObject

internal fun JSONObject.nullableString(key: String): String? {
    if (!has(key) || isNull(key)) return null
    return optString(key)
}

internal fun JSONObject.stringOrEmpty(key: String): String {
    if (!has(key) || isNull(key)) return ""
    return optString(key)
}

data class AdminFile(
    val name: String,
    val content: String,
) {
    companion object {
        fun fromJson(o: JSONObject) = AdminFile(
            name = o.stringOrEmpty("name"),
            content = o.stringOrEmpty("content"),
        )
    }
}

data class AdminSession(
    val authenticated: Boolean = false,
    val configured: Boolean = false,
    val writable: Boolean = false,
    val mode: String = "",
    val totpRequired: Boolean = false,
    val totpConfigured: Boolean = false,
    val totpError: String? = null,
    val repo: String? = null,
    val branch: String? = null,
    val readOnlyReason: String? = null,
    val error: String? = null,
) {
    companion object {
        fun fromJson(o: JSONObject) = AdminSession(
            authenticated = o.optBoolean("authenticated", false),
            configured = o.optBoolean("configured", false),
            writable = o.optBoolean("writable", false),
            mode = o.stringOrEmpty("mode"),
            totpRequired = o.optBoolean("totpRequired", false),
            totpConfigured = o.optBoolean("totpConfigured", false),
            totpError = o.nullableString("totpError")?.takeIf { it.isNotBlank() },
            repo = o.nullableString("repo")?.takeIf { it.isNotBlank() },
            branch = o.nullableString("branch")?.takeIf { it.isNotBlank() },
            readOnlyReason = o.nullableString("readOnlyReason")?.takeIf { it.isNotBlank() },
            error = o.nullableString("error")?.takeIf { it.isNotBlank() },
        )
    }
}

data class AdminData(
    val mode: String,
    val writable: Boolean,
    val files: List<AdminFile>,
    val fonti: JSONObject,
) {
    companion object {
        fun fromJson(o: JSONObject): AdminData {
            val files = mutableListOf<AdminFile>()
            o.optJSONArray("files")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { files += AdminFile.fromJson(it) }
                }
            }
            val fonti = o.optJSONObject("fonti") ?: JSONObject()
                .put("version", 1)
                .put("sources", JSONArray())
                .put("aliases", JSONArray())
            return AdminData(
                mode = o.stringOrEmpty("mode"),
                writable = o.optBoolean("writable", false),
                files = files,
                fonti = fonti,
            )
        }
    }
}

data class CommitInfo(
    val local: Boolean = false,
    val commitSha: String? = null,
    val commitUrl: String? = null,
    val branch: String? = null,
    val files: List<String> = emptyList(),
    val message: String? = null,
    val at: String? = null,
) {
    companion object {
        fun fromJson(o: JSONObject?): CommitInfo? {
            if (o == null) return null
            val files = mutableListOf<String>()
            o.optJSONArray("files")?.let { arr ->
                for (i in 0 until arr.length()) files += arr.optString(i)
            }
            return CommitInfo(
                local = o.optBoolean("local", false),
                commitSha = o.nullableString("commitSha"),
                commitUrl = o.nullableString("commitUrl"),
                branch = o.nullableString("branch"),
                files = files,
                message = o.nullableString("message"),
                at = o.nullableString("at"),
            )
        }
    }
}

data class PosterUploaded(
    val name: String,
    val path: String,
    val width: Int,
    val height: Int,
    val bytes: Int,
) {
    companion object {
        fun fromJson(o: JSONObject) = PosterUploaded(
            name = o.stringOrEmpty("name"),
            path = o.stringOrEmpty("path"),
            width = o.optInt("width"),
            height = o.optInt("height"),
            bytes = o.optInt("bytes"),
        )
    }
}

data class SaveEventResponse(
    val files: List<AdminFile>,
    val event: CsvEvent,
    val poster: PosterUploaded?,
    val posterExtra: PosterUploaded? = null,
    val commit: CommitInfo?,
) {
    companion object {
        fun fromJson(o: JSONObject): SaveEventResponse {
            val files = mutableListOf<AdminFile>()
            o.optJSONArray("files")?.let { arr ->
                for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { files += AdminFile.fromJson(it) }
            }
            val event = o.optJSONObject("event")?.let { CsvEvent.fromJson(it) } ?: CsvEvent()
            val poster = o.optJSONObject("poster")?.let { PosterUploaded.fromJson(it) }
            val posterExtra = o.optJSONObject("posterExtra")?.let { PosterUploaded.fromJson(it) }
            return SaveEventResponse(files, event, poster, posterExtra, CommitInfo.fromJson(o.optJSONObject("commit")))
        }
    }
}

data class DeleteEventResponse(
    val files: List<AdminFile>,
    val deleted: CsvEvent?,
    val commit: CommitInfo?,
) {
    companion object {
        fun fromJson(o: JSONObject): DeleteEventResponse {
            val files = mutableListOf<AdminFile>()
            o.optJSONArray("files")?.let { arr ->
                for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { files += AdminFile.fromJson(it) }
            }
            return DeleteEventResponse(
                files = files,
                deleted = o.optJSONObject("deleted")?.let { CsvEvent.fromJson(it) },
                commit = CommitInfo.fromJson(o.optJSONObject("commit")),
            )
        }
    }
}

data class SaveCsvResponse(
    val files: List<AdminFile>,
    val commit: CommitInfo?,
    val unchanged: Boolean,
) {
    companion object {
        fun fromJson(o: JSONObject): SaveCsvResponse {
            val files = mutableListOf<AdminFile>()
            o.optJSONArray("files")?.let { arr ->
                for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { files += AdminFile.fromJson(it) }
            }
            return SaveCsvResponse(
                files = files,
                commit = CommitInfo.fromJson(o.optJSONObject("commit")),
                unchanged = o.optBoolean("unchanged", false),
            )
        }
    }
}

data class SaveFontiResponse(
    val fonti: JSONObject,
    val commit: CommitInfo?,
    val unchanged: Boolean,
) {
    companion object {
        fun fromJson(o: JSONObject) = SaveFontiResponse(
            fonti = o.optJSONObject("fonti") ?: JSONObject(),
            commit = CommitInfo.fromJson(o.optJSONObject("commit")),
            unchanged = o.optBoolean("unchanged", false),
        )
    }
}

data class ChangelogEntry(
    val date: String,
    val type: String = "novita",
    val title: Map<String, String> = emptyMap(),
    val text: Map<String, String> = emptyMap(),
) {
    val titleIt: String get() = title["it"].orEmpty()

    fun toJson(): JSONObject {
        val t = JSONObject()
        for (lang in CHANGELOG_LANGS) {
            val value = title[lang]?.trim().orEmpty()
            if (value.isNotEmpty()) t.put(lang, value)
        }
        val x = JSONObject()
        for (lang in CHANGELOG_LANGS) {
            val value = text[lang]?.replace("\r\n", "\n")?.trim().orEmpty()
            if (value.isNotEmpty()) x.put(lang, value)
        }
        return JSONObject()
            .put("date", date)
            .put("type", "novita")
            .put("title", t)
            .put("text", x)
    }

    companion object {
        fun fromJson(o: JSONObject): ChangelogEntry {
            fun langMap(key: String): Map<String, String> {
                val src = o.optJSONObject(key) ?: return emptyMap()
                val out = linkedMapOf<String, String>()
                for (lang in CHANGELOG_LANGS) {
                    val value = src.stringOrEmpty(lang)
                    if (value.isNotEmpty()) out[lang] = value
                }
                return out
            }
            return ChangelogEntry(
                date = o.stringOrEmpty("date"),
                type = o.stringOrEmpty("type").ifEmpty { "novita" },
                title = langMap("title"),
                text = langMap("text"),
            )
        }
    }
}

data class SaveChangelogResponse(
    val entry: ChangelogEntry?,
    val entries: List<ChangelogEntry>,
    val commit: CommitInfo?,
    val unchanged: Boolean,
) {
    companion object {
        fun fromJson(o: JSONObject): SaveChangelogResponse {
            val entries = mutableListOf<ChangelogEntry>()
            o.optJSONArray("entries")?.let { arr ->
                for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { entries += ChangelogEntry.fromJson(it) }
            }
            return SaveChangelogResponse(
                entry = o.optJSONObject("entry")?.let { ChangelogEntry.fromJson(it) },
                entries = entries,
                commit = CommitInfo.fromJson(o.optJSONObject("commit")),
                unchanged = o.optBoolean("unchanged", false),
            )
        }
    }
}

data class InstagramStatus(
    val configured: Boolean,
    val missing: List<String>,
    val account: String,
) {
    companion object {
        fun fromJson(o: JSONObject): InstagramStatus {
            val missing = mutableListOf<String>()
            o.optJSONArray("missing")?.let { arr ->
                for (i in 0 until arr.length()) missing += arr.optString(i)
            }
            return InstagramStatus(
                configured = o.optBoolean("configured", false),
                missing = missing,
                account = o.stringOrEmpty("account").ifEmpty { "@yammit.app" },
            )
        }
    }
}

data class InstagramPreviewImage(
    val dataUrl: String,
    val width: Int,
    val height: Int,
)

data class InstagramPreviewResponse(
    val dataUrl: String,
    val width: Int,
    val height: Int,
    val kicker: String?,
    val banner: String?,
    val address: String?,
    val source: String?,
    val mode: String = "card",
    val posterCount: Int = 1,
    val images: List<InstagramPreviewImage> = emptyList(),
    val series: List<CsvEvent> = emptyList(),
    val existingPostUrl: String = "",
) {
    companion object {
        fun fromJson(o: JSONObject): InstagramPreviewResponse {
            val images = mutableListOf<InstagramPreviewImage>()
            o.optJSONArray("images")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let {
                        images += InstagramPreviewImage(
                            dataUrl = it.stringOrEmpty("dataUrl"),
                            width = it.optInt("width"),
                            height = it.optInt("height"),
                        )
                    }
                }
            }
            val series = mutableListOf<CsvEvent>()
            o.optJSONArray("series")?.let { arr ->
                for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { series += CsvEvent.fromJson(it) }
            }
            return InstagramPreviewResponse(
                dataUrl = o.stringOrEmpty("dataUrl"),
                width = o.optInt("width"),
                height = o.optInt("height"),
                kicker = o.nullableString("kicker")?.takeIf { it.isNotBlank() },
                banner = o.nullableString("banner")?.takeIf { it.isNotBlank() },
                address = o.nullableString("address")?.takeIf { it.isNotBlank() },
                source = o.nullableString("source")?.takeIf { it.isNotBlank() },
                mode = o.stringOrEmpty("mode").ifEmpty { "card" },
                posterCount = o.optInt("posterCount", maxOf(1, images.size)),
                images = images,
                series = series,
                existingPostUrl = o.stringOrEmpty("existingPostUrl"),
            )
        }
    }
}

data class InstagramPublishResponse(
    val account: String,
    val mediaId: String,
    val permalink: String?,
    val imageUrl: String?,
    val publishedAt: String?,
    val mode: String = "card",
    val posterCount: Int = 1,
) {
    companion object {
        fun fromJson(o: JSONObject) = InstagramPublishResponse(
            account = o.stringOrEmpty("account").ifEmpty { "@yammit.app" },
            mediaId = o.stringOrEmpty("mediaId"),
            permalink = o.nullableString("permalink")?.takeIf { it.isNotBlank() },
            imageUrl = o.nullableString("imageUrl")?.takeIf { it.isNotBlank() },
            publishedAt = o.nullableString("publishedAt")?.takeIf { it.isNotBlank() },
            mode = o.stringOrEmpty("mode").ifEmpty { "card" },
            posterCount = o.optInt("posterCount", 1),
        )
    }
}

data class SecurityInfo(
    val passwordConfigured: Boolean,
    val totpConfigured: Boolean,
    val totpRequired: Boolean,
    val totpInvalid: Boolean,
    val totpSource: String,
    val totpCanManage: Boolean,
    val totpStoreAvailable: Boolean,
    val totpError: String?,
    val sessionDays: Int,
) {
    companion object {
        fun fromJson(o: JSONObject) = SecurityInfo(
            passwordConfigured = o.optBoolean("passwordConfigured", false),
            totpConfigured = o.optBoolean("totpConfigured", false),
            totpRequired = o.optBoolean("totpRequired", false),
            totpInvalid = o.optBoolean("totpInvalid", false),
            totpSource = o.stringOrEmpty("totpSource"),
            totpCanManage = o.optBoolean("totpCanManage", false),
            totpStoreAvailable = o.optBoolean("totpStoreAvailable", false),
            totpError = o.nullableString("totpError")?.takeIf { it.isNotBlank() },
            sessionDays = o.optInt("sessionDays", 7),
        )
    }
}

data class TotpGenerated(
    val secret: String,
    val otpauthUrl: String,
    val setupToken: String,
    val stepSeconds: Int,
    val digits: Int,
    val algorithm: String,
) {
    companion object {
        fun fromJson(o: JSONObject) = TotpGenerated(
            secret = o.stringOrEmpty("secret"),
            otpauthUrl = o.stringOrEmpty("otpauthUrl"),
            setupToken = o.stringOrEmpty("setupToken"),
            stepSeconds = o.optInt("stepSeconds", 30),
            digits = o.optInt("digits", 6),
            algorithm = o.stringOrEmpty("algorithm").ifEmpty { "SHA1" },
        )
    }
}

val CHANGELOG_LANGS = listOf("it", "en", "es", "pt")
