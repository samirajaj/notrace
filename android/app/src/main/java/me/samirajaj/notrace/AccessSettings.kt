package me.samirajaj.notrace

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings

// Some Android variants expose the listener list but omit the app-specific page.
internal fun Context.openListenerSettings(component: ComponentName): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        val detail = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
            .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, component.flattenToString())
        if (openPage(detail)) return true
    }
    return openPage(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
}

internal fun Context.openNotraceInfo() = openPage(
    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))
)

private fun Context.openPage(intent: Intent) = runCatching {
    startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}.isSuccess
