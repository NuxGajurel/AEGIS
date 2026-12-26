package np.aegis.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.SystemClock
import android.view.View
import android.view.WindowManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.OnBackInvokedDispatcher
import org.json.JSONObject

/** The AEGIS website inside the app, behind the phone's own fingerprint or PIN. */
class MainActivity : Activity() {
    private val site: Uri = Uri.parse(BuildConfig.SITE)
    private lateinit var web: WebView
    private lateinit var cover: FrameLayout
    private var open = false
    private var asking = false
    private var failed = false
    private var leftAt = 0L
    private var shared: String? = null
    private var files: ValueCallback<Array<Uri>>? = null
    private var camera: PermissionRequest? = null

    private fun ours(u: Uri) = u.scheme == site.scheme && u.host == site.host && u.port == site.port

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        // Keeps documents out of screenshots and the recent apps list.
        window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.userAgentString += " AegisApp/${BuildConfig.VERSION_NAME}"
            webViewClient = Client()
            webChromeClient = Chrome()
        }
        cover = FrameLayout(this).apply { setBackgroundColor(getColor(android.R.color.white)); isClickable = true }
        setContentView(FrameLayout(this).apply { addView(web); addView(cover); padForBars() })
        if (state == null || web.restoreState(state) == null) web.loadUrl("${BuildConfig.SITE}/home")
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, ::back)
        GuardService.start(this)
        take(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        take(intent)
    }

    /** A message shared from another app. It goes to the page on this phone, never to the server. */
    private fun take(i: Intent) {
        // Back from connecting this phone: the last step is on the home page.
        if (i.getBooleanExtra("home", false)) { i.removeExtra("home"); return web.loadUrl("${BuildConfig.SITE}/home") }
        if (i.action != Intent.ACTION_SEND) return
        shared = i.getStringExtra(Intent.EXTRA_TEXT)?.take(4000) ?: return
        i.action = Intent.ACTION_MAIN
        web.loadUrl("${BuildConfig.SITE}/check")
    }

    override fun onResume() {
        super.onResume()
        if (open && SystemClock.elapsedRealtime() - leftAt > 60_000) open = false
        if (!open) unlock()
    }

    override fun onStop() {
        super.onStop()
        if (open) leftAt = SystemClock.elapsedRealtime()
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        web.saveState(out)
    }

    private fun unlock() {
        // Without a screen lock there is nothing to check. The Protect screen asks for one.
        if (!LockAdmin.hasScreenLock(this)) return reveal()
        if (asking) return
        asking = true
        say("AEGIS is locked", null, "Unlock") { unlock() }
        val b = BiometricPrompt.Builder(this).setTitle("Open AEGIS")
        if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL)
        else @Suppress("DEPRECATION") b.setDeviceCredentialAllowed(true)
        b.build().authenticate(CancellationSignal(), mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { asking = false; reveal() }
            override fun onAuthenticationError(code: Int, message: CharSequence) { asking = false }
        })
    }

    private fun reveal() {
        open = true
        leftAt = SystemClock.elapsedRealtime()
        if (failed) offline() else cover.visibility = View.GONE
    }

    private fun offline() = say("Can't reach AEGIS", "Check the internet. If your phone was stolen, your trusted person can press SOS.", "Try again") { cover.visibility = View.GONE; web.reload() }

    private fun say(title: String, text: String?, button: String, tap: () -> Unit) {
        cover.removeAllViews()
        cover.addView(column().apply {
            addView(label(title, 28f, true))
            if (text != null) addView(label(text, 17f))
            addView(button(button, true, tap))
        })
        cover.visibility = View.VISIBLE
    }

    private fun back() {
        if (open && web.canGoBack()) web.goBack() else moveTaskToBack(true)
    }

    // Android 15 and older. From 16 on, the callback registered in onCreate is used instead.
    @SuppressLint("GestureBackNavigation")
    @Deprecated("Replaced by the callback in onCreate on newer phones")
    override fun onBackPressed() = back()

    private fun send(i: Intent) = try { startActivity(i) } catch (_: ActivityNotFoundException) { }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, r: WebResourceRequest): Boolean {
            val u = r.url
            if (ours(u)) return false
            when (u.scheme) {
                "aegis" -> when (u.host) {
                    "protect" -> send(Intent(this@MainActivity, ProtectActivity::class.java))
                    "answer" -> send(Intent(this@MainActivity, AnswerActivity::class.java))
                }
                "tel" -> send(Intent(Intent.ACTION_DIAL, u))
                "sms", "smsto" -> send(Intent(Intent.ACTION_SENDTO, u))
                // Other sites open in the browser, never with AEGIS around them.
                "https" -> send(Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE))
            }
            return true
        }

        override fun onPageStarted(view: WebView, url: String, icon: Bitmap?) { failed = false }

        override fun onReceivedError(view: WebView, r: WebResourceRequest, e: WebResourceError) {
            if (!r.isForMainFrame) return
            failed = true
            if (open) offline()
        }

        override fun onPageFinished(view: WebView, url: String) {
            val text = shared ?: return
            if (failed || !ours(Uri.parse(url)) || Uri.parse(url).path != "/check") return
            shared = null
            view.evaluateJavascript("caches.open('shared').then(c=>c.put('/shared-message',new Response(${JSONObject.quote(text)}))).then(()=>location.reload())", null)
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onPermissionRequest(r: PermissionRequest) {
            if (!ours(r.origin) || r.resources.toList() != listOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) return r.deny()
            if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) return r.grant(r.resources)
            camera?.deny()
            camera = r
            requestPermissions(arrayOf(Manifest.permission.CAMERA), 2)
        }

        override fun onShowFileChooser(v: WebView, done: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
            files?.onReceiveValue(null)
            files = done
            return try {
                @Suppress("DEPRECATION") startActivityForResult(p.createIntent(), 1)
                true
            } catch (_: ActivityNotFoundException) {
                files = null
                false
            }
        }
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, names, results)
        camera?.run { if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED) grant(resources) else deny() }
        camera = null
    }

    @Deprecated("The replacement needs another library")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(code, result, data)
        files?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data))
        files = null
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
