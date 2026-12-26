package np.aegis.app

import android.app.KeyguardManager
import android.content.Context
import android.hardware.biometrics.BiometricManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.ECGenParameterSpec

/**
 * The key that says yes. It is made inside the phone's secure hardware, can't be copied out, and
 * signs only right after a fingerprint. If a thief adds their own finger, Android destroys it.
 */
object AnswerKey {
    private const val NAME = "aegis-answer"
    private const val FINGER = "aegis-answer-finger"
    private val store get() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    fun finger(c: Context) = c.getSystemService(BiometricManager::class.java).let {
        if (Build.VERSION.SDK_INT >= 30) it.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS
        else @Suppress("DEPRECATION") (it.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS)
    }

    /** True when the key opens with a fingerprint only. */
    fun bio() = store.containsAlias(FINGER)

    /** The public half, making the pair if needed. Null when this phone has no way to protect it. */
    fun publicKey(c: Context): JSONObject? {
        val finger = finger(c)
        // A fingerprint was added since: move up from the PIN to the finger.
        if (finger && store.containsAlias(NAME)) store.deleteEntry(NAME)
        val alias = if (finger) FINGER else NAME
        if (finger && usable() == null) store.deleteEntry(FINGER)
        if (!store.containsAlias(alias)) {
            if (!finger && (Build.VERSION.SDK_INT < 30 || !c.getSystemService(KeyguardManager::class.java).isDeviceSecure)) return null
            val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .setUserAuthenticationRequired(true)
            if (finger) spec.setInvalidatedByBiometricEnrollment(true)
            if (Build.VERSION.SDK_INT >= 30) spec.setUserAuthenticationParameters(0, if (finger) KeyProperties.AUTH_BIOMETRIC_STRONG else KeyProperties.AUTH_DEVICE_CREDENTIAL)
            KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore").run { initialize(spec.build()); generateKeyPair() }
        }
        val pub = store.getCertificate(alias)?.publicKey?.encoded ?: return null
        return JSONObject().put("pub", Base64.encodeToString(pub, Base64.NO_WRAP)).put("bio", finger)
    }

    /** Ready to sign once the fingerprint is given. Null if the key is gone, for example after a new finger was added. */
    fun usable(): Signature? = try {
        val s = store
        (s.getKey(if (s.containsAlias(FINGER)) FINGER else NAME, null) as? PrivateKey)?.let { k -> Signature.getInstance("SHA256withECDSA").apply { initSign(k) } }
    } catch (_: java.security.GeneralSecurityException) {
        null
    }
}
