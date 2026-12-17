@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package app.yammit.admin.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Save
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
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
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.AdminViewModel
import app.yammit.admin.NoticeData
import app.yammit.admin.data.FONTI_CATEGORIES
import app.yammit.admin.data.FONTI_CATEGORY_LABELS
import app.yammit.admin.data.FONTI_PLATFORMS
import app.yammit.admin.data.FonteAlias
import app.yammit.admin.data.FonteSource
import app.yammit.admin.data.FontiConfigData
import app.yammit.admin.data.categoryLabel
import app.yammit.admin.data.platformProfileUrl
import kotlinx.coroutines.launch

@Composable
fun FontiScreen(vm: AdminViewModel, writable: Boolean, contentPadding: PaddingValues) {
    val serverFonti = remember(vm.data?.fonti) {
        val json = vm.data?.fonti
        if (json != null) FontiConfigData.fromJson(json) else FontiConfigData()
    }
    var draft by remember { mutableStateOf(serverFonti) }
    LaunchedEffect(serverFonti) { draft = serverFonti }

    var query by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("all") }
    var platform by remember { mutableStateOf("all") }
    var editingSource by remember { mutableStateOf<Pair<FonteSource?, Int?>?>(null) }
    var editingAlias by remember { mutableStateOf<Pair<FonteAlias?, Int?>?>(null) }
    var saving by remember { mutableStateOf(false) }
    var saveError by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    val dirty = draft != serverFonti
    val filteredSources = remember(draft.sources, query, category, platform) {
        val q = query.trim().lowercase()
        draft.sources.withIndex().filter { (_, s) ->
            if (category != "all" && s.category != category) return@filter false
            if (platform != "all" && s.platform != platform) return@filter false
            if (q.isEmpty()) return@filter true
            listOf(s.name, s.handle, s.url, s.town, s.keywords, s.label, s.id)
                .joinToString(" ").lowercase().contains(q)
        }
    }

    fun saveFonti() {
        if (saving || !writable || !dirty) return
        saving = true
        saveError = null
        scope.launch {
            vm.saveFonti(draft.toJson())
                .onSuccess { res ->
                    val nSources = res.fonti.optJSONArray("sources")?.length() ?: 0
                    val nAliases = res.fonti.optJSONArray("aliases")?.length() ?: 0
                    vm.showNotice(
                        "ok",
                        if (res.unchanged) "Nessuna modifica alle fonti: file invariato."
                        else "Fonti salvate: $nSources fonti, $nAliases raggruppamenti.",
                        res.commit,
                    )
                }
                .onFailure {
                    val msg = it.message ?: "Salvataggio fonti non riuscito."
                    saveError = msg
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
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Cerca nome, handle, URL, paese…", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(6.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                ChoiceChip("Tutte le categorie", category == "all", onClick = { category = "all" })
                for (c in FONTI_CATEGORIES) {
                    ChoiceChip(FONTI_CATEGORY_LABELS[c] ?: c, category == c, onClick = { category = c })
                }
            }
            Spacer(Modifier.height(6.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                ChoiceChip("Tutte le piattaforme", platform == "all", onClick = { platform = "all" })
                for (p in FONTI_PLATFORMS) {
                    ChoiceChip(p, platform == p, onClick = { platform = p })
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(
                        "${draft.sources.size} fonti · ${draft.aliases.size} raggruppamenti",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkSoft,
                    )
                    if (dirty) {
                        Text("Modifiche non salvate", fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = Vermiglio)
                    }
                }
                Button(
                    onClick = { saveFonti() },
                    enabled = writable && dirty && !saving,
                    shape = RoundedCornerShape(4.dp),
                    modifier = Modifier.height(40.dp),
                ) {
                    Icon(Icons.Outlined.Save, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(if (saving) "Salvo…" else "Salva fonti", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
            }
            saveError?.let {
                Spacer(Modifier.height(8.dp))
                NoticeBox(NoticeData("error", it))
            }
            Spacer(Modifier.height(6.dp))
            HelperText(
                "Modifica profili, siti e raggruppamenti della pagina Fonti. In produzione ogni salvataggio diventa un commit.",
                fontSize = 11.sp,
            )
        }

        Spacer(Modifier.height(8.dp))

        LazyColumn(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(bottom = 12.dp),
        ) {
            item(key = "head-sources") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "Profili e fonti (${filteredSources.size}/${draft.sources.size})",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink,
                        modifier = Modifier.weight(1f),
                    )
                    SmallButton(
                        "Nuova fonte",
                        Icons.Outlined.Add,
                        enabled = writable,
                        onClick = { editingSource = null to null },
                    )
                }
            }
            items(count = filteredSources.size, key = { i -> "src-${filteredSources[i].index}" }) { i ->
                val (index, source) = filteredSources[i]
                FonteCard(
                    source = source,
                    writable = writable,
                    onEdit = { editingSource = source to index },
                    onDelete = {
                        draft = draft.copy(
                            sources = draft.sources.filterIndexed { idx, _ -> idx != index },
                        )
                    },
                )
            }
            if (filteredSources.isEmpty()) {
                item(key = "no-sources") {
                    HelperText("Nessuna fonte corrisponde alla ricerca o ai filtri.")
                }
            }
            item(key = "head-aliases") {
                Spacer(Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "Raggruppamenti (${draft.aliases.size})",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink,
                        modifier = Modifier.weight(1f),
                    )
                    SmallButton(
                        "Nuovo raggruppamento",
                        Icons.Outlined.Add,
                        enabled = writable,
                        onClick = { editingAlias = null to null },
                    )
                }
            }
            items(count = draft.aliases.size, key = { i -> "alias-$i" }) { index ->
                val alias = draft.aliases[index]
                AliasCard(
                    alias = alias,
                    writable = writable,
                    onEdit = { editingAlias = alias to index },
                    onDelete = {
                        draft = draft.copy(
                            aliases = draft.aliases.filterIndexed { idx, _ -> idx != index },
                        )
                    },
                )
            }
        }
    }

    editingSource?.let { (source, index) ->
        FonteEditorDialog(
            initial = source,
            onClose = { editingSource = null },
            onSave = { updated ->
                val list = draft.sources.toMutableList()
                if (index == null) list.add(updated) else list[index] = updated
                draft = draft.copy(sources = list)
                editingSource = null
            },
        )
    }
    editingAlias?.let { (alias, index) ->
        AliasEditorDialog(
            initial = alias,
            onClose = { editingAlias = null },
            onSave = { updated ->
                val list = draft.aliases.toMutableList()
                if (index == null) list.add(updated) else list[index] = updated
                draft = draft.copy(aliases = list)
                editingAlias = null
            },
        )
    }
}

