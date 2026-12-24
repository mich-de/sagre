import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Chiave di firma stabile YammIT Admin (fuori dal repo, mai committarla).
// Sorgenti: variabili YAMMIT_ADMIN_* oppure signing.properties puntato da
// YAMMIT_ADMIN_SIGNING_PROPERTIES / ~/workspace/private/yammit-admin-signing/.
// Se assente, fallback debug: gli aggiornamenti in-app richiedono la stessa firma.
val yammitAdminSigning: Map<String, String> = run {
    val fromEnv = listOf(
        "YAMMIT_ADMIN_KEYSTORE", "YAMMIT_ADMIN_KEYSTORE_PASSWORD",
        "YAMMIT_ADMIN_KEY_ALIAS", "YAMMIT_ADMIN_KEY_PASSWORD",
    ).mapNotNull { k -> System.getenv(k)?.takeIf { it.isNotBlank() }?.let { k to it } }.toMap()
    if (fromEnv.size == 4) return@run fromEnv
    val candidates = listOfNotNull(
        System.getenv("YAMMIT_ADMIN_SIGNING_PROPERTIES")?.let { file(it) },
        file("${System.getProperty("user.home")}/workspace/private/yammit-admin-signing/signing.properties"),
        file("/home/hatch/workspace/private/yammit-admin-signing/signing.properties"),
    )
    val propsFile = candidates.firstOrNull { it.isFile } ?: return@run emptyMap()
    val props = Properties()
    propsFile.inputStream().use { props.load(it) }
    props.stringPropertyNames().associateWith { props.getProperty(it).trim() }
}
val yammitAdminKeystore = yammitAdminSigning["YAMMIT_ADMIN_KEYSTORE"]?.let { file(it) }
    ?.takeIf { it.isFile }

android {
    namespace = "app.yammit.admin"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "app.yammit.admin"
        minSdk = 26
        targetSdk = 36
        versionCode = 8
        versionName = "1.3.0"
    }

    signingConfigs {
        if (yammitAdminKeystore != null) {
            create("yammitAdmin") {
                storeFile = yammitAdminKeystore
                storePassword = yammitAdminSigning["YAMMIT_ADMIN_KEYSTORE_PASSWORD"]
                keyAlias = yammitAdminSigning["YAMMIT_ADMIN_KEY_ALIAS"] ?: "yammit-admin"
                keyPassword = yammitAdminSigning["YAMMIT_ADMIN_KEY_PASSWORD"]
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            // Firma stabile se presente: gli aggiornamenti in-app la mantengono.
            signingConfig = signingConfigs.findByName("yammitAdmin")
                ?: signingConfigs.getByName("debug")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.4")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.activity:activity-compose:1.13.0")

    implementation("androidx.compose.ui:ui:1.11.4")
    implementation("androidx.compose.ui:ui-graphics:1.11.4")
    implementation("androidx.compose.ui:ui-tooling-preview:1.11.4")
    implementation("androidx.compose.foundation:foundation:1.11.4")
    implementation("androidx.compose.material3:material3:1.4.0")
    implementation("androidx.compose.material:material-icons-extended:1.7.8")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    debugImplementation("androidx.compose.ui:ui-tooling:1.11.4")

    testImplementation("junit:junit:4.13.2")
}
