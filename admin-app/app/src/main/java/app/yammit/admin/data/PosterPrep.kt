package app.yammit.admin.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.util.Base64
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

const val GITHUB_SITE = "https://mich-de.github.io/sagre/"

data class PreparedPoster(
    val base64: String,
    val bytes: Int,
    val width: Int,
    val height: Int,
)

private val POSTER_PATH = Regex("""^(?:https://mich-de\.github\.io/sagre/|/sagre/|/)?(posters/[^?#]+)(\?[^#]*)?$""")

/** Porta il percorso locandina sull'origine che ha l'immagine aggiornata. */
fun posterUrl(raw: String): String {
    val m = POSTER_PATH.find(raw) ?: return raw
    val path = m.groupValues[1].replace(Regex("""\.svg$"""), ".webp")
    val query = m.groupValues[2]
    return "$GITHUB_SITE$path$query"
}

fun posterDisplayUrl(raw: String): String {
    if (raw.isBlank()) return ""
    return if (raw.startsWith("http://") || raw.startsWith("https://")) raw else posterUrl(raw)
}

fun formatBytes(bytes: Int): String {
    if (bytes < 1024) return "$bytes B"
    if (bytes < 1024 * 1024) return "${(bytes / 1024f).roundToInt()} KB"
    return String.format(java.util.Locale.ITALIAN, "%.1f MB", bytes / 1024f / 1024f)
}

fun decodeBase64Image(dataUrl: String): Bitmap? {
    return try {
        val raw = dataUrl.trim().let { if (it.startsWith("data:")) it.substringAfter(',', "") else it }
        if (raw.isBlank()) return null
        val bytes = Base64.decode(raw, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
    } catch (_: Exception) {
        null
    }
}

/**
 * Legge un'immagine scelta dall'utente, la ridimensiona (lato lungo max
 * 1600px), la converte in WebP e restituisce il base64 da inviare all'ufficio.
 */
fun preparePoster(context: Context, uri: Uri): PreparedPoster {
    val resolver = context.contentResolver
    val sourceBytes = resolver.openInputStream(uri)?.use { input ->
        val out = ByteArrayOutputStream()
        val buf = ByteArray(64 * 1024)
        var total = 0
        while (true) {
            val n = input.read(buf)
            if (n < 0) break
            total += n
            if (total > 20 * 1024 * 1024) {
                throw IllegalArgumentException("Immagine troppo pesante: massimo 20 MB.")
            }
            out.write(buf, 0, n)
        }
        out.toByteArray()
    } ?: throw IllegalArgumentException("Immagine non leggibile: prova con un altro file.")
    if (sourceBytes.isEmpty()) throw IllegalArgumentException("Immagine vuota o non valida.")

    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
        throw IllegalArgumentException("Immagine non leggibile: prova con un altro file.")
    }
    val longSide = max(bounds.outWidth, bounds.outHeight)
    var sample = 1
    while (longSide / sample > 2048) sample *= 2
    val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sample }
    val decoded = BitmapFactory.decodeByteArray(sourceBytes, 0, sourceBytes.size, decodeOpts)
        ?: throw IllegalArgumentException("Immagine non leggibile: prova con un altro file.")
    if (decoded.width <= 0 || decoded.height <= 0) throw IllegalArgumentException("Immagine vuota o non valida.")

    val scale = minOf(1f, 1600f / max(decoded.width, decoded.height))
    val targetW = max(1, (decoded.width * scale).roundToInt())
    val targetH = max(1, (decoded.height * scale).roundToInt())
    val canvasBitmap = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(canvasBitmap)
    canvas.drawColor(Color.parseColor("#FFF8EC"))
    val scaled = Bitmap.createScaledBitmap(decoded, targetW, targetH, true)
    canvas.drawBitmap(scaled, 0f, 0f, null)
    if (scaled !== decoded) scaled.recycle()
    decoded.recycle()

    if (targetW < 120 || targetH < 120) {
        canvasBitmap.recycle()
        throw IllegalArgumentException("Immagine troppo piccola (minimo 120px per lato).")
    }

    var bytes: ByteArray? = null
    for (quality in listOf(86, 78, 68, 56)) {
        val out = ByteArrayOutputStream()
        val ok = if (Build.VERSION.SDK_INT >= 30) {
            canvasBitmap.compress(Bitmap.CompressFormat.WEBP_LOSSY, quality, out)
        } else {
            @Suppress("DEPRECATION")
            canvasBitmap.compress(Bitmap.CompressFormat.WEBP, quality, out)
        }
        if (!ok) continue
        bytes = out.toByteArray()
        if (bytes.size <= 1_900_000) break
    }
    canvasBitmap.recycle()
    val result = bytes ?: throw IllegalArgumentException("Impossibile convertire l'immagine in WebP.")
    if (result.size > 3_000_000) {
        throw IllegalArgumentException("Locandina troppo pesante (${formatBytes(result.size)}): massimo 3 MB.")
    }
    return PreparedPoster(
        base64 = Base64.encodeToString(result, Base64.NO_WRAP),
        bytes = result.size,
        width = targetW,
        height = targetH,
    )
}
