package app.yammit.ui

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.data.PublicApi
import app.yammit.data.UiStrings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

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
fun PosterImage(
    url: String?,
    modifier: Modifier = Modifier,
    contentDescription: String? = null,
    contentScale: ContentScale = ContentScale.Crop,
    maxSize: Int = 480,
) {
    var image by remember(url, maxSize) {
        mutableStateOf(if (url.isNullOrBlank()) null else PosterLoader.cached(url, maxSize))
    }
    LaunchedEffect(url, maxSize) {
        if (url.isNullOrBlank()) {
            image = null
            return@LaunchedEffect
        }
        image = PosterLoader.cached(url, maxSize)
        if (image == null) image = PosterLoader.load(url, maxSize)
    }
    val current = image
    if (current != null) {
        Image(
            bitmap = current,
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier,
        )
    } else {
        Box(
            modifier = modifier.background(Paper2),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                Icons.Outlined.Image,
                contentDescription = null,
                tint = InkFaint.copy(alpha = 0.55f),
                modifier = Modifier.size(28.dp),
            )
        }
    }
}

@Composable
fun YammChip(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val shape = RoundedCornerShape(4.dp)
    Surface(
        modifier = modifier.clickable(enabled = enabled, onClick = onClick),
        shape = shape,
        color = if (selected) Limone else PaperHi,
        border = BorderStroke(
            1.5.dp,
            if (selected) Ink else Ink.copy(alpha = if (enabled) 0.28f else 0.12f),
        ),
    ) {
        Text(
            text = text,
            fontSize = 12.sp,
            fontWeight = FontWeight.ExtraBold,
            color = if (!enabled) InkFaint.copy(alpha = 0.6f) else if (selected) Ink else InkSoft,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
        )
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
    ) {
        Text(
            text = text,
            color = foreground,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 0.4.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
        )
    }
}

@Composable
fun FieldLabel(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text.uppercase(),
        fontSize = 11.sp,
        fontWeight = FontWeight.ExtraBold,
        letterSpacing = 0.6.sp,
        color = InkFaint,
        modifier = modifier,
    )
}

@Composable
fun ActionCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = PaperHi,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.2.dp, Ink.copy(alpha = 0.15f)),
    ) {
        Column(Modifier.padding(14.dp), content = content)
    }
}

@Composable
fun LoadingCard(text: String) {
    ActionCard {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = Vermiglio)
            Text(text, color = InkSoft, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
fun ErrorCard(message: String, retryLabel: String, onRetry: () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.errorContainer,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.25f)),
    ) {
        Column(Modifier.padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    Icons.Outlined.ErrorOutline,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onErrorContainer,
                    modifier = Modifier.size(20.dp),
                )
                Text(
                    text = message,
                    color = MaterialTheme.colorScheme.onErrorContainer,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.weight(1f),
                )
            }
            TextButton(onClick = onRetry, modifier = Modifier.align(Alignment.End)) {
                Text(retryLabel, color = Vermiglio, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun EmptyState(title: String, hint: String? = null, modifier: Modifier = Modifier) {
    ActionCard(modifier) {
        Text(title, style = MaterialTheme.typography.titleMedium, color = Ink)
        if (!hint.isNullOrBlank()) {
            Spacer(Modifier.height(4.dp))
            Text(hint, color = InkSoft, style = MaterialTheme.typography.bodyMedium)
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
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = Limone.copy(alpha = 0.35f),
        shape = RoundedCornerShape(8.dp),
        border = BorderStroke(1.dp, Ink.copy(alpha = 0.18f)),
    ) {
        Row(
            modifier = Modifier.padding(start = 12.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = text,
                fontSize = 12.sp,
                color = Ink,
                modifier = Modifier.weight(1f),
            )
            TextButton(onClick = onAction) {
                Text(actionLabel, color = Vermiglio, fontWeight = FontWeight.Bold)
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
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        TextButton(onClick = onPrev, enabled = page > 0) {
            Text(
                UiStrings.t(lang, "prev_page"),
                color = if (page > 0) Vermiglio else InkFaint.copy(alpha = 0.5f),
                fontWeight = FontWeight.Bold,
            )
        }
        Text(
            UiStrings.t(lang, "page_of", "x" to (page + 1).toString(), "y" to pageCount.toString()),
            fontSize = 12.sp,
            color = InkSoft,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center,
            modifier = Modifier.weight(1f),
        )
        TextButton(onClick = onNext, enabled = page + 1 < pageCount) {
            Text(
                UiStrings.t(lang, "next_page"),
                color = if (page + 1 < pageCount) Vermiglio else InkFaint.copy(alpha = 0.5f),
                fontWeight = FontWeight.Bold,
            )
        }
    }
}
