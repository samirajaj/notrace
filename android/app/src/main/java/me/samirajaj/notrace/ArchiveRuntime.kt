package me.samirajaj.notrace

import android.app.ActivityManager
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import me.samirajaj.notrace.cloud.CloudSync
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

internal class ArchiveRuntime(context: Context) {
    val store = ArchiveStore(context)
    val media by lazy { MediaWork(context, this) }
    val cloud by lazy { CloudSync(context, this) }
    val worker = ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, ArrayBlockingQueue(128))
    @Volatile var failed = false
    @Volatile var revision = 0
    @Volatile var mediaRevision = 0
    private val manager = context.getSystemService(NotificationManager::class.java)
    private val activity = context.getSystemService(ActivityManager::class.java)
    val component = ComponentName(context, ArchiveListener::class.java)
    private val main = Handler(Looper.getMainLooper())
    val listener = ListenerRecovery(
        granted = ::granted,
        requestRebind = { NotificationListenerService.requestRebind(component) },
        schedule = { delay, task -> main.postDelayed(task, delay) },
    )
    val connected get() = listener.connected

    fun granted() = runCatching {
        manager?.isNotificationListenerAccessGranted(component) == true
    }.getOrDefault(false)

    fun backgroundRestricted() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
        runCatching { activity?.isBackgroundRestricted == true }.getOrDefault(false)

    fun enqueue(action: ArchiveStore.() -> Unit) {
        try {
            worker.execute {
                try {
                    store.action()
                } catch (_: Exception) {
                    // Surface a generic warning. Never log exceptions containing remote data.
                    failed = true
                }
            }
        } catch (_: java.util.concurrent.RejectedExecutionException) {
            failed = true
        }
    }
}
