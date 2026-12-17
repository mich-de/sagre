package app.yammit.admin.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight

val Paper = Color(0xFFFFF3DC)
val PaperHi = Color(0xFFFFFAF0)
val Paper2 = Color(0xFFF7E8C8)
val Paper3 = Color(0xFFECD29E)
val Ink = Color(0xFF1B2340)
val InkSoft = Color(0xFF3D4460)
val InkFaint = Color(0xFF6B7191)
val Vermiglio = Color(0xFFD93A2B)
val Limone = Color(0xFFF2C230)

private val YammColors = lightColorScheme(
    primary = Vermiglio,
    onPrimary = PaperHi,
    primaryContainer = Color(0xFFFFDAD5),
    onPrimaryContainer = Color(0xFF410000),
    secondary = Ink,
    onSecondary = PaperHi,
    secondaryContainer = Paper2,
    onSecondaryContainer = Ink,
    tertiary = Limone,
    onTertiary = Ink,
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
    displaySmall = baseTypography.displaySmall.copy(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Black,
    ),
    headlineMedium = baseTypography.headlineMedium.copy(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Black,
    ),
    headlineSmall = baseTypography.headlineSmall.copy(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Black,
    ),
    titleLarge = baseTypography.titleLarge.copy(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Black,
    ),
    titleMedium = baseTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
    titleSmall = baseTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
    labelLarge = baseTypography.labelLarge.copy(fontWeight = FontWeight.Bold),
)

@Composable
fun YammAdminTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = YammColors,
        typography = YammTypography,
        content = content,
    )
}
