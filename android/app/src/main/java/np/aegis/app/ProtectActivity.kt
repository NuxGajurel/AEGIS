package np.aegis.app

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.admin.DevicePolicyManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.CookieManager
import android.widget.LinearLayout
import android.widget.ScrollView
import org.json.JSONObject
import java.io.IOException
import kotlin.concurrent.thread

/** Shows what is really switched on, and what AEGIS can't see. */
class ProtectActivity : Activity() {
    private lateinit var list: LinearLayout
    private var message = ""
    private var busy = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        list = column()
        setContentView(ScrollView(this).apply { addView(list); padForBars(); filterTouchesWhenObscured = true })
    }

    override fun onResume() {
        super.onResume()
        draw()
    }

    private fun draw() {
        list.removeAllViews()
        val pin = LockAdmin.hasScreenLock(this)
        val admin = LockAdmin.allowed(this)
        val linked = Store(this).token != null
        val finger = AnswerKey.finger(this)
        val notes = getSystemService(NotificationManager::class.java).areNotificationsEnabled()
        val battery = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)

        list.addView(label(if (pin && linked) "This phone is set up" else "Set up this phone", 32f, true))
        list.addView(label("When your family asks if it's really you, this phone rings. Only your fingerprint can say yes.", 17f, color = MUTE))
        if (message.isNotEmpty()) list.addView(label(message, 17f, true, ALARM).apply { setPadding(0, dp(12), 0, 0); accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE })

        row("Screen lock", "A PIN, pattern or password. Without one, locking does nothing.", pin, "Set one") { go(Intent(Settings.ACTION_SECURITY_SETTINGS)) }
        row("Fingerprint", if (finger) "It answers for you. AEGIS never sees it." else "Add one in Settings, then come back. Until then, your PIN answers.", finger, "Add one") { go(Intent(Settings.ACTION_SECURITY_SETTINGS)) }
        row("Connected", if (linked) "To disconnect, open Security in AEGIS. It needs your password." else "Connects this phone to your AEGIS account.", linked, if (busy) "Connecting…" else "Connect") { if (!busy) link(admin) }
        // Set up before a fingerprint was added, or the old key was destroyed: connect again with the new one.
        if (linked && finger && !(AnswerKey.bio() && AnswerKey.usable() != null)) list.addView(button("Use my fingerprint now", true) { if (!busy) link(admin) })
        row("Let AEGIS lock the screen", "For SOS, if this phone is stolen. The only power it gets. It can't erase your phone or read other apps.", admin, "Allow") {
            go(Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, LockAdmin.name(this))
                .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, "AEGIS locks the screen when you or your trusted person press SOS. It does nothing else."))
        }
        row("Notifications", "So you hear when your family asks.", notes, "Allow") {
            if (Build.VERSION.SDK_INT >= 33 && shouldAsk()) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
            else go(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
        }
        row("Keep running", "Some phones stop apps to save battery. Find AEGIS there and choose no limits.", battery, "Open settings") { go(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }

        if (pin && admin) list.addView(button("Test: lock it now", false) { thread { LockAdmin.lock(this) } }.apply { (layoutParams as LinearLayout.LayoutParams).topMargin = dp(24) })
        if (admin && !linked) list.addView(button("Stop AEGIS locking this phone", false) { getSystemService(DevicePolicyManager::class.java).removeActiveAdmin(LockAdmin.name(this)); list.postDelayed(::draw, 500) })

        list.addView(label("Check these yourself", 24f, true).apply { setPadding(0, dp(40), 0, 0) })
        list.addView(label("Android doesn't let us see them.", 17f, color = MUTE))
        // Xiaomi stops apps that aren't on its own list, whatever Android's battery setting says.
        if (Build.MANUFACTURER.lowercase() in setOf("xiaomi", "redmi", "poco")) row("Xiaomi Autostart", "Find AEGIS and switch it on. Otherwise protection stops when the phone restarts.", null, "Open Autostart") { go(Intent("miui.intent.action.OP_AUTO_START")) }
        row("SIM PIN", "Stops a thief using your SIM in another phone. Search Settings for “SIM lock”. Ask your operator for the current PIN first: three wrong tries block the SIM.", null, "Open settings") { go(Intent(Settings.ACTION_SECURITY_SETTINGS)) }
        row("Google theft protection", "Locks the screen if the phone is snatched. Search Settings for “Theft protection”. Not every phone has it.", null, "Open settings") { go(Intent(Settings.ACTION_SETTINGS)) }
    }

    private fun shouldAsk(): Boolean {
        val p = getSharedPreferences("asked", MODE_PRIVATE)
        val first = !p.getBoolean("notes", false)
        p.edit().putBoolean("notes", true).apply()
        return first || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)
    }

    private fun row(title: String, why: String, on: Boolean?, action: String, tap: () -> Unit) {
        list.addView(View(this).apply { setBackgroundColor(INK); layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(1)).apply { topMargin = dp(20); bottomMargin = dp(14) } })
        list.addView(label(if (on == true) "✓  $title" else title, 19f, true).apply { if (on == true) contentDescription = "$title, on" })
        list.addView(label(why, 16f, color = MUTE))
        if (on != true) list.addView(button(action, on == false, tap))
    }

    private fun go(i: Intent) = try { startActivity(i) } catch (_: ActivityNotFoundException) { message = "Your phone hides this setting. Look for it in Settings."; draw() }

    private fun link(admin: Boolean) {
        val key = try { AnswerKey.publicKey(this) } catch (_: java.security.GeneralSecurityException) { null }
        if (key == null) { message = "Set a screen lock on this phone first."; return draw() }
        val cookie = CookieManager.getInstance().getCookie(BuildConfig.SITE)
        busy = true
        message = ""
        draw()
        thread {
            val store = Store(this)
            val body = JSONObject().put("label", "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}".take(60)).put("key", key).put("admin", admin).put("secure", LockAdmin.hasScreenLock(this))
            val said = try {
                val r = Api.post("/api/phone", body, mapOf("Cookie" to cookie, "X-Aegis-App" to "1", "Authorization" to store.token?.let { "Bearer $it" }))
                val token = r.body.optString("token")
                when {
                    r.status == 200 && token.isNotEmpty() -> { store.token = token; GuardService.start(this); runOnUiThread { startActivity(Intent(this, MainActivity::class.java).putExtra("home", true)) }; "" }
                    r.status == 401 -> "Sign in to AEGIS first, then come back here."
                    r.status == 403 -> "You signed in as if this phone was borrowed. Sign in again without that box."
                    r.status == 409 -> "You already have four phones. Remove one in Security first."
                    else -> "That didn't work. Try again in a while."
                }
            } catch (_: IOException) {
                "Can't reach AEGIS. Check the internet."
            }
            runOnUiThread { busy = false; message = said; if (!isDestroyed) draw() }
        }
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, names, results)
        draw()
    }
}
