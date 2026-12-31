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
    val term = fold(filter.query.bounded(128))
    val sender = fold(filter.sender.bounded(128))
    val ranked = filter.sort == "relevant" && term.isNotEmpty()
    val ascending = filter.sort == "oldest"
    val order = if (ascending) "ASC" else "DESC"
    val cmp = if (ascending) ">" else "<"
    val args = mutableListOf<String>()

    fun select(chat: Boolean): String {
        val time = if (chat) "m.sent" else "n.posted"
        val body = if (chat) "m.terms" else "n.terms"
        val conditions = mutableListOf("1")
        fun where(sql: String, vararg values: Any) {
            conditions.add(sql)
            args.addAll(values.map { it.toString() })
        }
        val kind = kindSql(chat)
        val score = if (ranked) {
            args.addAll(listOf(term, term))
            "CASE WHEN instr($body,?)=1 THEN 2 WHEN instr($body,?)>0 THEN 1 ELSE 0 END"
        } else "0"
        if (!chat) where("NOT EXISTS(SELECT 1 FROM messages WHERE parent=n.id)")
        if (filter.thread.isNotEmpty()) {
            require(filter.source.isNotEmpty())
            where("n.thread=?", filter.thread)
        }
        val favorite = if (chat) "max(n.favorite,m.starred)" else "n.favorite"
        val ordinal = if (chat) "m.ordinal" else "-1"
        if (filter.favorites) where("$favorite=1")
        if (filter.folder>0) where("""EXISTS(SELECT 1 FROM membership f
            WHERE f.parent=n.id AND f.ordinal=$ordinal AND f.folder=?)""",filter.folder)
        if (filter.source.isNotBlank()) where("n.packageName=?", filter.source)
        if (filter.start > 0) where("$time>=?", filter.start)
        if (filter.end > 0) where("$time<?", filter.end)
        if (filter.beforeId > 0 && !ranked) {
            if (chat) where("(m.sent,m.parent,m.ordinal)$cmp(?,?,?)",
                filter.before, filter.beforeId, filter.beforeOrdinal)
            else where("(n.posted,n.id)$cmp(?,?)", filter.before, filter.beforeId)
        }
        when (filter.content) {
            "chats" -> if (!chat) where("0")
            "alerts" -> if (chat) where("0")
            "links" -> where("($body LIKE '%https://%' OR $body LIKE '%http://%' OR $body LIKE '%www.%')")
            "codes", "payments", "orders", "mail", "system", "other" -> where("($kind)=?",filter.content)
            "numbers" -> where("$body GLOB '*[0-9]*'")
            "picture" -> where("EXISTS(SELECT 1 FROM media WHERE (parent=n.id OR linked=n.id) AND kind IN ('photo','gif','sticker'))")
        }
        if (sender.isNotEmpty()) {
            if (chat) where("instr(m.author,?)>0", sender) else where("0")
        }
        if (term.isNotEmpty()) {
            // Search the current preview only on the latest message, never on every older row.
            // The first author field can contain the most recent sender ("Group: Maya").
            // Only the conversation part belongs to every message in the group.
            val conversation = """CASE
                WHEN n.conversation IS NOT NULL AND instr(n.author,char(10))>0
                    THEN substr(n.author,instr(n.author,char(10))+1)
                WHEN n.conversation IS NOT NULL OR m.sender IS NULL THEN n.author
                ELSE '' END"""
            if (chat) where("""(instr(a.terms,?) OR instr(m.author,?) OR instr(m.terms,?)
                OR instr($conversation,?) OR (instr(n.terms,?) AND m.ordinal=(
                    SELECT max(ordinal) FROM messages WHERE parent=n.id)))""",term,term,term,term,term)
            else where("(instr(a.terms,?) OR instr(n.author,?) OR instr(n.terms,?))",term,term,term)
        }
        val fields = if (chat) "m.ordinal, substr(m.sender,1,180) AS sender, substr(m.body,1,320) AS messageBody"
            else "-1 AS ordinal, NULL AS sender, NULL AS messageBody"
        val media = if (chat) "m.unread, m.portrait, m.mime" else "n.unread, NULL AS portrait, NULL AS mime"
        val source = if (chat) "messages m JOIN notifications n ON n.id=m.parent" else "notifications n"
        return """SELECT n.id,n.packageName,a.label,a.appIcon,n.largeIcon,n.smallIcon,n.isGroup,$media,$time AS posted,$favorite AS favorite,$score AS score,$kind AS kind,
            substr(n.title,1,180) AS title,substr(n.conversation,1,180) AS conversation,
            substr(coalesce(n.body,n.expanded,n.summary),1,320) AS body,$fields
            FROM $source JOIN applications a ON a.packageName=n.packageName
            WHERE ${conditions.joinToString(" AND ")}"""
    }

    val union = select(false) + " UNION ALL " + select(true)
    val sql = if (!ranked) union else {
        val cursor = if (filter.beforeId > 0) {
            args.addAll(listOf(filter.score,filter.before,filter.beforeId,filter.beforeOrdinal).map { it.toString() })
            " WHERE (score,posted,id,ordinal)<(CAST(? AS INTEGER),?,?,CAST(? AS INTEGER))"
        } else ""
        "SELECT * FROM ($union)$cursor"
    }
    val priority = if (ranked) "score DESC," else ""
    val bounded = "$sql ORDER BY ${priority}posted $order,id $order,ordinal $order LIMIT 40"
    // A picture belongs to the notification window, never to an inferred individual message.
    val page = rows("""SELECT p.*, CASE WHEN p.ordinal=-1 OR
        p.ordinal=(SELECT max(ordinal) FROM messages WHERE parent=p.id)
        THEN EXISTS(SELECT 1 FROM media WHERE parent=p.id OR linked=p.id) ELSE 0 END AS hasMedia
        FROM ($bounded) p ORDER BY ${priority}posted $order,id $order,ordinal $order""",*args.toTypedArray())
    if (filter.beforeId != 0L || page.isEmpty()) return page
    val count = if (page.size < 40) page.size.toDouble() else
        rows("SELECT count(*) AS total FROM ($sql)",*args.toTypedArray()).single()["total"]
    return listOf(page.first() + ("matches" to count)) + page.drop(1)
}
