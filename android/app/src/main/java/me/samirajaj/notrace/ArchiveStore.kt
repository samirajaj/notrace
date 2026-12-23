package me.samirajaj.notrace

import android.content.ContentValues
import me.samirajaj.notrace.cloud.CloudQueue
import android.content.Context
import android.database.Cursor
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

    private fun query(sql: String, vararg args: String): List<Row> =
        db.rawQuery(sql, args).use { cursor ->
            val names = cursor.columnNames
            buildList {
                while (cursor.moveToNext()) {
                    val row = mutableMapOf<String, Any?>()
                    names.forEachIndexed { i, column ->
                        row[column] = when (cursor.getType(i)) {
                            Cursor.FIELD_TYPE_NULL -> null
                            Cursor.FIELD_TYPE_INTEGER -> cursor.getDouble(i)
                            Cursor.FIELD_TYPE_FLOAT -> cursor.getDouble(i)
                            else -> cursor.getString(i)
                        }
                    }
                    add(row)
                }
            }
        }

    fun sources() = query("SELECT packageName,label,enabled FROM applications ORDER BY label COLLATE NOCASE")

    fun selected(pkg: String) =
        db.compileStatement("SELECT count(*) FROM applications WHERE packageName=? AND enabled=1").use {
            it.bindString(1, pkg)
            it.simpleQueryForLong() == 1L
        }

    fun monitor(pkg: String, label: String, enabled: Boolean) = transaction {
        val values = ContentValues().apply {
            put("label", label)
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
            "onboarded" -> setOf("yes")
            "retention" -> setOf("0", "7", "30", "90")
            else -> emptySet()
        }
        require(value in allowed)
        db.execSQL("INSERT OR REPLACE INTO preferences(key,value) VALUES(?,?)", arrayOf(key, value))
        if (key == "retention") cleanup()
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

    fun save(n: Snapshot, now: Long = System.currentTimeMillis()) {
        if (!selected(n.packageName)) return
        val digest = MessageDigest.getInstance("SHA-256")
        digest.update(n.copy(picture = null).toString().toByteArray())
        n.picture?.let { digest.update(it) }
        val fingerprint = Base64.encodeToString(digest.digest(), Base64.NO_WRAP)
        val previous = query("""SELECT id,fingerprint,posted,filename FROM notifications
            LEFT JOIN attachments ON parent=id WHERE packageName=? AND systemKey=? AND active=1""",
            n.packageName, n.systemKey).firstOrNull()
        if (previous?.get("fingerprint") == fingerprint ||
            (previous != null && previous["posted"] as Double > n.posted)) return

        val file = n.picture?.takeIf { it.size in 1..524288 }?.let { bytes ->
            images.mkdirs()
            val target = File(images, UUID.randomUUID().toString() + ".jpg")
            runCatching { target.writeBytes(bytes); target }.getOrElse { target.delete(); null }
        }
        try {
            transaction {
                val values = ContentValues().apply {
                    put("packageName", n.packageName)
                    put("systemKey", n.systemKey)
                    put("notificationId", n.notificationId)
                    put("tag", n.tag)
                    put("title", n.title)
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
                val id = if (previous == null) {
                    values.put("captured", now)
                    db.insertOrThrow("notifications", null, values)
                } else {
                    val id = (previous["id"] as Double).toLong()
                    val where = arrayOf(id.toString())
                    db.update("notifications", values, "id=?", where)
                    db.delete("messages", "parent=?", where)
                    db.delete("attachments", "parent=?", where)
                    id
                }
                n.messages.forEachIndexed { index, message ->
                    db.execSQL("INSERT INTO messages VALUES(?,?,?,?,?)",
                        arrayOf<Any?>(id, index, message.sender, message.body, message.sent))
                }
                file?.let {
                    db.execSQL("INSERT INTO attachments VALUES(?,?,?)", arrayOf<Any>(id, it.name, it.length()))
                }
            }
        } catch (error: Exception) {
            file?.delete()
            throw error
        }
        (previous?.get("filename") as? String)?.let { File(images, it).delete() }
    }

    fun page(filter: Filter): List<Row> {
        val conditions = mutableListOf("1")
        val args = mutableListOf<String>()
        fun add(expression: String, vararg values: Any) {
            conditions.add(expression)
            args.addAll(values.map { it.toString() })
        }
        if (filter.favorites) add("favorite=1")
        if (filter.source.isNotBlank()) add("packageName=?", filter.source)
        if (filter.start > 0) add("posted>=?", filter.start)
        if (filter.end > 0) add("posted<?", filter.end)
        if (filter.beforeId > 0) add("(posted<? OR (posted=? AND id<?))",
            filter.before, filter.before, filter.beforeId)
        filter.query.bounded(128)?.let { q ->
            val literal = "%" + q.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%"
            val fields = listOf("label", "title", "body", "expanded", "summary", "subtext", "conversation")
            val like = fields.joinToString(" OR ") { "$it LIKE ? ESCAPE '!'" }
            add("($like OR EXISTS(SELECT 1 FROM messages WHERE parent=id AND " +
                "(sender LIKE ? ESCAPE '!' OR body LIKE ? ESCAPE '!')))",
                *Array(fields.size + 2) { literal })
        }
        return query("""SELECT id,packageName,label,posted,favorite,substr(title,1,180) AS title,
            substr(coalesce(body,expanded,summary),1,320) AS body FROM notifications
            JOIN applications USING(packageName) WHERE ${conditions.joinToString(" AND ")}
            ORDER BY posted DESC,id DESC LIMIT 40""", *args.toTypedArray())
    }

    fun detail(id: Long): Row {
        val key = id.toString()
        val row = query("""SELECT notifications.*,label,filename FROM notifications JOIN applications
            USING(packageName) LEFT JOIN attachments ON parent=id WHERE id=?""", key).single()
        val picture = (row["filename"] as? String)?.let { File(images, it) }?.takeIf { it.exists() }
        return row.minus(listOf("filename", "fingerprint", "active")) + mapOf(
            "messages" to query("SELECT sender,body,sent FROM messages WHERE parent=? ORDER BY ordinal", key),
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
        val days = preferences()["retention"]?.toLongOrNull() ?: 0
        val deleted = days > 0 && db.delete("notifications", "updated<?",
            arrayOf((now - days * 86400000L).toString())) > 0
        if (!swept || deleted) sweep()
    }

    internal fun sweep() {
        val kept = query("SELECT filename FROM attachments").map { it["filename"] }.toHashSet()
        images.listFiles()?.filterNot { it.name in kept }?.forEach { it.delete() }
        swept = true
    }

    fun stats(): Row {
        val file = context.getDatabasePath(helper.databaseName)
        val size = listOf("", "-wal", "-shm", "-journal").sumOf { File(file.path + it).length() } +
            (images.listFiles()?.sumOf { it.length() } ?: 0)
        return mapOf(
            "bytes" to size.toDouble(),
            "total" to query("SELECT count(*) AS total FROM notifications").single()["total"],
            "apps" to query("""SELECT packageName,label,count(*) AS total FROM notifications
                JOIN applications USING(packageName) GROUP BY packageName ORDER BY total DESC"""),
            "days" to query("""SELECT date(posted/1000,'unixepoch','localtime') AS day,count(*) AS total
                FROM notifications GROUP BY day ORDER BY day DESC LIMIT 7""")
        )
    }
}
