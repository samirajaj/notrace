package me.samirajaj.notrace

import android.app.Notification
import android.content.Context
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import android.graphics.Bitmap
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Icon
import android.os.Build
import android.service.notification.StatusBarNotification
import java.io.ByteArrayOutputStream

private fun linesOf(n: Notification) = runCatching {
    n.extras?.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.take(20)
        ?.mapNotNull { it.bounded(512) }?.joinToString("\n").bounded(8192)
}.getOrNull()

@Suppress("DEPRECATION") // Bundle access on API 27 through 32
internal fun parseNotification(sbn: StatusBarNotification, context: Context? = null): Snapshot {
    val notification = sbn.notification
    val extras = notification.extras
    fun text(key: String, limit: Int = 4096) =
        runCatching { extras?.getCharSequence(key).bounded(limit) }.getOrNull()

    val art = NotificationArt(context, sbn.packageName)
    val style = runCatching {
        NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(notification)
    }.getOrNull()
    val group = runCatching {
        style?.isGroupConversation == true ||
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                extras?.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION) == true)
    }.getOrDefault(false)
    val messages = runCatching {
        if (style == null) return@runCatching emptyList<Message>()
        fun convert(item: NotificationCompat.MessagingStyle.Message, historic: Boolean): Message {
            val person = item.person
            return Message(
                sender = person?.name.bounded(256),
                body = item.text.bounded(),
                sent = item.timestamp,
                portrait = art.read(person?.icon),
                identity = person?.key.bounded(512)?.let(::digest),
                mime = item.dataMimeType.bounded(96),
                contextOnly = historic || person == null,
            )
        }
        val current = style.messages.takeLast(100).map { convert(it, false) }
        val historic = style.historicMessages.takeLast(25).map { convert(it, true) }
        historic + current
    }.getOrDefault(emptyList())
    val direct = if (!group && text(Notification.EXTRA_CONVERSATION_TITLE) == null)
        messages.mapNotNull { it.identity }.distinct().singleOrNull() else null
    val metadata = runCatching {
        val fields = JSONObject()
        fun put(key: String, value: Any?) {
            if (value != null) fields.put(key, value)
        }
        put("ticker", notification.tickerText.bounded(1024))
        put("bigTitle", text(Notification.EXTRA_TITLE_BIG))
        put("lines", linesOf(notification))
        put("eventTime", notification.`when`.takeIf { it in 1..8640000000000000L })
        put("badge", notification.number.takeIf { it > 0 })
        put("progress", extras?.getInt(Notification.EXTRA_PROGRESS_MAX)?.takeIf { it > 0 }?.let {
            "${extras.getInt(Notification.EXTRA_PROGRESS)} / $it"
        })
        put("buttons", notification.actions?.take(8)?.mapNotNull { it.title.bounded(96) }
            ?.joinToString(" · ")?.takeIf { it.isNotBlank() })
        put("timeout", notification.timeoutAfter.takeIf { it > 0 })
        put("visibility", notification.visibility)
        put("priority", notification.priority)
        fields.toString()
    }.getOrNull()
    val lines = linesOf(notification)
    val picture = runCatching {
        val bitmap = extras?.get(Notification.EXTRA_PICTURE) as? Bitmap ?: run {
            if (context == null || Build.VERSION.SDK_INT < 31) return@runCatching null
            val icon = extras?.get(Notification.EXTRA_PICTURE_ICON) as? Icon ?: return@runCatching null
            if (icon.type != Icon.TYPE_BITMAP) return@runCatching null
            (icon.loadDrawable(context) as? BitmapDrawable)?.bitmap ?: return@runCatching null
        }
        if (!safeBitmap(bitmap)) return@runCatching null
        val bytes = ByteArrayOutputStream()
        if (bitmap.compress(Bitmap.CompressFormat.JPEG, 80, bytes) && bytes.size() <= 524288)
            bytes.toByteArray() else null
    }.getOrNull()

    return Snapshot(
        packageName = sbn.packageName,
        systemKey = sbn.key,
        notificationId = sbn.id,
        posted = sbn.postTime,
        tag = sbn.tag.bounded(512),
        title = text(Notification.EXTRA_TITLE) ?: text(Notification.EXTRA_TITLE_BIG),
        body = text(Notification.EXTRA_TEXT) ?: messages.lastOrNull()?.body,
        expanded = text(Notification.EXTRA_BIG_TEXT, 16384) ?: lines,
        subtext = text(Notification.EXTRA_SUB_TEXT),
        summary = text(Notification.EXTRA_SUMMARY_TEXT),
        conversation = text(Notification.EXTRA_CONVERSATION_TITLE),
        shortcut = notification.shortcutId?.takeIf { it.isNotBlank() && it.length <= 512 },
        category = notification.category.bounded(128),
        channel = notification.channelId.bounded(512),
        groupKey = if (sbn.isGroup) sbn.groupKey.bounded(1024) else null,
        flags = notification.flags,
        messages = messages,
        picture = picture,
        large = art.read(notification.getLargeIcon()),
        small = art.read(notification.smallIcon),
        group = group,
        person = direct,
        metadata = metadata,
    )
}
