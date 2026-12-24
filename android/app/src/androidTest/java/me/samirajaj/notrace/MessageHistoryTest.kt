package me.samirajaj.notrace

import android.app.Notification
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class MessageHistoryTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val helper = ArchiveSchema(context, "messages-test.db")
    private val store = ArchiveStore(context, helper)
    private val chat = Snapshot("demo", "key", 1, 100, category = Notification.CATEGORY_MESSAGE)
    private val first = Message("ريم", "الكتاب", 90)
    private val second = Message("Ali", "Meet at the library", 100)
    private val third = Message("ريم", "الكتاب", 110)

    @Before fun create() = store.monitor("demo", "Inbox", true)

    @After fun close() {
        helper.close()
        context.deleteDatabase("messages-test.db")
    }

    private fun post(time: Long, vararg messages: Message) {
        store.save(chat.copy(posted = time, body = messages.last().body, messages = messages.toList()))
    }

    @Test fun rollingUpdatesKeepEarlierMessagesSearchableWithoutRepeatingOverlaps() {
        post(100, first, second)
        post(110, second, third)
        post(120, third)
        assertEquals(3, store.page(Filter()).size)
        assertEquals(2, store.page(Filter(query = "ريم")).size)
        assertEquals(1, store.page(Filter(query = "library")).size)
        assertEquals(1, store.page(Filter(end = 100)).size)
    }

    @Test fun plainChatUpdatesKeepPreviousTextAndIgnoreRepeatedPreviews() {
        store.save(chat.copy(body = "First"))
        store.save(chat.copy(posted = 101, body = "Second"))
        store.save(chat.copy(posted = 102, body = "Second"))
        assertEquals(2, store.page(Filter()).size)
        assertEquals(1, store.page(Filter(query = "First")).size)
    }

    @Test fun cursorIncludesEveryMessageWhenOneNotificationSpansSeveralPages() {
        repeat(86) { index -> post(100 + index.toLong(), Message("Example", "Line $index", 90)) }
        store.save(Snapshot("demo", "plain", 2, 90, body = "Other"))
        val seen = mutableListOf<String>()
        var filter = Filter()
        repeat(3) {
            val page = store.page(filter)
            seen.addAll(page.map { (it["messageBody"] ?: it["body"]) as String })
            val last = page.last()
            filter = Filter(
                before = (last["posted"] as Double).toLong(),
                beforeId = (last["id"] as Double).toLong(),
                beforeOrdinal = (last["ordinal"] as Double).toLong(),
            )
        }
        assertEquals(listOf("Other") + (85 downTo 0).map { "Line $it" }, seen)
        assertTrue(store.page(filter).isEmpty())
        val selected = store.detail(1, 23)["messages"] as List<*>
        assertEquals("Line 23", (selected.single() as Map<*, *>)["body"])
    }

    @Test fun repeatedIdenticalMessagesAndKeyReuseStayDistinct() {
        post(101, second, second)
        post(102, second, second)
        store.removed("demo", "key")
        post(103, second)
        assertEquals(3, store.page(Filter()).size)
        store.star(1, true)
        assertEquals(2, store.page(Filter(favorites = true)).size)
        store.delete(1)
        assertEquals(1, store.page(Filter()).size)
    }

    @Test fun expiryAndCloudSyncRespectMessageBoundaries() {
        store.preference("retention", "7")
        store.cloud.connect("https://example.org", "fake", 1, false)
        val now = System.currentTimeMillis()
        store.save(chat.copy(body = "old", messages = listOf(first)), now - 8 * 86400000L)
        store.save(chat.copy(body = "new", posted = 110, messages = listOf(first, second)), now)
        assertEquals(2, store.page(Filter()).size)
        val batch = store.cloud.batch()
        assertEquals(1, batch.length())
        assertFalse(batch.toString().contains("library"))
        assertFalse(batch.toString().contains("ريم"))
        store.cleanup(now)
        assertEquals(second.body, store.page(Filter()).single()["messageBody"])
    }

    @Test fun upgradingVersionThreePreservesSavedMessagesAndPlainPreviews() {
        helper.close()
        context.deleteDatabase("messages-test.db")
        context.openOrCreateDatabase("messages-test.db", 0, null).use { db ->
            helper.onUpgrade(db, 0, 3)
            db.execSQL("INSERT INTO applications VALUES('demo','Inbox',1)")
            db.execSQL("""INSERT INTO notifications(packageName,systemKey,notificationId,body,flags,
                posted,captured,updated,fingerprint,category,favorite) VALUES
                ('demo','chat',1,'preview',0,100,100,100,'test','msg',1),
                ('demo','plain',2,'plain',0,110,110,110,'test','msg',0)""")
            db.execSQL("INSERT INTO messages VALUES(1,0,'Example','saved',0)")
            db.version = 3
        }
        val rows = store.page(Filter())
        assertEquals(listOf("plain", "saved"), rows.map { it["messageBody"] })
        assertEquals(100.0, rows.last()["posted"])
        assertEquals(1.0, rows.last()["favorite"])
        assertEquals(0, store.cloud.pending())
    }

    @Test fun threadIdentityRequiresBothTheSourceAndStableShortcut() {
        val group = chat.copy(shortcut = "inbox", conversation = "Study group", messages = listOf(first))
        store.save(group)
        store.removed("demo", "key")
        store.save(group.copy(messages = listOf(second)))
        store.save(group.copy(systemKey = "other", shortcut = "different"))
        store.monitor("other", "Example", true)
        store.save(group.copy(packageName = "other"))
        assertEquals(3, store.threads("", "", 0).size)
        val rows = store.page(Filter(source = "demo", thread = "s:inbox"))
        assertEquals(2, rows.size)
        store.threadOption("demo", "s:different", "pinned", true)
        assertEquals("s:different", store.threads("demo", "Study", 0).first()["thread"])
        assertEquals(1, store.threads("other", "", 0).size)
    }

    @Test fun collectionsKeepIndividualMessagesLocalAndCascadeOnDeletion() {
        post(101,first,second)
        val library = store.collections
        val work = library.create("Work").toLong()
        val travel = library.create("Travel").toLong()
        val key = ItemKey(1,0)
        library.favorite(key,true)
        assertEquals(first.body,store.page(Filter(favorites=true)).single()["messageBody"])
        library.assign(work,listOf(key,key,ItemKey(1,1)),true)
        library.assign(travel,listOf(key),true)
        assertEquals(2,store.page(Filter(folder=work)).size)
        assertEquals(1,store.page(Filter(folder=travel)).size)
        library.assign(work,listOf(key),false)
        library.delete(travel)
        assertEquals(second.body,store.page(Filter(folder=work)).single()["messageBody"])
        assertEquals(2,store.page(Filter()).size)
        store.delete(1)
        assertEquals(0.0,library.all().single()["total"])
    }
}
