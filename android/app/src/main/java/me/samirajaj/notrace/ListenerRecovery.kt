package me.samirajaj.notrace

// All events and timers run on the main looper. The archive worker only reads connected.
internal class ListenerRecovery(
    private val granted: () -> Boolean,
    private val requestRebind: () -> Unit,
    private val schedule: (Long, () -> Unit) -> Unit,
) {
    @Volatile var connected = false
        private set
    private var pending: Any? = null
    private val delays = longArrayOf(1_000, 4_000, 15_000)

    fun onConnected() {
        connected = true
        pending = null
    }

    fun onDisconnected() {
        connected = false
        recover()
    }

    // Let Android bind first. Coalesce disconnect, destruction and foreground events.
    fun recover() {
        if (connected || pending != null) return
        val token = Any()
        pending = token
        attempt(token, 0)
    }

    private fun attempt(token: Any, index: Int) {
        schedule(delays[index]) {
            if (pending !== token) return@schedule
            if (!granted()) {
                pending = null
                return@schedule
            }
            request()
            if (pending !== token) return@schedule
            if (index == delays.lastIndex) pending = null else attempt(token, index + 1)
        }
    }

    fun retry(): Boolean {
        pending = null
        if (!granted()) return false
        return connected || request()
    }

    // Acceptance is not a connection. Only onListenerConnected can confirm delivery.
    private fun request() = runCatching { requestRebind() }.isSuccess
}
