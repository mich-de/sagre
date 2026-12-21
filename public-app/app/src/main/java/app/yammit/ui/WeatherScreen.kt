package app.yammit.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.Air
import androidx.compose.material.icons.outlined.Cloud
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.SatelliteAlt
import androidx.compose.material.icons.outlined.Thermostat
import androidx.compose.material.icons.outlined.WaterDrop
import androidx.compose.material.icons.outlined.WbSunny
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.NowWeatherSpot
import app.yammit.data.SatelliteLayer
import app.yammit.data.SatelliteScope
import app.yammit.data.UiStrings
import app.yammit.data.WeatherApi
import kotlinx.coroutines.delay

/** Schermata nativa Meteo & Satellite: immagini satellitari EUMETSAT HD/IR
 *  con time-lapse nuvole, riepilogo rapido e bollettino paese per paese. */
@Composable
fun WeatherScreen(
    vm: PublicViewModel,
    onBack: () -> Unit,
) {
    val lang = vm.lang
    var zone by remember { mutableStateOf("tutti") }
    var satLayer by remember { mutableStateOf(SatelliteLayer.GEOCOLOUR) }
    var satScope by remember { mutableStateOf(SatelliteScope.CAMPANIA) }
    var satPlaying by remember { mutableStateOf(false) }
    var satRefreshKey by remember { mutableIntStateOf(0) }

    val frames = remember(satLayer, satScope, satRefreshKey) {
        WeatherApi.buildSatelliteFrames(satLayer, satScope)
    }
    var frameIndex by remember(frames) { mutableIntStateOf((frames.size - 1).coerceAtLeast(0)) }

    // Pre-carica i fotogrammi in cache quando si attiva l'animazione time-lapse
    LaunchedEffect(satPlaying, frames) {
        if (!satPlaying || frames.size < 2) return@LaunchedEffect
        while (satPlaying) {
            delay(1150)
            frameIndex = (frameIndex + 1) % frames.size
        }
    }

    val spots = vm.weatherSpots
    val measured = spots.firstOrNull()?.time?.takeIf { it.length >= 16 }?.substring(11, 16)
    val visibleSpots = remember(spots, zone) {
        if (zone == "tutti") spots else spots.filter { it.zone == zone }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper)
            .navigationBarsPadding(),
    ) {
        // Testata Banditore con pulsante indietro e aggiorna
        Surface(color = Ink, shadowElevation = 0.dp) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding(),
            ) {
                TileStrip(modifier = Modifier.fillMaxWidth(), height = 6.dp)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    val btnShape = RoundedCornerShape(10.dp)
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(btnShape)
                            .background(PaperHi)
                            .border(1.5.dp, Ink, btnShape)
                            .clickable(onClick = onBack),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = UiStrings.t(lang, "back"),
                            tint = Ink,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = UiStrings.t(lang, "weather_kicker"),
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Black,
                            letterSpacing = 0.8.sp,
                            color = Limone,
                        )
                        Text(
                            text = UiStrings.t(lang, "weather_title"),
                            fontFamily = YammDisplay,
                            fontSize = 21.sp,
                            lineHeight = 23.sp,
                            fontWeight = FontWeight.Black,
                            color = PaperHi,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(btnShape)
                            .background(if (vm.weatherLoading) Limone else PaperHi)
                            .border(1.5.dp, Ink, btnShape)
                            .clickable(enabled = !vm.weatherLoading) {
                                vm.loadWeather(force = true)
                                satRefreshKey += 1
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Outlined.Refresh,
                            contentDescription = UiStrings.t(lang, "refresh"),
                            tint = Vermiglio,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 28.dp),
        ) {
            if (measured != null) {
                item(key = "measured") {
                    Text(
                        text = UiStrings.t(lang, "weather_detected", "t" to measured) + " · Open-Meteo & EUMETSAT",
                        fontFamily = YammHand,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = Foglia,
                    )
                }
            }

            // 4 schede riepilogative immediate
            if (spots.isNotEmpty()) {
                item(key = "summary") {
                    WeatherSummaryGrid(spots = spots, lang = lang)
                }
            }

            // Card Satellite EUMETSAT live con time-lapse
            item(key = "satellite") {
                val activeFrame = frames.getOrNull(frameIndex.coerceIn(0, (frames.size - 1).coerceAtLeast(0)))
                SatelliteCard(
                    lang = lang,
                    layer = satLayer,
                    scope = satScope,
                    playing = satPlaying,
                    frames = frames,
                    activeIndex = frameIndex,
                    activeFrame = activeFrame,
                    onLayer = {
                        satPlaying = false
                        satLayer = it
                    },
                    onScope = {
                        satPlaying = false
                        satScope = it
                    },
                    onTogglePlay = { satPlaying = !satPlaying },
                    onPickFrame = { idx ->
                        satPlaying = false
                        frameIndex = idx
                    },
                )
            }

            // Filtri zona per il bollettino paese per paese
            item(key = "zone_filter") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                ) {
                    val zones = listOf(
                        "tutti" to UiStrings.t(lang, "weather_zone_all"),
                        "penisola" to "Penisola Sorrentina",
                        "costiera" to "Costiera Amalfitana",
                        "dintorni" to UiStrings.t(lang, "weather_zone_other"),
                    )
                    for ((key, label) in zones) {
                        YammChip(
                            text = label,
                            selected = zone == key,
                            onClick = { zone = key },
                            selectedColor = Limone,
                        )
                    }
                }
            }

            when {
                vm.weatherLoading && spots.isEmpty() -> {
                    item(key = "w_loading") {
                        LoadingCard(UiStrings.t(lang, "loading"))
                    }
                }
                vm.weatherError && spots.isEmpty() -> {
                    item(key = "w_error") {
                        ErrorCard(
                            message = UiStrings.t(lang, "weather_error"),
                            retryLabel = UiStrings.t(lang, "retry"),
                            onRetry = { vm.loadWeather(force = true) },
                        )
                    }
                }
                else -> {
                    items(visibleSpots, key = { it.place }) { spot ->
                        WeatherSpotCard(
                            spot = spot,
                            lang = lang,
                            onOpenEvents = { vm.openPlaceFromWeather(spot.place) },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun WeatherSummaryGrid(spots: List<NowWeatherSpot>, lang: String) {
    val minSpot = spots.minByOrNull { it.temp } ?: return
    val maxSpot = spots.maxByOrNull { it.temp } ?: return
    val windSpot = spots.maxByOrNull { maxOf(it.wind, it.gust) } ?: return
    val rainSpots = spots.filter { it.rain > 0 }
    val townCount = spots.sumOf { 1 + it.also.size }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            SummaryBox(
                title = UiStrings.t(lang, "weather_temp"),
                value = "${minSpot.temp}° – ${maxSpot.temp}°",
                sub = "Max ${maxSpot.place}",
                bg = PaperHi,
                valueColor = Ink,
                modifier = Modifier.weight(1f),
            )
            SummaryBox(
                title = UiStrings.t(lang, "weather_rain"),
                value = if (rainSpots.isNotEmpty()) "${rainSpots.size} / ${spots.size}" else UiStrings.t(lang, "weather_dry"),
                sub = if (rainSpots.isNotEmpty()) rainSpots.take(2).joinToString(", ") { it.place } else "0 mm",
                bg = if (rainSpots.isNotEmpty()) Vermiglio.copy(alpha = 0.12f) else PaperHi,
                valueColor = if (rainSpots.isNotEmpty()) Vermiglio else Foglia,
                modifier = Modifier.weight(1f),
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            SummaryBox(
                title = UiStrings.t(lang, "weather_wind"),
                value = "${maxOf(windSpot.wind, windSpot.gust)} km/h",
                sub = "${windSpot.place} · ${WeatherApi.windName(windSpot.windFrom)}",
                bg = PaperHi,
                valueColor = Ink,
                modifier = Modifier.weight(1f),
            )
            SummaryBox(
                title = "LIVE",
                value = "$townCount",
                sub = "Penisola & Costiera",
                bg = Limone.copy(alpha = 0.65f),
                valueColor = Ink,
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun SummaryBox(
    title: String,
    value: String,
    sub: String,
    bg: Color,
    valueColor: Color,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(14.dp)
    Column(
        modifier = modifier
            .hardShadow(radius = 14.dp, offset = 2.dp)
            .clip(shape)
            .background(bg)
            .border(1.5.dp, Ink, shape)
            .padding(10.dp),
    ) {
        Text(
            text = title.uppercase(),
            fontSize = 9.5.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 0.7.sp,
            color = InkFaint,
            maxLines = 1,
        )
        Spacer(Modifier.height(3.dp))
        Text(
            text = value,
            fontFamily = YammDisplay,
            fontSize = 20.sp,
            lineHeight = 22.sp,
            fontWeight = FontWeight.Black,
            color = valueColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            text = sub,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            color = InkSoft,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun SatelliteCard(
    lang: String,
    layer: SatelliteLayer,
    scope: SatelliteScope,
    playing: Boolean,
    frames: List<app.yammit.data.SatelliteFrame>,
    activeIndex: Int,
    activeFrame: app.yammit.data.SatelliteFrame?,
    onLayer: (SatelliteLayer) -> Unit,
    onScope: (SatelliteScope) -> Unit,
    onTogglePlay: () -> Unit,
    onPickFrame: (Int) -> Unit,
) {
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .hardShadow(radius = 18.dp, offset = 3.dp)
            .clip(shape)
            .background(PaperHi)
            .border(1.5.dp, Ink, shape),
    ) {
        // Barra controlli satellite in alto
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Ink)
                .padding(horizontal = 10.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Outlined.SatelliteAlt, contentDescription = null, tint = Limone, modifier = Modifier.size(16.dp))
                SatTabPill(
                    text = UiStrings.t(lang, "weather_sat_hd"),
                    active = layer == SatelliteLayer.GEOCOLOUR,
                    onClick = { onLayer(SatelliteLayer.GEOCOLOUR) },
                )
                SatTabPill(
                    text = UiStrings.t(lang, "weather_sat_ir"),
                    active = layer == SatelliteLayer.INFRARED,
                    onClick = { onLayer(SatelliteLayer.INFRARED) },
                )
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                SatScopePill(
                    text = UiStrings.t(lang, "weather_scope_campania"),
                    active = scope == SatelliteScope.CAMPANIA,
                    onClick = { onScope(SatelliteScope.CAMPANIA) },
                )
                SatScopePill(
                    text = UiStrings.t(lang, "weather_scope_italy"),
                    active = scope == SatelliteScope.ITALY,
                    onClick = { onScope(SatelliteScope.ITALY) },
                )
            }
        }

        // Immagine satellitare EUMETSAT + pin Penisola Sorrentina
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(860f / 600f)
                .background(Color(0xFF0F172A)),
        ) {
            PosterImage(
                url = activeFrame?.imageUrl,
                modifier = Modifier.fillMaxSize(),
                contentDescription = UiStrings.t(lang, "weather_title"),
                contentScale = ContentScale.Crop,
                maxSize = 900,
            )

            // Coordinate proiettate di Sorrento (40.6263, 14.3757) nel BBOX EPSG:4326
            val pinFracX = if (scope == SatelliteScope.CAMPANIA) 0.496f else 0.606f
            val pinFracY = if (scope == SatelliteScope.CAMPANIA) 0.494f else 0.598f
            Box(
                modifier = Modifier
                    .offset(x = maxWidth * pinFracX - 6.dp, y = maxHeight * pinFracY - 6.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(12.dp)
                            .clip(CircleShape)
                            .background(Vermiglio)
                            .border(2.dp, PaperHi, CircleShape),
                    )
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = Ink.copy(alpha = 0.88f),
                        border = BorderStroke(1.dp, Limone),
                    ) {
                        Text(
                            text = "Sorrento",
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Black,
                            color = Limone,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                        )
                    }
                }
            }

            if (activeFrame != null) {
                Surface(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp),
                    shape = RoundedCornerShape(6.dp),
                    color = PaperHi.copy(alpha = 0.94f),
                    border = BorderStroke(1.2.dp, Ink),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Box(Modifier.size(7.dp).clip(CircleShape).background(Vermiglio))
                        Text(
                            text = "EUMETSAT · ${activeFrame.timeLabel}",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Black,
                            color = Ink,
                        )
                    }
                }
            }
        }

        // Controlli time-lapse (Play/Pausa + scatti delle ultime 3 ore)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Paper)
                .padding(horizontal = 10.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                val playShape = RoundedCornerShape(8.dp)
                Row(
                    modifier = Modifier
                        .clip(playShape)
                        .background(Vermiglio)
                        .border(1.4.dp, Ink, playShape)
                        .clickable(onClick = onTogglePlay)
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        imageVector = if (playing) Icons.Outlined.Pause else Icons.Outlined.PlayArrow,
                        contentDescription = null,
                        tint = PaperHi,
                        modifier = Modifier.size(16.dp),
                    )
                    Text(
                        text = UiStrings.t(lang, if (playing) "weather_pause" else "weather_animate"),
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Black,
                        color = PaperHi,
                    )
                }

                Row(
                    modifier = Modifier
                        .weight(1f)
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    frames.forEachIndexed { idx, frame ->
                        val active = idx == activeIndex
                        Surface(
                            modifier = Modifier.clickable { onPickFrame(idx) },
                            shape = RoundedCornerShape(6.dp),
                            color = if (active) Ink else PaperHi,
                            border = BorderStroke(1.dp, Ink.copy(alpha = if (active) 1f else 0.35f)),
                        ) {
                            Text(
                                text = frame.timeLabel,
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (active) Limone else InkSoft,
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SatTabPill(text: String, active: Boolean, onClick: () -> Unit) {
    Surface(
        modifier = Modifier.clickable(onClick = onClick),
        shape = RoundedCornerShape(6.dp),
        color = if (active) Vermiglio else PaperHi.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, if (active) Limone else PaperHi.copy(alpha = 0.3f)),
    ) {
        Text(
            text = text,
            fontSize = 11.sp,
            fontWeight = FontWeight.Black,
            color = PaperHi,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
        )
    }
}

@Composable
private fun SatScopePill(text: String, active: Boolean, onClick: () -> Unit) {
    Surface(
        modifier = Modifier.clickable(onClick = onClick),
        shape = RoundedCornerShape(50),
        color = if (active) Limone else PaperHi.copy(alpha = 0.12f),
        border = BorderStroke(1.dp, if (active) Limone else PaperHi.copy(alpha = 0.3f)),
    ) {
        Text(
            text = text,
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Black,
            color = if (active) Ink else PaperHi,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}

@Composable
private fun WeatherSpotCard(
    spot: NowWeatherSpot,
    lang: String,
    onOpenEvents: () -> Unit,
) {
    val raining = spot.rain > 0
    val gusty = spot.gust >= WeatherApi.GUSTY_KMH
    val shape = RoundedCornerShape(18.dp)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .hardShadow(radius = 18.dp, offset = 3.dp, color = if (raining) Vermiglio else Ink)
            .clip(shape)
            .background(PaperHi)
            .border(1.5.dp, if (raining) Vermiglio else Ink, shape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.Top,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = spot.place,
                    fontFamily = YammDisplay,
                    fontSize = 20.sp,
                    lineHeight = 22.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                )
                if (spot.also.isNotEmpty()) {
                    Text(
                        text = spot.also.joinToString(" · "),
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkSoft,
                    )
                }
                Spacer(Modifier.height(4.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                    Icon(
                        imageVector = when {
                            raining || WeatherApi.isRainCode(spot.code) -> Icons.Outlined.WaterDrop
                            spot.code == 0 -> Icons.Outlined.WbSunny
                            else -> Icons.Outlined.Cloud
                        },
                        contentDescription = null,
                        tint = if (raining) Vermiglio else Foglia,
                        modifier = Modifier.size(17.dp),
                    )
                    Text(
                        text = WeatherApi.skyLabel(spot.code, lang),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Ink,
                    )
                }
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = "${spot.temp}°",
                    fontFamily = YammDisplay,
                    fontSize = 36.sp,
                    lineHeight = 36.sp,
                    fontWeight = FontWeight.Black,
                    color = Ink,
                )
                Text(
                    text = UiStrings.t(lang, "weather_feels", "t" to spot.feels.toString()),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkSoft,
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            TelemetryMini(
                icon = Icons.Outlined.Air,
                label = UiStrings.t(lang, "weather_wind"),
                value = "${spot.wind} km/h",
                sub = WeatherApi.windName(spot.windFrom),
                alert = false,
                modifier = Modifier.weight(1f),
            )
            TelemetryMini(
                icon = Icons.Outlined.Thermostat,
                label = UiStrings.t(lang, "weather_humidity"),
                value = "${spot.humidity}%",
                sub = if (spot.gust > spot.wind) "raff. ${spot.gust}" else "stabile",
                alert = false,
                modifier = Modifier.weight(1f),
            )
            TelemetryMini(
                icon = Icons.Outlined.WaterDrop,
                label = UiStrings.t(lang, "weather_rain"),
                value = if (raining) "${spot.rain} mm" else UiStrings.t(lang, "weather_dry"),
                sub = if (raining) "15 min" else "ora",
                alert = raining,
                modifier = Modifier.weight(1f),
            )
        }

        if (gusty) {
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = Vermiglio.copy(alpha = 0.12f),
                border = BorderStroke(1.dp, Vermiglio.copy(alpha = 0.5f)),
            ) {
                Text(
                    text = UiStrings.t(lang, "weather_gust_alert", "g" to spot.gust.toString()),
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = Vermiglio,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 9.dp, vertical = 5.dp),
                )
            }
        }

        Row(
            modifier = Modifier
                .clip(RoundedCornerShape(8.dp))
                .clickable(onClick = onOpenEvents)
                .padding(vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = UiStrings.t(lang, "weather_events_in", "place" to spot.place),
                fontSize = 12.5.sp,
                fontWeight = FontWeight.Black,
                color = Vermiglio,
            )
            Icon(
                Icons.AutoMirrored.Outlined.ArrowForward,
                contentDescription = null,
                tint = Vermiglio,
                modifier = Modifier.size(14.dp),
            )
        }
    }
}

@Composable
private fun TelemetryMini(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    value: String,
    sub: String,
    alert: Boolean,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(if (alert) Vermiglio.copy(alpha = 0.10f) else Paper)
            .padding(horizontal = 8.dp, vertical = 6.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
            Icon(icon, contentDescription = null, tint = if (alert) Vermiglio else Foglia, modifier = Modifier.size(12.dp))
            Text(
                text = label.uppercase(),
                fontSize = 8.5.sp,
                fontWeight = FontWeight.Black,
                color = InkFaint,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Text(
            text = value,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.Black,
            color = if (alert) Vermiglio else Ink,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            text = sub,
            fontSize = 10.sp,
            fontWeight = FontWeight.SemiBold,
            color = InkSoft,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
