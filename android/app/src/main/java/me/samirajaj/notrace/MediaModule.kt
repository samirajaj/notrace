package me.samirajaj.notrace

import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import java.util.concurrent.Executor
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

internal class MediaModule(private val context: ReactApplicationContext) : NativeMediaSpec(context) {
    private val runtime = (context.applicationContext as MainApplication).archive
    private val work = runtime.media
    private val vault = runtime.store.media

    private fun reject(promise: Promise) = promise.reject("MEDIA_ERROR","Local media operation failed")
    private fun run(promise: Promise, executor: Executor = runtime.worker, action: () -> Any) {
        try {
            executor.execute {
                try {
                    val result = action()
                    promise.resolve(when (result) {
                        is Map<*,*> -> {
                            @Suppress("UNCHECKED_CAST")
                            Arguments.makeNativeMap(result as Row)
                        }
                        is List<*> -> Arguments.makeNativeArray(result)
                        is Unit -> true
                        else -> result
                    })
                } catch (_: Exception) { reject(promise) }
            }
        } catch (_: Exception) { reject(promise) }
    }

    override fun state(promise: Promise) = run(promise) {
        vault.state() + mapOf("access" to context.mediaAccess(),"failed" to (work.failed || vault.previewFailed))
    }
    override fun page(filter: ReadableMap, promise: Promise) = run(promise) {
        vault.queries.page(MediaFilter(filter.getString("query").orEmpty(),filter.getString("pkg").orEmpty(),
            filter.getString("kind").orEmpty(),filter.getString("thread").orEmpty(),filter.getDouble("parent").toLong(),
            filter.getDouble("days").toInt(),filter.getBoolean("favorite"),filter.getBoolean("unlinked"),
            filter.getDouble("before").toLong()), lookAhead = true)
    }
    override fun rule(pkg: String, kind: String, on: Boolean, promise: Promise) = run(promise) {
        if (on) require(runtime.granted() && runtime.store.selected(pkg))
        vault.rule(pkg,kind,on)
        work.schedule()
    }
    override fun limits(perFile: Double, capacity: Double, days: Double, protect: Boolean, promise: Promise) = run(promise) {
        vault.configure(perFile.toInt(),capacity.toInt(),days.toInt(),protect)
        vault.sweep()
        work.schedule()
    }
    override fun forget(tree: String, promise: Promise) = run(promise) { vault.forget(tree) }
    override fun scan(promise: Promise) = run(promise,work.io) { work.scan(manual=true) }
    override fun remove(id: Double, promise: Promise) = run(promise) { vault.delete(id.toLong()) }
    override fun favorite(id: Double, on: Boolean, promise: Promise) = run(promise) { vault.favorite(id.toLong(),on) }
    override fun candidates(id: Double, query: String, promise: Promise) =
        run(promise) { vault.candidates(id.toLong(),query) }
    override fun link(id: Double, parent: Double, promise: Promise) =
        run(promise) { vault.link(id.toLong(),parent.toLong()) }

    override fun image(id: Double, large: Boolean, promise: Promise) = run(promise,work.thumbnails) {
        val row = work.query { media.item(id.toLong()) }
        require(row["kind"] in listOf("photo","sticker","gif"))
        vault.reader(row).use { it.preview(large) }
    }
    override fun play(id: Double, promise: Promise) {
        runtime.enqueue {
            try {
                val row = media.item(id.toLong())
                require(row["kind"] in listOf("video","audio","voice"))
                val reader = media.reader(row)
                context.runOnUiQueueThread {
                    val activity = context.currentActivity as? MainActivity
                    if (activity == null) {
                        reader.close()
                        reject(promise)
                    } else activity.present(reader) { promise.resolve(it) }
                }
            } catch (_: Exception) { reject(promise) }
        }
    }

    private fun documents(intent: Intent, promise: Promise, result: (Intent?) -> Unit) {
        context.runOnUiQueueThread {
            val activity = context.currentActivity as? MainActivity
            if (activity == null || !activity.screenLock.accessible || activity.picked != null) reject(promise)
            else try {
                activity.picked = { data -> try { result(data) } catch (_: Exception) { reject(promise) } }
                activity.documents.launch(intent.putExtra(Intent.EXTRA_LOCAL_ONLY,true))
            } catch (_: Exception) {
                activity.picked = null
                reject(promise)
            }
        }
    }

    override fun folder(pkg: String, promise: Promise) = documents(Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),promise) { result ->
        run(promise) {
            val uri = result?.data ?: return@run false
            require(runtime.granted() && runtime.store.selected(pkg))
            vault.addFolder(pkg,uri)
            true
        }
    }

    override fun pick(promise: Promise) {
        val epoch = vault.epoch
        documents(Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true),promise) { result ->
            run(promise,work.io) {
                val clip = result?.clipData
                val files = if (clip == null) listOfNotNull(result?.data) else {
                    require(clip.itemCount <= MAX_FILES)
                    (0 until clip.itemCount).map { checkNotNull(clip.getItemAt(it).uri) }
                }
                work.manual(files,false,epoch)
            }
        }
    }

    override fun receive(token: Double, accept: Boolean, promise: Promise) {
        val epoch = vault.epoch
        run(promise,work.io) {
            val files = work.take(token.toInt())
            if (accept) work.manual(files,true,epoch) else ImportCount().result()
        }
    }

    override fun exportFiles(id: Double, promise: Promise) {
        try {
            runtime.worker.execute {
                try {
                    val item = if (id > 0) vault.item(id.toLong()) else null
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(item?.get("mime") as? String ?: "application/zip")
                        .putExtra(Intent.EXTRA_TITLE,item?.get("name") as? String ?: "Notrace.zip")
                    documents(intent,promise) { result ->
                        run(promise,work.exports) {
                            val uri = result?.data ?: return@run false
                            require(uri.scheme == "content")
                            export(uri,item)
                            true
                        }
                    }
                } catch (_: Exception) { reject(promise) }
            }
        } catch (_: Exception) { reject(promise) }
    }

    private fun export(uri: Uri, item: Row?) {
        checkNotNull(context.contentResolver.openOutputStream(uri,"w")).buffered().use { output ->
            if (item != null) vault.reader(item).use { it.stream().copyTo(output) }
            else ZipOutputStream(output).use { zip ->
                zip.setLevel(0)
                var before = 0L
                do {
                    val rows = work.query { media.page(MediaFilter(before=before)) }
                    for (entry in rows) {
                        before = entry.long("id")
                        val row = work.query { media.item(before) }
                        zip.putNextEntry(ZipEntry("$before-" + safeName(row["name"] as String)))
                        vault.reader(row).use { it.stream().copyTo(zip) }
                        zip.closeEntry()
                    }
                } while (rows.size == 32)
            }
        }
    }
}
