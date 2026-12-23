package me.samirajaj.notrace

import org.junit.Assert.*
import org.junit.Test

class SnapshotTest {
    @Test fun optInIsRequiredAndSummariesAreSkipped() {
        assertTrue(eligible(true, true, true, false, false))
        assertFalse(eligible(false, true, true, false, false))
        assertFalse(eligible(true, false, true, false, false))
        assertFalse(eligible(true, true, false, false, false))
        assertFalse(eligible(true, true, true, true, false))
        assertFalse(eligible(true, true, true, false, true))
    }

    @Test fun boundedTextPreservesArabicAndAvoidsBrokenSurrogates() {
        assertNull(null.bounded())
        assertNull(" ".bounded())
        assertEquals("أهلا", "أهلا😀".bounded(5))
        assertEquals("أهلا😀", "أهلا😀".bounded(6))
        assertEquals(4096, "x".repeat(80000).bounded()?.length)
    }
}
