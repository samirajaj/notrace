package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

internal fun SQLiteDatabase.expires(now: Long, preferences: Map<String, String>): Boolean {
    val global = preferences["retention"]?.toLongOrNull() ?: 0L
    var deleted = false
    val custom = preferences.filterKeys { it.startsWith("keep:") && preferences[it] != "inherit" }
    if (global > 0 || custom.isNotEmpty()) {
        val sources = rows("SELECT packageName FROM applications")
        for (row in sources) {
            val pkg = row["packageName"] as String
            val days = custom["keep:$pkg"]?.toLongOrNull() ?: global
            if (days == 0L) continue
            val bounds = arrayOf(pkg, (now - days * 86400000L).toString())
            if (delete("messages","parent IN (SELECT id FROM notifications WHERE packageName=?) AND captured<?",bounds) > 0) deleted = true
            if (delete("notifications","packageName=? AND updated<?",bounds)>0) deleted = true
        }
    }
    if (preferences["expireCodes"] == "yes") {
        val cutoff = (now - 15 * 60_000L).toString()
        if (delete("messages","rowid IN (SELECT m.rowid FROM messages m JOIN notifications n ON n.id=m.parent " +
            "WHERE m.captured<? AND (${kindSql(true)})='codes')",arrayOf(cutoff)) > 0) deleted = true
        val oldCode = "SELECT n.id FROM notifications n WHERE n.updated<? AND (${kindSql(false)})='codes'"
        if (delete("notifications","id IN ($oldCode) AND NOT EXISTS(SELECT 1 FROM messages WHERE parent=id)",
                arrayOf(cutoff))>0) deleted = true
        // A mixed notification can still own unrelated messages. Clear its code preview only.
        if (delete("attachments","parent IN ($oldCode)",arrayOf(cutoff))>0) deleted = true
        execSQL("""UPDATE notifications SET title=NULL,body=NULL,expanded=NULL,summary=NULL,
            subtext=NULL,conversation=NULL,metadata=NULL,largeIcon=NULL,terms='',author='',updated=updated WHERE id IN ($oldCode)""",
            arrayOf(cutoff))
    }
    return deleted
}
