package me.samirajaj.notrace

import android.content.ContentValues
import android.database.sqlite.SQLiteDatabase
import android.util.Base64
import java.security.MessageDigest

internal fun Snapshot.fingerprint(): String {
    val digest = MessageDigest.getInstance("SHA-256")
    digest.update(copy(picture = null).toString().toByteArray())
    picture?.let { digest.update(it) }
    return Base64.encodeToString(digest.digest(), Base64.NO_WRAP)
}

internal data class ConversationIdentity(val shortcut: String?, val former: String?, val changed: Boolean)

internal fun Snapshot.identify(previous: Row?): ConversationIdentity {
    val n = this
    val previousChat = previous?.get("conversation") as? String
    val shortcut = when {
        n.messages.isEmpty() && n.category != "msg" -> "a:${n.shortcut ?: n.channel ?: n.category.orEmpty()}"
        n.shortcut != null -> "s:${n.shortcut}"
        n.person != null && !n.group -> "p:${n.person}"
        else -> null
    }
    val former = previous?.get("thread") as? String
    val changedChat = if (shortcut != null || former?.startsWith("s:") == true || former?.startsWith("p:") == true) {
        shortcut != former
    } else if (previousChat != null || n.conversation != null) {
        previousChat != n.conversation
    } else {
        // A plain messaging notification can reuse a key for another person.
        previous?.get("category") == "msg" && n.category == "msg" &&
            previous["title"] != null && n.title != null && previous["title"] != n.title
    }
    return ConversationIdentity(shortcut, former, changedChat)
}

internal fun SQLiteDatabase.notificationValues(n: Snapshot, now: Long, fingerprint: String) =
    ContentValues().apply {
        put("packageName", n.packageName)
        put("largeIcon", keep(n.large))
        put("smallIcon", keep(n.small))
        put("isGroup", if (n.group || n.conversation != null) 1 else 0)
        put("metadata", n.metadata)
        put("unread", 1)
        put("systemKey", n.systemKey)
        put("notificationId", n.notificationId)
        put("tag", n.tag)
        put("title", n.title)
        put("author", terms(n.title,n.conversation))
        put("terms", terms(n.body,n.expanded,n.summary,n.subtext))
        put("body", n.body)
        put("expanded", n.expanded)
        put("subtext", n.subtext)
        put("summary", n.summary)
        put("conversation", n.conversation)
        put("category", n.category)
        put("channel", n.channel)
        put("groupKey", n.groupKey)
        put("flags", n.flags)
        put("posted", n.posted)
        put("updated", now)
        put("fingerprint", fingerprint)
    }
