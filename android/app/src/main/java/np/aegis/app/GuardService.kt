package np.aegis.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.PowerManager
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit

/**
 * Keeps one quiet line open to AEGIS, so a question from the family or an order to lock arrives
 * within a second or two. The server answers only when something changes, or after 45 seconds.
 */
class GuardService : Service() {
    private val wake = Semaphore(0)
    @Volatile private var running = true
    private lateinit var store: Store
    private lateinit var notes: NotificationManager
    private var sos: Boolean? = null
    private var asked: Long? = null

    private val screen = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = wake.release()
    }

    override fun onBind(intent: Intent?) = null

    override fun onCreate() {
        store = Store(this)
        notes = getSystemService(NotificationManager::class.java)
        notes.createNotificationChannel(NotificationChannel(QUIET, "Protection is on", NotificationManager.IMPORTANCE_LOW))
        notes.createNotificationChannel(NotificationChannel(URGENT, "Someone needs an answer", NotificationManager.IMPORTANCE_HIGH))
        val n = status(false)
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(1, n)
        val events = IntentFilter(Intent.ACTION_SCREEN_ON).apply { addAction(Intent.ACTION_USER_PRESENT) }
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, events, RECEIVER_NOT_EXPORTED) else registerReceiver(screen, events)
        Thread(::loop, "aegis-guard").start()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        wake.release()
        return START_STICKY
    }

    override fun onDestroy() {
        running = false
        wake.release()
        unregisterReceiver(screen)
    }

    private fun loop() {
        val power = getSystemService(PowerManager::class.java)
        while (running) {
            val offline = try {
                check()
                false
            } catch (_: IOException) {
                true
            }
            if (!running) return
            // The line stays open by itself. Only wait here after losing it, longer while the screen is off.
            wake.tryAcquire(if (!offline) 1 else if (power.isInteractive) 3 else 60, TimeUnit.SECONDS)
            wake.drainPermits()
        }
    }

    private fun ask(token: String, done: Long? = null, wait: Boolean = false): Reply {
        val body = JSONObject().put("admin", LockAdmin.allowed(this)).put("secure", LockAdmin.hasScreenLock(this))
        if (done != null) body.put("done", JSONObject().put("lock", done).put("result", store.result))
        if (wait) body.put("seen", JSONObject().put("sos", sos).put("ask", asked ?: JSONObject.NULL))
        return Api.post("/api/phone/check", body, mapOf("Authorization" to "Bearer $token"), if (wait) 55_000 else 8000)
    }

    private fun check() {
        val token = store.token ?: return finish()
        // The first call answers at once, so the phone knows where it stands.
        var r = ask(token, wait = sos != null)
        // Stay awake just long enough to act on what arrived.
        getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "aegis:answer").acquire(10_000)
        val order = r.body.optLong("lock")
        if (r.status == 200 && order > 0) {
            if (store.lock != order) {
                val result = LockAdmin.lock(this)
                store.result = result
                store.lock = order
            }
            r = ask(token, order)
        }
        when (r.status) {
            200 -> show(r.body)
            // Removed on the website, or the phone was linked again with a new key.
            401 -> if (store.token == token) {
                store.token = null
                notes.notify(3, urgent("This phone is no longer connected", "Open AEGIS to set it up again."))
                finish()
            }
        }
    }

    private fun show(body: JSONObject) {
        val now = body.optBoolean("sos")
        if (now != sos) {
            sos = now
            notes.notify(1, status(now))
        }
        val at = body.optLong("ask")
        asked = if (body.isNull("ask")) null else at
        if (at > 0 && at != store.ask) {
            store.ask = at
            // Shown on the lock screen, so it names nobody.
            notes.notify(2, urgent("Is it really you?", "Your family has a question. Tap to answer.", AnswerActivity::class.java))
        }
        if (at == 0L) notes.cancel(2)
    }

    private fun finish() {
        running = false
        stopSelf()
    }

    private fun open(to: Class<*> = MainActivity::class.java) = PendingIntent.getActivity(this, 0, Intent(this, to), PendingIntent.FLAG_IMMUTABLE)

    private fun status(sos: Boolean): Notification = Notification.Builder(this, QUIET)
        .setSmallIcon(R.drawable.ic_mark).setContentIntent(open()).setOngoing(true)
        .setContentTitle(if (sos) "SOS is on" else "Your family can ask if it's you")
        .setContentText(if (sos) "Got your phone back? Open AEGIS and close the report." else "AEGIS is on.")
        .build()

    private fun urgent(title: String, text: String, to: Class<*> = MainActivity::class.java): Notification = Notification.Builder(this, URGENT)
        .setSmallIcon(R.drawable.ic_mark).setContentIntent(open(to)).setAutoCancel(true)
        .setContentTitle(title).setContentText(text).build()

    companion object {
        private const val QUIET = "guard"
        private const val URGENT = "ask"

        fun start(c: Context) {
            if (Store(c).token != null) c.startForegroundService(Intent(c, GuardService::class.java))
        }
    }
}
