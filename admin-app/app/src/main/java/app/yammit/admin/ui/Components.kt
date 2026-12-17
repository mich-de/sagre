package app.yammit.admin.ui

import android.graphics.BitmapFactory
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.NoticeData
import app.yammit.admin.data.AdminApi
import app.yammit.admin.data.CommitInfo
import app.yammit.admin.data.decodeBase64Image
import app.yammit.admin.data.posterDisplayUrl

@Composable
fun NoticeBox(notice: NoticeData, modifier: Modifier = Modifier) {
    val bg = when (notice.kind) {
        "error" -> MaterialTheme.colorScheme.errorContainer
        "ok" -> Color(0xFFE3F2E8)
        else -> Paper2
    }
    val fg = when (notice.kind) {
        "error" -> MaterialTheme.colorScheme.onErrorContainer
        "ok" -> Color(0xFF1E5B3A)
        else -> Ink
    }
    val icon = when (notice.kind) {
        "error" -> Icons.Outlined.ErrorOutline
        "ok" -> Icons.Outlined.CheckCircle
        else -> Icons.Outlined.WarningAmber
    }
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = bg,
        shape = RoundedCornerShape(8.dp),
        border = BorderStroke(1.dp, fg.copy(alpha = 0.25f)),
    ) {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(18.dp))
                Text(
                    text = notice.text,
                    color = fg,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.weight(1f),
                )
            }
            notice.commit?.let { commit ->
                Spacer(Modifier.height(6.dp))
                CommitLine(commit)
            }
        }
    }
}

@Composable
fun CommitLine(commit: CommitInfo) {
    val uriHandler = LocalUriHandler.current
    val text = when {
        commit.local -> "Salvato sui file locali di sviluppo" +
            (commit.files?.takeIf { it.isNotEmpty() }?.let { " (${it.joinToString(", ")})" } ?: "") + "."
        commit.commitUrl != null -> "Commit ${(commit.commitSha ?: "").take(7)} su ${commit.branch ?: "main"}."
        else -> "Salvato."
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(
            text = text,
            fontSize = 12.sp,
            color = InkSoft,
            modifier = if (commit.commitUrl != null) {
                Modifier.clickable { uriHandler.openUri(commit.commitUrl) }
            } else {
                Modifier
            },
        )
        if (commit.commitUrl != null) {
            Text(
                " Apri",
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = Vermiglio,
                modifier = Modifier.clickable { uriHandler.openUri(commit.commitUrl) },
            )
        }
    }
}

@Composable
fun LoadingBox(text: String = "Carico…") {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = PaperHi,
        shape = RoundedCornerShape(8.dp),
        border = BorderStroke(1.dp, Ink.copy(alpha = 0.15f)),
    ) {
        Row(
            modifier = Modifier.padding(20.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = Vermiglio)
            Text(text, color = InkSoft, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
fun ScreenTitle(title: String, subtitle: String? = null, modifier: Modifier = Modifier) {
    Column(modifier = modifier.fillMaxWidth()) {
        Text(
            text = title,
            style = MaterialTheme.typography.headlineMedium,
            color = Ink,
        )
        if (!subtitle.isNullOrBlank()) {
            Spacer(Modifier.height(4.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = InkSoft,
            )
        }
    }
}

@Composable
fun PosterPreview(
    base64: String?,
    url: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
) {
    var bitmap by remember(base64, url) { mutableStateOf<ImageBitmap?>(null) }
    var loading by remember(base64, url) { mutableStateOf(false) }
    LaunchedEffect(base64, url) {
        if (!base64.isNullOrBlank()) {
            bitmap = decodeBase64Image(base64)?.asImageBitmap()
            return@LaunchedEffect
        }
        if (url.isNullOrBlank()) {
            bitmap = null
            return@LaunchedEffect
        }
        loading = true
        bitmap = try {
            val bytes = AdminApi.fetchBytes(posterDisplayUrl(url))
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
        } catch (_: Exception) {
            null
        }
        loading = false
    }
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(4.dp))
            .background(Paper2)
            .border(1.dp, Ink.copy(alpha = 0.2f), RoundedCornerShape(4.dp)),
        contentAlignment = Alignment.Center,
    ) {
        val image = bitmap
        if (image != null) {
            Image(
                bitmap = image,
                contentDescription = "Locandina",
                contentScale = contentScale,
                modifier = Modifier.matchParentSize(),
            )
        } else if (loading) {
            CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = InkFaint)
        } else {
            Icon(
                Icons.Outlined.Image,
                contentDescription = null,
                tint = InkFaint,
                modifier = Modifier.size(28.dp),
            )
        }
    }
}

@Composable
fun Pill(text: String, background: Color = Paper2, foreground: Color = Ink) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(4.dp))
            .background(background)
            .padding(horizontal = 8.dp, vertical = 3.dp),
    ) {
        Text(
            text = text,
            color = foreground,
            fontSize = 11.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 0.4.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun MonoText(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        fontFamily = FontFamily.Monospace,
        fontSize = 13.sp,
        lineHeight = 19.sp,
        color = Ink,
        modifier = modifier,
    )
}
