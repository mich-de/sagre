@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package app.yammit.admin.ui

import android.app.DatePickerDialog
import androidx.compose.foundation.clickable
import android.app.TimePickerDialog
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ChevronLeft
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.Save
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Upload
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.AdminViewModel
import app.yammit.admin.NoticeData
import app.yammit.admin.data.CsvEvent
import app.yammit.admin.data.PreparedPoster
import app.yammit.admin.data.SaveEventResponse
import app.yammit.admin.data.composeEventDates
import app.yammit.admin.data.formatBytes
import app.yammit.admin.data.generateEventId
import app.yammit.admin.data.initialEventEnd
import app.yammit.admin.data.monthFileOf
import app.yammit.admin.data.normalizeEvent
import app.yammit.admin.data.parseEventsCsv
import app.yammit.admin.data.preparePoster
import app.yammit.admin.data.rowKey
import app.yammit.admin.data.RomeTime
import app.yammit.admin.data.validateEvent
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.Month
import java.time.YearMonth
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

private fun eventWhen(event: CsvEvent): String {
    val allDay = event.tuttoGiorno == "si" || (event.inizio.isNotEmpty() && !event.inizio.contains('T'))
    return RomeTime.formatEventWhenIt(event.inizio, event.fine, allDay)
}

private data class EventRow(val event: CsvEvent, val file: String)

private data class EditTarget(val initial: CsvEvent, val original: CsvEvent?)

private fun monthLabel(monthKey: String): String {
    return try {
        val ym = YearMonth.parse(monthKey)
        val name = ym.month.getDisplayName(TextStyle.FULL, Locale.ITALIAN)
        name.replaceFirstChar { it.uppercase() } + " " + ym.year
    } catch (_: Exception) {
        monthKey
    }
}

private fun shortMonth(month: Int): String {
    return try {
        Month.of(month).getDisplayName(TextStyle.SHORT, Locale.ITALIAN).replace(".", "")
    } catch (_: Exception) {
        ""
    }
}

private data class DateBadge(val day: String, val month: String, val year: String)

private fun dateBadge(inizio: String): DateBadge? {
    val raw = inizio.take(10)
    if (!Regex("""^\d{4}-\d{2}-\d{2}$""").matches(raw)) return null
    return try {
        val d = LocalDate.parse(raw)
        DateBadge("%02d".format(d.dayOfMonth), shortMonth(d.monthValue), d.year.toString())
    } catch (_: Exception) {
        null
    }
}

private enum class AdminDateFilter(val label: String) {
    OGGI("Oggi"), DOMANI("Domani"), WEEKEND("Weekend"), SETTE("Prossimi 7 giorni"), TUTTI("Tutti")
}

/** Intervallo [primo, ultimo] giorni inclusi, Europe/Rome; null = tutti. */
private fun adminDateRange(filter: AdminDateFilter, today: LocalDate): Pair<LocalDate, LocalDate>? = when (filter) {
    AdminDateFilter.OGGI -> today to today
    AdminDateFilter.DOMANI -> today.plusDays(1) to today.plusDays(1)
    AdminDateFilter.WEEKEND -> when (today.dayOfWeek) {
        DayOfWeek.SATURDAY -> today to today.plusDays(1)
        DayOfWeek.SUNDAY -> today to today
        else -> {
            val sat = today.plusDays((DayOfWeek.SATURDAY.value - today.dayOfWeek.value).toLong())
            sat to sat.plusDays(1)
        }
    }
    AdminDateFilter.SETTE -> today to today.plusDays(6)
    AdminDateFilter.TUTTI -> null
}

/** L'evento tocca l'intervallo? Include gli in corso (fine esclusiva se tutto-giorno). */
private fun eventInRange(event: CsvEvent, range: Pair<LocalDate, LocalDate>?): Boolean {
    if (range == null) return true
    val startDay = RomeTime.isoToRomeInput(event.inizio).first
    if (!RomeTime.isValidDateInput(startDay)) return false
    val start = LocalDate.parse(startDay)
    val allDay = event.tuttoGiorno == "si" || !event.inizio.contains('T')
    var end = start
    if (event.fine.isNotBlank()) {
        val endDay = RomeTime.isoToRomeInput(event.fine).first
        if (RomeTime.isValidDateInput(endDay)) {
            end = LocalDate.parse(endDay)
            if (allDay && end > start) end = end.minusDays(1)
        }
    }
    if (end < start) end = start
    return start <= range.second && end >= range.first
}

