package me.samirajaj.notrace

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.PersistableBundle
import android.util.Base64
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import java.io.ByteArrayOutputStream
import java.util.Locale
import java.util.concurrent.RejectedExecutionException
import me.samirajaj.notrace.cloud.CloudModule

internal class ArchivePackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        when (name) {
            NativeArchiveSpec.NAME -> ArchiveModule(reactContext)
            NativeMediaSpec.NAME -> MediaModule(reactContext)
            NativeCloudSpec.NAME -> CloudModule(reactContext)
            else -> null
        }

    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        mapOf(
            NativeArchiveSpec.NAME to ArchiveModule::class.java.name,
            NativeMediaSpec.NAME to MediaModule::class.java.name,
            NativeCloudSpec.NAME to CloudModule::class.java.name,
        ).mapValues { (name, type) -> ReactModuleInfo(name, type, false, false, false, true) }
    }
}

@Suppress("DEPRECATION") // Legacy PackageManager overloads support API 27.
internal class ArchiveModule(private val context: ReactApplicationContext) : NativeArchiveSpec(context) {
    private val runtime = (context.applicationContext as MainApplication).archive
    private val manager = context.packageManager

    private fun runQuery(promise: Promise, action: ArchiveStore.() -> Any) {
        try {
            runtime.worker.execute {
                try {
                    val result = runtime.store.action()
                    promise.resolve(when (result) {
                        is List<*> -> Arguments.makeNativeArray(result)
                        is Map<*, *> -> {
                            @Suppress("UNCHECKED_CAST")
                            Arguments.makeNativeMap(result as Row)
                        }
                        is Unit -> true
                        else -> result
                    })
                } catch (_: Exception) {
                    promise.reject("ARCHIVE_ERROR", "Local operation failed")
                }
            }
        } catch (_: RejectedExecutionException) {
            promise.reject("ARCHIVE_BUSY", "Try again")
        }
    }

    override fun pickDate(initial: Double, promise: Promise) =
        pickDate(context.currentActivity, initial.toLong(), promise)

    override fun status(promise: Promise) = runQuery(promise) {
        mapOf(
            "granted" to runtime.granted(),
            "connected" to runtime.connected,
            "backgroundRestricted" to runtime.backgroundRestricted(),
            "failed" to runtime.failed,
            "lastSaved" to lastSaved().toDouble(),
            "revision" to runtime.revision,
            "mediaRevision" to runtime.mediaRevision,
            "incoming" to runtime.media.incoming,
        )
    }

    override fun openSettings(promise: Promise) {
        promise.resolve(context.openListenerSettings(runtime.component))
    }

    override fun openAppInfo(promise: Promise) {
        promise.resolve(context.openNotraceInfo())
    }

    override fun reconnect(promise: Promise) {
        context.runOnUiQueueThread { promise.resolve(runtime.listener.retry()) }
    }

    override fun config(promise: Promise) = runQuery(promise) {
        cleanup()
        val prefs = preferences()
        mapOf(
            "autoRead" to (prefs["autoRead"] == "yes"),
            "appLock" to ScreenLock.enabled(context),
            "expireCodes" to (prefs["expireCodes"] == "yes"),
            "categories" to (prefs["categories"] != "no"),
            "privateMode" to (prefs["private"] == "yes"),
            "byApp" to (prefs["inboxOrder"] == "app"),
            "density" to (prefs["density"] ?: "comfortable"),
            "textSize" to (prefs["textSize"] ?: "normal"),
            "theme" to (prefs["theme"] ?: "system"),
            "language" to (prefs["language"] ?: if (Locale.getDefault().language == "ar") "ar" else "en"),
            "onboarded" to (prefs["onboarded"] == "yes"),
            "retention" to (prefs["retention"]?.toIntOrNull() ?: 0),
            "version" to BuildConfig.VERSION_NAME,
            "sources" to sources(),
        )
    }

    private fun installedApps(): Map<String, String> {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return manager.queryIntentActivities(intent, 0)
            .filter { it.activityInfo.packageName != context.packageName }
            .associate {
                val pkg = it.activityInfo.packageName
                pkg to (runCatching { it.activityInfo.applicationInfo.loadLabel(manager).bounded(120) }
                    .getOrNull() ?: pkg)
            }
    }

    override fun installed(promise: Promise) = runQuery(promise) {
        val selected = sources().filter { it["enabled"] == 1.0 }
            .associate { it["packageName"] as String to it["label"] as String }
        (selected + installedApps()).map { (pkg, name) ->
            mapOf("packageName" to pkg, "label" to name, "enabled" to if (pkg in selected) 1 else 0)
        }.sortedBy { it["label"].toString().lowercase() }
    }

