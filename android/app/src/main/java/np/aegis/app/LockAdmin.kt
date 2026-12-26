package np.aegis.app

import android.app.KeyguardManager
import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent

/** Lets AEGIS turn the screen off and lock it. The user switches this on in Android's own screen. */
class LockAdmin : DeviceAdminReceiver() {
    override fun onDisableRequested(context: Context, intent: Intent): CharSequence =
        "If this phone is stolen, SOS won't be able to lock it."

    companion object {
        fun name(c: Context) = ComponentName(c, LockAdmin::class.java)
        fun allowed(c: Context) = c.getSystemService(DevicePolicyManager::class.java).isAdminActive(name(c))
        fun hasScreenLock(c: Context) = c.getSystemService(KeyguardManager::class.java).isDeviceSecure

        /** Locks, then asks Android whether it's really locked. Call off the main thread. */
        fun lock(c: Context): String {
            val locked = c.getSystemService(KeyguardManager::class.java)
            try {
                c.getSystemService(DevicePolicyManager::class.java).lockNow()
            } catch (_: SecurityException) {
                return "failed"
            }
            if (!locked.isDeviceSecure) return "no_pin"
            repeat(30) {
                if (locked.isDeviceLocked) return "locked"
                Thread.sleep(100)
            }
            return "failed"
        }
    }
}

/** Protection comes back by itself after a restart or an update. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) GuardService.start(context)
    }
}
