package app.yammit.admin.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronLeft
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.OpenInNew
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.Send
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.AdminViewModel
import app.yammit.admin.NoticeData
import app.yammit.admin.data.CsvEvent
import app.yammit.admin.data.INSTAGRAM_CAPTION_MAX
import app.yammit.admin.data.InstagramPreviewResponse
import app.yammit.admin.data.InstagramPublishResponse
import app.yammit.admin.data.InstagramStatus
import app.yammit.admin.data.RomeTime
import app.yammit.admin.data.buildInstagramCaption
import app.yammit.admin.data.buildInstagramSeriesCaption
import app.yammit.admin.data.eventCanonicalUrl
import kotlinx.coroutines.launch

@Composable
fun InstagramDialog(event: CsvEvent, vm: AdminViewModel, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    val uriHandler = LocalUriHandler.current
    var caption by remember(event.id, event.inizio) { mutableStateOf(buildInstagramCaption(event)) }
    var status by remember { mutableStateOf<InstagramStatus?>(null) }
    var statusError by remember { mutableStateOf<String?>(null) }
    var preview by remember { mutableStateOf<InstagramPreviewResponse?>(null) }
    var previewError by remember { mutableStateOf<String?>(null) }
    var previewLoading by remember { mutableStateOf(true) }
    var confirming by remember { mutableStateOf(false) }
    var publishing by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var result by remember { mutableStateOf<InstagramPublishResponse?>(null) }
    val posterCount = maxOf(1, event.posterCount)
    var mode by remember(event.id, event.inizio) { mutableStateOf(if (posterCount > 1) "carousel" else "card") }
    var posterOrder by remember(event.id, event.inizio) { mutableStateOf((0 until posterCount).toList()) }
    var slide by remember(event.id, event.inizio) { mutableStateOf(0) }
    var forceRepublish by remember(event.id, event.inizio) { mutableStateOf(false) }
    var captionEdited by remember(event.id, event.inizio) { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        vm.instagramStatus()
            .onSuccess { status = it }
            .onFailure { statusError = (it.message ?: "Stato Instagram non disponibile.") + if ((it.message ?: "").contains("Sessione")) " Chiudi e rifai login admin." else "" }
    }

    LaunchedEffect(event.id, event.inizio, mode, posterOrder) {
        previewLoading = true
        previewError = null
        vm.instagramPreview(event, mode, posterOrder)
            .onSuccess {
                preview = it
                previewLoading = false
                if (!captionEdited && it.series.size > 1) {
                    caption = buildInstagramSeriesCaption(it.series)
                }
            }
            .onFailure {
                previewError = it.message ?: "Anteprima non disponibile."
                previewLoading = false
            }
    }

    val hasPoster = event.locandina.isNotBlank()
    val configured = status?.configured == true
    val allDay = event.tuttoGiorno == "si" || (event.inizio.isNotEmpty() && !event.inizio.contains('T'))
    val whenLabel = RomeTime.formatEventWhenIt(event.inizio, event.fine, allDay)
    val canonicalUrl = eventCanonicalUrl(event.id, event.titolo, event.luogo)
    val existingPostUrl = preview?.existingPostUrl.orEmpty()
    val canPublish = hasPoster && configured && (mode == "story" || existingPostUrl.isBlank() || forceRepublish) && (mode == "story" || caption.trim().isNotEmpty()) &&
        caption.length <= INSTAGRAM_CAPTION_MAX && !publishing && result == null

    fun publish() {
        if (!canPublish) return
        publishing = true
        error = null
        scope.launch {
            vm.instagramPublish(event, caption, mode, posterOrder, forceRepublish)
                .onSuccess {
                    result = it
                    confirming = false
                }
                .onFailure { error = it.message ?: "Pubblicazione Instagram non riuscita." }
            publishing = false
        }
    }

    YammDialog(
        title = "Crea post Instagram su @yammit.app",
        onClose = onClose,
        wide = true,
        dismissEnabled = !publishing,
    ) {
        if (true) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                if (posterCount > 1) ChoiceChip("Carosello locandine ($posterCount)", mode == "carousel", onClick = {
                    mode = "carousel"
                    slide = 0
                    confirming = false
                })
                ChoiceChip("Card singola", mode == "card", onClick = {
                    mode = "card"
                    slide = 0
                    confirming = false
                })
                ChoiceChip("Storia 9:16", mode == "story", onClick = {
                    mode = "story"
                    slide = 0
                    confirming = false
                })
            }
            Spacer(Modifier.height(10.dp))
        }
        val previewImages = preview?.images.orEmpty()
        val safeSlide = slide.coerceIn(0, maxOf(0, previewImages.size - 1))
        val fallbackUrl = if (previewError != null) {
            val posters = listOf(event.locandina) + event.extraPosters
            posters.getOrNull(posterOrder.getOrElse(safeSlide) { 0 })?.takeIf { it.isNotBlank() }
        } else {
            null
        }
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            PosterPreview(
                base64 = previewImages.getOrNull(safeSlide)?.dataUrl ?: preview?.dataUrl,
                url = fallbackUrl,
                modifier = Modifier.width(240.dp).height(300.dp),
            )
            if (mode == "carousel" && previewImages.size > 1) {
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = { slide = (safeSlide - 1 + previewImages.size) % previewImages.size },
                        shape = RoundedCornerShape(4.dp),
                    ) {
                        Icon(Icons.Outlined.ChevronLeft, contentDescription = "Locandina precedente", modifier = Modifier.size(16.dp))
                    }
                    Text("${safeSlide + 1} di ${previewImages.size} · scorri", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = InkSoft)
                    OutlinedButton(
                        onClick = { slide = (safeSlide + 1) % previewImages.size },
                        shape = RoundedCornerShape(4.dp),
                    ) {
                        Icon(Icons.Outlined.ChevronRight, contentDescription = "Locandina successiva", modifier = Modifier.size(16.dp))
                    }
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedButton(
                        onClick = {
                            val next = posterOrder.toMutableList()
                            val tmp = next[safeSlide]
                            next[safeSlide] = next[safeSlide - 1]
                            next[safeSlide - 1] = tmp
                            posterOrder = next
                            slide = safeSlide - 1
                            confirming = false
                        },
                        enabled = safeSlide > 0 && !publishing,
                        shape = RoundedCornerShape(4.dp),
                    ) { Text("← Sposta", fontSize = 12.sp, fontWeight = FontWeight.Bold) }
                    OutlinedButton(
                        onClick = {
                            val next = posterOrder.toMutableList()
                            val tmp = next[safeSlide]
                            next[safeSlide] = next[safeSlide + 1]
                            next[safeSlide + 1] = tmp
                            posterOrder = next
                            slide = safeSlide + 1
                            confirming = false
                        },
                        enabled = safeSlide < posterCount - 1 && !publishing,
                        shape = RoundedCornerShape(4.dp),
                    ) { Text("Sposta →", fontSize = 12.sp, fontWeight = FontWeight.Bold) }
                }
            }
            Spacer(Modifier.height(6.dp))
            Text(
                when {
                    previewLoading -> if (mode == "story") "Anteprima storia 1080×1920…" else "Anteprima post 1080×1350…"
                    mode == "carousel" -> "Carosello con $posterCount locandine intere, senza tagli."
                    mode == "story" -> "Anteprima storia 1080×1920 in formato Banditore."
                    else -> "Anteprima post 1080×1350 in formato Banditore, con indirizzo e fonte Instagram."
                },
                fontSize = 11.sp,
                color = InkSoft,
            )
            val seriesCount = preview?.series?.size ?: 1
            if (seriesCount > 1) {
                Spacer(Modifier.height(4.dp))
                Text(
                    "Serie con $seriesCount date: testo unico con tutte le date.",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = InkSoft,
                )
            }
        }
        if (existingPostUrl.isNotBlank()) {
            Spacer(Modifier.height(10.dp))
            NoticeBox(
                NoticeData(
                    "warn",
                    "Post Instagram già pubblicato per questa serie: niente doppione.",
                ),
            )
            Spacer(Modifier.height(6.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.clickable { runCatching { uriHandler.openUri(existingPostUrl) } },
            ) {
                Text("Apri il post già pubblicato", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Vermiglio)
                Spacer(Modifier.width(4.dp))
                Icon(Icons.Outlined.OpenInNew, contentDescription = null, tint = Vermiglio, modifier = Modifier.size(14.dp))
            }
            Spacer(Modifier.height(6.dp))
            OutlinedButton(onClick = { forceRepublish = !forceRepublish }, shape = RoundedCornerShape(4.dp)) {
                Text(if (forceRepublish) "✓ Pubblica comunque attivo" else "Pubblica comunque (ignora doppione)", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }

        Spacer(Modifier.height(12.dp))

        Column(Modifier.fillMaxWidth()) {
            FieldLabel("Evento")
            Spacer(Modifier.height(3.dp))
            Text(
                event.titolo.ifBlank { "(senza titolo)" },
                style = MaterialTheme.typography.titleLarge,
                color = Ink,
            )
            Text(
                whenLabel + (if (event.luogo.isNotBlank()) " · ${event.luogo}" else ""),
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = InkSoft,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                canonicalUrl,
                fontSize = 11.sp,
                color = InkFaint,
                modifier = Modifier.clickable {
                    runCatching { uriHandler.openUri(canonicalUrl) }
                },
            )
        }

        Spacer(Modifier.height(10.dp))

        OutlinedTextField(
            value = caption,
            onValueChange = {
                captionEdited = true
                caption = it.take(INSTAGRAM_CAPTION_MAX)
                if (confirming) confirming = false
            },
            label = { Text("Didascalia") },
            enabled = !publishing && result == null,
            minLines = 6,
            maxLines = 12,
            supportingText = {
                Text("${caption.length}/$INSTAGRAM_CAPTION_MAX caratteri · modificabile prima di pubblicare", fontSize = 11.sp)
            },
            modifier = Modifier.fillMaxWidth(),
        )

        if (!hasPoster) {
            Spacer(Modifier.height(8.dp))
            NoticeBox(
                NoticeData(
                    "warn",
                    "Questo evento non ha una locandina: aggiungine una dall'editor evento prima di creare il post.",
                ),
            )
        }
        statusError?.let {
            Spacer(Modifier.height(8.dp))
            NoticeBox(NoticeData("error", it))
        }
        previewError?.let {
            Spacer(Modifier.height(8.dp))
            NoticeBox(NoticeData("warn", "Anteprima in formato Banditore non disponibile: $it"))
        }
        if (preview != null && preview?.address == null) {
            Spacer(Modifier.height(8.dp))
            NoticeBox(
                NoticeData(
                    "warn",
                    "Indirizzo della location mancante nella scheda: aggiungi il luogo nell'editor evento per averlo nel post.",
                ),
            )
        }
        if (preview != null && preview?.source == null) {
            Spacer(Modifier.height(8.dp))
            NoticeBox(
                NoticeData(
                    "warn",
                    "Profilo Instagram della fonte mancante: aggiungi nella descrizione la riga \"Fonte: Instagram @profilo\" per citarlo nel post.",
                ),
            )
        }
        if (status == null && statusError == null) {
            Spacer(Modifier.height(8.dp))
            Text("Controllo configurazione Instagram…", fontSize = 12.sp, color = InkSoft)
        }
        status?.let { st ->
            if (!st.configured) {
                Spacer(Modifier.height(8.dp))
                NoticeBox(
                    NoticeData(
                        "warn",
                        "Instagram non è configurato sul server: manca ${st.missing.joinToString(", ")}. " +
                            "Aggiungi queste variabili nelle Environment Variables di Vercel (solo server) e ricarica.",
                    ),
                )
            } else if (result == null) {
                Spacer(Modifier.height(8.dp))
                HelperText(
                    "Account collegato: ${st.account}. Il post parte solo dopo la conferma esplicita.",
                    fontSize = 12.sp,
                )
            }
        }

        result?.let { res ->
            Spacer(Modifier.height(10.dp))
            Column(Modifier.fillMaxWidth()) {
                NoticeBox(
                    NoticeData(
                        "ok",
                        "Post pubblicato su ${res.account.ifBlank { "@yammit.app" }}${if (res.mode == "carousel") " · carosello ${res.posterCount} locandine" else ""}.\nID media: ${res.mediaId}",
                    ),
                )
                val link = res.permalink
                if (!link.isNullOrBlank()) {
                    Spacer(Modifier.height(6.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.clickable { runCatching { uriHandler.openUri(link) } },
                    ) {
                        Text(
                            "Apri il post su Instagram",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = Vermiglio,
                        )
                        Spacer(Modifier.width(4.dp))
                        Icon(
                            Icons.Outlined.OpenInNew,
                            contentDescription = null,
                            tint = Vermiglio,
                            modifier = Modifier.size(14.dp),
                        )
                    }
                }
            }
        }

        if (confirming && result == null) {
            Spacer(Modifier.height(10.dp))
            NoticeBox(
                NoticeData(
                    "warn",
                    "Confermi la pubblicazione su @yammit.app?\nIl post diventa subito visibile a tutti. Controlla ancora immagine e didascalia.",
                ),
            )
        }
        error?.let {
            Spacer(Modifier.height(8.dp))
            NoticeBox(NoticeData("error", it))
        }

        Spacer(Modifier.height(14.dp))
        DialogButtonRow {
            if (result != null) {
                Button(onClick = onClose, shape = RoundedCornerShape(4.dp)) {
                    Text("Chiudi", fontWeight = FontWeight.Bold)
                }
            } else if (confirming) {
                OutlinedButton(onClick = { confirming = false }, enabled = !publishing, shape = RoundedCornerShape(4.dp)) {
                    Text("Torna all'anteprima")
                }
                Button(onClick = { publish() }, enabled = canPublish, shape = RoundedCornerShape(4.dp)) {
                    Icon(Icons.Outlined.Send, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(if (publishing) "Pubblico…" else "Conferma e pubblica", fontWeight = FontWeight.Bold)
                }
            } else {
                OutlinedButton(onClick = onClose, enabled = !publishing, shape = RoundedCornerShape(4.dp)) {
                    Text("Annulla")
                }
                Button(
                    onClick = {
                        error = null
                        confirming = true
                    },
                    enabled = canPublish,
                    shape = RoundedCornerShape(4.dp),
                ) {
                    Icon(Icons.Outlined.PhotoCamera, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("Pubblica su @yammit.app", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
