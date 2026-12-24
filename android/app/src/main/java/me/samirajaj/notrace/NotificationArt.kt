package me.samirajaj.notrace

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.Icon
import android.util.Base64
import androidx.core.graphics.drawable.IconCompat
import java.io.ByteArrayOutputStream
import java.security.MessageDigest

internal fun digest(value: String): String = Base64.encodeToString(
    MessageDigest.getInstance("SHA-256").digest(value.toByteArray()),
    Base64.NO_WRAP or Base64.URL_SAFE or Base64.NO_PADDING,
)

internal data class Thumbnail(val key: String, val png: String) {
    override fun toString() = key
}

internal fun thumbnail(drawable: Drawable?): Thumbnail? = runCatching {
    if (drawable == null) return null
    if (drawable is BitmapDrawable && !safeBitmap(drawable.bitmap)) return null
    val scaled = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
    drawable.setBounds(0, 0, 96, 96)
    drawable.draw(Canvas(scaled))
    val stream = ByteArrayOutputStream()
    if (!scaled.compress(Bitmap.CompressFormat.PNG, 100, stream) || stream.size() > 49152) return null
    val png = Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
    Thumbnail(digest(png), png)
}.getOrNull()

internal fun safeBitmap(bitmap: Bitmap) =
    !bitmap.isRecycled && bitmap.width in 1..2048 && bitmap.height in 1..2048 &&
        bitmap.byteCount in 1..8_388_608

// A notification can contain arbitrary URIs. Only use embedded pixels or the publisher's resources.
internal class NotificationArt(private val context: Context?, private val pkg: String) {
    private val cache = mutableMapOf<IconCompat, Thumbnail?>()

    fun read(icon: Icon?) = runCatching {
        icon?.let { read(IconCompat.createFromIcon(it)) }
    }.getOrNull()

    fun read(icon: IconCompat?): Thumbnail? {
        val owner = context ?: return null
        if (icon == null) return null
        if (cache.containsKey(icon)) return cache[icon]
        if (cache.size >= 16) return null
        val image = runCatching {
            when (icon.type) {
                IconCompat.TYPE_BITMAP, IconCompat.TYPE_ADAPTIVE_BITMAP -> Unit
                IconCompat.TYPE_RESOURCE -> if (icon.resPackage != pkg) return@runCatching null
                else -> return@runCatching null
            }
            thumbnail(icon.loadDrawable(owner))
        }.getOrNull()
        cache[icon] = image
        return image
    }
}
