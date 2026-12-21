package app.yammit.ui

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.data.PublicApi
import app.yammit.data.UiStrings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Ombra piena offset in stile locandina, senza blur. */
fun Modifier.hardShadow(
    radius: Dp = 20.dp,
    offset: Dp = 3.dp,
    color: Color = Ink,
): Modifier = drawBehind {
    drawRoundRect(
        color = color,
        topLeft = Offset(offset.toPx(), offset.toPx()),
        size = Size(size.width, size.height),
        cornerRadius = CornerRadius(radius.toPx(), radius.toPx()),
    )
}

object PosterLoader {
    private val cache = object : LruCache<String, ImageBitmap>(48 * 1024 * 1024) {
        override fun sizeOf(key: String, value: ImageBitmap): Int = value.width * value.height * 4
    }

    fun cached(url: String, maxSize: Int): ImageBitmap? = cache.get("$url#$maxSize")

    suspend fun load(url: String, maxSize: Int): ImageBitmap? {
        cached(url, maxSize)?.let { return it }
        return try {
            val bytes = PublicApi.fetchBytes(url)
            val decoded = withContext(Dispatchers.IO) {
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                var sample = 1
                while (sample * 2 <= 16 &&
                    (bounds.outWidth / sample > maxSize * 2 || bounds.outHeight / sample > maxSize * 2)
                ) {
                    sample *= 2
                }
                val opts = BitmapFactory.Options().apply { inSampleSize = sample }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
            }
            val image = decoded?.asImageBitmap()
            if (image != null) cache.put("$url#$maxSize", image)
            image
        } catch (_: Exception) {
            null
        }
    }
}

@Composable
private fun PosterPlaceholder(modifier: Modifier) {
    Box(
        modifier = modifier.background(Paper2),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(Modifier.matchParentSize()) {
            val step = 20.dp.toPx()
            val stroke = 7.dp.toPx()
            var x = -size.height
            while (x < size.width + size.height) {
                drawLine(
                    color = Paper3,
                    start = Offset(x, size.height),
                    end = Offset(x + size.height, 0f),
                    strokeWidth = stroke,
                )
                x += step
            }
        }
        Box(
            modifier = Modifier
                .size(46.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(PaperHi)
                .border(1.5.dp, Ink.copy(alpha = 0.35f), RoundedCornerShape(14.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                Icons.Outlined.Image,
                contentDescription = null,
                tint = InkSoft.copy(alpha = 0.7f),
                modifier = Modifier.size(24.dp),
            )
        }
    }
}

@Composable
fun PosterImage(
    url: String?,
    modifier: Modifier = Modifier,
    contentDescription: String? = null,
    contentScale: ContentScale = ContentScale.Crop,
    maxSize: Int = 480,
    fallback: (@Composable () -> Unit)? = null,
) {
    var image by remember(url, maxSize) {
        mutableStateOf(if (url.isNullOrBlank()) null else PosterLoader.cached(url, maxSize))
    }
    var failed by remember(url, maxSize) {
        mutableStateOf(url.isNullOrBlank())
    }
    LaunchedEffect(url, maxSize) {
        if (url.isNullOrBlank()) {
            image = null
            failed = true
            return@LaunchedEffect
        }
        val cached = PosterLoader.cached(url, maxSize)
        if (cached != null) {
            image = cached
            failed = false
        } else {
            failed = false
            val loaded = PosterLoader.load(url, maxSize)
            image = loaded
            failed = loaded == null
        }
    }
    val current = image
    when {
        current != null -> Image(
            bitmap = current,
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier,
        )
        failed && fallback != null -> fallback()
        else -> PosterPlaceholder(modifier)
    }
}

@Composable
fun YammChip(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    dotColor: Color? = null,
    selectedColor: Color = Limone,
    unselectedColor: Color = PaperHi,
    onDark: Boolean = false,
) {
    val shape = RoundedCornerShape(50)
    val background = when {
        selected -> selectedColor
        onDark -> PaperHi
        else -> unselectedColor
    }
    val foreground = when {
        !enabled -> InkFaint.copy(alpha = 0.55f)
        selected -> Ink
        else -> Ink
    }
    val borderColor = when {
        !enabled -> Ink.copy(alpha = 0.2f)
        selected -> Ink
        else -> Ink.copy(alpha = if (onDark) 0.9f else 0.75f)
    }
    Surface(
        modifier = modifier.clickable(enabled = enabled, onClick = onClick),
        shape = shape,
        color = background,
        border = BorderStroke(1.5.dp, borderColor),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (dotColor != null) {
                Box(
                    Modifier
                        .size(9.dp)
                        .clip(RoundedCornerShape(50))
                        .background(dotColor),
                )
            }
            Text(
                text = text,
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold,
                color = foreground,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
fun Pill(
    text: String,
    background: Color = Paper2,
    foreground: Color = Ink,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(3.dp),
        color = background,
        border = BorderStroke(1.dp, Ink.copy(alpha = 0.35f)),
    ) {
        Text(
            text = text,
            color = foreground,
            fontSize = 10.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 0.4.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
        )
    }
}

@Composable
fun FieldLabel(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text.uppercase(),
        fontSize = 11.sp,
        fontWeight = FontWeight.Black,
        letterSpacing = 0.9.sp,
        color = InkFaint,
        modifier = modifier,
    )
}

@Composable
fun SectionTitle(
    title: String,
    modifier: Modifier = Modifier,
    badge: String? = null,
    accent: Color = Limone,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            Modifier
                .width(7.dp)
                .height(22.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(accent)
                .border(1.2.dp, Ink, RoundedCornerShape(4.dp)),
        )
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = Ink,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        if (badge != null) {
            Pill(text = badge, background = Ink, foreground = accent)
        }
        if (actionLabel != null && onAction != null) {
            Text(
                text = actionLabel,
                fontSize = 12.sp,
                fontWeight = FontWeight.Black,
                color = Vermiglio,
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .clickable(onClick = onAction)
                    .padding(horizontal = 8.dp, vertical = 6.dp),
            )
        }
    }
}

@Composable
fun ActionCard(
    modifier: Modifier = Modifier,
    background: Color = PaperHi,
    borderColor: Color = Ink,
    radius: Dp = 20.dp,
    contentPadding: Dp = 16.dp,
    shadow: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    val shape = RoundedCornerShape(radius)
    var box = modifier.fillMaxWidth()
    if (shadow) box = box.hardShadow(radius = radius, offset = 3.dp)
    Column(
        modifier = box
            .clip(shape)
            .background(background)
            .border(1.5.dp, borderColor, shape)
            .padding(contentPadding),
        content = content,
    )
}

@Composable
fun LoadingCard(text: String, modifier: Modifier = Modifier) {
    ActionCard(modifier = modifier) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 3.dp, color = Ink)
            Column {
                Text(text, color = Ink, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
                Box(
                    Modifier
                        .padding(top = 8.dp)
                        .fillMaxWidth(0.7f)
                        .height(8.dp)
                        .clip(RoundedCornerShape(50))
                        .background(Paper2),
                )
            }
        }
    }
}

