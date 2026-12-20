package app.yammit.admin.ui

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Save
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.AdminViewModel
import app.yammit.admin.NoticeData
import app.yammit.admin.data.normalizeEvent
import app.yammit.admin.data.parseEventsCsv
import app.yammit.admin.data.rowKey
import app.yammit.admin.data.validateEvent
import kotlinx.coroutines.launch

private data class CsvAnalysis(val ok: Boolean, val rows: Int, val visible: Int, val message: String)

private fun analyzeCsv(fileName: String, content: String): CsvAnalysis {
    if (content.isBlank()) return CsvAnalysis(true, 0, 0, "")
    val parsed = parseEventsCsv(content)
    val rows = parsed.rows.map { normalizeEvent(it) }
    val errors = mutableListOf<String>()
    if (!parsed.headerOk) errors += "Intestazione non valida: attesa l'intestazione standard a 13 colonne (vecchi CSV a 12 accettati)."
    val seenKeys = mutableSetOf<String>()
    val seenIds = mutableSetOf<String>()
    val monthKey = fileName.removePrefix("eventi-").removeSuffix(".csv")
    rows.forEachIndexed { i, row ->
        for (e in validateEvent(row)) errors += "Riga ${i + 2}: $e"
        val key = rowKey(row)
        if (!seenKeys.add(key)) errors += "Riga ${i + 2}: ID e inizio duplicati ($key)."
        if (row.id.isNotEmpty()) {
            if (!seenIds.add(row.id)) errors += "Riga ${i + 2}: ID \"${row.id}\" già usato."
        }
        if (row.inizio.isNotEmpty() && monthKey.length == 7 && !row.inizio.startsWith(monthKey)) {
            errors += "Riga ${i + 2}: inizio ${row.inizio} fuori dal mese $monthKey."
        }
    }
    return CsvAnalysis(
        ok = errors.isEmpty(),
        rows = rows.size,
        visible = rows.count { it.visibile == "si" },
        message = errors.take(8).joinToString(" ") +
            if (errors.size > 8) " … e altri ${errors.size - 8} errori." else "",
    )
}

@Composable
fun RawCsvScreen(vm: AdminViewModel, writable: Boolean, contentPadding: PaddingValues) {
    val files = vm.data?.files.orEmpty()
    val names = remember(files) { files.map { it.name } }
    var selected by remember { mutableStateOf("") }
    var content by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(names) {
        if (names.isEmpty()) {
            selected = ""
        } else if (selected !in names) {
            selected = names.last()
        }
    }
    LaunchedEffect(selected, files) {
        content = files.firstOrNull { it.name == selected }?.content.orEmpty()
        error = null
    }

    val original = files.firstOrNull { it.name == selected }?.content.orEmpty()
    val dirty = content != original
    val analysis = remember(content, selected) { analyzeCsv(selected, content) }

    fun save() {
        if (!selected.isNotEmpty() || saving || !writable || !dirty || !analysis.ok) return
        saving = true
        error = null
        scope.launch {
            vm.saveCsv(selected, content)
                .onSuccess { res ->
                    vm.showNotice(
                        "ok",
                        if (res.unchanged) "$selected: nessuna modifica." else "$selected: salvato.",
                        res.commit,
                    )
                }
                .onFailure {
                    val msg = it.message ?: "Salvataggio non riuscito."
                    error = msg
                    vm.showNotice("error", msg)
                }
            saving = false
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(contentPadding)
            .padding(horizontal = 12.dp),
    ) {
        ActionCard {
            DropdownField(
                label = "File mensile",
                value = selected,
                options = names.map { it to it },
                onSelect = { selected = it },
                enabled = !saving && names.isNotEmpty(),
            )
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(
                        "${analysis.rows} righe · ${analysis.visible} visibili",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkSoft,
                    )
                    if (dirty) {
                        Text(
                            "Modifiche non salvate",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Vermiglio,
                        )
                    }
                }
                Button(
                    onClick = { save() },
                    enabled = writable && dirty && !saving && analysis.ok,
                    shape = RoundedCornerShape(4.dp),
                    modifier = Modifier.height(40.dp),
                ) {
                    Icon(Icons.Outlined.Save, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(if (saving) "Salvo…" else "Salva file", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
            }
            if (!analysis.ok) {
                Spacer(Modifier.height(8.dp))
                NoticeBox(NoticeData("error", analysis.message))
            }
            error?.let {
                Spacer(Modifier.height(8.dp))
                NoticeBox(NoticeData("error", it))
            }
            Spacer(Modifier.height(6.dp))
            HelperText(
                "Separatore ; (punto e virgola), una riga per evento, intestazione standard. " +
                    "Per modifiche normali conviene usare la scheda Eventi.",
                fontSize = 11.sp,
            )
        }

        Spacer(Modifier.height(8.dp))

        OutlinedTextField(
            value = content,
            onValueChange = { content = it },
            enabled = !saving && writable && selected.isNotEmpty(),
            textStyle = TextStyle(
                fontFamily = FontFamily.Monospace,
                fontSize = 12.sp,
                lineHeight = 17.sp,
                color = Ink,
            ),
            modifier = Modifier.fillMaxWidth().weight(1f),
        )
        Spacer(Modifier.height(8.dp))
    }
}
