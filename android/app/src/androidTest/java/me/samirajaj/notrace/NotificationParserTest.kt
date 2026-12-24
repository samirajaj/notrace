package me.samirajaj.notrace

import android.app.Notification
import android.app.Person
import android.graphics.Bitmap
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.os.Process
import android.service.notification.StatusBarNotification
import androidx.test.filters.SdkSuppress
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test

class NotificationParserTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private fun post(notification: Notification) = StatusBarNotification(
        context.packageName, context.packageName, 10, null, Process.myUid(), Process.myPid(),
        0, notification, Process.myUserHandle(), 100L,
    )

    @Test fun toleratesMissingExtrasAndCapturedGroup() {
        val sparse = Notification.Builder(context, "test").setGroup("friends").build()
        val record = parseNotification(post(sparse))
        assertNull(record.body)
        assertNotNull(record.groupKey)
        assertEquals("test", record.channel)
    }

    @Test @SdkSuppress(minSdkVersion = Build.VERSION_CODES.R)
    fun parsesChat() {
        val sender = Person.Builder().setName("جود").build()
        val style = Notification.MessagingStyle(sender).addMessage("مرحبا 😀", 42L, sender)
        val notification = Notification.Builder(context, "test").setStyle(style).build()
        val record = parseNotification(post(notification))
        assertEquals(Message("جود", "مرحبا 😀", 42L), record.messages.single())
    }
    @Test @SdkSuppress(minSdkVersion = 30)
    fun extractsSeparatePortraitsAndIgnoresExternalIcons() {
        val user = Person.Builder().setName("Owner").build()
        val image = Icon.createWithBitmap(Bitmap.createBitmap(32, 32, Bitmap.Config.ARGB_8888))
        val peer = Person.Builder().setName("Peer").setKey("peer-id").setIcon(image).build()
        val style = Notification.MessagingStyle(user).addMessage("hello", 42, peer)
        val notification = Notification.Builder(context, "test")
            .setStyle(style)
            .setLargeIcon(Icon.createWithContentUri(Uri.parse("content://example.invalid/icon")))
            .setSmallIcon(android.R.drawable.ic_dialog_email)
            .setProgress(100, 30, false)
            .build()
        val record = parseNotification(post(notification), context)
        assertNotNull(record.messages.single().portrait)
        assertEquals(digest("peer-id"), record.person)
        assertNull(record.large)
        assertNotNull(record.small)
        assertTrue(record.metadata!!.contains("30"))
    }
}
