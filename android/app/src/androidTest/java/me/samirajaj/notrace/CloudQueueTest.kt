package me.samirajaj.notrace

import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class CloudQueueTest {
    @Test fun upgradedArchiveRequiresConsentAndRejectsStaleAcknowledgements() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val helper = ArchiveSchema(context, "queue-test.db")
        try {
            context.openOrCreateDatabase("queue-test.db", 0, null).use { db ->
                helper.onUpgrade(db, 0, 2)
                db.execSQL("INSERT INTO applications VALUES('demo','Demo',1)")
                db.version = 2
            }
            val store = ArchiveStore(context, helper)
            val item = Snapshot("demo", "local-key", 1, 100, body = "مرحبا")
            store.save(item)
            val queue = store.cloud
            assertNull(queue.link())
            assertEquals(0, queue.pending())
            queue.connect("https://example.org", "fake", 1, false)
            assertEquals(0, queue.pending())
            store.save(item.copy(systemKey = "second-key"))
            val sent = queue.batch()
            assertEquals(1, sent.length())
            assertFalse(sent.toString().contains("second-key"))
            store.star(2, true)
            queue.accept(sent, JSONArray())
            assertEquals(1, queue.pending())
            val action = JSONObject()
                .put("remote", sent.getJSONObject(0).getString("remote"))
                .put("action", "remove")
                .put("seq", 1)
            queue.accept(queue.batch(), JSONArray().put(action))
            assertEquals(1, store.page(Filter()).size)
            assertTrue(queue.batch().getJSONObject(0).getBoolean("deleted"))
            queue.disconnect()
            queue.connect("https://example.org", "fake", 2, true)
            assertEquals(1, queue.pending())
            store.delete(null)
            assertTrue(queue.batch().getJSONObject(0).getBoolean("deleted"))
        } finally {
            helper.close()
            context.deleteDatabase("queue-test.db")
        }
    }
    @Test fun inboxUploadRequiresConsentAndPaginatesWithTombstones() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val helper = ArchiveSchema(context, "events-test.db")
        try {
            val store = ArchiveStore(context, helper)
            store.monitor("demo", "Inbox", true)
            val snapshot = Snapshot("demo", "x", 1, 200, shortcut = "private-key",
                messages = List(12) { Message("Sender", "Item $it", it+1L) })
            store.save(snapshot)
            val queue = store.cloud
            queue.connect("https://example.org", "test", 1, true)
            assertFalse(queue.batch().toString().contains("Item 1"))
            queue.disconnect()
            queue.connect("https://example.org", "test", 2, false, true)
            assertEquals(0, queue.pending())
            queue.disconnect()
            queue.connect("https://example.org", "test", 3, true, true)
            val part = queue.batch()
            assertFalse(part.toString().contains("private-key"))
            fun length(batch: JSONArray) =
                batch.getJSONObject(0).getJSONObject("inbox").getJSONArray("messages").length()
            assertEquals(8, length(part))
            queue.accept(part, JSONArray())
            assertEquals(4, length(queue.batch()))
            queue.accept(queue.batch(), JSONArray())
            assertEquals(0, queue.pending())
            helper.writableDatabase.execSQL("DELETE FROM messages WHERE ordinal=5")
            assertTrue(queue.batch().toString().contains("\"deleted\":true"))
            store.delete(null)
            assertTrue(queue.batch().getJSONObject(0).getBoolean("deleted"))
        } finally {
            helper.close()
            context.deleteDatabase("events-test.db")
        }
    }
}
