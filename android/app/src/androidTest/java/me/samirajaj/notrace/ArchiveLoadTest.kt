package me.samirajaj.notrace

import android.os.Bundle
import android.os.Debug
import android.os.SystemClock
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Test

/** Only synthetic rows. Timing is diagnostic and never a pass/fail condition. */
class ArchiveLoadTest {
    @Test fun largeArchive() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val profile = InstrumentationRegistry.getArguments().getString("profileArchive") == "yes"
        val name = "load-synthetic.db"
        val helper = ArchiveSchema(context,name)
        try {
            val store = ArchiveStore(context,helper)
            store.monitor("demo.synthetic","Demo",true)
            val db = helper.writableDatabase
            db.execSQL("""WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<10000)
                INSERT INTO notifications(packageName,systemKey,notificationId,body,posted,captured,updated,
                    fingerprint,thread,terms,unread,flags)
                SELECT 'demo.synthetic','k'||i,i,'Test notification '||i,i,i,i,'f'||i,'s:'||(i%250),
                    'test notification '||i,i%2,0 FROM seq""")
            db.execSQL("""INSERT INTO media(pkg,source,name,mime,kind,created,filename,bytes,terms,hash)
                SELECT packageName,'indexed','photo.jpg','image/jpeg','photo',posted,'file'||id,8192,'photo.jpg','h'||id
                FROM notifications""")
            val media = store.media
            assertEquals(10000L*8192,store.media.state().long("used"))
            assertEquals(32,media.page(MediaFilter()).size)
            assertEquals(40,store.threads("","",0).size)
            assertEquals(40,store.page(Filter()).size)
            if (!profile) return
            val report = StringBuilder()
            fun measure(label: String, block: () -> Unit) {
                block()
                val times = mutableListOf<Long>()
                val cpu = mutableListOf<Long>()
                repeat(5) {
                    val start = SystemClock.elapsedRealtimeNanos()
                    val begin = Debug.threadCpuTimeNanos()
                    block()
                    cpu.add((Debug.threadCpuTimeNanos()-begin)/1000)
                    times.add((SystemClock.elapsedRealtimeNanos()-start)/1000)
                }
                report.append("$label wall_us=" + times.sorted()[2] + " cpu_us=" + cpu.sorted()[2] + "\n")
            }
            report.append("pss_start_kib=" + Debug.getPss() + "\n")
            measure("quota_x100") { repeat(100) { check(media.remaining()>0) } }
            measure("media_state_x10") { repeat(10) { media.state() } }
            measure("threads") { store.threads("","",0) }
            measure("history") { store.page(Filter()) }
            measure("media_page") { media.page(MediaFilter()) }
            report.append("pss_end_kib=" + Debug.getPss() + "\n")
            instrumentation.sendStatus(2,Bundle().apply { putString("stream","\n$report") })
        } finally {
            helper.close()
            context.deleteDatabase(name)
        }
    }
}
