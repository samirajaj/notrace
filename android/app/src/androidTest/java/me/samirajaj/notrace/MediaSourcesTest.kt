package me.samirajaj.notrace

import android.content.ContentValues
import android.graphics.Bitmap
import android.os.Build
import android.provider.MediaStore
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test

class MediaSourcesTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val resolver = context.contentResolver

    @Test fun publishedImagesMatchOnlyOwnerAndPostConsentWindow() {
        if (Build.VERSION.SDK_INT < 29) return
        val owner = context.packageName
        val start = System.currentTimeMillis() - 3000
        val images = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        val uri = checkNotNull(resolver.insert(images,ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME,"notrace-synthetic-source.png")
            put(MediaStore.MediaColumns.MIME_TYPE,"image/png")
            put(MediaStore.MediaColumns.IS_PENDING,1)
        }))
        try {
            val bitmap = Bitmap.createBitmap(32,32,Bitmap.Config.ARGB_8888)
            checkNotNull(resolver.openOutputStream(uri)).use { bitmap.compress(Bitmap.CompressFormat.PNG,100,it) }
            val sources = MediaSources(context)
            val found = mutableListOf<MediaCandidate>()
            fun scan(pkg: String, since: Long) {
                sources.indexed(pkg,"photo",since) {
                    if (it.uri.lastPathSegment == uri.lastPathSegment) found.add(it)
                    true
                }
            }
            scan(owner,start)
            assertTrue("Pending image",found.isEmpty())
            resolver.update(uri,ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING,0) },null,null)
            scan("demo.unknown",start)
            scan(owner,System.currentTimeMillis()+1000)
            assertTrue("Unattributed or historical image",found.isEmpty())
            scan(owner,start)
            assertEquals("Visible published image",1,found.size)
            assertEquals("photo",found.single().input.kind)
            if (Build.VERSION.SDK_INT >= 30) {
                val volume = MediaStore.VOLUME_EXTERNAL_PRIMARY
                val latest = MediaStore.getGeneration(context,volume)
                fun contains(after: Long, seen: Set<String>): Boolean {
                    var matched = false
                    assertTrue(sources.indexed(mapOf(owner to start),"photo",
                        LibraryWindow(volume,after=after,through=latest),{ seen },{ true }) {
                        if (it.uri.lastPathSegment == uri.lastPathSegment) matched = true
                        true
                    })
                    return matched
                }
                assertTrue(contains(0,emptySet()))
                assertFalse(contains(latest,emptySet()))
                assertFalse(contains(0,setOf(checkNotNull(found.single().input.stamp))))
            }
        } finally {
            resolver.delete(uri,null,null)
        }
    }

    // Only on a dedicated emulator with the synthetic fixture and a library grant.
    @Test fun selectedFixtureSource() {
        if (InstrumentationRegistry.getArguments().getString("syntheticMedia") != "yes") return
        val pkg = "me.samirajaj.notrace.fixture"
        assertTrue("Image access","photo" in context.mediaAccess())
        assertNotNull("Visible publisher",context.packageManager.getLaunchIntentForPackage(pkg))
        val fields = arrayOf("_display_name","owner_package_name","date_added","_size","relative_path","mime_type")
        val media = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        checkNotNull(resolver.query(media,fields,"_display_name=?",arrayOf("demo-source.png"),null)).use {
            assertTrue("Visible fixture image",it.moveToFirst())
            assertTrue("Visible owner",it.getString(1) == pkg)
            assertTrue("Clock",it.getLong(2)*1000 in 1..System.currentTimeMillis())
            assertTrue("Size",it.getLong(3)>0)
            assertTrue("Path",it.getString(4)!=null)
            assertTrue("Type",it.getString(5)=="image/png")
        }
        var found = false
        MediaSources(context).indexed(pkg,"photo",1) {
            if (it.input.name == "demo-source.png") found = true
            true
        }
        assertTrue("Indexed fixture image",found)
    }
}
