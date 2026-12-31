package me.samirajaj.notrace

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Process
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.Callable
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

internal class ImportCount {
    var saved = 0
    var skipped = 0
    var failed = 0
    fun result() = mapOf("saved" to saved,"skipped" to skipped,"failed" to failed)
}

private const val PERIODIC = 410
private const val RECENT = 411
private const val READ = Intent.FLAG_GRANT_READ_URI_PERMISSION
internal const val MAX_FILES = 32

internal class MediaWork(private val context: Context, private val runtime: ArchiveRuntime) {
    val io = ThreadPoolExecutor(1,1,0,TimeUnit.SECONDS,ArrayBlockingQueue(48))
    private val sources = MediaSources(context)
    private val jobs = context.getSystemService(JobScheduler::class.java)
    private val component = ComponentName(context,MediaJobService::class.java)
    private val promptCheck = AtomicBoolean()
    private val main = android.os.Handler(context.mainLooper)
    @Volatile var failed = false
    @Volatile var incoming = 0
        private set
    private var sequence = 0
    private var pending: List<Uri> = emptyList()

    // Only called by the media executor. The archive worker never waits for the media executor.
    fun <T> query(action: ArchiveStore.() -> T): T =
        runtime.worker.submit(Callable { runtime.store.action() }).get()

    fun schedule() {
        val vault = runtime.store.media
        if (vault.rules().isEmpty() && vault.limits().long("days") == 0L) jobs?.cancel(PERIODIC)
        else if (jobs?.getPendingJob(PERIODIC) == null)
            jobs?.schedule(JobInfo.Builder(PERIODIC,component).setPersisted(true).setPeriodic(900000L).build())
    }

    fun kick() {
        // A live listener can check promptly. Android may defer the job well beyond
        // its requested delay. Coalesce bursts and keep the job for later downloads.
        if (promptCheck.compareAndSet(false,true)) main.postDelayed({
            try {
                io.execute {
                    try { scan() } catch (_: Exception) { failed = true }
                    finally { promptCheck.set(false) }
                }
            } catch (_: java.util.concurrent.RejectedExecutionException) {
                promptCheck.set(false)
            }
        },4000L)
        if (jobs?.getPendingJob(RECENT) == null)
            jobs?.schedule(JobInfo.Builder(RECENT,component).setMinimumLatency(60000L).build())
    }

    private fun granted(uri: Uri) = uri.scheme == "content" && uri.userInfo == null &&
        context.checkUriPermission(uri,Process.myPid(),Process.myUid(),READ) == PackageManager.PERMISSION_GRANTED

    @Synchronized fun offer(intent: Intent?) {
        if (intent?.action !in listOf(Intent.ACTION_SEND,Intent.ACTION_SEND_MULTIPLE)) return
        // Never open a caller's extra using our general media permissions.
        val clip = intent?.clipData ?: return
        if (intent.flags and READ == 0 || clip.itemCount !in 1..MAX_FILES) return
        val files = (0 until clip.itemCount).map { clip.getItemAt(it).uri ?: return }.distinct()
        if (!files.all(::granted)) return
        pending = files
        incoming = ++sequence
    }

    @Synchronized fun take(token: Int): List<Uri> {
        require(token > 0 && incoming == token)
        incoming = 0
        return pending.also { pending = emptyList() }
    }

    private fun copy(uri: Uri, input: MediaInput, limit: Long, size: Long? = null,
        allowed: ArchiveStore.() -> Boolean): Boolean {
        require(limit > 0 && (size == null || size in 1..limit))
        val temp = runtime.store.media.temp
        val staged = checkNotNull(context.contentResolver.openInputStream(uri)).use {
            stageMedia(temp,it,limit)
        }
        try {
            check(size == null || staged.bytes == size)
            return query {
                check(allowed())
                media.save(input,staged).also { saved -> if (saved) runtime.revision++ }
            }
        } finally {
            staged.file.delete()
        }
    }

