package me.samirajaj.notrace

import android.content.Context
import me.samirajaj.notrace.cloud.installCloudSchema
import me.samirajaj.notrace.cloud.installTransfers
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

internal class ArchiveSchema(context: Context, name: String = "archive.db") :
    SQLiteOpenHelper(context, name, null, 11) {
    override fun onConfigure(db: SQLiteDatabase) {
        db.setForeignKeyConstraintsEnabled(true)
    }

    override fun onCreate(db: SQLiteDatabase) = onUpgrade(db, 0, 11)

    // SQLiteOpenHelper runs the complete upgrade in one transaction.
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        if (oldVersion < 1) {
            db.execSQL("""CREATE TABLE applications (
                packageName TEXT PRIMARY KEY NOT NULL, label TEXT NOT NULL,
                enabled INTEGER NOT NULL CHECK(enabled IN (0,1)))""")
            db.execSQL("""CREATE TABLE preferences (
                key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)""")
            db.execSQL("""CREATE TABLE notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                packageName TEXT NOT NULL REFERENCES applications(packageName),
                systemKey TEXT NOT NULL, notificationId INTEGER NOT NULL, tag TEXT,
                title TEXT, body TEXT, expanded TEXT, subtext TEXT, summary TEXT,
                conversation TEXT, category TEXT, channel TEXT, groupKey TEXT,
                flags INTEGER NOT NULL, posted REAL NOT NULL, captured REAL NOT NULL,
                updated REAL NOT NULL, favorite INTEGER NOT NULL DEFAULT 0,
                active INTEGER NOT NULL DEFAULT 1, fingerprint TEXT NOT NULL)""")
            db.execSQL("""CREATE TABLE messages (
                parent INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
                ordinal INTEGER NOT NULL, sender TEXT, body TEXT, sent REAL NOT NULL,
                PRIMARY KEY(parent, ordinal))""")
            db.execSQL("CREATE UNIQUE INDEX active_key ON notifications(packageName,systemKey) WHERE active=1")
            db.execSQL("CREATE INDEX timeline ON notifications(posted DESC,id DESC)")
            db.execSQL("CREATE INDEX source_time ON notifications(packageName,posted DESC,id DESC)")
            db.execSQL("CREATE INDEX star_time ON notifications(favorite,posted DESC,id DESC)")
            db.execSQL("CREATE INDEX expiry ON notifications(updated)")
        }
        if (oldVersion < 2 && newVersion >= 2) {
            db.execSQL("""CREATE TABLE attachments (
                parent INTEGER PRIMARY KEY REFERENCES notifications(id) ON DELETE CASCADE,
                filename TEXT UNIQUE NOT NULL, bytes INTEGER NOT NULL)""")
        }
        if (oldVersion < 3 && newVersion >= 3) installCloudSchema(db)
        if (oldVersion < 4 && newVersion >= 4) installMessageHistory(db)
        if (oldVersion < 5 && newVersion >= 5) installThreads(db)
        if (oldVersion < 6 && newVersion >= 6) installSearch(db)
        if (oldVersion < 7 && newVersion >= 7) installCollections(db)
        if (oldVersion < 8 && newVersion >= 8) installInbox(db)
        if (oldVersion < 9 && newVersion >= 9) installTransfers(db)
        if (oldVersion < 10 && newVersion >= 10) installMedia(db)
        if (oldVersion < 11 && newVersion >= 11) installMediaAccounting(db)
    }
}
