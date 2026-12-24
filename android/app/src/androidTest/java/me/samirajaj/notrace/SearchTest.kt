package me.samirajaj.notrace

import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class SearchTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val helper = ArchiveSchema(context, "search-test.db")
    private val store = ArchiveStore(context, helper)
    private val item = Snapshot("demo", "key", 1, 100)

    @Before fun create() = store.monitor("demo", "إشعارات", true)
    @After fun close() {
        helper.close()
        context.deleteDatabase("search-test.db")
    }

    @Test fun normalizedTextAndFiltersPreserveOriginalContent() {
        val raw = "خُطّـة  ١٢٣ https://example.org"
        store.save(item.copy(messages = listOf(Message("أَحْمَد",raw,99))))
        val filter = Filter(query="خطة 123",sender="احمد",content="links",start=98,end=100)
        assertEquals(raw, store.page(filter).single()["messageBody"])
        assertEquals(1, store.threads("demo","احمد",0).size)
        assertEquals(1, store.page(Filter(query="اشعارات",content="numbers")).size)
        assertTrue(store.page(filter.copy(content="alerts")).isEmpty())
        assertTrue(store.page(filter.copy(query="%_")).isEmpty())
    }

    @Test fun relevanceAndAscendingCursorsHandleEqualTimes() {
        repeat(46) {
            store.save(item.copy(systemKey="k$it", body=if (it<42) "needle" else "a needle"))
        }
        for (sort in listOf("oldest","relevant")) {
            val filter = Filter(query="needle", sort=sort)
            val page = store.page(filter)
            assertEquals(46.0, page.first()["matches"])
            assertEquals(if (sort=="oldest") 1.0 else 42.0, page.first()["id"])
            val last = page.last()
            val more = store.page(filter.copy(before=100, beforeId=(last["id"] as Double).toLong(),
                score=(last["score"] as Double).toLong()))
            assertEquals(6,more.size)
            assertEquals(46,(page+more).map { it["id"] }.distinct().size)
        }
    }

    @Test fun categoriesUseOnlyVisibleTextAndKeepLinksSearchable() {
        store.save(item.copy(body="رمز التحقق ٤٣٢١"))
        store.save(item.copy(body="طلبك جاهز https://example.org",systemKey="b"))
        assertEquals("codes",store.page(Filter(content="codes")).single()["kind"])
        assertEquals("orders",store.page(Filter(content="links")).single()["kind"])
        assertTrue(store.page(Filter(content="payments")).isEmpty())
    }
}
