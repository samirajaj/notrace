package me.samirajaj.notrace

import android.content.Context
import android.os.Build
import android.provider.MediaStore

internal data class LibraryWindow(
    val volume: String = "external",
    val version: String? = null,
    val after: Long = 0,
    val through: Long = 0,
)

private val mediaCollections = mapOf(
    "photo" to setOf("photo","sticker","gif"),
    "video" to setOf("video"),
    "audio" to setOf("audio","voice"),
)

internal class MediaScanner(
    private val context: Context,
    private val runtime: ArchiveRuntime,
    private val work: MediaWork,
    private val sources: MediaSources,
) {
    // Partial access can change without a MediaStore generation change. Never apply
    // a watermark to a partial selection, a manual rescan or a replaced database.
    private fun windows(type: String, fullAccess: Boolean, manual: Boolean): List<LibraryWindow> {
        if (Build.VERSION.SDK_INT < 30 || !fullAccess) return listOf(LibraryWindow())
        return runCatching {
            MediaStore.getExternalVolumeNames(context).map { volume ->
                val version = checkNotNull(MediaStore.getVersion(context,volume))
                val through = MediaStore.getGeneration(context,volume)
                val previous = if (manual) 0L else work.query { media.lastScan(volume,type,version) }
                LibraryWindow(volume,version,previous.takeIf { it <= through } ?: 0L,through)
            }
        }.getOrElse { listOf(LibraryWindow()) }
    }

    private fun allowed(candidate: MediaCandidate): Boolean {
        val category = candidate.collection
        if (category == null) return context.contentResolver.persistedUriPermissions.any {
            it.isReadPermission && it.uri.toString() == candidate.tree
        }
        val access = context.mediaAccess()
        return category in access || category != "audio" && "partial" in access
    }

    fun scan(manual: Boolean, active: () -> Boolean): ImportCount {
        val count = ImportCount()
        val rules = work.query { cleanup(); media.rules() }
        if (!runtime.granted() || rules.isEmpty()) return count
        var budget = 24
        fun running() = budget > 0 && active()
        fun visit(candidate: MediaCandidate): Boolean {
            val input = candidate.input
            fun optedIn(current: List<Row>) = current.any {
                it["pkg"] == input.pkg && it["kind"] == input.kind && it.long("since") < candidate.date
            }
            if (!running() || !runtime.granted()) return false
            if (!optedIn(rules) || candidate.date > System.currentTimeMillis()) return true
            val limit = work.query {
                if (candidate.tree != null && media.seen(checkNotNull(input.stamp))) null else media.remaining()
            } ?: return true
            if (candidate.size > limit) {
                count.failed++
                count.limited++
                return limit > 0
            }
            fun approved(store: ArchiveStore) = with(store) {
                active() && runtime.granted() && allowed(candidate) && optedIn(media.rules()) &&
                    (candidate.tree == null || media.folders().any {
                        it["tree"] == candidate.tree && it.long("since") < candidate.date
                    })
            }
            budget--
            try {
                check(work.query { approved(this) })
                if (work.copy(candidate.uri,input,limit,candidate.size,active,::approved)) count.saved++
                else count.skipped++
            } catch (_: Exception) { count.failed++ }
            return running()
        }

        val access = context.mediaAccess()
        for ((type, kinds) in mediaCollections) {
            if (type !in access && (type == "audio" || "partial" !in access)) continue
            val owners = rules.filter { it["kind"] in kinds }.groupBy { it["pkg"] as String }
                .mapValues { (_, rows) -> rows.minOf { it.long("since") } }
            if (!running() || owners.isEmpty()) continue
            for (window in windows(type,type in access,manual)) {
                if (!running() || !runtime.granted()) return count
                if (window.after > 0 && window.after == window.through) continue
                try {
                    val failures = count.failed
                    val complete = sources.indexed(owners,type,window,
                        { stamps -> work.query { media.seen(stamps) } },::running,::visit)
                    if (complete && window.version != null && count.failed == failures &&
                        running() && type in context.mediaAccess() && runtime.granted()) {
                        work.query {
                            if (rules == media.rules() && active()) {
                                media.scanned(window.volume,type,window.version,window.through)
                            }
                        }
                    }
                } catch (_: Exception) { count.failed++ }
            }
        }
        val packages = rules.map { it["pkg"] }.toSet()
        for (folder in work.query { media.folders() }) {
            if (!running() || !runtime.granted()) break
            if (folder["pkg"] !in packages) continue
            try { sources.folder(folder,::visit) } catch (_: Exception) { count.failed++ }
        }
        return count
    }
}
