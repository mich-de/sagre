package app.yammit.admin.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Save
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.AdminViewModel
import app.yammit.admin.NoticeData
import app.yammit.admin.data.CHANGELOG_LANGS
import app.yammit.admin.data.ChangelogEntry
import app.yammit.admin.data.EventUpdate
import app.yammit.admin.data.RomeTime
import app.yammit.admin.data.SaveChangelogResponse
import app.yammit.admin.data.collectEventUpdates
import kotlinx.coroutines.launch
import java.time.Instant

private val LANG_LABELS = linkedMapOf(
    "it" to "Italiano",
    "en" to "English",
    "es" to "Español",
    "pt" to "Português",
)

private sealed interface TimelineItem {
    val millis: Long
    val key: String

    data class Novita(val entry: ChangelogEntry, override val millis: Long) : TimelineItem {
        override val key: String get() = "novita|${entry.date}|${entry.titleIt}"
    }

    data class Evento(val update: EventUpdate) : TimelineItem {
        override val millis: Long get() = update.dateMillis
        override val key: String
            get() = "evento|${update.file}|${update.event.id}|${update.event.inizio}|${update.dateMillis}"
    }
}

@Composable
fun ChangelogScreen(vm: AdminViewModel, writable: Boolean, contentPadding: PaddingValues) {
    var editing by remember { mutableStateOf<ChangelogEntry?>(null) }
    LaunchedEffect(Unit) { vm.ensureChangelogLoaded() }

    val files = vm.data?.files.orEmpty()
    val eventUpdates = remember(files) { collectEventUpdates(files) }
    val timeline = remember(vm.changelog, eventUpdates) {
        val items = mutableListOf<TimelineItem>()
        for (entry in vm.changelog.orEmpty()) {
            items += TimelineItem.Novita(entry, RomeTime.parseCsvDateMillis(entry.date) ?: 0L)
        }
        for (update in eventUpdates) {
            items += TimelineItem.Evento(update)
        }
        items.sortedByDescending { it.millis }.take(80)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(contentPadding)
            .padding(horizontal = 12.dp),
    ) {
        ActionCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    FieldLabel("Aggiornamenti")
                    Spacer(Modifier.height(2.dp))
                    Text("Ultimi aggiornamenti", style = MaterialTheme.typography.titleLarge, color = Ink)
                }
                SmallButton(
                    "Ricarica",
                    Icons.Outlined.Refresh,
                    onClick = {
                        vm.reloadChangelog()
                        vm.loadData()
                    },
                    enabled = !vm.changelogLoading && !vm.loadingData,
                )
            }
            Spacer(Modifier.height(4.dp))
            HelperText(
                "Nuovi eventi, schede aggiornate e post «Novità», dal più recente. " +
                    "I post si modificano dal loro pulsante; ogni salvataggio diventa un commit.",
                fontSize = 12.sp,
            )
        }

        Spacer(Modifier.height(10.dp))

        when {
            timeline.isEmpty() && vm.changelogLoading && vm.changelog == null -> {
                LoadingBox("Carico gli aggiornamenti…")
            }
            timeline.isEmpty() && vm.changelogError != null && vm.changelog == null -> {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    NoticeBox(NoticeData("error", vm.changelogError ?: "Impossibile leggere il changelog."))
                    OutlinedButton(
                        onClick = {
                            vm.reloadChangelog()
                            vm.loadData()
                        },
                        shape = RoundedCornerShape(4.dp),
                    ) {
                        Text("Riprova")
                    }
                }
            }
            timeline.isEmpty() -> {
                ActionCard {
                    Text("Nessun aggiornamento da mostrare.", style = MaterialTheme.typography.titleMedium, color = Ink)
                    Spacer(Modifier.height(4.dp))
                    HelperText("Nessun evento futuro modificato di recente e nessun post nel changelog.")
                }
            }
            else -> {
                if (vm.changelogError != null) {
                    NoticeBox(NoticeData("error", vm.changelogError ?: ""))
                    Spacer(Modifier.height(8.dp))
                }
                LazyColumn(
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 12.dp),
                ) {
                    items(timeline, key = { it.key }) { item ->
                        when (item) {
                            is TimelineItem.Novita -> ChangelogCard(
                                entry = item.entry,
                                writable = writable,
                                onEdit = { editing = item.entry },
                            )
                            is TimelineItem.Evento -> EventUpdateCard(item.update)
                        }
                    }
                }
            }
        }
    }

    editing?.let { entry ->
        ChangelogEditorDialog(
            entry = entry,
            writable = writable,
            vm = vm,
            onClose = { editing = null },
            onSaved = { res ->
                editing = null
                vm.showNotice(
                    "ok",
                    if (res.unchanged) "Nessuna modifica al post: file invariato."
                    else "Post aggiornato: ${res.entry?.titleIt.orEmpty()}.",
                    res.commit,
                )
            },
        )
    }
}

