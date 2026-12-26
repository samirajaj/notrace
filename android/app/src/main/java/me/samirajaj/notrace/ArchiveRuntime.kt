package me.samirajaj.notrace

import android.app.NotificationManager
import me.samirajaj.notrace.cloud.CloudSync
import android.content.ComponentName
import android.content.Context
import android.service.notification.NotificationListenerService
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

internal class ArchiveRuntime(context: Context) {
    val store = ArchiveStore(context)
    val cloud by lazy { CloudSync(context, this) }
    val worker = ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, ArrayBlockingQueue(128))
    @Volatile var connected = false
    @Volatile var failed = false
    @Volatile var revision = 0
    private val manager = context.getSystemService(NotificationManager::class.java)
    val component = ComponentName(context, ArchiveListener::class.java)

    fun granted() = runCatching {
        manager?.isNotificationListenerAccessGranted(component) == true
    }.getOrDefault(false)

    fun reconnect(): Boolean {
        if (!granted()) return false
        if (connected) return true
        // Only onListenerConnected confirms success, even when the request is accepted.
        return runCatching { NotificationListenerService.requestRebind(component) }.isSuccess
    }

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
