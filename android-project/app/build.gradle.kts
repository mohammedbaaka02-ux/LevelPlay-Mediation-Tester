plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

android {
    namespace = "com.example.mediationtester"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.example.mediationtester"
        // LevelPlay itself supports API 19+, while modern bundled ad network SDKs require 23-24.
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildFeatures {
        viewBinding = true
        buildConfig = true
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)
    implementation(libs.androidx.activity)
    implementation(libs.androidx.constraintlayout)

    // Required for Google Advertising ID (GAID) fetching
    implementation(libs.play.services.ads.identifier)

    // Unity LevelPlay Core Mediation SDK (v9.8.0 bundles its own R8/ProGuard rules)
    implementation(libs.levelplay.mediation.sdk)

    // LevelPlay Mediation Adapters — each bundles its underlying network SDK transitively:
    // - unityads-adapter 5.16.0 includes Unity Ads SDK (since 5.15.0)
    // - admob-adapter 5.21.0 includes Google Mobile Ads SDK (since 5.18.0)
    // - facebook-adapter 5.8.0 includes Meta Audience Network SDK (since 5.6.0)
    // - yandex-adapter 5.18.0 includes Yandex Mobile Ads SDK (since 5.17.0)
    implementation(libs.levelplay.unityads.adapter)
    implementation(libs.levelplay.admob.adapter)
    implementation(libs.levelplay.facebook.adapter)
    implementation(libs.levelplay.yandex.adapter)
}