@Composable
private fun EventUpdateCard(update: EventUpdate) {
    val event = update.event
    val allDay = event.tuttoGiorno == "si" || (event.inizio.isNotEmpty() && !event.inizio.contains('T'))
    val whenText = RomeTime.formatEventWhenIt(event.inizio, event.fine, allDay)
    val dateText = RomeTime.formatChangelogDate(Instant.ofEpochMilli(update.dateMillis).toString())
    Surface(
        color = PaperHi,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.5.dp, Ink.copy(alpha = 0.18f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Pill(
                    if (update.isNew) "Nuovo evento" else "Aggiornato",
                    background = if (update.isNew) Limone.copy(alpha = 0.55f) else Paper2,
                    foreground = if (update.isNew) Ink else Vermiglio,
                )
                if (event.autoAi.isNotBlank()) {
                    Pill("Auto AI", background = Limone.copy(alpha = 0.3f), foreground = Ink)
                }
                if (event.visibile != "si") {
                    Pill("Nascosto", background = Paper3, foreground = Ink)
                }
            }
            Spacer(Modifier.height(4.dp))
            Text(
                dateText,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = InkSoft,
            )
            Spacer(Modifier.height(5.dp))
            Text(
                event.titolo.ifBlank { "(senza titolo)" },
                style = MaterialTheme.typography.titleMedium,
                color = Ink,
            )
            val detail = listOf(whenText, event.luogo).filter { it.isNotBlank() }.joinToString(" · ")
            if (detail.isNotBlank()) {
                Spacer(Modifier.height(3.dp))
                Text(
                    detail,
                    fontSize = 13.sp,
                    lineHeight = 18.sp,
                    color = InkSoft,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun ChangelogCard(entry: ChangelogEntry, writable: Boolean, onEdit: () -> Unit) {
    Surface(
        color = PaperHi,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.5.dp, Ink.copy(alpha = 0.18f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Pill("Novità", background = Limone.copy(alpha = 0.45f), foreground = Ink)
                Text(
                    RomeTime.formatChangelogDate(entry.date),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkSoft,
                )
            }
            Spacer(Modifier.height(5.dp))
            Text(
                entry.titleIt.ifBlank { "(senza titolo)" },
                style = MaterialTheme.typography.titleMedium,
                color = Ink,
            )
            val text = entry.text["it"].orEmpty()
            if (text.isNotBlank()) {
                Spacer(Modifier.height(3.dp))
                Text(text, fontSize = 13.sp, lineHeight = 18.sp, color = InkSoft, maxLines = 4)
            }
            Spacer(Modifier.height(4.dp))
            val extraLangs = CHANGELOG_LANGS.filter { it != "it" && (!entry.title[it].isNullOrBlank() || !entry.text[it].isNullOrBlank()) }
            HelperText(
                if (extraLangs.isEmpty()) "Solo italiano"
                else "Tradotto: ${extraLangs.joinToString(", ") { LANG_LABELS[it] ?: it }}",
                fontSize = 11.sp,
            )
            Spacer(Modifier.height(8.dp))
            SmallButton("Modifica post", Icons.Outlined.Edit, onClick = onEdit, enabled = writable)
        }
    }
}

@Composable
private fun ChangelogEditorDialog(
    entry: ChangelogEntry,
    writable: Boolean,
    vm: AdminViewModel,
    onClose: () -> Unit,
    onSaved: (SaveChangelogResponse) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val initialDateInput = remember(entry.date) { RomeTime.changelogDateInput(entry.date) }
    var datePart by remember { mutableStateOf(initialDateInput.substringBefore('T')) }
    var timePart by remember {
        mutableStateOf(initialDateInput.substringAfter('T', "00:00").take(5).ifBlank { "00:00" })
    }
    var lang by remember { mutableStateOf("it") }
    var titles by remember {
        mutableStateOf(CHANGELOG_LANGS.associateWith { entry.title[it].orEmpty() })
    }
    var texts by remember {
        mutableStateOf(CHANGELOG_LANGS.associateWith { entry.text[it].orEmpty() })
    }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    fun submit() {
        if (saving || !writable) return
        error = null
        val iso = RomeTime.changelogDateFromInput("${datePart}T$timePart")
        if (iso.isEmpty()) {
            error = "Data e ora del post non valide."
            return
        }
        if (titles["it"].isNullOrBlank() || texts["it"].isNullOrBlank()) {
            lang = "it"
            error = "Titolo e testo in italiano sono obbligatori."
            return
        }
        val draft = ChangelogEntry(
            date = iso,
            type = "novita",
            title = titles.filterValues { it.isNotBlank() }.mapValues { it.value.trim() },
            text = texts.filterValues { it.isNotBlank() }.mapValues { it.value.trim() },
        )
        saving = true
        scope.launch {
            vm.saveChangelogEntry(draft, entry.date, entry.titleIt)
                .onSuccess { onSaved(it) }
                .onFailure { error = it.message ?: "Salvataggio non riuscito." }
            saving = false
        }
    }

    YammDialog(title = "Modifica post", onClose = onClose, wide = true, dismissEnabled = !saving) {
        FieldLabel("Data e ora (ora italiana)")
        Spacer(Modifier.height(4.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ClickableField(
                label = "Data",
                value = datePart,
                placeholder = "AAAA-MM-GG",
                enabled = !saving && writable,
                modifier = Modifier.weight(1.3f),
                onClick = {
                    val start = if (RomeTime.isValidDateInput(datePart)) {
                        java.time.LocalDate.parse(datePart)
                    } else {
                        java.time.LocalDate.now()
                    }
                    android.app.DatePickerDialog(
                        context,
                        { _, y, m, d -> datePart = "%04d-%02d-%02d".format(y, m + 1, d) },
                        start.year,
                        start.monthValue - 1,
                        start.dayOfMonth,
                    ).show()
                },
            )
            ClickableField(
                label = "Ora",
                value = timePart,
                placeholder = "HH:MM",
                enabled = !saving && writable,
                modifier = Modifier.weight(1f),
                onClick = {
                    val h = timePart.take(2).toIntOrNull() ?: 12
                    val min = timePart.drop(3).take(2).toIntOrNull() ?: 0
                    android.app.TimePickerDialog(
                        context,
                        { _, hh, mm -> timePart = "%02d:%02d".format(hh, mm) },
                        h.coerceIn(0, 23),
                        min.coerceIn(0, 59),
                        true,
                    ).show()
                },
            )
        }
        Spacer(Modifier.height(4.dp))
        HelperText("L'ordine della timeline segue questa data.", fontSize = 11.sp)

        Spacer(Modifier.height(12.dp))
        FieldLabel("Lingua del post")
        Spacer(Modifier.height(5.dp))
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            for (code in CHANGELOG_LANGS) {
                val label = LANG_LABELS[code] ?: code
                val empty = code != "it" && titles[code].isNullOrBlank() && texts[code].isNullOrBlank()
                ChoiceChip(
                    text = buildString {
                        append(label.uppercase())
                        if (code == "it") append(" *")
                        if (empty) append(" · vuoto")
                    },
                    selected = lang == code,
                    onClick = { lang = code },
                )
            }
        }
        Spacer(Modifier.height(4.dp))
        HelperText("L'italiano è obbligatorio. Le altre lingue, se vuote, mostrano il testo italiano.", fontSize = 11.sp)

        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = titles[lang].orEmpty(),
            onValueChange = { value -> titles = titles + (lang to value.take(220)) },
            label = { Text("Titolo · ${LANG_LABELS[lang] ?: lang}") },
            singleLine = true,
            enabled = !saving && writable,
            supportingText = { Text("${titles[lang].orEmpty().length}/220", fontSize = 11.sp) },
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = texts[lang].orEmpty(),
            onValueChange = { value -> texts = texts + (lang to value.take(1600)) },
            label = { Text("Testo · ${LANG_LABELS[lang] ?: lang}") },
            minLines = 4,
            maxLines = 10,
            enabled = !saving && writable,
            supportingText = { Text("${texts[lang].orEmpty().length}/1600", fontSize = 11.sp) },
            modifier = Modifier.fillMaxWidth(),
        )

        error?.let {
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
                enabled = !saving && writable,
                shape = RoundedCornerShape(4.dp),
            ) {
                Icon(Icons.Outlined.Save, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(5.dp))
                Text(if (saving) "Salvo…" else "Salva post", fontWeight = FontWeight.Bold)
            }
        }
    }
}
