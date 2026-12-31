package me.samirajaj.notrace

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.sqlite.SQLiteDatabase
import android.net.Uri
import android.util.Base64
import java.io.File

// All mutations (including finalizing staged files) run on ArchiveRuntime.worker.
internal class MediaVault(private val context: Context, private val dir: File, private val database: () -> SQLiteDatabase) {
    private val db get() = database()
    val temp by lazy {
        File(context.cacheDir, dir.name + "-staging").also { staging ->
            // Only the first use in this process can see abandoned, uncommitted ciphertext.
            staging.listFiles()?.filter { it.isFile }?.forEach { it.delete() }
        }
    }
    var previewFailed = false
        private set

    fun limits() = db.rows("SELECT * FROM media_limits").single()
    private fun used() = db.compileStatement("SELECT coalesce(sum(bytes),0) FROM media").use { it.simpleQueryForLong() }
    fun remaining(): Long {
        val limits = limits()
        return minOf(limits.long("perFile") * MIB, limits.long("capacity") * MIB - used())
    }

    fun configure(perFile: Int, capacity: Int, days: Int, protect: Boolean) {
        require(perFile in listOf(16,64,256) && capacity in listOf(256,1024,4096) && days in listOf(0,7,30,90))
        db.execSQL("UPDATE media_limits SET perFile=?,capacity=?,days=?,protect=?",
            arrayOf(perFile,capacity,days,if (protect) 1 else 0))
        expire(System.currentTimeMillis())
        previewFailed = false
    }

    fun expire(now: Long): Boolean {
        val policy = limits()
        val days = policy.long("days")
        if (days == 0L) return false
        val args = arrayOf((now - days * 86400000L).toString(), policy.long("protect").toString())
        return db.delete("media","created<? AND (starred=0 OR ?='0')",args) > 0
    }

    fun rules() = db.rows("""SELECT pkg,kind,since FROM media_rules r JOIN applications a
        ON a.packageName=r.pkg WHERE a.enabled=1""")
    fun folders() = db.rows("SELECT tree,pkg,since FROM media_folders")

    fun rule(pkg: String, kind: String, enable: Boolean) {
        require(kind in mediaKinds && pkg != context.packageName)
        if (enable) db.execSQL("INSERT OR IGNORE INTO media_rules VALUES(?,?,?)",
            arrayOf<Any>(pkg,kind,System.currentTimeMillis()))
        else db.delete("media_rules","pkg=? AND kind=?", arrayOf(pkg,kind))
    }

    fun disable(pkg: String) {
        db.delete("media_rules","pkg=?",arrayOf(pkg))
        folders().filter { it["pkg"] == pkg }.forEach { forget(it["tree"] as String) }
    }

