package me.samirajaj.notrace

import android.database.sqlite.SQLiteDatabase

internal class MediaQueries(private val database: () -> SQLiteDatabase) {
    private val db get() = database()

    fun page(f: MediaFilter, lookAhead: Boolean = false): List<Row> {
        val limit = if (lookAhead) 33 else 32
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
            WHERE ${where.joinToString(" AND ")} ORDER BY m.id DESC LIMIT $limit""",*args.toTypedArray())
    }

    fun candidates(id: Long, search: String): List<Row> {
        val row = db.rows("SELECT parent,pkg,created FROM media WHERE id=?",id.toString()).single()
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
}
