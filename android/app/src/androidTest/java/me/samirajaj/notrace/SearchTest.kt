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

    @Test fun latestGroupTitleDoesNotAttributeOtherPeoplesMessagesToTheLastSender() {
        store.save(item.copy(title = "Club: Maya", conversation = "Club", messages = listOf(
            Message("Ava", "older", 90), Message("Maya", "newer", 100)
        )))
        assertEquals(2, store.page(Filter(query = "Club")).size)
        assertEquals("newer", store.page(Filter(query = "Maya")).single()["messageBody"])
        store.save(item.copy(systemKey = "other", category = "msg", title = "Ava", body = "one"))
        store.save(item.copy(systemKey = "other", category = "msg", title = "Maya", body = "two"))
        assertEquals(3, store.threads("demo", "", 0).size)
    }

    @Test fun categoriesUseOnlyVisibleTextAndKeepLinksSearchable() {
        store.save(item.copy(body="رمز التحقق ٤٣٢١"))
        store.save(item.copy(body="طلبك جاهز https://example.org",systemKey="b"))
        assertEquals("codes",store.page(Filter(content="codes")).single()["kind"])
        assertEquals("orders",store.page(Filter(content="links")).single()["kind"])
        assertTrue(store.page(Filter(content="payments")).isEmpty())
    }

    @Test fun exclusionsRequireAnExactSourceAndIdentity() {
        val chat = item.copy(shortcut="a", category="msg",body="first")
        store.save(chat)
        store.threadOption("demo","s:a","excluded",true)
        store.removed("demo","key")
        store.save(chat.copy(body="not saved"))
        store.save(chat.copy(shortcut="b",body="unrelated"))
        assertEquals(2,store.page(Filter()).size)
        assertTrue(store.page(Filter(query="not saved")).isEmpty())
        store.resetExclusions()
        store.save(chat.copy(body="resumed"))
        assertEquals(3,store.page(Filter()).size)
    }

    @Test fun perAppLimitsAndOptionalCodeCleanupAreIndependent() {
        val now = System.currentTimeMillis()
        store.monitor("other","Other",true)
        store.preference("keep:demo","7")
        store.preference("expireCodes","yes")
        val past = now-8*86400000L
        store.save(item,past)
        store.save(item.copy(packageName="other"),past)
        store.save(item.copy(systemKey="2",body="Verification code 1234"),now-1_000_000L)
        store.save(item.copy(systemKey="3",body="OTP 4321", messages=listOf(
            Message("A","another note",98),Message("B","OTP 4321",100)
        )),now-1_000_000L)
        store.cleanup(now)
        assertEquals(2,store.page(Filter()).size)
        assertTrue(store.page(Filter(content="codes")).isEmpty())
        assertNull(store.detail(4)["body"])
        assertEquals(1,store.page(Filter(query="another note")).size)
    }
}
