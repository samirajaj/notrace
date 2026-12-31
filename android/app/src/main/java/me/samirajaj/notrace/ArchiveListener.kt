package me.samirajaj.notrace

import android.app.Notification
import android.os.Process
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class ArchiveListener : NotificationListenerService() {
    private val runtime get() = (application as MainApplication).archive

    override fun onListenerConnected() {
        runtime.listener.onConnected()
        runtime.enqueue {
            cleanup()
            if (runtime.connected && runtime.granted()) {
                activeNotifications?.let { records ->
                    reconcile(records.mapTo(mutableSetOf()) { it.key })
                }
            }
        }
    }

    override fun onListenerDisconnected() {
        runtime.listener.onDisconnected()
    }

    override fun onDestroy() {
        runtime.listener.onDisconnected()
        super.onDestroy()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val pkg = sbn.packageName
        val sameProfile = sbn.user == Process.myUserHandle()
        val summary = sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0
        if (pkg == packageName || !sameProfile || summary || !runtime.connected) return
        runtime.enqueue {
            if (!eligible(runtime.granted(), selected(pkg), sameProfile, pkg == packageName, summary)) return@enqueue
            val snapshot = parseNotification(sbn, applicationContext)
            if (runtime.connected && runtime.granted() && save(snapshot)) {
                runtime.failed = false
                runtime.revision++
                cleanup()
                if (media.rules().any { it["pkg"] == pkg }) runtime.media.kick()
                runtime.cloud.changed()
            }
        }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        if (sbn.user == Process.myUserHandle() && sbn.packageName != packageName) {
            runtime.enqueue { removed(sbn.packageName, sbn.key) }
        }
    }
}
