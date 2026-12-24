package me.samirajaj.notrace.cloud

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import me.samirajaj.notrace.MainApplication
import me.samirajaj.notrace.NativeCloudSpec
import java.util.concurrent.RejectedExecutionException

internal class CloudModule(context: ReactApplicationContext) : NativeCloudSpec(context) {
    private val runtime = (context.applicationContext as MainApplication).archive

    private fun local(promise: Promise, action: () -> Any) {
        try {
            runtime.worker.execute {
                try {
                    promise.resolve(action())
                } catch (_: Exception) {
                    promise.reject("LOCAL_ERROR", "Cloud operation failed")
                }
            }
        } catch (_: RejectedExecutionException) {
            promise.reject("ARCHIVE_BUSY", "Try again")
        }
    }

    override fun state(promise: Promise) = local(promise) {
        val queue = runtime.store.cloud
        val link = queue.link()
        Arguments.createMap().apply {
            putString("origin", link?.origin.orEmpty())
            putBoolean("inbox", link?.inbox == true)
            putInt("device", link?.device ?: 0)
            putDouble("synced", link?.synced?.toDouble() ?: 0.0)
            putInt("pending", queue.pending())
            putString("problem", link?.problem.orEmpty())
        }
    }

    override fun pair(origin: String, code: String, history: Boolean, inbox: Boolean, promise: Promise) {
        runtime.cloud.pair(origin, code, history, inbox) { ok ->
            if (ok) promise.resolve(true)
            else promise.reject("PAIR_FAILED", "Pairing failed")
        }
    }

    override fun disconnect(promise: Promise) = local(promise) {
        runtime.cloud.disconnect()
        true
    }

    override fun sync(promise: Promise) {
        runtime.cloud.sync { retry -> promise.resolve(!retry) }
    }
}
