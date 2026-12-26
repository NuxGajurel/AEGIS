package np.aegis.app

import android.app.Activity
import android.app.NotificationManager
import android.content.Intent
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.util.Base64
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.ScrollView
import org.json.JSONObject
import java.io.IOException
import java.text.NumberFormat
import java.util.Locale
import kotlin.concurrent.thread

/** "Did you ask for this money?" What is shown here is exactly what the fingerprint signs. */
class AnswerActivity : Activity() {
    private lateinit var page: LinearLayout
    private lateinit var back: ScrollView
    private var ask: JSONObject? = null
    private var busy = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        page = column()
        // Another app drawing over the question can't steal the tap.
        back = ScrollView(this).apply { isFillViewport = true; addView(page); padForBars(); filterTouchesWhenObscured = true }
        setContentView(back)
    }

    override fun onResume() {
        super.onResume()
        if (!busy) load()
    }

    private fun say(title: String, text: String = "", color: Int = android.graphics.Color.WHITE, more: LinearLayout.() -> Unit = {}) {
        val ink = if (color == android.graphics.Color.WHITE) INK else android.graphics.Color.WHITE
        back.setBackgroundColor(color)
        page.removeAllViews()
        page.addView(label(title, 40f, true, ink).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE })
        if (text.isNotEmpty()) page.addView(label(text, 19f, color = ink))
        page.more()
    }

    private fun call(body: JSONObject, then: (Reply?) -> Unit) {
        val token = Store(this).token ?: return say("This phone isn't connected", "Open AEGIS and tap Set up this phone.")
        busy = true
        thread {
            val r = try { Api.post("/api/phone/ask", body, mapOf("Authorization" to "Bearer $token")) } catch (_: IOException) { null }
            runOnUiThread { busy = false; if (!isDestroyed) then(r) }
        }
    }

    private fun load() {
        if (ask == null) say("One moment…")
        call(JSONObject()) { r ->
            when {
                r == null -> say("Can't reach AEGIS", "Check the internet.") { addView(button("Try again", true) { load() }) }
                r.status != 200 -> say("This phone isn't connected", "Open AEGIS and tap Set up this phone.")
                r.body.isNull("ask") -> { getSystemService(NotificationManager::class.java).cancel(2); ask = null; say("No questions now", "If your family asks about a payment, it appears here.") { addView(button("Close", true) { finish() }) } }
                else -> show(r.body.getJSONObject("ask"))
            }
        }
    }

    private fun show(q: JSONObject, problem: String = "") {
        ask = q
        val amount = q.optLong("amount")
        val money = if (amount > 0) "Rs ${NumberFormat.getIntegerInstance(Locale.forLanguageTag("en-IN")).format(amount)}" else "money"
        say("Did you ask for $money?", "") {
            if (q.optString("to").isNotEmpty()) addView(label("To ${q.optString("to")}", 22f, true))
            addView(label("${q.optString("from")} wants to know before sending.", 19f, color = MUTE))
            if (problem.isNotEmpty()) addView(label(problem, 18f, true, ALARM).apply { setPadding(0, dp(16), 0, 0) })
            addView(button("No, it wasn't me", true) { no(q) }.big(ALARM))
            if (q.optBoolean("ready")) addView(button(if (AnswerKey.bio()) "Yes, with my fingerprint" else "Yes, with my PIN", false) { yes(q) }.big())
            else addView(label("To say yes, finish setting up this phone in AEGIS first.", 17f, color = MUTE).apply { setPadding(0, dp(20), 0, 0) })
        }
    }

    private fun answer(q: JSONObject, answer: String, signature: String?) = call(JSONObject().put("id", q.getString("id")).put("answer", answer).put("signature", signature ?: JSONObject.NULL).apply { if (signature == null) remove("signature") }) { r ->
        when {
            r == null -> show(q, "Can't reach AEGIS. Your answer wasn't sent.")
            r.status == 200 && answer == "no" -> { done(); say("Your family is warned.", "Someone is using your account. Take it back now.", ALARM) { addView(button("What to do", false) { startActivity(Intent(this@AnswerActivity, MainActivity::class.java)); finish() }) } }
            r.status == 200 -> { done(); say("They know it's you.", "Only for this amount and account.") { addView(button("Close", true) { finish() }) } }
            else -> show(q, r.body.optString("error").ifEmpty { "That didn't work. Try again." })
        }
    }

    private fun done() { ask = null; getSystemService(NotificationManager::class.java).cancel(2) }

    private fun no(q: JSONObject) { if (!busy) answer(q, "no", null) }

    private fun yes(q: JSONObject) {
        if (busy) return
        val s = AnswerKey.usable() ?: return show(q, "The fingerprints on this phone changed, so it must be set up again. Open AEGIS.")
        val b = BiometricPrompt.Builder(this).setTitle("Yes, it was me").setSubtitle(if (q.optLong("amount") > 0) "Rs ${q.optLong("amount")} ${q.optString("to")}" else "A request for money")
        if (AnswerKey.bio()) b.setNegativeButton("Cancel", mainExecutor) { _, _ -> }
        if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(if (AnswerKey.bio()) BiometricManager.Authenticators.BIOMETRIC_STRONG else BiometricManager.Authenticators.DEVICE_CREDENTIAL)
        b.build().authenticate(BiometricPrompt.CryptoObject(s), CancellationSignal(), mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                val signer = result.cryptoObject?.signature ?: return
                // Must match signedText() in lib/ask.ts.
                signer.update(listOf("AEGIS-1", q.getString("id"), q.getString("nonce"), q.optLong("amount"), q.optString("to")).joinToString("|").toByteArray())
                answer(q, "yes", Base64.encodeToString(signer.sign(), Base64.NO_WRAP))
            }
        })
    }
}
