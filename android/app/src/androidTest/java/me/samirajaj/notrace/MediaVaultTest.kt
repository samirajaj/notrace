package me.samirajaj.notrace

import android.net.Uri
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import java.io.RandomAccessFile

class MediaVaultTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val name = "media-synthetic.db"
    private val helper = ArchiveSchema(context,name)
    private val store = ArchiveStore(context,helper)
    private val vault = store.media
    private val pkg = "demo.one"
    private val note = Snapshot(pkg,"sample",1,100,body="demo",picture=byteArrayOf(1,2))
    private fun stage(data: ByteArray) = stageMedia(vault.temp,data.inputStream(),MIB)
    private val input = MediaInput("picker","test.opus","audio/ogg")

    @Before fun init() = store.monitor(pkg,"Demo",true)
    @After fun close() {
        store.delete(null)
        helper.close()
        context.deleteDatabase(name)
    }

    @Test fun previousPreviewsSurviveUpdatesAndFollowNotificationDeletion() {
        assertTrue(store.save(note,10))
        assertTrue(store.save(note.copy(body="second",picture=null),11))
        assertNotNull(store.detail(1)["picture"])
        assertEquals(1.0,store.page(Filter()).single()["hasMedia"])
        assertTrue(store.save(note.copy(body="third"),12))
        assertTrue(store.save(note.copy(picture=byteArrayOf(2,3)),13))
        assertEquals(2,vault.page(MediaFilter(parent=1)).size)
        assertEquals(2,vault.page(MediaFilter(thread="a:",pkg=pkg)).size)
        assertTrue(vault.save(input,stage(byteArrayOf(7))))
        val id = vault.page(MediaFilter(unlinked=true)).single().long("id")
        vault.link(id,1)
        assertEquals(3,vault.page(MediaFilter(parent=1)).size)
        assertEquals(3,vault.page(MediaFilter(thread="a:",pkg=pkg)).size)
        assertEquals(5L,vault.limits().long("used"))
        store.delete(1)
        assertEquals(1L,vault.limits().long("used"))
        assertEquals(id,vault.page(MediaFilter(unlinked=true)).single().long("id"))
    }

    @Test fun encryptedCopySurvivesSourceDeletionAndSupportsAuthenticatedSeeking() {
        val bytes = ByteArray(640123) { (it % 239).toByte() }
        val original = context.cacheDir.resolve("synthetic-original").apply { writeBytes(bytes) }
        val staged = original.inputStream().use { stageMedia(vault.temp,it,MIB) }
        assertTrue(vault.save(input,staged))
        original.delete()
        assertFalse(vault.save(input,stage(bytes)))
        val row = vault.item(1)
        val file = context.filesDir.resolve("$name-pictures").resolve(row["filename"] as String)
        assertFalse(file.readBytes().contentEquals(bytes))
        vault.reader(row).use { r ->
            val part = ByteArray(51)
            assertEquals(51,r.readAt(540000,part,0,51))
            assertArrayEquals(bytes.copyOfRange(540000,540051),part)
            assertArrayEquals(bytes,r.stream().readBytes())
            assertEquals(-1,r.readAt(bytes.size.toLong(),part,0,1))
        }
        RandomAccessFile(file,"rw").use { it.seek(99); val old = it.read(); it.seek(99); it.write(old xor 1) }
        assertThrows(Exception::class.java) { vault.reader(row).use { it.stream().readBytes() } }
        vault.delete(1)
        assertFalse(file.exists())
    }

    @Test fun limitsOptInAndSearch() {
        assertTrue(vault.rules().isEmpty())
        vault.rule(pkg,"voice",true)
        assertEquals(1,vault.rules().size)
        store.monitor(pkg,"Demo",false)
        assertTrue(vault.rules().isEmpty())
        assertThrows(IllegalArgumentException::class.java) {
            stageMedia(vault.temp,ByteArray(20).inputStream(),10)
        }
        assertTrue(vault.temp.listFiles().isNullOrEmpty())
        repeat(35) { assertTrue(vault.save(input,stage(byteArrayOf(it.toByte())),1)) }
        val page = vault.page(MediaFilter(query="test",kind="voice"))
        assertEquals(32,page.size)
        assertEquals(33,vault.queries.page(MediaFilter(),lookAhead=true).size)
        assertEquals(3,vault.page(MediaFilter(before=page.last().long("id"))).size)
        vault.favorite(2,true)
        vault.configure(16,256,7,true)
        assertEquals(2L,vault.page(MediaFilter()).single().long("id"))
        vault.configure(16,256,7,false)
        assertTrue(vault.page(MediaFilter()).isEmpty())
    }

    @Test fun foldersMustMatchTheirSelectedSource() {
        fun tree(path: String) = Uri.parse("content://com.android.externalstorage.documents/tree/" +
            Uri.encode("primary:Android/$path"))
        assertTrue(localMediaFolder(tree("media/$pkg/Photos"),pkg))
        assertFalse(localMediaFolder(tree("media/$pkg.other"),pkg))
        assertFalse(localMediaFolder(tree("data/$pkg"),pkg))
        assertFalse(localMediaFolder(tree("media/$pkg/.hidden"),pkg))
        assertFalse(localMediaFolder(tree("media/$pkg/../demo.two"),pkg))
    }

    @Test fun totalsMigrateAndRollBackWithMedia() {
        helper.close()
        context.deleteDatabase(name)
        context.openOrCreateDatabase(name,0,null).use { db ->
            helper.onUpgrade(db,0,10)
            for (file in listOf("first","second")) {
                db.execSQL("""INSERT INTO media(pkg,source,name,mime,kind,created,filename,bytes,terms)
                    VALUES('','picker','sample','audio/ogg','voice',1,?,7,'')""",arrayOf(file))
            }
            db.version = 10
        }
        assertEquals(14L,vault.limits().long("used"))
        val db = helper.writableDatabase
        db.beginTransaction()
        try {
            db.execSQL("UPDATE media SET bytes=11,kind='audio' WHERE id=1")
            assertEquals(18L,vault.limits().long("used"))
            assertEquals(2,db.rows("SELECT * FROM media_usage").size)
        } finally { db.endTransaction() }
        assertEquals(14L,vault.limits().long("used"))
        assertEquals(2L,db.rows("SELECT total FROM media_usage").single().long("total"))
        assertTrue(vault.save(input,stage(byteArrayOf(7))))
        assertFalse(vault.save(input,stage(byteArrayOf(7))))
        assertEquals(15L,vault.limits().long("used"))
        store.delete(null)
        assertEquals(0L,vault.limits().long("used"))
        assertTrue(db.rows("SELECT * FROM media_usage").isEmpty())
    }

    @Test fun clearCancelsStagingAndConsentChangesResetScanPosition() {
        vault.scanned("volume","photo","v1",27)
        assertEquals(27L,vault.lastScan("volume","photo","v1"))
        assertEquals(0L,vault.lastScan("volume","photo","v2"))
        vault.rule(pkg,"photo",true)
        assertEquals(0L,vault.lastScan("volume","photo","v1"))
        vault.scanned("volume","photo","v1",30)
        val start = vault.epoch
        var blocks = 0
        assertThrows(IllegalStateException::class.java) {
            stageMedia(vault.temp,ByteArray(600000).inputStream(),MIB) {
                if (++blocks == 2) store.delete(null)
                vault.epoch == start
            }
        }
        assertTrue(vault.temp.listFiles().isNullOrEmpty())
        assertEquals(0L,vault.lastScan("volume","photo","v1"))
        assertEquals(0L,vault.limits().long("used"))
    }

    @Test fun upgradeFromNineKeepsPreviewAndText() {
        helper.close()
        context.deleteDatabase(name)
        context.filesDir.resolve("$name-pictures").apply { mkdirs() }.resolve("old.jpg").writeBytes(byteArrayOf(4))
        context.openOrCreateDatabase(name,0,null).use { db ->
            helper.onUpgrade(db,0,9)
            db.execSQL("INSERT INTO applications(packageName,label,enabled) VALUES('demo.one','Example',1)")
            db.execSQL("""INSERT INTO notifications(packageName,systemKey,notificationId,body,flags,
                posted,captured,updated,fingerprint) VALUES('demo.one','a',1,'demo',0,100,100,100,'test')""")
            db.execSQL("INSERT INTO attachments VALUES(1,'old.jpg',1)")
            db.version = 9
        }
        assertEquals("demo",store.detail(1)["body"])
        assertNotNull(store.detail(1)["picture"])
        assertEquals(1,vault.page(MediaFilter(parent=1)).size)
        assertTrue(vault.rules().isEmpty())
    }
}
