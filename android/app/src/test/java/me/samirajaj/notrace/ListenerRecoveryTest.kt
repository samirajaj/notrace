package me.samirajaj.notrace

import org.junit.Assert.*
import org.junit.Test

class ListenerRecoveryTest {
    private var allowed = true
    private var requests = 0
    private var reject = false
    private val timers = ArrayDeque<() -> Unit>()
    private val delays = mutableListOf<Long>()
    private val listener = ListenerRecovery(
        granted = { allowed },
        requestRebind = {
            requests++
            if (reject) throw SecurityException()
        },
        schedule = { delay, task ->
            delays.add(delay)
            timers.addLast(task)
        },
    )

    private fun tick() = timers.removeFirst().invoke()

    @Test fun startupLetsAndroidConnectWithoutRebinding() {
        listener.recover()
        listener.onConnected()
        tick()
        listener.recover()
        assertTrue(timers.isEmpty())
        assertTrue(listener.connected)
        assertEquals(0, requests)
    }

    @Test fun repeatedDisconnectsCoalesceAndRetriesAreBounded() {
        listener.onConnected()
        listener.onDisconnected()
        listener.onDisconnected()
        listener.recover()
        assertEquals(1, timers.size)
        reject = true
        tick()
        reject = false
        tick()
        tick()
        assertEquals(3, requests)
        assertEquals(listOf(1_000L, 4_000L, 15_000L), delays)
        assertTrue(timers.isEmpty())
        assertFalse(listener.connected)
        listener.recover()
        tick()
        assertEquals(4, requests)
    }

    @Test fun revocationCancelsAutomaticAndManualRecovery() {
        listener.onDisconnected()
        tick()
        allowed = false
        tick()
        assertFalse(listener.retry())
        listener.recover()
        tick()
        assertEquals(1, requests)
        assertTrue(timers.isEmpty())
    }

    @Test fun aPreviousDisconnectCannotRestartACompletedAttempt() {
        listener.onDisconnected()
        tick()
        listener.onConnected()
        listener.onDisconnected()
        tick() // stale callback from the first disconnection
        assertEquals(1, requests)
        assertTrue(listener.retry())
        tick()
        assertEquals(2, requests)
        assertFalse(listener.connected)
        listener.onConnected()
        assertTrue(listener.retry())
        assertEquals(2, requests)
    }
}
