plugins { id("com.android.application") }

// The website this app belongs to. Set it with -PaegisUrl=https://your-address
val site = (findProperty("aegisUrl") as String?)?.trimEnd('/')

android {
    namespace = "np.aegis.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "np.aegis.app"
        minSdk = 29
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        debug { buildConfigField("String", "SITE", "\"${site ?: "http://localhost:3000"}\"") }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            buildConfigField("String", "SITE", "\"${site ?: ""}\"")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}

// A real build must never talk to an unencrypted or missing address.
tasks.configureEach {
    if (name == "preReleaseBuild") doFirst {
        require(site?.startsWith("https://") == true) { "Release builds need -PaegisUrl=https://your-address" }
    }
}