    override fun icon(packageName: String, promise: Promise) = runQuery(promise) {
        runCatching {
            val icon = manager.getApplicationIcon(packageName)
            val bitmap = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
            icon.setBounds(0, 0, 96, 96)
            icon.draw(Canvas(bitmap))
            val stream = ByteArrayOutputStream()
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
            "data:image/png;base64," + Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
        }.getOrDefault("")
    }

    override fun monitor(packageName: String, enabled: Boolean, promise: Promise) = runQuery(promise) {
        require(packageName != context.packageName)
        val label = if (enabled) installedApps().getValue(packageName)
            else sources().first { it["packageName"] == packageName }["label"] as String
        monitor(packageName, label, enabled)
        if (!enabled) runtime.media.schedule()
    }

    override fun preference(key: String, value: String, promise: Promise) =
        runQuery(promise) {
            preference(key, value)
            runtime.cloud.changed()
        }

    override fun page(query: String, source: String, favorites: Boolean, start: Double, end: Double,
        before: Double, beforeId: Double, beforeOrdinal: Double,
        options: ReadableMap, promise: Promise) = runQuery(promise) {
        page(Filter(query, source, favorites, start.toLong(), end.toLong(),
            before.toLong(), beforeId.toLong(), beforeOrdinal.toLong(),
            thread = options.getString("thread").orEmpty(),
            sender = options.getString("sender").orEmpty(),
            content = options.getString("content").orEmpty(),
            sort = options.getString("sort").orEmpty(),
            folder = options.getDouble("folder").toLong(),
            score = options.getDouble("score").toLong()))
    }

    override fun appLock(enable: Boolean, promise: Promise) {
        val activity = context.currentActivity as? MainActivity ?: return promise.resolve(false)
        activity.runOnUiThread { activity.screenLock.change(enable) { ok -> promise.resolve(ok) } }
    }

    override fun resetExclusions(promise: Promise) = runQuery(promise) { resetExclusions() }

    override fun folders(promise: Promise) = runQuery(promise) { collections.all() }
    override fun createFolder(name: String, promise: Promise) = runQuery(promise) { collections.create(name) }
    override fun deleteFolder(id: Double, promise: Promise) = runQuery(promise) { collections.delete(id.toLong()) }

    override fun assignFolder(id: Double, items: ReadableArray, include: Boolean, promise: Promise) =
        runQuery(promise) {
            val keys = (0 until items.size()).map { i ->
                val row = requireNotNull(items.getMap(i))
                ItemKey(row.getDouble("id").toLong(),row.getDouble("ordinal").toLong())
            }
            collections.assign(id.toLong(),keys,include)
        }

    override fun saveMessage(id: Double, ordinal: Double, saved: Boolean, promise: Promise) =
        runQuery(promise) { collections.favorite(ItemKey(id.toLong(),ordinal.toLong()),saved) }

    override fun threads(source: String, query: String, offset: Double, filter: String, promise: Promise) =
        runQuery(promise) { threads(source, query, offset.toInt(), filter) }

    override fun threadFor(id: Double, promise: Promise) =
        runQuery(promise) { threadFor(id.toLong()) }

    override fun thumbnail(key: String, promise: Promise) = runQuery(promise) { thumbnailUri(key) }

    override fun readThread(pkg: String, thread: String, promise: Promise) = runQuery(promise) {
        readThread(pkg, thread)
    }

    override fun mark(items: ReadableArray, read: Boolean, promise: Promise) = runQuery(promise) {
        mark((0 until items.size()).map { i ->
            val item = requireNotNull(items.getMap(i))
            ItemKey(item.getDouble("id").toLong(), item.getDouble("ordinal").toLong())
        }, read)
    }

    override fun threadOption(pkg: String, thread: String, field: String, value: Boolean, promise: Promise) =
        runQuery(promise) { threadOption(pkg, thread, field, value) }

    override fun detail(id: Double, ordinal: Double, promise: Promise) = runQuery(promise) {
        detail(id.toLong(), ordinal.toLong())
    }
    override fun star(id: Double, favorite: Boolean, promise: Promise) =
        runQuery(promise) {
            star(id.toLong(), favorite)
            runtime.cloud.changed()
        }
    override fun remove(id: Double, promise: Promise) = runQuery(promise) {
        delete(id.toLong())
        runtime.cloud.changed()
    }
    override fun clear(promise: Promise) = runQuery(promise) {
        delete(null)
        runtime.cloud.changed()
    }
    override fun stats(promise: Promise) = runQuery(promise) { stats() }

    override fun copyText(value: String, promise: Promise) = runQuery(promise) {
        val clip = ClipData.newPlainText("Notrace", value.bounded(65536).orEmpty())
        clip.description.extras = PersistableBundle().apply {
            putBoolean("android.content.extra.IS_SENSITIVE", true)
        }
        checkNotNull(context.getSystemService(ClipboardManager::class.java)).setPrimaryClip(clip)
    }
}
