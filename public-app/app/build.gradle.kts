import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Chiave di firma stabile YammIT (fuori dal repo, mai committarla):
// ~/workspace/private/eventi-sagre-android/signing.properties o env YAMMIT_*.
// La 1.6.1 era firmata debug: la prima installazione con questa chiave
// richiede disinstallare la vecchia una volta.
val yammitSigning: Map<String, String> = run {
    val fromEnv = listOf(
        "YAMMIT_KEYSTORE", "YAMMIT_KEYSTORE_PASSWORD",
        "YAMMIT_KEY_ALIAS", "YAMMIT_KEY_PASSWORD",
    ).mapNotNull { k -> System.getenv(k)?.takeIf { it.isNotBlank() }?.let { k to it } }.toMap()
    if (fromEnv.size == 4) return@run fromEnv
    val candidates = listOfNotNull(
        System.getenv("YAMMIT_SIGNING_PROPERTIES")?.let { file(it) },
        file("${System.getProperty("user.home")}/workspace/private/eventi-sagre-android/signing.properties"),
        file("/home/hatch/workspace/private/eventi-sagre-android/signing.properties"),
    )
    val propsFile = candidates.firstOrNull { it.isFile } ?: return@run emptyMap()
    val props = Properties()
    propsFile.inputStream().use { props.load(it) }
    props.stringPropertyNames().associateWith { props.getProperty(it).trim() }
}
val yammitKeystore = yammitSigning["YAMMIT_KEYSTORE"]?.let { file(it) }?.takeIf { it.isFile }

android {
    namespace = "app.yammit"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "app.yammit"
        minSdk = 26
        targetSdk = 36
        versionCode = 10
        versionName = "1.7.0"
    }

    signingConfigs {
        if (yammitKeystore != null) {
            create("yammit") {
                storeFile = yammitKeystore
                storePassword = yammitSigning["YAMMIT_KEYSTORE_PASSWORD"]
                keyAlias = yammitSigning["YAMMIT_KEY_ALIAS"] ?: "eventi-sagre"
                keyPassword = yammitSigning["YAMMIT_KEY_PASSWORD"]
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            signingConfig = signingConfigs.findByName("yammit")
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
    implementation("androidx.work:work-runtime-ktx:2.10.5")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    debugImplementation("androidx.compose.ui:ui-tooling:1.11.4")
    testImplementation("junit:junit:4.13.2")
}
