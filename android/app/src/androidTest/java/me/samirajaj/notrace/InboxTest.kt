package me.samirajaj.notrace

import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class InboxTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val helper = ArchiveSchema(context, "inbox-test.db")
    private val store = ArchiveStore(context, helper)
    private val note = Snapshot("sample", "live", 1, 200, person = "peer", category = "msg")

    @Before fun init() = store.monitor("sample", "Sample", true)

    @After fun close() {
        helper.close()
        context.deleteDatabase("inbox-test.db")
    }

    @Test fun singleConversationRetainsThreeHundredMessagesAndManualReadState() {
        repeat(15) { window ->
            val batch = List(20) { index ->
                val time = window * 20L + index + 1
                Message("ريم", "Message $time", time)
            }
            store.save(note.copy(messages = batch, posted = 201L + window))
            if (window == 13) store.readThread("sample", "p:peer")
        }
        val row = store.threads("", "", 0, "unread").single()
        assertEquals(300.0, row["total"])
        assertEquals(20.0, row["unread"])
        assertEquals(281.0, row["firstUnread"])
        assertEquals(1.0, row["firstTime"])
        assertEquals("Message 300", row["preview"])
        store.page(Filter(thread = "p:peer", source = "sample"))
        store.detail(1, 299)
        assertEquals(20.0, store.stats()["unread"])
        store.mark(listOf(ItemKey(1, 299)), true)
        assertEquals(19.0, store.stats()["unread"])
        store.mark(listOf(ItemKey(1, 299)), false)
        assertEquals(20.0, store.stats()["unread"])
        store.readThread("sample", "p:peer")
        assertTrue(store.threads("", "", 0, "unread").isEmpty())
    }

    @Test fun groupingIsStableAcrossPagesAndContextUsesTheExactNotification() {
        store.monitor("other", "Other", true)
        repeat(86) { index ->
            val pkg = if (index % 2 == 0) "other" else "sample"
            store.save(Snapshot(pkg, "key$index", index, 1000L + index,
                channel = "feed$index", title = "News"))
        }
        assertEquals("sample", store.threads("", "", 0).first()["packageName"])
        store.preference("inboxOrder", "app")
        val rows = listOf(0, 40, 80).flatMap { store.threads("", "", it) }
        assertEquals(86, rows.map { it["packageName"] to it["thread"] }.distinct().size)
        assertTrue(rows.take(43).all { it["packageName"] == "other" })
        assertTrue(rows.drop(43).all { it["packageName"] == "sample" })
        val entry = store.page(Filter(source = "sample")).first()
        val thread = store.threadFor((entry["id"] as Double).toLong())
        assertEquals("sample", thread["packageName"])
        assertEquals(rows[43]["thread"], thread["thread"])
        store.preference("inboxOrder", "recent")
        assertEquals("sample", store.threads("", "", 0).first()["packageName"])
    }

    @Test fun groupIdentityAndChannelAlertsStaySeparate() {
        val peer = Message("ريم", "Private", 50)
        store.save(note.copy(messages = listOf(peer)))
        store.save(note.copy(systemKey = "second", messages = listOf(peer.copy(sent = 60))))
        store.save(note.copy(systemKey = "group", group = true, conversation = "Team",
            messages = listOf(peer.copy(body = "Public", sent = 70))))
        for (i in 1..3) store.save(Snapshot("sample", "order$i", i, 80L + i, channel = "delivery", title = "Order $i"))
        assertEquals(3, store.threads("", "", 0).size)
        assertEquals(3.0, store.threads("", "", 0, "alerts").single()["total"])
        assertEquals("Team", store.threads("", "", 0, "groups").single()["name"])
        assertEquals(2.0, store.threads("", "Private", 0).single()["total"])
        assertEquals(7, (store.stats()["days"] as List<*>).size)
    }

    @Test fun repostedWindowsRetainCountsWithoutMergingUnrelatedConversations() {
        val first = Message("ريم", "Hello", 50)
        val second = first.copy(body = "Two", sent = 60)
        store.save(note.copy(messages = listOf(first)))
        store.readThread("sample", "p:peer")
        store.removed("sample", "live")
        store.save(note.copy(systemKey = "repost", messages = listOf(first)))
        assertEquals(1.0, store.stats()["total"])
        store.save(note.copy(systemKey = "next", messages = listOf(first, first, second)))
        val row = store.threads("", "", 0).single()
        assertEquals(3.0, row["total"])
        assertEquals(2.0, row["unread"])
        store.save(note.copy(systemKey = "other", person = "other", messages = listOf(first)))
        assertEquals(2, store.threads("", "", 0).size)
        assertEquals(4.0, store.stats()["messages"])
    }

    @Test fun iconsAreSharedAndPurgedWithTheLastReference() {
        val image = Thumbnail("icon", "AA==")
        store.save(note.copy(large = image, messages = listOf(
            Message("A", "Context", 10, image, contextOnly = true),
            Message("A", "New", 30, image))))
        assertEquals(1.0, store.stats()["icons"])
        assertEquals(1.0, store.stats()["unread"])
        assertEquals("icon", store.page(Filter()).first()["portrait"])
        assertEquals("data:image/png;base64,AA==", store.thumbnailUri("icon"))
        store.delete(null)
        assertEquals(0.0, store.stats()["icons"])
    }
}
