package me.samirajaj.notrace

import android.database.sqlite.SQLiteException
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class ArchiveStoreTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val helper = ArchiveSchema(context, "synthetic.db")
    private val store = ArchiveStore(context, helper)
    private val item = Snapshot("demo.one", "a", 1, 100, body = "مرحبا 😀", groupKey = "group")

    @Before fun create() = store.monitor("demo.one", "Example", true)
    @After fun close() {
        helper.close()
        context.deleteDatabase("synthetic.db")
    }

    @Test fun lastSaveExcludesSkippedEventsAndDeletedPreviews() {
        assertEquals(0L, store.lastSaved())
        assertFalse(store.save(item.copy(packageName = "other"), 5))
        assertTrue(store.save(item, 10))
        assertFalse(store.save(item, 11))
        assertEquals(10L, store.lastSaved())
        assertTrue(store.save(item.copy(body = "new"), 12))
        store.star(1, true)
        assertEquals(12L, store.lastSaved())
        store.delete(1)
        assertEquals(0L, store.lastSaved())
    }

    @Test fun selectionUpdatesAndReusedKeys() {
        store.save(item.copy(packageName = "other"))
        assertTrue(store.page(Filter()).isEmpty())
        store.save(item, 10)
        store.save(item, 11)
        assertEquals(10.0, store.detail(1)["updated"])
        store.star(1, true)
        store.save(item.copy(body = "new", messages = listOf(Message("ليلى", "100%_", 5))), 12)
        assertEquals("new", store.page(Filter(query = "ليلى", favorites = true)).single()["body"])
        assertEquals(1, store.page(Filter(query = "%_")).size)
        assertEquals(0, store.page(Filter(query = "x%")).size)
        assertEquals(10.0, store.detail(1)["captured"])
        store.removed("demo.one", "a")
        store.save(item)
        store.monitor("demo.one", "Example", false)
        store.save(item.copy(systemKey = "b"))
        assertEquals(2, store.page(Filter()).size)
        store.delete(1)
        assertEquals(0L, helper.readableDatabase.compileStatement("SELECT count(*) FROM messages").use {
            it.simpleQueryForLong()
        })
    }

    @Test fun paginationDateRetentionAndPictures() {
        repeat(43) { store.save(item.copy(systemKey = "$it", picture = byteArrayOf(1)), 1) }
        val rows = store.page(Filter(start = 100, end = 101))
        assertEquals(40, rows.size)
        assertEquals(3, store.page(Filter(before = 100, beforeId = 4)).size)
        assertTrue(store.page(Filter(end = 100)).isEmpty())
        assertNotNull(store.detail(1)["picture"])
        store.preference("retention", "7")
        assertTrue(store.page(Filter()).isEmpty())
        assertTrue(context.filesDir.resolve("synthetic.db-pictures").listFiles().isNullOrEmpty())
    }

    @Test fun failedWriteRollsBackAndNextEventSucceeds() {
        store.save(item)
        val db = helper.writableDatabase
        db.execSQL("CREATE TRIGGER fail BEFORE INSERT ON messages BEGIN SELECT RAISE(ABORT,'test'); END")
        assertThrows(SQLiteException::class.java) {
            store.save(item.copy(body = "changed", messages = listOf(Message(null, "x", 5))))
        }
        assertEquals(item.body, store.detail(1)["body"])
        db.execSQL("DROP TRIGGER fail")
        store.save(item.copy(body = "next"))
        assertEquals("next", store.detail(1)["body"])
    }

    @Test fun upgradePreservesHistory() {
        helper.close()
        context.deleteDatabase("synthetic.db")
        context.openOrCreateDatabase("synthetic.db", 0, null).use { db ->
            helper.onUpgrade(db, 0, 1)
            db.execSQL("INSERT INTO applications VALUES('demo.one','Example',1)")
            db.execSQL("""INSERT INTO notifications(packageName,systemKey,notificationId,body,flags,
                posted,captured,updated,fingerprint) VALUES('demo.one','a',1,?,0,100,100,100,'test')""",
                arrayOf(item.body))
            db.version = 1
        }
        assertEquals(item.body, store.detail(1)["body"])
        assertEquals(11, helper.readableDatabase.version)
    }
}
