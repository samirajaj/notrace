package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase
import java.io.File

internal fun SQLiteDatabase.statistics(database: File, images: File): Row {
    val dbBytes = listOf("", "-wal", "-shm", "-journal").sumOf { File(database.path + it).length() }
    val pictures = images.listFiles()?.sumOf { it.length() } ?: 0L
    val summary = rows("""SELECT
        (SELECT count(*) FROM notifications) AS total,
        (SELECT count(*) FROM messages) AS messages,
        (SELECT count(*) FROM inbox WHERE unseen=1) AS unread,
        (SELECT count(*) FROM (SELECT packageName,thread FROM inbox GROUP BY packageName,thread)) AS threads,
        (SELECT count(*) FROM attachments) AS pictures,
        (SELECT count(*) FROM icons) AS icons,
        (SELECT coalesce(sum(length(png)),0) FROM icons) AS iconBytes""").single()
    return summary + mapOf(
        "bytes" to (dbBytes + pictures).toDouble(),
        "databaseBytes" to dbBytes.toDouble(),
        "pictureBytes" to pictures.toDouble(),
        "freeBytes" to database.usableSpace.toDouble(),
        "apps" to rows("""SELECT a.packageName,a.label,a.appIcon,count(*) AS total,sum(i.unseen) AS unread
            FROM inbox i JOIN applications a USING(packageName)
            GROUP BY a.packageName ORDER BY total DESC,a.label"""),
        "days" to rows("""WITH RECURSIVE week(day) AS (
            SELECT date('now','localtime','-6 day')
            UNION ALL SELECT date(day,'+1 day') FROM week WHERE day<date('now','localtime'))
            SELECT day,count(i.id) AS total FROM week LEFT JOIN inbox i
            ON date(i.eventTime/1000,'unixepoch','localtime')=day GROUP BY day ORDER BY day"""),
    )
}