    fun manual(uris: List<Uri>, shared: Boolean): Row {
        require(uris.size <= MAX_FILES)
        val results = ImportCount()
        for (uri in uris.distinct()) {
            try {
                check(!shared || granted(uri))
                val input = sources.manual(uri,if (shared) "share" else "picker")
                if (copy(uri,input,query { media.remaining() }) { !shared || granted(uri) }) results.saved++
                else results.skipped++
            } catch (_: Exception) { results.failed++ }
        }
        return results.result()
    }

    private fun access(candidate: MediaCandidate): Boolean {
        val category = candidate.collection
        if (category == null) return context.contentResolver.persistedUriPermissions.any {
            it.isReadPermission && it.uri.toString() == candidate.tree
        }
        val allowed = context.mediaAccess()
        // MediaStore filters both the query and stream to Android's selected visual items.
        return category in allowed || category != "audio" && "partial" in allowed
    }

    fun scan(active: () -> Boolean = { true }): Row {
        val count = ImportCount()
        val rules = query { cleanup(); media.rules() }
        if (!runtime.granted() || rules.isEmpty()) return count.result()
        var budget = 24
        fun running() = budget > 0 && active() && runtime.granted()
        fun visit(candidate: MediaCandidate): Boolean {
            val input = candidate.input
            fun optedIn(current: List<Row>) = current.any {
                it["pkg"] == input.pkg && it["kind"] == input.kind && it.long("since") < candidate.date
            }
            if (!active() || budget <= 0) return false
            if (!optedIn(rules) || candidate.date > System.currentTimeMillis()) return true
            val limit = query { if (candidate.tree != null && media.seen(checkNotNull(input.stamp))) null else media.remaining() }
                ?: return true
            if (!running()) return false
            if (candidate.size > limit) {
                count.failed++
                return true
            }
            budget--
            try {
                fun approved(store: ArchiveStore) = with(store) {
                    active() && runtime.granted() && access(candidate) && optedIn(media.rules()) &&
                        (candidate.tree == null || media.folders().any {
                            it["tree"] == candidate.tree && it.long("since") < candidate.date
                        })
                }
                check(query { approved(this) })
                if (copy(candidate.uri,input,limit,candidate.size,::approved)) count.saved++ else count.skipped++
            } catch (_: Exception) { count.failed++ }
            return running()
        }
        val access = context.mediaAccess()
        for ((pkg, entries) in rules.groupBy { it["pkg"] as String }) {
            val types = entries.map { it["kind"] }
            val since = entries.minOf { it.long("since") }
            for ((type, kinds) in mapOf("photo" to listOf("photo","sticker","gif"),
                "video" to listOf("video"), "audio" to listOf("audio","voice"))) {
                if (type !in access && (type == "audio" || "partial" !in access)) continue
                if (running() && kinds.any { it in types }) {
                    try {
                        sources.indexed(pkg,type,since,{ stamp -> query { media.seen(stamp) } },::visit)
                    } catch (_: Exception) { count.failed++ }
                }
            }
            for (folder in query { media.folders() }.filter { it["pkg"] == pkg }) {
                if (running()) try { sources.folder(folder,::visit) } catch (_: Exception) { count.failed++ }
            }
        }
        failed = count.failed > 0
        return count.result()
    }
}

class MediaJobService : JobService() {
    private val tasks = mutableMapOf<Int,AtomicBoolean>()
    override fun onStartJob(params: JobParameters): Boolean {
        val work = (application as MainApplication).archive.media
        val active = AtomicBoolean(true)
        tasks[params.jobId] = active
        return try {
            work.io.execute {
                try { work.scan { active.get() } } catch (_: Exception) { work.failed = true }
                android.os.Handler(mainLooper).post {
                    if (active.get()) {
                        tasks.remove(params.jobId)
                        jobFinished(params,false)
                    }
                }
            }
            true
        } catch (_: Exception) {
            tasks.remove(params.jobId)
            false
        }
    }
    override fun onStopJob(params: JobParameters): Boolean {
        tasks.remove(params.jobId)?.set(false)
        return false
    }
}
