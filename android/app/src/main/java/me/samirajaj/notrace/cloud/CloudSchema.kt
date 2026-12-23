package me.samirajaj.notrace.cloud

import android.database.sqlite.SQLiteDatabase

internal fun installCloudSchema(db: SQLiteDatabase) {
    db.execSQL("""CREATE TABLE cloud_link (
        singleton INTEGER PRIMARY KEY CHECK(singleton=1),
        origin TEXT NOT NULL, credential TEXT NOT NULL, device INTEGER NOT NULL,
        ack INTEGER NOT NULL DEFAULT 0, synced INTEGER NOT NULL DEFAULT 0,
        problem TEXT NOT NULL DEFAULT '')""")
    db.execSQL("""CREATE TABLE cloud_items (
        local INTEGER PRIMARY KEY, remote TEXT NOT NULL UNIQUE,
        revision INTEGER NOT NULL DEFAULT 1, dirty INTEGER NOT NULL DEFAULT 1,
        deleted INTEGER NOT NULL DEFAULT 0)""")
    db.execSQL("CREATE INDEX pending_sync ON cloud_items(dirty,local)")
    db.execSQL("""CREATE TRIGGER cloud_created AFTER INSERT ON notifications
        WHEN EXISTS(SELECT 1 FROM cloud_link)
        BEGIN
            INSERT INTO cloud_items(local,remote) VALUES(new.id,lower(hex(randomblob(16))));
        END""")
    db.execSQL("""CREATE TRIGGER cloud_changed AFTER UPDATE OF updated,favorite ON notifications
        BEGIN
            UPDATE cloud_items SET dirty=1,revision=revision+1 WHERE local=new.id;
        END""")
    db.execSQL("""CREATE TRIGGER cloud_removed AFTER DELETE ON notifications
        BEGIN
            UPDATE cloud_items SET dirty=1,revision=revision+1,deleted=1 WHERE local=old.id;
        END""")
}
