package app.yammit.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.R
import kotlin.math.sin

/** Il Banditore: megafono rosso da manifesto, sorgente web/public/brand/yammit-banditore.svg. */
@Composable
fun BanditoreMark(
    modifier: Modifier = Modifier,
    contentDescription: String? = "YammIT! — il Banditore",
) {
    Image(
        painter = painterResource(R.drawable.ic_banditore),
        contentDescription = contentDescription,
        contentScale = ContentScale.Fit,
        modifier = modifier,
    )
}

/** Wordmark del sito: Yamm in inchiostro (o carta su fondo scuro), IT! in vermiglio (o limone). */
@Composable
fun YammWordmark(
    modifier: Modifier = Modifier,
    light: Boolean = false,
    fontSize: TextUnit = 24.sp,
) {
    val first = if (light) PaperHi else Ink
    val second = if (light) Limone else Vermiglio
    androidx.compose.material3.Text(
        text = buildAnnotatedString {
            withStyle(SpanStyle(color = first)) { append("Yamm") }
            withStyle(SpanStyle(color = second)) { append("IT!") }
        },
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        fontSize = fontSize,
        lineHeight = fontSize,
        letterSpacing = (-0.5).sp,
        maxLines = 1,
        modifier = modifier,
    )
}

/** Striscia da manifesto: rosso, inchiostro, limone, come `.tile-strip` del sito. */
@Composable
fun TileStrip(
    modifier: Modifier = Modifier,
    height: Dp = 7.dp,
) {
    Canvas(modifier = modifier.height(height)) {
        val segment = 28.dp.toPx()
        val colors = listOf(Vermiglio, Ink, Limone)
        var x = 0f
        var i = 0
        while (x < size.width) {
            drawRect(
                color = colors[i % 3],
                topLeft = Offset(x, 0f),
                size = Size(minOf(segment, size.width - x), size.height),
            )
            x += segment
            i += 1
        }
    }
}

/** Skyline, luminarie e limoni della penisola dietro la mast, come `MastScene` del sito. */
fun Modifier.mastScene(): Modifier = drawBehind {
    val w = size.width
    val h = size.height

    // Collina e case della penisola, in basso a destra.
    val hill = Path().apply {
        moveTo(0f, h)
        lineTo(0f, h * 0.82f)
        quadraticBezierTo(w * 0.16f, h * 0.60f, w * 0.34f, h * 0.78f)
        quadraticBezierTo(w * 0.58f, h * 0.66f, w, h * 0.80f)
        lineTo(w, h)
        close()
    }
    drawPath(hill, Ink.copy(alpha = 0.16f))

    val silhouette = Ink.copy(alpha = 0.24f)
    fun house(left: Float, top: Float, width: Float, roof: Float? = null) {
        val x = w * left
        val y = h * top
        val bw = w * width
        drawRect(silhouette, Offset(x, y), Size(bw, h - y))
        if (roof != null) {
            val peakX = x + bw * 0.5f
            val peakY = h * roof
            drawLine(silhouette, Offset(x - bw * 0.08f, y), Offset(peakX, peakY), strokeWidth = bw * 0.18f)
            drawLine(silhouette, Offset(peakX, peakY), Offset(x + bw * 1.08f, y), strokeWidth = bw * 0.18f)
        }
    }
    house(0.52f, 0.70f, 0.045f)
    house(0.585f, 0.56f, 0.052f, roof = 0.40f)
    house(0.66f, 0.74f, 0.058f)
    house(0.735f, 0.48f, 0.028f, roof = 0.30f)
    house(0.785f, 0.66f, 0.064f)
    house(0.865f, 0.59f, 0.048f, roof = 0.44f)
    house(0.93f, 0.72f, 0.07f)

    // Filo delle luminarie.
    val string = Path().apply {
        moveTo(w * 0.40f, h * 0.20f)
        quadraticBezierTo(w * 0.68f, h * 0.50f, w * 1.02f, h * 0.14f)
    }
    drawPath(string, Paper.copy(alpha = 0.55f), style = Stroke(width = 1.6.dp.toPx()))
    val lightColors = listOf(Limone, Paper, Ink)
    for (i in 0 until 10) {
        val t = (i + 0.5f) / 10f
        val x = w * (0.40f + t * 0.62f)
        val y = h * (0.20f + 2f * t * (1f - t) * 0.30f + sin(t * 3.14f * 2f) * 0.04f + 0.035f)
        drawCircle(lightColors[i % 3].copy(alpha = 0.92f), radius = 3.2.dp.toPx(), center = Offset(x, y))
    }

    // Limoni in basso a destra.
    drawOval(
        color = Limone,
        topLeft = Offset(w * 0.93f, h * 0.68f),
        size = Size(15.dp.toPx(), 10.dp.toPx()),
    )
    drawOval(
        color = Foglia,
        topLeft = Offset(w * 0.945f, h * 0.63f),
        size = Size(11.dp.toPx(), 5.dp.toPx()),
    )
    drawOval(
        color = Limone,
        topLeft = Offset(w * 0.86f, h * 0.78f),
        size = Size(11.dp.toPx(), 8.dp.toPx()),
    )
}
