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

internal fun SQLiteDatabase.threads(
    source: String,
    query: String,
    offset: Int,
    filter: String,
    byApp: Boolean = false,
    notificationId: Long? = null,
): List<Row> {
    val term = fold(query.take(128))
    val predicate = when (filter) {
        "unread" -> "sum(unseen)>0"
        "groups" -> "max(isGroup)=1 AND max(ordinal)>=0"
        "alerts" -> "max(ordinal)<0"
        "chats" -> "max(ordinal)>=0"
        else -> "1"
    }
    // Group before LIMIT, so conversations from one app stay contiguous across pages.
    val appOrder = if (byApp) "a.label COLLATE NOCASE,g.packageName," else ""
    val scope = if (notificationId == null) "" else
        "AND (packageName,thread)=(SELECT packageName,thread FROM notifications WHERE id=?)"
    val sourceFilter = if (source.isEmpty()) "1" else "packageName=?"
    val search = if (term.isEmpty()) "" else
        "AND (max(instr(titleKey,?))>0 OR max(instr(senderKey,?))>0 OR max(instr(bodyKey,?))>0)"
    val args = mutableListOf<String>()
    if (source.isNotEmpty()) args.add(source)
    notificationId?.let { args.add(it.toString()) }
    if (term.isNotEmpty()) repeat(3) { args.add(term) }
    args.add(offset.coerceAtLeast(0).toString())
    // Resolve the latest row with an explicit tie-breaker, including on older SQLite versions.
    return rows("""WITH grouped AS (
        SELECT packageName,thread,count(*) AS total,min(eventTime) AS firstTime,max(eventTime) AS lastTime,
            sum(unseen) AS unread,min(CASE WHEN unseen=1 THEN eventTime END) AS firstUnread
        FROM inbox WHERE $sourceFilter $scope
        GROUP BY packageName,thread HAVING $predicate $search)
        SELECT g.*,a.label,a.appIcon,n.largeIcon,n.smallIcon,n.isGroup,m.portrait,m.sender,
            CASE WHEN m.ordinal IS NULL THEN 1 ELSE 0 END AS alert,
            CASE WHEN m.ordinal IS NULL THEN ${kindSql(false)} ELSE ${kindSql(true)} END AS kind,
            coalesce(n.conversation,m.sender,n.title,a.label) AS name,
            substr(CASE WHEN m.ordinal IS NULL THEN coalesce(n.body,n.expanded,n.summary)
                ELSE m.body END,1,160) AS preview,
            coalesce(o.pinned,0) AS pinned,coalesce(o.excluded,0) AS excluded
        FROM grouped g JOIN applications a ON a.packageName=g.packageName
        JOIN notifications n ON n.id=(SELECT x.id FROM inbox x WHERE x.packageName=g.packageName
            AND x.thread=g.thread AND x.eventTime=g.lastTime ORDER BY x.id DESC LIMIT 1)
        LEFT JOIN messages m ON m.parent=n.id AND m.ordinal=(
            SELECT max(ordinal) FROM messages WHERE parent=n.id AND sent=g.lastTime)
        LEFT JOIN thread_options o ON o.packageName=g.packageName AND o.thread=g.thread
        ORDER BY ${appOrder}pinned DESC,g.lastTime DESC,g.packageName,g.thread LIMIT 40 OFFSET ?""",
        *args.toTypedArray())
}

internal fun SQLiteDatabase.threadOption(pkg: String, thread: String, field: String, value: Boolean) {
    require(field == "pinned" || field == "excluded")
    execSQL("""INSERT OR IGNORE INTO thread_options(packageName,thread)
        SELECT packageName,thread FROM notifications WHERE packageName=? AND thread=? LIMIT 1""",
        arrayOf(pkg,thread))
    execSQL("UPDATE thread_options SET $field=? WHERE packageName=? AND thread=?",
        arrayOf<Any>(if (value) 1 else 0,pkg,thread))
}
