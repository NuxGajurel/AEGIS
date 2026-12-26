package np.aegis.app

import android.app.Activity
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

// Black on white, like the website.

const val INK = 0xFF111111.toInt()
const val MUTE = 0xFF5A5A5A.toInt()
const val ALARM = 0xFFC8102E.toInt()

fun Activity.dp(n: Int) = (n * resources.displayMetrics.density).toInt()

fun Activity.column() = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL
    setPadding(dp(20), dp(32), dp(20), dp(32))
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT)
}

fun Activity.label(text: String, size: Float, bold: Boolean = false, color: Int = INK) = TextView(this).apply {
    this.text = text
    textSize = size
    setTextColor(color)
    if (bold) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    if (size > 24) isAccessibilityHeading = true
    setPadding(0, 0, 0, dp(4))
}

fun Activity.button(text: String, solid: Boolean, tap: () -> Unit) = Button(this).apply {
    this.text = text
    isAllCaps = false
    textSize = 16f
    stateListAnimator = null
    typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    setTextColor(if (solid) Color.WHITE else INK)
    background = GradientDrawable().apply { cornerRadius = dp(4).toFloat(); color = ColorStateList.valueOf(if (solid) INK else Color.WHITE); setStroke(dp(1), INK) }
    setPadding(dp(20), 0, dp(20), 0)
    minHeight = dp(48)
    layoutParams = LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = dp(12); gravity = Gravity.START }
    setOnClickListener { tap() }
}

/** A full-width button for the one decision on the screen. */
fun Button.big(fill: Int? = null) = apply {
    val d = resources.displayMetrics.density
    textSize = 20f
    minHeight = (d * 72).toInt()
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = (d * 20).toInt() }
    if (fill != null) background = GradientDrawable().apply { cornerRadius = d * 4; setColor(fill) }
}

/** Android draws apps behind the status bar and keyboard, so make room for both. */
fun View.padForBars() = setOnApplyWindowInsetsListener { v, i ->
    if (android.os.Build.VERSION.SDK_INT >= 30) {
        val b = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
        v.setPadding(b.left, b.top, b.right, b.bottom)
        WindowInsets.CONSUMED
    } else {
        @Suppress("DEPRECATION") v.setPadding(i.systemWindowInsetLeft, i.systemWindowInsetTop, i.systemWindowInsetRight, i.systemWindowInsetBottom)
        @Suppress("DEPRECATION") i.consumeSystemWindowInsets()
    }
}