@Composable
private fun FonteCard(
    source: FonteSource,
    writable: Boolean,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    Surface(
        color = PaperHi,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.5.dp, Ink.copy(alpha = 0.18f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(12.dp)) {
            Text(
                source.name.ifBlank { "(senza nome)" },
                style = MaterialTheme.typography.titleMedium,
                color = Ink,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(3.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Pill(source.platform, background = Paper2, foreground = Ink)
                Text(
                    categoryLabel(source.category),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkFaint,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
            }
            Spacer(Modifier.height(3.dp))
            val address = if (source.platform == "web") source.url else "@${source.handle.trimStart('@')}"
            Text(address, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = InkSoft)
            val extras = buildList {
                if (source.town.isNotBlank()) add(source.town)
                if (source.label.isNotBlank()) add(source.label)
                if (source.group.isNotBlank()) add("gruppo: ${source.group}")
                if (source.keywords.isNotBlank()) add("keyword: ${source.keywords}")
            }
            if (extras.isNotEmpty()) {
                Spacer(Modifier.height(2.dp))
                Text(extras.joinToString(" · "), fontSize = 11.sp, color = InkFaint, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            if (source.detail.isNotBlank()) {
                Spacer(Modifier.height(2.dp))
                Text(source.detail, fontSize = 12.sp, color = InkSoft, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Spacer(Modifier.height(8.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                SmallButton("Modifica", Icons.Outlined.Edit, enabled = writable, onClick = onEdit)
                SmallButton("Elimina", Icons.Outlined.Delete, enabled = writable, danger = true, onClick = onDelete)
            }
        }
    }
}

@Composable
private fun AliasCard(
    alias: FonteAlias,
    writable: Boolean,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    Surface(
        color = PaperHi,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.5.dp, Ink.copy(alpha = 0.18f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(12.dp)) {
            Text(
                alias.name.ifBlank { "(senza nome)" },
                style = MaterialTheme.typography.titleMedium,
                color = Ink,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                alias.tokens.joinToString(", "),
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = InkSoft,
            )
            val extras = buildList {
                if (alias.category.isNotBlank()) add(categoryLabel(alias.category))
                if (alias.town.isNotBlank()) add(alias.town)
                if (alias.query.isNotBlank()) add("query: ${alias.query}")
            }
            if (extras.isNotEmpty()) {
                Spacer(Modifier.height(2.dp))
                Text(extras.joinToString(" · "), fontSize = 11.sp, color = InkFaint)
            }
            Spacer(Modifier.height(8.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                SmallButton("Modifica", Icons.Outlined.Edit, enabled = writable, onClick = onEdit)
                SmallButton("Elimina", Icons.Outlined.Delete, enabled = writable, danger = true, onClick = onDelete)
            }
        }
    }
}

@Composable
private fun FonteEditorDialog(
    initial: FonteSource?,
    onClose: () -> Unit,
    onSave: (FonteSource) -> Unit,
) {
    var name by remember { mutableStateOf(initial?.name.orEmpty()) }
    var platform by remember { mutableStateOf(initial?.platform ?: "instagram") }
    var category by remember { mutableStateOf(initial?.category ?: "hotel-locali") }
    var handle by remember { mutableStateOf(initial?.handle.orEmpty()) }
    var url by remember { mutableStateOf(initial?.url.orEmpty()) }
    var detail by remember { mutableStateOf(initial?.detail.orEmpty()) }
    var town by remember { mutableStateOf(initial?.town.orEmpty()) }
    var keywords by remember { mutableStateOf(initial?.keywords.orEmpty()) }
    var label by remember { mutableStateOf(initial?.label.orEmpty()) }
    var linkByName by remember { mutableStateOf(initial?.linkByName == true) }
    var group by remember { mutableStateOf(initial?.group.orEmpty()) }
    var error by remember { mutableStateOf<String?>(null) }
    val uriHandler = LocalUriHandler.current

    fun submit() {
        error = null
        val cleanName = name.trim()
        if (cleanName.isEmpty()) {
            error = "Nome mancante."
            return
        }
        if (platform == "web") {
            if (url.trim().isEmpty()) {
                error = "URL mancante per un sito web."
                return
            }
        } else if (handle.trim().trimStart('@').isEmpty()) {
            error = "Handle mancante (senza @ va bene)."
            return
        }
        onSave(
            FonteSource(
                id = initial?.id.orEmpty(),
                name = cleanName,
                detail = detail.trim(),
                category = category,
                platform = platform,
                handle = handle.trim().trimStart('@'),
                url = url.trim(),
                town = town.trim(),
                keywords = keywords.trim(),
                label = label.trim(),
                linkByName = linkByName,
                group = group.trim(),
            ),
        )
    }

    YammDialog(title = if (initial != null) "Modifica fonte" else "Nuova fonte", onClose = onClose) {
        OutlinedTextField(
            value = name,
            onValueChange = { name = it },
            label = { Text("Nome") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            DropdownField(
                label = "Piattaforma",
                value = platform,
                options = FONTI_PLATFORMS.map { it to it },
                onSelect = { platform = it },
                modifier = Modifier.weight(1f),
            )
            DropdownField(
                label = "Categoria",
                value = category,
                options = FONTI_CATEGORIES.map { it to categoryLabel(it) },
                onSelect = { category = it },
                modifier = Modifier.weight(1.4f),
            )
        }
        Spacer(Modifier.height(10.dp))
        if (platform == "web") {
            OutlinedTextField(
                value = url,
                onValueChange = { url = it },
                label = { Text("URL") },
                placeholder = { Text("https://…") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
        } else {
            OutlinedTextField(
                value = handle,
                onValueChange = { handle = it },
                label = { Text("Handle") },
                placeholder = { Text("nomeprofilo") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(checked = linkByName, onCheckedChange = { linkByName = it })
                Text("Collega gli eventi che citano il nome nella descrizione", fontSize = 12.sp, color = Ink)
            }
        }
        Spacer(Modifier.height(4.dp))
        OutlinedTextField(
            value = detail,
            onValueChange = { detail = it },
            label = { Text("Dettagli (opzionale)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = town,
                onValueChange = { town = it },
                label = { Text("Paese") },
                singleLine = true,
                modifier = Modifier.weight(1f),
            )
            OutlinedTextField(
                value = label,
                onValueChange = { label = it },
                label = { Text("Etichetta") },
                singleLine = true,
                modifier = Modifier.weight(1f),
            )
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = keywords,
            onValueChange = { keywords = it },
            label = { Text("Keywords") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = group,
            onValueChange = { group = it },
            label = { Text("Gruppo scheda Fonti (opzionale)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        val initialId = initial?.id.orEmpty()
        if (initialId.isNotBlank()) {
            Spacer(Modifier.height(6.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                HelperText("ID: $initialId", fontSize = 11.sp)
                if (platform != "web" && handle.trim().trimStart('@').isNotEmpty()) {
                    Spacer(Modifier.width(8.dp))
                    val profileUrl = initial?.url?.takeIf { it.isNotBlank() }
                        ?: platformProfileUrl(platform, handle.trim())
                    Text(
                        "Apri profilo",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = Vermiglio,
                        modifier = Modifier.padding(start = 4.dp).clickableText {
                            runCatching { uriHandler.openUri(profileUrl) }
                        },
                    )
                }
            }
        }
        error?.let {
            Spacer(Modifier.height(8.dp))
            NoticeBox(NoticeData("error", it))
        }
        Spacer(Modifier.height(14.dp))
        DialogButtonRow {
            OutlinedButton(onClick = onClose, shape = RoundedCornerShape(4.dp)) {
                Text("Annulla")
            }
            Button(onClick = { submit() }, shape = RoundedCornerShape(4.dp)) {
                Icon(Icons.Outlined.CheckCircle, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(5.dp))
                Text("Applica alla bozza", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun AliasEditorDialog(
    initial: FonteAlias?,
    onClose: () -> Unit,
    onSave: (FonteAlias) -> Unit,
) {
    var tokens by remember { mutableStateOf(initial?.tokens?.joinToString(", ").orEmpty()) }
    var name by remember { mutableStateOf(initial?.name.orEmpty()) }
    var category by remember { mutableStateOf(initial?.category.orEmpty()) }
    var town by remember { mutableStateOf(initial?.town.orEmpty()) }
    var query by remember { mutableStateOf(initial?.query.orEmpty()) }
    var error by remember { mutableStateOf<String?>(null) }

    fun submit() {
        error = null
        val list = tokens.split(Regex("[,\\s]+"))
            .map { it.trim().lowercase().trimStart('@') }
            .filter { it.isNotEmpty() }
        if (list.isEmpty()) {
            error = "Serve almeno un token/alias."
            return
        }
        if (name.trim().isEmpty()) {
            error = "Nome mancante."
            return
        }
        onSave(
            FonteAlias(
                tokens = list,
                name = name.trim(),
                category = category,
                town = town.trim(),
                query = query.trim(),
            ),
        )
    }

    YammDialog(title = if (initial != null) "Modifica raggruppamento" else "Nuovo raggruppamento", onClose = onClose) {
        OutlinedTextField(
            value = tokens,
            onValueChange = { tokens = it },
            label = { Text("Token / alias") },
            supportingText = { Text("Separati da virgola o spazio, senza @. Esempio: excelsiorvittoria, exvitt", fontSize = 11.sp) },
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = name,
            onValueChange = { name = it },
            label = { Text("Nome visualizzato") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            DropdownField(
                label = "Categoria",
                value = category,
                options = listOf("" to "(nessuna)") + FONTI_CATEGORIES.map { it to categoryLabel(it) },
                onSelect = { category = it },
                modifier = Modifier.weight(1.3f),
            )
            OutlinedTextField(
                value = town,
                onValueChange = { town = it },
                label = { Text("Paese") },
                singleLine = true,
                modifier = Modifier.weight(1f).padding(top = 17.dp),
            )
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("Query eventi") },
            supportingText = { Text("Testo cercato nei titoli e descrizioni degli eventi da collegare.", fontSize = 11.sp) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        error?.let {
            Spacer(Modifier.height(8.dp))
            NoticeBox(NoticeData("error", it))
        }
        Spacer(Modifier.height(14.dp))
        DialogButtonRow {
            OutlinedButton(onClick = onClose, shape = RoundedCornerShape(4.dp)) {
                Text("Annulla")
            }
            Button(onClick = { submit() }, shape = RoundedCornerShape(4.dp)) {
                Icon(Icons.Outlined.CheckCircle, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(5.dp))
                Text("Applica alla bozza", fontWeight = FontWeight.Bold)
            }
        }
    }
}

private fun Modifier.clickableText(onClick: () -> Unit): Modifier {
    return this.then(Modifier.clickable(onClick = onClick))
}
