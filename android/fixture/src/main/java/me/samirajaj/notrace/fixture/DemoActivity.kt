package me.samirajaj.notrace.fixture

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Bundle
import android.widget.TextView

/** Standalone emulator sender. Accepts no text, URI or other data from callers. */
class DemoActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val manager = getSystemService(NotificationManager::class.java) ?: return finish()
        if (!manager.areNotificationsEnabled()) {
            setContentView(TextView(this).apply { text = "Enable notifications for Demo Inbox in Android Settings." })
            return
        }
        val channel = "demo"
        manager.createNotificationChannel(NotificationChannel(channel, "Test", NotificationManager.IMPORTANCE_DEFAULT))
        val samples = listOf(
            "Maya" to "The train leaves at 10:15.",
            "فريق التصميم" to "موعد المراجعة غدًا الساعة العاشرة ✨",
            "Reading club" to "Two new books are available.",
            "Weekend walk" to "Meet at the park entrance.",
        )
        samples.forEachIndexed { index, (name, line) ->
            val content = if (index == 0 && intent.getBooleanExtra("update", false))
                "The train now leaves at 10:30." else line
            val post = Notification.Builder(this, channel)
                .setSmallIcon(android.R.drawable.ic_dialog_email)
                .setContentTitle(name)
                .setContentText(content)
                .setStyle(Notification.BigTextStyle().bigText(content))
                .build()
            manager.notify(index + 1, post)
        }
        finish()
    }
}
