package app.yammit.admin.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Login
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.yammit.admin.AdminViewModel
import app.yammit.admin.data.AdminApiException
import app.yammit.admin.NoticeData
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(vm: AdminViewModel) {
    val session = vm.session
    var password by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var needTotp by remember(session?.totpRequired) { mutableStateOf(session?.totpRequired == true) }
    var showPassword by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        if (busy || password.isEmpty()) return
        error = null
        busy = true
        scope.launch {
            val result = vm.login(password, code)
            result.onFailure { err ->
                error = err.message ?: "Accesso non riuscito."
                if (err is AdminApiException && err.totpRequired) needTotp = true
            }
            result.onSuccess {
                password = ""
                code = ""
            }
            busy = false
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper)
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 460.dp)
                .fillMaxWidth()
                .padding(top = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Column {
                Text(
                    "UFFICIO DEL BANDITORE",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 1.6.sp,
                    color = Vermiglio,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    "YammIT Admin",
                    style = MaterialTheme.typography.displaySmall,
                    color = Ink,
                )
                Spacer(Modifier.height(6.dp))
                HelperText("Gestisci eventi, CSV, fonti, changelog e Instagram di yammit.app.")
            }

            Surface(
                color = PaperHi,
                shape = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
                border = androidx.compose.foundation.BorderStroke(2.dp, Ink),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Accesso", style = MaterialTheme.typography.titleLarge, color = Ink)
                    HelperText(
                        if (needTotp) {
                            "Inserisci la password dell'ufficio e il codice a 6 cifre dell'app authenticator."
                        } else {
                            "Inserisci la password dell'ufficio."
                        },
                    )

                    session?.totpError?.let { msg ->
                        NoticeBox(NoticeData("warn", msg))
                    }
                    if (session != null && !session.configured) {
                        NoticeBox(
                            NoticeData(
                                "warn",
                                session.error ?: "ADMIN_PASSWORD non configurato sul server.",
                            ),
                        )
                    }

                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Password") },
                        singleLine = true,
                        enabled = !busy,
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                    contentDescription = if (showPassword) "Nascondi password" else "Mostra password",
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                    )

                    if (needTotp) {
                        OutlinedTextField(
                            value = code,
                            onValueChange = { value -> code = value.filter { it.isDigit() }.take(6) },
                            label = { Text("Codice 2FA") },
                            placeholder = { Text("123456") },
                            singleLine = true,
                            enabled = !busy,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            textStyle = androidx.compose.ui.text.TextStyle(
                                fontFamily = FontFamily.Monospace,
                                fontSize = 18.sp,
                                letterSpacing = 5.sp,
                            ),
                            supportingText = { Text("Sei cifre dall'app authenticator (Google Authenticator, Aegis, 1Password…).", fontSize = 11.sp) },
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    error?.let { msg ->
                        NoticeBox(NoticeData("error", msg))
                    }

                    Button(
                        onClick = { submit() },
                        enabled = !busy && password.isNotEmpty() && (!needTotp || code.length == 6),
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        shape = androidx.compose.foundation.shape.RoundedCornerShape(4.dp),
                    ) {
                        if (busy) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = PaperHi,
                            )
                            Spacer(Modifier.size(8.dp))
                            Text("Accesso…", fontWeight = FontWeight.Bold)
                        } else {
                            Icon(Icons.Outlined.Login, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.size(8.dp))
                            Text("Entra", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            vm.sessionError?.let { msg ->
                NoticeBox(NoticeData("error", msg))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SmallButton("Riprova", Icons.Outlined.Login, onClick = { vm.refreshSession() })
                }
            }

            Text(
                "Server: yammit.app · sessione in memoria, nessuna password salvata sul dispositivo.",
                fontSize = 11.sp,
                color = InkFaint,
            )
        }
    }
}
