plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.reelbatch.app"
    compileSdk = 35

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    defaultConfig {
        applicationId = "com.reelbatch.studio"
        minSdk = 26
        targetSdk = 35
        versionCode = 8
        versionName = "2.6.0"
    }
}

// Only ship the four reviewed browser assets with the Android build.
val stageSite by tasks.registering(Sync::class) {
    from(rootProject.projectDir.parentFile) {
        include("index.html", "app.js", "core.js", "style.css")
    }
    into(layout.buildDirectory.dir("generated/queueAssets"))
}
android.sourceSets.getByName("main").assets.srcDir(layout.buildDirectory.dir("generated/queueAssets"))
tasks.named("preBuild") { dependsOn(stageSite) }
