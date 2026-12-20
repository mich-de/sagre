@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package app.yammit.admin.ui

import android.app.DatePickerDialog
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronLeft
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Save
import androidx.compose.material.icons.outlined.Upload
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.AdminViewModel
import app.yammit.admin.NoticeData
import app.yammit.admin.R
import app.yammit.admin.data.AdminCategories
import app.yammit.admin.data.AdminPlaces
import app.yammit.admin.data.CsvEvent
import app.yammit.admin.data.PosterWallItem
import app.yammit.admin.data.PreparedPoster
import app.yammit.admin.data.WallDates
import app.yammit.admin.data.buildPosterWall
import app.yammit.admin.data.normalizeEvent
import app.yammit.admin.data.parseEventsCsv
import app.yammit.admin.data.preparePoster
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

private const val ADMIN_WALL_PAGE_SIZE = 24

private fun showWallDatePicker(context: android.content.Context, initial: LocalDate?, onPicked: (LocalDate) -> Unit) {
    val base = initial ?: LocalDate.now()
    DatePickerDialog(
        context,
        { _, y, m, d -> onPicked(LocalDate.of(y, m + 1, d)) },
        base.year,
        base.monthValue - 1,
        base.dayOfMonth,
    ).show()
}

@Composable
fun PostersScreen(vm: AdminViewModel, writable: Boolean, contentPadding: PaddingValues) {
    val context = LocalContext.current
    val files = vm.data?.files.orEmpty()
    val events = remember(files) {
        val out = ArrayList<CsvEvent>()
        for (f in files) {
            val parsed = parseEventsCsv(f.content)
            for (raw in parsed.rows) {
                val norm = normalizeEvent(raw)
                if (norm.id.isNotEmpty() || norm.titolo.isNotEmpty() || norm.inizio.isNotEmpty()) out += norm
            }
        }
        out
    }
    val items = remember(events) { buildPosterWall(events, Instant.now()) }
    val places = remember(items) { AdminPlaces.collectPlaces(items.flatMap { it.events }) }

    var day by remember { mutableStateOf<LocalDate?>(null) }
    var place by remember { mutableStateOf("") }
    var category by remember { mutableStateOf<String?>(null) }
    var page by remember { mutableStateOf(0) }
    var placeMenu by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<PosterWallItem?>(null) }
    val listState = rememberLazyListState()

    val dayPlaceFiltered = remember(items, day, place) {
        items.filter { item ->
            val dayOk = day == null || item.events.any { WallDates.occursOn(it, day!!) }
            val placeOk = place.isBlank() || item.events.any { AdminPlaces.inPlace(it, place) }
            dayOk && placeOk
        }
    }
    val counts = remember(dayPlaceFiltered) {
        dayPlaceFiltered.groupingBy { it.categoryKey }.eachCount()
    }
    val present = remember(counts, category) {
        AdminCategories.ALL.filter { counts.containsKey(it.key) || it.key == category }
    }
    val shown = remember(dayPlaceFiltered, category) {
        if (category == null) dayPlaceFiltered else dayPlaceFiltered.filter { it.categoryKey == category }
    }
    val totalPages = maxOf(1, (shown.size + ADMIN_WALL_PAGE_SIZE - 1) / ADMIN_WALL_PAGE_SIZE)
    val safePage = page.coerceIn(0, totalPages - 1)
    val paged = shown.drop(safePage * ADMIN_WALL_PAGE_SIZE).take(ADMIN_WALL_PAGE_SIZE)
    val rows = paged.chunked(2)
    val filtersActive = day != null || place.isNotBlank() || category != null

    LaunchedEffect(day, place, category) { page = 0 }
    LaunchedEffect(safePage) { listState.scrollToItem(0) }

    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(top = contentPadding.calculateTopPadding(), bottom = 16.dp),
    ) {
        item(key = "posters-header") {
            ActionCard(Modifier.padding(horizontal = 12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Locandine", style = MaterialTheme.typography.titleLarge, color = Ink)
                        Text(
                            "${items.size} locandine in corso o in arrivo · ${events.size} eventi in archivio",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkSoft,
                        )
                    }
                    if (vm.loadingData) {
                        Text("Aggiorno…", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = InkFaint)
                    }
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    "Solo eventi in corso o futuri. Chi non ha una locandina mostra quella standard YammIT!; tocca una card per caricarla o cambiarla.",
                    fontSize = 12.sp,
                    color = InkSoft,
                    lineHeight = 16.sp,
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    ChoiceChip(
                        text = day?.let { "Giorno: ${WallDates.formatDay(it)}" } ?: "Giorno",
                        selected = day != null,
                        onClick = { showWallDatePicker(context, day) { day = it } },
                    )
                    Box {
                        ChoiceChip(
                            text = place.ifBlank { "Paese" },
                            selected = place.isNotBlank(),
                            onClick = { placeMenu = true },
                        )
                        DropdownMenu(
                            expanded = placeMenu,
                            onDismissRequest = { placeMenu = false },
                            modifier = Modifier.heightIn(max = 340.dp),
                        ) {
                            DropdownMenuItem(
                                text = { Text("Tutti i paesi", fontWeight = FontWeight.Bold) },
                                onClick = {
                                    place = ""
                                    placeMenu = false
                                },
                            )
                            for (p in places) {
                                DropdownMenuItem(
                                    text = { Text(p) },
                                    onClick = {
                                        place = p
                                        placeMenu = false
                                    },
                                )
                            }
                        }
                    }
                    if (day != null || place.isNotBlank()) {
                        ChoiceChip("Azzera data e paese", selected = false, onClick = {
                            day = null
                            place = ""
                        })
                    }
                }
                if (present.size > 1 || category != null) {
                    Spacer(Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        ChoiceChip("Tutte ${dayPlaceFiltered.size}", category == null, onClick = { category = null })
                        for (cat in present) {
                            val selected = category == cat.key
                            ChoiceChip(
                                "${cat.label} ${counts[cat.key] ?: 0}",
                                selected = selected,
                                onClick = { category = if (selected) null else cat.key },
                            )
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "${shown.size} ${if (shown.size == 1) "locandina" else "locandine"}",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = InkSoft,
                        modifier = Modifier.weight(1f),
                    )
                    if (filtersActive) {
                        Text(
                            "Azzera filtri",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Vermiglio,
                            modifier = Modifier.clickable {
                                day = null
                                place = ""
                                category = null
                            },
                        )
                    }
                }
            }
        }

        if (files.isEmpty() && vm.loadingData) {
            item(key = "posters-loading") {
                Box(Modifier.padding(horizontal = 12.dp)) {
                    LoadingBox("Carico le locandine…")
                }
            }
        } else if (shown.isEmpty()) {
            item(key = "posters-empty") {
                ActionCard(Modifier.padding(horizontal = 12.dp)) {
                    Text(
                        if (filtersActive) "Nessuna locandina con questi filtri."
                        else "Nessuna locandina in corso o in arrivo.",
                        style = MaterialTheme.typography.titleMedium,
                        color = Ink,
                    )
                    if (filtersActive) {
                        Spacer(Modifier.height(8.dp))
                        SmallButton("Azzera filtri", Icons.Outlined.Image, onClick = {
                            day = null
                            place = ""
                            category = null
                        })
                    }
                }
            }
        } else {
            itemsIndexed(
                rows,
                key = { _, row -> row.joinToString("|") { "${it.event.id}|${it.event.inizio}|${it.categoryKey}|${it.poster ?: "standard"}" } },
            ) { _, row ->
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.Top,
                ) {
                    for (item in row) {
                        PosterCard(
                            item = item,
                            writable = writable,
                            onEdit = { editing = item },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
            }

            if (totalPages > 1) {
                item(key = "posters-pager") {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        TextButton(onClick = { page = (safePage - 1).coerceAtLeast(0) }, enabled = safePage > 0) {
                            Icon(Icons.Outlined.ChevronLeft, contentDescription = null, modifier = Modifier.size(16.dp))
                            Text("Precedente", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        Text(
                            "Pagina ${safePage + 1} di $totalPages",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = InkSoft,
                            modifier = Modifier.padding(horizontal = 6.dp),
                        )
                        TextButton(
                            onClick = { page = (safePage + 1).coerceAtMost(totalPages - 1) },
                            enabled = safePage + 1 < totalPages,
                        ) {
                            Text("Successiva", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            Icon(Icons.Outlined.ChevronRight, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }
    }

    editing?.let { item ->
        PosterEditorDialog(
            item = item,
            vm = vm,
            writable = writable,
            onClose = { editing = null },
        )
    }
}

@Composable
private fun PosterCard(
    item: PosterWallItem,
    writable: Boolean,
    onEdit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val event = item.event
    val place = AdminPlaces.placeOf(event.luogo)
    val shape = RoundedCornerShape(6.dp)
    val datesText = if (item.events.size == 1) {
        WallDates.shortRange(event)
    } else {
        item.events.joinToString(" · ") { WallDates.shortRange(it) }
    }
    val ongoing = WallDates.isOngoing(event)
    val hidden = event.visibile != "si"

    Column(modifier = modifier) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.8f)
                .clip(shape)
                .background(PaperHi)
                .border(1.dp, Ink.copy(alpha = 0.28f), shape)
                .clickable(onClick = onEdit),
        ) {
            if (item.poster != null) {
                PosterPreview(
                    base64 = null,
                    url = item.poster,
                    modifier = Modifier.matchParentSize().padding(4.dp),
                    contentScale = ContentScale.Fit,
                )
            } else {
                AdminStandardPoster(event, Modifier.matchParentSize())
            }
            Column(
                modifier = Modifier.align(Alignment.TopStart).padding(5.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp),
            ) {
                if (ongoing) Pill("IN CORSO", Limone, Ink)
                if (hidden) Pill("NASCOSTO", Ink, PaperHi)
            }
            Column(
                modifier = Modifier.align(Alignment.TopEnd).padding(5.dp),
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(3.dp),
            ) {
                if (item.events.size > 1) Pill("${item.events.size} date", PaperHi, Ink)
                if (event.posterCount > 1) Pill("${event.posterCount} locandine", Limone, Ink)
            }
        }
        Spacer(Modifier.height(5.dp))
        Text(
            text = datesText,
            fontSize = 11.sp,
            lineHeight = 13.sp,
            fontWeight = FontWeight.ExtraBold,
            color = Vermiglio,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        if (!place.isNullOrBlank()) {
            Text(
                text = place,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                color = InkSoft,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Text(
            text = event.titolo,
            style = MaterialTheme.typography.titleMedium,
            fontSize = 13.sp,
            lineHeight = 15.sp,
            color = Ink,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        Spacer(Modifier.height(5.dp))
        SmallButton(
            label = if (item.poster != null) "Cambia locandina" else "Carica locandina",
            icon = if (item.poster != null) Icons.Outlined.Upload else Icons.Outlined.Image,
            enabled = writable,
            onClick = onEdit,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

/** Locandina standard YammIT! per gli eventi senza immagine. */
@Composable
fun AdminStandardPoster(event: CsvEvent, modifier: Modifier = Modifier) {
    val place = AdminPlaces.placeOf(event.luogo)
    BoxWithConstraints(modifier = modifier.background(Paper)) {
        val compact = maxWidth < 120.dp || maxHeight < 150.dp
        Column(
            modifier = Modifier.fillMaxSize().padding(if (compact) 5.dp else 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Row(Modifier.fillMaxWidth().height(4.dp)) {
                Box(Modifier.weight(1f).fillMaxHeight().background(Vermiglio))
                Box(Modifier.weight(1f).fillMaxHeight().background(Ink))
                Box(Modifier.weight(1f).fillMaxHeight().background(Limone))
            }
            Spacer(Modifier.height(if (compact) 4.dp else 6.dp))
            Image(
                painter = painterResource(R.drawable.ic_banditore),
                contentDescription = null,
                contentScale = ContentScale.Fit,
                modifier = Modifier.height(if (compact) 20.dp else 30.dp).aspectRatio(132f / 112f),
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "Yamm",
                    fontSize = if (compact) 12.sp else 16.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                    lineHeight = (if (compact) 12 else 16).sp,
                )
                Text(
                    "IT!",
                    fontSize = if (compact) 12.sp else 16.sp,
                    fontWeight = FontWeight.Black,
                    color = Vermiglio,
                    lineHeight = (if (compact) 12 else 16).sp,
                )
            }
            Text(
                "yammit.app",
                fontSize = if (compact) 7.sp else 8.sp,
                fontWeight = FontWeight.Black,
                color = Vermiglio,
                maxLines = 1,
            )
            if (compact) {
                Spacer(Modifier.weight(1f))
                Text(
                    event.titolo,
                    fontFamily = androidx.compose.ui.text.font.FontFamily.Serif,
                    fontSize = 9.sp,
                    lineHeight = 10.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                    textAlign = TextAlign.Center,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.weight(1f))
            } else {
                Spacer(Modifier.height(5.dp))
                Box(Modifier.fillMaxWidth().height(1.dp).background(Ink.copy(alpha = 0.28f)))
                Spacer(Modifier.height(6.dp))
                Text(
                    event.titolo,
                    fontFamily = androidx.compose.ui.text.font.FontFamily.Serif,
                    fontSize = 14.sp,
                    lineHeight = 16.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                    textAlign = TextAlign.Center,
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.weight(1f))
                Text(
                    WallDates.shortRange(event),
                    fontSize = 11.sp,
                    lineHeight = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = Vermiglio,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                if (!place.isNullOrBlank()) {
                    Text(
                        place,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        color = InkSoft,
                        textAlign = TextAlign.Center,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            Spacer(Modifier.height(4.dp))
            Row(Modifier.fillMaxWidth().height(4.dp)) {
                Box(Modifier.weight(1f).fillMaxHeight().background(Vermiglio))
                Box(Modifier.weight(1f).fillMaxHeight().background(Ink))
                Box(Modifier.weight(1f).fillMaxHeight().background(Limone))
            }
        }
    }
}

@Composable
private fun PosterEditorDialog(
    item: PosterWallItem,
    vm: AdminViewModel,
    writable: Boolean,
    onClose: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var prepared by remember { mutableStateOf<PreparedPoster?>(null) }
    var remove by remember { mutableStateOf(false) }
    val initialExtra = remember { item.event.extraPosters }
    var preparedExtra by remember { mutableStateOf<PreparedPoster?>(null) }
    var removeExtra by remember { mutableStateOf(false) }
    var busyExtra by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var title by remember { mutableStateOf(item.event.titolo) }
    val event = item.event
    val place = AdminPlaces.placeOf(event.luogo)
    val hasPoster = item.poster != null && !remove
    val willRemove = item.poster != null && remove && prepared == null
    val titleChanged = title.trim() != event.titolo
    val extraValue = initialExtra.firstOrNull().orEmpty()
    val extraRest = initialExtra.drop(1)
    val hasExtra = extraValue.isNotBlank() && !removeExtra
    val willRemoveExtra = extraValue.isNotBlank() && removeExtra && preparedExtra == null
    val extraChanged = preparedExtra != null || willRemoveExtra
    val posterChanged = prepared != null || willRemove || extraChanged

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            busy = true
            error = null
            scope.launch {
                runCatching { withContext(Dispatchers.IO) { preparePoster(context, uri) } }
                    .onSuccess {
                        prepared = it
                        remove = false
                    }
                    .onFailure { error = it.message ?: "Locandina non valida." }
                busy = false
            }
        }
    }

    val pickerExtra = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            busyExtra = true
            error = null
            scope.launch {
                runCatching { withContext(Dispatchers.IO) { preparePoster(context, uri) } }
                    .onSuccess {
                        preparedExtra = it
                        removeExtra = false
                    }
                    .onFailure { error = it.message ?: "Seconda locandina non valida." }
                busyExtra = false
            }
        }
    }

    fun save() {
        if (!writable || saving || (!posterChanged && !titleChanged)) return
        val cleanTitle = title.trim()
        if (cleanTitle.isEmpty()) {
            error = "Titolo mancante."
            return
        }
        saving = true
        error = null
        scope.launch {
            val first = item.events.first()
            val target = first.copy(
                titolo = cleanTitle,
                locandina = if (willRemove) "" else first.locandina,
                locandineExtra = when {
                    preparedExtra != null -> extraRest.joinToString("|")
                    willRemoveExtra -> extraRest.joinToString("|")
                    else -> first.locandineExtra
                },
            )
            val result = vm.saveEvent(
                event = target,
                original = first,
                posterBase64 = prepared?.base64,
                posterExtraBase64 = preparedExtra?.base64,
            )
            result.onFailure {
                error = it.message ?: "Salvataggio non riuscito."
                saving = false
            }.onSuccess { res ->
                val nextPath = if (willRemove) "" else res.event.locandina
                val nextExtra = res.event.locandineExtra
                var failed: String? = null
                for (other in item.events.drop(1)) {
                    val coverDiff = if (willRemove) other.locandina.isNotBlank() else nextPath.isNotBlank() && other.locandina != nextPath
                    val extraDiff = extraChanged && other.locandineExtra != nextExtra
                    if (coverDiff || extraDiff) {
                        val r = vm.saveEvent(
                            other.copy(
                                locandina = if (coverDiff) nextPath else other.locandina,
                                locandineExtra = if (extraDiff) nextExtra else other.locandineExtra,
                            ),
                            other,
                            null,
                        )
                        if (r.isFailure) failed = r.exceptionOrNull()?.message
                    }
                }
                saving = false
                if (failed != null) {
                    error = "Alcune date della serie non sono state aggiornate: $failed"
                } else {
                    val action = when {
                        willRemove && willRemoveExtra -> "Locandine rimosse"
                        willRemove -> "Locandina rimossa (torna quella standard)"
                        willRemoveExtra -> "Seconda locandina rimossa"
                        prepared != null && preparedExtra != null -> "Due locandine aggiornate"
                        preparedExtra != null -> "Seconda locandina aggiornata"
                        prepared != null -> "Locandina aggiornata"
                        else -> "Evento aggiornato"
                    }
                    vm.showNotice(
                        "ok",
                        "$action: ${res.event.titolo}." +
                            if (posterChanged && item.events.size > 1) " Aggiornate ${item.events.size} date della serie." else "",
                        res.commit,
                    )
                    onClose()
                }
            }
        }
    }

    YammDialog(
        title = if (item.poster != null) "Cambia locandina" else "Carica locandina",
        onClose = onClose,
        wide = true,
        dismissEnabled = !saving,
    ) {
        Row(verticalAlignment = Alignment.Top) {
            val shape = RoundedCornerShape(6.dp)
            Box(
                modifier = Modifier
                    .width(118.dp)
                    .height(148.dp)
                    .clip(shape)
                    .background(Paper)
                    .border(1.dp, Ink.copy(alpha = 0.25f), shape),
            ) {
                when {
                    prepared != null -> PosterPreview(
                        base64 = prepared?.base64,
                        url = null,
                        modifier = Modifier.matchParentSize(),
                        contentScale = ContentScale.Fit,
                    )
                    hasPoster -> PosterPreview(
                        base64 = null,
                        url = item.poster,
                        modifier = Modifier.matchParentSize(),
                        contentScale = ContentScale.Fit,
                    )
                    else -> AdminStandardPoster(
                        if (title.isNotBlank()) event.copy(titolo = title.trim()) else event,
                        Modifier.matchParentSize(),
                    )
                }
            }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    title.ifBlank { event.titolo },
                    style = MaterialTheme.typography.titleMedium,
                    color = Ink,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(3.dp))
                Text(
                    WallDates.shortRange(event) + if (!place.isNullOrBlank()) " · $place" else "",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkSoft,
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    when {
                        prepared != null -> "Nuova locandina pronta: ${prepared!!.width}×${prepared!!.height}, ${app.yammit.admin.data.formatBytes(prepared!!.bytes)}. Verrà caricata al salvataggio."
                        willRemove -> "Rimuovendo la locandina l'evento mostrerà quella standard YammIT."
                        item.poster != null -> "Locandina attuale: ${item.poster}"
                        else -> "Nessuna locandina: ora viene mostrata quella standard YammIT! con il logo yammit.app."
                    },
                    fontSize = 12.sp,
                    color = InkSoft,
                    lineHeight = 16.sp,
                )
                if (item.events.size > 1) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "La locandina raggruppa ${item.events.size} date della stessa serie: la modifica vale per tutte.",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = Ink,
                    )
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            label = { Text("Titolo evento") },
            supportingText = {
                Text(
                    if (item.events.size > 1) {
                        "Il titolo cambia solo per questa data; la locandina resta condivisa con la serie."
                    } else {
                        "Puoi correggere il titolo anche senza cambiare locandina."
                    },
                    fontSize = 11.sp,
                )
            },
            singleLine = true,
            enabled = !saving,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(10.dp))
        Row(verticalAlignment = Alignment.Top) {
            val shape2 = RoundedCornerShape(6.dp)
            Box(
                modifier = Modifier
                    .width(84.dp)
                    .height(105.dp)
                    .clip(shape2)
                    .background(Paper)
                    .border(1.dp, Ink.copy(alpha = 0.25f), shape2),
            ) {
                when {
                    preparedExtra != null -> PosterPreview(
                        base64 = preparedExtra?.base64,
                        url = null,
                        modifier = Modifier.matchParentSize(),
                        contentScale = ContentScale.Fit,
                    )
                    hasExtra -> PosterPreview(
                        base64 = null,
                        url = extraValue,
                        modifier = Modifier.matchParentSize(),
                        contentScale = ContentScale.Fit,
                    )
                    else -> Box(Modifier.matchParentSize(), contentAlignment = Alignment.Center) {
                        Text("2", fontSize = 22.sp, fontWeight = FontWeight.Black, color = InkFaint)
                    }
                }
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("Seconda locandina (carosello)", fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = Ink)
                Spacer(Modifier.height(3.dp))
                Text(
                    when {
                        preparedExtra != null -> "Nuova seconda pronta: ${preparedExtra!!.width}×${preparedExtra!!.height}. Si sfoglia dopo la copertina."
                        willRemoveExtra -> "La seconda locandina verrà rimossa al salvataggio."
                        hasExtra -> "Seconda locandina attuale presente."
                        else -> "Aggiungi la seconda immagine per scheda e post Instagram carosello."
                    },
                    fontSize = 12.sp,
                    color = InkSoft,
                    lineHeight = 16.sp,
                )
                Spacer(Modifier.height(6.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    SmallButton(
                        label = when {
                            busyExtra -> "Preparo…"
                            hasExtra || preparedExtra != null -> "Cambia seconda"
                            else -> "Carica seconda"
                        },
                        icon = if (hasExtra || preparedExtra != null) Icons.Outlined.Upload else Icons.Outlined.Image,
                        enabled = !busyExtra && !saving && writable,
                        onClick = { pickerExtra.launch(arrayOf("image/*")) },
                    )
                    if ((hasExtra || preparedExtra != null) && !willRemoveExtra) {
                        SmallButton(
                            label = "Rimuovi seconda",
                            icon = Icons.Outlined.Delete,
                            danger = true,
                            enabled = !busyExtra && !saving && writable,
                            onClick = {
                                preparedExtra = null
                                removeExtra = true
                                error = null
                            },
                        )
                    }
                    if (willRemoveExtra) {
                        SmallButton(
                            label = "Ripristina seconda",
                            icon = Icons.Outlined.Image,
                            enabled = !busyExtra && !saving && writable,
                            onClick = { removeExtra = false },
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(6.dp))
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            SmallButton(
                label = when {
                    busy -> "Preparo…"
                    item.poster != null && !willRemove -> "Cambia locandina"
                    else -> "Carica locandina"
                },
                icon = if (item.poster != null && !willRemove) Icons.Outlined.Upload else Icons.Outlined.Image,
                enabled = !busy && !saving && writable,
                onClick = { picker.launch(arrayOf("image/*")) },
            )
            if (item.poster != null && !willRemove) {
                SmallButton(
                    label = "Rimuovi",
                    icon = Icons.Outlined.Delete,
                    danger = true,
                    enabled = !busy && !saving && writable,
                    onClick = {
                        prepared = null
                        remove = true
                        error = null
                    },
                )
            }
            if (willRemove) {
                SmallButton(
                    label = "Ripristina",
                    icon = Icons.Outlined.Image,
                    enabled = !busy && !saving && writable,
                    onClick = { remove = false },
                )
            }
        }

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
                onClick = { save() },
                enabled = !saving && !busy && !busyExtra && writable && (posterChanged || titleChanged),
                shape = RoundedCornerShape(4.dp),
            ) {
                Icon(Icons.Outlined.Save, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(5.dp))
                Text(
                    when {
                        saving -> "Salvo…"
                        willRemove && !extraChanged -> "Rimuovi locandina"
                        posterChanged -> "Salva locandine"
                        else -> "Salva modifiche"
                    },
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }
}
