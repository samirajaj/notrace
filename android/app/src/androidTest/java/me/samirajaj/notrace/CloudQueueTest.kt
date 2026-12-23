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
            val db = helper.writableDatabase
            db.execSQL("DROP TRIGGER cloud_created")
            db.execSQL("DROP TRIGGER cloud_changed")
            db.execSQL("DROP TRIGGER cloud_removed")
            db.execSQL("DROP TABLE cloud_items")
            db.execSQL("DROP TABLE cloud_link")
            db.execSQL("INSERT INTO applications VALUES('demo','Demo',1)")
            db.version = 2
            helper.close()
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
}
