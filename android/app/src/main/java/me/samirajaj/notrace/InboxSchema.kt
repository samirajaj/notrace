package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

internal fun installInbox(db: SQLiteDatabase) {
    // Existing archives have no reading history. Do not mark old content as newly arrived.
    db.execSQL("CREATE TABLE icons (key TEXT PRIMARY KEY NOT NULL, png TEXT NOT NULL)")
    db.execSQL("ALTER TABLE applications ADD COLUMN appIcon TEXT")
    for (column in listOf("smallIcon", "largeIcon", "metadata")) {
        db.execSQL("ALTER TABLE notifications ADD COLUMN $column TEXT")
    }
    db.execSQL("ALTER TABLE notifications ADD COLUMN isGroup INTEGER NOT NULL DEFAULT 0")
    db.execSQL("ALTER TABLE notifications ADD COLUMN unread INTEGER NOT NULL DEFAULT 0")
    db.execSQL("ALTER TABLE messages ADD COLUMN unread INTEGER NOT NULL DEFAULT 0")
    db.execSQL("ALTER TABLE messages ADD COLUMN mime TEXT")
    db.execSQL("ALTER TABLE messages ADD COLUMN portrait TEXT")
    db.execSQL("ALTER TABLE messages ADD COLUMN person TEXT")
    db.execSQL("CREATE INDEX unseen ON messages(parent,unread,sent)")
    db.execSQL("""UPDATE notifications SET thread='a:' || coalesce(channel,category,'')
        WHERE thread LIKE 'n:%' AND NOT EXISTS(SELECT 1 FROM messages WHERE parent=id)""")
    db.execSQL("""UPDATE notifications SET isGroup=1
        WHERE conversation IS NOT NULL AND EXISTS(SELECT 1 FROM messages WHERE parent=id)""")
    db.execSQL("""CREATE VIEW inbox AS
        SELECT n.id, n.packageName, n.thread, n.isGroup,
            coalesce(m.ordinal,-1) AS ordinal, coalesce(m.sent,n.posted) AS eventTime,
            coalesce(m.unread,n.unread) AS unseen,
            coalesce(m.author,'') AS senderKey, n.author AS titleKey,
            coalesce(m.terms,n.terms) AS bodyKey
        FROM notifications n LEFT JOIN messages m ON m.parent=n.id""")
}

internal fun SQLiteDatabase.keep(icon: Thumbnail?): String? {
    if (icon == null) return null
    execSQL("INSERT OR IGNORE INTO icons(key,png) VALUES(?,?)", arrayOf(icon.key, icon.png))
    return icon.key
}

internal fun SQLiteDatabase.sweepIcons() {
    execSQL("""UPDATE applications SET appIcon=NULL
        WHERE NOT EXISTS(SELECT 1 FROM notifications n WHERE n.packageName=applications.packageName)""")
    execSQL("""DELETE FROM icons WHERE key NOT IN (
        SELECT appIcon FROM applications WHERE appIcon IS NOT NULL
        UNION SELECT smallIcon FROM notifications WHERE smallIcon IS NOT NULL
        UNION SELECT largeIcon FROM notifications WHERE largeIcon IS NOT NULL
        UNION SELECT portrait FROM messages WHERE portrait IS NOT NULL)""")
}
