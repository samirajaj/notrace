package me.samirajaj.notrace

import android.app.DatePickerDialog
import android.app.Activity
import com.facebook.react.bridge.Promise
import java.util.Calendar

internal fun pickDate(activity: Activity?, initial: Long, promise: Promise) {
    if (activity == null) return promise.resolve(null)
    activity.runOnUiThread {
        if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread promise.resolve(null)
        val day = Calendar.getInstance()
        if (initial > 0) day.timeInMillis = initial
        val picker = DatePickerDialog(activity, { _, year, month, date ->
            day.clear()
            day.set(year, month, date)
            promise.resolve(day.timeInMillis.toDouble())
        }, day.get(Calendar.YEAR), day.get(Calendar.MONTH), day.get(Calendar.DAY_OF_MONTH))
        picker.setOnCancelListener { promise.resolve(null) }
        picker.show()
    }
}
