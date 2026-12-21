package app.yammit.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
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
import app.yammit.data.WeatherApi
import kotlin.math.PI
import kotlin.math.cos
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

/** Cappuccio natalizio leggero posato sull'angolo del marchio Banditore (fino al 6 gen 2027). */
@Composable
fun SantaHatBadge(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val cap = Path().apply {
            moveTo(w * 0.14f, h * 0.72f)
            cubicTo(w * 0.20f, h * 0.28f, w * 0.48f, h * 0.08f, w * 0.82f, h * 0.26f)
            cubicTo(w * 0.72f, h * 0.36f, w * 0.70f, h * 0.48f, w * 0.76f, h * 0.58f)
            cubicTo(w * 0.56f, h * 0.50f, w * 0.34f, h * 0.58f, w * 0.18f, h * 0.76f)
            close()
        }
        drawPath(cap, Color(0xFFB82418))
        drawPath(cap, Ink, style = Stroke(width = 1.6.dp.toPx(), join = StrokeJoin.Round))
        drawRoundRect(
            color = PaperHi,
            topLeft = Offset(w * 0.08f, h * 0.62f),
            size = Size(w * 0.64f, h * 0.24f),
            cornerRadius = CornerRadius(h * 0.12f, h * 0.12f),
        )
        drawRoundRect(
            color = Ink,
            topLeft = Offset(w * 0.08f, h * 0.62f),
            size = Size(w * 0.64f, h * 0.24f),
            cornerRadius = CornerRadius(h * 0.12f, h * 0.12f),
            style = Stroke(width = 1.5.dp.toPx()),
        )
        drawCircle(PaperHi, radius = w * 0.13f, center = Offset(w * 0.84f, h * 0.38f))
        drawCircle(Ink, radius = w * 0.13f, center = Offset(w * 0.84f, h * 0.38f), style = Stroke(width = 1.5.dp.toPx()))
    }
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

/** Skyline, luminarie e limoni della penisola dietro la mast; fino al 6 gennaio 2027
 *  si anima in veste natalizia (neve, ghirlanda luminosa, albero e Stella Cometa). */
fun Modifier.mastScene(): Modifier = composed {
    val christmas = WeatherApi.isChristmasHeaderActive()
    if (!christmas) {
        return@composed standardMastScene()
    }
    val transition = rememberInfiniteTransition(label = "xmas_mast")
    val snowPhase by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 7500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "snow",
    )
    val twinklePhase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2.0 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2600, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "twinkle",
    )
    christmasMastScene(snowPhase = snowPhase, twinklePhase = twinklePhase)
}

