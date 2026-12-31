package me.samirajaj.notrace

import android.content.Intent
import android.os.Bundle
import androidx.activity.result.contract.ActivityResultContracts
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
    internal val screenLock = ScreenLock(this)
    internal var player: android.app.Dialog? = null
    internal var picked: ((Intent?) -> Unit)? = null
    internal val documents = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        val callback = picked
        picked = null
        callback?.invoke(it.data.takeIf { _ -> it.resultCode == RESULT_OK })
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) (application as MainApplication).archive.media.offer(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        (application as MainApplication).archive.media.offer(intent)
    }

    override fun getMainComponentName(): String = "Notrace"

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName)

    override fun onResume() {
        super.onResume()
        screenLock.resume()
        (application as MainApplication).archive.listener.recover()
    }

    override fun onStop() {
        player?.dismiss()
        screenLock.stop()
        super.onStop()
    }

    override fun onDestroy() {
        picked?.invoke(null)
        picked = null
        screenLock.destroy()
        super.onDestroy()
    }
}
