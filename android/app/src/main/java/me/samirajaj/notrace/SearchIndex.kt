package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

// Only search keys are folded. Keep the original text for rendering and explicit copy.
internal fun fold(value: String?): String = buildString {
    var space = false
    for (c in value.orEmpty().lowercase()) {
        when (c) {
            'ـ', in 'ً'..'ٟ', 'ٰ' -> continue
            'أ','إ','آ','ٱ' -> append('ا')
            in '٠'..'٩' -> append(c - '٠')
            in '۰'..'۹' -> append(c - '۰')
            else -> if (c.isWhitespace()) {
                space = isNotEmpty()
                continue
            } else append(c)
        }
        if (space) insert(length - 1, ' ')
        space = false
    }
}

internal fun terms(vararg fields: String?) = fields.filterNotNull().joinToString("\n") { fold(it) }

internal fun installSearch(db: SQLiteDatabase) {
    // Migrate in bounded batches so an archive can be upgraded without materializing it in memory.
    fun index(table: String, columns: String, author: Int) {
        db.execSQL("ALTER TABLE $table ADD COLUMN terms TEXT NOT NULL DEFAULT ''")
        db.execSQL("ALTER TABLE $table ADD COLUMN author TEXT NOT NULL DEFAULT ''")
        var cursor = 0L
        while (true) {
            val rows = db.rawQuery("SELECT rowid,$columns FROM $table WHERE rowid>? ORDER BY rowid LIMIT 32",
                arrayOf(cursor.toString())).use { c ->
                buildList {
                    while (c.moveToNext()) {
                        val values = (1 until c.columnCount).map { c.getString(it) }
                        add(Triple(c.getLong(0), terms(*values.drop(author).toTypedArray()),
                            terms(*values.take(author).toTypedArray())))
                    }
                }
            }
            if (rows.isEmpty()) break
            for ((id, text, name) in rows) {
                db.execSQL("UPDATE $table SET terms=?,author=? WHERE rowid=?", arrayOf<Any>(text,name,id))
                cursor = id
            }
        }
    }
    index("notifications","title,conversation,body,expanded,summary,subtext",2)
    index("messages","sender,body",1)
    index("applications","label,packageName",0)
}
