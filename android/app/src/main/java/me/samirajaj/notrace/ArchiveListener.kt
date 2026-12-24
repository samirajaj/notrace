package me.samirajaj.notrace

import android.app.Notification
import android.os.Process
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class ArchiveListener : NotificationListenerService() {
    private val runtime get() = (application as MainApplication).archive

    override fun onListenerConnected() {
        runtime.connected = true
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
        runtime.connected = false
        runtime.enqueue {
            if (runtime.granted() && !runtime.connected) requestRebind(runtime.component)
        }
    }

    override fun onDestroy() {
        runtime.connected = false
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
            if (runtime.connected && runtime.granted()) {
                save(snapshot)
                runtime.revision++
                cleanup()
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
