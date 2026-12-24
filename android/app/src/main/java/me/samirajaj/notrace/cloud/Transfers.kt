package me.samirajaj.notrace.cloud

import android.database.sqlite.SQLiteDatabase
import me.samirajaj.notrace.digest
import me.samirajaj.notrace.rows
import org.json.JSONArray
import org.json.JSONObject

internal fun installTransfers(db: SQLiteDatabase) {
    // Existing links keep their original, preview-only consent.
    db.execSQL("ALTER TABLE cloud_link ADD COLUMN inbox INTEGER NOT NULL DEFAULT 0")
    db.execSQL("""CREATE TABLE cloud_events(
        parent INTEGER NOT NULL REFERENCES cloud_items(local) ON DELETE CASCADE,
        ordinal INTEGER NOT NULL, PRIMARY KEY(parent,ordinal))""")
    for ((event, item) in listOf("INSERT" to "new", "DELETE" to "old")) {
        db.execSQL("""CREATE TRIGGER message_$event AFTER $event ON messages
            WHEN EXISTS(SELECT 1 FROM cloud_link WHERE inbox=1)
            AND EXISTS(SELECT 1 FROM cloud_items WHERE local=$item.parent)
            BEGIN
                INSERT OR IGNORE INTO cloud_events VALUES($item.parent,$item.ordinal);
                UPDATE cloud_items SET dirty=1,revision=revision+1 WHERE local=$item.parent;
            END""")
    }
}

internal fun SQLiteDatabase.inboxData(id: String): JSONObject {
    val row = rows("""SELECT thread,conversation,title,isGroup,a.appIcon,n.largeIcon
        FROM notifications n JOIN applications a USING(packageName) WHERE n.id=?""", id).single()
    fun picture(key: Any?) = (key as? String)?.let {
        rows("SELECT png FROM icons WHERE key=?", it).firstOrNull()?.get("png")
    }
    val updates = JSONArray()
    // Limit both rows and image bytes. Missing ordinals are explicit retention tombstones.
    val changes = rows("""SELECT e.ordinal,m.sender,m.body,m.sent,m.unread,m.portrait FROM cloud_events e
        LEFT JOIN messages m USING(parent,ordinal) WHERE e.parent=? ORDER BY e.ordinal LIMIT 8""", id)
    for (m in changes) {
        val message = JSONObject().put("ordinal", m["ordinal"])
        if (m["sent"] == null) message.put("deleted", true)
        else {
            message.put("sender", m["sender"] ?: "")
            message.put("body", m["body"] ?: "")
            message.put("posted", m["sent"])
            message.put("unread", m["unread"] == 1.0)
            message.put("portrait", picture(m["portrait"]))
        }
        updates.put(message)
    }
    return JSONObject()
        .put("room", digest(row["thread"].toString()))
        .put("name", row["conversation"] ?: row["title"] ?: "")
        .put("group", row["isGroup"] == 1.0)
        .put("icon", picture(row["appIcon"]))
        .put("portrait", picture(row["largeIcon"]))
        .put("messages", updates)
}

internal fun SQLiteDatabase.acceptMessages(item: JSONObject) {
    val args = arrayOf(item.getString("remote"), item.getLong("revision").toString())
    val scope = "SELECT local FROM cloud_items WHERE remote=? AND revision=?"
    val messages = item.getJSONObject("inbox").getJSONArray("messages")
    for (index in 0 until messages.length()) {
        val ordinal = messages.getJSONObject(index).getLong("ordinal")
        execSQL("DELETE FROM cloud_events WHERE parent IN ($scope) AND ordinal=?", args + ordinal.toString())
    }
    execSQL("""UPDATE cloud_items SET dirty=1,revision=revision+1 WHERE remote=? AND revision=?
        AND EXISTS(SELECT 1 FROM cloud_events WHERE parent=local)""", args)
}
