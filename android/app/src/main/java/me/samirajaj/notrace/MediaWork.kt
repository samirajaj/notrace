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
    var limited = 0
    var cancelled = false
    fun result(): Row = mapOf("saved" to saved,"skipped" to skipped,"failed" to failed,
        "limited" to limited, "cancelled" to cancelled)
}

private const val PERIODIC = 410
private const val RECENT = 411
private const val READ = Intent.FLAG_GRANT_READ_URI_PERMISSION
internal const val MAX_FILES = 32

internal class MediaWork(private val context: Context, private val runtime: ArchiveRuntime) {
    // Each queue retains a bounded number of lightweight requests. Idle threads exit.
    private fun serialQueue(capacity: Int) =
        ThreadPoolExecutor(0,1,30,TimeUnit.SECONDS,ArrayBlockingQueue(capacity))
    val io = serialQueue(12)
    val thumbnails = serialQueue(40)
    val exports = serialQueue(2)
    private val sources = MediaSources(context)
    private val scanner = MediaScanner(context,runtime,this,sources)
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

    fun copy(uri: Uri, input: MediaInput, limit: Long, size: Long? = null, active: () -> Boolean,
        allowed: ArchiveStore.() -> Boolean): Boolean {
        if (limit <= 0 || (size != null && size > limit)) throw MediaLimitException()
        check(active())
        val temp = runtime.store.media.temp
        val staged = checkNotNull(context.contentResolver.openInputStream(uri)).use {
            stageMedia(temp,it,limit,active)
        }
        try {
            check(size == null || staged.bytes == size)
            return query {
                check(active() && allowed())
                media.save(input,staged).also { saved -> if (saved) runtime.mediaRevision++ }
            }
        } finally {
            staged.file.delete()
        }
    }

    fun manual(uris: List<Uri>, shared: Boolean, epoch: Long): Row {
        require(uris.size <= MAX_FILES)
        val results = ImportCount()
        val current = { runtime.store.media.epoch == epoch }
        for (uri in uris.distinct()) {
            if (!current()) break
            try {
                check(!shared || granted(uri))
                val input = sources.manual(uri,if (shared) "share" else "picker")
                if (copy(uri,input,query { media.remaining() },active=current) {
                    !shared || granted(uri)
                }) results.saved++ else results.skipped++
            } catch (_: MediaLimitException) {
                results.limited++
                results.failed++
            } catch (_: Exception) { results.failed++ }
        }
        results.cancelled = !current()
        return results.result()
    }

    fun scan(manual: Boolean = false, active: () -> Boolean = { true }): Row {
        val epoch = runtime.store.media.epoch
        val count = scanner.scan(manual) { active() && runtime.store.media.epoch == epoch }
        count.cancelled = runtime.store.media.epoch != epoch || !active()
        failed = !count.cancelled && count.failed > 0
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
