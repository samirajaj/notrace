package me.samirajaj.notrace.cloud

import android.content.Context
import me.samirajaj.notrace.ArchiveRuntime
import me.samirajaj.notrace.ArchiveStore
import org.json.JSONObject
import java.util.concurrent.Callable
import java.util.concurrent.Executors

internal class CloudSync(context: Context, private val runtime: ArchiveRuntime) {
    private val network = Executors.newSingleThreadExecutor()
    private val jobs = CloudJobs(context)

    // Wait only on the network thread. Capture never waits for an HTTP response.
    private fun <T> local(block: ArchiveStore.() -> T): T =
        runtime.worker.submit(Callable { runtime.store.block() }).get()

    fun changed() {
        val current = runtime.store.cloud.link() ?: return
        if (current.problem != "revoked") {
            jobs.periodic()
            jobs.kick()
        }
    }

    fun pair(host: String, code: String, history: Boolean, inbox: Boolean, complete: (Boolean) -> Unit) {
        network.execute {
            val result = runCatching {
                val origin = CloudHttp.origin(host)
                require(local { cloud.link() == null })
                val response = CloudHttp.post(origin, "pair", JSONObject().put("code", code.trim()))
                require(!inbox || response.optBoolean("inbox"))
                val ciphertext = CloudKey.seal(origin, response.getString("token"))
                local {
                    cleanup()
                    cloud.connect(origin, ciphertext, response.getInt("id"), history, inbox)
                    changed()
                }
            }
            complete(result.isSuccess)
        }
    }

    fun disconnect() {
        runtime.store.cloud.disconnect()
        jobs.cancel()
    }

    fun sync(complete: (Boolean) -> Unit) {
        network.execute {
            var retry = true
            try {
                for (index in 1..20) {
                    if (!exchange()) {
                        retry = false
                        break
                    }
                }
            } catch (_: AccessRevoked) {
                retry = false
                runCatching { local { cloud.problem("revoked"); jobs.cancel() } }
            } catch (_: Exception) {
                runCatching { local { cloud.problem("offline") } }
            } finally {
                complete(retry)
            }
        }
    }

    private fun exchange(): Boolean {
        val (link, entries) = local {
            cleanup()
            cloud.link() to cloud.batch()
        }
        if (link == null || link.problem == "revoked") return false
        val payload = JSONObject().put("ack", link.ack).put("entries", entries)
        val response = CloudHttp.post(link.origin, "sync", payload, CloudKey.open(link))
        val changes = response.getJSONArray("changes")
        require(changes.length() <= 50)
        return local {
            if (cloud.link()?.credential != link.credential) return@local false
            cloud.accept(entries, changes)
            if (changes.length() > 0) {
                sweep()
                runtime.revision++
            }
            cloud.pending() > 0 || changes.length() > 0
        }
    }
}
