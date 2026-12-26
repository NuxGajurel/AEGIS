plugins { id("com.android.application") version "9.5.3" apply false }

// Built outside the project, because OneDrive locks files while it syncs them.
allprojects { layout.buildDirectory.set(File(System.getProperty("user.home"), ".gradle/aegis-build/$name")) }
