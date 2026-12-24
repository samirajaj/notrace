package me.samirajaj.notrace.cloud

import android.database.sqlite.SQLiteDatabase
import org.json.JSONArray
import org.json.JSONObject

internal data class Link(
    val origin: String,
    val credential: String,
    val device: Int,
    val ack: Long,
    val synced: Long,
    val problem: String,
    val inbox: Boolean,
)

internal class CloudQueue(private val connection: () -> SQLiteDatabase) {
    private val db get() = connection()

    fun link(): Link? = db.rawQuery(
        "SELECT origin,credential,device,ack,synced,problem,inbox FROM cloud_link", null
    ).use {
        if (!it.moveToFirst()) null
        else Link(it.getString(0), it.getString(1), it.getInt(2), it.getLong(3), it.getLong(4), it.getString(5),it.getInt(6)==1)
    }

    fun transaction(change: () -> Unit) {
        db.beginTransaction()
        try {
            change()
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun connect(origin: String, credential: String, device: Int, backfill: Boolean, inbox: Boolean = false) = transaction {
        db.execSQL("INSERT INTO cloud_link(singleton,origin,credential,device,inbox) VALUES(1,?,?,?,?)",
            arrayOf<Any>(origin, credential, device, if (inbox) 1 else 0))
        if (backfill) {
            db.execSQL("""INSERT INTO cloud_items(local,remote)
                SELECT id,lower(hex(randomblob(16))) FROM notifications""")
            if (inbox) db.execSQL("INSERT INTO cloud_events SELECT parent,ordinal FROM messages")
        }
    }

    fun disconnect() = transaction {
        db.delete("cloud_items", null, null)
        db.delete("cloud_link", null, null)
    }

    fun problem(value: String) {
        db.execSQL("UPDATE cloud_link SET problem=?", arrayOf(value))
    }

    fun pending() = db.compileStatement("SELECT count(*) FROM cloud_items WHERE dirty=1")
        .use { it.simpleQueryForLong().toInt() }

    fun batch(): JSONArray {
        val list = JSONArray()
        val detailed = link()?.inbox == true
        val limit = if (detailed) 1 else 10
        db.rawQuery("""SELECT remote,revision,deleted,posted,n.packageName,label,title,body,expanded,favorite,n.id,n.unread
            FROM cloud_items c LEFT JOIN notifications n ON c.local=n.id
            LEFT JOIN applications a ON a.packageName=n.packageName
            WHERE dirty=1 ORDER BY deleted DESC,local LIMIT $limit""", null).use { row ->
            while (row.moveToNext()) {
                val entry = JSONObject().put("remote", row.getString(0)).put("revision", row.getLong(1))
                if (row.getInt(2) == 1) {
                    entry.put("deleted", true)
                } else {
                    entry.put("posted", row.getLong(3))
                    entry.put("package", row.getString(4))
                    entry.put("label", row.getString(5))
                    entry.put("title", row.getString(6).orEmpty())
                    entry.put("body", row.getString(7).orEmpty())
                    entry.put("expanded", row.getString(8).orEmpty())
                    entry.put("favorite", row.getInt(9) == 1)
                    if (detailed) {
                        entry.put("inbox", db.inboxData(row.getString(10)))
                        entry.put("unread", row.getInt(11) == 1)
                    }
                }
                list.put(entry)
            }
        }
        return list
    }

    fun accept(sent: JSONArray, changes: JSONArray) = transaction {
        for (i in 0 until sent.length()) {
            val item = sent.getJSONObject(i)
            val sql = if (item.optBoolean("deleted")) "DELETE FROM cloud_items"
                else "UPDATE cloud_items SET dirty=0"
            db.execSQL("$sql WHERE remote=? AND revision=?",
                arrayOf<Any>(item.getString("remote"), item.getLong("revision")))
            if (item.has("inbox")) db.acceptMessages(item)
        }
        for (i in 0 until changes.length()) applyChange(changes.getJSONObject(i))
        db.execSQL("UPDATE cloud_link SET problem='',synced=?", arrayOf(System.currentTimeMillis()))
    }

    private fun applyChange(change: JSONObject) {
        val remote = change.getString("remote")
        val target = " WHERE id=(SELECT local FROM cloud_items WHERE remote=?)"
        val sql = when (change.getString("action")) {
            "remove" -> "DELETE FROM notifications"
            "star" -> "UPDATE notifications SET favorite=1"
            "unstar" -> "UPDATE notifications SET favorite=0"
            else -> error("Unsupported action")
        }
        db.execSQL(sql + target, arrayOf(remote))
        db.execSQL("UPDATE cloud_link SET ack=max(ack,?)", arrayOf(change.getLong("seq")))
    }
}
