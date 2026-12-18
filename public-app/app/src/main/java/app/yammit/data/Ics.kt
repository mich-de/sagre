package app.yammit.data

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import java.io.File
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.text.Normalizer

/** File .ics (RFC 5545) e apertura nell'app calendario di sistema. */
object Ics {
    private const val CRLF = "\r\n"
    private const val PRODID = "-//YammIT!//Cartellone di paese//IT"
    private val STAMP = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC)
    private val DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd")
    private val MARKS = Regex("""\p{M}+""")

    private fun esc(value: String): String = value
        .replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace(Regex("""\r\n|\r|\n"""), "\\n")

    /** Piegatura a 75 ottetti UTF-8, non a 75 caratteri. */
    private fun fold(line: String): String {
        if (line.toByteArray(Charsets.UTF_8).size <= 75) return line
        val out = ArrayList<String>()
        val current = StringBuilder()
        var size = 0
        var i = 0
        while (i < line.length) {
            val cp = line.codePointAt(i)
            i += Character.charCount(cp)
            val piece = String(Character.toChars(cp))
            val width = piece.toByteArray(Charsets.UTF_8).size
            val limit = if (out.isEmpty()) 75 else 74
            if (size + width > limit && current.isNotEmpty()) {
                out += current.toString()
                current.setLength(0)
                size = 0
            }
            current.append(piece)
            size += width
        }
        if (current.isNotEmpty()) out += current.toString()
        return out.joinToString("$CRLF ")
    }

    private fun utcStamp(instant: Instant): String = STAMP.format(instant)

    private fun vevent(
        event: Event,
        stamp: String,
        title: String,
        location: String,
        description: String,
    ): List<String> {
        val lines = ArrayList<String>()
        lines += "BEGIN:VEVENT"
        lines += "UID:${event.id}@eventi-e-sagre"
        lines += "DTSTAMP:$stamp"
        if (event.allDay) {
            val startDay = EventDates.startDate(event)
            val endExclusive = EventDates.endInclusiveDate(event).plusDays(1)
            lines += "DTSTART;VALUE=DATE:${DATE_FMT.format(startDay)}"
            lines += "DTEND;VALUE=DATE:${DATE_FMT.format(endExclusive)}"
        } else {
            lines += "DTSTART:${utcStamp(EventDates.startInstant(event))}"
            lines += "DTEND:${utcStamp(EventDates.endExclusiveInstant(event))}"
        }
        lines += "SUMMARY:${esc(title)}"
        if (location.isNotBlank()) lines += "LOCATION:${esc(location)}"
        if (description.isNotBlank()) lines += "DESCRIPTION:${esc(description)}"
        lines += "URL:${esc(EventLinks.eventUrl(event))}"
        lines += "END:VEVENT"
        return lines
    }

    fun buildIcs(
        events: List<Event>,
        name: String,
        titleOf: (Event) -> String = { it.title },
        locationOf: (Event) -> String = { it.location },
        descriptionOf: (Event) -> String = { it.description },
    ): String {
        val stamp = utcStamp(Instant.now())
        val lines = ArrayList<String>()
        lines += "BEGIN:VCALENDAR"
        lines += "VERSION:2.0"
        lines += "PRODID:$PRODID"
        lines += "CALSCALE:GREGORIAN"
        lines += "METHOD:PUBLISH"
        lines += "X-WR-CALNAME:${esc(name)}"
        for (event in events) {
            lines += vevent(
                event = event,
                stamp = stamp,
                title = titleOf(event),
                location = locationOf(event),
                description = descriptionOf(event),
            )
        }
        lines += "END:VCALENDAR"
        return lines.joinToString(CRLF) { fold(it) } + CRLF
    }

    fun fileName(title: String): String {
        val slug = Normalizer.normalize(title, Normalizer.Form.NFD)
            .replace(MARKS, "")
            .lowercase()
            .replace(Regex("""[^a-z0-9]+"""), "-")
            .trim('-')
            .take(60)
        return "${slug.ifEmpty { "cartellone" }}.ics"
    }

    /** Apre il file nell'app calendario; ripiega sulla condivisione. */
    fun openInCalendar(context: Context, ics: String, name: String, fileName: String): Boolean {
        return try {
            val dir = File(context.cacheDir, "ics").apply { mkdirs() }
            val file = File(dir, fileName)
            file.writeText(ics, Charsets.UTF_8)
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
            val view = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "text/calendar")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            try {
                context.startActivity(view)
            } catch (_: ActivityNotFoundException) {
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = "text/calendar"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                context.startActivity(Intent.createChooser(send, name))
            }
            true
        } catch (_: Exception) {
            false
        }
    }
}
