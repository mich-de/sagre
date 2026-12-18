@file:OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)

package app.yammit.ui

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.R

// Palette del cartellone yammit.app (web/src/index.css @theme).
val Paper = Color(0xFFFFF3DC)
val PaperHi = Color(0xFFFFFAF0)
val Paper2 = Color(0xFFF7E8C8)
val Paper3 = Color(0xFFECD29E)
val Ink = Color(0xFF1B2340)
val InkSoft = Color(0xFF3D4460)
val InkFaint = Color(0xFF6B7191)
val Vermiglio = Color(0xFFD93A2B)
val Limone = Color(0xFFF2C230)
val Vino = Color(0xFF6D2E46)
val Oliva = Color(0xFF55702C)
val Foglia = Color(0xFF3F7A2E)
val Senape = Color(0xFFC98A12)
val Prugna = Color(0xFF9C3D54)
val Terracotta = Color(0xFF2E5A88)

/** Archivo Black: titoli e nomi evento, come `font-display` del sito. */
val YammDisplay = FontFamily(
    Font(R.font.archivo_black, weight = FontWeight.Black),
)

/** Archivo: testo del sito, pesi 400–800 dal font variabile. */
val YammBody = FontFamily(
    Font(
        R.font.archivo_var,
        weight = FontWeight.Normal,
        variationSettings = FontVariation.Settings(FontVariation.weight(400)),
    ),
    Font(
        R.font.archivo_var,
        weight = FontWeight.Medium,
        variationSettings = FontVariation.Settings(FontVariation.weight(500)),
    ),
    Font(
        R.font.archivo_var,
        weight = FontWeight.SemiBold,
        variationSettings = FontVariation.Settings(FontVariation.weight(600)),
    ),
    Font(
        R.font.archivo_var,
        weight = FontWeight.Bold,
        variationSettings = FontVariation.Settings(FontVariation.weight(700)),
    ),
    Font(
        R.font.archivo_var,
        weight = FontWeight.ExtraBold,
        variationSettings = FontVariation.Settings(FontVariation.weight(800)),
    ),
    Font(
        R.font.archivo_var,
        weight = FontWeight.Black,
        variationSettings = FontVariation.Settings(FontVariation.weight(800)),
    ),
)

/** Caveat: note a margine, come `.hand` del sito. */
val YammHand = FontFamily(
    Font(
        R.font.caveat_var,
        weight = FontWeight.Bold,
        variationSettings = FontVariation.Settings(FontVariation.weight(700)),
    ),
    Font(
        R.font.caveat_var,
        weight = FontWeight.SemiBold,
        variationSettings = FontVariation.Settings(FontVariation.weight(600)),
    ),
)

private val YammColors = lightColorScheme(
    primary = Vermiglio,
    onPrimary = Color.White,
    primaryContainer = Limone,
    onPrimaryContainer = Ink,
    secondary = Ink,
    onSecondary = PaperHi,
    secondaryContainer = Limone,
    onSecondaryContainer = Ink,
    tertiary = Terracotta,
    onTertiary = Color.White,
    background = Paper,
    onBackground = Ink,
    surface = PaperHi,
    onSurface = Ink,
    surfaceVariant = Paper2,
    onSurfaceVariant = InkSoft,
    outline = InkFaint,
    outlineVariant = Paper3,
    error = Color(0xFFB3261E),
    onError = Color.White,
    errorContainer = Color(0xFFFFDAD6),
    onErrorContainer = Color(0xFF410002),
)

private val baseTypography = Typography()
private val YammTypography = Typography(
    displayLarge = baseTypography.displayLarge.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        letterSpacing = (-0.8).sp,
    ),
    displayMedium = baseTypography.displayMedium.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        letterSpacing = (-0.8).sp,
    ),
    displaySmall = baseTypography.displaySmall.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        letterSpacing = (-0.6).sp,
    ),
    headlineLarge = baseTypography.headlineLarge.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        letterSpacing = (-0.6).sp,
    ),
    headlineMedium = baseTypography.headlineMedium.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        letterSpacing = (-0.5).sp,
    ),
    headlineSmall = baseTypography.headlineSmall.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        letterSpacing = (-0.4).sp,
    ),
    titleLarge = baseTypography.titleLarge.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
        letterSpacing = (-0.3).sp,
    ),
    titleMedium = baseTypography.titleMedium.copy(
        fontFamily = YammDisplay,
        fontWeight = FontWeight.Black,
    ),
    titleSmall = baseTypography.titleSmall.copy(
        fontFamily = YammBody,
        fontWeight = FontWeight.ExtraBold,
    ),
    bodyLarge = baseTypography.bodyLarge.copy(fontFamily = YammBody),
    bodyMedium = baseTypography.bodyMedium.copy(fontFamily = YammBody),
    bodySmall = baseTypography.bodySmall.copy(fontFamily = YammBody),
    labelLarge = baseTypography.labelLarge.copy(fontFamily = YammBody, fontWeight = FontWeight.Bold),
    labelMedium = baseTypography.labelMedium.copy(fontFamily = YammBody, fontWeight = FontWeight.Bold),
    labelSmall = baseTypography.labelSmall.copy(fontFamily = YammBody, fontWeight = FontWeight.Bold),
)

private val YammShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp),
)

@Composable
fun YammTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = YammColors,
        typography = YammTypography,
        shapes = YammShapes,
        content = content,
    )
}
