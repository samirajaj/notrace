package me.samirajaj.notrace

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
    internal val screenLock = ScreenLock(this)

    override fun getMainComponentName(): String = "Notrace"

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName)

    override fun onResume() {
        super.onResume()
        screenLock.resume()
        (application as MainApplication).archive.listener.recover()
    }

    override fun onStop() {
        screenLock.stop()
        super.onStop()
    }

    override fun onDestroy() {
        screenLock.destroy()
        super.onDestroy()
    }
}
