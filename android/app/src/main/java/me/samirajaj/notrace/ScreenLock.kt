package me.samirajaj.notrace

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.hardware.biometrics.BiometricManager.Authenticators
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.view.View
import android.view.WindowManager
import androidx.activity.result.contract.ActivityResultContracts

// The listener must keep working when the UI is locked. No app PIN or biometric data is stored.
internal class ScreenLock(private val activity: MainActivity) {
    companion object {
        private fun preferences(context: Context) =
            context.getSharedPreferences("screen_lock", Context.MODE_PRIVATE)

        fun enabled(context: Context) = preferences(context).getBoolean("enabled", false)
    }

    private var unlocked = false
    val accessible get() = !enabled(activity) || unlocked
    private var pending: ((Boolean) -> Unit)? = null
    private var cancellation: CancellationSignal? = null
    private val credentials = activity.registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { finish(it.resultCode == Activity.RESULT_OK) }

    private fun protect() {
        val window = activity.window
        if (Build.VERSION.SDK_INT >= 33) activity.setRecentsScreenshotEnabled(false)
        if (Build.VERSION.SDK_INT < 33 || enabled(activity)) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
    }

    private fun cover(hidden: Boolean) {
        activity.findViewById<View>(android.R.id.content)?.visibility =
            if (hidden) View.INVISIBLE else View.VISIBLE
    }

    fun resume() {
        protect()
        if (!enabled(activity) || unlocked) {
            cover(false)
            return
        }
        cover(true)
        if (pending == null) authenticate { ok ->
            if (!ok) activity.finish()
            else {
                unlocked = true
                cover(false)
            }
        }
    }

    fun stop() {
        unlocked = false
        if (enabled(activity)) cover(true)
    }

    fun destroy() {
        pending = null
        cancellation?.cancel()
    }

    fun change(enable: Boolean, done: (Boolean) -> Unit) {
        if (pending != null || (enabled(activity) && !unlocked)) return done(false)
        authenticate { ok ->
            if (ok) {
                preferences(activity).edit().putBoolean("enabled",enable).apply()
                unlocked = true
                protect()
            }
            done(ok)
        }
    }

    private fun finish(ok: Boolean) {
        val callback = pending
        pending = null
        cancellation = null
        if (!activity.isDestroyed && !activity.isFinishing) callback?.invoke(ok)
    }

    @Suppress("DEPRECATION")
    private fun authenticate(done: (Boolean) -> Unit) {
        pending = done
        val keyguard = activity.getSystemService(KeyguardManager::class.java)
        if (keyguard?.isDeviceSecure != true) return finish(false)
        try {
            if (Build.VERSION.SDK_INT < 29) {
                val intent = keyguard.createConfirmDeviceCredentialIntent("Notrace",null)
                if (intent == null) finish(false) else credentials.launch(intent)
                return
            }
            val builder = BiometricPrompt.Builder(activity).setTitle("Notrace")
            if (Build.VERSION.SDK_INT >= 30) {
                builder.setAllowedAuthenticators(Authenticators.BIOMETRIC_STRONG or Authenticators.DEVICE_CREDENTIAL)
            } else builder.setDeviceCredentialAllowed(true)
            val signal = CancellationSignal()
            cancellation = signal
            builder.build().authenticate(signal,activity.mainExecutor,object: BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = finish(true)
                override fun onAuthenticationError(code: Int, reason: CharSequence) = finish(false)
            })
        } catch (_: RuntimeException) {
            finish(false)
        }
    }
}
