package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

internal fun installThreads(db: SQLiteDatabase) {
    db.execSQL("ALTER TABLE notifications ADD COLUMN thread TEXT")
    // Old previews do not contain a stable conversation ID. A name alone can belong to two people.
    db.execSQL("UPDATE notifications SET thread='n:' || id")
    db.execSQL("CREATE INDEX thread_source ON notifications(packageName,thread)")
    db.execSQL("""CREATE TABLE thread_options(
        packageName TEXT NOT NULL REFERENCES applications(packageName),
        thread TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0,
        excluded INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(packageName,thread))""")
    db.execSQL("""CREATE TRIGGER forget_thread AFTER DELETE ON notifications
        WHEN NOT EXISTS(SELECT 1 FROM notifications WHERE packageName=old.packageName AND thread=old.thread)
        BEGIN
            DELETE FROM thread_options WHERE packageName=old.packageName AND thread=old.thread AND excluded=0;
        END""")
}

internal fun SQLiteDatabase.threads(source: String, query: String, offset: Int): List<Row> {
    val term = query.trim().take(128)
    return rows("""WITH grouped AS (
        SELECT n.packageName,n.thread,count(*) AS total,max(m.sent) AS lastTime
        FROM notifications n JOIN messages m ON m.parent=n.id
        WHERE (?='' OR n.packageName=?) AND (?='' OR
            instr(lower(coalesce(n.conversation,'')||' '||coalesce(m.sender,'')||' '||coalesce(n.title,'')),lower(?))>0)
        GROUP BY n.packageName,n.thread)
        SELECT g.packageName,g.thread,g.total,g.lastTime,a.label,
            coalesce(n.conversation,m.sender,n.title,a.label) AS name,
            substr(m.body,1,160) AS preview,coalesce(o.pinned,0) AS pinned,coalesce(o.excluded,0) AS excluded
        FROM grouped g JOIN applications a USING(packageName)
        JOIN messages m ON m.rowid=(SELECT x.rowid FROM messages x JOIN notifications y ON y.id=x.parent
            WHERE y.packageName=g.packageName AND y.thread=g.thread AND x.sent=g.lastTime
            ORDER BY x.parent DESC,x.ordinal DESC LIMIT 1)
        JOIN notifications n ON n.id=m.parent
        LEFT JOIN thread_options o ON o.packageName=g.packageName AND o.thread=g.thread
        ORDER BY pinned DESC,g.lastTime DESC,g.packageName,g.thread LIMIT 40 OFFSET ?""",
        source,source,term,term,offset.coerceAtLeast(0).toString())
}

internal fun SQLiteDatabase.threadOption(pkg: String, thread: String, field: String, value: Boolean) {
    require(field == "pinned" || field == "excluded")
    execSQL("""INSERT OR IGNORE INTO thread_options(packageName,thread)
        SELECT packageName,thread FROM notifications WHERE packageName=? AND thread=? LIMIT 1""",
        arrayOf(pkg,thread))
    execSQL("UPDATE thread_options SET $field=? WHERE packageName=? AND thread=?",
        arrayOf<Any>(if (value) 1 else 0,pkg,thread))
}