    fun addFolder(pkg: String, uri: Uri) {
        require(localMediaFolder(uri,pkg))
        val resolver = context.contentResolver
        resolver.takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION)
        db.execSQL("INSERT OR IGNORE INTO media_folders VALUES(?,?,?)",
            arrayOf<Any>(uri.toString(),pkg,System.currentTimeMillis()))
    }

    fun forget(tree: String) {
        if (db.delete("media_folders","tree=?",arrayOf(tree)) > 0) runCatching {
            context.contentResolver.releasePersistableUriPermission(Uri.parse(tree),Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }

    fun state(): Row {
        val persisted = context.contentResolver.persistedUriPermissions.filter { it.isReadPermission }.map { it.uri.toString() }
        return limits() + mapOf(
            "used" to used().toDouble(), "rules" to rules(),
            "folders" to folders().map { it + ("available" to (it["tree"] in persisted)) },
            "usage" to db.rows("""SELECT pkg,kind,count(*) AS total,sum(bytes) AS bytes
                FROM media GROUP BY pkg,kind ORDER BY bytes DESC"""),
        )
    }

    fun seen(stamp: String) = db.rows("SELECT 1 FROM media_seen WHERE stamp=?",stamp).isNotEmpty()

    fun save(input: MediaInput, staged: StagedMedia, now: Long = System.currentTimeMillis()): Boolean {
        val target = File(dir,staged.file.name)
        var committed = false
        try {
            val duplicate = db.rows("SELECT id FROM media WHERE pkg=? AND ifnull(parent,0)=CAST(? AS INTEGER) AND hash=?",
                input.pkg,(input.parent ?: 0).toString(),staged.hash).isNotEmpty()
            if (!duplicate) {
                check(staged.bytes <= remaining())
                dir.mkdirs()
                check(staged.file.renameTo(target))
                val values = ContentValues().apply {
                    put("pkg",input.pkg)
                    put("source",input.source)
                    put("parent",input.parent)
                    put("name",input.name)
                    put("mime",input.mime)
                    put("kind",input.kind)
                    put("created",now)
                    put("filename",target.name)
                    put("bytes",staged.bytes)
                    put("hash",staged.hash)
                    put("terms",terms(input.name,input.mime,input.pkg))
                }
                db.insertOrThrow("media",null,values)
                committed = true
            }
            input.stamp?.let {
                db.execSQL("INSERT OR IGNORE INTO media_seen VALUES(?,?)",arrayOf<Any>(it,now))
            }
            return !duplicate
        } finally {
            staged.file.delete()
            if (!committed) target.delete()
        }
    }

    fun preview(id: Long, pkg: String, bytes: ByteArray, now: Long) {
        if (bytes.size !in 1..524288) return
        previewFailed = runCatching {
            val staged = stageMedia(temp,bytes.inputStream(),524288)
            save(MediaInput("preview","preview.jpg","image/jpeg",pkg,id),staged,now)
        }.isFailure
    }

    fun latest(parent: Long): String? = runCatching {
        val row = db.rows("SELECT * FROM media WHERE parent=? ORDER BY id DESC LIMIT 1",parent.toString()).firstOrNull()
            ?: return null
        reader(row).use { "data:image/jpeg;base64," + Base64.encodeToString(it.stream().readBytes(),Base64.NO_WRAP) }
    }.getOrNull()

    fun item(id: Long) = db.rows("SELECT * FROM media WHERE id=?",id.toString()).single()
    fun reader(row: Row) = MediaReader(File(dir,row["filename"] as String),row.long("bytes"),row["hash"] == null)

    fun page(f: MediaFilter): List<Row> {
        val args = mutableListOf<String>()
        val where = mutableListOf("1")
        fun condition(sql: String, vararg values: Any) {
            where += sql
            for (value in values) args += value.toString()
        }
        if (f.before > 0) condition("m.id<?",f.before)
        if (f.kind.isNotEmpty()) condition("m.kind=?",f.kind)
        if (f.pkg.isNotEmpty() && f.thread.isEmpty()) {
            condition("m.pkg=?",if (f.pkg == "*") "" else f.pkg)
        }
        if (f.parent > 0) condition("n.id=?",f.parent)
        if (f.thread.isNotEmpty()) condition("n.thread=? AND n.packageName=?",f.thread,f.pkg)
        if (f.days > 0) condition("m.created>=?",System.currentTimeMillis() - f.days * 86400000L)
        if (f.favorite) condition("m.starred=1")
        if (f.unlinked) {
            condition("n.id IS NULL")
        }
        val term = fold(f.query.bounded(128))
        if (term.isNotEmpty()) condition("(instr(m.terms,?) OR instr(a.terms,?) OR instr(n.author,?))",term,term,term)
        return db.rows("""SELECT m.id,m.pkg,m.source,m.kind,m.name,m.mime,m.bytes,m.created,m.starred,
            n.id AS notification,substr(coalesce(n.conversation,n.title,a.label),1,100) AS chat
            FROM media m LEFT JOIN notifications n ON n.id=coalesce(m.parent,m.linked)
            LEFT JOIN applications a ON a.packageName=m.pkg
            WHERE ${where.joinToString(" AND ")} ORDER BY m.id DESC LIMIT 32""",*args.toTypedArray())
    }

    fun candidates(id: Long, search: String): List<Row> {
        val row = item(id)
        require(row["parent"] == null)
        val pkg = row["pkg"] as String
        val time = row.long("created")
        val query = fold(search.bounded(96))
        return db.rows("""SELECT n.id,a.label,substr(coalesce(n.conversation,n.title,n.body,a.label),1,100) AS title,
            n.updated FROM notifications n JOIN applications a USING(packageName)
            WHERE (?='' OR n.packageName=?) AND
            ((?='' AND n.updated BETWEEN ? AND ?) OR (?<>'' AND (instr(n.author,?) OR instr(a.terms,?))))
            ORDER BY abs(n.updated-?) LIMIT 20""",pkg,pkg,query,(time-300000).toString(),(time+300000).toString(),
            query,query,query,time.toString())
    }

    fun link(id: Long, parent: Long) {
        val args = arrayOf(id.toString(),parent.toString())
        if (parent == 0L) db.execSQL("UPDATE media SET linked=NULL WHERE id=? AND parent IS NULL",arrayOf(id))
        else {
            check(db.rows("""SELECT 1 FROM media m JOIN notifications n ON (m.pkg='' OR m.pkg=n.packageName)
                WHERE m.parent IS NULL AND m.id=? AND n.id=?""",*args).isNotEmpty())
            db.execSQL("UPDATE media SET linked=? WHERE id=?",arrayOf(parent,id))
        }
    }

    fun favorite(id: Long, on: Boolean) =
        db.execSQL("UPDATE media SET starred=? WHERE id=?",arrayOf(if (on) 1 else 0,id))

    fun delete(id: Long) {
        val row = item(id)
        db.delete("media","id=?",arrayOf(id.toString()))
        File(dir,row["filename"] as String).delete()
    }

    fun clear() {
        val now = System.currentTimeMillis()
        db.delete("media",null,null)
        db.delete("media_seen",null,null)
        db.execSQL("UPDATE media_rules SET since=?",arrayOf(now))
        db.execSQL("UPDATE media_folders SET since=?",arrayOf(now))
    }

    fun sweep() {
        val kept = db.rows("SELECT filename FROM media").mapTo(hashSetOf()) { it["filename"] }
        dir.listFiles()?.filterNot { it.name in kept }?.forEach { it.delete() }
    }
}
