package me.samirajaj.notrace

import android.database.Cursor
import android.database.sqlite.SQLiteDatabase

internal fun SQLiteDatabase.rows(sql: String, vararg args: String): List<Row> =
    rawQuery(sql, args).use { cursor ->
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

internal fun SQLiteDatabase.timeline(filter: Filter): List<Row> {
    val args = mutableListOf<String>()
    fun select(chat: Boolean): String {
        val time = if (chat) "m.sent" else "n.posted"
        val conditions = mutableListOf("1")
        fun where(sql: String, vararg values: Any) {
            conditions.add(sql)
            args.addAll(values.map { it.toString() })
        }
        if (!chat) where("NOT EXISTS(SELECT 1 FROM messages WHERE parent=n.id)")
        if (filter.thread.isNotEmpty()) {
            require(filter.source.isNotEmpty())
            where("n.thread=?", filter.thread)
        }
        if (filter.favorites) where("n.favorite=1")
        if (filter.source.isNotBlank()) where("n.packageName=?", filter.source)
        if (filter.start > 0) where("$time>=?", filter.start)
        if (filter.end > 0) where("$time<?", filter.end)
        if (filter.beforeId > 0) {
            if (chat) {
                where("(m.sent,m.parent,m.ordinal)<(?,?,?)",
                    filter.before, filter.beforeId, filter.beforeOrdinal)
            } else {
                where("(n.posted,n.id)<(?,?)", filter.before, filter.beforeId)
            }
        }
        filter.query.bounded(128)?.let { q ->
            val literal = "%" + q.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%"
            fun match(vararg fields: String): String {
                args.addAll(List(fields.size) { literal })
                return fields.joinToString(" OR ") { "$it LIKE ? ESCAPE '!'" }
            }
            val shared = match("a.label", "n.conversation")
            val preview = match("n.title", "n.body", "n.expanded", "n.summary", "n.subtext")
            if (chat) {
                val message = match("m.sender", "m.body")
                where("""($shared OR (($preview) AND m.ordinal=(
                    SELECT max(ordinal) FROM messages WHERE parent=n.id)) OR $message)""")
            } else where("($shared OR $preview)")
        }
        val fields = if (chat) "m.ordinal, substr(m.sender,1,180) AS sender, substr(m.body,1,320) AS messageBody"
            else "-1 AS ordinal, NULL AS sender, NULL AS messageBody"
        val source = if (chat) "messages m JOIN notifications n ON n.id=m.parent" else "notifications n"
        return """SELECT n.id,n.packageName,a.label,$time AS posted,n.favorite,
            substr(n.title,1,180) AS title,substr(n.conversation,1,180) AS conversation,
            substr(coalesce(n.body,n.expanded,n.summary),1,320) AS body,$fields
            FROM $source JOIN applications a ON a.packageName=n.packageName
            WHERE ${conditions.joinToString(" AND ")}"""
    }

    // Merge both timelines with a single cursor, including ties inside one notification.
    val plain = select(false)
    val chats = select(true)
    return rows("""$plain UNION ALL $chats ORDER BY posted DESC,id DESC,ordinal DESC LIMIT 40""",
        *args.toTypedArray())
}
