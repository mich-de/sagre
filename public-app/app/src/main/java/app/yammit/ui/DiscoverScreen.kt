package app.yammit.ui

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.EmojiEvents
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.PublicViewModel
import app.yammit.data.Categorize
import app.yammit.data.Event
import app.yammit.data.EventDates
import app.yammit.data.EventLinks
import app.yammit.data.UiStrings
import kotlinx.coroutines.launch
import kotlin.random.Random

@Composable
fun DiscoverScreen(vm: PublicViewModel, onClose: () -> Unit) {
    val lang = vm.lang
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val haptic = LocalHapticFeedback.current
    var round by remember { mutableIntStateOf(0) }
    val seed = vm.discoverSeed * 131 + round * 17
    val deck = remember(vm.events, seed) {
        vm.visibleEvents
            .sortedBy { EventDates.startInstant(it) }
            .take(40)
            .shuffled(Random(seed.toLong()))
    }
    var index by remember(seed) { mutableIntStateOf(0) }
    var sessionLiked by remember(seed) { mutableIntStateOf(0) }
    val current = deck.getOrNull(index)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Ink)
                .statusBarsPadding(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 14.dp, end = 14.dp, top = 10.dp, bottom = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Surface(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .clickable(onClick = onClose),
                    shape = RoundedCornerShape(8.dp),
                    color = PaperHi,
                    border = BorderStroke(1.5.dp, Ink),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            Icons.Outlined.Close,
                            contentDescription = UiStrings.t(lang, "close"),
                            tint = Vermiglio,
                            modifier = Modifier.size(22.dp),
                        )
                    }
                }
                Column(Modifier.weight(1f)) {
                    Text(
                        text = UiStrings.t(lang, "discover_cta_title"),
                        style = MaterialTheme.typography.titleLarge,
                        color = PaperHi,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = UiStrings.t(lang, "swipe_hint"),
                        fontFamily = YammHand,
                        fontSize = 15.sp,
                        lineHeight = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = Limone,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (current != null) {
                    Pill(
                        text = "${index + 1}/${deck.size}",
                        background = Limone,
                        foreground = Ink,
                    )
                }
            }
            LinearProgressIndicator(
                progress = { if (deck.isEmpty()) 0f else (index.toFloat() / deck.size).coerceIn(0f, 1f) },
                modifier = Modifier.fillMaxWidth().height(5.dp),
                color = Vermiglio,
                trackColor = PaperHi.copy(alpha = 0.18f),
            )
            TileStrip(modifier = Modifier.fillMaxWidth(), height = 6.dp)
        }

        if (current == null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(18.dp),
                contentAlignment = Alignment.Center,
            ) {
                if (deck.isEmpty()) {
                    EmptyState(
                        title = UiStrings.t(lang, "no_events"),
                        hint = UiStrings.t(lang, "swipe_hint"),
                        actionLabel = UiStrings.t(lang, "close"),
                        onAction = onClose,
                    )
                } else {
                    ActionCard(
                        background = Limone,
                        radius = 26.dp,
                        contentPadding = 22.dp,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(64.dp)
                                .clip(CircleShape)
                                .background(Ink),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                Icons.Outlined.EmojiEvents,
                                contentDescription = null,
                                tint = Limone,
                                modifier = Modifier.size(34.dp),
                            )
                        }
                        Spacer(Modifier.height(14.dp))
                        Text(
                            text = UiStrings.t(lang, "deck_done_title"),
                            style = MaterialTheme.typography.headlineMedium,
                            color = Ink,
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = UiStrings.t(lang, "deck_done_text", "n" to sessionLiked.toString()),
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkSoft,
                            lineHeight = 20.sp,
                        )
                        Spacer(Modifier.height(16.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(50))
                                    .clickable {
                                        round += 1
                                    },
                                shape = RoundedCornerShape(50),
                                color = Ink,
                            ) {
                                Text(
                                    text = UiStrings.t(lang, "deck_restart"),
                                    color = Limone,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Black,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(vertical = 12.dp),
                                )
                            }
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(50))
                                    .clickable(onClick = onClose),
                                shape = RoundedCornerShape(50),
                                color = PaperHi,
                                border = BorderStroke(1.5.dp, Ink),
                            ) {
                                Text(
                                    text = UiStrings.t(lang, "close"),
                                    color = Ink,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Black,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(vertical = 12.dp),
                                )
                            }
                        }
                    }
                }
            }
        } else {
            val shape = RoundedCornerShape(26.dp)
            val threshold = with(LocalDensity.current) { 92.dp.toPx() }
            var dragX by remember(current.key) { mutableFloatStateOf(0f) }

            fun advance(liked: Boolean) {
                if (liked) {
                    if (current.key !in vm.favorites) vm.toggleFavorite(current)
                    sessionLiked += 1
                }
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                index += 1
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(start = 16.dp, end = 20.dp, top = 12.dp, bottom = 8.dp),
            ) {
                if (index + 1 < deck.size) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(start = 8.dp, end = 4.dp, top = 14.dp)
                            .graphicsLayer {
                                scaleX = 0.94f
                                scaleY = 0.94f
                            }
                            .clip(RoundedCornerShape(24.dp))
                            .background(Paper3)
                            .border(1.5.dp, Ink, RoundedCornerShape(24.dp)),
                    )
                }
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .hardShadow(radius = 26.dp, offset = 4.dp)
                        .graphicsLayer {
                            translationX = dragX
                            rotationZ = dragX / 42f
                        }
                        .pointerInput(current.key) {
                            detectDragGestures(
                                onDrag = { change, dragAmount ->
                                    change.consume()
                                    dragX += dragAmount.x
                                },
                                onDragEnd = {
                                    when {
                                        dragX > threshold -> advance(true)
                                        dragX < -threshold -> advance(false)
                                        else -> scope.launch {
                                            val from = dragX
                                            animate(from, 0f, animationSpec = tween(180)) { value, _ ->
                                                dragX = value
                                            }
                                        }
                                    }
                                },
                                onDragCancel = {
                                    scope.launch {
                                        val from = dragX
                                        animate(from, 0f, animationSpec = tween(180)) { value, _ ->
                                            dragX = value
                                        }
                                    }
                                },
                            )
                        }
                        .clip(shape)
                        .background(Ink)
                        .border(2.dp, Ink, shape),
                ) {
                    val swipePoster = EventLinks.posterUrl(current.photoUrl)
                    if (swipePoster != null) {
                        PosterImage(
                            url = swipePoster,
                            modifier = Modifier.fillMaxSize(),
                            contentDescription = current.title,
                            contentScale = ContentScale.Crop,
                            maxSize = 1080,
                            fallback = { StandardPoster(current, vm.displayEvent(current), lang, Modifier.fillMaxSize()) },
                        )
                    } else {
                        StandardPoster(current, vm.displayEvent(current), lang, Modifier.fillMaxSize())
                    }
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    0f to Ink.copy(alpha = 0.18f),
                                    0.38f to Color.Transparent,
                                    0.62f to Ink.copy(alpha = 0.78f),
                                    1f to Ink,
                                ),
                            ),
                    )
                    val category = Categorize.of(current.title, current.description)
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                CategoryPill(category, lang)
                                EventStatusPill(current, lang)
                            }
                            Spacer(Modifier.weight(1f))
                            Surface(
                                modifier = Modifier.graphicsLayer { rotationZ = 5f },
                                shape = RoundedCornerShape(8.dp),
                                color = Limone,
                                border = BorderStroke(1.5.dp, Ink),
                            ) {
                                Text(
                                    text = "YammIT!",
                                    color = Ink,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Black,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                                )
                            }
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                            Text(
                                text = vm.titleOf(current),
                                fontFamily = YammDisplay,
                                fontSize = 25.sp,
                                lineHeight = 27.sp,
                                fontWeight = FontWeight.Black,
                                color = PaperHi,
                                maxLines = 3,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    Icons.Outlined.CalendarMonth,
                                    contentDescription = null,
                                    tint = Limone,
                                    modifier = Modifier.size(16.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = EventDates.fullRange(current, lang),
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = PaperHi,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            val location = vm.locationOf(current)
                            if (location.isNotBlank()) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        Icons.Outlined.Place,
                                        contentDescription = null,
                                        tint = Limone,
                                        modifier = Modifier.size(16.dp),
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Text(
                                        text = location,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = PaperHi.copy(alpha = 0.92f),
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                    val likeAlpha = (dragX / threshold).coerceIn(0f, 1f)
                    val skipAlpha = (-dragX / threshold).coerceIn(0f, 1f)
                    if (likeAlpha > 0.05f) {
                        Surface(
                            modifier = Modifier
                                .align(Alignment.TopStart)
                                .padding(start = 16.dp, top = 128.dp)
                                .graphicsLayer {
                                    rotationZ = -10f
                                    alpha = likeAlpha
                                },
                            shape = RoundedCornerShape(8.dp),
                            color = Limone,
                            border = BorderStroke(3.dp, Ink),
                        ) {
                            Text(
                                text = UiStrings.t(lang, "swipe_like").uppercase(),
                                color = Ink,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Black,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            )
                        }
                    }
                    if (skipAlpha > 0.05f) {
                        Surface(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(end = 16.dp, top = 128.dp)
                                .graphicsLayer {
                                    rotationZ = 10f
                                    alpha = skipAlpha
                                },
                            shape = RoundedCornerShape(8.dp),
                            color = Vermiglio,
                            border = BorderStroke(3.dp, Ink),
                        ) {
                            Text(
                                text = UiStrings.t(lang, "swipe_skip").uppercase(),
                                color = PaperHi,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Black,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            )
                        }
                    }
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceEvenly,
            ) {
                SwipeAction(
                    icon = Icons.Outlined.Close,
                    label = UiStrings.t(lang, "swipe_skip"),
                    background = PaperHi,
                    tint = Ink,
                    size = 68.dp,
                    onClick = { advance(false) },
                )
                SwipeAction(
                    icon = Icons.Outlined.Share,
                    label = UiStrings.t(lang, "share"),
                    background = Ink,
                    tint = Limone,
                    size = 54.dp,
                    onClick = {
                        scope.launch {
                            shareEvent(context, current, vm.displayEvent(current), lang)
                        }
                    },
                )
                SwipeAction(
                    icon = Icons.Filled.Favorite,
                    label = UiStrings.t(lang, "swipe_like"),
                    background = Vermiglio,
                    tint = PaperHi,
                    size = 68.dp,
                    onClick = { advance(true) },
                )
            }
        }
    }
}

@Composable
private fun SwipeAction(
    icon: ImageVector,
    label: String,
    background: Color,
    tint: Color,
    size: Dp,
    onClick: () -> Unit,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Surface(
            modifier = Modifier
                .size(size)
                .clip(CircleShape)
                .clickable(onClick = onClick),
            shape = CircleShape,
            color = background,
            border = BorderStroke(1.8.dp, Ink),
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    icon,
                    contentDescription = label,
                    tint = tint,
                    modifier = Modifier.size(size * 0.4f),
                )
            }
        }
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = FontWeight.Black,
            color = Ink,
        )
    }
}
