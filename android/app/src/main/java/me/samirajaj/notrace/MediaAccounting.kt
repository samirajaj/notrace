package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

// SQLite runs these triggers for explicit deletes, expiry and cascading notification
// deletes. A rolled-back save must also roll back its effect on the quota.
internal fun installMediaAccounting(db: SQLiteDatabase) {
    db.execSQL("""CREATE TABLE media_usage (
        pkg TEXT NOT NULL, kind TEXT NOT NULL, total INTEGER NOT NULL, bytes INTEGER NOT NULL,
        PRIMARY KEY(pkg,kind))""")
    db.execSQL("INSERT INTO media_usage SELECT pkg,kind,count(*),sum(bytes) FROM media GROUP BY pkg,kind")
    db.execSQL("ALTER TABLE media_limits ADD COLUMN used INTEGER NOT NULL DEFAULT 0")
    db.execSQL("UPDATE media_limits SET used=(SELECT coalesce(sum(bytes),0) FROM media_usage)")
    val add = """
        INSERT OR IGNORE INTO media_usage VALUES(new.pkg,new.kind,0,0);
        UPDATE media_usage SET total=total+1, bytes=bytes+new.bytes
            WHERE pkg=new.pkg AND kind=new.kind;
        UPDATE media_limits SET used=used+new.bytes;
    """
    val remove = """
        UPDATE media_usage SET total=total-1, bytes=bytes-old.bytes
            WHERE pkg=old.pkg AND kind=old.kind;
        DELETE FROM media_usage WHERE pkg=old.pkg AND kind=old.kind AND total=0;
        UPDATE media_limits SET used=used-old.bytes;
    """
    db.execSQL("CREATE TRIGGER media_added AFTER INSERT ON media BEGIN $add END")
    db.execSQL("CREATE TRIGGER media_removed AFTER DELETE ON media BEGIN $remove END")
    db.execSQL("CREATE TRIGGER media_changed AFTER UPDATE OF pkg,kind,bytes ON media BEGIN $remove $add END")
    db.execSQL("""CREATE TABLE media_scans(
        volume TEXT NOT NULL, collection TEXT NOT NULL, version TEXT NOT NULL,
        generation INTEGER NOT NULL, PRIMARY KEY(volume,collection))""")
    db.execSQL("CREATE INDEX media_rules_kind ON media_rules(kind,pkg)")
}