private fun Modifier.christmasMastScene(snowPhase: Float, twinklePhase: Float): Modifier = drawBehind {
    val w = size.width
    val h = size.height

    // Velatura notturna calda in alto per far risaltare luci e fiocchi
    drawRect(
        brush = Brush.verticalGradient(
            0f to Ink.copy(alpha = 0.28f),
            0.55f to Ink.copy(alpha = 0.05f),
            1f to PaperHi.copy(alpha = 0.08f),
        ),
    )

    // Collina e borgo innevati in basso a destra
    val hill = Path().apply {
        moveTo(0f, h)
        lineTo(0f, h * 0.84f)
        quadraticBezierTo(w * 0.24f, h * 0.68f, w * 0.48f, h * 0.82f)
        quadraticBezierTo(w * 0.74f, h * 0.72f, w, h * 0.84f)
        lineTo(w, h)
        close()
    }
    drawPath(hill, Ink.copy(alpha = 0.20f))

    val silhouette = Ink.copy(alpha = 0.30f)
    val snowRoof = PaperHi.copy(alpha = 0.52f)
    fun house(left: Float, top: Float, width: Float, roof: Float? = null) {
        val x = w * left
        val y = h * top
        val bw = w * width
        drawRect(silhouette, Offset(x, y), Size(bw, h - y))
        if (roof != null) {
            val peakX = x + bw * 0.5f
            val peakY = h * roof
            drawLine(snowRoof, Offset(x - bw * 0.08f, y), Offset(peakX, peakY), strokeWidth = 2.2.dp.toPx(), cap = StrokeCap.Round)
            drawLine(snowRoof, Offset(peakX, peakY), Offset(x + bw * 1.08f, y), strokeWidth = 2.2.dp.toPx(), cap = StrokeCap.Round)
        }
    }
    house(0.62f, 0.64f, 0.055f, roof = 0.48f)
    house(0.70f, 0.56f, 0.036f, roof = 0.38f)
    house(0.76f, 0.70f, 0.065f)
    house(0.86f, 0.62f, 0.055f, roof = 0.48f)

    // Finestre accese
    drawRect(Limone.copy(alpha = 0.85f), Offset(w * 0.638f, h * 0.74f), Size(4.dp.toPx(), 6.dp.toPx()))
    drawRect(Limone.copy(alpha = 0.85f), Offset(w * 0.713f, h * 0.66f), Size(4.dp.toPx(), 6.dp.toPx()))

    // Albero di Natale illuminato con stella dorata tra logo e pulsanti
    val treeX = w * 0.56f
    val treeBase = h * 0.94f
    val treeTop = h * 0.30f
    val treeHalf = 14.dp.toPx()
    val pine = Path().apply {
        moveTo(treeX, treeTop)
        lineTo(treeX - treeHalf * 0.68f, h * 0.58f)
        lineTo(treeX + treeHalf * 0.68f, h * 0.58f)
        close()
        moveTo(treeX, h * 0.46f)
        lineTo(treeX - treeHalf * 0.88f, h * 0.76f)
        lineTo(treeX + treeHalf * 0.88f, h * 0.76f)
        close()
        moveTo(treeX, h * 0.62f)
        lineTo(treeX - treeHalf, treeBase)
        lineTo(treeX + treeHalf, treeBase)
        close()
    }
    drawPath(pine, Color(0xFF185A34))
    drawPath(pine, Ink.copy(alpha = 0.65f), style = Stroke(width = 1.dp.toPx(), join = StrokeJoin.Round))
    val starPulse = 0.82f + 0.18f * sin(twinklePhase)
    drawCircle(Limone.copy(alpha = 0.45f * starPulse), radius = 6.dp.toPx(), center = Offset(treeX, treeTop - 2.dp.toPx()))
    drawCircle(Limone, radius = 3.2.dp.toPx(), center = Offset(treeX, treeTop - 2.dp.toPx()))
    drawCircle(PaperHi, radius = 1.8.dp.toPx(), center = Offset(treeX - 4.dp.toPx(), h * 0.66f))
    drawCircle(Limone, radius = 2.dp.toPx(), center = Offset(treeX + 4.dp.toPx(), h * 0.76f))
    drawCircle(Color(0xFFFF7666), radius = 2.dp.toPx(), center = Offset(treeX - 5.dp.toPx(), h * 0.84f))

    // Stella Cometa in alto a destra
    val cometEnd = Offset(w * 0.74f, h * 0.24f)
    val cometTail = Path().apply {
        moveTo(w * 0.60f, h * 0.36f)
        quadraticBezierTo(w * 0.67f, h * 0.20f, cometEnd.x, cometEnd.y)
    }
    drawPath(
        cometTail,
        brush = Brush.horizontalGradient(
            listOf(Color.Transparent, Limone.copy(alpha = 0.55f), PaperHi.copy(alpha = 0.92f)),
            startX = w * 0.60f,
            endX = cometEnd.x,
        ),
        style = Stroke(width = 2.4.dp.toPx(), cap = StrokeCap.Round),
    )
    drawCircle(PaperHi.copy(alpha = starPulse), radius = 3.2.dp.toPx(), center = cometEnd)

    // Ghirlanda di lucine natalizie lungo il bordo superiore
    val garland = Path().apply {
        moveTo(0f, h * 0.08f)
        quadraticBezierTo(w * 0.16f, h * 0.26f, w * 0.33f, h * 0.09f)
        quadraticBezierTo(w * 0.50f, h * 0.26f, w * 0.67f, h * 0.09f)
        quadraticBezierTo(w * 0.84f, h * 0.26f, w, h * 0.08f)
    }
    drawPath(garland, PaperHi.copy(alpha = 0.6f), style = Stroke(width = 1.1.dp.toPx()))
    val bulbColors = listOf(Limone, PaperHi, Color(0xFF2EA85D), Color(0xFFFF9B7A))
    for (i in 0 until 12) {
        val frac = (i + 0.5f) / 12f
        val x = w * frac
        val localArc = (frac * 3f) % 1f
        val y = h * (0.09f + 4f * localArc * (1f - localArc) * 0.12f)
        val alpha = 0.45f + 0.55f * (0.5f + 0.5f * sin(twinklePhase + i * 0.9f))
        val c = bulbColors[i % bulbColors.size]
        drawCircle(c.copy(alpha = alpha * 0.35f), radius = 5.5.dp.toPx(), center = Offset(x, y))
        drawCircle(c.copy(alpha = alpha), radius = 2.5.dp.toPx(), center = Offset(x, y))
    }

    // Fiocchi di neve animati in caduta morbida
    for (i in 0 until 14) {
        val seedX = ((i * 73 + 17) % 94 + 3) / 100f
        val speed = if (i % 3 == 0) 1f else 2f
        val phase = (snowPhase * speed + i * 0.19f) % 1f
        val drift = sin((phase * 2.0 * PI + i).toDouble()).toFloat() * 5.dp.toPx()
        val x = w * seedX + drift
        val y = -4.dp.toPx() + phase * (h + 8.dp.toPx())
        val r = (1.6f + (i % 3) * 0.85f).dp.toPx()
        drawCircle(PaperHi.copy(alpha = 0.52f + (i % 2) * 0.28f), radius = r, center = Offset(x, y))
    }

    // Bordo innevato sottile in fondo
    drawLine(
        color = PaperHi.copy(alpha = 0.38f),
        start = Offset(0f, h - 1.dp.toPx()),
        end = Offset(w, h - 1.dp.toPx()),
        strokeWidth = 2.dp.toPx(),
    )
}

private fun Modifier.standardMastScene(): Modifier = drawBehind {
    val w = size.width
    val h = size.height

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
