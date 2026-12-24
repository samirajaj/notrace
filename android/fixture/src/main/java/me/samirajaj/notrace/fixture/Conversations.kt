package me.samirajaj.notrace.fixture

import android.annotation.TargetApi
import android.app.Notification
import android.app.NotificationManager
import android.app.Person
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.drawable.Icon
import android.os.Build

@TargetApi(Build.VERSION_CODES.P)
private fun sender(name: String, background: String): Person {
    val bitmap = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 48f
        textAlign = Paint.Align.CENTER
    }
    Canvas(bitmap).apply {
        drawColor(Color.parseColor(background))
        drawText(name.take(1), 48f, 62f, paint)
    }
    return Person.Builder()
        .setName(name)
        .setKey("sample-$name")
        .setIcon(Icon.createWithBitmap(bitmap))
        .build()
}

// Fixed, bilingual examples for testing real Android delivery without using personal chat apps.
@TargetApi(Build.VERSION_CODES.P)
internal fun Context.postConversations(manager: NotificationManager, channel: String) {
    val owner = Person.Builder().setName("Owner").build()
    val maya = sender("Maya", "#196B76")
    val reem = sender("ريم", "#7954B4")
    val start = System.currentTimeMillis() - 3_600_000L
    fun send(id: Int, title: String?, vararg lines: Pair<Person, String>) {
        val style = Notification.MessagingStyle(owner).setGroupConversation(title != null)
        if (title != null) style.setConversationTitle(title)
        lines.forEachIndexed { index, (person, text) ->
            style.addMessage(text, start + id * 900_000L + index * 120_000L, person)
        }
        val post = Notification.Builder(this, channel)
            .setSmallIcon(android.R.drawable.ic_dialog_email)
            .setCategory(Notification.CATEGORY_MESSAGE)
            .setStyle(style)
            .setOnlyAlertOnce(true)
            .build()
        manager.notify(100 + id, post)
    }
    send(1, null, maya to "The train leaves at 10:15.", maya to "Meet you at the station!")
    send(2, "Design team", maya to "The new icons are ready.", reem to "خلينا نراجع الألوان بكرا")
    send(3, null,
        reem to "صباح الخير",
        reem to "وصلتني الكتب اليوم",
        reem to "بنلتقي بالمكتبة الساعة خمسة؟",
    )
}
