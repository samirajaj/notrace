package me.samirajaj.notrace

import android.app.Notification
import android.graphics.Bitmap
import android.os.Build
import android.service.notification.StatusBarNotification
import java.io.ByteArrayOutputStream

@Suppress("DEPRECATION") // Bundle access on API 27 through 32
internal fun parseNotification(sbn: StatusBarNotification): Snapshot {
    val notification = sbn.notification
    val extras = notification.extras
    fun text(key: String, limit: Int = 4096) =
        runCatching { extras?.getCharSequence(key).bounded(limit) }.getOrNull()

    val messages = runCatching {
        if (Build.VERSION.SDK_INT < 30) return@runCatching emptyList<Message>()
        val bundles = extras?.getParcelableArray(Notification.EXTRA_MESSAGES) ?: return@runCatching emptyList()
        Notification.MessagingStyle.Message.getMessagesFromBundleArray(bundles.takeLast(25).toTypedArray())
            .map { Message(it.senderPerson?.name.bounded(256), it.text.bounded(), it.timestamp) }
    }.getOrDefault(emptyList())
    val lines = runCatching {
        extras?.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.take(20)
            ?.mapNotNull { it.bounded(512) }?.joinToString("\n").bounded(8192)
    }.getOrNull()
    val picture = runCatching {
        val bitmap = extras?.get(Notification.EXTRA_PICTURE) as? Bitmap ?: return@runCatching null
        if (bitmap.isRecycled || bitmap.width !in 1..2048 || bitmap.height !in 1..2048 ||
            bitmap.byteCount !in 1..8_388_608) return@runCatching null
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
    )
}