@Composable
fun ErrorCard(
    message: String,
    retryLabel: String,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    ActionCard(modifier = modifier, background = MaterialTheme.colorScheme.errorContainer, borderColor = Ink) {
        Row(
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(
                Icons.Outlined.ErrorOutline,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onErrorContainer,
                modifier = Modifier.size(22.dp),
            )
            Text(
                text = message,
                color = MaterialTheme.colorScheme.onErrorContainer,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.weight(1f),
            )
        }
        TextButton(
            onClick = onRetry,
            modifier = Modifier.align(Alignment.End),
        ) {
            Text(retryLabel, color = Ink, fontWeight = FontWeight.Black)
        }
    }
}

@Composable
fun EmptyState(
    title: String,
    hint: String? = null,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    ActionCard(modifier, background = Limone) {
        Text(title, style = MaterialTheme.typography.titleLarge, color = Ink)
        if (!hint.isNullOrBlank()) {
            Spacer(Modifier.height(6.dp))
            Text(hint, color = InkSoft, style = MaterialTheme.typography.bodyMedium, lineHeight = 20.sp)
        }
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.height(12.dp))
            Surface(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .clickable(onClick = onAction),
                shape = RoundedCornerShape(50),
                color = Ink,
            ) {
                Text(
                    text = actionLabel,
                    color = Limone,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Black,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                )
            }
        }
    }
}

@Composable
fun NoticeBanner(
    text: String,
    actionLabel: String,
    onAction: () -> Unit,
    modifier: Modifier = Modifier,
) {
    ActionCard(
        modifier = modifier,
        background = Limone,
        radius = 16.dp,
        contentPadding = 10.dp,
        shadow = false,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = text,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = Ink,
                modifier = Modifier.weight(1f),
            )
            Surface(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .clickable(onClick = onAction),
                shape = RoundedCornerShape(50),
                color = Ink,
            ) {
                Text(
                    text = actionLabel,
                    color = Limone,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Black,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                )
            }
        }
    }
}

@Composable
fun PageControls(
    page: Int,
    pageCount: Int,
    lang: String,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(20.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow(radius = 20.dp, offset = 3.dp)
            .clip(shape)
            .background(Ink)
            .border(1.5.dp, Ink, shape)
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        val prevEnabled = page > 0
        val nextEnabled = page + 1 < pageCount
        Surface(
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .clickable(enabled = prevEnabled, onClick = onPrev),
            shape = RoundedCornerShape(50),
            color = if (prevEnabled) PaperHi else InkSoft,
        ) {
            Text(
                text = UiStrings.t(lang, "prev_page"),
                color = if (prevEnabled) Ink else PaperHi.copy(alpha = 0.45f),
                fontSize = 12.sp,
                fontWeight = FontWeight.Black,
                maxLines = 1,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
            )
        }
        Text(
            text = UiStrings.t(lang, "page_of", "x" to (page + 1).toString(), "y" to pageCount.toString()),
            fontSize = 12.sp,
            color = PaperHi,
            fontWeight = FontWeight.ExtraBold,
            textAlign = TextAlign.Center,
            maxLines = 1,
            modifier = Modifier.weight(1f),
        )
        Surface(
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .clickable(enabled = nextEnabled, onClick = onNext),
            shape = RoundedCornerShape(50),
            color = if (nextEnabled) Limone else InkSoft,
        ) {
            Text(
                text = UiStrings.t(lang, "next_page"),
                color = if (nextEnabled) Ink else PaperHi.copy(alpha = 0.45f),
                fontSize = 12.sp,
                fontWeight = FontWeight.Black,
                maxLines = 1,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
            )
        }
    }
}
