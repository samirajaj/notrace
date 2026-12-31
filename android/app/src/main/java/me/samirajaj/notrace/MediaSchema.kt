package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

internal fun installMedia(db: SQLiteDatabase) {
    // Embedded previews belong to the notification. Independent copies survive an unlink or expiry.
    db.execSQL("""CREATE TABLE media(
        id INTEGER PRIMARY KEY AUTOINCREMENT, pkg TEXT NOT NULL, source TEXT NOT NULL,
        parent INTEGER REFERENCES notifications(id) ON DELETE CASCADE,
        linked INTEGER REFERENCES notifications(id) ON DELETE SET NULL,
        name TEXT NOT NULL, mime TEXT NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL,
        filename TEXT UNIQUE NOT NULL, bytes INTEGER NOT NULL, hash TEXT,
        starred INTEGER NOT NULL DEFAULT 0, terms TEXT NOT NULL)""")
    db.execSQL("CREATE INDEX media_parent ON media(parent)")
    db.execSQL("CREATE INDEX media_link ON media(linked)")
    db.execSQL("CREATE INDEX media_time ON media(created)")
    db.execSQL("CREATE UNIQUE INDEX media_content ON media(pkg,ifnull(parent,0),hash)")
    db.execSQL("""INSERT INTO media(pkg,source,parent,name,mime,kind,created,filename,bytes,terms)
        SELECT n.packageName,'preview',a.parent,'preview.jpg','image/jpeg','photo',
        n.updated,a.filename,a.bytes,'preview.jpg' FROM attachments a JOIN notifications n ON n.id=a.parent""")
    db.execSQL("DROP TABLE attachments")
    db.execSQL("""CREATE TABLE media_rules(pkg TEXT NOT NULL REFERENCES applications(packageName),
        kind TEXT NOT NULL, since INTEGER NOT NULL, PRIMARY KEY(pkg,kind))""")
    db.execSQL("""CREATE TABLE media_folders(tree TEXT PRIMARY KEY NOT NULL,
        pkg TEXT NOT NULL REFERENCES applications(packageName), since INTEGER NOT NULL)""")
    db.execSQL("""CREATE TABLE media_seen(stamp TEXT PRIMARY KEY NOT NULL, created INTEGER NOT NULL)""")
    db.execSQL("""CREATE TABLE media_limits(singleton INTEGER PRIMARY KEY CHECK(singleton=1),
        perFile INTEGER NOT NULL, capacity INTEGER NOT NULL, days INTEGER NOT NULL, protect INTEGER NOT NULL)""")
    db.execSQL("INSERT INTO media_limits VALUES(1,64,1024,0,1)")
}

internal val mediaKinds = listOf("photo","gif","sticker","video","audio","voice","document","archive","other")

internal fun mediaKind(name: String, mime: String): String {
    val ext = name.substringAfterLast('.', "").lowercase()
    return when {
        ext == "gif" || mime == "image/gif" -> "gif"
        ext == "webp" || mime == "image/webp" -> "sticker"
        mime.startsWith("image/") || ext in listOf("jpeg","jpg","heic","heif","png","avif") -> "photo"
        mime.startsWith("video/") || ext in listOf("mov","mp4","mkv","webm","3gp") -> "video"
        ext in listOf("opus","ogg","oga") || mime in listOf("audio/opus","audio/ogg","application/ogg") -> "voice"
        mime.startsWith("audio/") || ext in listOf("mp3","aac","flac","m4a","wav","amr") -> "audio"
        ext in listOf("zip","gz","7z","rar","tar","bz2","xz") || mime == "application/zip" -> "archive"
        mime.startsWith("text/") || mime == "application/pdf" ||
            ext in listOf("pdf","xlsx","xls","doc","docx","ppt","pptx","rtf","odt","csv","txt","epub") -> "document"
        else -> "other"
    }
}

internal data class MediaFilter(
    val query: String = "", val pkg: String = "", val kind: String = "",
    val thread: String = "", val parent: Long = 0, val days: Int = 0,
    val favorite: Boolean = false, val unlinked: Boolean = false, val before: Long = 0,
)

internal data class MediaInput(
    val source: String, val name: String, val mime: String, val pkg: String = "",
    val parent: Long? = null, val stamp: String? = null,
) {
    val kind = mediaKind(name, mime)
}

internal fun Row.long(key: String) = (getValue(key) as Number).toLong()
