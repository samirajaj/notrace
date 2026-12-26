package me.samirajaj.notrace

import android.content.ContentValues
import me.samirajaj.notrace.cloud.CloudQueue
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.util.Base64
import java.io.File
import java.security.MessageDigest
import java.util.UUID

internal typealias Row = Map<String, Any?>

internal class ArchiveStore(
    private val context: Context,
    private val helper: ArchiveSchema = ArchiveSchema(context),
) {
    private val db get() = helper.writableDatabase
    val collections = Collections { db }
    val cloud = CloudQueue { db }
    private val images = File(context.filesDir, helper.databaseName + "-pictures")
    private var swept = false

    private inline fun <T> transaction(block: () -> T): T {
        db.beginTransaction()
        try {
            return block().also { db.setTransactionSuccessful() }
        } finally {
            db.endTransaction()
        }
    }

    private fun query(sql: String, vararg args: String) = db.rows(sql, *args)

    fun sources() = query("""SELECT packageName,label,enabled,
        coalesce((SELECT value FROM preferences WHERE key='keep:'||packageName),'inherit') AS retention
        FROM applications ORDER BY label COLLATE NOCASE""")

    fun selected(pkg: String) =
        db.compileStatement("SELECT count(*) FROM applications WHERE packageName=? AND enabled=1").use {
            it.bindString(1, pkg)
            it.simpleQueryForLong() == 1L
        }

    fun monitor(pkg: String, label: String, enabled: Boolean) = transaction {
        val values = ContentValues().apply {
            put("label", label)
            put("terms", terms(label,pkg))
            put("enabled", enabled)
        }
        if (db.update("applications", values, "packageName=?", arrayOf(pkg)) == 0) {
            values.put("packageName", pkg)
            db.insertOrThrow("applications", null, values)
        }
        if (!enabled) db.execSQL("UPDATE notifications SET active=0 WHERE packageName=?", arrayOf(pkg))
    }

    fun preferences(): Map<String, String> = query("SELECT key,value FROM preferences")
        .associate { it["key"] as String to it["value"] as String }

    fun preference(key: String, value: String) {
        val allowed = when (key) {
            "theme" -> setOf("system", "dark", "light")
            "language" -> setOf("en", "ar")
            "expireCodes", "categories", "private", "autoRead" -> setOf("yes","no")
            "inboxOrder" -> setOf("recent", "app")
            "density" -> setOf("compact", "comfortable")
            "textSize" -> setOf("normal", "large")
            "onboarded" -> setOf("yes")
            "retention" -> setOf("0", "7", "30", "90")
            else -> if (key.startsWith("keep:") && query(
                "SELECT 1 FROM applications WHERE packageName=?",key.removePrefix("keep:")
            ).isNotEmpty()) setOf("inherit","0","7","30","90") else emptySet()
        }
        require(value in allowed)
        db.execSQL("INSERT OR REPLACE INTO preferences(key,value) VALUES(?,?)", arrayOf(key, value))
        if (key == "retention" || key.startsWith("keep:") || key == "expireCodes") cleanup()
    }

    fun removed(pkg: String, key: String) {
        db.execSQL("UPDATE notifications SET active=0 WHERE packageName=? AND systemKey=? AND active=1",
            arrayOf(pkg, key))
    }

    // No new content is read during reconnection. Close keys removed while unbound.
    fun reconcile(keys: Set<String>) = transaction {
        for (row in query("SELECT packageName,systemKey FROM notifications WHERE active=1")) {
            val key = row["systemKey"] as String
            if (key !in keys) removed(row["packageName"] as String, key)
        }
    }

    // The expiry index also covers the latest committed capture, including updates.
    fun lastSaved(): Long = db.compileStatement(
        "SELECT coalesce(max(updated), 0) FROM notifications"
    ).use { it.simpleQueryForLong() }

    fun save(n: Snapshot, now: Long = System.currentTimeMillis()): Boolean {
        if (!selected(n.packageName)) return false
        val digest = MessageDigest.getInstance("SHA-256")
        digest.update(n.copy(picture = null).toString().toByteArray())
        n.picture?.let { digest.update(it) }
        val fingerprint = Base64.encodeToString(digest.digest(), Base64.NO_WRAP)
        val previous = query("""SELECT id,fingerprint,posted,filename,conversation,thread,title,category FROM notifications
            LEFT JOIN attachments ON parent=id WHERE packageName=? AND systemKey=? AND active=1""",
            n.packageName, n.systemKey).firstOrNull()
        if (previous?.get("fingerprint") == fingerprint ||
            (previous != null && previous["posted"] as Double > n.posted)) return false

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
        // Suppress capture only for an exact, app-scoped identity. Names are never exclusion keys.
        val identity = shortcut ?: former?.takeUnless { changedChat }
        if (identity != null && query("""SELECT 1 FROM thread_options
                WHERE packageName=? AND thread=? AND excluded=1""",n.packageName,identity).isNotEmpty()) return false
        val current = if (changedChat) null else (previous?.get("id") as? Double)?.toLong()
        val window = db.newWindow(n, shortcut, current) ?: return false
        val file = n.picture?.takeIf { it.size in 1..524288 }?.let { bytes ->
            images.mkdirs()
            val target = File(images, UUID.randomUUID().toString() + ".jpg")
            runCatching { target.writeBytes(bytes); target }.getOrElse { target.delete(); null }
        }
        try {
            transaction {
                if (query("SELECT appIcon FROM applications WHERE packageName=?", n.packageName)
                        .single()["appIcon"] == null) {
                    val icon = runCatching { context.packageManager.getApplicationIcon(n.packageName) }.getOrNull()
                    db.keep(thumbnail(icon))?.let {
                        db.execSQL("UPDATE applications SET appIcon=? WHERE packageName=?", arrayOf(it, n.packageName))
                    }
                }
                val values = ContentValues().apply {
                    put("packageName", n.packageName)
                    put("largeIcon", db.keep(n.large))
                    put("smallIcon", db.keep(n.small))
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
                if (changedChat) removed(n.packageName, n.systemKey)
                val id = if (previous == null || changedChat) {
                    values.put("captured", now)
                    db.insertOrThrow("notifications", null, values).also { inserted ->
                        db.execSQL("UPDATE notifications SET thread=? WHERE id=?",
                            arrayOf<Any>(shortcut ?: "n:$inserted", inserted))
                    }
                } else {
                    val id = (previous["id"] as Double).toLong()
                    val where = arrayOf(id.toString())
                    db.update("notifications", values, "id=?", where)
                    db.delete("attachments", "parent=?", where)
                    id
                }
                db.appendMessages(id, window, now)
                file?.let {
                    db.execSQL("INSERT INTO attachments VALUES(?,?,?)", arrayOf<Any>(id, it.name, it.length()))
                }
            }
        } catch (error: Exception) {
            file?.delete()
            throw error
        }
        if (!changedChat) {
            (previous?.get("filename") as? String)?.let { File(images, it).delete() }
        }
        return true
    }

    fun threads(source: String, query: String, offset: Int, filter: String = "") =
        db.threads(source, query, offset, filter, byApp = preferences()["inboxOrder"] == "app")

    fun threadFor(notificationId: Long) =
        db.threads("", "", 0, "", notificationId = notificationId).single()

    fun thumbnailUri(key: String) = query("SELECT png FROM icons WHERE key=?", key)
        .firstOrNull()?.get("png")?.let { "data:image/png;base64,$it" }.orEmpty()

    fun mark(items: List<ItemKey>, read: Boolean) = transaction {
        require(items.size in 1..100)
        for ((id, ordinal) in items.distinct()) {
            val state = if (read) 0 else 1
            if (ordinal >= 0) db.execSQL("UPDATE messages SET unread=? WHERE parent=? AND ordinal=?",
                arrayOf<Any>(state, id, ordinal))
            else db.execSQL("UPDATE notifications SET unread=? WHERE id=?", arrayOf<Any>(state, id))
        }
    }

    fun readThread(pkg: String, thread: String) = transaction {
        val scope = "SELECT id FROM notifications WHERE packageName=? AND thread=?"
        val args = arrayOf(pkg, thread)
        db.execSQL("UPDATE messages SET unread=0 WHERE unread=1 AND parent IN ($scope)", args)
        db.execSQL("UPDATE notifications SET unread=0 WHERE packageName=? AND thread=?", args)
    }

    fun threadOption(pkg: String, thread: String, field: String, value: Boolean) = transaction {
        db.threadOption(pkg, thread, field, value)
    }

    fun resetExclusions() {
        db.execSQL("UPDATE thread_options SET excluded=0 WHERE excluded=1")
        db.execSQL("""DELETE FROM thread_options WHERE pinned=0 AND excluded=0""")
    }

    fun page(filter: Filter) = db.timeline(filter)

    fun detail(id: Long, ordinal: Long = -1): Row {
        val key = id.toString()
        val row = query("""SELECT notifications.*,label,appIcon,filename FROM notifications JOIN applications
            USING(packageName) LEFT JOIN attachments ON parent=id WHERE id=?""", key).single()
        val picture = (row["filename"] as? String)?.let { File(images, it) }?.takeIf { it.exists() }
        val messages = if (ordinal < 0) emptyList() else query(
            "SELECT sender,body,sent,captured,starred,portrait,mime,unread FROM messages WHERE parent=? AND ordinal=?", key, ordinal.toString()
        ).also { check(it.size == 1) }
        return row.minus(listOf("filename", "fingerprint", "active", "terms", "author", "thread")) + mapOf(
            "messages" to messages,
            "picture" to picture?.toURI()?.toString(),
        )
    }

    fun star(id: Long, favorite: Boolean) {
        db.execSQL("UPDATE notifications SET favorite=? WHERE id=?", arrayOf(if (favorite) 1 else 0, id))
    }

    fun delete(id: Long?) {
        if (id == null) db.delete("notifications", null, null)
        else db.delete("notifications", "id=?", arrayOf(id.toString()))
        sweep()
    }

    fun cleanup(now: Long = System.currentTimeMillis()) {
        val prefs = preferences()
        val needed = prefs["expireCodes"] == "yes" || (prefs["retention"] ?: "0") != "0" ||
            prefs.keys.any { it.startsWith("keep:") }
        val deleted = needed && transaction { db.expires(now,prefs) }
        if (!swept || deleted) sweep()
    }

    internal fun sweep() {
        db.sweepIcons()
        val kept = query("SELECT filename FROM attachments").map { it["filename"] }.toHashSet()
        images.listFiles()?.filterNot { it.name in kept }?.forEach { it.delete() }
        swept = true
    }

    fun stats(): Row = db.statistics(context.getDatabasePath(helper.databaseName), images)
}
