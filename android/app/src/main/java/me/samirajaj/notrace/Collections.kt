package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

internal fun installCollections(db: SQLiteDatabase) {
    db.execSQL("ALTER TABLE messages ADD COLUMN starred INTEGER NOT NULL DEFAULT 0")
    db.execSQL("""CREATE TABLE folders(
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE COLLATE NOCASE)""")
    db.execSQL("""CREATE TABLE membership(
        folder INTEGER NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
        parent INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
        ordinal INTEGER NOT NULL, PRIMARY KEY(folder,parent,ordinal))""")
    db.execSQL("CREATE INDEX item_folders ON membership(parent,ordinal)")
    // An expired message must never leave a link that can attach to a reused ordinal.
    db.execSQL("""CREATE TRIGGER forget_membership AFTER DELETE ON messages BEGIN
        DELETE FROM membership WHERE parent=old.parent AND ordinal=old.ordinal;
        END""")
}

internal data class ItemKey(val id: Long, val ordinal: Long)

internal class Collections(private val database: () -> SQLiteDatabase) {
    private val db get() = database()

    fun all() = db.rows("""SELECT f.id,f.name,count(m.parent) AS total FROM folders f
        LEFT JOIN membership m ON f.id=m.folder GROUP BY f.id ORDER BY f.name COLLATE NOCASE""")

    fun create(name: String): Double {
        val label = requireNotNull(name.trim().bounded(60))
        db.execSQL("INSERT OR IGNORE INTO folders(name) VALUES(?)", arrayOf(label))
        return db.rows("SELECT id FROM folders WHERE name=?", label).single()["id"] as Double
    }

    fun delete(id: Long) {
        db.delete("folders","id=?",arrayOf(id.toString()))
    }

    fun favorite(key: ItemKey, value: Boolean) {
        db.execSQL("UPDATE messages SET starred=? WHERE parent=? AND ordinal=?",
            arrayOf<Any>(if (value) 1 else 0,key.id,key.ordinal))
    }

    fun assign(folder: Long, keys: List<ItemKey>, include: Boolean) {
        require(keys.size in 1..100)
        db.beginTransaction()
        try {
            for ((id,ordinal) in keys.distinct()) {
                if (include) {
                    db.execSQL("""INSERT OR IGNORE INTO membership(folder,parent,ordinal)
                        SELECT ?,id,? FROM notifications WHERE id=? AND
                        (?=-1 OR EXISTS(SELECT 1 FROM messages WHERE parent=id AND ordinal=?))""",
                        arrayOf(folder,ordinal,id,ordinal,ordinal))
                } else db.execSQL("DELETE FROM membership WHERE folder=? AND parent=? AND ordinal=?",
                    arrayOf(folder,id,ordinal))
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }
}
