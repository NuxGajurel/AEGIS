package np.aegis.app

import android.content.Context

/** The phone's key and what it last did. App-private and never backed up. */
class Store(context: Context) {
    private val p = context.getSharedPreferences("aegis", Context.MODE_PRIVATE)

    var token: String?
        get() = p.getString("token", null)
        set(v) = p.edit().run { if (v == null) clear() else putString("token", v) }.apply()

    /** The last lock order carried out, so it isn't repeated if the answer got lost. */
    var lock: Long
        get() = p.getLong("lock", 0)
        set(v) = p.edit().putLong("lock", v).apply()
    var result: String
        get() = p.getString("result", "failed")!!
        set(v) = p.edit().putString("result", v).apply()

    var ask: Long
        get() = p.getLong("ask", 0)
        set(v) = p.edit().putLong("ask", v).apply()
}
