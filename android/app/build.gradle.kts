import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

// Release signing: the Play upload key comes from environment variables (CI secrets)
// or from android/keystore.properties (never committed). Without one, release builds
// are signed with the debug key so the APK can still be installed for testing; Play
// rejects those, which is intended.
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun signingValue(env: String, prop: String): String? =
    System.getenv(env)?.takeIf { it.isNotBlank() } ?: keystoreProps.getProperty(prop)

val uploadStoreFile = signingValue("WORKBENCH_KEYSTORE_FILE", "storeFile")
val hasUploadKey = uploadStoreFile != null && file(uploadStoreFile).exists()

android {
    namespace = "com.saisanith.workbench"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.saisanith.workbench"
        minSdk = 26
        targetSdk = 36
        versionCode = (findProperty("versionCode") as String?)?.toInt() ?: 1
        versionName = (findProperty("versionName") as String?) ?: "1.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        if (hasUploadKey) {
            create("upload") {
                storeFile = file(uploadStoreFile!!)
                storePassword = signingValue("WORKBENCH_KEYSTORE_PASSWORD", "storePassword")
                keyAlias = signingValue("WORKBENCH_KEY_ALIAS", "keyAlias")
                keyPassword = signingValue("WORKBENCH_KEY_PASSWORD", "keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = if (hasUploadKey) signingConfigs.getByName("upload") else signingConfigs.getByName("debug")
        }
        debug {
            applicationIdSuffix = ".debug"
        }
    }

    androidResources {
        // The default pattern skips asset folders starting with "_", which would drop
        // the site's _next/ scripts. Keep everything except VCS and OS junk.
        ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:!CVS:!thumbs.db:!picasa.ini:!*~"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    lint {
        abortOnError = true
        checkReleaseBuilds = true
    }

    testOptions {
        animationsDisabled = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

// The site itself is built by `node scripts/build-android-web.mjs` (repo root).
val checkSiteAssets by tasks.registering {
    val index = file("src/main/assets/site/index.html")
    doLast {
        if (!index.exists()) {
            throw GradleException("The site isn't bundled yet. From the repository root run: node scripts/build-android-web.mjs")
        }
    }
}
tasks.named("preBuild") { dependsOn(checkSiteAssets) }

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)
    implementation(libs.androidx.webkit)
    implementation(libs.androidx.splashscreen)

    testImplementation(libs.junit)

    androidTestImplementation(libs.androidx.test.junit)
    androidTestImplementation(libs.androidx.test.runner)
    androidTestImplementation(libs.androidx.test.rules)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.espresso.web)
    androidTestImplementation(libs.androidx.uiautomator)
}
