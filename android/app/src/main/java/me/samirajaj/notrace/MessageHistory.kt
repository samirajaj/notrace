package me.samirajaj.notrace

import android.app.Notification
import android.database.sqlite.SQLiteDatabase

internal fun installMessageHistory(db: SQLiteDatabase) {
    db.execSQL("ALTER TABLE messages ADD COLUMN captured REAL NOT NULL DEFAULT 0")
    db.execSQL("""UPDATE messages SET
        captured=(SELECT updated FROM notifications WHERE id=parent),
        sent=CASE WHEN sent>0 THEN sent ELSE (SELECT posted FROM notifications WHERE id=parent) END""")
    db.execSQL("""INSERT INTO messages(parent,ordinal,sender,body,sent,captured)
        SELECT id,0,title,coalesce(body,expanded),posted,updated FROM notifications
        WHERE category=? AND coalesce(body,expanded) IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM messages WHERE parent=id)""", arrayOf(Notification.CATEGORY_MESSAGE))
    db.execSQL("CREATE INDEX message_time ON messages(sent DESC,parent DESC,ordinal DESC)")
    db.execSQL("CREATE INDEX message_identity ON messages(parent,sent)")
    db.execSQL("CREATE INDEX message_expiry ON messages(captured)")
}

internal fun SQLiteDatabase.appendMessages(id: Long, snapshot: Snapshot, now: Long) {
    if (snapshot.messages.isEmpty() && snapshot.category != Notification.CATEGORY_MESSAGE) return
    val key = arrayOf(id.toString())
    var ordinal = compileStatement("SELECT coalesce(max(ordinal),-1)+1 FROM messages WHERE parent=?").use {
        it.bindLong(1, id)
        it.simpleQueryForLong()
    }
    fun insert(message: Message) {
        execSQL("""INSERT INTO messages(parent,ordinal,sender,body,sent,captured,author,terms,
            unread,portrait,person,mime) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""", arrayOf<Any?>(id, ordinal++, message.sender, message.body,
                message.sent, now, fold(message.sender), fold(message.body),
                if (message.contextOnly) 0 else 1, keep(message.portrait), message.identity, message.mime))
    }

    if (snapshot.messages.isEmpty()) {
        val body = snapshot.body ?: snapshot.expanded ?: return
        val repeated = rawQuery("""SELECT sender,body FROM messages WHERE parent=?
            ORDER BY ordinal DESC LIMIT 1""", key).use {
            it.moveToFirst() && it.getString(0) == snapshot.title && it.getString(1) == body
        }
        if (!repeated) insert(Message(snapshot.title, body, snapshot.posted))
        return
    }

    // A sliding window may repeat a message several times, even with identical timestamps.
    val occurrences = mutableMapOf<Message, Int>()
    compileStatement("""SELECT count(*) FROM messages
        WHERE parent=? AND sent=? AND sender IS ? AND body IS ?""").use { count ->
        for (raw in snapshot.messages) {
            val message = if (raw.sent in 1..8640000000000000L) raw else raw.copy(sent = snapshot.posted)
            val key = Message(message.sender, message.body, message.sent)
            val occurrence = (occurrences[key] ?: 0) + 1
            occurrences[key] = occurrence
            count.bindLong(1, id)
            count.bindLong(2, message.sent)
            if (message.sender == null) count.bindNull(3) else count.bindString(3, message.sender)
            if (message.body == null) count.bindNull(4) else count.bindString(4, message.body)
            if (count.simpleQueryForLong() < occurrence) insert(message)
        }
    }
}