@Composable
fun EventsScreen(vm: AdminViewModel, writable: Boolean, contentPadding: PaddingValues) {
    val files = vm.data?.files.orEmpty()
    val allRows = remember(files) {
        val out = mutableListOf<EventRow>()
        for (f in files) {
            val parsed = parseEventsCsv(f.content)
            for (raw in parsed.rows) {
                val norm = normalizeEvent(raw)
                if (norm.id.isNotEmpty() || norm.titolo.isNotEmpty() || norm.inizio.isNotEmpty()) {
                    out.add(EventRow(norm, f.name))
                }
            }
        }
        out
    }
    val months = remember(files) {
        val set = linkedSetOf<String>()
        for (f in files) {
            val m = Regex("""^eventi-(\d{4})-(\d{2})\.csv$""").find(f.name) ?: continue
            set.add("${m.groupValues[1]}-${m.groupValues[2]}")
        }
        set.sortedDescending()
    }

    var query by remember { mutableStateOf("") }
    var month by remember { mutableStateOf("all") }
    var visibility by remember { mutableStateOf("all") }
    var dateFilter by remember { mutableStateOf(AdminDateFilter.OGGI) }
    var sortAsc by remember { mutableStateOf(true) }
    var page by remember { mutableStateOf(1) }
    var editing by remember { mutableStateOf<EditTarget?>(null) }
    var deleting by remember { mutableStateOf<CsvEvent?>(null) }
    var instagramFor by remember { mutableStateOf<CsvEvent?>(null) }

    val today = remember { LocalDate.now(RomeTime.ROME) }
    val dateCounts = remember(allRows, today) {
        AdminDateFilter.entries.associateWith { f ->
            val range = adminDateRange(f, today)
            allRows.count { eventInRange(it.event, range) }
        }
    }
    val filtered = remember(allRows, query, month, visibility, dateFilter, sortAsc, today) {
        val q = query.trim().lowercase()
        val range = adminDateRange(dateFilter, today)
        val list = allRows.filter { row ->
            val e = row.event
            if (!eventInRange(e, range)) return@filter false
            if (month != "all" && !e.inizio.startsWith(month)) return@filter false
            val visible = e.visibile == "si"
            if (visibility == "visibili" && !visible) return@filter false
            if (visibility == "nascosti" && visible) return@filter false
            if (q.isEmpty()) return@filter true
            listOf(e.titolo, e.luogo, e.descrizione, e.id).joinToString(" ").lowercase().contains(q)
        }
        val sorted = list.sortedWith { a, b ->
            val ta = RomeTime.parseCsvDateMillis(a.event.inizio)
            val tb = RomeTime.parseCsvDateMillis(b.event.inizio)
            var cmp = when {
                ta == null && tb == null -> 0
                ta == null -> 1
                tb == null -> -1
                else -> ta.compareTo(tb)
            }
            if (!sortAsc) cmp = -cmp
            if (cmp != 0) return@sortedWith cmp
            val title = a.event.titolo.compareTo(b.event.titolo, ignoreCase = true)
            if (title != 0) title else a.event.id.compareTo(b.event.id)
        }
        sorted
    }

    LaunchedEffect(query, month, visibility, dateFilter, sortAsc) { page = 1 }

    val pageSize = 20
    val pages = max(1, ceil(filtered.size / pageSize.toDouble()).toInt())
    val currentPage = min(page, pages)
    val visibleRows = filtered.drop((currentPage - 1) * pageSize).take(pageSize)
    val filtersActive = query.isNotBlank() || month != "all" || visibility != "all" || dateFilter != AdminDateFilter.OGGI
    val resetFilters = {
        query = ""
        month = "all"
        visibility = "all"
        dateFilter = AdminDateFilter.OGGI
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(contentPadding)
            .padding(horizontal = 12.dp),
    ) {
        ActionCard {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Cerca titolo, luogo, descrizione, ID…", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                for (f in AdminDateFilter.entries) {
                    ChoiceChip("${f.label} ${dateCounts[f] ?: 0}", dateFilter == f, onClick = {
                        dateFilter = f
                        if (f != AdminDateFilter.TUTTI) month = "all"
                    })
                }
            }
            Spacer(Modifier.height(6.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                ChoiceChip("Tutti i mesi", month == "all", onClick = { month = "all" })
                for (m in months) {
                    ChoiceChip(monthLabel(m), month == m, onClick = {
                        month = m
                        dateFilter = AdminDateFilter.TUTTI
                    })
                }
            }
            Spacer(Modifier.height(6.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                ChoiceChip("Tutti", visibility == "all", onClick = { visibility = "all" })
                ChoiceChip("Visibili", visibility == "visibili", onClick = { visibility = "visibili" })
                ChoiceChip("Nascosti", visibility == "nascosti", onClick = { visibility = "nascosti" })
                ChoiceChip(if (sortAsc) "Data ↑" else "Data ↓", selected = false, onClick = { sortAsc = !sortAsc })
            }
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "${filtered.size} ${if (filtered.size == 1) "evento" else "eventi"} su ${allRows.size}",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkSoft,
                    modifier = Modifier.weight(1f),
                )
                if (filtersActive) {
                    Text(
                        "Azzera filtri",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Vermiglio,
                        modifier = Modifier.padding(start = 8.dp).clickable { resetFilters() },
                    )
                }
            }
        }

        Spacer(Modifier.height(8.dp))

        if (visibleRows.isEmpty()) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ActionCard {
                    Column(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("Nessun evento trovato", style = MaterialTheme.typography.titleLarge, color = Ink)
                        Spacer(Modifier.height(4.dp))
                        HelperText(
                            if (filtersActive) "Cambia ricerca o filtri, oppure crea un nuovo evento."
                            else if (files.isEmpty()) "L'archivio CSV è vuoto: crea il primo evento del cartellone."
                            else "Crea il primo evento del cartellone.",
                        )
                        Spacer(Modifier.height(10.dp))
                        Button(
                            onClick = { editing = EditTarget(CsvEvent.empty(), null) },
                            enabled = writable,
                            shape = RoundedCornerShape(4.dp),
                        ) {
                            Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Nuovo evento", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(bottom = 12.dp),
            ) {
                item(key = "new-event") {
                    Button(
                        onClick = { editing = EditTarget(CsvEvent.empty(), null) },
                        enabled = writable,
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier.fillMaxWidth().height(42.dp),
                    ) {
                        Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Nuovo evento", fontWeight = FontWeight.Bold)
                    }
                }
                items(visibleRows, key = { "${rowKey(it.event)}|${it.file}" }) { row ->
                    EventCard(
                        row = row,
                        writable = writable,
                        onEdit = {
                            editing = EditTarget(row.event, row.event.copy(creato = row.event.creato))
                        },
                        onDuplicate = {
                            editing = EditTarget(
                                row.event.copy(
                                    id = "",
                                    creato = "",
                                    aggiornato = "",
                                    titolo = if (row.event.titolo.isNotBlank()) "${row.event.titolo} (copia)" else "",
                                ),
                                null,
                            )
                        },
                        onDelete = { deleting = row.event },
                        onInstagram = { instagramFor = row.event },
                    )
                }
                if (pages > 1) {
                    item(key = "pager") {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            TextButton(onClick = { page = max(1, currentPage - 1) }, enabled = currentPage > 1) {
                                Icon(Icons.Outlined.ChevronLeft, contentDescription = null, modifier = Modifier.size(16.dp))
                                Text("Precedente", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                            Text(
                                "Pagina $currentPage di $pages",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = InkSoft,
                                modifier = Modifier.padding(horizontal = 6.dp),
                            )
                            TextButton(onClick = { page = min(pages, currentPage + 1) }, enabled = currentPage < pages) {
                                Text("Successiva", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                Icon(Icons.Outlined.ChevronRight, contentDescription = null, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }
        }
    }

    editing?.let { target ->
        EventEditorDialog(
            initial = target.initial,
            original = target.original,
            writable = writable,
            vm = vm,
            onClose = { editing = null },
            onSaved = { res, wasEdit ->
                editing = null
                val suffix = when { res.poster != null && res.posterExtra != null -> " · 2 locandine caricate"; res.posterExtra != null -> " · seconda locandina caricata"; res.poster != null -> " · locandina caricata"; else -> "" }
                vm.showNotice(
                    "ok",
                    "${if (wasEdit) "Evento aggiornato" else "Evento creato"}: ${res.event.titolo} (${monthFileOf(res.event.inizio) ?: "file mensile"})$suffix.",
                    res.commit,
                )
            },
        )
    }

    deleting?.let { target ->
        DeleteEventDialog(
            event = target,
            vm = vm,
            onClose = { deleting = null },
            onDeleted = { title, commit ->
                deleting = null
                vm.showNotice("ok", "Evento eliminato: ${title.ifBlank { target.id }}.", commit)
            },
        )
    }

    instagramFor?.let { event ->
        InstagramDialog(event = event, vm = vm, onClose = { instagramFor = null })
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun EventCard(
    row: EventRow,
    writable: Boolean,
    onEdit: () -> Unit,
    onDuplicate: () -> Unit,
    onDelete: () -> Unit,
    onInstagram: () -> Unit,
) {
    val event = row.event
    val badge = dateBadge(event.inizio)
    val isVisible = event.visibile == "si"
    Surface(
        color = PaperHi,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.5.dp, Ink.copy(alpha = 0.18f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.Top) {
                if (badge != null) {
                    Column(
                        modifier = Modifier.width(46.dp).padding(end = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(badge.day, fontSize = 22.sp, fontWeight = FontWeight.Black, color = Ink, lineHeight = 24.sp)
                        Text(badge.month.uppercase(), fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = Vermiglio, letterSpacing = 0.6.sp)
                        Text(badge.year, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = InkFaint)
                    }
                }
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Pill(
                            if (isVisible) "Visibile" else "Nascosto",
                            background = if (isVisible) Paper2 else Paper,
                            foreground = if (isVisible) Ink else InkFaint,
                        )
                        if (event.posterCount > 1) {
                            Pill("${event.posterCount} locandine", background = Limone, foreground = Ink)
                        }
                        Text(
                            row.file.removePrefix("eventi-").removeSuffix(".csv"),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = InkFaint,
                        )
                    }
                    Spacer(Modifier.height(3.dp))
                    Text(
                        event.titolo.ifBlank { "(senza titolo)" },
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.clickable(enabled = writable, onClick = onEdit),
                    )
                    Text(
                        eventWhen(event) + (if (event.luogo.isNotBlank()) " · ${event.luogo}" else ""),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkSoft,
                    )
                    if (event.descrizione.isNotBlank()) {
                        Spacer(Modifier.height(2.dp))
                        Text(
                            event.descrizione,
                            fontSize = 12.sp,
                            color = InkSoft,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                SmallButton("Modifica", Icons.Outlined.Edit, onClick = onEdit, enabled = writable)
                SmallButton("Duplica", Icons.Outlined.ContentCopy, onClick = onDuplicate, enabled = writable)
                SmallButton("Elimina", Icons.Outlined.Delete, onClick = onDelete, enabled = writable, danger = true)
                SmallButton(
                    "Post Instagram",
                    Icons.Outlined.PhotoCamera,
                    onClick = onInstagram,
                    enabled = event.locandina.isNotBlank(),
                )
            }
        }
    }
}

@Composable
private fun DeleteEventDialog(
    event: CsvEvent,
    vm: AdminViewModel,
    onClose: () -> Unit,
    onDeleted: (String, app.yammit.admin.data.CommitInfo?) -> Unit,
) {
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    YammDialog(title = "Eliminare l'evento?", onClose = onClose, dismissEnabled = !busy) {
        HelperText(
            "Stai per togliere dal CSV ${event.titolo.ifBlank { event.id }} (${eventWhen(event)}). " +
                "In produzione la modifica diventa un commit: per annullarla servirà un nuovo commit.",
        )
        error?.let {
            Spacer(Modifier.height(10.dp))
            NoticeBox(NoticeData("error", it))
        }
        Spacer(Modifier.height(14.dp))
        DialogButtonRow {
            OutlinedButton(onClick = onClose, enabled = !busy, shape = RoundedCornerShape(4.dp)) {
                Text("Annulla")
            }
            Button(
                onClick = {
                    busy = true
                    error = null
                    scope.launch {
                        vm.deleteEvent(event.id, event.inizio)
                            .onSuccess { res -> onDeleted(event.titolo, res.commit) }
                            .onFailure { error = it.message ?: "Eliminazione non riuscita." }
                        busy = false
                    }
                },
                enabled = !busy,
                shape = RoundedCornerShape(4.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.error,
                    contentColor = MaterialTheme.colorScheme.onError,
                ),
            ) {
                Icon(Icons.Outlined.Delete, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(5.dp))
                Text(if (busy) "Elimino…" else "Elimina evento", fontWeight = FontWeight.Bold)
            }
        }
    }
}

private fun showDatePickerDialog(context: android.content.Context, initial: String, onPicked: (String) -> Unit) {
    val start = if (RomeTime.isValidDateInput(initial)) LocalDate.parse(initial) else LocalDate.now()
    DatePickerDialog(
        context,
        { _, y, m, d -> onPicked("%04d-%02d-%02d".format(y, m + 1, d)) },
        start.year,
        start.monthValue - 1,
        start.dayOfMonth,
    ).show()
}

private fun showTimePickerDialog(context: android.content.Context, initial: String, onPicked: (String) -> Unit) {
    val h: Int
    val min: Int
    if (RomeTime.isValidTimeInput(initial)) {
        h = initial.substring(0, 2).toInt()
        min = initial.substring(3, 5).toInt()
    } else {
        h = 12
        min = 0
    }
    TimePickerDialog(context, { _, hh, mm -> onPicked("%02d:%02d".format(hh, mm)) }, h, min, true).show()
}

@Composable
fun EventEditorDialog(
    initial: CsvEvent,
    original: CsvEvent?,
    writable: Boolean,
    vm: AdminViewModel,
    onClose: () -> Unit,
    onSaved: (SaveEventResponse, Boolean) -> Unit,
) {
    val isEdit = original != null
    var row by remember { mutableStateOf(initial) }
    val initStart = remember { RomeTime.isoToRomeInput(initial.inizio) }
    val initAllDay = remember {
        initial.tuttoGiorno == "si" || (initial.inizio.isNotEmpty() && !initial.inizio.contains('T'))
    }
    val initEnd = remember { initialEventEnd(initial.inizio, initial.fine, initAllDay) }
    var startDate by remember { mutableStateOf(initStart.first) }
    var startTime by remember { mutableStateOf(initStart.second) }
    var endDate by remember { mutableStateOf(initEnd.first) }
    var endTime by remember { mutableStateOf(initEnd.second) }
    var allDay by remember { mutableStateOf(initAllDay) }
    var poster by remember { mutableStateOf<PreparedPoster?>(null) }
    var posterBusy by remember { mutableStateOf(false) }
    var posterError by remember { mutableStateOf<String?>(null) }
    val initialExtra = remember { initial.extraPosters }
    var extraValue by remember { mutableStateOf(initialExtra.firstOrNull().orEmpty()) }
    val extraRest = remember { initialExtra.drop(1) }
    var posterExtra by remember { mutableStateOf<PreparedPoster?>(null) }
    var posterExtraBusy by remember { mutableStateOf(false) }
    var posterExtraError by remember { mutableStateOf<String?>(null) }
    var errors by remember { mutableStateOf<List<String>>(emptyList()) }
    var serverError by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            posterBusy = true
            posterError = null
            scope.launch {
                runCatching { withContext(Dispatchers.IO) { preparePoster(context, uri) } }
                    .onSuccess { poster = it }
                    .onFailure { posterError = it.message ?: "Locandina non valida." }
                posterBusy = false
            }
        }
    }

    val pickerExtra = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            posterExtraBusy = true
            posterExtraError = null
            scope.launch {
                runCatching { withContext(Dispatchers.IO) { preparePoster(context, uri) } }
                    .onSuccess { posterExtra = it }
                    .onFailure { posterExtraError = it.message ?: "Seconda locandina non valida." }
                posterExtraBusy = false
            }
        }
    }

    val composed = composeEventDates(startDate, startTime, endDate, endTime, allDay)
    val inizio = composed.first
    val fine = composed.second
    val previewWhen = RomeTime.formatEventWhenIt(inizio, fine, allDay)
    val targetMonth = monthFileOf(inizio)
    val originalMonth = original?.let { monthFileOf(it.inizio) }
    val movesMonth = isEdit && targetMonth != null && originalMonth != null && targetMonth != originalMonth
    val hasPoster = poster != null || row.locandina.isNotBlank()
    val hasExtraPoster = posterExtra != null || extraValue.isNotBlank()

    fun submit() {
        if (!writable) return
        serverError = null
        var next = normalizeEvent(
            row.copy(
                inizio = inizio,
                fine = fine,
                tuttoGiorno = if (allDay) "si" else "",
                // Con upload seconda locandina il server antepone il nuovo file a queste extra restanti.
                locandineExtra = if (posterExtra != null) {
                    extraRest.joinToString("|")
                } else {
                    (listOf(extraValue.trim()) + extraRest).filter { it.isNotEmpty() }.joinToString("|")
                },
            ),
        )
        if (next.visibile.isEmpty()) next = next.copy(visibile = "no")
        if (next.id.isEmpty()) next = next.copy(id = generateEventId())
        val clientErrors = validateEvent(next)
        errors = clientErrors
        if (clientErrors.isNotEmpty()) return
        saving = true
        scope.launch {
            vm.saveEvent(
                event = next,
                original = original?.copy(id = original.id, inizio = original.inizio),
                posterBase64 = poster?.base64,
                posterExtraBase64 = posterExtra?.base64,
            ).onSuccess { res -> onSaved(res, isEdit) }
                .onFailure { serverError = it.message ?: "Salvataggio non riuscito." }
            saving = false
        }
    }

    YammDialog(
        title = if (isEdit) "Modifica evento" else "Nuovo evento",
        onClose = onClose,
        wide = true,
        dismissEnabled = !saving,
    ) {
        // Anteprima scheda
        Surface(
            color = Paper,
            shape = RoundedCornerShape(4.dp),
            border = BorderStroke(1.dp, Ink.copy(alpha = 0.15f)),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(10.dp)) {
                FieldLabel("Anteprima scheda")
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.Top) {
                    PosterPreview(
                        base64 = poster?.base64,
                        url = if (poster == null) row.locandina.takeIf { it.isNotBlank() } else null,
                        modifier = Modifier.width(60.dp).height(90.dp),
                    )
                    if (hasExtraPoster) {
                        Spacer(Modifier.width(6.dp))
                        PosterPreview(
                            base64 = posterExtra?.base64,
                            url = if (posterExtra == null) extraValue.takeIf { it.isNotBlank() } else null,
                            modifier = Modifier.width(60.dp).height(90.dp),
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            row.titolo.ifBlank { "Titolo evento" },
                            style = MaterialTheme.typography.titleMedium,
                            color = Ink,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            (previewWhen.ifBlank { "Data da compilare" }) + (if (row.luogo.isNotBlank()) " · ${row.luogo}" else ""),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkSoft,
                        )
                        if (row.descrizione.isNotBlank()) {
                            Spacer(Modifier.height(3.dp))
                            Text(
                                row.descrizione,
                                fontSize = 12.sp,
                                color = InkSoft,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        OutlinedTextField(
            value = row.titolo,
            onValueChange = { row = row.copy(titolo = it) },
            label = { Text("Titolo") },
            placeholder = { Text("Nome della sagra o festa") },
            singleLine = true,
            enabled = !saving,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(10.dp))

        Surface(
            color = Paper.copy(alpha = 0.7f),
            shape = RoundedCornerShape(4.dp),
            border = BorderStroke(1.dp, Ink.copy(alpha = 0.12f)),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    FieldLabel("Quando (ora italiana)", modifier = Modifier.weight(1f))
                    Checkbox(
                        checked = allDay,
                        onCheckedChange = { checked ->
                            allDay = checked
                            row = row.copy(tuttoGiorno = if (checked) "si" else "")
                            if (checked) {
                                startTime = ""
                                endTime = ""
                            }
                        },
                        enabled = !saving,
                    )
                    Text("Tutto il giorno", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Ink)
                }
                Spacer(Modifier.height(4.dp))
                ClickableField(
                    label = "Data di inizio",
                    value = startDate,
                    placeholder = "AAAA-MM-GG",
                    enabled = !saving,
                    onClick = { showDatePickerDialog(context, startDate) { startDate = it } },
                )
                if (!allDay) {
                    Spacer(Modifier.height(8.dp))
                    ClickableField(
                        label = "Ora di inizio",
                        value = startTime,
                        placeholder = "HH:MM (opzionale)",
                        enabled = !saving,
                        onClick = { showTimePickerDialog(context, startTime) { startTime = it } },
                        onClear = { startTime = "" },
                    )
                }
                Spacer(Modifier.height(8.dp))
                ClickableField(
                    label = if (allDay) "Ultimo giorno (opzionale)" else "Data di fine (opzionale)",
                    value = endDate,
                    placeholder = "AAAA-MM-GG",
                    enabled = !saving,
                    onClick = { showDatePickerDialog(context, endDate.ifBlank { startDate }) { endDate = it } },
                    onClear = { endDate = "" },
                )
                if (!allDay) {
                    Spacer(Modifier.height(8.dp))
                    ClickableField(
                        label = "Ora di fine (opzionale)",
                        value = endTime,
                        placeholder = "HH:MM (opzionale)",
                        enabled = !saving,
                        onClick = { showTimePickerDialog(context, endTime) { endTime = it } },
                        onClear = { endTime = "" },
                    )
                    Spacer(Modifier.height(4.dp))
                    HelperText("Se l'ora di fine è prima di quella di inizio, l'evento finisce il giorno dopo.", fontSize = 11.sp)
                } else {
                    Spacer(Modifier.height(4.dp))
                    HelperText("Compila l'ultimo giorno solo se l'evento dura più di un giorno.", fontSize = 11.sp)
                }
            }
        }

        Spacer(Modifier.height(10.dp))

        OutlinedTextField(
            value = row.luogo,
            onValueChange = { row = row.copy(luogo = it) },
            label = { Text("Luogo") },
            placeholder = { Text("Piazza, paese (NA)") },
            singleLine = true,
            enabled = !saving,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(10.dp))

        OutlinedTextField(
            value = row.descrizione,
            onValueChange = { row = row.copy(descrizione = it) },
            label = { Text("Descrizione") },
            minLines = 3,
            maxLines = 8,
            enabled = !saving,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(10.dp))

        Surface(
            color = Paper.copy(alpha = 0.7f),
            shape = RoundedCornerShape(4.dp),
            border = BorderStroke(1.dp, Ink.copy(alpha = 0.12f)),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(10.dp)) {
                Row(verticalAlignment = Alignment.Top) {
                    PosterPreview(
                        base64 = poster?.base64,
                        url = if (poster == null) row.locandina.takeIf { it.isNotBlank() } else null,
                        modifier = Modifier.width(84.dp).height(126.dp),
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        FieldLabel("1 · Copertina")
                        Spacer(Modifier.height(4.dp))
                        val prepared = poster
                        HelperText(
                            when {
                                prepared != null -> "Nuova locandina pronta: ${prepared.width}×${prepared.height}, ${formatBytes(prepared.bytes)}. Verrà caricata al salvataggio dell'evento."
                                row.locandina.isNotBlank() -> "Locandina attuale: ${row.locandina}"
                                else -> "Nessuna locandina. Carica un'immagine: viene ridimensionata e convertita in WebP."
                            },
                            fontSize = 12.sp,
                        )
                        Spacer(Modifier.height(8.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            SmallButton(
                                label = when {
                                    posterBusy -> "Preparo…"
                                    hasPoster -> "Cambia locandina"
                                    else -> "Carica locandina"
                                },
                                icon = if (hasPoster) Icons.Outlined.Upload else Icons.Outlined.Image,
                                enabled = !posterBusy && !saving && writable,
                                onClick = { picker.launch(arrayOf("image/*")) },
                            )
                            if (hasPoster) {
                                SmallButton(
                                    label = "Rimuovi",
                                    icon = Icons.Outlined.Delete,
                                    danger = true,
                                    enabled = !saving && writable,
                                    onClick = {
                                        poster = null
                                        posterError = null
                                        row = row.copy(locandina = "")
                                    },
                                )
                            }
                        }
                    }
                }
                if (posterError != null) {
                    Spacer(Modifier.height(8.dp))
                    NoticeBox(NoticeData("error", posterError ?: ""))
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = row.locandina,
                    onValueChange = {
                        poster = null
                        row = row.copy(locandina = it)
                    },
                    label = { Text("Oppure percorso o URL manuale") },
                    placeholder = { Text("posters/nome.webp oppure https://…") },
                    singleLine = true,
                    enabled = !saving,
                    supportingText = { Text("Avanzato: di norma si usa il caricamento qui sopra.", fontSize = 11.sp) },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        Spacer(Modifier.height(10.dp))

        Surface(
            color = Paper.copy(alpha = 0.7f),
            shape = RoundedCornerShape(4.dp),
            border = BorderStroke(1.dp, Ink.copy(alpha = 0.12f)),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(10.dp)) {
                Row(verticalAlignment = Alignment.Top) {
                    PosterPreview(
                        base64 = posterExtra?.base64,
                        url = if (posterExtra == null) extraValue.takeIf { it.isNotBlank() } else null,
                        modifier = Modifier.width(84.dp).height(126.dp),
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        FieldLabel("2 · Seconda locandina (carosello)")
                        Spacer(Modifier.height(4.dp))
                        val preparedExtra = posterExtra
                        HelperText(
                            when {
                                preparedExtra != null -> "Nuova seconda locandina pronta: ${preparedExtra.width}×${preparedExtra.height}, ${formatBytes(preparedExtra.bytes)}. In scheda e nel post Instagram si sfoglia dopo la copertina."
                                extraValue.isNotBlank() -> "Seconda locandina attuale: $extraValue"
                                else -> "Nessuna seconda locandina. Aggiungila per il carosello sfogliabile e il post Instagram con due immagini."
                            },
                            fontSize = 12.sp,
                        )
                        if (extraRest.isNotEmpty()) {
                            Spacer(Modifier.height(4.dp))
                            HelperText("Altre ${extraRest.size} locandine extra già presenti restano dopo la seconda.", fontSize = 11.sp)
                        }
                        Spacer(Modifier.height(8.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            SmallButton(
                                label = when {
                                    posterExtraBusy -> "Preparo…"
                                    hasExtraPoster -> "Cambia seconda"
                                    else -> "Carica seconda"
                                },
                                icon = if (hasExtraPoster) Icons.Outlined.Upload else Icons.Outlined.Image,
                                enabled = !posterExtraBusy && !saving && writable,
                                onClick = { pickerExtra.launch(arrayOf("image/*")) },
                            )
                            if (hasExtraPoster) {
                                SmallButton(
                                    label = "Rimuovi seconda",
                                    icon = Icons.Outlined.Delete,
                                    danger = true,
                                    enabled = !saving && writable,
                                    onClick = {
                                        posterExtra = null
                                        posterExtraError = null
                                        extraValue = ""
                                    },
                                )
                            }
                        }
                    }
                }
                if (posterExtraError != null) {
                    Spacer(Modifier.height(8.dp))
                    NoticeBox(NoticeData("error", posterExtraError ?: ""))
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = extraValue,
                    onValueChange = {
                        posterExtra = null
                        extraValue = it
                    },
                    label = { Text("Oppure percorso o URL seconda locandina") },
                    placeholder = { Text("posters/nome-2.webp oppure https://…") },
                    singleLine = true,
                    enabled = !saving,
                    supportingText = { Text("Avanzato: di norma si usa il caricamento qui sopra.", fontSize = 11.sp) },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        Spacer(Modifier.height(10.dp))

        OutlinedTextField(
            value = row.id,
            onValueChange = { if (!isEdit) row = row.copy(id = it) },
            label = { Text("ID evento") },
            placeholder = { Text("lascia vuoto per generarlo") },
            singleLine = true,
            readOnly = isEdit,
            enabled = !isEdit && !saving,
            supportingText = {
                Text(
                    if (isEdit) "L'ID resta stabile per non rompere gli URL."
                    else "Generato in automatico se vuoto.",
                    fontSize = 11.sp,
                )
            },
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(4.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(
                checked = row.visibile == "si",
                onCheckedChange = { row = row.copy(visibile = if (it) "si" else "no") },
                enabled = !saving,
            )
            Text("Visibile sul cartellone", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Ink)
        }

        Spacer(Modifier.height(6.dp))
        HelperText(
            buildString {
                if (targetMonth != null) {
                    append("Verrà salvato in $targetMonth")
                    if (movesMonth && originalMonth != null) append(" (spostato da $originalMonth).") else append(".")
                    if (poster != null || posterExtra != null) append(" Locandine in posters-src/ nello stesso commit.")
                } else {
                    append("Scegli una data di inizio valida per il file mensile.")
                }
                if (isEdit && row.creato.isNotBlank()) append(" · Creato ${row.creato}")
            },
        )

        if (errors.isNotEmpty()) {
            Spacer(Modifier.height(10.dp))
            NoticeBox(NoticeData("error", errors.joinToString("\n") { "• $it" }))
        }
        serverError?.let {
            Spacer(Modifier.height(10.dp))
            NoticeBox(NoticeData("error", it))
        }

        Spacer(Modifier.height(14.dp))
        DialogButtonRow {
            OutlinedButton(onClick = onClose, enabled = !saving, shape = RoundedCornerShape(4.dp)) {
                Text("Annulla")
            }
            Button(
                onClick = { submit() },
                enabled = !saving && !posterBusy && !posterExtraBusy && writable,
                shape = RoundedCornerShape(4.dp),
            ) {
                Icon(Icons.Outlined.Save, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(5.dp))
                Text(
                    if (saving) "Salvo…" else if (isEdit) "Salva modifiche" else "Crea evento",
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }
}
