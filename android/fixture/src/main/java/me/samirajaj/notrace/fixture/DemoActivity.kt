package me.samirajaj.notrace.fixture

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.drawable.Icon
import android.provider.MediaStore
import android.os.Build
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
        if (Build.VERSION.SDK_INT >= 31 && intent.getBooleanExtra("media",false)) {
            val bitmap = Bitmap.createBitmap(96,96,Bitmap.Config.ARGB_8888)
            bitmap.eraseColor(0xff6750af.toInt())
            val post = Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_dialog_email)
                .setContentTitle("Synthetic picture").setContentText("Embedded image")
                .setStyle(Notification.BigPictureStyle().bigPicture(Icon.createWithBitmap(bitmap))).build()
            manager.notify(90,post)
            val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME,"demo-source.png")
                put(MediaStore.MediaColumns.MIME_TYPE,"image/png")
                put(MediaStore.MediaColumns.IS_PENDING,1)
            }) ?: return finish()
            contentResolver.openOutputStream(uri)?.use { bitmap.compress(Bitmap.CompressFormat.PNG,100,it) }
            contentResolver.update(uri,ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING,0) },null,null)
            if (intent.getBooleanExtra("share",false)) {
                startActivity(Intent(Intent.ACTION_SEND).setPackage("me.samirajaj.notrace.preview")
                    .setType("image/png").putExtra(Intent.EXTRA_STREAM,uri)
                    .apply { clipData = ClipData.newUri(contentResolver,"Demo",uri) }
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            }
            finish()
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && intent.getBooleanExtra("inbox", false)) {
            postConversations(manager, channel)
            finish()
            return
        }
        if (intent.getBooleanExtra("history", false)) {
            postHistory(manager, channel)
            return
        }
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

    // Three overlapping windows on a single Android key, spanning two archive pages.
    @Suppress("DEPRECATION")
    private fun postHistory(manager: NotificationManager, channel: String) {
        val start = System.currentTimeMillis() - 50_000L
        val view = TextView(this).apply { text = "Sending synthetic chat updates…" }
        setContentView(view)
        listOf(1..20, 16..35, 31..50).forEachIndexed { index, window ->
            view.postDelayed({
                val style = Notification.MessagingStyle("Owner").setConversationTitle("Book club")
                for (line in window) {
                    val sender = if (line % 2 == 0) "Maya" else "ريم"
                    style.addMessage("Chapter $line", start + line * 1000L, sender)
                }
                val post = Notification.Builder(this, channel)
                    .setSmallIcon(android.R.drawable.ic_dialog_email)
                    .setCategory(Notification.CATEGORY_MESSAGE)
                    .setStyle(style)
                    .setOnlyAlertOnce(true)
                    .build()
                manager.notify(50, post)
                if (window.last == 50) finish()
            }, index * 800L)
        }
    }
}
